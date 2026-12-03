// The Picture tab (Word's Picture Format): a figure's crop, turn, flip and
// border as LaTeX draws them, kept in the .ktex; and the corrections made
// in the picture's pixels.
import { describe, expect, it } from 'vitest'
import * as M from '../src/core/model.ts'
import { adjustPixels, hasAdjust } from '../src/core/pictureAdjust.ts'
import { fromJson as documentFromJson, toJson as documentToJson } from '../src/core/model.ts'
import { lookPackages, pictureInclude, serializeDocument } from '../src/core/serializer.ts'

describe('the picture\'s look in LaTeX', () => {
  it('untouched: plain \\includegraphics', () => {
    expect(pictureInclude('0.5\\textwidth', 'a.png')).toBe('\\includegraphics[width=0.5\\textwidth]{a.png}')
    expect(lookPackages(undefined)).toEqual([])
  })
  it('cropped and turned by adjustbox, sized last', () => {
    expect(pictureInclude('0.5\\textwidth', 'a.png', { crop: [0.1, 0.2, 0, 0.05], rotate: 90 }))
      .toBe('\\adjincludegraphics[trim={{0.1\\width} {0.05\\height} {0\\width} {0.2\\height}},clip,angle=-90,width=0.5\\textwidth]{a.png}')
    expect(lookPackages({ rotate: 90 })).toEqual(['adjustbox'])
  })
  it('any angle', () => {
    expect(pictureInclude('4cm', 'a.png', { rotate: 30 })).toBe('\\adjincludegraphics[angle=-30,width=4cm]{a.png}')
  })
  it('flipped and framed', () => {
    const t = pictureInclude('4cm', 'a.png', { flip: 'h', border: 1.5, border_color: 'c62828' })
    expect(t).toContain('\\reflectbox{\\includegraphics[width=4cm]{a.png}}')
    expect(t).toContain('\\setlength{\\fboxrule}{1.5pt}\\fcolorbox[HTML]{C62828}{FFFFFF}')
    expect(pictureInclude('4cm', 'a.png', { flip: 'v' })).toBe('\\scalebox{1}[-1]{\\includegraphics[width=4cm]{a.png}}')
  })
  it('the document loads what the look needs, and keeps it in the .ktex', () => {
    const doc = M.document([M.figure({ path: 'a.png', look: { crop: [0.1, 0, 0, 0], border: 1 } })])
    const tex = serializeDocument(doc)
    expect(tex).toContain('\\usepackage{adjustbox}')
    expect(tex).toContain('\\adjincludegraphics')
    const back = documentFromJson(documentToJson(doc))
    expect((back.children[0] as M.Figure).look).toEqual({ crop: [0.1, 0, 0, 0], border: 1 })
    // A figure as inserted: no look in its JSON.
    expect(documentToJson(M.document([M.figure({ path: 'a.png' })]))).not.toContain('look')
  })
})

describe('corrections in the pixels', () => {
  const px = () => new Uint8ClampedArray([200, 100, 50, 255])
  it('brightness and contrast', () => {
    const a = px(); adjustPixels(a, { brightness: 0.2 })
    expect([...a]).toEqual([251, 151, 101, 255])
    const b = px(); adjustPixels(b, { contrast: -0.4 })
    expect([...b]).toEqual([171, 111, 81, 255])
  })
  it('recolour', () => {
    const g = px(); adjustPixels(g, { recolor: 'grayscale' })
    expect(g[0]).toBe(g[1]); expect(g[1]).toBe(g[2])
    const bw = px(); adjustPixels(bw, { recolor: 'bw' })
    expect([...bw].slice(0, 3)).toEqual([0, 0, 0])
    const sat = px(); adjustPixels(sat, { saturation: 0 })
    expect(sat[0]).toBe(sat[2])
  })
  it('knows when a copy is needed', () => {
    expect(hasAdjust({ crop: [0.1, 0, 0, 0] })).toBe(false)
    expect(hasAdjust({ saturation: 1 })).toBe(false)
    expect(hasAdjust({ recolor: 'sepia' })).toBe(true)
  })
})

describe('crop with the mouse', () => {
  it('moves the edge each handle holds, as shares of the whole picture', async () => {
    const { croppedEdges } = await import('../src/editor/views.ts')
    expect(croppedEdges('w', [0, 0, 0, 0], 0.2, 0.5)).toEqual([0.2, 0, 0, 0])
    expect(croppedEdges('se', [0.1, 0, 0, 0], -0.25, -0.1)).toEqual([0.1, 0, 0.25, 0.1])
    expect(croppedEdges('n', [0, 0.3, 0, 0], 0, -0.5)).toEqual([0, 0, 0, 0])
  })
  it('keeps at least 5 % of the picture', async () => {
    const { croppedEdges } = await import('../src/editor/views.ts')
    const [l, , r] = croppedEdges('e', [0.5, 0, 0, 0], -0.9, 0)
    expect(1 - l - r).toBeCloseTo(0.05)
  })
})
