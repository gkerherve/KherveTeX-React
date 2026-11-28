// The Office elements added in v616 on (core/office.ts): what they work out
// and that each writes its LaTeX.
import { describe, expect, it } from 'vitest'
import { OFFICE_DEFAULTS, expensesTotal, markOf, officeLatex, officePackages, officeRender, orgLayout, timesheetTotals, type OfficeKind } from '../src/core/office.ts'

const NEW: OfficeKind[] = ['quote', 'expenses', 'timesheet']

describe('Finance: quote, expense claim, timesheet', () => {
  it('each renders as a table and writes LaTeX', () => {
    for (const k of NEW) {
      expect(officeRender(k, OFFICE_DEFAULTS[k]).table, k).toBeTruthy()
      expect(officeLatex(k, OFFICE_DEFAULTS[k]), k).toContain('\\begin{tabular}')
    }
  })
  it('a quote adds up as an invoice does and says until when it is valid', () => {
    const t = officeRender('quote', OFFICE_DEFAULTS.quote).table!
    expect(t.title).toBe('Quote Q-2026-031')
    expect(t.rows.at(-1)!.cells).toEqual(['', '', 'Total', '£5,640.00'])
    expect(t.info![1]).toContain('Valid until: 24 Dec 2026')
    expect(officeRender('quote', { ...OFFICE_DEFAULTS.quote, kind: 'Estimate' }).table!.title).toBe('Estimate Q-2026-031')
  })
  it('an expense claim totals its receipts, by category when one holds several', () => {
    expect(expensesTotal(OFFICE_DEFAULTS.expenses)).toBeCloseTo(431.9)
    const two = { ...OFFICE_DEFAULTS.expenses, rows: [['1', 'a', 'Travel', '10'], ['2', 'b', 'Travel', '5'], ['3', 'c', 'Meals', '2.50']] }
    const rows = officeRender('expenses', two).table!.rows
    expect(rows.filter(r => r.style === 'muted').map(r => r.cells.slice(2))).toEqual([['Travel', '£15.00'], ['Meals', '£2.50']])
  })
  it('a timesheet totals the hours and what they come to', () => {
    expect(timesheetTotals(OFFICE_DEFAULTS.timesheet)).toMatchObject({ hours: 34, amount: 1530 })
    const noRate = officeRender('timesheet', { ...OFFICE_DEFAULTS.timesheet, rate: '' }).table!.rows
    expect(noRate.at(-1)!.cells).toEqual(['', 'Total hours', '34'])
  })
})

describe('Business: org chart, SWOT, comparison table', () => {
  it('an org chart puts each person under the one they report to', () => {
    const L = orgLayout(OFFICE_DEFAULTS.orgchart.rows)
    expect(L.depth).toBe(2)
    expect(L.pos.get('jane smith')!.depth).toBe(0)
    expect(L.pos.get('ana costa')!.depth).toBe(2)
    // A manager stands over the middle of their team.
    const kids = ['alex morgan', 'sam okafor'].map(k => L.pos.get(k)!.x)
    expect(L.pos.get('priya shah')!.x).toBeCloseTo((kids[0] + kids[1]) / 2)
    // Someone reporting to a name not in the list stands at the top.
    expect(orgLayout([['A', '', 'Nobody'], ['B', '', 'A']]).pos.get('a')!.depth).toBe(0)
  })
  it('a SWOT matrix draws its four boxes and items', () => {
    const d = officeRender('swot', OFFICE_DEFAULTS.swot).drawing!
    const texts = d.shapes.flatMap(s => (s.t === 'text' ? [s.s] : []))
    expect(texts).toEqual(expect.arrayContaining(['Strengths', 'Threats', '• Own drone equipment']))
  })
  it('a comparison table turns yes and no into ticks and crosses', () => {
    expect(markOf('Yes')).toBe('✓')
    expect(markOf('no')).toBe('✗')
    expect(markOf('10 GB')).toBe('10 GB')
    const tex = officeLatex('compare', OFFICE_DEFAULTS.compare)
    expect(tex).toContain('\\checkmark')
    expect(tex).not.toContain('\\ding')
    expect(officePackages(new Set(['compare']))).toContain('amssymb')
  })
})
