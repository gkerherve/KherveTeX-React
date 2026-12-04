// The Office elements added in v616 on (core/office.ts): what they work out
// and that each writes its LaTeX.
import { describe, expect, it } from 'vitest'
import { LABEL_SHEETS, OFFICE_DEFAULTS, cardPages, expensesTotal, labelPages, markOf, officeLatex, officePackages, officeRender, orgLayout, timesheetTotals, type OfficeKind } from '../src/core/office.ts'

const NEW: OfficeKind[] = ['quote', 'expenses', 'timesheet']

describe('Finance: quote, expense claim, timesheet', () => {
  it('each renders as a table and writes LaTeX', () => {
    for (const k of NEW) {
      expect(officeRender(k, OFFICE_DEFAULTS[k]).table, k).toBeTruthy()
      expect(officeLatex(k, OFFICE_DEFAULTS[k]), k).toContain('\\begin{tabularx}{\\linewidth}')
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

describe('Mail: labels, envelope, cards', () => {
  it('labels go a label an address, more sheets for more addresses', () => {
    expect(labelPages(OFFICE_DEFAULTS.labels)).toHaveLength(1)
    expect(labelPages(OFFICE_DEFAULTS.labels)[0]).toHaveLength(3)
    const many = Array.from({ length: 30 }, (_, i) => `Person ${i}\nStreet`).join('\n\n')
    expect(labelPages({ ...OFFICE_DEFAULTS.labels, addresses: many }).map(p => p.length)).toEqual([21, 9])
    // Fill: the first address on every label of the sheet.
    const fill = labelPages({ ...OFFICE_DEFAULTS.labels, fill: true, sheet: 'L7163' })
    expect(fill[0]).toHaveLength(LABEL_SHEETS.L7163.cols * LABEL_SHEETS.L7163.rows)
  })
  it('cards fill a sheet of ten, each person in turn', () => {
    const p = cardPages(OFFICE_DEFAULTS.cards)
    expect(p[0]).toHaveLength(10)
    expect(p[0].filter(r => r[0] === 'Jane Smith')).toHaveLength(5)
    expect(cardPages({ ...OFFICE_DEFAULTS.cards, fill: false })[0]).toHaveLength(2)
  })
  it('each is a page of its own at its own paper size, the size restored after', () => {
    const env = officeLatex('envelope', OFFICE_DEFAULTS.envelope)
    expect(env).toContain('\\global\\pdfpagewidth=220mm')
    expect(env).toContain('\\global\\pdfpagewidth=\\ktPW')
    for (const k of ['labels', 'cards'] as const) expect(officeLatex(k, OFFICE_DEFAULTS[k])).toContain('remember picture,overlay')
    expect(officePackages(new Set(['labels']))).toContain('tikz')
  })
})

describe('Mail merge (serializer.ts mailMerge)', () => {
  it('repeats what follows the element for each recipient, fields filled in', async () => {
    const M = await import('../src/core/model.ts')
    const { serializeDocument } = await import('../src/core/serializer.ts')
    const { widgetText, DEFAULTS } = await import('../src/core/widgets.ts')
    const P = (t: string) => M.paragraph([M.text(t)])
    const doc = (newpage: boolean) => M.document([P('Once.'), M.rawLatex(widgetText('mailmerge', { ...DEFAULTS.mailmerge, newpage })),
      P('Dear {{name}}, you owe {{Amount}} at {{Address}}. {{Other}}'), M.rawLatex('\\textbf{{{Name}}}')], M.docMeta({ title: '' }))
    const tex = serializeDocument(doc(true))
    expect(tex.match(/Once\./g)).toHaveLength(1)
    expect(tex).toContain('Dear Dr Ana Costa, you owe £120 at 14 Elm Grove\\\\Bath BA1 2PQ.')
    expect(tex).toContain('Dear Ms Priya Shah')
    expect(tex).toContain('\\textbf{Mr Leo Brandt}')
    expect(tex.match(/\\clearpage/g)).toHaveLength(2)
    expect(tex).toContain('\\{\\{Other\\}\\}')
    expect(tex).not.toContain('%kTeX-mail-merge')
    expect(serializeDocument(doc(false))).not.toContain('\\clearpage')
  })
  it('a value with LaTeX characters is escaped', async () => {
    const M = await import('../src/core/model.ts')
    const { mailMerge } = await import('../src/core/serializer.ts')
    const { widgetText, DEFAULTS } = await import('../src/core/widgets.ts')
    const d = M.document([M.rawLatex(widgetText('mailmerge', { ...DEFAULTS.mailmerge, rows: [['A & B', '', '50%']] }))])
    expect(mailMerge('%kTeX-mail-merge\n{{Name}} {{Amount}}', d)).toBe('A \\& B 50\\%')
  })
})

describe('Contact line', () => {
  it('sets each detail after its icon, only the ones given, with fontawesome5', () => {
    const tex = officeLatex('contactline', { ...OFFICE_DEFAULTS.contactline, linkedin: '' })
    expect(tex).toContain('\\faPhone')
    expect(tex).toContain('\\faEnvelope')
    expect(tex).not.toContain('\\faLinkedin')
    expect(tex).toContain('\\centering')
    expect(officePackages(new Set(['contactline']))).toContain('fontawesome5')
  })
})

describe('Book: established packages', () => {
  it('epigraph, poem, chapter contents and notes write their packages\' commands', () => {
    expect(officeLatex('epigraph', OFFICE_DEFAULTS.epigraph)).toMatch(/^\\epigraph\{The good thing .*\}\{\\textit\{Neil deGrasse Tyson\}\}$/)
    const poem = officeLatex('poem', { ...OFFICE_DEFAULTS.poem, text: 'a\nb\n\nc\nd' })
    expect(poem).toBe('\\poemtitle*{The Tide}\n\\begin{verse}\na\\\\\nb\\\\!\n\nc\\\\\nd\n\\end{verse}')
    expect(officeLatex('chaptoc', OFFICE_DEFAULTS.chaptoc)).toContain('\\localtableofcontents')
    expect(officeLatex('endnotes', OFFICE_DEFAULTS.endnotes)).toBe('\\theendnotes')
    expect(officePackages(new Set(['epigraph', 'poem', 'chaptoc', 'endnotes']))).toEqual(expect.arrayContaining(['epigraph', 'verse', 'etoc', 'endnotes']))
  })
  it('a package entry may carry options', async () => {
    const { usePackage } = await import('../src/core/serializer.ts')
    expect(usePackage('[Lenny]fncychap')).toBe('\\usepackage[Lenny]{fncychap}')
    expect(usePackage('microtype')).toBe('\\usepackage{microtype}')
  })
})
