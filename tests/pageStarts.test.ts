// Where each PDF page starts, by SyncTeX: the block a page's first line
// comes from (core/synctex.ts pageStarts), so the page view's breaks stay
// right when the document repeats a sentence (the owner's test document:
// "This needs to be fun and nice." in every paragraph broke the first
// sheet a paragraph early).
import { describe, expect, it } from 'vitest'
import * as M from '../src/core/model.ts'
import { floatPlaces, pageStarts, parseSynctex } from '../src/core/synctex.ts'
import { docToPM } from '../src/editor/convert.ts'
import { anchorTargets } from '../src/editor/layout.ts'

const S = 'This needs to be fun and nice. '
const para = () => M.paragraph([M.text(S.repeat(14))])

describe('page starts from SyncTeX', () => {
  // Five blocks, a line each in the source with blank lines between:
  // page 1 holds lines 1-3 and paragraph 3's first two printed lines,
  // page 2 its last two and paragraph 4.
  const source = ['\\begin{document}', 'Heading', '', 'Para A', '', 'Para B', '', 'Para C', '', '\\end{document}'].join('\n')
  const blocks = ['Heading', 'Para A', 'Para B', 'Para C']
  const line = (l: number, top: number) => `(1,${l}:0,${top * 65536}:${300 * 65536},${8 * 65536},${2 * 65536}\n)`
  const syn = ['SyncTeX Version:1', 'Input:1:./document.tex', 'Content:', '{1',
    line(2, 10), line(5, 30), line(7, 50), line(7, 62), '}', '{2', line(7, 10), line(7, 22), line(9, 40), '}'].join('\n')
  it('names the block each page starts in, and how far into it', () => {
    const starts = pageStarts(parseSynctex(syn), 1, source, blocks)
    expect(starts).toEqual([{ block: 0, frac: 0 }, { block: 2, frac: 0.5 }])
  })

  it('the last paragraph\'s lines, made at \\end{document}, are still its own', () => {
    const src = ['\\begin{document}', 'Para A', '', 'Para B', '\\end{document}'].join('\n')
    const syn2 = ['SyncTeX Version:1', 'Input:1:document.tex', 'Content:', '{1', line(3, 10), line(5, 30), '}', '{2', line(5, 10), '}'].join('\n')
    expect(pageStarts(parseSynctex(syn2), 1, src, ['Para A', 'Para B'])).toEqual([{ block: 0, frac: 0 }, { block: 1, frac: 0.5 }])
  })

  it('the page then starts in that paragraph, not the first that has its words', () => {
    const pm = docToPM(M.document([M.section(1, [M.text('This will be a test')]), para(), para(), para(), para(), para()]))
    const plain = anchorTargets(pm, [[2, 'fun and nice. This needs']])
    const told = anchorTargets(pm, [[2, 'fun and nice. This needs', { block: 3, frac: 0.5 }]])
    let pos = 0
    for (let c = 0; c < 3; c++) pos += pm.child(c).nodeSize
    expect(told).toHaveLength(1)
    expect(told[0].pos).toBe(pos)
    expect(told[0].offset).toBeGreaterThan(100)
    expect(plain.length === 0 || plain[0].pos !== pos || plain[0].offset !== told[0].offset).toBe(true)
  })

  it('words that are not in the block named: the search decides as before', () => {
    const pm = docToPM(M.document([para(), M.paragraph([M.text('Something else entirely written here.')])]))
    const t = anchorTargets(pm, [[2, 'Something else entirely', { block: 0, frac: 0.5 }]])
    expect(t[0].pos).toBe(pm.child(0).nodeSize)
  })

  // Text A, a figure (two lines of source), text B: where LaTeX printed
  // the figure on its page tells the page view where to draw it.
  const fsrc = ['\\begin{document}', 'Para A', '', '\\begin{figure}[b]', '\\caption{F}', '\\end{figure}', '', 'Para B', '', '\\end{document}'].join('\n')
  const fblocks = ['Para A', '\\begin{figure}[b]\n\\caption{F}\n\\end{figure}', 'Para B']
  const isFig = [false, true, false]
  const page = (...boxes: string[]) => ['{1', ...boxes, '}']
  const at = (syn: string[]) => parseSynctex(['SyncTeX Version:1', 'Input:1:document.tex', 'Content:', ...syn].join('\n'))
  it('a figure at the foot of a page, at its top, in the text, or on a page of its own', () => {
    const foot = at(page(line(3, 10), line(9, 30), line(5, 200)))
    expect(floatPlaces(foot, 1, fsrc, fblocks, isFig)[1]).toEqual({ page: 1, where: 'bottom' })
    const top = at(page(line(5, 10), line(3, 40), line(9, 60)))
    expect(floatPlaces(top, 1, fsrc, fblocks, isFig)[1]).toEqual({ page: 1, where: 'top' })
    const here = at(page(line(3, 10), line(5, 40), line(9, 80)))
    expect(floatPlaces(here, 1, fsrc, fblocks, isFig)[1]).toEqual({ page: 1, where: 'here' })
    const own = at([...page(line(3, 10), line(9, 40)), ...page(line(5, 300))])
    expect(floatPlaces(own, 1, fsrc, fblocks, isFig)[1]).toEqual({ page: 2, where: 'page' })
  })

  it('a page with a figure at its top starts with the text under it', () => {
    const syn = at([...page(line(3, 10)), ...page(line(5, 10), line(9, 60))])
    expect(pageStarts(syn, 1, fsrc, fblocks, isFig)[1]).toEqual({ block: 2, frac: 0 })
  })
})
