// The optional Admin & Office, Accountants and Architect tabs
// (core/office.ts): insert commands, the Edit… window of each element and
// its tab's options.
import { ENVELOPES, LABEL_SHEETS, OFFICE_KINDS, type OfficeKind } from '../../core/office.ts'
import { CD_STYLES, LITHOLOGIES, PFD_TYPES } from '../../core/fieldsci.ts'
import type { WidgetKind } from '../../core/widgets.ts'
import * as C from '../../editor/commands.ts'
import { editor } from '../../editor/controller.ts'
import * as W from '../../editor/widgetCommands.ts'
import { officeDialog, type GridSpec, type OfficeField } from '../../ui/dialogs/OfficeDialog.tsx'
import { registerActions, type Handler } from '../actions.ts'

const run = (cmd: C.Command): boolean => editor()?.run(cmd) ?? false
const sync = () => editor()?.syncToolbar()
const state = () => editor()?.view.state ?? null
const n = (s: string, d = 0) => { const v = parseFloat(String(s).replace(',', '.')); return Number.isFinite(v) ? v : d }

type Spec = { title: string; fields: (d: any) => OfficeField[]; grids: (d: any) => GridSpec[]; apply: (d: any, v: Record<string, string>, g: string[][][]) => void }
const f = (key: string, label: string, value: unknown, more: Partial<OfficeField> = {}): OfficeField => ({ key, label, value: String(value ?? ''), ...more })
const MONEY = { number: true, width: 9 }

const SPECS: Record<OfficeKind, Spec> = {
  pfd: {
    title: 'Process flow diagram', fields: () => [],
    grids: d => [
      { label: 'Units - drawn with chemplants\' standard symbols', help: 'x and y in cm on the drawing (x to the right, y up); the tag names the unit for the streams.',
        cols: [{ name: 'Tag', width: 6 }, { name: 'Type', options: PFD_TYPES }, { name: 'x', width: 4, number: true }, { name: 'y', width: 4, number: true }, { name: 'Label', width: 14 }], rows: d.units },
      { label: 'Streams', help: 'From one unit\'s tag to another\'s; the label is the stream number shown in its box.',
        cols: [{ name: 'From', width: 6 }, { name: 'To', width: 6 }, { name: 'Kind', options: ['main', 'secondary', 'utility'] }, { name: 'Label', width: 5 }], rows: d.streams },
    ],
    apply: (d, _v, g) => { d.units = g[0]; d.streams = g[1] },
  },
  streamtable: {
    title: 'Stream table', fields: d => [f('title', 'Title', d.title), f('streams', 'Streams (column names, separated by commas, up to 6)', d.streams)],
    grids: d => [{ label: 'Properties', cols: [{ name: 'Property', width: 14 }, { name: 'Unit', width: 6 }, ...[1, 2, 3, 4, 5, 6].map(i => ({ name: `Stream ${i}`, width: 6, number: true }))], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.streams = v.streams; d.rows = g[0] },
  },
  massbalance: {
    title: 'Mass balance',
    fields: d => [f('title', 'Title', d.title), f('unit', 'Flow unit', d.unit), f('ins', 'Inlet streams (up to 3, separated by commas)', d.ins), f('outs', 'Outlet streams (up to 3, separated by commas)', d.outs)],
    grids: d => [{ label: 'Components - totals and closure are worked out', cols: [{ name: 'Component', width: 12 }, ...['In 1', 'In 2', 'In 3', 'Out 1', 'Out 2', 'Out 3'].map(name => ({ name, width: 6, number: true }))], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.unit = v.unit; d.ins = v.ins; d.outs = v.outs; d.rows = g[0] },
  },
  quantum: {
    title: 'Quantum circuit', fields: () => [],
    grids: d => [{ label: 'Qubits - one row each, the steps left to right (quantikz)',
      help: 'A cell holds a gate (H, X, Y, Z, S, T, R_z(θ)...), •2 a control on qubit 2\'s gate, + the target ⊕ of a CNOT, M a measurement, ×2 a swap with qubit 2 (× on the other); empty is a plain wire. The label is the qubit\'s start, |0⟩.',
      cols: [{ name: 'Qubit', width: 6 }, ...[1, 2, 3, 4, 5, 6, 7, 8].map(i => ({ name: String(i), width: 5 }))], rows: d.rows }],
    apply: (d, _v, g) => { d.rows = g[0] },
  },
  commdiag: {
    title: 'Commutative diagram', fields: () => [],
    grids: d => [
      { label: 'Objects - in a grid, as LaTeX maths (A, \\mathbb{Z}, G/H...)', cols: [1, 2, 3, 4].map(i => ({ name: `Column ${i}`, width: 8 })), rows: d.cells },
      { label: 'Arrows (tikz-cd)', help: 'From and To are "row, column" of the objects (1, 1 is the top left). The label is maths; its side puts it above or left (or below or right) of the arrow.',
        cols: [{ name: 'From', width: 5 }, { name: 'To', width: 5 }, { name: 'Label', width: 7 }, { name: 'Style', options: CD_STYLES }, { name: 'Side', options: ['above', 'left', 'below', 'right'] }], rows: d.arrows },
    ],
    apply: (d, _v, g) => { d.cells = g[0]; d.arrows = g[1] },
  },
  kmap: {
    title: 'Karnaugh map',
    fields: d => [f('vars', 'Variables', String(d.vars), { type: 'select', options: ['2', '3', '4'] }), f('names', 'Their names, first to last', d.names),
      f('ones', 'Minterms that are 1 (m = 8A + 4B + 2C + D), separated by commas', d.ones), f('dontcare', 'Don\'t-cares, shown -', d.dontcare)],
    grids: () => [],
    apply: (d, v) => { d.vars = Math.min(4, Math.max(2, Math.round(n(v.vars, 4)))); d.names = v.names; d.ones = v.ones; d.dontcare = v.dontcare },
  },
  timing: {
    title: 'Timing diagram', fields: () => [],
    grids: d => [{ label: 'Signals (tikz-timing)', help: 'H high, L low, Z high impedance, X unknown, C a clock edge, D{text} data on a bus; a number repeats (4H, 3D{0x1A}), 8{C} repeats a group.',
      cols: [{ name: 'Signal', width: 8 }, { name: 'Levels', width: 30 }], rows: d.rows }],
    apply: (d, _v, g) => { d.rows = g[0] },
  },
  mccabe: {
    title: 'McCabe–Thiele diagram',
    fields: d => [f('alpha', 'Relative volatility α', d.alpha, { type: 'number' }), f('R', 'Reflux ratio R', d.R, { type: 'number' }),
      f('xF', 'Feed composition xF', d.xF, { type: 'number' }), f('xD', 'Distillate composition xD', d.xD, { type: 'number' }),
      f('xB', 'Bottoms composition xB', d.xB, { type: 'number' }), f('q', 'Feed quality q (1 = saturated liquid, 0 = saturated vapour)', d.q, { type: 'number' })],
    grids: () => [],
    apply: (d, v) => { d.alpha = n(v.alpha, 2.5); d.R = n(v.R, 1.5); d.xF = n(v.xF, 0.5); d.xD = n(v.xD, 0.95); d.xB = n(v.xB, 0.05); d.q = n(v.q, 1) },
  },
  ternary: {
    title: 'Ternary diagram', fields: d => [f('a', 'First component (bottom left)', d.a), f('b', 'Second component (top)', d.b), f('c', 'Third component (bottom right)', d.c)],
    grids: d => [{ label: 'Samples - any proportions, they are scaled to 100%', cols: [{ name: 'Sample', width: 12 }, { name: 'First', width: 5, number: true }, { name: 'Second', width: 5, number: true }, { name: 'Third', width: 5, number: true }], rows: d.rows }],
    apply: (d, v, g) => { d.a = v.a; d.b = v.b; d.c = v.c; d.rows = g[0] },
  },
  rose: {
    title: 'Rose diagram',
    fields: d => [f('values', 'Azimuths in degrees (strikes, trends, palaeocurrents), separated by commas or spaces', d.values, { type: 'textarea' }),
      f('bin', 'Class width (degrees)', String(d.bin), { type: 'select', options: ['5', '10', '15', '20', '30', '45'] }),
      f('bidirectional', 'Bidirectional (strikes, joints: each also counted at +180°)', d.bidirectional, { type: 'check' })],
    grids: () => [],
    apply: (d, v) => { d.values = v.values; d.bin = n(v.bin, 15); d.bidirectional = v.bidirectional === 'true' },
  },
  stratcol: {
    title: 'Stratigraphic column', fields: d => [f('title', 'Title', d.title)],
    grids: d => [{ label: 'Units, youngest at the top', cols: [{ name: 'Unit', width: 14 }, { name: 'Thickness (m)', width: 6, number: true }, { name: 'Lithology', options: Object.keys(LITHOLOGIES) }, { name: 'Age', width: 10 }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.rows = g[0] },
  },
  letterhead: {
    title: 'Letterhead',
    fields: d => [f('org', 'Organisation', d.org), f('tagline', 'Tagline', d.tagline), f('address', 'Address (one line)', d.address),
      f('contact', 'Phone · email · web', d.contact), f('style', 'Style', d.style, { type: 'select', options: ['bar', 'centered', 'side'] })],
    grids: () => [], apply: (d, v) => { Object.assign(d, { org: v.org, tagline: v.tagline, address: v.address, contact: v.contact, style: v.style }) },
  },
  signature: {
    title: 'Signature block', fields: d => [f('date', 'A date line under each', d.date, { type: 'check' })],
    grids: d => [{ label: 'Signatories (up to 4, side by side)', cols: [{ name: 'Name', width: 16 }, { name: 'Role', width: 18 }], rows: d.rows }],
    apply: (d, v, g) => { d.date = v.date === 'true'; d.rows = g[0] },
  },
  formfields: {
    title: 'Fillable form', fields: d => [f('title', 'Title', d.title)],
    grids: d => [{ label: 'Fields - filled in in any PDF reader', help: 'For a Choice, list the options separated by commas.',
      cols: [{ name: 'Label', width: 16 }, { name: 'Type', options: ['Text', 'Multi-line', 'Checkbox', 'Choice'] }, { name: 'Options (Choice)', width: 20 }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.rows = g[0] },
  },
  agenda: {
    title: 'Meeting agenda', fields: d => [f('title', 'Title', d.title), f('info', 'Date · time · place', d.info)],
    grids: d => [{ label: 'Items', cols: [{ name: 'Time', width: 6 }, { name: 'Item', width: 26 }, { name: 'Lead', width: 12 }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.info = v.info; d.rows = g[0] },
  },
  actions: {
    title: 'Action items', fields: d => [f('title', 'Title', d.title)],
    grids: d => [{ label: 'Actions', cols: [{ name: 'Action', width: 26 }, { name: 'Owner', width: 9 }, { name: 'Due', width: 8 }, { name: 'Status', options: ['Open', 'In progress', 'Done', 'Late'] }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.rows = g[0] },
  },
  certificate: {
    title: 'Certificate',
    fields: d => [f('title', 'Title', d.title), f('presented', 'Line above the name', d.presented), f('name', 'Name', d.name),
      f('reason', 'For', d.reason, { type: 'textarea' }), f('date', 'Date', d.date), f('signer', 'Signed by', d.signer)],
    grids: () => [], apply: (d, v) => { Object.assign(d, { title: v.title, presented: v.presented, name: v.name, reason: v.reason, date: v.date, signer: v.signer }) },
  },
  stamp: {
    title: 'Stamp', fields: d => [f('text', 'Text', d.text, { help: 'APPROVED, DRAFT, PAID, CONFIDENTIAL, RECEIVED...' }), f('sub', 'Second line (date...)', d.sub),
      f('angle', 'Tilt (degrees)', d.angle, { type: 'number' })],
    grids: () => [], apply: (d, v) => { d.text = v.text; d.sub = v.sub; d.angle = n(v.angle, -12) },
  },
  calendar: {
    title: 'Calendar',
    fields: d => [f('view', 'Show', d.view ?? 'month', { type: 'select', options: ['month', 'week', 'day'] }),
      f('year', 'Year', d.year, { type: 'number' }), f('month', 'Month', String(d.month), { type: 'select', options: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'] }),
      f('day', 'Day (the week holding it, or the day)', d.day ?? 1, { type: 'number' }),
      f('monday', 'Weeks start on Monday', d.monday, { type: 'check' })],
    grids: d => [{ label: 'Events', help: 'Start an event with its time to place it in the week or the day: "09:30 Seminar", "14:00-15:30 Lab". Without a time it is an all-day event (a to-do in the day view).',
      cols: [{ name: 'Day', width: 4, number: true }, { name: 'Event', width: 24 }], rows: d.rows }],
    apply: (d, v, g) => {
      d.year = n(v.year, 2026); d.month = n(v.month, 1); d.monday = v.monday === 'true'; d.rows = g[0]
      d.view = (['month', 'week', 'day'] as const).find(x => x === v.view) ?? 'month'
      d.day = Math.max(1, Math.min(31, n(v.day, 1)))
    },
  },
  fintable: {
    title: 'Financial statement',
    fields: d => [f('title', 'Title', d.title), f('currency', 'Currency sign', d.currency), f('years', 'Columns (years), separated by commas', d.years),
      f('brackets', 'Negative figures in brackets', d.brackets, { type: 'check' })],
    grids: d => [{ label: 'Lines', help: 'Type a Line\'s figures; leave a Subtotal or Total empty and it adds itself up (a Subtotal: the lines since the last heading; a Total: the subtotals). Costs are negative.',
      cols: [{ name: 'Type', options: ['Line', 'Heading', 'Subtotal', 'Total'] }, { name: 'Label', width: 20 }, { name: 'Year 1', ...MONEY }, { name: 'Year 2', ...MONEY }, { name: 'Year 3', ...MONEY }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.currency = v.currency; d.years = v.years; d.brackets = v.brackets === 'true'; d.rows = g[0] },
  },
  invoice: {
    title: 'Invoice',
    fields: d => [f('number', 'Invoice number', d.number), f('currency', 'Currency sign', d.currency), f('date', 'Date', d.date), f('due', 'Due', d.due),
      f('from', 'From (your name and address)', d.from, { type: 'textarea' }), f('to', 'Bill to', d.to, { type: 'textarea' }),
      f('vat', 'VAT / tax rate (%)', d.vat, { type: 'number' }), f('notes', 'Notes (payment terms, bank details)', d.notes, { type: 'textarea' })],
    grids: d => [{ label: 'Items - the amounts, VAT and total are worked out', cols: [{ name: 'Description', width: 26 }, { name: 'Qty', width: 5, number: true }, { name: 'Unit price', ...MONEY }], rows: d.rows }],
    apply: (d, v, g) => { Object.assign(d, { number: v.number, currency: v.currency, date: v.date, due: v.due, from: v.from, to: v.to, vat: n(v.vat), notes: v.notes }); d.rows = g[0] },
  },
  quote: {
    title: 'Quote / estimate',
    fields: d => [f('kind', 'Called', d.kind, { type: 'select', options: ['Quote', 'Estimate'] }), f('number', 'Number', d.number), f('currency', 'Currency sign', d.currency),
      f('date', 'Date', d.date), f('valid', 'Valid until', d.valid),
      f('from', 'From (your name and address)', d.from, { type: 'textarea' }), f('to', 'Prepared for', d.to, { type: 'textarea' }),
      f('vat', 'VAT / tax rate (%)', d.vat, { type: 'number' }), f('accept', 'A line to accept it (signature and date)', d.accept, { type: 'check' }),
      f('notes', 'Notes (terms, what is included)', d.notes, { type: 'textarea' })],
    grids: d => [{ label: 'Items - the amounts, VAT and total are worked out', cols: [{ name: 'Description', width: 26 }, { name: 'Qty', width: 5, number: true }, { name: 'Unit price', ...MONEY }], rows: d.rows }],
    apply: (d, v, g) => {
      Object.assign(d, { kind: v.kind === 'Estimate' ? 'Estimate' : 'Quote', number: v.number, currency: v.currency, date: v.date, valid: v.valid, from: v.from, to: v.to,
        vat: n(v.vat), accept: v.accept === 'true', notes: v.notes }); d.rows = g[0]
    },
  },
  expenses: {
    title: 'Expense claim', fields: d => [f('name', 'Claimed by', d.name), f('period', 'Period', d.period), f('currency', 'Currency sign', d.currency)],
    grids: d => [{ label: 'Receipts - the totals by category and in all are worked out', cols: [{ name: 'Date', width: 7 }, { name: 'Item', width: 22 },
      { name: 'Category', options: ['Travel', 'Accommodation', 'Meals', 'Training', 'Equipment', 'Postage', 'Other'] }, { name: 'Amount', ...MONEY }], rows: d.rows }],
    apply: (d, v, g) => { d.name = v.name; d.period = v.period; d.currency = v.currency; d.rows = g[0] },
  },
  timesheet: {
    title: 'Timesheet',
    fields: d => [f('name', 'Name', d.name), f('period', 'Period', d.period), f('rate', 'Hourly rate (empty: none)', d.rate), f('currency', 'Currency sign', d.currency)],
    grids: d => [{ label: 'Hours - the total and, with a rate, the amount are worked out', cols: [{ name: 'Day', width: 7 }, { name: 'Task', width: 24 }, { name: 'Hours', width: 5, number: true }], rows: d.rows }],
    apply: (d, v, g) => { d.name = v.name; d.period = v.period; d.rate = v.rate; d.currency = v.currency; d.rows = g[0] },
  },
  orgchart: {
    title: 'Org chart', fields: () => [],
    grids: d => [{ label: 'People - each under the one they report to', help: 'Type the name of the person each one reports to exactly as it is written in the Name column; leave it empty at the top.',
      cols: [{ name: 'Name', width: 14 }, { name: 'Role', width: 16 }, { name: 'Reports to', width: 14 }], rows: d.rows }],
    apply: (d, _v, g) => { d.rows = g[0] },
  },
  swot: {
    title: 'SWOT matrix',
    fields: d => [0, 1, 2, 3].flatMap(i => [f(`t${i}`, `Box ${i + 1} title`, d.titles[i]),
      f(`i${i}`, `Box ${i + 1}: one item a line`, d.items[i], { type: 'textarea' })]),
    grids: () => [],
    apply: (d, v) => { d.titles = [0, 1, 2, 3].map(i => v[`t${i}`] ?? ''); d.items = [0, 1, 2, 3].map(i => v[`i${i}`] ?? '') },
  },
  compare: {
    title: 'Comparison table',
    fields: d => [f('title', 'Title', d.title), f('options', 'Options compared (column names, separated by commas, up to 5)', d.options)],
    grids: d => [{ label: 'Features - type yes or no for a tick or a cross, or any text', cols: [{ name: 'Feature', width: 16 }, ...[1, 2, 3, 4, 5].map(i => ({ name: `Option ${i}`, width: 8 }))], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.options = v.options; d.rows = g[0] },
  },
  labels: {
    title: 'Address labels',
    fields: d => [f('sheet', 'Label sheet (A4)', LABEL_SHEETS[d.sheet]?.name ?? LABEL_SHEETS.L7160.name, { type: 'select', options: Object.values(LABEL_SHEETS).map(x => x.name) }),
      f('addresses', 'Addresses: one line each, a blank line between two addresses', d.addresses, { type: 'textarea' }),
      f('fill', 'Fill the sheet with the first address (return-address labels)', d.fill, { type: 'check' }),
      f('outline', 'Show the label edges (to check the layout; leave off to print on labels)', d.outline, { type: 'check' })],
    grids: () => [],
    apply: (d, v) => {
      d.sheet = Object.keys(LABEL_SHEETS).find(k => LABEL_SHEETS[k].name === v.sheet) ?? 'L7160'
      d.addresses = v.addresses; d.fill = v.fill === 'true'; d.outline = v.outline === 'true'
    },
  },
  envelope: {
    title: 'Envelope',
    fields: d => [f('size', 'Envelope', ENVELOPES[d.size]?.name ?? ENVELOPES.DL.name, { type: 'select', options: Object.values(ENVELOPES).map(x => x.name) }),
      f('to', 'To', d.to, { type: 'textarea' }), f('from', 'Return address (empty: none)', d.from, { type: 'textarea' })],
    grids: () => [],
    apply: (d, v) => { d.size = Object.keys(ENVELOPES).find(k => ENVELOPES[k].name === v.size) ?? 'DL'; d.to = v.to; d.from = v.from },
  },
  cards: {
    title: 'Business cards & badges',
    fields: d => [f('style', 'Print', d.style === 'badge' ? 'Name badges' : 'Business cards', { type: 'select', options: ['Business cards', 'Name badges'] }),
      f('org', 'Organisation', d.org), f('address', 'Address and website (cards)', d.address),
      f('fill', 'Fill the sheet: each card repeated (ten to an A4 sheet)', d.fill, { type: 'check' }),
      f('outline', 'Cut lines around each card', d.outline, { type: 'check' })],
    grids: d => [{ label: 'People - a card or badge each', cols: [{ name: 'Name', width: 14 }, { name: 'Role', width: 14 }, { name: 'Phone', width: 10 }, { name: 'Email', width: 16 }], rows: d.rows }],
    apply: (d, v, g) => { d.style = v.style === 'Name badges' ? 'badge' : 'card'; d.org = v.org; d.address = v.address; d.fill = v.fill === 'true'; d.outline = v.outline === 'true'; d.rows = g[0] },
  },
  mailmerge: {
    title: 'Mail merge',
    fields: d => [f('fields', 'Fields (names, separated by commas, up to 6)', d.fields, { help: 'Type a field in your text as {{Name}}: in the PDF it becomes each recipient\'s value. Changed the names? OK, then open Edit… again to see the new columns.' }),
      f('newpage', 'Each copy on a new page (letters); off: one after another (labels, lists)', d.newpage, { type: 'check' })],
    grids: d => {
      const names = String(d.fields).split(',').map((x: string) => x.trim()).filter(Boolean).slice(0, 6)
      return [{ label: 'Recipients - one a row', help: 'Use | to break a value onto a new line (an address: 3 Quay Road | Bristol BS1 5TT).',
        cols: (names.length ? names : ['Field 1']).map((name: string) => ({ name, width: 12 })), rows: d.rows }]
    },
    apply: (d, v, g) => { d.fields = v.fields; d.newpage = v.newpage === 'true'; d.rows = g[0] },
  },
  contactline: {
    title: 'Contact line',
    fields: d => [f('phone', 'Phone', d.phone), f('email', 'Email', d.email), f('web', 'Website', d.web), f('address', 'Address', d.address),
      f('linkedin', 'LinkedIn', d.linkedin), f('align', 'Placed', d.align, { type: 'select', options: ['center', 'left', 'right'] })],
    grids: () => [], apply: (d, v) => { Object.assign(d, { phone: v.phone, email: v.email, web: v.web, address: v.address, linkedin: v.linkedin, align: v.align }) },
  },
  epigraph: {
    title: 'Epigraph', fields: d => [f('quote', 'Quotation', d.quote, { type: 'textarea' }), f('source', 'Who said or wrote it', d.source)],
    grids: () => [], apply: (d, v) => { d.quote = v.quote; d.source = v.source },
  },
  poem: {
    title: 'Poem', fields: d => [f('title', 'Title (empty: none)', d.title), f('text', 'The poem: a line each, a blank line between stanzas', d.text, { type: 'textarea' })],
    grids: () => [], apply: (d, v) => { d.title = v.title; d.text = v.text },
  },
  chaptoc: {
    title: 'Chapter contents', fields: d => [f('title', 'Heading (empty: none)', d.title, { help: 'Put it under a chapter\'s title: LaTeX lists that chapter\'s sections with their pages.' })],
    grids: () => [], apply: (d, v) => { d.title = v.title },
  },
  endnotes: {
    title: 'Notes (endnotes)', fields: () => [], grids: () => [], apply: () => {},
  },
  budget: {
    title: 'Budget vs actual', fields: d => [f('title', 'Title', d.title), f('currency', 'Currency sign', d.currency)],
    grids: d => [{ label: 'Categories - variance, % used and totals are worked out', cols: [{ name: 'Category', width: 18 }, { name: 'Budget', ...MONEY }, { name: 'Actual', ...MONEY }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.currency = v.currency; d.rows = g[0] },
  },
  loan: {
    title: 'Loan schedule',
    fields: d => [f('principal', 'Amount borrowed', d.principal, { type: 'number' }), f('rate', 'Interest rate (% a year)', d.rate, { type: 'number' }),
      f('years', 'Term (years)', d.years, { type: 'number' }), f('per', 'Payments', d.per, { type: 'select', options: ['monthly', 'quarterly', 'yearly'] }),
      f('currency', 'Currency sign', d.currency)],
    grids: () => [], apply: (d, v) => { d.principal = n(v.principal, 1000); d.rate = n(v.rate); d.years = Math.max(1, n(v.years, 1)); d.per = v.per; d.currency = v.currency },
  },
  kpi: {
    title: 'KPI cards', fields: () => [],
    grids: d => [{ label: 'Cards (up to 6)', help: 'A change starting with - is red, otherwise green. Start the label with ! when falling is good (churn, costs).',
      cols: [{ name: 'Label', width: 14 }, { name: 'Value', width: 9 }, { name: 'Change', width: 9 }], rows: d.rows }],
    apply: (d, _v, g) => { d.rows = g[0] },
  },
  waterfall: {
    title: 'Waterfall chart',
    fields: d => [f('start', 'Start (label: value)', d.start), f('end', 'End label', d.end), f('currency', 'Unit shown', d.currency)],
    grids: d => [{ label: 'Changes (negative = down)', cols: [{ name: 'Label', width: 18 }, { name: 'Change', ...MONEY }], rows: d.rows }],
    apply: (d, v, g) => { d.start = v.start; d.end = v.end; d.currency = v.currency; d.rows = g[0] },
  },
  floorplan: {
    title: 'Floor plan',
    fields: d => [f('dims', 'Overall dimensions', d.dims, { type: 'check' }), f('areas', 'Room areas', d.areas, { type: 'check' })],
    grids: d => [
      { label: 'Rooms, in metres (x, y = the corner nearest the bottom left)', cols: [{ name: 'Room', width: 14 }, { name: 'x', width: 5, number: true }, { name: 'y', width: 5, number: true }, { name: 'Width', width: 5, number: true }, { name: 'Depth', width: 5, number: true }], rows: d.rooms },
      { label: 'Doors and windows (on a wall: its start point, length, along x = h or y = v)', cols: [{ name: 'Type', options: ['Door', 'Window'] }, { name: 'x', width: 5, number: true }, { name: 'y', width: 5, number: true }, { name: 'Length', width: 5, number: true }, { name: 'Along', options: ['h', 'v'] }], rows: d.openings },
    ],
    apply: (d, v, g) => { d.dims = v.dims === 'true'; d.areas = v.areas === 'true'; d.rooms = g[0]; d.openings = g[1] },
  },
  titleblock: {
    title: 'Title block',
    fields: d => [f('firm', 'Practice', d.firm), f('project', 'Project', d.project), f('client', 'Client', d.client), f('title', 'Drawing title', d.title),
      f('number', 'Drawing no.', d.number), f('scale', 'Scale', d.scale), f('date', 'Date', d.date), f('drawn', 'Drawn by', d.drawn), f('checked', 'Checked by', d.checked), f('revision', 'Revision', d.revision)],
    grids: () => [], apply: (d, v) => { Object.assign(d, v) },
  },
  scalebar: {
    title: 'Scale bar and north arrow',
    fields: d => [f('scale', 'Scale', d.scale, { help: 'e.g. 1:50, 1:100, 1:200 - the bar is drawn true to it.' }), f('length', 'Bar length (m)', d.length, { type: 'number' }),
      f('north', 'North arrow', d.north, { type: 'check' }), f('angle', 'North turned by (degrees)', d.angle, { type: 'number' })],
    grids: () => [], apply: (d, v) => { d.scale = v.scale; d.length = n(v.length, 5); d.north = v.north === 'true'; d.angle = n(v.angle) },
  },
  rooms: {
    title: 'Room schedule', fields: () => [],
    grids: d => [{ label: 'Rooms - areas and the total are worked out', cols: [{ name: 'Room', width: 14 }, { name: 'Width (m)', width: 6, number: true }, { name: 'Depth (m)', width: 6, number: true }, { name: 'Floor', width: 12 }, { name: 'Notes', width: 14 }], rows: d.rows }],
    apply: (d, _v, g) => { d.rows = g[0] },
  },
  revisions: {
    title: 'Revisions', fields: () => [],
    grids: d => [{ label: 'Revisions', cols: [{ name: 'Rev', width: 4 }, { name: 'Date', width: 9 }, { name: 'Description', width: 26 }, { name: 'By', width: 5 }], rows: d.rows }],
    apply: (d, _v, g) => { d.rows = g[0] },
  },
}

// Edit… for these elements; false when the selection is not one.
export async function editOffice(): Promise<boolean> {
  const s = state()
  const w = s && W.currentWidget(s)
  if (!w || !(OFFICE_KINDS as readonly string[]).includes(w.widget.kind)) return false
  const spec = SPECS[w.widget.kind as OfficeKind]
  const d = w.widget.data
  const r = await officeDialog(spec.title, spec.fields(d), spec.grids(d))
  if (r) run(W.updateWidget(x => { spec.apply(x, r.values, r.grids) }))
  sync()
  return true
}

function toggle(kind: WidgetKind, key: string): Handler {
  return () => {
    const s = state()
    const w = s && W.currentWidget(s)
    if (!w || w.widget.kind !== kind) return
    run(W.updateWidget(d => { (d as any)[key] = !(d as any)[key] }))
    sync()
  }
}

// Office ▸ Clauses: a contract's numbered clauses (1., 1.1., 1.1.1.), the
// Multilevel list's legal style, started with a heading clause and two
// sub-clauses to type over.
function insertClauses(): void {
  const e = editor()
  if (!e) return
  const st = e.view.state
  const s = st.schema
  const item = (text: string, level: number) => s.nodes.list_item.create({ level }, s.text(text))
  const list = s.nodes.list.create({ ordered: true, style: 'legal' }, [
    item('Definitions', 0), item('In this agreement, "the Client" means ...', 1), item('"The Services" means ...', 1),
    item('Payment', 0), item('The Client shall pay each invoice within 30 days.', 1)])
  const $p = st.selection.$from
  const at = $p.depth >= 1 ? $p.after(1) : st.selection.from
  const tr = st.tr.insert(at, list)
  e.view.dispatch(tr.scrollIntoView())
  e.view.focus()
  sync()
}

registerActions({
  of_clauses: () => insertClauses(),
  ...Object.fromEntries(OFFICE_KINDS.map(k => [`of_${k}`, () => { run(W.insertWidget(k)); sync() }])),
  of_brackets: toggle('fintable', 'brackets'),
  of_sigdate: toggle('signature', 'date'),
  of_monday: toggle('calendar', 'monday'),
  // Month, week or day: the selected calendar shown so, or a new one for
  // today's month, week or day.
  ...Object.fromEntries((['month', 'week', 'day'] as const).map(v => [`of_cal_${v}`, () => {
    const s = state()
    const w = s && W.currentWidget(s)
    if (w?.widget.kind === 'calendar') run(W.updateWidget(d => { (d as any).view = v }))
    else {
      const t = new Date()
      run(W.insertWidget('calendar'))
      run(W.updateWidget(d => { Object.assign(d as object, { view: v, year: t.getFullYear(), month: t.getMonth() + 1, day: t.getDate() }) }))
    }
    sync()
  }])),
  of_dims: toggle('floorplan', 'dims'),
  of_areas: toggle('floorplan', 'areas'),
  of_north: toggle('scalebar', 'north'),
  of_bidir: toggle('rose', 'bidirectional'),
  ...Object.fromEntries((['bar', 'centered', 'side'] as const).map(st => [`of_lh_${st}`, () => {
    const s = state(); const w = s && W.currentWidget(s)
    if (w?.widget.kind === 'letterhead') { run(W.updateWidget(d => { (d as any).style = st })); sync() }
  }])),
})
