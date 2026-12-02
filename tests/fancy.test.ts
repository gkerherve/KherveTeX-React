// Insert's fancier elements (core/fancy.ts) and Menu & Keys
// (core/menuKeys.ts): the LaTeX each writes for its package, what the
// page works out the same way (spreadsheet formulas, the barcode's check
// digit, the chess position), and that each reads back as itself.
import { describe, expect, it } from 'vitest'
import {
  chessFen, chessPosition, eanDigits, eanModules, evalFormula, FANCY_DEFAULTS, FANCY_KINDS, fancyPackages, fancyRender, gradientColors,
  plainTex, project, sheetFormula, sheetValues, _testing,
} from '../src/core/fancy.ts'
import { menuKeysLatex, parseMenuKeys } from '../src/core/menuKeys.ts'
import { parseWidget, widgetPreamble, widgetText } from '../src/core/widgets.ts'

describe('every element', () => {
  for (const k of FANCY_KINDS) {
    it(`${k} reads back as itself, and has a picture for the page`, () => {
      const text = widgetText(k, FANCY_DEFAULTS[k])
      expect(parseWidget(text)?.kind).toBe(k)
      const o = fancyRender(k, FANCY_DEFAULTS[k])
      expect(o.drawing || o.table).toBeTruthy()
      if (o.drawing) {
        expect(o.drawing.w).toBeGreaterThan(0)
        expect(o.drawing.h).toBeGreaterThan(0)
        expect(o.drawing.shapes.length).toBeGreaterThan(0)
      }
    })
  }

  it('loads the packages it uses', () => {
    const [pkgs, defs] = widgetPreamble(FANCY_KINDS.map(k => widgetText(k, FANCY_DEFAULTS[k])))
    for (const p of ['contour', 'shadowtext', 'pgfornament', 'dirtree', '[xfp]spreadtab', 'GS1', 'tkz-euclide', 'tikzlings', 'tikzducks', 'tikz']) expect(pkgs).toContain(p)
    expect(defs).toContain('decorations.text')
    expect(fancyPackages(new Set()).pkgs).toEqual([])
  })
})

describe('text effects', () => {
  const d = FANCY_DEFAULTS.wordart
  it('writes each effect with its package', () => {
    expect(_testing.wordArtLatex({ ...d, style: 'outline' })).toContain('\\contour{kWA}{\\textcolor{white}{Summer Festival}}')
    expect(_testing.wordArtLatex({ ...d, style: 'shadow' })).toContain('\\shadowtext{Summer Festival}')
    expect(_testing.wordArtLatex({ ...d, style: 'arc' })).toContain('text along path')
    expect(_testing.wordArtLatex({ ...d, style: 'plain', text: '50% & more' })).toContain('50\\% \\& more')
  })
  it('a gradient runs from the first colour to the second, a letter at a time', () => {
    const cs = gradientColors({ ...d, text: 'abc', color: '000000', color2: 'FFFFFF' })
    expect(cs).toEqual(['000000', '808080', 'FFFFFF'])
    expect(_testing.wordArtLatex({ ...d, style: 'gradient', text: 'abc', color: '000000', color2: 'FFFFFF' })).toContain('\\textcolor[HTML]{808080}{b}')
  })
})

describe('ornaments and folder trees', () => {
  it('a divider and a frame of four mirrored corners', () => {
    expect(_testing.ornamentLatex(FANCY_DEFAULTS.ornament)).toContain('\\pgfornament[width=8cm,color=kOR]{88}')
    const frame = _testing.ornamentLatex({ ...FANCY_DEFAULTS.ornament, style: 'frame' })
    for (const sym of ['symmetry=v', 'symmetry=h', 'symmetry=c']) expect(frame).toContain(sym)
    expect(frame).toContain('You are invited')
  })
  it('a folder tree as dirtree levels, folders bold, comments grey', () => {
    const t = _testing.dirTreeLatex(FANCY_DEFAULTS.dirtree)
    expect(t).toContain('.1 \\textbf{thesis/}.')
    expect(t).toContain('.2 main.tex\\quad{\\color{kDTc}\\itshape the whole thesis}.')
    expect(t).toContain('.3 introduction.tex.')
  })
})

describe('the spreadsheet table', () => {
  it('reads Excel\'s formulas as spreadtab does', () => {
    expect(sheetFormula('SUM(B2:B4)*2')).toBe('(b2+b3+b4)*2')
    expect(sheetFormula('AVERAGE(A1:B1)')).toBe('((a1+b1)/2)')
    expect(sheetFormula('MAX(C2:C3)+ROUND(D2;1)')).toBe('max(c2,c3)+round(d2,1)')
  })
  it('works them out as LaTeX will', () => {
    expect(evalFormula('2+3*4^2', () => 0)).toBe(50)
    expect(evalFormula('(1+1)/4', () => 0)).toBe(0.5)
    expect(sheetValues(FANCY_DEFAULTS.sheet)).toEqual([
      ['Item', 'Qty', 'Unit price', 'Cost'], ['Beakers', '12', '2.4', '28.8'], ['Pipettes', '30', '0.85', '25.5'],
      ['Gloves (box)', '4', '7.99', '31.96'], ['Total', '46', '', '86.26']])
  })
  it('marks a formula that refers to itself', () => {
    expect(sheetValues({ ...FANCY_DEFAULTS.sheet, header: false, rows: [['=A1+1']] })).toEqual([['#']])
  })
  it('writes text as @text and formulas rounded', () => {
    const t = _testing.sheetLatex(FANCY_DEFAULTS.sheet)
    expect(t).toContain('\\begin{spreadtab}{{tabular}{lrrr}}')
    expect(t).toContain('@Beakers & 12 & 2.4 & round(b2*c2,2)')
    expect(t).toContain('round((d2+d3+d4),2)')
  })
})

describe('barcodes', () => {
  it('works out the check digit, and an ISBN-10 becomes its ISBN-13', () => {
    expect(eanDigits({ ...FANCY_DEFAULTS.barcode, kind: 'ean13', code: '400638133393' })).toBe('4006381333931')
    expect(eanDigits({ ...FANCY_DEFAULTS.barcode, code: '978-3-16-148410-0' })).toBe('9783161484100')
    expect(eanDigits({ ...FANCY_DEFAULTS.barcode, code: '0-306-40615-2' })).toBe('9780306406157')
  })
  it('has the 95 modules of an EAN-13, guards included', () => {
    const m = eanModules('4006381333931')
    expect(m.length).toBe(95)
    expect(m.slice(0, 3)).toBe('202')
    expect(m.slice(45, 50)).toBe('02020')
    expect(_testing.barcodeLatex(FANCY_DEFAULTS.barcode)).toContain('\\EANBarcode[module_width=0.33mm,module_height=15mm]{9783161484100}')
  })
})

describe('chess', () => {
  it('plays the moves of a game', () => {
    expect(chessFen(FANCY_DEFAULTS.chess)).toBe('r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 1')
  })
  it('castles, takes en passant, tells two knights apart and promotes', () => {
    const d = (moves: string, fen = '') => ({ ...FANCY_DEFAULTS.chess, moves, fen })
    expect(chessFen(d('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O'))).toMatch(/^r1bqk1nr\/pppp1ppp\/2n5\/2b1p3\/2B1P3\/5N2\/PPPP1PPP\/RNBQ1RK1 b kq/)
    expect(chessFen(d('1. e4 a6 2. e5 d5 3. exd6'))).toMatch(/^rnbqkbnr\/1pp1pppp\/p2P4\/8\/8\/8\/PPPP1PPP\/RNBQKBNR b/)
    expect(chessFen(d('1. Nf3 Nf6 2. Nc3 Nc6 3. Nd4 Nd5 4. Ndb5'))).toMatch(/\/1N1n4\/8\/2N5\//)
    expect(chessFen(d('1. a8=Q', '8/P7/8/8/8/8/8/k6K w - - 0 1'))).toMatch(/^Q7/)
  })
  it('says which move it cannot play', () => {
    expect(chessPosition({ ...FANCY_DEFAULTS.chess, moves: '1. e5' }).error).toContain('e5')
  })
})

describe('annotated equations and 3D', () => {
  it('shows maths as plain text on the page', () => {
    expect(plainTex('\\frac{a}{b} + c^2 \\alpha')).toBe('a/b + c² α')
  })
  it('boxes the labelled parts in one TikZ picture, one pass enough', () => {
    const t = _testing.annotEqLatex({ ...FANCY_DEFAULTS.annoteq, id: 'abc' })
    expect(t).toContain('(n0) at (0,0) {$\\displaystyle E$}')
    expect(t).toContain('{energy}')
    expect(t).not.toContain('remember picture')
  })
  it('projects as tikz-3dplot\'s \\tdplotsetmaincoords{70}{110}', () => {
    const { P } = project(70, 110)
    const c = (v: number) => Math.round(v * 1000) / 1000
    expect(P([1, 0, 0]).map(c)).toEqual([-0.342, -0.321])
    expect(P([0, 1, 0]).map(c)).toEqual([0.94, -0.117])
    expect(P([0, 0, 1]).map(c)).toEqual([0, 0.94])
  })
  it('a construction is drawn with tkz-euclide', () => {
    const t = _testing.constructLatex(FANCY_DEFAULTS.construct)
    expect(t).toContain('\\tkzDefPoints{')
    expect(t).toContain('\\tkzDrawSegments')
  })
  it('animals scaled to the height asked', () => {
    expect(_testing.animalsLatex({ animals: 'bear, unicorn', size: 2.5, caption: 'Hi' })).toMatch(/\\scalebox\{[\d.]+\}\{\\begin\{tikzpicture\}\\bear\\end\{tikzpicture\}\}/)
  })
})

describe('Menu & Keys', () => {
  it('writes menukeys\' commands and reads them back', () => {
    expect(menuKeysLatex('keys', 'Ctrl + Shift + s')).toBe('\\keys{\\ctrl + \\shift + S}')
    expect(menuKeysLatex('menu', 'File > Save As')).toBe('\\menu{File > Save As}')
    expect(menuKeysLatex('directory', 'Users/me/my_docs')).toBe('\\directory{Users/me/my\\_docs}')
    expect(parseMenuKeys('\\keys{\\ctrl + \\shift + S}')).toEqual({ kind: 'keys', items: ['ctrl', '⇧', 'S'] })
    expect(parseMenuKeys('\\directory{Users/me/my\\_docs}')).toEqual({ kind: 'directory', items: ['Users', 'me', 'my_docs'] })
    expect(parseMenuKeys('\\textbf{x}')).toBeNull()
  })
  it('loads menukeys when the text uses it', () => {
    expect(widgetPreamble(['See \\menu{File > Save}'])[0]).toContain('menukeys')
  })
})
