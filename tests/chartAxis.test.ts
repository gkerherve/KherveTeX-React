// The chart's value axis: start at 0 or at the data, and a typed min / max.
import { describe, expect, it } from 'vitest'
import { chartDrawing, chartRange, MORE_DEFAULTS, type ChartData } from '../src/core/widgetsMore.ts'

const chart = (over: Partial<ChartData>): ChartData =>
  ({ ...structuredClone(MORE_DEFAULTS.chart), ...over })

const ticks = (d: ChartData) => chartDrawing(d).shapes
  .filter(s => s.t === 'text' && (s as { anchor?: string }).anchor === 'east' && (s as { size?: number }).size === 8)
  .map(s => (s as { s: string }).s)

describe('chart value axis', () => {
  it('starts at 0 by default, as before', () => {
    const r = chartRange(chart({}), [85, 78, 91, 80])
    expect(r.lo).toBe(0)
    expect(r.hi).toBeGreaterThanOrEqual(91)
    expect(ticks(chart({}))[0]).toBe('0')
  })
  it('an old chart without the setting still starts at 0', () => {
    const d = chart({}); delete d.zero; delete d.min; delete d.max
    expect(chartRange(d, [85, 91]).lo).toBe(0)
  })
  it('can start near the smallest value', () => {
    const r = chartRange(chart({ zero: false }), [85, 78, 91, 80])
    expect(r.lo).toBeGreaterThan(0)
    expect(r.lo).toBeLessThanOrEqual(78)
    expect(r.hi).toBeGreaterThanOrEqual(91)
  })
  it('a typed minimum and maximum win', () => {
    const r = chartRange(chart({ min: '70', max: '100' }), [85, 78, 91, 80])
    expect([r.lo, r.hi]).toEqual([70, 100])
    const t = ticks(chart({ min: '70', max: '100' }))
    expect(t[0]).toBe('70')
    expect(t[t.length - 1]).toBe('100')
  })
  it('bars grow from the axis bottom when 0 is off the axis', () => {
    const d = chart({ min: '70', max: '100', legend: false, series: [{ name: '', values: [85] }], labels: ['A'] })
    const bar = chartDrawing(d).shapes.find(s => s.t === 'rect') as { h: number }
    expect(bar.h).toBeGreaterThan(0)
  })
  it('negative values go below the 0 line', () => {
    const r = chartRange(chart({}), [-20, 40])
    expect(r.lo).toBeLessThan(0)
  })
})
