// The live server on Cloudflare: one Durable Object per session
// (room.ts has the behaviour). Deploy: see README.md.
import { DurableObject } from 'cloudflare:workers'
import { LIMITS } from '../../src/live/protocol.ts'
import { LiveRoom, type Conn, type ConnInfo, type CreateInfo } from './room.ts'

interface Env {
  ROOMS: DurableObjectNamespace<Room>
  CREATE_LIMIT: { limit(o: { key: string }): Promise<{ success: boolean }> }
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
    const path = new URL(req.url).pathname
    if (path === '/') return new Response('kTeX live co-editing', { headers: CORS })
    const m = /^\/rooms\/([\w-]{22})(?:\/(.+))?$/.exec(path)
    if (!m) return new Response(null, { status: 404, headers: CORS })
    if (Number(req.headers.get('Content-Length') ?? 0) > LIMITS.file) return new Response(null, { status: 413, headers: CORS })
    if (req.method === 'POST' && !m[2]) {
      const ok = await env.CREATE_LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') ?? '' })
      if (!ok.success) return new Response(null, { status: 429, headers: CORS })
    }
    return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req)
  },
}

export class Room extends DurableObject<Env> {
  private readonly room: LiveRoom
  private readonly known = new WeakMap<WebSocket, Conn>()

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
    this.room = new LiveRoom({
      sql: (q, ...p) => ctx.storage.sql.exec(q, ...p.map(x => x instanceof Uint8Array ? x.slice().buffer as ArrayBuffer : x)).toArray(),
      conns: () => ctx.getWebSockets().map(ws => this.conn(ws)),
      setAlarm: at => { void ctx.storage.setAlarm(at) },
      wipe: () => {
        void ctx.storage.deleteAlarm()
        for (const t of ['info', 'log', 'snap', 'files']) ctx.storage.sql.exec(`DROP TABLE IF EXISTS ${t}`)
        void ctx.storage.deleteAll()
      },
      now: () => Date.now(),
    })
  }

  private conn(ws: WebSocket): Conn {
    let c = this.known.get(ws)
    if (!c) {
      c = {
        get info() { return (ws.deserializeAttachment() as ConnInfo | null) ?? { role: null, cid: 0, v: '' } },
        set info(i: ConnInfo) { ws.serializeAttachment(i) },
        send: d => ws.send(d),
        close: (code, why) => { try { ws.close(code, why) } catch { /* closed already */ } },
      }
      this.known.set(ws, c)
    }
    return c
  }

  async fetch(req: Request): Promise<Response> {
    const path = new URL(req.url).pathname.split('/').slice(3).join('/')
    if (path === 'ws' && req.headers.get('Upgrade') === 'websocket') {
      const [client, server] = Object.values(new WebSocketPair())
      this.ctx.acceptWebSocket(server)
      return new Response(null, { status: 101, webSocket: client })
    }
    if (!path && req.method === 'POST') {
      const c = await req.json<CreateInfo>().catch(() => null)
      return new Response(null, { status: c && this.room.create(c) ? 200 : 409, headers: CORS })
    }
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '')
    const r = await this.room.http(req.method, path, token, async () => new Uint8Array(await req.arrayBuffer()))
    return new Response((r.body ?? null) as BodyInit | null, { status: r.status, headers: CORS })
  }

  webSocketMessage(ws: WebSocket, data: string | ArrayBuffer): Promise<void> {
    return this.room.message(this.conn(ws), typeof data === 'string' ? data : new Uint8Array(data))
  }
  webSocketClose(ws: WebSocket): void { this.room.closed(this.conn(ws)) }
  webSocketError(ws: WebSocket): void { this.room.closed(this.conn(ws)) }
  alarm(): void { this.room.alarm() }
}
