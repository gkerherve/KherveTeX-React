// One live session on the server: who is in it, and its encrypted log. The
// server never sees a document (see src/live/protocol.ts). This is the whole
// behaviour; worker.ts runs it in a Cloudflare Durable Object and
// dev/liveRelay.ts inside the dev server and the tests, both over SQLite.
import {
  AWARENESS, LIMITS, SNAPSHOT, UPDATE, frame, tokenHash, unframe, type ErrorCode, type FromClient, type FromServer, type Role,
} from '../../src/live/protocol.ts'

export type SqlValue = string | number | null | Uint8Array
export interface RoomHost {
  sql(query: string, ...params: SqlValue[]): Record<string, unknown>[]
  // Everyone connected, those from before the server slept included.
  conns(): Conn[]
  setAlarm(at: number): void
  // Everything of this room, gone.
  wipe(): void
  now(): number
}
export interface ConnInfo { role: Role | null; cid: number; v: string }
export interface Conn {
  info: ConnInfo   // kept across sleeps: assign a new object to change it
  send(data: string | Uint8Array): void
  close(code: number, reason: string): void
}

const PART = 1024 * 1024
const DAY = 86_400_000
const FLUSH_MS = 1500
const COMPACT_ROWS = 400
const COMPACT_BYTES = 4 * 1024 * 1024

const bytes = (v: unknown): Uint8Array => v instanceof Uint8Array ? v : new Uint8Array(v as ArrayBuffer)
const b64 = /^[\w-]{20,60}$/

function join(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) { out.set(p, at); at += p.length }
  return out
}

export interface CreateInfo { owner: string; edit: string; view: string; v: string; app: number }

export class LiveRoom {
  private readonly host: RoomHost
  private made: boolean | null = null
  private head = 0
  private stored = 0
  private rows = 0
  private size = 0
  // Passed on already, waiting to be stored together in one row.
  private buffer: Uint8Array[] = []
  private waiting: { conn: Conn; id: number }[] = []
  private timer: ReturnType<typeof setTimeout> | null = null
  private askedCompact = 0
  private readonly pace = new WeakMap<Conn, { at: number; left: number }>()

  private readonly flushMs: number
  constructor(host: RoomHost, flushMs = FLUSH_MS) {
    this.host = host
    this.flushMs = flushMs
  }

  private exists(): boolean {
    if (this.made === null) {
      this.made = this.host.sql("SELECT name FROM sqlite_master WHERE type='table' AND name='info'").length > 0
      if (this.made) {
        const log = this.host.sql('SELECT COALESCE(MAX(seq),0) m, COUNT(*) n, COALESCE(SUM(LENGTH(data)),0) b FROM log')[0]
        const snap = this.host.sql('SELECT COALESCE(SUM(LENGTH(data)),0) b FROM snap')[0]
        this.head = this.stored = Math.max(Number(log.m), Number(this.info('upto') ?? 0))
        this.rows = Number(log.n)
        this.size = Number(log.b) + Number(snap.b)
      }
    }
    return this.made
  }

  private info(k: string): string | null {
    const r = this.host.sql('SELECT v FROM info WHERE k=?', k)
    return r.length ? String(r[0].v) : null
  }
  private setInfo(k: string, v: string): void {
    this.host.sql('INSERT INTO info(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, v)
  }

  create(c: CreateInfo): boolean {
    if (this.exists()) return false
    if (![c.owner, c.edit, c.view].every(h => typeof h === 'string' && b64.test(h)) || typeof c.v !== 'string' || c.v.length > 40 || !Number.isFinite(c.app)) return false
    this.host.sql('CREATE TABLE info(k TEXT PRIMARY KEY, v TEXT) WITHOUT ROWID')
    this.host.sql('CREATE TABLE log(seq INTEGER, part INTEGER, data BLOB, PRIMARY KEY(seq,part)) WITHOUT ROWID')
    this.host.sql('CREATE TABLE snap(part INTEGER PRIMARY KEY, data BLOB)')
    this.host.sql('CREATE TABLE files(id TEXT, part INTEGER, data BLOB, PRIMARY KEY(id,part)) WITHOUT ROWID')
    this.made = true
    for (const r of ['owner', 'edit', 'view'] as const) this.setInfo(r, c[r])
    this.setInfo('v', c.v)
    this.setInfo('app', String(c.app))
    this.used(true)
    return true
  }

  // The day it was last used: it is deleted LIMITS.days later.
  private used(first = false): void {
    const now = this.host.now()
    if (!first && now - Number(this.info('used') ?? 0) < DAY) return
    this.setInfo('used', String(now))
    this.host.setAlarm(now + LIMITS.days * DAY)
  }

  alarm(): void {
    if (!this.exists()) return
    const due = Number(this.info('used') ?? 0) + LIMITS.days * DAY
    if (this.people().length) { this.used(true); return }
    if (this.host.now() < due) this.host.setAlarm(due)
    else this.erase()
  }

  private erase(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    this.buffer = []
    this.waiting = []
    this.host.wipe()
    this.made = false
    this.head = this.stored = this.rows = this.size = 0
  }

  async roleOf(token: string): Promise<Role | null> {
    if (!this.exists() || typeof token !== 'string') return null
    const h = await tokenHash(token)
    // (Awaiting: the room may have ended meanwhile.)
    if (!this.exists()) return null
    for (const r of ['owner', 'edit', 'view'] as const) if (this.info(r) === h) return r
    return null
  }

  private people(): Conn[] { return this.host.conns().filter(c => c.info.role) }

  private tell(c: Conn, m: FromServer): void {
    try { c.send(JSON.stringify(m)) } catch { /* it has gone */ }
  }
  private others(from: Conn | null, data: string | Uint8Array): void {
    for (const c of this.people()) if (c !== from) try { c.send(data) } catch { /* it has gone */ }
  }
  private refuse(c: Conn, code: ErrorCode, app?: number): void {
    this.tell(c, { t: 'error', code, ...(app === undefined ? {} : { app }) })
    const { role, cid } = c.info
    c.info = { ...c.info, role: null }
    c.close(4400, code)
    if (role) this.others(c, JSON.stringify({ t: 'left', cid } satisfies FromServer))
  }

  // A window may send 40 messages a second, and bursts of 400.
  private tooFast(c: Conn): boolean {
    const now = this.host.now()
    const p = this.pace.get(c) ?? { at: now, left: 400 }
    p.left = Math.min(400, p.left + (now - p.at) * 0.04) - 1
    p.at = now
    this.pace.set(c, p)
    return p.left < 0
  }

  async message(c: Conn, data: string | Uint8Array): Promise<void> {
    if (this.tooFast(c)) { this.refuse(c, 'busy'); return }
    if (typeof data === 'string') {
      let m: FromClient
      try { m = JSON.parse(data) as FromClient } catch { return }
      if (m?.t === 'hello') await this.hello(c, m)
      return
    }
    const role = c.info.role
    if (!role || !this.exists()) { this.refuse(c, 'denied'); return }
    if (data.length > LIMITS.message) { this.refuse(c, 'size'); return }
    const f = unframe(data)
    if (!f) return
    if (f.type === AWARENESS) { this.others(c, data); return }
    // A view link reads.
    if (role === 'view') { this.refuse(c, 'denied'); return }
    if (f.type === UPDATE) {
      if (this.size + f.body.length > LIMITS.log) { this.refuse(c, 'size'); return }
      const out = frame(UPDATE, ++this.head, f.body)
      this.size += out.length
      this.others(c, out)
      this.buffer.push(out)
      this.waiting.push({ conn: c, id: f.n })
      this.timer ??= setTimeout(() => this.flush(), this.flushMs)
    } else if (f.type === SNAPSHOT) {
      this.snapshot(f.n, f.body)
    }
  }

  private async hello(c: Conn, m: Extract<FromClient, { t: 'hello' }>): Promise<void> {
    if (!this.exists()) { this.refuse(c, 'gone'); return }
    const role = await this.roleOf(m.token)
    if (!role) { this.refuse(c, this.exists() ? 'denied' : 'gone'); return }
    const here = this.people().filter(x => x !== c)
    if (here.length >= LIMITS.people) { this.refuse(c, 'full'); return }
    const v = this.info('v'), app = Number(this.info('app'))
    if (m.v !== v) {
      // A newer kTeX takes the session over once nobody is in it with the
      // old one; an older one could lose what it does not know.
      if (!(m.app > app) || here.length || role === 'view') { this.refuse(c, 'version', app); return }
      this.setInfo('v', String(m.v).slice(0, 40))
      this.setInfo('app', String(m.app))
    }
    this.used()
    this.flush()
    const cid = Number(m.cid) || 0
    c.info = { role, cid, v: m.v }
    this.tell(c, { t: 'ok', role })
    const since = Number(m.since) || 0
    const upto = Number(this.info('upto') ?? 0)
    if (upto > since) {
      c.send(frame(SNAPSHOT, upto, join(this.host.sql('SELECT data FROM snap ORDER BY part').map(r => bytes(r.data)))))
    }
    for (const f of this.log(Math.max(since, upto))) c.send(f)
    this.tell(c, { t: 'saved', seq: this.stored })
    this.tell(c, { t: 'sync' })
    this.others(c, JSON.stringify({ t: 'joined', cid } satisfies FromServer))
  }

  // The stored updates after `since`. A row is [u32 length, update]...,
  // cut in parts of 1 MB, under the seq of its last update.
  private *log(since: number): Generator<Uint8Array> {
    const rows = this.host.sql('SELECT seq, data FROM log WHERE seq>? ORDER BY seq, part', since)
    for (let i = 0; i < rows.length;) {
      const seq = rows[i].seq
      const parts: Uint8Array[] = []
      while (i < rows.length && rows[i].seq === seq) parts.push(bytes(rows[i++].data))
      const all = join(parts)
      const view = new DataView(all.buffer)
      for (let at = 0; at < all.length;) {
        const n = view.getUint32(at)
        const f = all.slice(at + 4, at + 4 + n)
        if (unframe(f)!.n > since) yield f
        at += 4 + n
      }
    }
  }

  flush(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    if (!this.buffer.length || !this.exists()) return
    const all = join(this.buffer.flatMap(u => {
      const len = new Uint8Array(4)
      new DataView(len.buffer).setUint32(0, u.length)
      return [len, u]
    }))
    for (let at = 0, part = 0; at < all.length; at += PART, part++) {
      this.host.sql('INSERT INTO log(seq,part,data) VALUES(?,?,?)', this.head, part, all.slice(at, at + PART))
      this.rows++
    }
    this.stored = this.head
    const waiting = this.waiting
    this.buffer = []
    this.waiting = []
    for (const c of this.people()) {
      const ids = waiting.filter(w => w.conn === c).map(w => w.id)
      this.tell(c, { t: 'saved', seq: this.stored, ...(ids.length ? { ids } : {}) })
    }
    if ((this.rows > COMPACT_ROWS || this.size > COMPACT_BYTES * 2) && this.host.now() - this.askedCompact > 60_000) {
      const who = this.people().find(c => c.info.role !== 'view')
      if (who) { this.askedCompact = this.host.now(); this.tell(who, { t: 'compact' }) }
    }
  }

  private snapshot(upTo: number, body: Uint8Array): void {
    if (upTo > this.stored || upTo <= Number(this.info('upto') ?? 0) || !body.length) return
    this.host.sql('DELETE FROM snap')
    for (let at = 0, part = 0; at < body.length; at += PART, part++) this.host.sql('INSERT INTO snap(part,data) VALUES(?,?)', part, body.slice(at, at + PART))
    this.setInfo('upto', String(upTo))
    this.host.sql('DELETE FROM log WHERE seq<=?', upTo)
    const log = this.host.sql('SELECT COUNT(*) n, COALESCE(SUM(LENGTH(data)),0) b FROM log')[0]
    this.rows = Number(log.n)
    this.size = Number(log.b) + body.length
  }

  closed(c: Conn): void {
    const { role, cid } = c.info
    if (!role) return
    c.info = { ...c.info, role: null }
    this.others(c, JSON.stringify({ t: 'left', cid } satisfies FromServer))
    if (!this.people().length) this.flush()
  }

  // ---- pictures and the owner's commands, over HTTP ----

  async http(method: string, path: string, token: string, body: () => Promise<Uint8Array>): Promise<{ status: number; body?: Uint8Array | string }> {
    if (!this.exists()) return { status: 404 }
    const role = await this.roleOf(token)
    if (!role) return { status: 403 }
    const file = /^files\/([\w-]{20,60})$/.exec(path)?.[1]
    if (file && method === 'GET') {
      const rows = this.host.sql('SELECT data FROM files WHERE id=? ORDER BY part', file)
      return rows.length ? { status: 200, body: join(rows.map(r => bytes(r.data))) } : { status: 404 }
    }
    if (file && method === 'PUT') {
      if (role === 'view') return { status: 403 }
      const data = await body()
      if (!data.length || data.length > LIMITS.file) return { status: 413 }
      if (!this.exists()) return { status: 404 }
      if (this.host.sql('SELECT part FROM files WHERE id=? LIMIT 1', file).length) return { status: 200 }
      const have = Number(this.host.sql('SELECT COALESCE(SUM(LENGTH(data)),0) b FROM files')[0].b)
      if (have + data.length > LIMITS.files) return { status: 413 }
      for (let at = 0, part = 0; at < data.length; at += PART, part++) this.host.sql('INSERT INTO files(id,part,data) VALUES(?,?,?)', file, part, data.slice(at, at + PART))
      return { status: 200 }
    }
    if (path === 'admin' && method === 'POST') {
      if (role !== 'owner') return { status: 403 }
      let m: { op?: string; role?: string; hash?: string }
      try { m = JSON.parse(new TextDecoder().decode(await body())) } catch { return { status: 400 } }
      if (m.op === 'end') {
        for (const c of this.people()) { this.tell(c, { t: 'ended' }); c.info = { ...c.info, role: null }; c.close(4410, 'ended') }
        this.erase()
        return { status: 200 }
      }
      // A new link in place of the old: those who came with the old are out.
      if (m.op === 'relink' && (m.role === 'edit' || m.role === 'view') && b64.test(m.hash ?? '')) {
        this.setInfo(m.role, m.hash!)
        for (const c of this.people()) if (c.info.role === m.role) this.refuse(c, 'denied')
        return { status: 200 }
      }
      return { status: 400 }
    }
    return { status: 404 }
  }
}
