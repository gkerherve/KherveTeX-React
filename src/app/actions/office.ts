// The optional Admin & Office, Accountants and Architect tabs
// (core/office.ts): insert commands, the Edit… window of each element and
// its tab's options.
import { ENVELOPES, INFO_ICONS, LABEL_SHEETS, OFFICE_KINDS, QUIZ_TYPES, type OfficeKind } from '../../core/office.ts'
import { CD_STYLES, LITHOLOGIES, PFD_TYPES } from '../../core/fieldsci.ts'
import { CRYSTALS, MOLECULES, sdfToXyz } from '../../core/chem3d.ts'
import { ANIMALS, chessFen, chessPosition, CONSTRUCTIONS, newEqId, ORNAMENT_CORNER_NAMES, ORNAMENT_DIVIDER_NAMES, ORNAMENT_MOTIF_NAMES, SEQ_KINDS, SOLIDS, UML_LINKS } from '../../core/fancy.ts'
import type { WidgetKind } from '../../core/widgets.ts'
import * as C from '../../editor/commands.ts'
import { editor } from '../../editor/controller.ts'
import * as W from '../../editor/widgetCommands.ts'
import { officeDialog, type GridSpec, type OfficeField } from '../../ui/dialogs/OfficeDialog.tsx'
import { registerActions, type Handler } from '../actions.ts'
import { editorApi } from '../editorApi.ts'
import { menuKeysLatex, type MenuKeysKind } from '../../core/menuKeys.ts'
import * as M from '../../core/model.ts'
import { N_, t } from '../../i18n/index.ts'

const run = (cmd: C.Command): boolean => editor()?.run(cmd) ?? false
const sync = () => editor()?.syncToolbar()
const state = () => editor()?.view.state ?? null
const n = (s: string, d = 0) => { const v = parseFloat(String(s).replace(',', '.')); return Number.isFinite(v) ? v : d }

type Spec = { title: string; fields: (d: any) => OfficeField[]; grids: (d: any) => GridSpec[]; apply: (d: any, v: Record<string, string>, g: string[][][]) => void }
const f = (key: string, label: string, value: unknown, more: Partial<OfficeField> = {}): OfficeField => ({ key, label, value: String(value ?? ''), ...more })
const MONEY = { number: true, width: 9 }
const WA_STYLES: [string, string][] = [['shadow', N_('Shadow')], ['outline', N_('Outline')], ['glow', N_('Glow')], ['gradient', N_('Gradient')], ['arc', N_('Along an arc')], ['plain', N_('Plain colour')]]
const ALIGNS: [string, string][] = [['center', N_('Centred')], ['left', N_('Left')], ['right', N_('Right')]]
const TREE_STYLES: [string, string][] = [['top', N_('Boxes, top down')], ['left', N_('Decision tree, left to right')], ['plain', N_('Plain (a sentence\'s grammar)')], ['family', N_('Family tree')]]

// A design's name in the Edit window.
const nameOf = (list: [number, string][], n: number) => t(list.find(x => x[0] === n)?.[1] ?? list[0][1])
const STYLES3D: [string, string][] = [['ballstick', N_('Ball and stick')], ['spacefill', N_('Space-filling')], ['sticks', N_('Sticks')], ['wireframe', N_('Wireframe')]]

const SPECS: Record<OfficeKind, Spec> = {
  pfd: {
    title: N_('Process flow diagram'), fields: () => [],
    grids: d => [
      { label: t('Units - drawn with chemplants\' standard symbols'), help: t('x and y in cm on the drawing (x to the right, y up); the tag names the unit for the streams.'),
        cols: [{ name: t('Tag'), width: 6 }, { name: t('Type'), options: PFD_TYPES }, { name: t('x'), width: 4, number: true }, { name: t('y'), width: 4, number: true }, { name: t('Label'), width: 14 }], rows: d.units },
      { label: t('Streams'), help: t('From one unit\'s tag to another\'s; the label is the stream number shown in its box.'),
        cols: [{ name: t('From'), width: 6 }, { name: t('To'), width: 6 }, { name: t('Kind'), options: ['main', 'secondary', 'utility'] }, { name: t('Label'), width: 5 }], rows: d.streams },
    ],
    apply: (d, _v, g) => { d.units = g[0]; d.streams = g[1] },
  },
  streamtable: {
    title: N_('Stream table'), fields: d => [f('title', t('Title'), d.title), f('streams', t('Streams (column names, separated by commas, up to 6)'), d.streams)],
    grids: d => [{ label: t('Properties'), cols: [{ name: t('Property'), width: 14 }, { name: t('Unit'), width: 6 }, ...[1, 2, 3, 4, 5, 6].map(i => ({ name: t('Stream {0}', i), width: 6, number: true }))], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.streams = v.streams; d.rows = g[0] },
  },
  massbalance: {
    title: N_('Mass balance'),
    fields: d => [f('title', t('Title'), d.title), f('unit', t('Flow unit'), d.unit), f('ins', t('Inlet streams (up to 3, separated by commas)'), d.ins), f('outs', t('Outlet streams (up to 3, separated by commas)'), d.outs)],
    grids: d => [{ label: t('Components - totals and closure are worked out'), cols: [{ name: t('Component'), width: 12 }, ...[...[1, 2, 3].map(i => t('In {0}', i)), ...[1, 2, 3].map(i => t('Out {0}', i))].map(name => ({ name, width: 6, number: true }))], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.unit = v.unit; d.ins = v.ins; d.outs = v.outs; d.rows = g[0] },
  },
  quantum: {
    title: N_('Quantum circuit'), fields: () => [],
    grids: d => [{ label: t('Qubits - one row each, the steps left to right (quantikz)'),
      help: t('A cell holds a gate (H, X, Y, Z, S, T, R_z(θ)...), •2 a control on qubit 2\'s gate, + the target ⊕ of a CNOT, M a measurement, ×2 a swap with qubit 2 (× on the other); empty is a plain wire. The label is the qubit\'s start, |0⟩.'),
      cols: [{ name: t('Qubit'), width: 6 }, ...[1, 2, 3, 4, 5, 6, 7, 8].map(i => ({ name: String(i), width: 5 }))], rows: d.rows }],
    apply: (d, _v, g) => { d.rows = g[0] },
  },
  commdiag: {
    title: N_('Commutative diagram'), fields: () => [],
    grids: d => [
      { label: t('Objects - in a grid, as LaTeX maths (A, \\mathbb{Z}, G/H...)'), cols: [1, 2, 3, 4].map(i => ({ name: t('Column {0}', i), width: 8 })), rows: d.cells },
      { label: t('Arrows (tikz-cd)'), help: t('From and To are "row, column" of the objects (1, 1 is the top left). The label is maths; its side puts it above or left (or below or right) of the arrow.'),
        cols: [{ name: t('From'), width: 5 }, { name: t('To'), width: 5 }, { name: t('Label'), width: 7 }, { name: t('Style'), options: CD_STYLES }, { name: t('Side'), options: ['above', 'left', 'below', 'right'] }], rows: d.arrows },
    ],
    apply: (d, _v, g) => { d.cells = g[0]; d.arrows = g[1] },
  },
  kmap: {
    title: N_('Karnaugh map'),
    fields: d => [f('vars', t('Variables'), String(d.vars), { type: 'select', options: ['2', '3', '4'] }), f('names', t('Their names, first to last'), d.names),
      f('ones', t('Minterms that are 1 (m = 8A + 4B + 2C + D), separated by commas'), d.ones), f('dontcare', t('Don\'t-cares, shown -'), d.dontcare)],
    grids: () => [],
    apply: (d, v) => { d.vars = Math.min(4, Math.max(2, Math.round(n(v.vars, 4)))); d.names = v.names; d.ones = v.ones; d.dontcare = v.dontcare },
  },
  timing: {
    title: N_('Timing diagram'), fields: () => [],
    grids: d => [{ label: t('Signals (tikz-timing)'), help: t('H high, L low, Z high impedance, X unknown, C a clock edge, D{text} data on a bus; a number repeats (4H, 3D{0x1A}), 8{C} repeats a group.'),
      cols: [{ name: t('Signal'), width: 8 }, { name: t('Levels'), width: 30 }], rows: d.rows }],
    apply: (d, _v, g) => { d.rows = g[0] },
  },
  mccabe: {
    title: N_('McCabe–Thiele diagram'),
    fields: d => [f('alpha', t('Relative volatility α'), d.alpha, { type: 'number' }), f('R', t('Reflux ratio R'), d.R, { type: 'number' }),
      f('xF', t('Feed composition xF'), d.xF, { type: 'number' }), f('xD', t('Distillate composition xD'), d.xD, { type: 'number' }),
      f('xB', t('Bottoms composition xB'), d.xB, { type: 'number' }), f('q', t('Feed quality q (1 = saturated liquid, 0 = saturated vapour)'), d.q, { type: 'number' })],
    grids: () => [],
    apply: (d, v) => { d.alpha = n(v.alpha, 2.5); d.R = n(v.R, 1.5); d.xF = n(v.xF, 0.5); d.xD = n(v.xD, 0.95); d.xB = n(v.xB, 0.05); d.q = n(v.q, 1) },
  },
  ternary: {
    title: N_('Ternary diagram'), fields: d => [f('a', t('First component (bottom left)'), d.a), f('b', t('Second component (top)'), d.b), f('c', t('Third component (bottom right)'), d.c)],
    grids: d => [{ label: t('Samples - any proportions, they are scaled to 100%'), cols: [{ name: t('Sample'), width: 12 }, { name: t('First'), width: 5, number: true }, { name: t('Second'), width: 5, number: true }, { name: t('Third'), width: 5, number: true }], rows: d.rows }],
    apply: (d, v, g) => { d.a = v.a; d.b = v.b; d.c = v.c; d.rows = g[0] },
  },
  rose: {
    title: N_('Rose diagram'),
    fields: d => [f('values', t('Azimuths in degrees (strikes, trends, palaeocurrents), separated by commas or spaces'), d.values, { type: 'textarea' }),
      f('bin', t('Class width (degrees)'), String(d.bin), { type: 'select', options: ['5', '10', '15', '20', '30', '45'] }),
      f('bidirectional', t('Bidirectional (strikes, joints: each also counted at +180°)'), d.bidirectional, { type: 'check' })],
    grids: () => [],
    apply: (d, v) => { d.values = v.values; d.bin = n(v.bin, 15); d.bidirectional = v.bidirectional === 'true' },
  },
  stratcol: {
    title: N_('Stratigraphic column'), fields: d => [f('title', t('Title'), d.title)],
    grids: d => [{ label: t('Units, youngest at the top'), cols: [{ name: t('Unit'), width: 14 }, { name: t('Thickness (m)'), width: 6, number: true }, { name: t('Lithology'), options: Object.keys(LITHOLOGIES) }, { name: t('Age'), width: 10 }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.rows = g[0] },
  },
  letterhead: {
    title: N_('Letterhead'),
    fields: d => [f('org', t('Organisation'), d.org), f('tagline', t('Tagline'), d.tagline), f('address', t('Address (one line)'), d.address),
      f('contact', t('Phone · email · web'), d.contact), f('style', t('Style'), d.style, { type: 'select', options: ['bar', 'centered', 'side'] })],
    grids: () => [], apply: (d, v) => { Object.assign(d, { org: v.org, tagline: v.tagline, address: v.address, contact: v.contact, style: v.style }) },
  },
  signature: {
    title: N_('Signature block'), fields: d => [f('date', t('A date line under each'), d.date, { type: 'check' })],
    grids: d => [{ label: t('Signatories (up to 4, side by side)'), cols: [{ name: t('Name'), width: 16 }, { name: t('Role'), width: 18 }], rows: d.rows }],
    apply: (d, v, g) => { d.date = v.date === 'true'; d.rows = g[0] },
  },
  formfields: {
    title: N_('Fillable form'), fields: d => [f('title', t('Title'), d.title),
      f('gap', t('Space between the fields (mm)'), d.gap ?? 1.4, { type: 'number', help: t('For one field more than the others, give it Space after.') })],
    grids: d => [{ label: t('Fields - filled in in any PDF reader'), help: t('For a Choice, list the options separated by commas.'),
      cols: [{ name: t('Label'), width: 16 }, { name: t('Type'), options: ['Text', 'Multi-line', 'Checkbox', 'Choice'] }, { name: t('Options (Choice)'), width: 20 },
        { name: t('Space after (mm)'), width: 6, number: true }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.gap = Math.max(0, Math.min(40, n(v.gap, 1.4))); d.rows = g[0] },
  },
  agenda: {
    title: N_('Meeting agenda'), fields: d => [f('title', t('Title'), d.title), f('info', t('Date · time · place'), d.info)],
    grids: d => [{ label: t('Items'), cols: [{ name: t('Time'), width: 6 }, { name: t('Item'), width: 26 }, { name: t('Lead'), width: 12 }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.info = v.info; d.rows = g[0] },
  },
  actions: {
    title: N_('Action items'), fields: d => [f('title', t('Title'), d.title)],
    grids: d => [{ label: t('Actions'), cols: [{ name: t('Action'), width: 26 }, { name: t('Owner'), width: 9 }, { name: t('Due'), width: 8 }, { name: t('Status'), options: ['Open', 'In progress', 'Done', 'Late'] }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.rows = g[0] },
  },
  certificate: {
    title: N_('Certificate'),
    fields: d => [f('title', t('Title'), d.title), f('presented', t('Line above the name'), d.presented), f('name', t('Name'), d.name),
      f('reason', t('For'), d.reason, { type: 'textarea' }), f('date', t('Date'), d.date), f('signer', t('Signed by'), d.signer)],
    grids: () => [], apply: (d, v) => { Object.assign(d, { title: v.title, presented: v.presented, name: v.name, reason: v.reason, date: v.date, signer: v.signer }) },
  },
  stamp: {
    title: N_('Stamp'), fields: d => [f('text', t('Text'), d.text, { help: t('APPROVED, DRAFT, PAID, CONFIDENTIAL, RECEIVED...') }), f('sub', t('Second line (date...)'), d.sub),
      f('angle', t('Tilt (degrees)'), d.angle, { type: 'number' })],
    grids: () => [], apply: (d, v) => { d.text = v.text; d.sub = v.sub; d.angle = n(v.angle, -12) },
  },
  calendar: {
    title: N_('Calendar'),
    fields: d => [f('view', t('Show'), d.view ?? 'month', { type: 'select', options: ['month', 'week', 'day'] }),
      f('year', t('Year'), d.year, { type: 'number' }), f('month', t('Month'), String(d.month), { type: 'select', options: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'] }),
      f('day', t('Day (the week holding it, or the day)'), d.day ?? 1, { type: 'number' }),
      f('monday', t('Weeks start on Monday'), d.monday, { type: 'check' })],
    grids: d => [{ label: t('Events'), help: t('Start an event with its time to place it in the week or the day: "09:30 Seminar", "14:00-15:30 Lab". Without a time it is an all-day event (a to-do in the day view).'),
      cols: [{ name: t('Day'), width: 4, number: true }, { name: t('Event'), width: 24 }], rows: d.rows }],
    apply: (d, v, g) => {
      d.year = n(v.year, 2026); d.month = n(v.month, 1); d.monday = v.monday === 'true'; d.rows = g[0]
      d.view = (['month', 'week', 'day'] as const).find(x => x === v.view) ?? 'month'
      d.day = Math.max(1, Math.min(31, n(v.day, 1)))
    },
  },
  fintable: {
    title: N_('Financial statement'),
    fields: d => [f('title', t('Title'), d.title), f('currency', t('Currency sign'), d.currency), f('years', t('Columns (years), separated by commas'), d.years),
      f('brackets', t('Negative figures in brackets'), d.brackets, { type: 'check' })],
    grids: d => [{ label: t('Lines'), help: t('Type a Line\'s figures; leave a Subtotal or Total empty and it adds itself up (a Subtotal: the lines since the last heading; a Total: the subtotals). Costs are negative.'),
      cols: [{ name: t('Type'), options: ['Line', 'Heading', 'Subtotal', 'Total'] }, { name: t('Label'), width: 20 }, { name: t('Year 1'), ...MONEY }, { name: t('Year 2'), ...MONEY }, { name: t('Year 3'), ...MONEY }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.currency = v.currency; d.years = v.years; d.brackets = v.brackets === 'true'; d.rows = g[0] },
  },
  invoice: {
    title: N_('Invoice'),
    fields: d => [f('number', t('Invoice number'), d.number), f('currency', t('Currency sign'), d.currency), f('date', t('Date'), d.date), f('due', t('Due'), d.due),
      f('from', t('From (your name and address)'), d.from, { type: 'textarea' }), f('to', t('Bill to'), d.to, { type: 'textarea' }),
      f('vat', t('VAT / tax rate (%)'), d.vat, { type: 'number' }), f('notes', t('Notes (payment terms, bank details)'), d.notes, { type: 'textarea' })],
    grids: d => [{ label: t('Items - the amounts, VAT and total are worked out'), cols: [{ name: t('Description'), width: 26 }, { name: t('Qty'), width: 5, number: true }, { name: t('Unit price'), ...MONEY }], rows: d.rows }],
    apply: (d, v, g) => { Object.assign(d, { number: v.number, currency: v.currency, date: v.date, due: v.due, from: v.from, to: v.to, vat: n(v.vat), notes: v.notes }); d.rows = g[0] },
  },
  quote: {
    title: N_('Quote / estimate'),
    fields: d => [f('kind', t('Called'), d.kind, { type: 'select', options: ['Quote', 'Estimate'] }), f('number', t('Number'), d.number), f('currency', t('Currency sign'), d.currency),
      f('date', t('Date'), d.date), f('valid', t('Valid until'), d.valid),
      f('from', t('From (your name and address)'), d.from, { type: 'textarea' }), f('to', t('Prepared for'), d.to, { type: 'textarea' }),
      f('vat', t('VAT / tax rate (%)'), d.vat, { type: 'number' }), f('accept', t('A line to accept it (signature and date)'), d.accept, { type: 'check' }),
      f('notes', t('Notes (terms, what is included)'), d.notes, { type: 'textarea' })],
    grids: d => [{ label: t('Items - the amounts, VAT and total are worked out'), cols: [{ name: t('Description'), width: 26 }, { name: t('Qty'), width: 5, number: true }, { name: t('Unit price'), ...MONEY }], rows: d.rows }],
    apply: (d, v, g) => {
      Object.assign(d, { kind: v.kind === 'Estimate' ? 'Estimate' : 'Quote', number: v.number, currency: v.currency, date: v.date, valid: v.valid, from: v.from, to: v.to,
        vat: n(v.vat), accept: v.accept === 'true', notes: v.notes }); d.rows = g[0]
    },
  },
  expenses: {
    title: N_('Expense claim'), fields: d => [f('name', t('Claimed by'), d.name), f('period', t('Period'), d.period), f('currency', t('Currency sign'), d.currency)],
    grids: d => [{ label: t('Receipts - the totals by category and in all are worked out'), cols: [{ name: t('Date'), width: 7 }, { name: t('Item'), width: 22 },
      { name: t('Category'), options: ['Travel', 'Accommodation', 'Meals', 'Training', 'Equipment', 'Postage', 'Other'] }, { name: t('Amount'), ...MONEY }], rows: d.rows }],
    apply: (d, v, g) => { d.name = v.name; d.period = v.period; d.currency = v.currency; d.rows = g[0] },
  },
  timesheet: {
    title: N_('Timesheet'),
    fields: d => [f('name', t('Name'), d.name), f('period', t('Period'), d.period), f('rate', t('Hourly rate (empty: none)'), d.rate), f('currency', t('Currency sign'), d.currency)],
    grids: d => [{ label: t('Hours - the total and, with a rate, the amount are worked out'), cols: [{ name: t('Day'), width: 7 }, { name: t('Task'), width: 24 }, { name: t('Hours'), width: 5, number: true }], rows: d.rows }],
    apply: (d, v, g) => { d.name = v.name; d.period = v.period; d.rate = v.rate; d.currency = v.currency; d.rows = g[0] },
  },
  orgchart: {
    title: N_('Org chart'), fields: () => [],
    grids: d => [{ label: t('People - each under the one they report to'), help: t('Type the name of the person each one reports to exactly as it is written in the Name column; leave it empty at the top.'),
      cols: [{ name: t('Name'), width: 14 }, { name: t('Role'), width: 16 }, { name: t('Reports to'), width: 14 }], rows: d.rows }],
    apply: (d, _v, g) => { d.rows = g[0] },
  },
  swot: {
    title: N_('SWOT matrix'),
    fields: d => [0, 1, 2, 3].flatMap(i => [f(`t${i}`, t('Box {0} title', i + 1), d.titles[i]),
      f(`i${i}`, t('Box {0}: one item a line', i + 1), d.items[i], { type: 'textarea' })]),
    grids: () => [],
    apply: (d, v) => { d.titles = [0, 1, 2, 3].map(i => v[`t${i}`] ?? ''); d.items = [0, 1, 2, 3].map(i => v[`i${i}`] ?? '') },
  },
  compare: {
    title: N_('Comparison table'),
    fields: d => [f('title', t('Title'), d.title), f('options', t('Options compared (column names, separated by commas, up to 5)'), d.options)],
    grids: d => [{ label: t('Features - type yes or no for a tick or a cross, or any text'), cols: [{ name: t('Feature'), width: 16 }, ...[1, 2, 3, 4, 5].map(i => ({ name: t('Option {0}', i), width: 8 }))], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.options = v.options; d.rows = g[0] },
  },
  labels: {
    title: N_('Address labels'),
    fields: d => [f('sheet', t('Label sheet (A4)'), LABEL_SHEETS[d.sheet]?.name ?? LABEL_SHEETS.L7160.name, { type: 'select', options: Object.values(LABEL_SHEETS).map(x => x.name) }),
      f('addresses', t('Addresses: one line each, a blank line between two addresses'), d.addresses, { type: 'textarea' }),
      f('fill', t('Fill the sheet with the first address (return-address labels)'), d.fill, { type: 'check' }),
      f('outline', t('Show the label edges (to check the layout; leave off to print on labels)'), d.outline, { type: 'check' })],
    grids: () => [],
    apply: (d, v) => {
      d.sheet = Object.keys(LABEL_SHEETS).find(k => LABEL_SHEETS[k].name === v.sheet) ?? 'L7160'
      d.addresses = v.addresses; d.fill = v.fill === 'true'; d.outline = v.outline === 'true'
    },
  },
  envelope: {
    title: N_('Envelope'),
    fields: d => [f('size', t('Envelope'), ENVELOPES[d.size]?.name ?? ENVELOPES.DL.name, { type: 'select', options: Object.values(ENVELOPES).map(x => x.name) }),
      f('to', t('To'), d.to, { type: 'textarea' }), f('from', t('Return address (empty: none)'), d.from, { type: 'textarea' })],
    grids: () => [],
    apply: (d, v) => { d.size = Object.keys(ENVELOPES).find(k => ENVELOPES[k].name === v.size) ?? 'DL'; d.to = v.to; d.from = v.from },
  },
  lessonplan: {
    title: N_('Lesson plan'),
    fields: d => [f('title', t('Title'), d.title), f('info', t('Class, length, room, teacher'), d.info), f('objectives', t('Learning objectives (one a line)'), d.objectives, { type: 'textarea' })],
    grids: d => [{ label: t('Activities'), cols: [{ name: t('Minutes'), width: 6 }, { name: t('Activity'), width: 28 }, { name: t('Resources'), width: 14 }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.info = v.info; d.objectives = v.objectives; d.rows = g[0] },
  },
  worksheet: {
    title: N_('Worksheet questions'),
    fields: d => [f('title', t('Title'), d.title), f('lines', t('Answer lines under each question'), d.lines, { type: 'number' })],
    grids: d => [{ label: t('Questions - the marks are added up'), cols: [{ name: t('Question'), width: 34 }, { name: t('Marks'), width: 5, number: true }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.lines = Math.max(0, Math.min(8, Math.round(n(v.lines, 2)))); d.rows = g[0] },
  },
  rubric: {
    title: N_('Marking rubric'),
    fields: d => [f('title', t('Title'), d.title), f('levels', t('Levels, best first (separated by commas, up to five)'), d.levels, { help: t('A level\'s points are its number in brackets - Good (3) - or else by its place, the best the most.') }),
      f('student', t('Student (click a level\'s cell on the page to score their work)'), d.student ?? '')],
    grids: d => [{ label: t('Criteria - what each level looks like'), cols: [{ name: t('Criterion'), width: 10 }, ...[1, 2, 3, 4, 5].map(i => ({ name: t('Level {0}', i), width: 12 }))], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.levels = v.levels; d.student = v.student; d.rows = g[0]; if (d.scores) d.scores = d.scores.slice(0, g[0].length) },
  },
  gradebook: {
    title: N_('Grade book'),
    fields: d => [f('title', t('Title'), d.title), f('tasks', t('Assessments (separated by commas, up to eight)'), d.tasks), f('outOf', t('Out of (each, separated by commas)'), d.outOf)],
    grids: d => [{ label: t('Students and their marks - totals, percentages and averages are worked out'), cols: [{ name: t('Student'), width: 12 }, ...[1, 2, 3, 4, 5, 6, 7, 8].map(i => ({ name: String(i), width: 4, number: true }))], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.tasks = v.tasks; d.outOf = v.outOf; d.rows = g[0] },
  },
  seating: {
    title: N_('Seating plan'),
    fields: d => [f('title', t('Title'), d.title), f('cols', t('Columns of desks'), d.cols, { type: 'number' }), f('rowsN', t('Rows of desks'), d.rowsN, { type: 'number' }),
      f('names', t('Names, front left first, two to a desk (separated by commas)'), d.names, { type: 'textarea' })],
    grids: () => [],
    apply: (d, v) => { d.title = v.title; d.cols = Math.max(1, Math.min(6, Math.round(n(v.cols, 3)))); d.rowsN = Math.max(1, Math.min(8, Math.round(n(v.rowsN, 3)))); d.names = v.names },
  },
  classtimetable: {
    title: N_('Class timetable'),
    fields: d => [f('title', t('Title'), d.title), f('days', t('Days (separated by commas)'), d.days)],
    grids: d => [{ label: t('Periods - a lesson a day; a row with only its first cell (Break, Lunch) runs across'), cols: [{ name: t('Period'), width: 9 }, ...[1, 2, 3, 4, 5, 6].map(i => ({ name: String(i), width: 8 }))], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.days = v.days; d.rows = g[0] },
  },
  reportcomments: {
    title: N_('Report comments'),
    fields: d => [f('title', t('Title'), d.title)],
    grids: d => [{ label: t('Students'), cols: [{ name: t('Student'), width: 12 }, { name: t('Grade'), width: 4 }, { name: t('Comment'), width: 36 }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.rows = g[0] },
  },
  moduleoutline: {
    title: N_('Module outline'),
    fields: d => [f('title', t('Module'), d.title), f('info', t('Semester, credits, lecturer, times'), d.info),
      f('gantt', t('Show as a Gantt chart below (the weeks\' topics, what is due as diamonds)'), !!d.gantt, { type: 'check' })],
    grids: d => [{ label: t('Weeks'), cols: [{ name: t('Week'), width: 4 }, { name: t('Topic'), width: 22 }, { name: t('Reading'), width: 14 }, { name: t('Due'), width: 10 }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.info = v.info; d.gantt = v.gantt === 'true'; d.rows = g[0] },
  },
  assessbrief: {
    title: N_('Assessment brief'),
    fields: d => [f('title', t('Title'), d.title), f('module', t('Module'), d.module), f('weight', t('Weighting'), d.weight), f('deadline', t('Deadline'), d.deadline),
      f('length', t('Length'), d.length), f('submit', t('How to submit'), d.submit), f('outcomes', t('Learning outcomes assessed (one a line)'), d.outcomes, { type: 'textarea' }),
      f('task', t('The task'), d.task, { type: 'textarea' })],
    grids: () => [],
    apply: (d, v) => { Object.assign(d, { title: v.title, module: v.module, weight: v.weight, deadline: v.deadline, length: v.length, submit: v.submit, outcomes: v.outcomes, task: v.task }) },
  },
  markscheme: {
    title: N_('Marking scheme'),
    fields: d => [f('title', t('Title'), d.title)],
    grids: d => [{ label: t('Criteria - the marks are added up'), cols: [{ name: t('Criterion'), width: 12 }, { name: t('What earns the marks'), width: 28 }, { name: t('Marks'), width: 5, number: true }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.rows = g[0] },
  },
  readinglist: {
    title: N_('Reading list'),
    fields: d => [f('title', t('Title'), d.title)],
    grids: d => [{ label: t('Books and papers - grouped by their level'), cols: [{ name: t('Level'), options: ['Essential', 'Recommended', 'Further'] }, { name: t('Author'), width: 14 }, { name: t('Title'), width: 26 }, { name: t('Year'), width: 5 }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.rows = g[0] },
  },
  attendance: {
    title: N_('Attendance sheet'),
    fields: d => [f('title', t('Title'), d.title), f('sessions', t('Sessions (separated by commas, up to twelve)'), d.sessions)],
    grids: d => [{ label: t('Students'), cols: [{ name: t('Student'), width: 18 }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.sessions = v.sessions; d.rows = g[0] },
  },
  exampaper: {
    title: N_('Exam paper'),
    fields: d => [f('school', t('School or centre'), d.school), f('subject', t('Subject'), d.subject), f('paper', t('Paper'), d.paper), f('time', t('Time allowed'), d.time),
      f('instructions', t('Instructions (one a line)'), d.instructions, { type: 'textarea' }), f('lines', t('Answer lines under each question'), d.lines, { type: 'number' }),
      f('answerKey', t('Answer key: a page after the paper with each model answer'), d.answerKey, { type: 'check' })],
    grids: d => [{ label: t('Questions - the marks are added up'), cols: [{ name: t('Question'), width: 26 }, { name: t('Marks'), width: 5, number: true }, { name: t('Answer'), width: 20 }], rows: d.rows }],
    apply: (d, v, g) => { Object.assign(d, { school: v.school, subject: v.subject, paper: v.paper, time: v.time, instructions: v.instructions, answerKey: v.answerKey === 'true' }); d.lines = Math.max(0, Math.min(8, Math.round(n(v.lines, 2)))); d.rows = g[0] },
  },
  quiz: {
    title: N_('Quiz with answers'),
    fields: d => [f('title', t('Title'), d.title), f('teacher', t('Teacher\'s copy: the correct answers marked'), d.teacher, { type: 'check' })],
    grids: d => [{ label: t('Questions'), help: t('Multiple choice: options separated by | and the answer as its letter (B). True-false: the answer True or False. Matching: pairs separated by |, each "left = right" - the right column is shuffled.'),
      cols: [{ name: t('Type'), options: [...QUIZ_TYPES] }, { name: t('Question'), width: 20 }, { name: t('Options or pairs'), width: 24 }, { name: t('Answer'), width: 6 }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.teacher = v.teacher === 'true'; d.rows = g[0] },
  },
  reportcards: {
    title: N_('Report cards'),
    fields: d => [f('school', t('School'), d.school), f('term', t('Term and class'), d.term), f('signatures', t('Signature lines (separated by commas)'), d.signatures),
      f('perPage', t('One page per student'), d.perPage, { type: 'check' })],
    grids: d => [{ label: t('Results - a row each subject; leave the student empty for the same student'), cols: [{ name: t('Student'), width: 12 }, { name: t('Subject'), width: 10 }, { name: t('Result'), width: 5 }, { name: t('Comment'), width: 28 }], rows: d.rows }],
    apply: (d, v, g) => { Object.assign(d, { school: v.school, term: v.term, signatures: v.signatures, perPage: v.perPage === 'true' }); d.rows = g[0] },
  },
  autotimetable: {
    title: N_('Timetable from a list'),
    fields: d => [f('title', t('Title'), d.title), f('days', t('Days (separated by commas)'), d.days), f('periods', t('Periods a day'), d.periods, { type: 'number' }),
      f('times', t('Period times (separated by commas)'), d.times)],
    grids: d => [{ label: t('Sessions - placed so no teacher, room or class is ever in two places at once'), cols: [{ name: t('Module or class'), width: 16 }, { name: t('Teacher'), width: 10 }, { name: t('Room'), width: 7 },
      { name: t('Sessions a week'), width: 5, number: true }, { name: t('Periods each'), width: 5, number: true }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.days = v.days; d.periods = Math.max(1, Math.min(12, Math.round(n(v.periods, 6)))); d.times = v.times; d.rows = g[0] },
  },
  infographic: {
    title: N_('Infographic'),
    fields: d => [f('title', t('Title'), d.title), f('cols', t('Tiles across'), String(d.cols), { type: 'select', options: ['2', '3', '4'] })],
    grids: d => [{ label: t('Tiles'), cols: [{ name: t('Icon'), options: INFO_ICONS.map(i => i[0]) }, { name: t('Number'), width: 8 }, { name: t('Caption'), width: 20 }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.cols = Math.max(2, Math.min(4, Math.round(n(v.cols, 3)))); d.rows = g[0] },
  },
  memo: {
    title: N_('Memo / fax cover'),
    fields: d => [f('kind', t('Kind'), d.kind, { type: 'select', options: ['Memo', 'Fax'] }), f('urgent', t('Urgent'), d.urgent, { type: 'check' }),
      f('to', t('To'), d.to), f('from', t('From'), d.from), f('cc', t('CC'), d.cc), f('date', t('Date'), d.date),
      f('pages', t('Pages (a fax, this one included)'), d.pages), f('subject', t('Subject'), d.subject, { help: t('The memo\'s text is the document\'s, under this heading.') })],
    grids: () => [],
    apply: (d, v) => { d.kind = v.kind === 'Fax' ? 'Fax' : 'Memo'; d.urgent = v.urgent === 'true'; d.to = v.to; d.from = v.from; d.cc = v.cc; d.date = v.date; d.pages = v.pages; d.subject = v.subject },
  },
  purchase: {
    title: N_('Purchase order'),
    fields: d => [f('number', t('Order number'), d.number), f('date', t('Order date'), d.date), f('needed', t('Needed by'), d.needed), f('currency', t('Currency sign'), d.currency),
      f('supplier', t('Supplier (name and address)'), d.supplier, { type: 'textarea' }), f('deliver', t('Deliver to'), d.deliver, { type: 'textarea' }),
      f('vat', t('VAT / tax rate (%)'), d.vat, { type: 'number' }), f('notes', t('Notes (terms, delivery)'), d.notes, { type: 'textarea' })],
    grids: d => [{ label: t('Items - the amounts, VAT and total are worked out'), cols: [{ name: t('Code'), width: 7 }, { name: t('Description'), width: 22 }, { name: t('Qty'), width: 5, number: true }, { name: t('Unit price'), ...MONEY }], rows: d.rows }],
    apply: (d, v, g) => { d.number = v.number; d.date = v.date; d.needed = v.needed; d.currency = v.currency; d.supplier = v.supplier; d.deliver = v.deliver; d.vat = n(v.vat, 20); d.notes = v.notes; d.rows = g[0] },
  },
  pricelist: {
    title: N_('Price list & catalogue'),
    fields: d => [f('title', t('Title'), d.title), f('currency', t('Currency sign'), d.currency), f('note', t('Note under it (VAT, delivery...)'), d.note)],
    grids: d => [{ label: t('Items - a row with only its first cell is a category heading'), cols: [{ name: t('Code or category'), width: 10 }, { name: t('Item'), width: 12 }, { name: t('Description'), width: 20 }, { name: t('Price'), ...MONEY }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.currency = v.currency; d.note = v.note; d.rows = g[0] },
  },
  tickets: {
    title: N_('Event & raffle tickets'),
    fields: d => [f('style', t('Kind'), d.style === 'raffle' ? t('Raffle tickets') : t('Event tickets'), { type: 'select', options: [t('Event tickets'), t('Raffle tickets')] }),
      f('event', t('Event or raffle'), d.event), f('when', t('When (a raffle: the draw)'), d.when), f('where', t('Where'), d.where), f('price', t('Price'), d.price),
      f('first', t('First number'), d.first, { type: 'number' }), f('count', t('How many tickets (ten to an A4 sheet)'), d.count, { type: 'number', help: t('Each ticket has a stub to tear off with the same number.') })],
    grids: () => [],
    apply: (d, v) => { d.style = v.style === t('Raffle tickets') ? 'raffle' : 'event'; d.event = v.event; d.when = v.when; d.where = v.where; d.price = v.price; d.first = Math.round(n(v.first, 1)); d.count = Math.max(1, Math.min(500, Math.round(n(v.count, 10)))) },
  },
  rota: {
    title: N_('Rota / shift schedule'),
    fields: d => [f('title', t('Title'), d.title), f('days', t('Days (separated by commas)'), d.days), f('key', t('Key (what each shift means)'), d.key)],
    grids: d => [{ label: t('People - a shift code a day (E, L, N..., - off); each code gets its own colour'), cols: [{ name: t('Person'), width: 10 }, ...[1, 2, 3, 4, 5, 6, 7].map(i => ({ name: String(i), width: 3 }))], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.days = v.days; d.key = v.key; d.rows = g[0] },
  },
  dayjournal: {
    title: N_('Daily journal'),
    fields: d => [f('date', t('Date'), d.date), f('priorities', t('Top priorities (how many)'), d.priorities, { type: 'number' }),
      f('start', t('Schedule from (hour)'), d.start, { type: 'number' }), f('end', t('until (hour)'), d.end, { type: 'number' }),
      f('habits', t('Habits to tick (separated by commas)'), d.habits),
      f('notes', t('Notes and gratitude (one a line; empty: lines to write on)'), d.notes ?? '', { type: 'textarea' })],
    // Every hour of the day's schedule, with what is planned for it.
    grids: d => {
      const a = Math.max(0, Math.min(23, Math.round(d.start))), b = Math.max(a + 1, Math.min(24, Math.round(d.end)))
      const notes = new Map(((d.hours ?? []) as string[][]).map(([h, x]) => [Number.parseInt(h, 10), x ?? '']))
      const hours = Array.from({ length: b - a }, (_, i) => [`${String(a + i).padStart(2, '0')}:00`, notes.get(a + i) ?? ''])
      const todo = (d.todo ?? []) as string[]
      return [
        { label: t('Top priorities (empty: a line to write on)'), cols: [{ name: t('Priority'), width: 40 }], rows: Array.from({ length: Math.max(d.priorities, todo.length) }, (_, i) => [todo[i] ?? '']) },
        { label: t('Schedule - what is planned for each hour (empty: a line to write on)'), help: t('Changing the hours above shows the new ones the next time this window opens.'),
          cols: [{ name: t('Hour'), width: 6 }, { name: t('Note'), width: 36 }], rows: hours },
      ]
    },
    apply: (d, v, g) => {
      d.date = v.date; d.start = Math.round(n(v.start, 7)); d.end = Math.round(n(v.end, 20)); d.habits = v.habits; d.notes = v.notes
      d.todo = g[0].map(r => r[0] ?? ''); d.priorities = Math.max(1, Math.min(8, Math.max(Math.round(n(v.priorities, 3)), d.todo.filter((x: string) => x.trim()).length)))
      // Keep every hour's note, even of hours now outside the schedule.
      const kept = new Map(((d.hours ?? []) as string[][]).map(([h, x]) => [Number.parseInt(h, 10), x ?? '']))
      for (const [h, x] of g[1]) kept.set(Number.parseInt(h, 10), x ?? '')
      d.hours = [...kept].filter(([, x]) => x.trim()).sort((p, q) => p[0] - q[0]).map(([h, x]) => [`${String(h).padStart(2, '0')}:00`, x])
    },
  },
  weekjournal: {
    title: N_('Weekly journal'),
    fields: d => [f('week', t('Week'), d.week), f('goals', t('Goals (how many)'), d.goals, { type: 'number' }),
      f('habits', t('Habits to tick each day (up to five, separated by commas)'), d.habits)],
    grids: () => [],
    apply: (d, v) => { d.week = v.week; d.goals = Math.max(0, Math.min(6, Math.round(n(v.goals, 3)))); d.habits = v.habits },
  },
  cards: {
    title: N_('Business cards & badges'),
    fields: d => [f('style', t('Print'), d.style === 'badge' ? 'Name badges' : 'Business cards', { type: 'select', options: ['Business cards', 'Name badges'] }),
      f('org', t('Organisation'), d.org), f('address', t('Address and website (cards)'), d.address),
      f('fill', t('Fill the sheet: each card repeated (ten to an A4 sheet)'), d.fill, { type: 'check' }),
      f('outline', t('Cut lines around each card'), d.outline, { type: 'check' }),
      f('logo', t('Logo: a picture\'s path, as a figure\'s (empty: none)'), d.logo ?? ''),
      f('qr', t('QR code (vCard): scanned, it adds the person to the phone\'s contacts'), !!d.qr, { type: 'check' })],
    grids: d => [{ label: t('People - a card or badge each'), cols: [{ name: t('Name'), width: 14 }, { name: t('Role'), width: 14 }, { name: t('Phone'), width: 10 }, { name: t('Email'), width: 16 }], rows: d.rows }],
    apply: (d, v, g) => { d.style = v.style === 'Name badges' ? 'badge' : 'card'; d.org = v.org; d.address = v.address; d.fill = v.fill === 'true'; d.outline = v.outline === 'true'; d.logo = v.logo.trim(); d.qr = v.qr === 'true'; d.rows = g[0] },
  },
  mailmerge: {
    title: N_('Mail merge'),
    fields: d => [f('fields', t('Fields (names, separated by commas, up to 6)'), d.fields, { help: t('Type a field in your text as {{Name}}: in the PDF it becomes each recipient\'s value. Changed the names? OK, then open Edit… again to see the new columns.') }),
      f('newpage', t('Each copy on a new page (letters); off: one after another (labels, lists)'), d.newpage, { type: 'check' })],
    grids: d => {
      const names = String(d.fields).split(',').map((x: string) => x.trim()).filter(Boolean).slice(0, 6)
      return [{ label: t('Recipients - one a row'), help: t('Use | to break a value onto a new line (an address: 3 Quay Road | Bristol BS1 5TT).'),
        cols: (names.length ? names : ['Field 1']).map((name: string) => ({ name, width: 12 })), rows: d.rows }]
    },
    apply: (d, v, g) => { d.fields = v.fields; d.newpage = v.newpage === 'true'; d.rows = g[0] },
  },
  contactline: {
    title: N_('Contact line'),
    fields: d => [f('phone', t('Phone'), d.phone), f('email', t('Email'), d.email), f('web', t('Website'), d.web), f('address', t('Address'), d.address),
      f('linkedin', t('LinkedIn'), d.linkedin), f('align', t('Placed'), d.align, { type: 'select', options: ['center', 'left', 'right'] })],
    grids: () => [], apply: (d, v) => { Object.assign(d, { phone: v.phone, email: v.email, web: v.web, address: v.address, linkedin: v.linkedin, align: v.align }) },
  },
  cvsection: {
    title: N_('CV section'), fields: d => [f('title', t('Heading'), d.title)],
    grids: d => [{ label: t('Entries'), help: t('One a row: when (2018–2022, or a word such as Languages), what is set in bold (a post, a degree), then the details. In the curve class the "when" goes in the margin column.'),
      cols: [{ name: t('When'), width: 7 }, { name: t('Title (bold)'), width: 12 }, { name: t('Details'), width: 22 }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.rows = g[0] },
  },
  epigraph: {
    title: N_('Epigraph'), fields: d => [f('quote', t('Quotation'), d.quote, { type: 'textarea' }), f('source', t('Who said or wrote it'), d.source)],
    grids: () => [], apply: (d, v) => { d.quote = v.quote; d.source = v.source },
  },
  poem: {
    title: N_('Poem'), fields: d => [f('title', t('Title (empty: none)'), d.title), f('text', t('The poem: a line each, a blank line between stanzas'), d.text, { type: 'textarea' })],
    grids: () => [], apply: (d, v) => { d.title = v.title; d.text = v.text },
  },
  chaptoc: {
    title: N_('Chapter contents'), fields: d => [f('title', t('Heading (empty: none)'), d.title, { help: t('Put it under a chapter\'s title: LaTeX lists that chapter\'s sections with their pages.') })],
    grids: () => [], apply: (d, v) => { d.title = v.title },
  },
  endnotes: {
    title: N_('Notes (endnotes)'), fields: () => [], grids: () => [], apply: () => {},
  },
  budget: {
    title: N_('Budget vs actual'), fields: d => [f('title', t('Title'), d.title), f('currency', t('Currency sign'), d.currency)],
    grids: d => [{ label: t('Categories - variance, % used and totals are worked out'), cols: [{ name: t('Category'), width: 18 }, { name: t('Budget'), ...MONEY }, { name: t('Actual'), ...MONEY }], rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.currency = v.currency; d.rows = g[0] },
  },
  loan: {
    title: N_('Loan schedule'),
    fields: d => [f('principal', t('Amount borrowed'), d.principal, { type: 'number' }), f('rate', t('Interest rate (% a year)'), d.rate, { type: 'number' }),
      f('years', t('Term (years)'), d.years, { type: 'number' }), f('per', t('Payments'), d.per, { type: 'select', options: ['monthly', 'quarterly', 'yearly'] }),
      f('currency', t('Currency sign'), d.currency)],
    grids: () => [], apply: (d, v) => { d.principal = n(v.principal, 1000); d.rate = n(v.rate); d.years = Math.max(1, n(v.years, 1)); d.per = v.per; d.currency = v.currency },
  },
  kpi: {
    title: N_('KPI cards'), fields: () => [],
    grids: d => [{ label: t('Cards (up to 6)'), help: t('A change starting with - is red, otherwise green. Start the label with ! when falling is good (churn, costs).'),
      cols: [{ name: t('Label'), width: 14 }, { name: t('Value'), width: 9 }, { name: t('Change'), width: 9 }], rows: d.rows }],
    apply: (d, _v, g) => { d.rows = g[0] },
  },
  waterfall: {
    title: N_('Waterfall chart'),
    fields: d => [f('start', t('Start (label: value)'), d.start), f('end', t('End label'), d.end), f('currency', t('Unit shown'), d.currency)],
    grids: d => [{ label: t('Changes (negative = down)'), cols: [{ name: t('Label'), width: 18 }, { name: t('Change'), ...MONEY }], rows: d.rows }],
    apply: (d, v, g) => { d.start = v.start; d.end = v.end; d.currency = v.currency; d.rows = g[0] },
  },
  floorplan: {
    title: N_('Floor plan'),
    fields: d => [f('dims', t('Overall dimensions'), d.dims, { type: 'check' }), f('areas', t('Room areas'), d.areas, { type: 'check' })],
    grids: d => [
      { label: t('Rooms, in metres (x, y = the corner nearest the bottom left)'), cols: [{ name: t('Room'), width: 14 }, { name: t('x'), width: 5, number: true }, { name: t('y'), width: 5, number: true }, { name: t('Width'), width: 5, number: true }, { name: t('Depth'), width: 5, number: true }], rows: d.rooms },
      { label: t('Doors and windows (on a wall: its start point, length, along x = h or y = v)'), cols: [{ name: t('Type'), options: ['Door', 'Window'] }, { name: t('x'), width: 5, number: true }, { name: t('y'), width: 5, number: true }, { name: t('Length'), width: 5, number: true }, { name: t('Along'), options: ['h', 'v'] }], rows: d.openings },
    ],
    apply: (d, v, g) => { d.dims = v.dims === 'true'; d.areas = v.areas === 'true'; d.rooms = g[0]; d.openings = g[1] },
  },
  titleblock: {
    title: N_('Title block'),
    fields: d => [f('firm', t('Practice'), d.firm), f('project', t('Project'), d.project), f('client', t('Client'), d.client), f('title', t('Drawing title'), d.title),
      f('number', t('Drawing no.'), d.number), f('scale', t('Scale'), d.scale), f('date', t('Date'), d.date), f('drawn', t('Drawn by'), d.drawn), f('checked', t('Checked by'), d.checked), f('revision', t('Revision'), d.revision)],
    grids: () => [], apply: (d, v) => { Object.assign(d, v) },
  },
  scalebar: {
    title: N_('Scale bar and north arrow'),
    fields: d => [f('scale', t('Scale'), d.scale, { help: t('e.g. 1:50, 1:100, 1:200 - the bar is drawn true to it.') }), f('length', t('Bar length (m)'), d.length, { type: 'number' }),
      f('north', t('North arrow'), d.north, { type: 'check' }), f('angle', t('North turned by (degrees)'), d.angle, { type: 'number' })],
    grids: () => [], apply: (d, v) => { d.scale = v.scale; d.length = n(v.length, 5); d.north = v.north === 'true'; d.angle = n(v.angle) },
  },
  rooms: {
    title: N_('Room schedule'), fields: () => [],
    grids: d => [{ label: t('Rooms - areas and the total are worked out'), cols: [{ name: t('Room'), width: 14 }, { name: t('Width (m)'), width: 6, number: true }, { name: t('Depth (m)'), width: 6, number: true }, { name: t('Floor'), width: 12 }, { name: t('Notes'), width: 14 }], rows: d.rows }],
    apply: (d, _v, g) => { d.rows = g[0] },
  },
  revisions: {
    title: N_('Revisions'), fields: () => [],
    grids: d => [{ label: t('Revisions'), cols: [{ name: t('Rev'), width: 4 }, { name: t('Date'), width: 9 }, { name: t('Description'), width: 26 }, { name: t('By'), width: 5 }], rows: d.rows }],
    apply: (d, _v, g) => { d.rows = g[0] },
  },
  // ---- Insert's fancier elements (core/fancy.ts)
  wordart: {
    title: N_('Text effects'),
    fields: d => [f('text', t('Text'), d.text), f('style', t('Effect'), WA_STYLES.find(x => x[0] === d.style)?.[1] ?? '', { type: 'select', options: WA_STYLES.map(x => x[1]) }),
      f('font', t('Font'), d.font === 'sans' ? t('Sans serif') : t('Serif'), { type: 'select', options: [t('Serif'), t('Sans serif')] }),
      f('size', t('Size (pt)'), d.size, { type: 'number' }), f('bold', t('Bold'), d.bold, { type: 'check' }), f('italic', t('Italic'), d.italic, { type: 'check' }),
      f('color2', t('Second colour, for the gradient (hex, e.g. C62828)'), d.color2),
      f('align', t('Alignment'), ALIGNS.find(x => x[0] === d.align)?.[1] ?? '', { type: 'select', options: ALIGNS.map(x => x[1]) })],
    grids: () => [],
    apply: (d, v) => {
      d.text = v.text; d.style = WA_STYLES.find(x => x[1] === v.style)?.[0] ?? d.style; d.font = v.font === t('Sans serif') ? 'sans' : 'serif'
      d.size = Math.max(8, Math.min(96, n(v.size, 36))); d.bold = v.bold === 'true'; d.italic = v.italic === 'true'
      d.color2 = (v.color2 || '').replace('#', '').trim() || d.color2; d.align = ALIGNS.find(x => x[1] === v.align)?.[0] ?? 'center'
    },
  },
  ornament: {
    title: N_('Ornament'),
    fields: d => [f('style', t('Kind'), d.style === 'frame' ? t('Frame of four corners') : d.style === 'motif' ? t('One motif, centred') : t('Divider'),
      { type: 'select', options: [t('Divider'), t('Frame of four corners'), t('One motif, centred')] }),
      f('design', t('Divider'), nameOf(ORNAMENT_DIVIDER_NAMES, d.design), { type: 'select', options: ORNAMENT_DIVIDER_NAMES.map(x => t(x[1])) }),
      f('corner', t('Frame corners'), nameOf(ORNAMENT_CORNER_NAMES, d.corner), { type: 'select', options: ORNAMENT_CORNER_NAMES.map(x => t(x[1])) }),
      f('motif', t('Motif'), nameOf(ORNAMENT_MOTIF_NAMES, d.motif ?? 21), { type: 'select', options: ORNAMENT_MOTIF_NAMES.map(x => t(x[1])) }),
      f('width', t('Width (cm)'), d.width, { type: 'number' }),
      f('text', t('Text inside the frame: one line each, the first as its title'), d.text, { type: 'textarea' })],
    grids: () => [],
    apply: (d, v) => {
      d.style = v.style === t('Frame of four corners') ? 'frame' : v.style === t('One motif, centred') ? 'motif' : 'divider'
      const pick = (list: [number, string][], s: string, dflt: number) => list.find(x => t(x[1]) === s)?.[0] ?? dflt
      d.design = pick(ORNAMENT_DIVIDER_NAMES, v.design, 88); d.corner = pick(ORNAMENT_CORNER_NAMES, v.corner, 63); d.motif = pick(ORNAMENT_MOTIF_NAMES, v.motif, 21)
      d.width = Math.max(0.5, Math.min(16, n(v.width, d.style === 'motif' ? 3 : 8))); d.text = v.text
    },
  },
  dirtree: {
    title: N_('Folder tree'),
    fields: d => [f('tree', t('One file or folder a line, two spaces deeper for what it holds; a folder ends with /; "name -- comment" adds a comment'), d.tree, { type: 'textarea' })],
    grids: () => [], apply: (d, v) => { d.tree = v.tree },
  },
  sheet: {
    title: N_('Spreadsheet table'),
    fields: d => [f('title', t('Title'), d.title), f('header', t('First row is the heading'), d.header, { type: 'check' }),
      f('decimals', t('Decimals of the results'), d.decimals, { type: 'number' })],
    grids: d => [{ label: t('Cells - columns A to F, rows 1, 2, 3...'), help: t('A number, text, or a formula starting with =: =B2*C2, =SUM(B2:B4), =AVERAGE(B2:B4), =MIN(...), =MAX(...), =ROUND(x, 1). LaTeX works them out (spreadtab).'),
      cols: ['A', 'B', 'C', 'D', 'E', 'F'].map(name => ({ name, width: 9 })), rows: d.rows }],
    apply: (d, v, g) => { d.title = v.title; d.header = v.header === 'true'; d.decimals = Math.max(0, Math.min(6, Math.round(n(v.decimals, 2)))); d.rows = g[0] },
  },
  barcode: {
    title: N_('Barcode'),
    fields: d => [f('kind', t('Kind'), d.kind === 'isbn' ? 'ISBN' : 'EAN-13', { type: 'select', options: ['ISBN', 'EAN-13'] }),
      f('code', t('Number (13 digits; an ISBN-10 is turned into its ISBN-13; the check digit is worked out)'), d.code),
      f('height', t('Bar height (mm)'), d.height, { type: 'number' }), f('caption', t('Text above (empty: "ISBN ..." for a book)'), d.caption),
      f('align', t('Alignment'), ALIGNS.find(x => x[0] === d.align)?.[1] ?? '', { type: 'select', options: ALIGNS.map(x => x[1]) })],
    grids: () => [],
    apply: (d, v) => { d.kind = v.kind === 'ISBN' ? 'isbn' : 'ean13'; d.code = v.code; d.height = Math.max(5, Math.min(40, n(v.height, 15))); d.caption = v.caption; d.align = ALIGNS.find(x => x[1] === v.align)?.[0] ?? 'center' },
  },
  mindmap: {
    title: N_('Mind map'),
    fields: d => [f('text', t('The first line is the centre; a line starting with - is a branch, -- an idea on the branch above it'), d.text, { type: 'textarea' })],
    grids: () => [], apply: (d, v) => { d.text = v.text },
  },
  tree: {
    title: N_('Tree diagram'),
    fields: d => [f('style', t('Look'), TREE_STYLES.find(x => x[0] === d.style)?.[1] ?? '', { type: 'select', options: TREE_STYLES.map(x => x[1]) }),
      f('text', t('One node a line, two spaces deeper for its children. [yes] before a node labels its branch; in a family tree "Name (1920-1990)" puts the years under the name.'), d.text, { type: 'textarea' })],
    grids: () => [], apply: (d, v) => { d.style = TREE_STYLES.find(x => x[1] === v.style)?.[0] ?? 'top'; d.text = v.text },
  },
  annoteq: {
    title: N_('Annotated equation'), fields: () => [],
    grids: d => [{ label: t('The equation, part by part, left to right'), help: t('Each part is LaTeX maths (E, =, mc^2, \\frac{a}{b}...). A part with a label is boxed in colour and its label shown above or below with an arrow.'),
      cols: [{ name: t('Part (maths)'), width: 12 }, { name: t('Label'), width: 18 }, { name: t('Where'), options: ['above', 'below'] }], rows: d.rows }],
    apply: (d, _v, g) => { d.rows = g[0]; if (!d.id) d.id = newEqId() },
  },
  construct: {
    title: N_('Compass construction'),
    fields: d => [f('kind', t('Construction'), CONSTRUCTIONS.find(x => x[0] === d.kind)?.[1] ?? '', { type: 'select', options: CONSTRUCTIONS.map(x => x[1]) }),
      f('arcs', t('Show the compass arcs'), d.arcs, { type: 'check' }), f('labels', t('Name the points'), d.labels, { type: 'check' })],
    grids: () => [],
    apply: (d, v) => { d.kind = CONSTRUCTIONS.find(x => x[1] === v.kind)?.[0] ?? d.kind; d.arcs = v.arcs === 'true'; d.labels = v.labels === 'true' },
  },
  molecule3d: {
    title: N_('3D molecule'),
    fields: d => [f('name', t('Molecule (from the library, or your own below)'), MOLECULES.some(m => m[0] === d.name) ? t(d.name) : t('My own (the atoms below)'),
      { type: 'select', options: [...MOLECULES.map(m => t(m[0])), t('My own (the atoms below)')] }),
      f('pubchem', t('Find by name (PubChem): caffeine, aspirin, glucose... (fetched on OK)'), ''),
      f('xyz', t('Atoms: element x y z, a line each, in ångström (an .xyz file from Avogadro, VESTA, Gaussian... pasted)'), d.xyz, { type: 'textarea' }),
      f('style', t('Style'), STYLES3D.find(s => s[0] === d.style)?.[1] ?? '', { type: 'select', options: STYLES3D.map(s => s[1]) }),
      f('theta', t('Tilted (degrees; or drag it on the page)'), d.theta, { type: 'number' }), f('phi', t('Turned round (degrees; or drag it on the page)'), d.phi, { type: 'number' }),
      f('size', t('Width (cm)'), d.size, { type: 'number' }), f('labels', t('Element symbols on the atoms'), d.labels, { type: 'check' }), f('legend', t('A key of the elements under it'), d.legend, { type: 'check' }),
      f('mono', t('Black and white (a grey for each element, for print)'), !!d.mono, { type: 'check' })],
    grids: () => [],
    apply: (d, v) => {
      const lib = MOLECULES.find(m => t(m[0]) === v.name)
      // A molecule picked from the library takes its atoms, unless its atoms were edited.
      d.xyz = lib && lib[0] !== d.name ? lib[1] : v.xyz; d.name = lib ? lib[0] : 'Custom'
      d.style = STYLES3D.find(s => s[1] === v.style)?.[0] ?? d.style; d.theta = n(v.theta, 65); d.phi = n(v.phi, 20)
      d.size = Math.max(2, Math.min(16, n(v.size, 6))); d.labels = v.labels === 'true'; d.legend = v.legend === 'true'
      if (v.mono === 'true') d.mono = true; else delete d.mono
      // A name to look up: fetched from PubChem after the window closes (3D
      // coordinates, else the 2D drawing flat), then put in this molecule.
      const name = v.pubchem?.trim()
      if (name) void (async () => {
        const { appStore } = await import('../store')
        const say = (status: string) => appStore().set({ status })
        say(t('Looking up "{0}" on PubChem…').replace('{0}', name))
        const url = (rec: string) => `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(name)}/SDF?record_type=${rec}`
        let xyz = '', flat = false
        try {
          for (const rec of ['3d', '2d']) {
            const r = await fetch(url(rec))
            if (r.ok) { xyz = sdfToXyz(await r.text()); flat = rec === '2d' }
            if (xyz) break
          }
        } catch {
          say(t('PubChem could not be reached (offline?): the molecule is unchanged.')); return
        }
        if (!xyz) { say(t('"{0}" was not found on PubChem: the molecule is unchanged.').replace('{0}', name)); return }
        const s = state(), w = s && W.currentWidget(s)
        if (!w || w.widget.kind !== 'molecule3d') { say(t('Select the 3D molecule again to put "{0}" in it.').replace('{0}', name)); return }
        const title = name.charAt(0).toUpperCase() + name.slice(1)
        run(W.updateWidget(x => { Object.assign(x, { xyz, name: title }) }))
        sync()
        say((flat ? t('{0} from PubChem: {1} atoms (no 3D record: its flat 2D drawing).') : t('{0} from PubChem: {1} atoms in 3D.')).replace('{0}', title).replace('{1}', String(xyz.split('\n').length)))
      })()
    },
  },
  crystal: {
    title: N_('Unit cell'),
    fields: d => [f('structure', t('Structure'), t(d.structure), { type: 'select', options: CRYSTALS.map(c => t(c[0])) }),
      f('a', t('Lattice constant a (Å; empty: the structure\'s own)'), d.a, { type: 'number' }),
      f('cif', t('CIF file (it replaces the structure above)'), d.cif ?? '', { type: 'textarea', files: ['cif'] }),
      f('miller', t('Miller plane (h k l), e.g. 1 1 1 (empty: none)'), d.miller ?? ''),
      f('style', t('Style'), STYLES3D.find(s => s[0] === d.style)?.[1] ?? '', { type: 'select', options: STYLES3D.map(s => s[1]) }),
      f('bonds', t('Bonds to the nearest neighbours'), d.bonds, { type: 'check' }),
      f('theta', t('Tilted (degrees; or drag it on the page)'), d.theta, { type: 'number' }), f('phi', t('Turned round (degrees; or drag it on the page)'), d.phi, { type: 'number' }),
      f('size', t('Width (cm)'), d.size, { type: 'number' }), f('labels', t('Element symbols on the atoms'), d.labels, { type: 'check' }), f('legend', t('A key of the elements under it'), d.legend, { type: 'check' }),
      f('mono', t('Black and white (a grey for each element, for print)'), !!d.mono, { type: 'check' })],
    grids: () => [],
    apply: (d, v) => {
      const c = CRYSTALS.find(x => t(x[0]) === v.structure)
      // Another structure: its own lattice constant and bonds.
      if (c && c[0] !== d.structure) { d.structure = c[0]; d.a = c[3]; d.bonds = c[4] } else { d.a = n(v.a, d.a); d.bonds = v.bonds === 'true' }
      if (v.cif?.trim()) d.cif = v.cif; else delete d.cif
      if (v.miller?.trim()) d.miller = v.miller.trim(); else delete d.miller
      d.style = STYLES3D.find(s => s[1] === v.style)?.[0] ?? d.style; d.theta = n(v.theta, 70); d.phi = n(v.phi, 25)
      d.size = Math.max(2, Math.min(16, n(v.size, 6))); d.labels = v.labels === 'true'; d.legend = v.legend === 'true'
      if (v.mono === 'true') d.mono = true; else delete d.mono
    },
  },
  solid3d: {
    title: N_('3D shapes'),
    fields: d => [f('shape', t('Shape'), SOLIDS.find(x => x[0] === d.shape)?.[1] ?? '', { type: 'select', options: SOLIDS.map(x => x[1]) }),
      f('a', t('Length a (side, or radius)'), d.a, { type: 'number' }), f('b', t('Width b'), d.b, { type: 'number' }), f('c', t('Height c'), d.c, { type: 'number' }),
      f('theta', t('View from above (degrees, 0 to 90)'), d.theta, { type: 'number' }), f('phi', t('Turned round (degrees)'), d.phi, { type: 'number' }),
      f('labels', t('Show the sizes'), d.labels, { type: 'check' }), f('hidden', t('Hidden edges dashed'), d.hidden, { type: 'check' }), f('axes', t('Axes x, y, z'), d.axes, { type: 'check' })],
    grids: () => [],
    apply: (d, v) => {
      d.shape = SOLIDS.find(x => x[1] === v.shape)?.[0] ?? d.shape; d.a = n(v.a, 3); d.b = n(v.b, 3); d.c = n(v.c, 3)
      d.theta = Math.max(0, Math.min(90, n(v.theta, 70))); d.phi = n(v.phi, 120); d.labels = v.labels === 'true'; d.hidden = v.hidden === 'true'; d.axes = v.axes === 'true'
    },
  },
  umlclass: {
    title: N_('UML class diagram'), fields: () => [],
    grids: d => [
      { label: t('Classes'), help: t('Attributes and methods separated by ;'), cols: [{ name: t('Class'), width: 10 }, { name: t('Attributes'), width: 18 }, { name: t('Methods'), width: 18 }], rows: d.rows },
      { label: t('Relations'), help: t('A child inherits from its parent (drawn above it); aggregation and composition put the diamond on the whole (To).'),
        cols: [{ name: t('From'), width: 10 }, { name: t('To'), width: 10 }, { name: t('Kind'), options: UML_LINKS }, { name: t('Label'), width: 10 }], rows: d.links },
    ],
    apply: (d, _v, g) => { d.rows = g[0]; d.links = g[1] },
  },
  sequence: {
    title: N_('Sequence diagram'),
    fields: d => [f('participants', t('Participants, left to right, separated by commas'), d.participants)],
    grids: d => [{ label: t('Messages, top to bottom'), help: t('call: a solid arrow; return: a dashed reply; async: an open arrow; self: a message to itself.'),
      cols: [{ name: t('From'), width: 10 }, { name: t('To'), width: 10 }, { name: t('Message'), width: 18 }, { name: t('Kind'), options: SEQ_KINDS }], rows: d.rows }],
    apply: (d, v, g) => { d.participants = v.participants; d.rows = g[0] },
  },
  chess: {
    title: N_('Chess board'),
    fields: d => [f('moves', t('Moves, in standard notation (1. e4 e5 2. Nf3 Nc6...)'), d.moves, { type: 'textarea', help: chessPosition(d).error || t('The position after them: {0}', chessFen(d)) }),
      f('fen', t('Start from this position (FEN; empty: the usual start)'), d.fen),
      f('caption', t('Caption'), d.caption), f('size', t('Board size (cm)'), d.size, { type: 'number' }),
      f('coords', t('Letters and numbers round the board'), d.coords, { type: 'check' }), f('flip', t('Black at the bottom'), d.flip, { type: 'check' }),
      f('highlight', t('Show the last move'), d.highlight, { type: 'check' })],
    grids: () => [],
    apply: (d, v) => { d.moves = v.moves; d.fen = v.fen.trim(); d.caption = v.caption; d.size = Math.max(3, Math.min(14, n(v.size, 6))); d.coords = v.coords === 'true'; d.flip = v.flip === 'true'; d.highlight = v.highlight === 'true' },
  },
  animals: {
    title: N_('Cute animals'),
    fields: d => [f('animals', t('Animals, separated by commas'), d.animals, { help: ANIMALS.join(', ') }),
      f('size', t('Height (cm)'), d.size, { type: 'number' }), f('caption', t('Caption'), d.caption)],
    grids: () => [], apply: (d, v) => { d.animals = v.animals; d.size = Math.max(1, Math.min(8, n(v.size, 2.5))); d.caption = v.caption },
  },
}

// Edit… for these elements; false when the selection is not one.
export async function editOffice(): Promise<boolean> {
  const s = state()
  const w = s && W.currentWidget(s)
  if (!w || !(OFFICE_KINDS as readonly string[]).includes(w.widget.kind)) return false
  const spec = SPECS[w.widget.kind as OfficeKind]
  const d = w.widget.data
  const r = await officeDialog(t(spec.title), spec.fields(d), spec.grids(d))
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

const FAMILY_TREE = 'Arthur Hughes (1921-1998)\n  Margaret Hughes (1948-)\n    Sophie Clarke (1975-)\n    Daniel Clarke (1978-)\n  Robert Hughes (1952-2019)\n    Emma Hughes (1984-)'

// Insert ▸ Menu & Keys: a menu path, keys or a folder path, in the text.
async function insertMenuKeys(): Promise<void> {
  const kinds: [MenuKeysKind, string, string][] = [['menu', N_('Menu path'), 'File > Save As'], ['keys', N_('Keyboard keys'), 'Ctrl + S'], ['directory', N_('Folder path'), 'Documents/kTeX']]
  const r = await officeDialog(t('Menu & Keys'), [
    f('kind', t('Kind'), t(kinds[0][1]), { type: 'select', options: kinds.map(k => t(k[1])) }),
    f('text', t('What to show'), '', { help: t('A menu path with > between the menus (File > Save As), keys with + between them (Ctrl + Shift + S: Ctrl, Shift, Alt, Cmd, Tab, Enter, Esc are drawn as keys), a folder path with / (Documents/kTeX).') }),
  ])
  if (!r) return
  const k = kinds.find(x => t(x[1]) === r.values.kind) ?? kinds[0]
  const typed = r.values.text.trim() || k[2]
  editorApi()?.insertInline(M.inlineRaw(menuKeysLatex(k[0], typed)))
  editorApi()?.focus()
}

registerActions({
  of_clauses: () => insertClauses(),
  of_tree_family: () => { run(W.insertWidget('tree')); run(W.updateWidget(d => { Object.assign(d as object, { style: 'family', text: FAMILY_TREE }) })); sync() },
  fx_keys: () => insertMenuKeys(),
  ...Object.fromEntries(OFFICE_KINDS.map(k => [`of_${k}`, () => {
    run(W.insertWidget(k))
    // An annotated equation's TikZ names are its own.
    if (k === 'annoteq') run(W.updateWidget(d => { (d as any).id = newEqId() }))
    sync()
  }])),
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
