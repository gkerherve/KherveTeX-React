// SyncTeX (core/synctex.ts): where a block of LaTeX was printed, so the
// page view can show a block it cannot draw as its piece of the PDF.
import { describe, expect, it } from 'vitest'
import { blockLines, blockRegions, parseSynctex, regionsOf } from '../src/core/synctex.ts'

// A box record: TeX points from the page's top left (h, v = its baseline).
const sp = (pt: number) => Math.round(pt * 65536)
const rec = (kind: string, line: number, h: number, v: number, w: number, ht: number, dp = 0, tag = 1) =>
  `${kind}${tag},${line}:${sp(h)},${sp(v)}:${sp(w)},${sp(ht)},${sp(dp)}`
// A line of text (an hbox with one word in it), closed.
const textLine = (line: number, v: number, x = 100, w = 400) => [rec('(', line, x, v, w, 8, 2), rec('h', line, x, v, 30, 8, 2), ')']

// A page as LaTeX ships it: the page, the head / body / foot stack, the
// column with its lines. `outputLine`: the line TeX was reading when the
// page went out.
function page(n: number, outputLine: number, body: string[], more: string[] = []): string[] {
  return [
    `{${n}`,
    rec('[', outputLine, 72, 800, 460, 760),
    rec('[', outputLine, 100, 800, 400, 780),
    rec('(', outputLine, 100, 50, 400, 10), rec('h', outputLine, 100, 50, 60, 8, 2), ')',
    rec('[', outputLine, 100, 770, 400, 700),
    ...body,
    ']',
    rec('(', outputLine, 100, 800, 400, 8), rec('h', outputLine, 290, 800, 10, 8), ')',
    ...more,
    ']', ']',
    `}${n}`,
  ]
}

const file = (pages: string[][]) => ['SyncTeX Version:1', 'Input:1:/build/document.tex', 'Input:2:/cache/article.cls', 'Output:pdf',
  'Magnification:1000', 'Unit:1', 'X Offset:0', 'Y Offset:0', 'Content:', '!100', ...pages.flat(), 'Postamble:', 'Count:10'].join('\n')

// TeX points to PDF points.
const bp = (pt: number) => pt * 72 / 72.27

describe('SyncTeX', () => {
  it('reads the input files and each page\'s boxes, in PDF points from the top left', () => {
    const d = parseSynctex(file([page(1, 30, textLine(10, 120)), page(2, 60, textLine(40, 120))]))
    expect([...d.inputs]).toEqual([[1, '/build/document.tex'], [2, '/cache/article.cls']])
    expect(d.pages.length).toBe(2)
    const root = d.pages[0][0]
    expect(root.x).toBeCloseTo(bp(72), 3)
    expect(root.top).toBeCloseTo(bp(40), 3)
    expect(root.bottom).toBeCloseTo(bp(800), 3)
    expect(root.kids.length).toBe(1)
  })

  it('finds the piece of the page a block\'s lines printed, and the room around it', () => {
    // A paragraph (made at line 10), the block's two boxes (lines 12-14), a paragraph (line 16).
    const body = [...textLine(10, 120), rec('[', 14, 100, 200, 400, 60, 5), ...textLine(13, 170), ']', ...textLine(16, 240)]
    const d = parseSynctex(file([page(1, 30, body)]))
    const [r, ...rest] = regionsOf(d, 1, 12, 14)
    expect(rest).toEqual([])
    expect(r.page).toBe(1)
    expect(r.y0).toBeCloseTo(bp(140), 3)
    expect(r.y1).toBeCloseTo(bp(205), 3)
    expect(r.x0).toBeCloseTo(bp(100), 3)
    expect(r.x1).toBeCloseTo(bp(500), 3)
    expect(r.left).toBeCloseTo(0, 3)
    // The paragraph above ends at 122, the one below starts at 232.
    expect(r.above).toBeCloseTo(bp(18), 3)
    expect(r.below).toBeCloseTo(bp(27), 3)
    // Lines nothing was printed from: nothing.
    expect(regionsOf(d, 1, 20, 25)).toEqual([])
  })

  it('never takes the page itself, its running head or its foot for a block', () => {
    // The page went out while TeX read the block's line 13 (the block is
    // what filled it): the page's own boxes carry that line.
    const d = parseSynctex(file([
      page(1, 13, textLine(10, 120)),
      page(2, 30, [rec('[', 14, 100, 300, 400, 200), ...textLine(13, 150), ']']),
    ]))
    const rs = regionsOf(d, 1, 12, 14)
    expect(rs.map(r => r.page)).toEqual([2])
    expect(rs[0].y0).toBeCloseTo(bp(100), 3)
    expect(rs[0].y1).toBeCloseTo(bp(300), 3)
    expect(rs[0].above).toBeNull()
    expect(rs[0].below).toBeNull()
  })

  it('a block alone on its page is its text, not the page with its number', () => {
    // (the page went out at line 13, inside the block)
    const d = parseSynctex(file([page(1, 13, [rec('[', 14, 100, 770, 400, 650), ...textLine(13, 400), ']'])]))
    const [r] = regionsOf(d, 1, 12, 14)
    expect(r.y0).toBeCloseTo(bp(120), 3)
    expect(r.y1).toBeCloseTo(bp(770), 3)
  })

  it('a block over two pages is a piece on each', () => {
    const d = parseSynctex(file([
      page(1, 13, [...textLine(10, 120), ...textLine(12, 700), ...textLine(12, 712)]),
      page(2, 30, [...textLine(13, 100), ...textLine(20, 130)]),
    ]))
    expect(regionsOf(d, 1, 12, 14).map(r => [r.page, Math.round(r.y0 * 72.27 / 72), Math.round(r.y1 * 72.27 / 72)])).toEqual([[1, 692, 714], [2, 92, 102]])
  })

  it('a rule goes with the box it is in (SyncTeX gives it the page\'s line, not its own)', () => {
    const body = [...textLine(10, 120), rec('[', 14, 100, 200, 400, 60), rec('r', 30, 100, 200, 400, 0.4), ...textLine(13, 170), ']']
    const d = parseSynctex(file([page(1, 30, body)]))
    const [r] = regionsOf(d, 1, 12, 14)
    expect(r.y0).toBeCloseTo(bp(140), 3)
    expect(r.y1).toBeCloseTo(bp(200), 3)
  })

  it('in two columns, a block is placed from its own column', () => {
    const column = (x: number, lines: string[]) => [rec('[', 30, x, 770, 190, 700), ...lines, ']']
    const body = [rec('(', 30, 100, 770, 400, 700), ...column(100, textLine(10, 120, 100, 190)), ...column(310, textLine(13, 150, 330, 150)), ')']
    const d = parseSynctex(file([page(1, 30, body)]))
    const [r] = regionsOf(d, 1, 12, 14)
    expect(r.x0).toBeCloseTo(bp(330), 3)
    expect(r.left).toBeCloseTo(bp(20), 3)
  })
})

describe('a block\'s lines in the LaTeX source', () => {
  const src = ['\\documentclass{article}', '\\newcommand{\\x}{y}', '\\begin{document}', '', 'Some text.', '', '\\begin{algorithm}[H]', '\\KwIn{x}',
    '\\end{algorithm}', '', 'More text.', '', '\\noindent\\rule{\\textwidth}{0.4pt}', '', '\\begin{algorithm}[H]', '\\KwIn{x}', '\\end{algorithm}', '',
    '\\end{document}', ''].join('\n')
  const alg = '\\begin{algorithm}[H]\n\\KwIn{x}\n\\end{algorithm}'

  it('finds each block in order, the same LaTeX twice as two places', () => {
    expect(blockLines(src, [alg, '\\noindent\\rule{\\textwidth}{0.4pt}', alg + '\n'])).toEqual([[7, 9], [13, 13], [15, 17]])
  })
  it('gives nothing for a block that is not there, or only inside another line', () => {
    expect(blockLines(src, ['\\begin{tikzpicture}\\end{tikzpicture}', '\\KwIn{y}'])).toEqual([null, null])
    expect(blockLines(src, ['text.'])).toEqual([null])
  })
  it('looks in the document, not in the preamble', () => {
    expect(blockLines('\\newcommand{\\x}{y}\n\\begin{document}\n\\newcommand{\\x}{y}\n\\end{document}\n', ['\\newcommand{\\x}{y}'])).toEqual([[3, 3]])
  })
  it('a block that starts a paragraph is printed where the paragraph ends, at the blank line after it', () => {
    // The rule's line is made at line 14 (the blank line), holding a box of line 13.
    const body = [...textLine(11, 120), rec('(', 14, 100, 150, 400, 0.4), rec('(', 13, 100, 150, 400, 0.4), ')', ')']
    const d = parseSynctex(file([page(1, 30, body)]))
    const [alg1, rule] = blockRegions(d, 1, src, [alg, '\\noindent\\rule{\\textwidth}{0.4pt}'])
    expect(alg1).toEqual([])
    expect(rule.length).toBe(1)
    expect(rule[0].y1 - rule[0].y0).toBeCloseTo(bp(0.4), 3)
  })
})
