// Posters with freely placed blocks (v629): \kTblock{x}{y}{w}{colour}{Title}{...}.
import { describe, expect, it } from 'vitest'
import * as M from '../src/core/model.ts'
import { posterFreeOpen, serializeDocument } from '../src/core/serializer.ts'
import { importTex } from '../src/core/importers.ts'
import { parsePosterHead } from '../src/editor/atomicRaw.ts'

const poster = (heads: string[]) => {
  const meta = M.docMeta({ title: 'P', documentclass: 'tikzposter', class_options: 'a1paper,portrait' })
  meta.packages = [...meta.packages, 'hyperref']
  return M.document(heads.flatMap(h => [M.rawLatex(h), M.paragraph([M.text('Body.')]), M.rawLatex('}')]), meta)
}

describe('freely placed poster blocks', () => {
  it('a title line reads back as it was written', () => {
    const h = { free: true, x: 2.5, y: 14, w: 27.5, color: 'C62828', title: 'Results' }
    const text = posterFreeOpen(h)
    expect(text).toBe('\\kTblock{2.5}{14}{27.5}{C62828}{Results}{')
    expect(parsePosterHead(text)).toEqual(h)
    expect(parsePosterHead(posterFreeOpen({ ...h, color: '', title: '' }))).toMatchObject({ color: '', title: '' })
    expect(parsePosterHead('\\block{Old}{')).toMatchObject({ free: false, title: 'Old' })
  })
  it('the poster defines \\kTblock only when it places blocks, and gets the hyperref fix', () => {
    const free = serializeDocument(poster([posterFreeOpen({ x: 2, y: 20, w: 26, color: '', title: 'A' })]))
    expect(free).toContain('\\newcommand\\kTblock[6]')
    expect(free).toContain('\\kTblock{2}{20}{26}{}{A}{')
    expect(free).toContain('\\let\\HyperFirstAtBeginDocument\\@firstofone')
    const cols = serializeDocument(poster(['\\block{A}{']))
    expect(cols).not.toContain('\\kTblock')
  })
  it('reading the LaTeX back drops what kTeX writes itself', () => {
    const tex = serializeDocument(poster([posterFreeOpen({ x: 2, y: 20, w: 26, color: '1F6FB5', title: 'A' })]))
    const back = importTex(tex)
    expect(back.meta.preamble_extras).not.toContain('kTblock')
    expect(back.meta.preamble_extras).not.toContain('HyperFirstAtBeginDocument')
    expect(serializeDocument(back).match(/\\newcommand\\kTblock/g)).toHaveLength(1)
  })
})
