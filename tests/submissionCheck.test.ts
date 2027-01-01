// Check before submitting (core/submissionCheck.ts): each of the five
// kinds of issue on a small document.
import { describe, expect, it } from 'vitest'
import * as M from '../src/core/model.ts'
import { checkDocument } from '../src/core/submissionCheck.ts'

const P = (...c: M.Inline[]) => M.paragraph(c)
const T = (t: string) => M.text(t)
const kinds = (doc: M.Document, log = '', keys?: string[]) => checkDocument(doc, log, keys).map(i => i.kind)

describe('check before submitting', () => {
  it('a reference to a label nothing carries', () => {
    const doc = M.document([
      M.figure({ path: 'a.png', caption: 'A', label: 'fig:a' }),
      P(T('See '), M.crossRef('fig:a'), T(' and '), M.crossRef('fig:gone'), T('.')),
    ])
    const issues = checkDocument(doc, '')
    expect(issues.filter(i => i.kind === 'missing-label')).toEqual([expect.objectContaining({ blockIndex: 1, message: expect.stringContaining('fig:gone') })])
  })

  it('a label in hand-written LaTeX or typed in an equation is found', () => {
    const doc = M.document([
      M.rawLatex('\\begin{algorithm}\\caption{A}\\label{alg:a}\\end{algorithm}'),
      M.mathBlock('E = mc^2 \\label{eq:e}', true),
      P(M.crossRef('alg:a'), M.crossRef('eq:e', 'eqref')),
    ])
    expect(kinds(doc)).toEqual([])
  })

  it('a citation not in the bibliography', () => {
    const doc = M.document([
      P(T('As shown '), M.citation(['smith2020', 'nobody1999'])),
      M.rawLatex('\\begin{thebibliography}{9}\\bibitem{smith2020} Smith.\\end{thebibliography}'),
    ])
    const issues = checkDocument(doc, '')
    expect(issues).toEqual([expect.objectContaining({ kind: 'missing-citation', blockIndex: 0, message: expect.stringContaining('nobody1999') })])
    // With the app's own .bib keys.
    expect(kinds(M.document([P(M.citation(['a', 'b']))]), '', ['a'])).toEqual(['missing-citation'])
    // No bibliography known: the log says which.
    expect(kinds(M.document([P(M.citation(['x']))]), "LaTeX Warning: Citation `x' on page 1 undefined on input line 5.")).toEqual(['missing-citation'])
  })

  it('a labelled figure or table nothing refers to', () => {
    const doc = M.document([
      M.figure({ path: 'a.png', caption: 'A', label: 'fig:a' }),
      M.table({ rows: [['x']], caption: 'T', label: 'tab:t' }),
      M.rawLatex('\\begin{figure}\\caption{R}\\label{fig:raw}\\end{figure}'),
      M.figure({ path: 'b.png', caption: 'No label' }),
      P(T('Table '), M.crossRef('tab:t')),
    ])
    const issues = checkDocument(doc, '').filter(i => i.kind === 'unreferenced-float')
    expect(issues.map(i => i.blockIndex)).toEqual([0, 2])
    expect(issues[1].message).toContain('fig:raw')
  })

  it('a reference in a caption or a LaTeX block counts', () => {
    const doc = M.document([
      M.figure({ path: 'a.png', caption: 'A', label: 'fig:a' }),
      M.figure({ path: 'b.png', caption: 'As in Figure~\\ref{fig:a}', label: 'fig:b' }),
      M.rawLatex('See \\cref{fig:b}.'),
    ])
    expect(kinds(doc)).toEqual([])
  })

  it('lines more than 5 pt too wide', () => {
    const log = 'Overfull \\hbox (12.34pt too wide) in paragraph at lines 120--125\n'
      + 'Overfull \\hbox (2.1pt too wide) in paragraph at lines 30--31\n'
      + 'Overfull \\hbox (6.0pt too wide) detected at line 44\n'
    const issues = checkDocument(M.document([P(T('x'))]), log)
    expect(issues.map(i => i.kind)).toEqual(['overfull', 'overfull'])
    expect(issues[0].message).toContain('12.3 pt')
    expect(issues[0].message).toContain('120–125')
    expect(issues[1].message).toContain('line 44')
  })

  it('references LaTeX reported undefined, each once, not twice with kind 1', () => {
    const doc = M.document([P(M.crossRef('sec:gone'))])
    const log = "LaTeX Warning: Reference `sec:gone' on page 2 undefined on input line 10.\n"
      + "LaTeX Warning: Reference `eq:raw' on page 3 undefined on input line 12.\n"
      + "LaTeX Warning: Reference `eq:raw' on page 3 undefined on input line 14.\n"
    const issues = checkDocument(doc, log)
    expect(issues.map(i => i.kind)).toEqual(['missing-label', 'undefined-reference'])
    expect(issues[1].message).toContain('eq:raw')
  })

  it('tracked changes and comments still in the text, and a label used twice', () => {
    const doc = M.document([
      P(T('Fine.')),
      P(T('Was '), M.text('old', ['del:Ann|2027-01-01T10:00:00']), M.text('new', ['ins:Ann|2027-01-01T10:00:00']), T(' here '), M.comment([T('why')], { note: '?' })),
      M.mathBlock('a = b \\label{eq:a}', true), M.mathBlock('c = d \\label{eq:a}', true),
    ])
    expect(checkDocument(doc, '').map(i => [i.kind, i.blockIndex])).toEqual([['open-review', 1], ['duplicate-label', 3]])
    expect(checkDocument(doc, '')[0].message).toMatch(/^1 tracked change and 1 comment /)
  })

  it('the comment column\'s own labels are not reported', () => {
    expect(kinds(M.document([P(T('x'))]), "LaTeX Warning: Reference `kRev@1' on page 1 undefined on input line 9.")).toEqual([])
  })
})
