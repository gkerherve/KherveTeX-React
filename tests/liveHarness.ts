// Editors without a page, and a live server, for the live co-editing tests.
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { EditorState, type Plugin, type Transaction } from 'prosemirror-state'
import { tableEditing } from 'prosemirror-tables'
import { Awareness } from 'y-protocols/awareness'
import { liveServer } from '../dev/liveRelay.ts'
import { boxStartPlugin } from '../src/editor/boxStart.ts'
import { docFromPM, docToPM, seedGid } from '../src/editor/convert.ts'
import * as M from '../src/core/model.ts'
import { LiveConnection, createRoom } from '../src/live/connection.ts'
import { LiveCipher, newKey, newRoomId, newToken } from '../src/live/crypto.ts'
import { isRemote, livePlugins, narrowed } from '../src/live/plugins.ts'
import { SCHEMA_ID, SharedDoc } from '../src/live/sharedDoc.ts'

// What EditorView does with a state's plugins, without a page.
export class HeadlessView {
  state: EditorState
  isDestroyed = false
  composing = false
  dom = { addEventListener() {}, removeEventListener() {}, contains: () => false }
  root = {}
  private views: { update?(v: unknown, s: EditorState): void; destroy?(): void }[] = []
  constructor(state: EditorState) {
    this.state = state
    this.views = state.plugins.flatMap((p: Plugin) => (p.spec.view ? [p.spec.view(this as never)] : []))
  }
  hasFocus() { return false }
  dispatch = (tr: Transaction): void => {
    const before = this.state
    this.state = before.apply(isRemote(tr) ? narrowed(before, tr) : tr)
    for (const v of this.views) v.update?.(this as never, before)
  }
  destroy() { this.isDestroyed = true; for (const v of this.views) v.destroy?.() }
}

export interface Window {
  view: HeadlessView
  shared: SharedDoc
  awareness: Awareness
  conn: LiveConnection
  model(): M.Document
}

export interface Session { server: string; room: string; key: string; tokens: { owner: string; edit: string; view: string } }

export async function startServer(): Promise<{ url: string; stop(): Promise<void>; drop(): void }> {
  // The same tests against Cloudflare's own runtime (server/live/README.md).
  const other = process.env.LIVE_TEST_SERVER
  if (other) {
    // (The real one takes 10 new sessions a minute: wait for the next.)
    const plain = globalThis.fetch
    if (!plain.name.startsWith('patient')) globalThis.fetch = async function patient(...a: Parameters<typeof fetch>) {
      for (;;) {
        const r = await plain(...a)
        if (r.status !== 429) return r
        await new Promise(ok => setTimeout(ok, 5000))
      }
    }
    return { url: other, stop: async () => {}, drop: () => {} }
  }
  const http = createServer((req, res) => { void live.handle(req, res).then(ok => { if (!ok) { res.statusCode = 404; res.end() } }) })
  const live = liveServer(http, '')
  await new Promise<void>(r => http.listen(0, '127.0.0.1', r))
  return {
    url: `http://127.0.0.1:${(http.address() as AddressInfo).port}`, drop: live.drop,
    stop: () => new Promise(r => { live.drop(); http.close(() => r()); http.closeAllConnections() }),
  }
}

export async function newSession(server: string, v = SCHEMA_ID, app = 1): Promise<Session> {
  const s = { server, room: newRoomId(), key: newKey(), tokens: { owner: newToken(), edit: newToken(), view: newToken() } }
  await createRoom(server, s.room, s.tokens, v, app)
  return s
}

export async function connect(s: Session, role: 'owner' | 'edit' | 'view', shared = new SharedDoc(), o: { v?: string; app?: number; key?: string } = {}) {
  const awareness = new Awareness(shared.y)
  awareness.setLocalState({ user: { name: role, color: '#123456' }, ...(role === 'view' ? { reads: true } : {}) })
  const conn = new LiveConnection({
    server: s.server, room: s.room, token: s.tokens[role], cipher: await LiveCipher.create(s.room, o.key ?? s.key),
    doc: shared.y, awareness, schema: o.v ?? SCHEMA_ID, app: o.app ?? 1,
  })
  return { shared, awareness, conn }
}

export async function openWindow(s: Session, role: 'owner' | 'edit' | 'view', doc?: M.Document, extra: Plugin[] = []): Promise<Window> {
  const c = await connect(s, role)
  await c.conn.ready
  if (doc) { c.shared.seed(docToPM(doc), doc.meta); await until(() => !c.conn.unsent) }
  seedGid((c.shared.y.clientID % 90000 + 1) * 100000)
  const live = livePlugins({ shared: c.shared, awareness: c.awareness, reads: () => role === 'view', sharePath: p => p.replace(/^\/.*\//, 'figures/') })
  const view = new HeadlessView(EditorState.create({
    doc: docToPM(M.document([M.paragraph([])])),
    plugins: [...live.plugins, ...live.wrap([boxStartPlugin(), tableEditing(), ...extra])],
  }))
  return { ...c, view, model: () => docFromPM(view.state.doc, c.shared.readMeta(M.docMeta())) }
}

export async function until(what: () => boolean, ms = 8000): Promise<void> {
  const end = Date.now() + ms
  while (!what()) {
    if (Date.now() > end) throw new Error(`timed out: ${what}`)
    await new Promise(r => setTimeout(r, 20))
  }
}

export const settled = (ws: Window[]) => until(() => {
  if (ws.some(w => w.conn.unsent || w.conn.status !== 'online')) return false
  const first = JSON.stringify(ws[0].view.state.doc.toJSON())
  return ws.every(w => JSON.stringify(w.view.state.doc.toJSON()) === first)
}, 15000)
