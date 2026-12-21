import { describe, expect, it } from 'vitest'
import { isoDate, isoDateTime, isoTimestamp } from '../src/core/dateFormat.ts'
import { NUCLEI, nmrTableRows, pickNuclei } from '../src/core/nmr.ts'
import { importPlotText, MAX_PLOT_ROWS } from '../src/core/plotImport.ts'
import { parsePlotData } from '../src/core/science.ts'
import { aplCharTex, aplFontChars } from '../src/core/apl.ts'
import { document, paragraph, text } from '../src/core/model.ts'
import { serializeDocument } from '../src/core/serializer.ts'

describe('ISO dates', () => {
  it('pads months, days, hours', () => {
    const d = new Date(2026, 0, 5, 7, 3, 9)
    expect(isoDate(d)).toBe('2026-01-05')
    expect(isoDateTime(d)).toBe('2026-01-05 07:03')
    expect(isoTimestamp(d)).toMatch(/^2026-01-05T07:03:09(Z|[+-]\d\d:\d\d)$/)
  })
})

describe('NMR nuclei', () => {
  it('reads nuclei in any spelling', () => {
    const { nuclei, unknown } = pickNuclei('1H, C-13, N15, ¹⁹F, Pt, 999Xx')
    expect(nuclei.map(n => `${n.mass}${n.symbol}`)).toEqual(['1H', '13C', '15N', '19F', '195Pt'])
    expect(unknown).toEqual(['999Xx'])
    expect(pickNuclei('all').nuclei.length).toBe(NUCLEI.length)
    expect(pickNuclei('Cl').nuclei.map(n => n.mass)).toEqual([35, 37])
  })
  it('receptivities agree with γ, spin and abundance', () => {
    const I = (s: string) => { const [a, b] = s.split('/').map(Number); return b ? a / b : a }
    const D = (n: typeof NUCLEI[0]) => Math.abs(n.gamma) ** 3 * I(n.spin) * (I(n.spin) + 1) * (n.abundance ?? 0)
    for (const n of NUCLEI) if (n.rH) expect(Math.abs(D(n) / D(NUCLEI[0]) / n.rH - 1)).toBeLessThan(0.01)
  })
  it('makes a header row and Larmor frequencies', () => {
    const rows = nmrTableRows(pickNuclei('1H, 13C').nuclei, 500)
    expect(rows[0][0]).toBe('Nucleus')
    expect(rows[1]).toContain('$500.00$')
    expect(rows[2]).toContain('$125.73$')
  })
})

describe('Data Plot import', () => {
  it('reads CSV with a header and notes above it', () => {
    const r = importPlotText('\uFEFFSample: TiO2\n# exported\nBE (eV),Counts\r\n470.5,120\r\n470.0,125\r\n')
    expect(r.names).toEqual(['BE (eV)', 'Counts'])
    expect(r.data).toBe('BE (eV), Counts\n470.5, 120\n470.0, 125')
    expect(parsePlotData(r.data).ys[0]).toEqual([120, 125])
  })
  it('reads semicolons with decimal commas, tabs and spaces', () => {
    expect(importPlotText('x;y\n1,5;2,25\n').data).toBe('x, y\n1.5, 2.25')
    expect(importPlotText('1\t2\t3\n4\t5\t6\n').data).toBe('1, 2, 3\n4, 5, 6')
    expect(importPlotText('  1  2e3\n  3  -4.5E-1\n').data).toBe('1, 2e3\n3, -4.5E-1')
  })
  it('thins very long files', () => {
    const big = Array.from({ length: MAX_PLOT_ROWS * 2 + 1 }, (_, i) => `${i} ${i}`).join('\n')
    const r = importPlotText(big)
    expect(r.thinned).toBe(3)
    expect(r.points).toBeLessThanOrEqual(MAX_PLOT_ROWS)
  })
})

describe('APL symbols', () => {
  it('draws APL characters from FreeMono, leaves arrows alone', () => {
    expect(aplFontChars('x ← ⍴⍳ → y', () => false)).toEqual(['⍳', '⍴'])
    expect(aplCharTex('⍴')).toBe('\\kTapl{"2374}')
    const tex = serializeDocument(document([paragraph([text('avg ← {(+⌿⍵)÷≢⍵}')])]))
    expect(tex).toContain('FreeMono.otf')
    expect(tex).toContain('\\catcode`⍵=\\active')
    expect(tex).not.toContain('\\catcode`←=\\active')
  })
})
