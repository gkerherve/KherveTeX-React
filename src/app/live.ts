// A live session in this window: the shared document (src/live/) tied to the
// editor, the document's settings, its references and its pictures. Loaded
// when a session starts; actions/live.ts has the commands.
import { Awareness } from 'y-protocols/awareness'
import * as kr from '../core/kherveref.ts'
import type { DocMeta } from '../core/model.ts'
import { docMeta } from '../core/model.ts'
import { docToPM, seedGid } from '../editor/convert.ts'
import { type EditorController, type LiveEditor } from '../editor/controller.ts'
import { LiveConnection, createRoom, type WhyClosed } from '../live/connection.ts'
import { LiveCipher, linkText, newKey, newRoomId, newToken, type LiveLink } from '../live/crypto.ts'
import { editTo, isRemote, livePlugins, liveRedo, liveUndo, narrowed } from '../live/plugins.ts'
import { SCHEMA_ID, SharedDoc } from '../live/sharedDoc.ts'
import { platform } from '../platform/index.ts'
import { announceFigureUpdated, FIGURE_UPDATED_EVENT } from '../drawing/host.ts'
import { VERSION } from '../version.ts'
import { onBeforeSave } from './actions/file.ts'
import { getBundledBib, onBundledBib, refreshKherverefBib, setBundledBib, setSharedBib } from './actions/refs.ts'
import { kickCompile, resolvedSourceDir, setImportSourceDir } from './compile.ts'
import { LiveFiles } from './liveFiles.ts'
import { setLiveUi } from './liveState.ts'
import { appStore } from './store.ts'

const COLOURS = ['#c2410c', '#1d4ed8', '#15803d', '#a21caf', '#b45309', '#0e7490', '#be123c', '#4d7c0f']
const DEV = import.meta.env?.DEV && typeof location !== 'undefined'
export const LIVE_SERVER = DEV ? `${location.origin}/__live` : 'https://live.khervetools.com'
// Where a link opens: kTeX online, so a co-author needs nothing installed.
const LINK_BASE = DEV ? `${location.origin}/` : 'https://gkerherve.github.io/KherveTeX-React/'
const APP = Number(/\d+/.exec(VERSION)?.[0] ?? 0)

// What is kept to come back to a session (actions/live.ts).
export interface LiveRecord { room: string; key: string; token: string; edit: string; view: string; title: string; path: string | null; at: number }

const strings = (bib: string) => kr.stringDefinitions(bib).map((s, i) => [`@${i}:${s.slice(0, 40)}`, s] as const)
const bibEntries = (bib: string) => new Map<string, string>([...strings(bib), ...kr.splitBib(bib)])

export class LiveSession {
  readonly shared: SharedDoc
  readonly awareness: Awareness
  readonly conn: LiveConnection
  readonly record: LiveRecord
  private readonly files: LiveFiles
  private ed: EditorController | null = null
  private folder = ''
  private bib = new Map<string, string>()
  private readonly undoers: (() => void)[] = []
  private scanTimer: ReturnType<typeof setTimeout> | undefined
  private over = false
  private readonly onOver: (why: WhyClosed) => void
  private wasOnline = false
  private attached = false
  private announcing = false

  private constructor(record: LiveRecord, cipher: LiveCipher, name: string, onOver: (why: WhyClosed) => void) {
    this.record = record
    this.onOver = onOver
    this.shared = new SharedDoc()
    this.awareness = new Awareness(this.shared.y)
    this.awareness.setLocalState({ user: { name, color: COLOURS[this.shared.y.clientID % COLOURS.length] } })
    this.conn = new LiveConnection({
      server: LIVE_SERVER, room: record.room, token: record.token, cipher, doc: this.shared.y, awareness: this.awareness,
      schema: SCHEMA_ID, app: APP, onChange: () => this.show(),
    })
    const pf = platform()
    this.files = new LiveFiles({
      fs: { exists: p => pf.exists(p), read: p => pf.readFile(p), write: (p, d) => pf.writeFile(p, d) },
      folder: () => resolvedSourceDir() ?? this.folder,
      put: d => this.conn.putFile(d), get: id => this.conn.getFile(id), shared: this.shared.files,
      arrived: paths => {
        this.announcing = true
        for (const p of paths) announceFigureUpdated(p)
        this.announcing = false
        if (appStore().get().autoCompile) void kickCompile()
      },
      // (Without a connection it is only late: retry() sends it.)
      trouble: name => { if (this.conn.status === 'online' && !this.over) setLiveUi({ trouble: name }) },
    })
  }

  // This window's document becomes a session.
  static async start(ed: EditorController, name: string, title: string, onOver: (why: WhyClosed) => void): Promise<LiveSession> {
    const record: LiveRecord = { room: newRoomId(), key: newKey(), token: newToken(), edit: newToken(), view: newToken(), title, path: appStore().get().path, at: Date.now() }
    await createRoom(LIVE_SERVER, record.room, { owner: record.token, edit: record.edit, view: record.view }, SCHEMA_ID, APP)
    const s = new LiveSession(record, await LiveCipher.create(record.room, record.key), name, onOver)
    try {
      await s.conn.ready
      await s.makeFolder()
      ed.flushExport()
      const doc = appStore().get().doc
      s.bib = bibEntries(await refreshKherverefBib(doc).catch(() => '') || getBundledBib())
      s.shared.seed(docToPM(doc), doc.meta, s.files.name)
      s.shared.writeBib(new Map(), s.bib)
      await s.attach(ed)
      // A link leads to the document only once it is there.
      for (let i = 0; i < 600 && s.conn.unsent && s.conn.status !== 'closed'; i++) await new Promise(r => setTimeout(r, 100))
      if (s.conn.unsent || s.conn.status === 'closed') throw new Error(s.conn.why ?? 'offline')
      return s
    } catch (e) {
      s.attached = false
      s.stop()
      void s.conn.end().catch(() => {}).finally(() => s.conn.close())
      throw e
    }
  }

  // Connects to a session; the document is not in the editor yet (attach).
  static async connect(link: LiveLink, known: LiveRecord | null, name: string, onOver: (why: WhyClosed) => void): Promise<LiveSession> {
    const record = known ?? { ...link, edit: '', view: '', title: '', path: null, at: Date.now() }
    const s = new LiveSession(record, await LiveCipher.create(link.room, link.key), name, onOver)
    try {
      // (A connection that cannot be made at all does not fail by itself.)
      await Promise.race([s.conn.ready, new Promise((_, no) => setTimeout(() => no(new Error('offline')), 20_000))])
      if (s.shared.empty) throw new Error('gone')
      return s
    } catch (e) {
      const why = s.conn.why
      await s.conn.close()
      throw new Error(why ?? (e as Error).message)
    }
  }

  get title(): string { return String(this.shared.meta.get('title') ?? '') }
  get reads(): boolean { return this.conn.role === 'view' }

  // The shared document as a model document, for a window that opens it.
  meta(mine: DocMeta = docMeta()): DocMeta { return this.shared.readMeta(mine) }

  // An unsaved document's pictures are in a folder of its own.
  async makeFolder(): Promise<void> {
    if (resolvedSourceDir() === null) {
      this.folder = await platform().makeTempDir('ktex-live-')
      setImportSourceDir(this.folder)
    }
  }

  async attach(ed: EditorController): Promise<void> {
    this.ed = ed
    this.attached = true
    if (this.reads) this.awareness.setLocalStateField('reads', true)
    seedGid((this.shared.y.clientID % 90000 + 1) * 100000)
    const live: LiveEditor = {
      ...livePlugins({ shared: this.shared, awareness: this.awareness, reads: () => this.reads, sharePath: this.files.name }),
      reads: this.reads, isRemote, narrowed, editTo, undo: liveUndo, redo: liveRedo,
      left: () => { this.ed = null; void this.leave() },
    }
    ed.goLive(live)
    this.takeMeta()
    this.shared.onMeta(() => this.takeMeta())
    this.shared.bib.observe((_e, tr) => { if (!tr.local) void this.takeBib() })
    this.shared.files.observe((_e, tr) => { if (!tr.local) void this.files.fetch() })
    setSharedBib(() => this.bibText())

    this.undoers.push(
      appStore().subscribe(() => this.changed()),
      onBundledBib(text => this.giveBib(text)),
      onBeforeSave(async folder => {
        await this.files.moveTo(folder, this.lastFolder)
        this.lastFolder = folder
      }),
    )
    const drawn = (e: Event) => { if (!this.announcing && !this.reads) this.files.changed((e as CustomEvent<{ path?: string }>).detail?.path ?? '') }
    window.addEventListener(FIGURE_UPDATED_EVENT, drawn)
    this.undoers.push(() => window.removeEventListener(FIGURE_UPDATED_EVENT, drawn))
    this.lastFolder = resolvedSourceDir() ?? this.folder
    this.scan()
    void this.files.fetch()
    await this.takeBib()
    this.show()
  }
  private lastFolder = ''

  private lastMeta: DocMeta | null = null
  private lastDoc: unknown = null
  private changed(): void {
    const doc = appStore().get().doc
    if (!this.ed || this.over || doc === this.lastDoc) return
    this.lastDoc = doc
    if (!this.reads && this.ed.meta !== this.lastMeta) {
      this.lastMeta = this.ed.meta
      this.shared.writeMeta(this.ed.meta)
    }
    clearTimeout(this.scanTimer)
    this.scanTimer = setTimeout(() => this.scan(), 400)
  }

  private takeMeta(): void {
    const ed = this.ed
    if (!ed || this.over) return
    const meta = this.shared.readMeta(ed.meta)
    if (JSON.stringify(meta) === JSON.stringify(docMeta(ed.meta))) return
    this.lastMeta = meta
    ed.setMeta(meta, true)
  }

  // New pictures in the document go to the others.
  private scan(): void {
    if (!this.ed || this.reads || this.over) return
    const names: string[] = []
    this.ed.state.doc.forEach(n => {
      if (n.type.name !== 'figure') return
      names.push(n.attrs.path as string, ...((n.attrs.extra ?? []) as { path: string }[]).map(e => e.path))
    })
    void this.files.send(names.filter(Boolean))
  }

  private bibText(): string {
    const all = [...this.shared.bib.entries()].sort(([a], [b]) => (a < b ? -1 : 1))
    return all.length ? all.map(([, v]) => v).join('\n\n') + '\n' : ''
  }

  private giveBib(text: string): void {
    if (this.reads || this.over) return
    const now = bibEntries(text)
    // A document citing from a library carries only what it cites: a
    // reference missing from that was not removed by anyone.
    const own = this.ed?.meta.ref_library === kr.DOCUMENT_LIBRARY
    this.shared.writeBib(own ? this.bib : new Map([...this.bib].filter(([k]) => now.has(k))), now)
    this.bib = now
  }

  private async takeBib(): Promise<void> {
    const text = this.bibText()
    if (!this.ed || this.over || !text) return
    this.bib = bibEntries(text)
    if (this.ed.meta.ref_library === '' ) this.ed.setMeta({ ...this.ed.meta, ref_library: kr.DOCUMENT_LIBRARY }, true)
    setBundledBib(text)
    this.ed.flushExport()
    await refreshKherverefBib(appStore().get().doc).catch(() => '')
    if (appStore().get().autoCompile) void kickCompile()
  }

  links(): { edit: string; view: string } {
    const r = this.record
    const of = (token: string) => (token ? linkText({ room: r.room, token, key: r.key }, LINK_BASE) : '')
    if (r.edit) return { edit: of(r.edit), view: of(r.view) }
    return this.reads ? { edit: '', view: of(r.token) } : { edit: of(r.token), view: '' }
  }

  async relink(role: 'edit' | 'view'): Promise<void> {
    const token = newToken()
    await this.conn.relink(role, token)
    this.record[role] = token
    this.show()
  }

  private show(): void {
    if (this.over || !this.conn) return
    const c = this.conn
    if (c.status === 'closed') { this.finish(c.why ?? 'left'); return }
    if (c.status === 'online' && !this.wasOnline) { this.wasOnline = true; setLiveUi({ trouble: '' }); void this.files?.retry() }
    if (c.status === 'offline') this.wasOnline = false
    if (!this.ed) return
    const me = this.shared.y.clientID
    const people = [...this.awareness.getStates()].map(([id, s]) => {
      const u = (s as { user?: { name?: unknown; color?: unknown }; reads?: boolean })
      return { id, name: String(u.user?.name ?? '?').slice(0, 60), color: /^#[0-9a-f]{6}$/i.test(String(u.user?.color)) ? String(u.user!.color) : '#666666', me: id === me, reads: !!u.reads }
    }).sort((a, b) => Number(b.me) - Number(a.me) || a.id - b.id)
    const { edit, view } = this.links()
    setLiveUi({ state: c.status === 'online' ? 'online' : c.status === 'offline' ? 'offline' : 'connecting', role: c.role, people, unsent: c.unsent, editLink: edit, viewLink: view })
  }

  rename(name: string): void {
    this.awareness.setLocalStateField('user', { ...(this.awareness.getLocalState() as { user: object }).user, name })
  }

  private finish(why: WhyClosed): void {
    if (this.over) return
    this.stop()
    // (Before it is in the editor, start and connect say what went wrong.)
    if (this.attached) this.onOver(why)
  }

  private stop(): void {
    this.over = true
    clearTimeout(this.scanTimer)
    for (const u of this.undoers.splice(0)) u()
    setSharedBib(null)
    this.ed?.leaveLive()
    this.ed = null
    setLiveUi(null)
  }

  // Sends the last edits, then leaves; the document stays in the editor.
  async leave(): Promise<void> {
    await this.files.idle()
    await this.conn.close()
    this.finish('left')
    this.awareness.destroy()
    this.shared.y.destroy()
  }
}

