// Insert ▸ Poster block (tikzposter): a new \block{Title}{ ... } after the
// block the caret is in (or at the caret), an empty paragraph in it for
// its text. On the page it is a box like the others: its title renamed
// on its bar, a grip to move it, × to remove it (posterView.ts).
import { TextSelection } from 'prosemirror-state'
import { posterBlockOpen } from '../../core/serializer.ts'
import { atomicRange, posterBlockHead } from '../../editor/atomicRaw.ts'
import { editor } from '../../editor/controller.ts'
import { information } from '../../platform/MessageBox'
import { registerActions } from '../actions.ts'

function insertPosterBlock(): void {
  const e = editor()
  if (!e) return
  if ((e.meta.documentclass || '').toLowerCase() !== 'tikzposter') {
    void information('Poster block', 'Poster blocks are for posters made with the tikzposter class (Examples ▸ Slides & posters ▸ Poster (tikzposter)). Elsewhere, Insert ▸ Box gives a coloured box with a title.')
    return
  }
  const st = e.view.state
  const doc = st.doc
  const $p = st.selection.$from
  const top = $p.depth >= 1 ? $p.before(1) : Math.min(st.selection.from, doc.content.size)
  // After the block the caret is in: its closing brace, or the end of the
  // top-level block the caret is in.
  let at = $p.depth >= 1 ? $p.after(1) : top
  let head = -1
  doc.forEach((n, p) => { if (p <= top && posterBlockHead(n)) head = p })
  if (head >= 0) {
    const r = atomicRange(doc, head)
    if (r && r.to > top) at = r.to
  }
  const s = st.schema
  const nodes = [
    s.nodes.raw_latex.create(null, s.text(posterBlockOpen('New block'))),
    s.nodes.paragraph.create({ alignment: 'justify' }),
    s.nodes.raw_latex.create(null, s.text('}')),
  ]
  const tr = st.tr.insert(at, nodes)
  const para = at + nodes[0].nodeSize + 1
  tr.setSelection(TextSelection.create(tr.doc, para))
  e.view.dispatch(tr.scrollIntoView())
  e.view.focus()
}


registerActions({ poster_block: () => insertPosterBlock() })
