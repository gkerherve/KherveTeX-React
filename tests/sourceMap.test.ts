// Show in Visual / Code / PDF (core/sourceMap.ts): a place in the page's
// text carried to the LaTeX the serializer writes, and back, exactly.
import { describe, expect, it } from 'vitest'
import * as M from '../src/core/model.ts'
import { serializeDocument } from '../src/core/serializer.ts'
import {
  blockAtOffset, contextWords, findInKeys, findWordInContext, latexPlain, locateBlocks, mapOffset, plainIndex,
  sourceOffset, words,
} from '../src/core/sourceMap.ts'

const doc = M.document([
  M.title([M.text('A study of the sea')]),
  M.section(1, [M.text('Introduction')]),
  M.paragraph([M.text('The sea is '), M.text('very', ['bold']), M.text(' deep & the sea is cold; the end.')]),
  M.paragraph([M.text('Energy is '), M.mathInline('E = mc^2'), M.text(', as the sea said.')]),
  M.list(false, [M.listItem([M.text('first item of the sea')]), M.listItem([M.text('second item of the sea')])]),
  M.section(1, [M.text('Results')]),
  M.paragraph([M.text('The sea is deep again.')]),
])
// The page's text of each block (what syncPlace.blockText gives).
const texts = ['A study of the sea', 'Introduction', 'The sea is very deep & the sea is cold; the end.',
  'Energy is  , as the sea said.', 'first item of the sea\nsecond item of the sea', 'Results', 'The sea is deep again.']
const src = serializeDocument(doc)

describe('sourceMap', () => {
  it('finds every block in the LaTeX, in order', () => {
    const spans = locateBlocks(src, doc.children)
    expect(spans.every(Boolean)).toBe(true)
    for (let i = 2; i < spans.length; i++) expect(spans[i]![0]).toBeGreaterThanOrEqual(spans[i - 1]![1])
    expect(src.slice(...spans[0]!)).toContain('\\title{A study of the sea}')
    expect(spans[0]![1]).toBeLessThan(src.indexOf('\\begin{document}') + 1)
    expect(src.slice(...spans[1]!)).toContain('Introduction')
    expect(src.slice(...spans[6]!)).toContain('deep again')
  })

  it('carries a caret from the page to the very word in the LaTeX and back', () => {
    const spans = locateBlocks(src, doc.children)
    // The second "sea" of block 2 (not the first, not block 6's).
    const text = texts[2]
    const caret = text.indexOf('sea', text.indexOf('sea') + 1) + 1
    const span = spans[2]!
    const plain = latexPlain(src, span[0], span[1])
    const at = sourceOffset(plain, mapOffset(text, plain.text, caret), span[1])
    expect(src.slice(at - 1, at + 2)).toBe('sea')
    expect(src.slice(span[0], at)).toContain('\\textbf{very}')
    // Back: same block, same letter.
    expect(blockAtOffset(spans, at)).toBe(2)
    expect(mapOffset(plain.text, text, plainIndex(plain, at))).toBe(caret)
  })

  it('finds a list item and a word after an equation', () => {
    const spans = locateBlocks(src, doc.children)
    const at = src.indexOf('second item')
    expect(blockAtOffset(spans, at)).toBe(4)
    const plain = latexPlain(src, spans[4]![0], spans[4]![1])
    expect(texts[4].slice(mapOffset(plain.text, texts[4], plainIndex(plain, at)))).toMatch(/^second item/)
    const p3 = latexPlain(src, spans[3]![0], spans[3]![1])
    const said = src.indexOf('said')
    expect(texts[3].slice(mapOffset(p3.text, texts[3], plainIndex(p3, said)))).toBe('said.')
  })

  it('reads the printed text out of LaTeX', () => {
    expect(latexPlain('\\textbf{Bold} 50\\% of $x^2$ \\cite{k} text~here').text.replace(/\s+/g, ' ').trim())
      .toBe('Bold 50% of text here')
  })

  it('finds a clicked word by the words around it', () => {
    const t = 'the sea is deep and the sea is cold'
    const r = findWordInContext(t, ['the', 'sea', 'is', 'cold'], 1)
    expect(r && t.slice(r[0], r[1])).toBe('sea')
    expect(r![0]).toBe(t.lastIndexOf('sea'))
    const ctx = contextWords(t, t.lastIndexOf('sea') + 1, 2, 2)
    expect(ctx.words[ctx.index]).toBe('sea')
    const keys = words(t).map(w => w.key)
    expect(findInKeys(keys, ['The', 'SEA', 'is', 'cold'], 1)).toBe(6)
  })
})

// A real tectonic --synctex compile of a section, a paragraph, a list, a
// section and a last paragraph (tests/fixtures/synctex_nav).
describe('SyncTeX both ways', async () => {
  const { readFileSync } = await import('node:fs')
  const { gunzipSync, strFromU8 } = await import('fflate')
  const { lineAt, mainTag, parseSynctex, regionsOf } = await import('../src/core/synctex.ts')
  const { lineOf, lineStart } = await import('../src/core/sourceMap.ts')
  const dir = new URL('./fixtures/synctex_nav/', import.meta.url)
  const src = readFileSync(new URL('t.tex', dir), 'utf8')
  const data = parseSynctex(strFromU8(gunzipSync(readFileSync(new URL('t.synctex.gz', dir)))))
  const tag = mainTag(data, '/any/where/t.tex')!
  const long = (w: string) => Array.from({ length: 60 }, (_, i) => `${w}${i}`).join(' ')
  const blocks = [
    M.section(1, [M.text('Introduction')]),
    M.paragraph([M.text('Alpha words ' + long('alpha') + ' end of alpha.')]),
    M.list(false, [M.listItem([M.text('first bullet item here')]), M.listItem([M.text('second bullet item here')])]),
    M.section(1, [M.text('Methods')]),
    M.paragraph([M.text('Beta words ' + long('beta') + ' end of beta.')]),
  ]
  const spans = locateBlocks(src, blocks)

  it('each block is printed somewhere, and any point of it leads back to it', () => {
    expect(tag).toBe(1)
    blocks.forEach((_, b) => {
      const sp = spans[b]!
      const l0 = lineOf(src, sp[0])
      const next = spans.slice(b + 1).find(r => !!r && r[0] > sp[1])
      const l1 = next ? lineOf(src, next[0]) - 1 : lineOf(src, src.indexOf('\\end{document}'))
      const regs = regionsOf(data, tag, l0, l1)
      expect(regs.length).toBeGreaterThan(0)
      for (const r of regs) {
        for (const [x, y] of [[(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2], [r.x0 + 5, r.y0 + 3], [r.x1 - 5, r.y1 - 3]]) {
          expect(blockAtOffset(spans, lineStart(src, lineAt(data, tag, r.page, x, y)!))).toBe(b)
        }
      }
    })
  })

  it('a list item is found on its own line', () => {
    const one = regionsOf(data, tag, lineOf(src, src.indexOf('first bullet')), lineOf(src, src.indexOf('first bullet')) + 1)
    const two = regionsOf(data, tag, lineOf(src, src.indexOf('second bullet')), lineOf(src, src.indexOf('second bullet')) + 1)
    expect(one).toHaveLength(1)
    expect(two).toHaveLength(1)
    expect(two[0].y0).toBeGreaterThan(one[0].y1)
  })
})
