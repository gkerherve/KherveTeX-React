// The live server inside the dev server (and the tests): the same room as on
// Cloudflare (server/live/room.ts), kept in memory.
//   http://localhost:5174/__live/rooms/<id>[/ws | /files/<id> | /admin]
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import type { Plugin } from 'vite'
import { WebSocketServer, type WebSocket } from 'ws'
import { LiveRoom, type Conn } from '../server/live/room.ts'

class MemoryRoom {
  db = new DatabaseSync(':memory:')
  readonly conns = new Map<WebSocket, Conn>()
  readonly room: LiveRoom = new LiveRoom({
    sql: (q, ...p) => this.db.prepare(q).all(...p) as Record<string, unknown>[],
    conns: () => [...this.conns.values()],
    setAlarm: () => {},
    wipe: () => { this.db = new DatabaseSync(':memory:') },
    now: () => Date.now(),
  }, 200)

  join(ws: WebSocket): void {
    const c: Conn = { info: { role: null, cid: 0, v: '' }, send: d => ws.send(d), close: (code, why) => ws.close(code, why) }
    this.conns.set(ws, c)
    ws.on('message', (data: Buffer, binary: boolean) => {
      if (!binary && data.toString() === 'ping') { ws.send('pong'); return }
      void this.room.message(c, binary ? new Uint8Array(data) : data.toString())
    })
    ws.on('close', () => { this.room.closed(c); this.conns.delete(ws) })
  }
}

// Rooms on `server`, under `prefix`; the request handler to mount.
export function liveServer(server: Server, prefix: string) {
  const rooms = new Map<string, MemoryRoom>()
  const at = (url = '') => {
    const m = new RegExp(`^${prefix}/rooms/([\\w-]{22})(?:/(.+))?$`).exec(url.split('?')[0])
    if (!m) return null
    let room = rooms.get(m[1])
    if (!room) rooms.set(m[1], room = new MemoryRoom())
    return { room, path: m[2] ?? '' }
  }
  const wss = new WebSocketServer({ noServer: true })
  server.on('upgrade', (req, socket, head) => {
    const r = at(req.url)
    // Anything else (Vite's own hot-reload socket) is not ours.
    if (r?.path === 'ws') wss.handleUpgrade(req, socket, head, ws => r.room.join(ws))
  })
  const handle = async (req: IncomingMessage, res: ServerResponse): Promise<boolean> => {
    const r = at(req.url)
    if (!r) return false
    const body = async () => {
      const parts: Buffer[] = []
      for await (const c of req) parts.push(c as Buffer)
      return new Uint8Array(Buffer.concat(parts))
    }
    if (!r.path && req.method === 'POST') {
      res.statusCode = r.room.room.create(JSON.parse(new TextDecoder().decode(await body()))) ? 200 : 409
      res.end()
      return true
    }
    const out = await r.room.room.http(req.method ?? 'GET', r.path, (req.headers.authorization ?? '').replace(/^Bearer /, ''), body)
    res.statusCode = out.status
    res.end(out.body)
    return true
  }
  return { handle, drop: () => { for (const r of rooms.values()) for (const ws of r.conns.keys()) ws.terminate() } }
}

export function liveRelay(): Plugin {
  return {
    name: 'ktex-live-relay',
    configureServer(server) {
      if (!server.httpServer) return
      const live = liveServer(server.httpServer as Server, '/__live')
      server.middlewares.use((req, res, next) => { void live.handle(req, res).then(done => { if (!done) next() }, next) })
    },
  }
}
