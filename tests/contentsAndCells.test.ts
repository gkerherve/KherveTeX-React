// The page view's table of contents and lists as the PDF prints them, a
// caption's maths, and a table cell's maths.
import { describe, expect, it } from 'vitest'
import * as M from '../src/core/model.ts'
import { docToPM, captionHtml } from '../src/editor/convert.ts'
import { setChapterClass } from '../src/editor/chapters.ts'
import { tocEntries } from '../src/editor/toc.ts'
import { folioOf } from '../src/app/pageAnchors.ts'

const h = (level: number, s: string, numbered = true) => M.section(level, [M.text(s)], numbered)
const fig = (cap: string) => M.figure({ path: 'a.png', caption: cap })

describe('contents', () => {
  it('lists the subsections in a class with chapters (Heading 2 is a section)', () => {
    setChapterClass(true)
    const doc = docToPM(M.document([h(0, 'Intro'), h(2, 'Background'), h(3, 'Detail'), h(4, 'Too deep')]))
    expect(tocEntries(doc, 'tableofcontents', null, new Map()).map(e => [e.text, e.level])).toEqual([['Intro', 0], ['Background', 1], ['Detail', 2]])
  })
  it('leaves out the unnumbered headings of a whole project, as its PDF does', () => {
    setChapterClass(true)
    const body = [h(0, 'Declaration', false), h(0, 'Intro')]
    const single = docToPM(M.document(body))
    const project = docToPM(M.document([M.rawLatex('% ===== KHERVETEX DOCUMENT: a.ktex ====='), ...body]))
    expect(tocEntries(single, 'tableofcontents', null, new Map()).map(e => e.text)).toEqual(['Declaration', 'Intro'])
    expect(tocEntries(project, 'tableofcontents', null, new Map()).map(e => e.text)).toEqual(['Intro'])
  })
  it('numbers the figures by chapter, the room only above a chapter\'s first', () => {
    setChapterClass(true)
    const doc = docToPM(M.document([h(0, 'One'), fig('A'), fig('B'), h(0, 'Two'), fig('C')]))
    expect(tocEntries(doc, 'listoffigures', null, new Map()).map(e => [e.number, !!e.chapterStart])).toEqual([['1.1', true], ['1.2', false], ['2.1', true]])
  })
  it('reads a page\'s printed number from its foot', () => {
    expect(folioOf({ width: 600, height: 800, spans: [{ text: 'iii', x: 300, baseline: 770, size: 10, font: '', top: 760, bottom: 772 }] })).toBe('iii')
    expect(folioOf({ width: 600, height: 800, spans: [{ text: 'Chapter 2', x: 300, baseline: 30, size: 10, font: '', top: 20, bottom: 32 }] })).toBe('')
  })
})

describe('caption maths', () => {
  it('prints Greek letters, sub- and superscripts', () => {
    expect(captionHtml('Cu K$\\alpha$ of TiO$_2$ at 2$\\theta$')).toBe('Cu Kα of TiO<sub>2</sub> at 2θ')
    expect(captionHtml('$x_\\mathrm{sub}$ and 10$^{-3}$')).toBe('<i>x</i><sub>sub</sub> and 10<sup>-3</sup>')
    expect(captionHtml('a --- b -- c')).toBe('a — b – c')
  })
})
