// The Office elements added in v616 on (core/office.ts): what they work out
// and that each writes its LaTeX.
import { describe, expect, it } from 'vitest'
import { OFFICE_DEFAULTS, expensesTotal, officeLatex, officeRender, timesheetTotals, type OfficeKind } from '../src/core/office.ts'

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
