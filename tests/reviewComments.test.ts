// Comments in the PDF: the changes package's \highlight[id=X, comment={note}],
// drawn as numbered markers with notes in a review column (serializer
// REVIEW_PREAMBLE), read back by the importer; kTeX's \kcomment of before
// v653 still reads.
import { describe, expect, it } from 'vitest'
import * as M from '../src/core/model.ts'
import { commentDate, REVIEW_PREAMBLE, REVIEW_PREAMBLE_V1, serializeChapterBody, serializeDocument, serializeProjectMaster } from '../src/core/serializer.ts'
import { importTex } from '../src/core/importers.ts'

const doc = (kids: M.Inline[]) => M.document([M.paragraph(kids)], M.docMeta({ documentclass: 'article' }))
const note = M.comment([M.text('calibrated '), M.text('C 1s', ['bold'])],
  { note: '100% wrong & vague?\nSecond line.', author: 'Anne Martin', timestamp: '2026-11-21T10:27:00.000Z' })

describe('review comments in LaTeX', () => {
  it('writes a numbered marker with the note, escaped', () => {
    const tex = serializeDocument(doc([M.text('Spectra were '), note, M.text('.')]))
    expect(tex).toContain(REVIEW_PREAMBLE)
    expect(tex).toContain('\\highlight[id=AnneMartin, comment={100\\% wrong \\& vague?\\newline Second line.}]' +
      '{calibrated \\textbf{C 1s}}')
    expect(tex).toContain('\\usepackage[markup=underlined,authormarkup=none,authormarkuptext=name,commandnameprefix=ifneeded]{changes}')
    expect(tex).toContain('\\definechangesauthor[name={Anne Martin}')
    // The package before the column that draws its comments.
    expect(tex.indexOf('{changes}')).toBeLessThan(tex.indexOf('\\sethighlightmarkup'))
    expect(tex).not.toContain('todonotes')
    expect(tex).not.toContain('kcomment{')
    // Every note is a margin note (they stack): one in a table, a box or a
    // footnote waits for the next place one can go, none is drawn over the
    // column where it might cover another.
    expect(tex).toContain('\\AddToHook{env/table/after}{\\kRevFlush}')
    expect(tex).not.toContain('remember picture')
    // A page's notes that do not fit go on to the next page's column.
    expect(tex).toContain('\\IfFileExists{zref-savepos.sty}{\\usepackage{zref-savepos}}')
    expect(tex).toContain('from the page before')
  })

  it('sets up the review column for a comment inside a list item', () => {
    const d = M.document([M.list(true, [M.listItem([M.text('Design '), note])])], M.docMeta({ documentclass: 'article' }))
    const tex = serializeDocument(d)
    expect(tex).toContain(REVIEW_PREAMBLE)
    expect(tex).toContain('\\item Design \\highlight[id=AnneMartin')
  })

  it('adds nothing without comments', () => {
    const tex = serializeDocument(doc([M.text('Plain.')]))
    expect(tex).not.toContain('kRev')
    expect(tex).not.toContain('{changes}')
  })

  it('formats the date the same everywhere', () => {
    expect(commentDate('2026-01-05T23:59:00Z')).toBe('5 Jan 2026')
    expect(commentDate('')).toBe('')
  })

  it('reads the comment back, and drops the review column from the preamble', () => {
    const back = importTex(serializeDocument(doc([M.text('Spectra were '), note, M.text('.')])))
    const p = back.children.find((b: M.Block) => b.type === 'Paragraph') as M.Paragraph
    const c = p.children.find((n: M.Inline) => n.type === 'Comment') as M.Comment
    expect(c).toBeTruthy()
    expect(c.author).toBe('Anne Martin')
    expect(c.note).toBe('100% wrong & vague?\nSecond line.')
    // The changes package has no place for a date (the .ktex keeps it).
    expect(c.timestamp).toBe('')
    expect(back.meta.preamble_extras ?? '').not.toContain('kRevPaneW')
    // kTeX's own set-up of the changes package is not kept as the document's
    // preamble: written again, \definechangesauthor twice stops the compile.
    expect(back.meta.preamble_extras ?? '').not.toMatch(/changes|ktinserted|setaddedmarkup/)
    const again = serializeDocument(back)
    expect(again.match(/\\definechangesauthor/g)).toHaveLength(1)
    expect(again.split('\\begin{document}')[1]).toBe(serializeDocument(doc([M.text('Spectra were '), { ...note, timestamp: '' }, M.text('.')])).split('\\begin{document}')[1])
  })

  it('a comment with no note, and one in each markup the document shows', () => {
    const bare = M.comment([M.text('this')], { author: 'Anne Martin' })
    expect(serializeDocument(doc([bare]))).toContain('\\highlight[id=AnneMartin]{this}')
    for (const markup of ['simple', 'none', 'original'] as const) {
      const d = doc([M.text('Spectra were '), note, M.text('.')])
      const tex = serializeDocument({ ...d, meta: { ...d.meta, markup } })
      expect(tex).not.toContain('[final]{changes}')  // final takes comments out
      expect(tex).toContain('\\setaddedmarkup{#1}')
      expect(tex).toContain('\\highlight[id=AnneMartin')
    }
  })

  it('reads kTeX comments of before v653 (\\kcomment), date and all', () => {
    const tex = '\\documentclass{article}\n' + REVIEW_PREAMBLE_V1 + '\n\\begin{document}\nSpectra were ' +
      '\\kcomment[2026-11-21T10:27:00.000Z]{Anne Martin}{21 Nov 2026}{100\\% wrong \\& vague?\\par Second line.}{calibrated \\textbf{C 1s}}.\n\\end{document}\n'
    const back = importTex(tex)
    const c = (back.children[0] as M.Paragraph).children.find((n: M.Inline) => n.type === 'Comment') as M.Comment
    expect([c.author, c.note, c.timestamp]).toEqual(['Anne Martin', '100% wrong & vague?\nSecond line.', '2026-11-21T10:27:00.000Z'])
    expect(back.meta.preamble_extras ?? '').not.toContain('kRev')
  })

  it('a comment in a table cell: kept as \\kcomment inside kTeX, written as \\highlight, read back with its author', () => {
    const cell = 'A \\kcomment[2026-11-21T10:27:00.000Z]{Anne Martin}{21 Nov 2026}{cell note\\par more}{cell}'
    const d = M.document([M.table({ rows: [['Head', 'Other'], [cell, 'B']], header: true })], M.docMeta({ documentclass: 'article' }))
    const tex = serializeDocument(d)
    expect(tex).toContain('A \\highlight[id=AnneMartin, comment={cell note\\newline more}]{cell} & B')
    expect(tex).toContain('\\definechangesauthor[name={Anne Martin}')
    expect(tex).toContain(REVIEW_PREAMBLE)
    const back = importTex(tex).children.find((b: M.Block) => b.type === 'Table') as M.Table
    expect(back.rows[1][0]).toBe('A \\kcomment{Anne Martin}{}{cell note\\par more}{cell}')
  })

  it("a project's master sets up the comments and tracked changes of its documents", () => {
    const a = M.document([M.paragraph([M.text('A '), note, M.text(' and '), M.text('new', ['ins:Bob|2026-01-01'])])], M.docMeta({ documentclass: 'report' }))
    const b = M.document([M.paragraph([M.text('Plain.')])], M.docMeta({ documentclass: 'report' }))
    const proj = M.project({ meta: M.docMeta({ documentclass: 'report' }), chapters: [M.chapterEntry({ path: 'a.ktex' }), M.chapterEntry({ path: 'b.ktex' })] })
    const master = serializeProjectMaster(proj, [a, b])
    expect(master).toContain('{changes}')
    expect(master).toContain('\\definechangesauthor[name={Bob}')
    expect(master).toContain('\\definechangesauthor[name={Anne Martin}')
    expect(master).toContain(REVIEW_PREAMBLE)
    expect(serializeChapterBody(a)).toContain('\\highlight[id=AnneMartin')
    expect(serializeProjectMaster(proj, [b, b])).not.toContain('{changes}')
  })
})
