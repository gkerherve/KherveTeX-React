// A window's side of a live session: the shared Yjs document kept in step
// with the server, encrypted. Typing never waits for it: what is not stored
// there yet is kept and sent again when the connection comes back.
import * as Y from 'yjs'
import { applyAwarenessUpdate, encodeAwarenessUpdate, removeAwarenessStates, type Awareness } from 'y-protocols/awareness'
import type { LiveCipher } from './crypto.ts'
import { AWARENESS, SNAPSHOT, UPDATE, frame, tokenHash, unframe, type ErrorCode, type FromServer, type Role } from './protocol.ts'

export type LiveStatus = 'connecting' | 'online' | 'offline' | 'closed'
export type WhyClosed = ErrorCode | 'ended' | 'key' | 'left'

export interface ConnectionOptions {
  // https://live.khervetools.com
  server: string
  room: string
  token: string
  cipher: LiveCipher
  doc: Y.Doc
  awareness: Awareness
  schema: string
  app: number
  onChange?: () => void
}

const SEND_MS = 120
const CARET_MS = 200
const PING_MS = 25_000

export class LiveConnection {
  status: LiveStatus = 'connecting'
  role: Role | null = null
  why: WhyClosed | null = null
  // The session's kTeX version, when it refused ours.
  theirApp = 0
  private readonly o: ConnectionOptions
  private ws: WebSocket | null = null
  private since = 0
  private parts: Uint8Array[] = []
  private readonly inflight = new Map<number, Uint8Array>()
  private nextId = 1
  private sendTimer: ReturnType<typeof setTimeout> | undefined
  private caretTimer: ReturnType<typeof setTimeout> | undefined
  private retryTimer: ReturnType<typeof setTimeout> | undefined
  private pingTimer: ReturnType<typeof setInterval> | undefined
  private heard = 0
  private tries = 0
  // In and out stay in order through the (asynchronous) encryption.
  private outgoing: Promise<void> = Promise.resolve()
  private incoming: Promise<void> = Promise.resolve()
  private arrived: Uint8Array[] = []
  private applyTimer: ReturnType<typeof setTimeout> | undefined
  private synced = false
  private readonly settle: { ok: () => void; no: (e: Error) => void }
  // The room's whole document has come in once (or it was refused).
  readonly ready: Promise<void>

  constructor(o: ConnectionOptions) {
    this.o = o
    let ok!: () => void, no!: (e: Error) => void
    this.ready = new Promise((a, b) => { ok = a; no = b })
    this.ready.catch(() => {})
    this.settle = { ok, no }
    o.doc.on('update', this.onUpdate)
    o.awareness.on('update', this.onAwareness)
    globalThis.addEventListener?.('online', this.retryNow)
    this.connect()
  }

  // Edits not yet stored on the server.
  get unsent(): boolean { return this.parts.length > 0 || this.inflight.size > 0 }

  private set(s: LiveStatus): void {
    this.status = s
    this.o.onChange?.()
  }

  private connect(): void {
    if (this.status === 'closed') return
    const ws = new WebSocket(`${this.o.server.replace(/^http/, 'ws')}/rooms/${this.o.room}/ws`)
    ws.binaryType = 'arraybuffer'
    this.ws = ws
    this.synced = false
    this.heard = Date.now()
    ws.onopen = () => {
      ws.send(JSON.stringify({ t: 'hello', token: this.o.token, v: this.o.schema, app: this.o.app, since: this.since, cid: this.o.doc.clientID }))
      clearInterval(this.pingTimer)
      this.pingTimer = setInterval(() => {
        // Nothing heard for two pings: the line is dead, though not closed.
        if (Date.now() - this.heard > PING_MS * 2.5) { ws.close(); this.lost(ws) } else if (ws.readyState === ws.OPEN) ws.send('ping')
      }, PING_MS)
    }
    ws.onmessage = e => {
      this.heard = Date.now()
      if (e.data === 'pong' || ws !== this.ws) return
      this.incoming = this.incoming.then(() => (ws === this.ws ? this.receive(e.data as string | ArrayBuffer) : undefined))
    }
    ws.onclose = () => this.lost(ws)
    ws.onerror = () => {}
  }

  private lost(ws: WebSocket): void {
    if (ws !== this.ws) return
    this.ws = null
    clearInterval(this.pingTimer)
    // (What a refusal said is read before the closing is.)
    void this.incoming.then(() => {
      if (this.status === 'closed' || this.ws) return
      const others = [...this.o.awareness.getStates().keys()].filter(id => id !== this.o.doc.clientID)
      removeAwarenessStates(this.o.awareness, others, this)
      this.set('offline')
      const wait = Math.min(30_000, 800 * 2 ** this.tries++) * (0.7 + Math.random() * 0.6)
      clearTimeout(this.retryTimer)
      this.retryTimer = setTimeout(() => this.connect(), wait)
    })
  }

  private readonly retryNow = (): void => {
    if (this.status !== 'offline' || this.ws) return
    clearTimeout(this.retryTimer)
    this.connect()
  }

  private async receive(data: string | ArrayBuffer): Promise<void> {
    if (this.status === 'closed') return
    if (typeof data === 'string') {
      const m = JSON.parse(data) as FromServer
      if (m.t === 'ok') { this.role = m.role; return }
      if (m.t === 'saved') {
        this.since = Math.max(this.since, m.seq)
        for (const id of m.ids ?? []) this.inflight.delete(id)
        this.o.onChange?.()
        return
      }
      if (m.t === 'sync') {
        this.apply()
        this.synced = true
        this.tries = 0
        // What was sent before the line dropped and never acknowledged goes
        // again: applying an update twice changes nothing.
        this.parts = [...this.inflight.values(), ...this.parts]
        this.inflight.clear()
        this.set('online')
        this.settle.ok()
        this.send()
        this.sendCaret()
        return
      }
      if (m.t === 'joined') { this.sendCaret(); return }
      if (m.t === 'left') { removeAwarenessStates(this.o.awareness, [m.cid], this); return }
      if (m.t === 'compact') { this.compact(); return }
      if (m.t === 'ended') { this.shut('ended'); return }
      if (m.t === 'error') {
        this.theirApp = m.app ?? 0
        // Full or too busy may pass; the rest will not.
        if (m.code === 'busy' && this.synced) return
        this.shut(m.code)
      }
      return
    }
    const f = unframe(new Uint8Array(data))
    if (!f) return
    try {
      if (f.type === AWARENESS) {
        applyAwarenessUpdate(this.o.awareness, await this.o.cipher.open('caret', f.body), this)
      } else {
        this.arrived.push(await this.o.cipher.open('doc', f.body))
        // Several at once make one change on the page.
        if (this.synced) this.applyTimer ??= setTimeout(() => this.apply(), 40)
      }
    } catch {
      // Made with another key. The link is wrong if the document itself is
      // unreadable; a single bad message from someone is passed over.
      if (!this.synced && f.type !== AWARENESS) this.shut('key')
    }
  }

  private apply(): void {
    clearTimeout(this.applyTimer)
    this.applyTimer = undefined
    if (!this.arrived.length) return
    const all = this.arrived
    this.arrived = []
    this.o.doc.transact(() => { for (const u of all) Y.applyUpdate(this.o.doc, u, this) }, this)
  }

  private readonly onUpdate = (u: Uint8Array, origin: unknown): void => {
    if (origin === this || this.status === 'closed') return
    this.parts.push(u)
    this.sendTimer ??= setTimeout(() => this.send(), SEND_MS)
    this.o.onChange?.()
  }

  private send(): void {
    clearTimeout(this.sendTimer)
    this.sendTimer = undefined
    const ws = this.ws
    if (!this.synced || !ws || !this.parts.length || this.role === 'view') return
    const u = this.parts.length === 1 ? this.parts[0] : Y.mergeUpdates(this.parts)
    this.parts = []
    const id = this.nextId++
    this.inflight.set(id, u)
    this.post(ws, async () => frame(UPDATE, id, await this.o.cipher.seal('doc', u)))
  }

  private post(ws: WebSocket, make: () => Promise<Uint8Array<ArrayBuffer>>): void {
    this.outgoing = this.outgoing.then(async () => {
      const data = await make()
      if (ws.readyState === ws.OPEN) ws.send(data)
    }).catch(() => {})
  }

  private compact(): void {
    this.apply()
    const ws = this.ws, upTo = this.since
    if (!ws || !this.synced) return
    const all = Y.encodeStateAsUpdate(this.o.doc)
    this.post(ws, async () => frame(SNAPSHOT, upTo, await this.o.cipher.seal('doc', all)))
  }

  private readonly onAwareness = (_c: unknown, origin: unknown): void => {
    this.o.onChange?.()
    if (origin === this) return
    this.caretTimer ??= setTimeout(() => this.sendCaret(), CARET_MS)
  }

  private sendCaret(): void {
    clearTimeout(this.caretTimer)
    this.caretTimer = undefined
    const ws = this.ws
    if (!ws || !this.synced || !this.o.awareness.getLocalState()) return
    const u = encodeAwarenessUpdate(this.o.awareness, [this.o.doc.clientID])
    this.post(ws, async () => frame(AWARENESS, null, await this.o.cipher.seal('caret', u)))
  }

  private shut(why: WhyClosed): void {
    if (this.status === 'closed') return
    this.why = why
    for (const t of [this.sendTimer, this.caretTimer, this.retryTimer, this.applyTimer]) clearTimeout(t)
    clearInterval(this.pingTimer)
    globalThis.removeEventListener?.('online', this.retryNow)
    this.o.doc.off('update', this.onUpdate)
    this.o.awareness.off('update', this.onAwareness)
    const ws = this.ws
    this.ws = null
    ws?.close()
    this.settle.no(new Error(why))
    this.set('closed')
  }

  // Waits (a little) for the last edits to be on their way, then leaves.
  async close(): Promise<void> {
    if (this.synced && this.role !== 'view') {
      this.send()
      await this.outgoing
      for (let i = 0; i < 30 && this.ws && this.inflight.size; i++) await new Promise(r => setTimeout(r, 100))
    }
    this.shut('left')
  }

  // ---- pictures and the owner's commands ----

  private request(method: string, path: string, body?: Uint8Array | string): Promise<Response> {
    return fetch(`${this.o.server}/rooms/${this.o.room}/${path}`, {
      method, headers: { Authorization: `Bearer ${this.o.token}` }, body: body as BodyInit | undefined,
    })
  }

  // The file's id, to name it by in the document. Throws when refused.
  async putFile(data: Uint8Array): Promise<string> {
    const id = await this.o.cipher.fileId(data)
    const r = await this.request('PUT', `files/${id}`, await this.o.cipher.seal(`file:${id}`, data))
    if (!r.ok) throw new Error(r.status === 413 ? 'size' : `server: ${r.status}`)
    return id
  }

  async getFile(id: string): Promise<Uint8Array> {
    const r = await this.request('GET', `files/${id}`)
    if (!r.ok) throw new Error(`server: ${r.status}`)
    return this.o.cipher.open(`file:${id}`, new Uint8Array(await r.arrayBuffer()))
  }

  async relink(role: 'edit' | 'view', token: string): Promise<void> {
    const r = await this.request('POST', 'admin', JSON.stringify({ op: 'relink', role, hash: await tokenHash(token) }))
    if (!r.ok) throw new Error(`server: ${r.status}`)
  }

  async end(): Promise<void> {
    const r = await this.request('POST', 'admin', JSON.stringify({ op: 'end' }))
    if (!r.ok && r.status !== 404) throw new Error(`server: ${r.status}`)
  }
}

export async function createRoom(server: string, room: string, tokens: { owner: string; edit: string; view: string }, v: string, app: number): Promise<void> {
  const r = await fetch(`${server}/rooms/${room}`, {
    method: 'POST',
    body: JSON.stringify({ owner: await tokenHash(tokens.owner), edit: await tokenHash(tokens.edit), view: await tokenHash(tokens.view), v, app }),
  })
  if (!r.ok) throw new Error(r.status === 429 ? 'busy' : `server: ${r.status}`)
}
