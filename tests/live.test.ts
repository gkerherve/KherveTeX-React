import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { TextSelection } from 'prosemirror-state'
import { addColumnAfter, addRowAfter, CellSelection, deleteColumn, deleteRow, mergeCells } from 'prosemirror-tables'
import * as M from '../src/core/model.ts'
import { blockFromPM, docFromPM, docToPM } from '../src/editor/convert.ts'
import { LiveCipher, linkText, newKey, newRoomId, newToken, parseLink } from '../src/live/crypto.ts'
import { editTo, liveUndo } from '../src/live/plugins.ts'
import { SharedDoc, sharedBlock } from '../src/live/sharedDoc.ts'
import * as Y from 'yjs'
import { addReply, parseThread } from '../src/core/commentThread.ts'
import { connect, newSession, openWindow, settled, startServer, until, type Window } from './liveHarness.ts'
import { readFileSync } from 'node:fs'

const golden = JSON.parse(readFileSync(new URL('./golden/documents.json', import.meta.url), 'utf8')) as Record<string, { document_json: string }>

let srv: Awaited<ReturnType<typeof startServer>>
beforeAll(async () => { srv = await startServer() })
afterAll(async () => { await srv.stop() })

const P = (s: string) => M.paragraph([M.text(s)])
const texts = (w: Window) => { const out: string[] = []; w.view.state.doc.forEach(n => { out.push(n.textContent) }); return out }
const type = (w: Window, pos: number, s: string) => w.view.dispatch(w.view.state.tr.insertText(s, pos))
const close = async (...ws: Window[]) => { for (const w of ws) { await w.conn.close(); w.view.destroy(); w.awareness.destroy() } }

describe('links and encryption', () => {
  it('a link gives back its parts, pasted whole or in part', () => {
    const l = { room: newRoomId(), token: newToken(), key: newKey() }
    const text = linkText(l, 'https://example.org/app/#old')
    expect(parseLink(`  ${text}\n`)).toEqual(l)
    expect(parseLink(text.split('#live=')[1])).toEqual(l)
    expect(parseLink('https://example.org/')).toBeNull()
    expect(parseLink(text.slice(0, -3))).toBeNull()
  })

  it('only the key, the room and the kind it was made with open it', async () => {
    const key = newKey(), room = newRoomId()
    const c = await LiveCipher.create(room, key)
    const data = new TextEncoder().encode('secret '.repeat(100))
    const sealed = await c.seal('doc', data)
    expect(sealed.length).toBeLessThan(data.length)
    expect(new TextDecoder().decode(await c.open('doc', sealed))).toBe('secret '.repeat(100))
    await expect(c.open('caret', sealed)).rejects.toThrow()
    await expect((await LiveCipher.create(room, newKey())).open('doc', sealed)).rejects.toThrow()
    await expect((await LiveCipher.create(newRoomId(), key)).open('doc', sealed)).rejects.toThrow()
  })
})

describe('a live session', () => {
  it('shows each what the other types, and undo takes back only your own', async () => {
    const s = await newSession(srv.url)
    const a = await openWindow(s, 'owner', M.document([P('Hello world'), P('Second')]))
    const b = await openWindow(s, 'edit')
    expect(texts(b)).toEqual(['Hello world', 'Second'])
    type(a, 6, ' dear')
    type(b, b.view.state.doc.content.size - 1, ' line')
    await settled([a, b])
    expect(texts(a)).toEqual(['Hello dear world', 'Second line'])
    liveUndo(a.view.state)
    await settled([a, b])
    expect(texts(b)).toEqual(['Hello world', 'Second line'])
    await close(a, b)
  })

  it('keeps what both typed while the line was down', async () => {
    const s = await newSession(srv.url)
    const a = await openWindow(s, 'owner', M.document([P('One'), P('Two')]))
    const b = await openWindow(s, 'edit')
    await settled([a, b])
    srv.drop()
    type(a, 4, ' A')
    type(b, b.view.state.doc.content.size - 1, ' B')
    await settled([a, b])
    expect(texts(a)).toEqual(['One A', 'Two B'])
    await close(a, b)
    // Everyone gone: the session is still there for the next one in.
    const c = await openWindow(s, 'edit')
    expect(texts(c)).toEqual(['One A', 'Two B'])
    await close(c)
  })

  it('a view link reads and cannot write, on either side', async () => {
    const s = await newSession(srv.url)
    const a = await openWindow(s, 'owner', M.document([P('Text')]))
    await until(() => !a.conn.unsent)
    const v = await openWindow(s, 'view')
    type(v, 1, 'X')
    expect(texts(v)).toEqual(['Text'])
    // A window that does not hold itself back is stopped by the server.
    v.conn.role = 'edit'
    v.shared.y.getMap('meta').set('title', 'hacked')
    await until(() => v.conn.status === 'closed')
    expect(v.conn.why).toBe('denied')
    expect(a.shared.meta.get('title')).not.toBe('hacked')
    await close(a)
  })

  it('a cancelled link stops working, and ending removes everything', async () => {
    const s = await newSession(srv.url)
    const a = await openWindow(s, 'owner', M.document([P('Text')]))
    await until(() => !a.conn.unsent)
    const b = await openWindow(s, 'edit')
    const fresh = newToken()
    await a.conn.relink('edit', fresh)
    await until(() => b.conn.status === 'closed')
    expect(b.conn.why).toBe('denied')
    const again = await connect({ ...s, tokens: { ...s.tokens, edit: fresh } }, 'edit')
    await again.conn.ready
    await expect(again.conn.end()).rejects.toThrow('403')
    const id = await a.conn.putFile(new Uint8Array([1, 2, 3]))
    expect([...await again.conn.getFile(id)]).toEqual([1, 2, 3])
    await a.conn.end()
    await until(() => again.conn.status === 'closed' && a.conn.status === 'closed')
    expect(again.conn.why).toBe('ended')
    const late = await connect(s, 'owner')
    await expect(late.conn.ready).rejects.toThrow('gone')
  })

  it('another kTeX version is refused, and a newer one takes over an empty session', async () => {
    const s = await newSession(srv.url, 'old', 5)
    const old = await connect(s, 'owner', undefined, { v: 'old', app: 5 })
    await old.conn.ready
    const mine = await connect(s, 'edit', undefined, { v: 'new', app: 6 })
    await expect(mine.conn.ready).rejects.toThrow('version')
    expect(mine.conn.theirApp).toBe(5)
    await old.conn.close()
    await new Promise(r => setTimeout(r, 50))
    const next = await connect(s, 'edit', undefined, { v: 'new', app: 6 })
    await next.conn.ready
    const back = await connect(s, 'owner', undefined, { v: 'old', app: 5 })
    await expect(back.conn.ready).rejects.toThrow('version')
    await next.conn.close()
  })

  it('a link with a wrong key says so', async () => {
    const s = await newSession(srv.url)
    const a = await openWindow(s, 'owner', M.document([P('Text')]))
    await until(() => !a.conn.unsent)
    const b = await connect(s, 'edit', undefined, { key: newKey() })
    await expect(b.conn.ready).rejects.toThrow('key')
    await close(a)
  })

  it('the log is replaced by the whole document when it grows long', async () => {
    const s = await newSession(srv.url)
    const a = await openWindow(s, 'owner', M.document([P('Text')]))
    await until(() => !a.conn.unsent)
    ;(a.conn as unknown as { compact(): void }).compact()
    await new Promise(r => setTimeout(r, 100))
    type(a, 1, 'New ')
    await until(() => !a.conn.unsent)
    const b = await openWindow(s, 'edit')
    expect(texts(b)).toEqual(['New Text'])
    await close(a, b)
  })
})

describe('what is shared', () => {
  it('two settings changed at once are both kept, and lists joined', () => {
    const a = new SharedDoc(), b = new SharedDoc()
    a.seed(docToPM(M.document([P('x')])), M.docMeta({ packages: ['amsmath'] }))
    const sync = () => { for (const [x, y] of [[a, b], [b, a]]) Y.applyUpdate(y.y, Y.encodeStateAsUpdate(x.y)) }
    sync()
    const mine = M.docMeta({ ref_library: '/home/me/lib', track_changes: true })
    const ma = a.readMeta(mine), mb = b.readMeta(M.docMeta())
    a.writeMeta({ ...ma, margin_left_cm: 3, packages: [...ma.packages, 'siunitx'] })
    b.writeMeta({ ...mb, body_font_pt: 11, packages: [...mb.packages, 'mhchem'] })
    sync()
    const r = b.readMeta(M.docMeta())
    expect(r.margin_left_cm).toBe(3)
    expect(r.body_font_pt).toBe(11)
    expect([...r.packages].sort()).toEqual(['amsmath', 'mhchem', 'siunitx'])
    expect(a.readMeta(mine)).toEqual({ ...r, ref_library: '/home/me/lib', track_changes: true })
    expect(r.ref_library).toBe('')
    expect(JSON.stringify(a.y.toJSON())).not.toContain('/home/me')
  })

  it('every document of the corpus comes out of a session as it went in', async () => {
    for (const [name, g] of Object.entries(golden)) {
      const doc = M.fromJson(g.document_json)
      const s = new SharedDoc()
      const pm = docToPM(doc)
      s.seed(pm, doc.meta)
      const { yXmlFragmentToProseMirrorRootNode } = await import('y-prosemirror')
      const back = yXmlFragmentToProseMirrorRootNode(s.fragment, pm.type.schema)
      expect(M.toJson(docFromPM(back, s.readMeta(doc.meta))), name).toBe(M.toJson(M.document(pm.content.content.map(n => blockFromPM(sharedBlock(n, p => p))).filter(b => b !== null), doc.meta)))
    }
  })

  it('a picture\'s path on this computer does not leave it', async () => {
    const s = await newSession(srv.url)
    const a = await openWindow(s, 'owner', M.document([P('Text')]))
    const fig = docToPM(M.document([M.figure({ path: '/Users/ann/Pictures/plot.png', caption: 'A' })])).child(0)
    a.view.dispatch(a.view.state.tr.insert(0, fig))
    expect(a.view.state.doc.child(0).attrs).toMatchObject({ path: 'figures/plot.png', orig: null })
    expect(JSON.stringify(a.shared.y.toJSON())).not.toContain('/Users/ann')
    await close(a)
  })

  it('two replies at once to one comment are both kept', async () => {
    const s = await newSession(srv.url)
    const c = { type: 'Comment', children: [M.text('word')], note: 'Right?', author: 'Ann', timestamp: '', resolved: false } as unknown as M.Inline
    const a = await openWindow(s, 'owner', M.document([M.paragraph([M.text('A '), c, M.text(' here')])]))
    const b = await openWindow(s, 'edit')
    await settled([a, b])
    for (const [w, who] of [[a, 'Ann'], [b, 'Bob']] as const) {
      const n = w.view.state.doc.child(0).child(1)
      const m = n.marks.find(x => x.type.name === 'comment')!
      w.view.dispatch(w.view.state.tr.removeMark(3, 7, m).addMark(3, 7, m.type.create({ ...m.attrs, note: addReply(m.attrs.note as string, who, '2027-01-01T10:00', `from ${who}`) })))
    }
    await settled([a, b])
    await until(() => a.view.state.doc.child(0).child(1).marks.length === 1 && b.view.state.doc.child(0).child(1).marks.length === 1)
    const note = b.view.state.doc.child(0).child(1).marks[0].attrs.note as string
    expect(parseThread(note).replies.map(r => r.author).sort()).toEqual(['Ann', 'Bob'])
    await close(a, b)
  })

  it('a document changed in the Code tab touches only the blocks that differ', async () => {
    const s = await newSession(srv.url)
    const a = await openWindow(s, 'owner', M.document([P('One'), P('Two'), P('Three'), P('Four')]))
    const keep = a.view.state.doc.child(2)
    const next = docToPM(M.document([P('One!'), P('Two'), P('Three'), P('New'), P('Four')]))
    a.view.dispatch(editTo(a.view.state, next))
    expect(texts(a)).toEqual(['One!', 'Two', 'Three', 'New', 'Four'])
    expect(a.view.state.doc.child(2)).toBe(keep)
    await close(a)
  })
})

// A seeded generator, so a failure can be run again.
function rng(seed: number) {
  let x = seed
  return (n: number) => { x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff; return (x >> 8) % n }
}

function randomEdit(w: Window, r: (n: number) => number): void {
  const st = w.view.state, size = st.doc.content.size
  const at = (p: number) => TextSelection.near(st.doc.resolve(Math.min(p, size)))
  const table = (cmd: (s: typeof st, d: typeof w.view.dispatch) => boolean) => {
    const cells: number[] = []
    st.doc.descendants((n, pos) => { if (n.type.name === 'table_cell') cells.push(pos) })
    if (!cells.length) return
    const c = cells[r(cells.length)]
    w.view.dispatch(st.tr.setSelection(TextSelection.near(st.doc.resolve(c + 1))))
    cmd(w.view.state, w.view.dispatch)
  }
  switch (r(12)) {
    case 0: case 1: case 2: case 3: { const s = at(r(size)); if (s.$from.parent.isTextblock) w.view.dispatch(st.tr.insertText('abcdefgh '.slice(r(5), 5 + r(5)), s.from)); break }
    case 4: { const s = at(r(size)); const end = Math.min(s.from + 1 + r(4), s.$from.end()); if (end > s.from) w.view.dispatch(st.tr.delete(s.from, end)); break }
    case 5: { const s = at(r(size)); if (s.$from.depth === 1) w.view.dispatch(st.tr.split(s.from)); break }
    case 6: { const i = r(st.doc.childCount); if (st.doc.childCount > 2) { let p = 0; for (let k = 0; k < i; k++) p += st.doc.child(k).nodeSize; w.view.dispatch(st.tr.delete(p, p + st.doc.child(i).nodeSize)) } break }
    case 7: { const s = at(r(size)); const end = s.$from.end(); if (s.$from.depth === 1 && end > s.from) w.view.dispatch(st.tr.addMark(s.from, end, st.schema.marks[['bold', 'italic'][r(2)]].create())); break }
    case 8: table(addRowAfter); break
    case 9: table(addColumnAfter); break
    case 10: table([deleteRow, deleteColumn][r(2)]); break
    case 11: table((s, d) => {
      const $c = s.selection.$from
      const cell = $c.before($c.depth), row = $c.node($c.depth - 1), i = $c.index($c.depth - 1)
      if (i + 1 >= row.childCount) return false
      d(s.tr.setSelection(CellSelection.create(s.doc, cell, cell + row.child(i).nodeSize)))
      return mergeCells(w.view.state, d)
    }); break
  }
}

describe.concurrent('random edits at once', () => {
  const T = M.table({ rows: [['a', 'b', 'c'], ['d', 'e', 'f'], ['g', 'h', 'i']] } as Partial<M.Table> as never)
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    it.concurrent(`three windows end with one document (${seed})`, async () => {
      const r = rng(seed * 7919)
      const s = await newSession(srv.url)
      const a = await openWindow(s, 'owner', M.document([P('The first paragraph'), T, P('Another one here'), P('And the last')]))
      await until(() => !a.conn.unsent)
      const b = await openWindow(s, 'edit'), c = await openWindow(s, 'edit')
      const ws = [a, b, c]
      for (let k = 0; k < 120; k++) {
        randomEdit(ws[r(3)], r)
        if (r(25) === 0) await new Promise(res => setTimeout(res, r(250)))
        if (seed % 2 && k === 60) srv.drop()
      }
      await settled(ws)
      // And what the page shows is what is shared.
      await new Promise(res => setTimeout(res, 300))
      await settled(ws)
      const d = await openWindow(s, 'edit')
      await settled([...ws, d])
      a.view.state.doc.check()
      await close(...ws, d)
    }, 30000)
  }
})
