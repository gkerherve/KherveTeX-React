// Accept and Reject on a comment: the comment goes, the text stays (Reject
// used to delete the commented text - with Track Changes on it was struck
// through and kept its comment).
import { describe, expect, it } from 'vitest'
import { EditorState, TextSelection } from 'prosemirror-state'
import * as M from '../src/core/model.ts'
import { docToPM } from '../src/editor/convert.ts'
import { acceptComment, addComment, rejectComment } from '../src/editor/commands.ts'
import { schema } from '../src/editor/schema.ts'
import { pendingChanges } from '../src/editor/track.ts'

const start = () => {
  const s = EditorState.create({ doc: docToPM(M.document([M.paragraph([M.text('Hydrogen is a fuel.')])])) })
  const sel = s.apply(s.tr.setSelection(TextSelection.create(s.doc, 1, 9)))
  let out = sel
  addComment('Which hydrogen?', 'Ann', '2026-11-29T10:00:00')(sel, tr => { out = sel.apply(tr) })
  return out
}
const comments = (s: EditorState) => { let n = 0; s.doc.descendants(x => { if (x.marks.some(m => m.type === schema.marks.comment)) n++; return true }); return n }

describe('comment decisions', () => {
  for (const [name, cmd] of [['accept', acceptComment], ['reject', rejectComment]] as const) {
    it(`${name} clears the comment and keeps the text`, () => {
      const s = start()
      expect(comments(s)).toBe(1)
      let out = s
      expect(cmd(s, tr => { out = s.apply(tr) })).toBe(true)
      expect(comments(out)).toBe(0)
      expect(out.doc.textContent).toBe('Hydrogen is a fuel.')
    })
  }
  it('lists the tracked changes not decided yet, with where they are', () => {
    const d = docToPM(M.document([M.paragraph([M.text('was '), M.text('heated', ['del:Ann|2026-11-29T10:00:00'] as M.Mark[]), M.text('annealed', ['ins:Ann|2026-11-29T10:00:00'] as M.Mark[])])]))
    const p = pendingChanges(EditorState.create({ doc: d }))
    expect(p.map(c => [c.kind, c.text, c.author])).toEqual([['del', 'heated', 'Ann'], ['ins', 'annealed', 'Ann']])
    expect(d.textBetween(p[1].from, p[1].to)).toBe('annealed')
  })
})
