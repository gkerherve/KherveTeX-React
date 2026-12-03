// Margin notes as elements: kTeX's own (\kMarginNote) and the class's
// (\marginnote, \sidenote, \marginpar, as the Tufte classes write them),
// each read back as itself, and moved to the paragraph before or after.
import { describe, expect, it } from 'vitest'
import { EditorState, NodeSelection } from 'prosemirror-state'
import * as M from '../src/core/model.ts'
import { docFromPM, docToPM } from '../src/editor/convert.ts'
import { currentInlineSpecial, moveSpecial } from '../src/editor/widgetCommands.ts'
import { marginNoteLatex, parseMarginNote } from '../src/core/widgets.ts'

describe('the class\'s own notes', () => {
  it('are margin notes, their LaTeX kept as written', () => {
    for (const s of ['\\sidenote{The scale height \\emph{depends} on $T$.}', '\\marginnote[-1cm]{All pressures}', '\\marginpar{x}', '\\sidenote*{y}']) {
      const n = parseMarginNote(s)
      expect(n?.cmd).toBeTruthy()
      expect(marginNoteLatex(n!)).toBe(s)
    }
    expect(parseMarginNote('\\sidenote{a}{b}')).toBeNull()
    expect(parseMarginNote('\\kMarginNote[1F6FB5]{box}{Hi \\& you}')).toEqual({ color: '1F6FB5', style: 'box', text: 'Hi & you' })
  })
  it('change command when asked, dropping the old one\'s options', () => {
    const n = { ...parseMarginNote('\\marginnote[-1cm]{Note}')!, cmd: 'sidenote' as const, opt: '' }
    expect(marginNoteLatex(n)).toBe('\\sidenote{Note}')
  })
})

describe('Move up and Move down', () => {
  const doc = M.document([
    M.paragraph([M.text('First.')]),
    M.paragraph([M.text('Second.'), M.inlineRaw('\\sidenote{A note.}')]),
    M.paragraph([M.text('Third.')]),
  ])
  const start = () => {
    const s = EditorState.create({ doc: docToPM(doc) })
    let pos = -1
    s.doc.descendants((n, p) => { if (n.type.name === 'inline_raw') pos = p })
    return s.apply(s.tr.setSelection(NodeSelection.create(s.doc, pos)))
  }
  const run = (s: EditorState, dir: -1 | 1) => { let out = s; moveSpecial(dir)(s, tr => { out = s.apply(tr) }); return out }
  const texts = (s: EditorState) => docFromPM(s.doc, M.docMeta()).children.map(b => JSON.stringify(b))

  it('takes the note to the end of the paragraph before, still selected', () => {
    const s = run(start(), -1)
    expect(texts(s)[0]).toContain('sidenote')
    expect(texts(s)[1]).not.toContain('sidenote')
    expect(currentInlineSpecial(s)?.kind).toBe('marginnote')
  })
  it('and to the start of the one after', () => {
    const s = run(start(), 1)
    const p = s.doc.child(2)
    expect(p.firstChild?.type.name).toBe('inline_raw')
  })
})
