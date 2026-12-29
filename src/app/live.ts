// Prototype (live co-editing): two kTeX windows on one document, each
// seeing the other type. Development only: open
//   http://localhost:5174/?live=<room>
// in two windows (add &name=Ann to choose the name on your caret).
//
// The document is shared as a Yjs document through y-prosemirror: the
// editor's own tree (paragraphs, figures, tables, marks), not LaTeX text.
// The relay is dev/liveRelay.ts, inside the dev server.
//
//   - the first window in a room gives it its document; a later one takes
//     the room's document in place of its own;
//   - the document's settings (class, fonts, page) are copied once, when a
//     window joins: changing them later is not shared yet;
//   - undo takes back your own edits only (Yjs's undo, in place of the
//     editor's history); the ribbon's Undo button is not wired to it yet;
//   - two windows that open an empty room at the same instant both give it
//     their document. A real version needs one side to own the room.
import { keymap } from 'prosemirror-keymap'
import type { Plugin } from 'prosemirror-state'
import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'
import { prosemirrorToYXmlFragment, redo, undo, yCursorPlugin, ySyncPlugin, yUndoPlugin } from 'y-prosemirror'
import type * as M from '../core/model.ts'
import { seedGid } from '../editor/convert.ts'
import type { EditorController } from '../editor/controller.ts'

const COLOURS = ['#c2410c', '#1d4ed8', '#15803d', '#a21caf', '#b45309', '#0e7490']

export interface LiveSession {
  room: string
  plugins: Plugin[]
  // Who is in the room, yourself included.
  people(): string[]
  stop(): void
}

export async function startLive(ed: EditorController, room: string, name: string): Promise<LiveSession> {
  const ydoc = new Y.Doc()
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws'
  const provider = new WebsocketProvider(`${scheme}://${location.host}/__live`, room, ydoc, { disableBc: true })
  const colour = COLOURS[ydoc.clientID % COLOURS.length]
  provider.awareness.setLocalStateField('user', { name, color: colour })
  await new Promise<void>(resolve => {
    if (provider.synced) resolve()
    else provider.once('sync', () => resolve())
  })

  const fragment = ydoc.getXmlFragment('doc')
  const settings = ydoc.getMap<string>('settings')
  if (fragment.length === 0) {
    // First in: the room takes this window's document.
    ydoc.transact(() => {
      prosemirrorToYXmlFragment(ed.view.state.doc, fragment)
      settings.set('meta', JSON.stringify(ed.meta))
    })
  } else {
    const meta = settings.get('meta')
    if (meta) ed.setMeta(JSON.parse(meta) as M.DocMeta)
  }
  // Blocks made here must not take a number a block made over there has.
  seedGid((ydoc.clientID % 90000 + 1) * 100000)

  const plugins = [
    keymap({ 'Mod-z': undo, 'Mod-y': redo, 'Mod-Shift-z': redo }),
    ySyncPlugin(fragment),
    yCursorPlugin(provider.awareness),
    yUndoPlugin(),
  ]
  return {
    room,
    plugins,
    people: () => [...provider.awareness.getStates().values()].map(s => String((s as { user?: { name?: string } }).user?.name ?? '?')),
    stop: () => { provider.destroy(); ydoc.destroy() },
  }
}
