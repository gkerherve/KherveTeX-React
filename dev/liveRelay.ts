// Prototype (live co-editing): the relay two kTeX windows meet on, inside
// the dev server. ws://localhost:5174/__live/<room> speaks the y-websocket
// protocol: the relay keeps each room's Yjs document in memory (so the first
// window in has something to sync with, and a later one gets the whole
// document), and passes every update and every caret on to the others.
// Nothing is written to disk and nobody is asked who they are.
import type { Plugin } from 'vite'
import { WebSocketServer, type WebSocket } from 'ws'
import * as Y from 'yjs'
import * as syncProtocol from 'y-protocols/sync'
import * as awarenessProtocol from 'y-protocols/awareness'
import * as encoding from 'lib0/encoding'
import * as decoding from 'lib0/decoding'

const MSG_SYNC = 0
const MSG_AWARENESS = 1
const MSG_QUERY_AWARENESS = 3
const PREFIX = '/__live/'

class Room {
  readonly doc = new Y.Doc()
  readonly awareness = new awarenessProtocol.Awareness(this.doc)
  // Each window, and the carets it announced (cleared when it leaves).
  readonly conns = new Map<WebSocket, Set<number>>()

  constructor() {
    this.awareness.setLocalState(null)
    this.doc.on('update', (update: Uint8Array) => {
      const enc = encoding.createEncoder()
      encoding.writeVarUint(enc, MSG_SYNC)
      syncProtocol.writeUpdate(enc, update)
      this.broadcast(encoding.toUint8Array(enc))
    })
    this.awareness.on('update', ({ added, updated, removed }: { added: number[]; updated: number[]; removed: number[] }, origin: unknown) => {
      const ids = this.conns.get(origin as WebSocket)
      if (ids) {
        for (const id of added) ids.add(id)
        for (const id of removed) ids.delete(id)
      }
      this.broadcast(this.awarenessMessage(added.concat(updated, removed)))
    })
  }

  private awarenessMessage(ids: number[]): Uint8Array {
    const enc = encoding.createEncoder()
    encoding.writeVarUint(enc, MSG_AWARENESS)
    encoding.writeVarUint8Array(enc, awarenessProtocol.encodeAwarenessUpdate(this.awareness, ids))
    return encoding.toUint8Array(enc)
  }

  private broadcast(msg: Uint8Array): void {
    for (const ws of this.conns.keys()) if (ws.readyState === ws.OPEN) ws.send(msg)
  }

  join(ws: WebSocket): void {
    this.conns.set(ws, new Set())
    ws.on('message', (data: Buffer) => {
      try {
        this.receive(ws, new Uint8Array(data.buffer, data.byteOffset, data.byteLength))
      } catch (e) {
        console.error('[live] bad message', e)
      }
    })
    ws.on('close', () => {
      const ids = this.conns.get(ws)
      this.conns.delete(ws)
      if (ids) awarenessProtocol.removeAwarenessStates(this.awareness, [...ids], null)
    })
    const enc = encoding.createEncoder()
    encoding.writeVarUint(enc, MSG_SYNC)
    syncProtocol.writeSyncStep1(enc, this.doc)
    ws.send(encoding.toUint8Array(enc))
    const states = [...this.awareness.getStates().keys()]
    if (states.length) ws.send(this.awarenessMessage(states))
  }

  private receive(ws: WebSocket, buf: Uint8Array): void {
    const dec = decoding.createDecoder(buf)
    const type = decoding.readVarUint(dec)
    if (type === MSG_SYNC) {
      const enc = encoding.createEncoder()
      encoding.writeVarUint(enc, MSG_SYNC)
      syncProtocol.readSyncMessage(dec, enc, this.doc, ws)
      if (encoding.length(enc) > 1) ws.send(encoding.toUint8Array(enc))
    } else if (type === MSG_AWARENESS) {
      awarenessProtocol.applyAwarenessUpdate(this.awareness, decoding.readVarUint8Array(dec), ws)
    } else if (type === MSG_QUERY_AWARENESS) {
      ws.send(this.awarenessMessage([...this.awareness.getStates().keys()]))
    }
  }
}

export function liveRelay(): Plugin {
  const rooms = new Map<string, Room>()
  return {
    name: 'ktex-live-relay',
    configureServer(server) {
      const wss = new WebSocketServer({ noServer: true })
      server.httpServer?.on('upgrade', (req, socket, head) => {
        const path = (req.url ?? '').split('?')[0]
        // Anything else (Vite's own hot-reload socket) is not ours.
        if (!path.startsWith(PREFIX)) return
        const name = decodeURIComponent(path.slice(PREFIX.length))
        wss.handleUpgrade(req, socket, head, ws => {
          let room = rooms.get(name)
          if (!room) rooms.set(name, room = new Room())
          room.join(ws)
        })
      })
    },
  }
}
