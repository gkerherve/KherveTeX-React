// The optional Admin & Office, Accountants and Architect tabs' elements.
// Each is an ordinary kTeX element (widgets.ts): a "% kTeX <kind> {json}"
// line, then its LaTeX. Every one is made here as either
//   - a table (TableSpec): a booktabs tabular in the PDF, an HTML table in
//     the editor - financial statements, invoices, agendas, schedules...;
//   - a drawing (draw.ts shapes): TikZ in the PDF, SVG in the editor -
//     KPI cards, waterfall, letterhead, certificate, floor plan...;
//   - or, for the fillable form, LaTeX of its own (hyperref's form fields)
//     with a drawing to show in the editor.
// Pure: no DOM.
import qrcode from 'qrcode-generator'
import { drawingTikz, type Drawing, type PathSeg, type Shape } from './draw.ts'
import { FIELD_DEFAULTS, FIELD_KINDS, FIELD_NAMES, fieldPackages, fieldRender, type FieldData, type FieldKind } from './fieldsci.ts'
import { FANCY_DEFAULTS, FANCY_KINDS, FANCY_NAMES, fancyPackages, fancyRender, type FancyData, type FancyKind } from './fancy.ts'

export const OFFICE_KINDS = [
  // Admin & Office
  'letterhead', 'signature', 'formfields', 'agenda', 'actions', 'certificate', 'stamp', 'calendar', 'contactline', 'cvsection',
  // Accountants
  'fintable', 'invoice', 'budget', 'loan', 'kpi', 'waterfall', 'quote', 'expenses', 'timesheet',
  // Business
  'orgchart', 'swot', 'compare',
  // Mail
  'labels', 'envelope', 'cards', 'mailmerge', 'memo',
  // Business: buying and selling, events
  'purchase', 'pricelist', 'tickets', 'infographic',
  // Plan and Calendar
  'rota', 'dayjournal', 'weekjournal',
  // Teaching: teachers, then lecturers
  'lessonplan', 'worksheet', 'rubric', 'gradebook', 'seating', 'classtimetable', 'reportcomments',
  'moduleoutline', 'assessbrief', 'markscheme', 'readinglist', 'attendance',
  'exampaper', 'quiz', 'reportcards', 'autotimetable',
  // Book
  'epigraph', 'poem', 'chaptoc', 'endnotes',
  // Architect
  'floorplan', 'titleblock', 'scalebar', 'rooms', 'revisions',
  // Chemical Engineering, Earth Science (fieldsci.ts)
  ...FIELD_KINDS,
  // Insert's text effects, ornaments, diagrams... (fancy.ts)
  ...FANCY_KINDS,
] as const
export type OfficeKind = typeof OFFICE_KINDS[number]

export const OFFICE_NAMES: Record<OfficeKind, string> = {
  letterhead: 'Letterhead', signature: 'Signature Block', formfields: 'Fillable Form', agenda: 'Meeting Agenda',
  actions: 'Action Items', certificate: 'Certificate', stamp: 'Stamp', calendar: 'Calendar', contactline: 'Contact Line', cvsection: 'CV Section',
  fintable: 'Financial Statement', invoice: 'Invoice', budget: 'Budget vs Actual', loan: 'Loan Schedule',
  kpi: 'KPI Cards', waterfall: 'Waterfall Chart', quote: 'Quote / Estimate', expenses: 'Expense Claim', timesheet: 'Timesheet',
  orgchart: 'Org Chart', swot: 'SWOT Matrix', compare: 'Comparison Table',
  labels: 'Address Labels', envelope: 'Envelope', cards: 'Business Cards & Badges', mailmerge: 'Mail Merge', memo: 'Memo / Fax Cover',
  purchase: 'Purchase Order', pricelist: 'Price List & Catalogue', tickets: 'Event & Raffle Tickets',
  rota: 'Rota / Shift Schedule', dayjournal: 'Daily Journal', weekjournal: 'Weekly Journal',
  lessonplan: 'Lesson Plan', worksheet: 'Worksheet Questions', rubric: 'Marking Rubric', gradebook: 'Grade Book', seating: 'Seating Plan',
  classtimetable: 'Class Timetable', reportcomments: 'Report Comments', moduleoutline: 'Module Outline', assessbrief: 'Assessment Brief',
  markscheme: 'Marking Scheme', readinglist: 'Reading List', attendance: 'Attendance Sheet',
  exampaper: 'Exam Paper', quiz: 'Quiz with Answers', reportcards: 'Report Cards', autotimetable: 'Timetable from a list', infographic: 'Infographic',
  epigraph: 'Epigraph', poem: 'Poem', chaptoc: 'Chapter Contents', endnotes: 'Notes (Endnotes)',
  floorplan: 'Floor Plan', titleblock: 'Title Block', scalebar: 'Scale & North', rooms: 'Room Schedule', revisions: 'Revisions',
  ...FIELD_NAMES,
  ...FANCY_NAMES,
}

// ------------------------------------------------------------------ data

export interface LetterheadData { org: string; tagline: string; address: string; contact: string; style: 'bar' | 'centered' | 'side'; color: string }
export interface SignatureData { rows: string[][]; date: boolean; color: string }                    // [name, role]
// gap: the space between fields, mm (1.4 when absent); a row's fourth cell
// adds space after that field, mm.
export interface FormFieldsData { title: string; rows: string[][]; color: string; gap?: number }       // [label, type, options, space after]
export interface AgendaData { title: string; info: string; rows: string[][]; color: string }          // [time, item, lead]
export interface ActionsData { title: string; rows: string[][]; color: string }                       // [action, owner, due, status]
export interface CertificateData { title: string; presented: string; name: string; reason: string; date: string; signer: string; color: string }
export interface StampData { text: string; sub: string; angle: number; color: string }
// [day, event]; an event may start with its time ("09:30 Seminar",
// "14:00-15:30 Lab"). view: a month (the default), the week holding `day`,
// or the single `day` hour by hour.
export interface CalendarData {
  year: number; month: number; monday: boolean; rows: string[][]; color: string
  view?: 'month' | 'week' | 'day'; day?: number
}
export interface FinTableData { title: string; currency: string; years: string; brackets: boolean; rows: string[][]; color: string } // [type, label, v1, v2]
export interface InvoiceData { from: string; to: string; number: string; date: string; due: string; currency: string; vat: number; notes: string; rows: string[][]; color: string } // [desc, qty, price]
export interface BudgetData { title: string; currency: string; rows: string[][]; color: string }      // [category, budget, actual]
export interface LoanData { principal: number; rate: number; years: number; per: 'monthly' | 'quarterly' | 'yearly'; currency: string; color: string }
export interface KpiData { rows: string[][]; color: string }                                          // [label, value, change]
export interface WaterfallData { currency: string; start: string; end: string; rows: string[][]; color: string } // [label, value]
export interface FloorPlanData { rooms: string[][]; openings: string[][]; dims: boolean; areas: boolean; color: string } // [name, x, y, w, d] · [type, x, y, length, h|v]
export interface TitleBlockData { firm: string; project: string; client: string; title: string; number: string; scale: string; date: string; drawn: string; checked: string; revision: string; color: string }
export interface ScaleBarData { scale: string; length: number; north: boolean; angle: number; color: string }
export interface QuoteData { kind: 'Quote' | 'Estimate'; from: string; to: string; number: string; date: string; valid: string; currency: string; vat: number; notes: string; accept: boolean; rows: string[][]; color: string } // [desc, qty, price]
export interface ExpensesData { name: string; period: string; currency: string; rows: string[][]; color: string }                // [date, item, category, amount]
export interface TimesheetData { name: string; period: string; rate: string; currency: string; rows: string[][]; color: string }  // [date, task, hours]
export interface OrgChartData { rows: string[][]; color: string }                                       // [name, role, reports to]
export interface SwotData { titles: string[]; items: string[]; color: string }                         // four quadrants: title, one item a line
export interface CompareData { title: string; options: string; rows: string[][]; color: string }       // options: column names; [feature, value per option]
export interface LabelsData { sheet: string; addresses: string; fill: boolean; outline: boolean; color: string } // addresses: a blank line between two
export interface EnvelopeData { size: string; from: string; to: string; color: string }
export interface MemoData { kind: 'Memo' | 'Fax'; to: string; from: string; cc: string; date: string; subject: string; pages: string; urgent: boolean; color: string }
export interface PurchaseData { number: string; supplier: string; deliver: string; date: string; needed: string; currency: string; vat: number; notes: string; rows: string[][]; color: string } // [code, desc, qty, price]
export interface PriceListData { title: string; currency: string; note: string; rows: string[][]; color: string } // [category or code, item, description, price]; a row with only its first cell is a category
export interface TicketsData { style: 'event' | 'raffle'; event: string; when: string; where: string; price: string; first: number; count: number; color: string }
export interface RotaData { title: string; days: string; rows: string[][]; key: string; color: string } // [person, shift per day...]
// todo: the priorities' text; hours: [hour, note] for the schedule; notes: notes and gratitude.
export interface DayJournalData { date: string; start: number; end: number; priorities: number; habits: string; color: string; todo?: string[]; hours?: string[][]; notes?: string; done?: number[]; habitsDone?: string[] }
export interface WeekJournalData { week: string; goals: number; habits: string; color: string; ticks?: string[] } // ticks: 'goal:i' and 'day:habit' ticked
export interface LessonPlanData { title: string; info: string; objectives: string; rows: string[][]; color: string; met?: number[] } // met: the objectives ticked // [time, activity, resources]
// An exam paper: its cover, then the questions [question, marks, model answer];
// answerKey: an ANSWER KEY page after the paper.
export interface ExamPaperData { school: string; subject: string; paper: string; time: string; instructions: string; lines: number; answerKey: boolean; rows: string[][]; color: string }
// A quiz: [type, question, options or pairs (|), correct answer]; teacher: the answers marked.
export interface QuizData { title: string; teacher: boolean; rows: string[][]; color: string }
// Report cards: [student (empty: the one above), subject, result, comment]; perPage: each card on its own page.
export interface ReportCardsData { school: string; term: string; perPage: boolean; signatures: string; rows: string[][]; color: string }
// A timetable worked out from its sessions: [module/class, teacher, room, sessions a week, periods each].
export interface AutoTimetableData { title: string; days: string; periods: number; times: string; rows: string[][]; color: string }
// Infographic tiles: [fontawesome5 icon, value, caption].
export interface InfographicData { title: string; cols: number; rows: string[][]; color: string }
export interface WorksheetData { title: string; lines: number; rows: string[][]; color: string } // [question, marks]
// scores: the level chosen for each criterion (0 = the first, best); student: whose work.
export interface RubricData { title: string; levels: string; rows: string[][]; color: string; student?: string; scores?: (number | null)[] } // [criterion, level 1..4]
export interface GradeBookData { title: string; tasks: string; outOf: string; rows: string[][]; color: string } // [student, marks...]
export interface SeatingData { title: string; cols: number; rowsN: number; names: string; color: string }
export interface ClassTimetableData { title: string; days: string; rows: string[][]; color: string } // [period/time, a lesson a day]
export interface ReportCommentsData { title: string; rows: string[][]; color: string } // [student, grade, comment]
export interface ModuleOutlineData { title: string; info: string; rows: string[][]; color: string; gantt?: boolean } // [week, topic, reading, task]
export interface AssessBriefData { title: string; module: string; weight: string; deadline: string; length: string; submit: string; outcomes: string; task: string; color: string }
export interface MarkSchemeData { title: string; rows: string[][]; color: string } // [criterion, what earns the marks, marks]
export interface ReadingListData { title: string; rows: string[][]; color: string } // [level, author, title, year]
export interface AttendanceData { title: string; sessions: string; rows: string[][]; color: string } // [student]
// logo: a picture's path (or URL); qr: a vCard QR code on each card.
export interface CardsData { style: 'card' | 'badge'; org: string; address: string; fill: boolean; outline: boolean; rows: string[][]; color: string; logo?: string; qr?: boolean } // [name, role, phone, email]
export interface MailMergeData { fields: string; rows: string[][]; newpage: boolean; color: string } // fields: names, separated by commas
export interface ContactLineData { phone: string; email: string; web: string; address: string; linkedin: string; align: 'center' | 'left' | 'right'; color: string }
export interface EpigraphData { quote: string; source: string; color: string }
// A CV's section (curve's rubric): a heading and its entries, each [when,
// what (in bold), details].
export interface CvSectionData { title: string; rows: string[][] }
export interface PoemData { title: string; text: string; color: string }        // text: a line each, a blank line between stanzas
export interface ChapTocData { title: string; color: string }
export interface EndnotesData { color: string }
export interface RoomsData { rows: string[][]; color: string }                                         // [room, width, depth, floor, notes]
export interface RevisionsData { rows: string[][]; color: string }                                     // [rev, date, description, by]

export interface OfficeData extends FieldData, FancyData {
  letterhead: LetterheadData; signature: SignatureData; formfields: FormFieldsData; agenda: AgendaData; actions: ActionsData
  certificate: CertificateData; stamp: StampData; calendar: CalendarData; contactline: ContactLineData
  fintable: FinTableData; invoice: InvoiceData; budget: BudgetData; loan: LoanData; kpi: KpiData; waterfall: WaterfallData
  quote: QuoteData; expenses: ExpensesData; timesheet: TimesheetData
  orgchart: OrgChartData; swot: SwotData; compare: CompareData
  labels: LabelsData; envelope: EnvelopeData; cards: CardsData; mailmerge: MailMergeData; memo: MemoData
  purchase: PurchaseData; pricelist: PriceListData; tickets: TicketsData; rota: RotaData; dayjournal: DayJournalData; weekjournal: WeekJournalData
  lessonplan: LessonPlanData; worksheet: WorksheetData; rubric: RubricData; gradebook: GradeBookData; seating: SeatingData; classtimetable: ClassTimetableData
  reportcomments: ReportCommentsData; moduleoutline: ModuleOutlineData; assessbrief: AssessBriefData; markscheme: MarkSchemeData; readinglist: ReadingListData; attendance: AttendanceData
  exampaper: ExamPaperData; quiz: QuizData; reportcards: ReportCardsData; autotimetable: AutoTimetableData; infographic: InfographicData
  epigraph: EpigraphData; poem: PoemData; chaptoc: ChapTocData; endnotes: EndnotesData
  cvsection: CvSectionData
  floorplan: FloorPlanData; titleblock: TitleBlockData; scalebar: ScaleBarData; rooms: RoomsData; revisions: RevisionsData
}

export const OFFICE_DEFAULTS: OfficeData = {
  ...FIELD_DEFAULTS,
  ...FANCY_DEFAULTS,
  letterhead: { org: 'Northbridge Consulting Ltd', tagline: 'Engineering · Surveys · Advice', address: '12 Harbour Street, Bristol BS1 4QA',
    contact: '0117 496 0123 · hello@northbridge.example · northbridge.example', style: 'bar', color: '1F6FB5' },
  signature: { rows: [['Jane Smith', 'Managing Director'], ['Omar Haddad', 'Finance Director']], date: true, color: '333333' },
  formfields: { title: 'Registration form', color: '1F6FB5', rows: [
    ['Full name', 'Text', ''], ['Email', 'Text', ''], ['Department', 'Choice', 'Finance, Operations, Sales, Research'],
    ['Attending the dinner', 'Checkbox', ''], ['Comments', 'Multi-line', '']] },
  agenda: { title: 'Board meeting', info: 'Thursday 4 December 2026 · 10:00 · Room 2.14', color: '1F6FB5', rows: [
    ['10:00', 'Welcome and apologies', 'Chair'], ['10:05', 'Minutes of the last meeting', 'Secretary'],
    ['10:15', 'Quarterly accounts', 'Finance Director'], ['10:45', 'New office lease', 'Operations'], ['11:15', 'Any other business', 'All']] },
  actions: { title: 'Action items', color: '1F6FB5', rows: [
    ['Circulate the revised budget', 'Omar', '8 Dec', 'Done'], ['Get three quotes for the lease', 'Priya', '15 Dec', 'In progress'],
    ['Book the auditors', 'Jane', '9 Jan', 'Open']] },
  certificate: { title: 'Certificate of Achievement', presented: 'This certificate is presented to', name: 'Alex Morgan',
    reason: 'for completing the Advanced Health and Safety course with distinction', date: '24 November 2026', signer: 'Jane Smith, Director', color: '1F6FB5' },
  stamp: { text: 'APPROVED', sub: '24 Nov 2026', angle: -12, color: 'C62828' },
  calendar: { year: 2026, month: 12, monday: true, color: '1F6FB5', rows: [['4', 'Board meeting'], ['15', 'Lease quotes'], ['24', 'Office closes']] },
  fintable: { title: 'Statement of profit or loss', currency: '£', years: '2026, 2025', brackets: true, color: '1F6FB5', rows: [
    ['Heading', 'Revenue', '', ''], ['Line', 'Sales', '482000', '431500'], ['Line', 'Other income', '12400', '9800'], ['Subtotal', 'Total revenue', '', ''],
    ['Heading', 'Expenses', '', ''], ['Line', 'Cost of sales', '-211000', '-198300'], ['Line', 'Staff costs', '-148500', '-139200'],
    ['Line', 'Rent and rates', '-36000', '-36000'], ['Line', 'Depreciation', '-14200', '-12900'], ['Subtotal', 'Total expenses', '', ''],
    ['Total', 'Profit before tax', '', '']] },
  invoice: { from: 'Northbridge Consulting Ltd\n12 Harbour Street\nBristol BS1 4QA', to: 'Harbourside Developments\n3 Quay Road\nBristol BS1 5TT',
    number: 'INV-2026-0142', date: '24 Nov 2026', due: '24 Dec 2026', currency: '£', vat: 20, color: '1F6FB5',
    notes: 'Payment by bank transfer within 30 days. Thank you for your business.', rows: [
      ['Site survey (days)', '3', '650'], ['Structural report', '1', '1800'], ['Travel', '1', '120']] },
  budget: { title: 'Department budget, Q3', currency: '£', color: '1F6FB5', rows: [
    ['Salaries', '120000', '118400'], ['Equipment', '15000', '19250'], ['Travel', '8000', '5100'], ['Training', '6000', '6600'], ['Software', '9000', '8700']] },
  loan: { principal: 250000, rate: 4.5, years: 10, per: 'monthly', currency: '£', color: '1F6FB5' },
  kpi: { color: '1F6FB5', rows: [['Revenue', '£494k', '+11.4%'], ['Gross margin', '57.3%', '+1.8 pts'], ['Customers', '1,284', '+6.2%'], ['Churn', '3.1%', '-0.4 pts']] },
  waterfall: { currency: '£k', start: 'Opening cash: 120', end: 'Closing cash', color: '1F6FB5', rows: [
    ['Sales receipts', '310'], ['Supplier payments', '-165'], ['Salaries', '-118'], ['Loan', '40'], ['Tax', '-22']] },
  memo: { kind: 'Memo', to: 'All site staff', from: 'Jane Smith, Operations Manager', cc: 'Health and Safety Committee', date: '4 December 2026',
    subject: 'Fire drill on Thursday', pages: '1', urgent: false, color: '1F6FB5' },
  purchase: { number: 'PO-2026-118', supplier: 'Northgate Office Supplies Ltd\n12 Mill Lane\nLeeds LS1 4AB', deliver: 'Northbridge Consulting Ltd\n12 Harbour Street\nBristol BS1 4QA',
    date: '4 Dec 2026', needed: '11 Dec 2026', currency: '£', vat: 20, color: '1F6FB5', notes: 'Please quote this order number on your invoice.', rows: [
      ['CH-40', 'Office chair, mesh back', '6', '129'], ['DK-16', 'Desk, height-adjustable', '2', '349'], ['PP-A4', 'Copier paper, A4 (box of 5 reams)', '10', '21.50']] },
  pricelist: { title: 'Price list 2027', currency: '£', color: '1F6FB5', note: 'Prices include VAT. Free delivery on orders over £50.', rows: [
    ['Coffee'], ['C-01', 'Espresso', 'Single shot, Brazilian blend', '2.20'], ['C-02', 'Flat white', 'Double shot with steamed milk', '3.10'],
    ['Cakes'], ['K-01', 'Carrot cake', 'With cream-cheese icing', '3.50'], ['K-02', 'Lemon drizzle', 'A slice', '2.90']] },
  tickets: { style: 'event', event: 'Winter Concert', when: 'Saturday 12 December 2026, 7.30 pm', where: 'St Mary\'s Hall, Riverside', price: '£8',
    first: 1, count: 10, color: '1F6FB5' },
  rota: { title: 'Rota - week of 7 December 2026', days: 'Mon, Tue, Wed, Thu, Fri, Sat, Sun', key: 'E early 7-15, L late 14-22, N night 22-7, - off', color: '1F6FB5', rows: [
    ['Amira', 'E', 'E', 'L', 'L', '-', '-', 'N'], ['Ben', 'L', 'L', '-', 'E', 'E', 'N', '-'], ['Chloe', '-', 'N', 'N', '-', 'L', 'E', 'E'], ['Dev', 'N', '-', 'E', 'E', 'N', 'L', 'L']] },
  dayjournal: { date: 'Friday 4 December 2026', start: 7, end: 20, priorities: 3, habits: 'Water, Exercise, Read, Sleep 8 h', color: '1F6FB5' },
  weekjournal: { week: 'Week of 7 December 2026', goals: 3, habits: 'Exercise, Read, No phone after 10', color: '1F6FB5' },
  lessonplan: { title: 'Lesson plan: Photosynthesis', info: 'Year 8 Science · 60 minutes · Room S2 · Mrs Patel', color: '2E7D32',
    objectives: 'Name what a plant needs for photosynthesis\nWrite the word equation\nExplain why leaves are green', rows: [
      ['0-10', 'Starter: what do plants eat? Think, pair, share', 'Slide 1'], ['10-25', 'Demonstration: pondweed in light and in the dark', 'Lamp, pondweed, test tubes'],
      ['25-45', 'Pairs: label the leaf diagram and write the equation', 'Worksheet 3'], ['45-55', 'Quiz: five questions on mini whiteboards', 'Whiteboards'], ['55-60', 'Plenary: exit ticket', 'Sticky notes']] },
  worksheet: { title: 'Fractions - practice', lines: 2, color: '1F6FB5', rows: [['Write three fifths as a decimal.', '1'], ['Simplify 12/18.', '1'],
    ['Which is larger, 3/4 or 5/8? Explain how you know.', '2'], ['A cake is cut into 8 slices. Sam eats 3. What fraction is left?', '2']] },
  rubric: { title: 'Marking rubric: persuasive essay', levels: 'Excellent (4), Good (3), Developing (2), Beginning (1)', color: '6A1B9A', rows: [
    ['Argument', 'Clear, convincing position all through', 'Clear position, mostly supported', 'Position stated but weakly supported', 'No clear position'],
    ['Evidence', 'Strong, varied and well explained', 'Relevant, some explanation', 'Little or loosely related', 'None'],
    ['Organisation', 'Logical, with smooth links', 'Mostly logical', 'Hard to follow in places', 'No clear order'],
    ['Language', 'Precise and persuasive; no errors', 'Clear; few errors', 'Plain; several errors', 'Errors get in the way']] },
  gradebook: { title: 'Grade book - 9B Mathematics', tasks: 'Test 1, Homework, Project, Test 2', outOf: '40, 20, 50, 40', color: '1F6FB5', rows: [
    ['Ali Khan', '34', '18', '42', '36'], ['Bea Jones', '28', '15', '38', '31'], ['Chen Wei', '39', '20', '47', '38'], ['Dara O\'Neill', '22', '12', '35', '27']] },
  seating: { title: 'Seating plan - 9B, Room 12', cols: 3, rowsN: 3, color: '1F6FB5', names: 'Ali, Bea, Chen, Dara, Eve, Finn, Gita, Hugo, Isla, Jay, Kemi, Leo, Mia, Noor, Oscar, Pia, Raj, Sara' },
  classtimetable: { title: 'Timetable - 9B', days: 'Monday, Tuesday, Wednesday, Thursday, Friday', color: '00838F', rows: [
    ['1  8:50', 'Maths', 'English', 'Science', 'Maths', 'History'], ['2  9:50', 'English', 'French', 'Maths', 'Science', 'English'],
    ['Break', '', '', '', '', ''], ['3  11:10', 'Science', 'PE', 'Geography', 'English', 'Art'], ['4  12:10', 'History', 'Maths', 'Music', 'Computing', 'PE']] },
  reportcomments: { title: 'End-of-term reports - 9B Science', color: '1F6FB5', rows: [
    ['Ali Khan', 'A', 'Ali works with care and asks thoughtful questions. Next step: show every step of his working.'],
    ['Bea Jones', 'B', 'Bea has grown in confidence in practicals. Next step: revise the key terms each week.']] },
  moduleoutline: { title: 'Module outline: CHEM2041 Surface Science', info: 'Semester 1 · 20 credits · Dr G. Kerherve · Lectures Mon 10:00, Lab Thu 14:00', color: '1F6FB5', rows: [
    ['1', 'Introduction: why surfaces matter', 'Attard & Barnes, ch. 1', ''], ['2', 'Ultra-high vacuum and clean surfaces', 'ch. 2', 'Problem sheet 1'],
    ['3', 'Surface structure and LEED', 'ch. 3', ''], ['4', 'Photoelectron spectroscopy (XPS)', 'ch. 4; Watts & Wolstenholme', 'Lab report 1 due'],
    ['5', 'Adsorption and catalysis', 'ch. 5', 'Problem sheet 2'], ['6', 'Reading week', '', '']] },
  assessbrief: { title: 'Assessment brief: Lab report 1', module: 'CHEM2041 Surface Science', weight: '30 %', deadline: 'Friday 30 October 2026, 16:00', length: '2,000 words',
    submit: 'Online, as a PDF', color: '1F6FB5',
    outcomes: 'Interpret XPS spectra of oxidised metal surfaces\nRelate binding energy shifts to chemical state\nReport results clearly with figures and references',
    task: 'Analyse the Ti 2p and O 1s spectra you recorded. Fit each spectrum, identify the oxidation states present, and discuss how the surface changed with annealing.' },
  markscheme: { title: 'Marking scheme: Lab report 1', color: '1F6FB5', rows: [
    ['Introduction', 'Aim stated; context and theory with references', '10'], ['Method', 'Enough detail to repeat the experiment', '10'],
    ['Results', 'Spectra fitted and shown clearly, with uncertainties', '30'], ['Discussion', 'Chemical states identified and justified', '35'],
    ['Presentation', 'Clear figures, units, references', '15']] },
  readinglist: { title: 'Reading list: Surface Science', color: '1F6FB5', rows: [
    ['Essential', 'Attard, G. and Barnes, C.', 'Surfaces (Oxford Chemistry Primers)', '1998'],
    ['Essential', 'Watts, J. F. and Wolstenholme, J.', 'An Introduction to Surface Analysis by XPS and AES', '2019'],
    ['Recommended', 'Kolasinski, K. W.', 'Surface Science: Foundations of Catalysis and Nanoscience', '2020'],
    ['Further', 'Hüfner, S.', 'Photoelectron Spectroscopy', '2003']] },
  exampaper: { school: 'Riverside Academy', subject: 'GCSE Chemistry', paper: 'Paper 1: Atomic structure and bonding (Higher tier)', time: '1 hour', lines: 2, answerKey: false, color: '1F6FB5',
    instructions: 'Use black ink or black ball-point pen.\nAnswer all questions in the spaces provided.\nYou may use a calculator.\nThe marks for each question are shown in brackets.', rows: [
      ['Give the relative charge and relative mass of a proton.', '2', 'Charge +1; mass 1'],
      ['An atom of sodium has 11 protons and a mass number of 23. How many neutrons does it have?', '1', '12'],
      ['Explain why sodium chloride has a high melting point.', '3', 'Giant ionic lattice; strong electrostatic forces between oppositely charged ions; much energy needed to overcome them'],
      ['Draw a dot-and-cross diagram for a molecule of water and name the type of bond.', '3', 'Two shared pairs between O and each H, two lone pairs on O; covalent bonds']] },
  quiz: { title: 'Quiz: the water cycle', teacher: false, color: '00838F', rows: [
    ['Multiple choice', 'What is the change from water vapour to liquid water called?', 'Evaporation | Condensation | Precipitation | Transpiration', 'B'],
    ['True-false', 'Most of the water on Earth is fresh water.', '', 'False'],
    ['Multiple choice', 'Which process releases water vapour from the leaves of plants?', 'Infiltration | Run-off | Transpiration | Melting', 'C'],
    ['Matching', 'Match each word to its meaning.', 'Evaporation = liquid to gas | Condensation = gas to liquid | Precipitation = rain, snow or hail | Collection = water gathering in oceans and lakes', ''],
    ['True-false', 'The Sun\'s energy drives the water cycle.', '', 'True']] },
  reportcards: { school: 'Riverside Academy', term: 'Autumn term 2026 · Year 9', perPage: true, signatures: 'Form tutor, Head of Year, Parent or carer', color: '1F6FB5', rows: [
    ['Ali Khan', 'English', 'B', 'Thoughtful reader; writes with growing confidence.'], ['', 'Mathematics', '72 %', 'Accurate and quick; show every step of the working.'],
    ['', 'Science', 'A', 'Careful in practicals and asks good questions.'], ['', 'History', 'B', 'Uses evidence well in extended answers.'],
    ['Bea Jones', 'English', 'A', 'An excellent, imaginative writer.'], ['', 'Mathematics', '58 %', 'Revise fractions and percentages each week.'],
    ['', 'Science', 'B', 'Has grown in confidence in practical work.'], ['', 'History', 'A', 'Clear, well-argued essays.']] },
  autotimetable: { title: 'Timetable - Physics, Year 2, Semester 1', days: 'Monday, Tuesday, Wednesday, Thursday, Friday', periods: 6,
    times: '9:00, 10:00, 11:00, 12:00, 14:00, 15:00', color: '00838F', rows: [
      ['PHYS2010 Quantum Mechanics', 'Dr Evans', 'LT1', '3', '1'], ['PHYS2020 Electromagnetism', 'Prof. Ahmed', 'LT1', '2', '1'],
      ['PHYS2030 Thermal Physics', 'Dr Evans', 'LT2', '2', '1'], ['PHYS2040 Lab', 'Dr Kerherve', 'Lab B', '2', '3'],
      ['PHYS2050 Maths Methods', 'Dr Li', 'LT2', '2', '1'], ['PHYS2060 Computing', 'Dr Li', 'PC Lab', '1', '2'], ['Tutorials', 'Prof. Ahmed', 'Room 214', '1', '1']] },
  infographic: { title: 'Riverside Academy in numbers', cols: 3, color: '1F6FB5', rows: [
    ['users', '1,240', 'students'], ['graduation-cap', '94 %', 'pass rate at GCSE'], ['book', '18,000', 'books in the library'],
    ['star', 'Good', 'Ofsted rating'], ['globe', '32', 'languages spoken'], ['flask', '6', 'science labs']] },
  attendance: { title: 'Attendance - CHEM2041 labs', sessions: 'Wk 1, Wk 2, Wk 3, Wk 4, Wk 5, Wk 6, Wk 7, Wk 8', color: '1F6FB5', rows: [['Ali Khan'], ['Bea Jones'], ['Chen Wei'], ['Dara O\'Neill'], ['Eve Smith']] },
  quote: { kind: 'Quote', from: 'Northbridge Consulting Ltd\n12 Harbour Street\nBristol BS1 4QA', to: 'Harbourside Developments\n3 Quay Road\nBristol BS1 5TT',
    number: 'Q-2026-031', date: '24 Nov 2026', valid: '24 Dec 2026', currency: '£', vat: 20, accept: true, color: '1F6FB5',
    notes: 'Prices are fixed until the date above. Work starts within two weeks of acceptance.', rows: [
      ['Site survey (days)', '3', '650'], ['Structural report', '1', '1800'], ['Planning drawings', '1', '950']] },
  expenses: { name: 'Priya Shah', period: 'November 2026', currency: '£', color: '1F6FB5', rows: [
    ['03 Nov', 'Train to Leeds, return', 'Travel', '86.40'], ['03 Nov', 'Hotel, one night', 'Accommodation', '112.00'],
    ['04 Nov', 'Lunch with client', 'Meals', '38.50'], ['12 Nov', 'Conference fee', 'Training', '195.00']] },
  timesheet: { name: 'Alex Morgan', period: 'Week of 23 Nov 2026', rate: '45', currency: '£', color: '1F6FB5', rows: [
    ['Mon 23', 'Harbourside: site survey', '7.5'], ['Tue 24', 'Harbourside: report', '6'], ['Tue 24', 'Internal: training', '1.5'],
    ['Wed 25', 'Quay Road: drawings', '8'], ['Thu 26', 'Quay Road: drawings', '7'], ['Fri 27', 'Admin and planning', '4']] },
  orgchart: { color: '1F6FB5', rows: [
    ['Jane Smith', 'Managing Director', ''], ['Omar Haddad', 'Finance Director', 'Jane Smith'], ['Priya Shah', 'Head of Engineering', 'Jane Smith'],
    ['Leo Brandt', 'Head of Sales', 'Jane Smith'], ['Ana Costa', 'Accountant', 'Omar Haddad'], ['Alex Morgan', 'Senior Engineer', 'Priya Shah'],
    ['Sam Okafor', 'Engineer', 'Priya Shah'], ['Mia Russo', 'Account Manager', 'Leo Brandt']] },
  swot: { color: '1F6FB5', titles: ['Strengths', 'Weaknesses', 'Opportunities', 'Threats'], items: [
    'Experienced survey team\nStrong local reputation\nOwn drone equipment', 'Small sales team\nFew repeat contracts',
    'New harbour redevelopment\nGreen-building grants\nDigital twin services', 'Larger national firms\nRising insurance costs'] },
  compare: { title: 'Plans compared', options: 'Basic, Standard, Premium', color: '1F6FB5', rows: [
    ['Price per month', '£9', '£19', '£39'], ['Users', '1', '5', 'Unlimited'], ['Cloud storage', '10 GB', '100 GB', '1 TB'],
    ['Email support', 'yes', 'yes', 'yes'], ['Phone support', 'no', 'yes', 'yes'], ['Custom domain', 'no', 'no', 'yes']] },
  labels: { sheet: 'L7160', fill: false, outline: true, color: '333333', addresses:
    'Harbourside Developments\n3 Quay Road\nBristol BS1 5TT\n\nDr Ana Costa\n14 Elm Grove\nBath BA1 2PQ\n\nMr Leo Brandt\nFlat 2, 9 Park Row\nLeeds LS1 5HD' },
  envelope: { size: 'DL', color: '333333', from: 'Northbridge Consulting Ltd\n12 Harbour Street\nBristol BS1 4QA', to: 'Harbourside Developments\n3 Quay Road\nBristol BS1 5TT' },
  cards: { style: 'card', org: 'Northbridge Consulting Ltd', address: '12 Harbour Street, Bristol BS1 4QA · northbridge.example', fill: true, outline: true, color: '1F6FB5', rows: [
    ['Jane Smith', 'Managing Director', '0117 496 0123', 'jane@northbridge.example'], ['Omar Haddad', 'Finance Director', '0117 496 0124', 'omar@northbridge.example']] },
  mailmerge: { fields: 'Name, Address, Amount', newpage: true, color: '1F6FB5', rows: [
    ['Dr Ana Costa', '14 Elm Grove | Bath BA1 2PQ', '£120'], ['Mr Leo Brandt', 'Flat 2, 9 Park Row | Leeds LS1 5HD', '£85'],
    ['Ms Priya Shah', '7 Mill Lane | York YO1 7HU', '£240']] },
  contactline: { phone: '0117 496 0123', email: 'hello@northbridge.example', web: 'northbridge.example', address: '12 Harbour Street, Bristol BS1 4QA',
    linkedin: '', align: 'center', color: '1F6FB5' },
  cvsection: { title: 'Experience', rows: [
    ['2021–', 'Project Manager', 'Northbridge Consulting, Bristol. Surveys and planning applications for clients across the South West.'],
    ['2017–2021', 'Assistant Surveyor', 'Harbour & Co., Plymouth.']] },
  epigraph: { quote: 'The good thing about science is that it is true whether or not you believe in it.', source: 'Neil deGrasse Tyson', color: '333333' },
  poem: { title: 'The Tide', color: '333333', text: 'The tide comes in along the sand,\nand slowly smooths what we had planned;\n\nit leaves a shell, it takes a stone,\nand leaves the shore once more alone.' },
  chaptoc: { title: 'In this chapter', color: '333333' },
  endnotes: { color: '333333' },
  floorplan: { dims: true, areas: true, color: '333333',
    rooms: [['Living room', '0', '0', '5', '4'], ['Kitchen', '5', '0', '3.5', '4'], ['Bedroom', '0', '4', '4', '3.2'], ['Bathroom', '4', '4', '2', '3.2'], ['Hall', '6', '4', '2.5', '3.2']],
    openings: [['Door', '6.5', '0', '0.9', 'h'], ['Window', '1.5', '0', '1.8', 'h'], ['Window', '8.5', '1', '1.4', 'v'], ['Door', '6', '4.8', '0.8', 'v'], ['Door', '4.5', '4', '0.8', 'h'], ['Window', '1', '7.2', '1.6', 'h']] },
  titleblock: { firm: 'Morgan & Reid Architects', project: 'Harbourside House', client: 'Harbourside Developments', title: 'Ground floor plan',
    number: 'HH-A-101', scale: '1:100 @ A3', date: 'Nov 2026', drawn: 'AM', checked: 'JR', revision: 'B', color: '333333' },
  scalebar: { scale: '1:100', length: 5, north: true, angle: 0, color: '333333' },
  rooms: { color: '1F6FB5', rows: [['Living room', '5', '4', 'Oak boards', ''], ['Kitchen', '3.5', '4', 'Porcelain tiles', 'Underfloor heating'],
    ['Bedroom', '4', '3.2', 'Carpet', ''], ['Bathroom', '2', '3.2', 'Porcelain tiles', 'Wet room'], ['Hall', '2.5', '3.2', 'Oak boards', '']] },
  revisions: { color: '1F6FB5', rows: [['A', '02 Oct 2026', 'First issue for planning', 'AM'], ['B', '24 Nov 2026', 'Kitchen window enlarged; hall door moved', 'AM']] },
}

// --------------------------------------------------------------- helpers

const hex = (c: string) => (/^#?[0-9a-fA-F]{6}$/.test(c) ? c.replace('#', '') : '1F6FB5').toUpperCase()
const INK = '333333', GREY = '888888', GOOD = '2E7D32', BAD = 'C62828'
export const num = (s: unknown): number => {
  const v = parseFloat(String(s ?? '').replace(/[£$€¥,\s]/g, '').replace(/^\((.*)\)$/, '-$1'))
  return Number.isFinite(v) ? v : NaN
}
const has = (s: unknown) => Number.isFinite(num(s))
const lines = (s: string) => s.split('\n').map(l => l.trim()).filter(Boolean)

// 1234567.5 -> "1,234,567.50"; negatives as (1,234) or -1,234.
export function money(n: number, cur = '', dp = 0, brackets = true): string {
  if (!Number.isFinite(n)) return ''
  const a = Math.abs(n).toFixed(dp).split('.')
  const s = a[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (a[1] ? '.' + a[1] : '')
  if (n < 0 && Math.abs(n) >= 0.5 * 10 ** -dp) return brackets ? `(${cur}${s})` : `-${cur}${s}`
  return cur + s
}

// LaTeX special characters in plain text.
export function tex(s: string): string {
  return String(s).replace(/[\\{}$&#^_%~]/g, c => c === '\\' ? '\\textbackslash{}' : c === '^' ? '\\^{}' : c === '~' ? '\\~{}' : '\\' + c)
}

const text = (x: number, y: number, s: string, o: Partial<Extract<Shape, { t: 'text' }>> = {}): Shape => ({ t: 'text', x, y, s, size: 9.5, color: INK, ...o })

// ---------------------------------------------------------------- tables

export type RowStyle = 'normal' | 'heading' | 'subtotal' | 'total' | 'muted'
// src / toggles: the cells a click on the page changes (an attendance mark),
// and the data row they belong to.
// tip: what a click on its cells does, shown on the page.
export interface TableRow { cells: string[]; style?: RowStyle; colors?: (string | undefined)[]; src?: number; toggles?: boolean[]; tip?: string }
export interface TableSpec {
  title?: string
  // Lines above the table: [left, right] blocks; the first line of each bold.
  info?: [string[], string[]]
  cols: { align: 'l' | 'r' | 'c'; width?: number }[]   // width in cm: a wrapping column
  header?: string[]
  rows: TableRow[]
  note?: string
  color: string
}

export function tableLatex(t: TableSpec): string {
  const C = hex(t.color)
  const n = t.cols.length
  // tabularx across the text width: the wrapping columns (or the first
  // left one) share what the others leave.
  const wide = t.cols.some(c => c.width) ? (c: TableSpec['cols'][number]) => !!c.width : (c: TableSpec['cols'][number]) => c === t.cols.find(x => x.align === 'l')
  const spec = t.cols.map(c => wide(c) ? '>{\\raggedright\\arraybackslash}X' : c.align).join('')
  // In a minipage: the title, the details and the table stay on one page.
  const out = [`\\begingroup\\definecolor{kO}{HTML}{${C}}\\par\\medskip\\noindent\\begin{minipage}{\\linewidth}`]
  if (t.title) out.push(`{\\Large\\bfseries\\color{kO}${tex(t.title)}}\\par\\bigskip\\noindent`)
  if (t.info) {
    const block = (ls: string[], align: string) => ls.length
      ? `\\begin{minipage}[t]{0.48\\linewidth}${align}${ls.map((l, i) => (i === 0 ? `\\textbf{${tex(l)}}` : tex(l))).join('\\\\')}\\end{minipage}` : `\\begin{minipage}[t]{0.48\\linewidth}\\mbox{}\\end{minipage}`
    // Details on one side only: across the whole width.
    if (!t.info[1].length) out.push(`{\\raggedright ${t.info[0].map((l, i) => (i === 0 ? `\\textbf{${tex(l)}}` : tex(l))).join('\\\\')}\\par}\\vspace{1.2cm}\\noindent`)
    else out.push(`${block(t.info[0], '\\raggedright ')}\\hfill${block(t.info[1], '\\raggedleft ')}\\par\\vspace{1.2cm}\\noindent`)
  }
  // Across the text width, the columns spread out, rows with room.
  out.push(`{\\setlength{\\tabcolsep}{6pt}\\renewcommand{\\arraystretch}{1.45}\\begin{tabularx}{\\linewidth}{${spec}}`, '\\toprule')
  if (t.header) out.push(`\\rowcolor{kO!12}${t.header.map(h => `\\textbf{${tex(h)}}`).join(' & ')} \\\\`, '\\midrule')
  for (const r of t.rows) {
    const cell = (s: string, i: number) => {
      // ✓ and ✗ (a comparison table): amssymb's tick and the maths cross
      // (pifont's need Zapf Dingbats, which the offline TeX set lacks).
      if (s === '✓') return `\\textcolor[HTML]{${GOOD}}{\\ensuremath{\\checkmark}}`
      if (s === '✗') return `\\textcolor[HTML]{${BAD}}{\\ensuremath{\\boldsymbol{\\times}}}`
      // ☐ (a journal's boxes to tick): amssymb's square, the text font has none.
      let v = (s === '✓' ? s : tex(s).replaceAll('✓', '\\ensuremath{\\checkmark}')).replaceAll('☐', '\\ensuremath{\\square}').replaceAll('○', '\\ensuremath{\\bigcirc}')
        // A line to write on (a run of _): a rule to the cell's end.
        .replace(/(?:\\_){8,}/g, '\\hrulefill')
      const col = r.colors?.[i]
      if (col) v = `\\textcolor[HTML]{${hex(col)}}{${v}}`
      if (r.style === 'subtotal' || r.style === 'total' || r.style === 'heading') v = `\\textbf{${v}}`
      if (r.style === 'muted') v = `\\textcolor{gray}{${v}}`
      return v
    }
    if (r.style === 'heading') {
      out.push(`\\multicolumn{${n}}{l}{\\textbf{\\color{kO}${tex(r.cells[0] ?? '')}}} \\\\`)
      continue
    }
    if (r.style === 'subtotal') out.push(`\\cmidrule(l){2-${n}}`)
    if (r.style === 'total') out.push('\\midrule')
    out.push(`${r.cells.map(cell).join(' & ')} \\\\`)
    if (r.style === 'total') out.push('\\midrule[0.8pt]')
  }
  out.push('\\bottomrule', '\\end{tabularx}}\\par')
  // The note under the table, and a signature line (\_\_\_) well below
  // it, with room to sign.
  if (t.note) {
    const ls = t.note.split('\n')
    const sig = ls.filter(l => /_{5,}/.test(l)), text = ls.filter(l => !/_{5,}/.test(l))
    if (text.length) out.push(`\\vspace{0.8cm}\\noindent{\\small\\raggedright\\color{gray}${text.map(tex).join('\\\\[4pt]\n')}\\par}`)
    if (sig.length) out.push(`\\vspace{1.6cm}\\noindent{\\small\\raggedright ${sig.map(tex).join('\\\\[1cm]\n')}\\par}`)
  }
  out.push('\\end{minipage}\\par\\medskip\\endgroup')
  return out.join('\n')
}

// -------------------------------------------------------- the elements

const STATUS_COLOR: Record<string, string> = { done: GOOD, 'in progress': 'E65100', open: BAD, late: BAD }

function finTable(d: FinTableData): TableSpec {
  const years = d.years.split(',').map(y => y.trim()).filter(Boolean).slice(0, 4)
  const nY = Math.max(1, years.length)
  const cur = d.currency
  const fmt = (v: number) => money(v, cur, 0, d.brackets)
  let section = Array(nY).fill(0), subs = Array(nY).fill(0), anySub = false, lineSum = Array(nY).fill(0)
  const rows: TableRow[] = []
  for (const r of d.rows) {
    const type = (r[0] || 'Line').toLowerCase()
    const vals = Array.from({ length: nY }, (_, i) => r[2 + i] ?? '')
    if (type === 'heading') { rows.push({ cells: [r[1] ?? ''], style: 'heading' }); section = Array(nY).fill(0); continue }
    if (type === 'subtotal') {
      const v = vals.map((s, i) => (has(s) ? num(s) : section[i]))
      v.forEach((x, i) => { subs[i] += x }); anySub = true
      rows.push({ cells: [r[1] ?? '', ...v.map(fmt)], style: 'subtotal' }); section = Array(nY).fill(0); continue
    }
    if (type === 'total') {
      const base = anySub ? subs : lineSum
      const v = vals.map((s, i) => (has(s) ? num(s) : base[i] + (anySub ? section[i] : 0)))
      rows.push({ cells: [r[1] ?? '', ...v.map(fmt)], style: 'total' })
      subs = Array(nY).fill(0); lineSum = Array(nY).fill(0); section = Array(nY).fill(0); anySub = false; continue
    }
    const v = vals.map(num)
    v.forEach((x, i) => { if (Number.isFinite(x)) { section[i] += x; lineSum[i] += x } })
    rows.push({ cells: [r[1] ?? '', ...v.map(x => (Number.isFinite(x) ? fmt(x) : ''))] })
  }
  return { title: d.title, cols: [{ align: 'l', width: 7 }, ...years.map(() => ({ align: 'r' as const }))], header: ['', ...years], rows, color: d.color,
    note: d.brackets ? 'Figures in brackets are negative.' : undefined }
}

export function invoiceTotals(d: InvoiceData) {
  const items = d.rows.map(r => ({ desc: r[0] ?? '', qty: num(r[1]), price: num(r[2]) }))
  const net = items.reduce((s, i) => s + (Number.isFinite(i.qty * i.price) ? i.qty * i.price : 0), 0)
  const vat = net * (Number(d.vat) || 0) / 100
  return { items, net, vat, total: net + vat }
}

function invoiceTable(d: InvoiceData): TableSpec {
  const { items, net, vat, total } = invoiceTotals(d)
  const m = (v: number) => money(v, d.currency, 2, false)
  const rows: TableRow[] = items.map(i => ({ cells: [i.desc, Number.isFinite(i.qty) ? String(i.qty) : '', m(i.price), m(i.qty * i.price)] }))
  rows.push({ cells: ['', '', 'Subtotal', m(net)], style: 'subtotal' })
  rows.push({ cells: ['', '', `VAT ${Number(d.vat) || 0}%`, m(vat)], style: 'muted' })
  rows.push({ cells: ['', '', 'Total due', m(total)], style: 'total' })
  return {
    title: `Invoice ${d.number}`,
    info: [lines(d.to).length ? ['Bill to', ...lines(d.to)] : [], [...lines(d.from), `Date: ${d.date}`, `Due: ${d.due}`]],
    cols: [{ align: 'l', width: 7.5 }, { align: 'r' }, { align: 'r' }, { align: 'r' }],
    header: ['Description', 'Qty', 'Unit price', 'Amount'], rows, note: d.notes || undefined, color: d.color,
  }
}

// A quote or estimate: the invoice's items and totals, valid until a date,
// with a line to accept it.
function quoteTable(d: QuoteData): TableSpec {
  const t = invoiceTable({ ...d, due: '', number: d.number } as InvoiceData)
  const word = d.kind === 'Estimate' ? 'Estimate' : 'Quote'
  const notes = [d.notes, d.accept ? 'Accepted by: ______________________   Date: ____________' : ''].filter(Boolean).join('\n')
  return {
    ...t, title: `${word} ${d.number}`,
    info: [lines(d.to).length ? ['Prepared for', ...lines(d.to)] : [], [...lines(d.from), `Date: ${d.date}`, `Valid until: ${d.valid}`]],
    rows: t.rows.map(r => (r.style === 'total' ? { ...r, cells: [...r.cells.slice(0, 2), 'Total', r.cells[3]] } : r)),
    note: notes || undefined,
  }
}

export function expensesTotal(d: ExpensesData): number {
  return d.rows.reduce((s, r) => s + (has(r[3]) ? num(r[3]) : 0), 0)
}

// An expense claim: each receipt, the total by category and in all.
function expensesTable(d: ExpensesData): TableSpec {
  const m = (v: number) => money(v, d.currency, 2, false)
  const rows: TableRow[] = d.rows.map(r => ({ cells: [r[0] ?? '', r[1] ?? '', r[2] ?? '', has(r[3]) ? m(num(r[3])) : ''] }))
  const cats = new Map<string, number>()
  for (const r of d.rows) if (has(r[3])) cats.set(r[2] || 'Other', (cats.get(r[2] || 'Other') ?? 0) + num(r[3]))
  // By category when some category holds more than one receipt.
  if (cats.size > 1 && cats.size < d.rows.length) for (const [c, v] of cats) rows.push({ cells: ['', '', c, m(v)], style: 'muted' })
  rows.push({ cells: ['', '', 'Total claimed', m(expensesTotal(d))], style: 'total' })
  return {
    title: 'Expense claim', info: [[d.name, d.period], []],
    cols: [{ align: 'l' }, { align: 'l', width: 6.5 }, { align: 'l' }, { align: 'r' }],
    header: ['Date', 'Item', 'Category', 'Amount'], rows, color: d.color,
    note: 'Receipts attached.\nClaimed by: ______________________   Approved by: ______________________',
  }
}

export function timesheetTotals(d: TimesheetData) {
  const hours = d.rows.reduce((s, r) => s + (has(r[2]) ? num(r[2]) : 0), 0)
  const rate = num(d.rate)
  return { hours, rate, amount: Number.isFinite(rate) ? hours * rate : NaN }
}

// A timesheet: the hours on each task, the total and, with a rate, what
// they come to.
function timesheetTable(d: TimesheetData): TableSpec {
  const { hours, rate, amount } = timesheetTotals(d)
  const h = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/0$/, ''))
  const rows: TableRow[] = d.rows.map(r => ({ cells: [r[0] ?? '', r[1] ?? '', has(r[2]) ? h(num(r[2])) : ''] }))
  rows.push({ cells: ['', 'Total hours', h(hours)], style: 'total' })
  if (Number.isFinite(rate)) rows.push({ cells: ['', `At ${money(rate, d.currency, 2, false)} an hour`, money(amount, d.currency, 2, false)], style: 'subtotal' })
  return {
    title: 'Timesheet', info: [[d.name, d.period], []],
    cols: [{ align: 'l' }, { align: 'l', width: 8.5 }, { align: 'r' }],
    header: ['Day', 'Task', 'Hours'], rows, color: d.color,
    note: 'Signed: ______________________   Approved: ______________________',
  }
}

function budgetTable(d: BudgetData): TableSpec {
  const m = (v: number) => money(v, d.currency, 0, true)
  let tb = 0, ta = 0
  const rows: TableRow[] = d.rows.map(r => {
    const b = num(r[1]), a = num(r[2]), v = b - a
    if (Number.isFinite(b)) tb += b
    if (Number.isFinite(a)) ta += a
    const pc = b ? `${((a / b) * 100).toFixed(0)}%` : ''
    return { cells: [r[0] ?? '', m(b), m(a), m(v), pc], colors: [undefined, undefined, undefined, v < 0 ? BAD : GOOD] }
  })
  rows.push({ cells: ['Total', m(tb), m(ta), m(tb - ta), tb ? `${((ta / tb) * 100).toFixed(0)}%` : ''], style: 'total', colors: [undefined, undefined, undefined, tb - ta < 0 ? BAD : GOOD] })
  return { title: d.title, cols: [{ align: 'l', width: 5 }, { align: 'r' }, { align: 'r' }, { align: 'r' }, { align: 'r' }],
    header: ['', 'Budget', 'Actual', 'Variance', 'Used'], rows, note: 'Variance = budget - actual: green under budget, red over.', color: d.color }
}

export function loanSchedule(d: LoanData) {
  const k = d.per === 'monthly' ? 12 : d.per === 'quarterly' ? 4 : 1
  const n = Math.max(1, Math.round((Number(d.years) || 1) * k)), r = (Number(d.rate) || 0) / 100 / k, P = Number(d.principal) || 0
  const pay = r ? (P * r) / (1 - (1 + r) ** -n) : P / n
  const years: { year: number; paid: number; interest: number; principal: number; balance: number }[] = []
  let bal = P
  for (let i = 1; i <= n; i++) {
    const int = bal * r, pr = pay - int
    bal = Math.max(0, bal - pr)
    const y = Math.ceil(i / k)
    if (!years[y - 1]) years[y - 1] = { year: y, paid: 0, interest: 0, principal: 0, balance: 0 }
    const Y = years[y - 1]
    Y.paid += pay; Y.interest += int; Y.principal += pr; Y.balance = bal
  }
  return { pay, n, years, totalInterest: pay * n - P }
}

function loanTable(d: LoanData): TableSpec {
  const s = loanSchedule(d)
  const m = (v: number) => money(v, d.currency, 2, false)
  const rows: TableRow[] = s.years.map(y => ({ cells: [String(y.year), m(y.paid), m(y.interest), m(y.principal), m(y.balance)] }))
  rows.push({ cells: ['Total', m(s.pay * s.n), m(s.totalInterest), m(d.principal), ''], style: 'total' })
  return {
    title: `Loan of ${money(d.principal, d.currency, 0)} at ${d.rate}% over ${d.years} years`,
    info: [[`${d.per[0].toUpperCase() + d.per.slice(1)} payment: ${m(s.pay)}`, `${s.n} payments`], ['Total interest', m(s.totalInterest)]],
    cols: [{ align: 'c' }, { align: 'r' }, { align: 'r' }, { align: 'r' }, { align: 'r' }],
    header: ['Year', 'Paid', 'Interest', 'Principal', 'Balance'], rows, color: d.color,
  }
}

function agendaTable(d: AgendaData): TableSpec {
  return { title: d.title, info: d.info.trim() ? [[d.info], []] : undefined, cols: [{ align: 'r' }, { align: 'l' }, { align: 'l', width: 7.5 }, { align: 'l' }],
    header: ['', 'Time', 'Item', 'Lead'], rows: d.rows.map((r, i) => ({ cells: [`${i + 1}.`, r[0] ?? '', r[1] ?? '', r[2] ?? ''] })), color: d.color }
}

function actionsTable(d: ActionsData): TableSpec {
  return { title: d.title, cols: [{ align: 'l', width: 7.5 }, { align: 'l' }, { align: 'l' }, { align: 'l' }], header: ['Action', 'Owner', 'Due', 'Status'],
    rows: d.rows.map(r => ({ cells: [r[0] ?? '', r[1] ?? '', r[2] ?? '', r[3] ?? ''], colors: [undefined, undefined, undefined, STATUS_COLOR[(r[3] ?? '').toLowerCase()]] })), color: d.color }
}

export const roomArea = (r: string[]) => { const a = num(r[1]) * num(r[2]); return Number.isFinite(a) ? a : 0 }

function roomsTable(d: RoomsData): TableSpec {
  const f = (v: number) => (Number.isFinite(v) ? v.toFixed(2) : '')
  const total = d.rows.reduce((s, r) => s + roomArea(r), 0)
  const rows: TableRow[] = d.rows.map(r => ({ cells: [r[0] ?? '', f(num(r[1])), f(num(r[2])), f(roomArea(r)), r[3] ?? '', r[4] ?? ''] }))
  rows.push({ cells: ['Total floor area', '', '', f(total), '', ''], style: 'total' })
  return { title: 'Room schedule', cols: [{ align: 'l' }, { align: 'r' }, { align: 'r' }, { align: 'r' }, { align: 'l' }, { align: 'l', width: 3.5 }],
    header: ['Room', 'Width (m)', 'Depth (m)', 'Area (m²)', 'Floor', 'Notes'], rows, color: d.color }
}

function revisionsTable(d: RevisionsData): TableSpec {
  return { title: 'Revisions', cols: [{ align: 'c' }, { align: 'l' }, { align: 'l', width: 8 }, { align: 'c' }], header: ['Rev', 'Date', 'Description', 'By'],
    rows: d.rows.map(r => ({ cells: [r[0] ?? '', r[1] ?? '', r[2] ?? '', r[3] ?? ''] })), color: d.color }
}

// -------------------------------------------------------------- drawings

function kpiDrawing(d: KpiData): Drawing {
  const C = hex(d.color), n = Math.max(1, Math.min(6, d.rows.length)), gap = 0.3, W = 16, w = (W - gap * (n - 1)) / n, h = 2.4
  const shapes: Shape[] = []
  d.rows.slice(0, n).forEach((r, i) => {
    const x = i * (w + gap)
    const ch = (r[2] ?? '').trim(), up = !ch.startsWith('-') && !ch.startsWith('−')
    // "Churn" falling is good: a leading ! in the label flips the colour.
    const flip = (r[0] ?? '').startsWith('!')
    const good = flip ? !up : up
    shapes.push({ t: 'rect', x, y: 0, w, h, fill: 'FFFFFF', stroke: 'D0D0D0', lw: 0.6, r: 0.15 },
      { t: 'rect', x, y: h - 0.12, w, h: 0.12, fill: C },
      text(x + 0.3, h - 0.5, (r[0] ?? '').replace(/^!/, ''), { anchor: 'west', size: 8.5, color: GREY }),
      text(x + 0.3, h - 1.25, r[1] ?? '', { anchor: 'west', size: 16, bold: true, color: INK }))
    if (ch) {
      const col = good ? GOOD : BAD, ax = x + 0.45, ay = 0.45
      shapes.push({ t: 'poly', pts: up ? [[ax - 0.15, ay - 0.1], [ax + 0.15, ay - 0.1], [ax, ay + 0.15]] : [[ax - 0.15, ay + 0.12], [ax + 0.15, ay + 0.12], [ax, ay - 0.13]], fill: col },
        text(ax + 0.3, ay, ch, { anchor: 'west', size: 8.5, color: col, bold: true }))
    }
  })
  return { w: W, h, shapes }
}

function waterfallDrawing(d: WaterfallData): Drawing {
  const C = hex(d.color)
  const sm = /^(.*?):\s*(-?[\d.,]+)\s*$/.exec(d.start)
  const startLabel = sm ? sm[1] : d.start, start = sm ? num(sm[2]) : 0
  const steps = d.rows.map(r => ({ label: r[0] ?? '', v: num(r[1]) })).filter(s => Number.isFinite(s.v))
  const bars: { label: string; a: number; b: number; kind: 'total' | 'up' | 'down' }[] = [{ label: startLabel, a: 0, b: start, kind: 'total' }]
  let run = start
  for (const s of steps) { bars.push({ label: s.label, a: run, b: run + s.v, kind: s.v >= 0 ? 'up' : 'down' }); run += s.v }
  bars.push({ label: d.end || 'End', a: 0, b: run, kind: 'total' })
  const lo = Math.min(0, ...bars.map(b => Math.min(b.a, b.b))), hi = Math.max(...bars.map(b => Math.max(b.a, b.b)), 1)
  const H = 6, W = 16, bw = W / bars.length, y = (v: number) => 1.2 + ((v - lo) / (hi - lo)) * (H - 1.8)
  const shapes: Shape[] = [{ t: 'line', pts: [[0, y(0)], [W, y(0)]], stroke: GREY, lw: 0.5 }]
  bars.forEach((b, i) => {
    const x = i * bw + bw * 0.15, w = bw * 0.7
    const fill = b.kind === 'total' ? C : b.kind === 'up' ? '43A047' : 'E53935'
    shapes.push({ t: 'rect', x, y: y(Math.min(b.a, b.b)), w, h: Math.max(0.02, Math.abs(y(b.b) - y(b.a))), fill })
    const v = b.kind === 'total' ? b.b : b.b - b.a
    shapes.push(text(x + w / 2, y(Math.max(b.a, b.b)) + 0.25, `${v > 0 && b.kind !== 'total' ? '+' : ''}${money(v, '', 0, false)}`, { size: 8, bold: true }))
    shapes.push(text(x + w / 2, 0.55, b.label, { size: 7.5, color: INK }))
    if (i < bars.length - 1) shapes.push({ t: 'line', pts: [[x + w, y(b.b)], [x + bw, y(b.b)]], stroke: GREY, lw: 0.4, dash: true })
  })
  if (d.currency) shapes.push(text(0, H + 0.1, d.currency, { anchor: 'west', size: 8, color: GREY }))
  return { w: W, h: H + 0.4, shapes }
}

function letterheadDrawing(d: LetterheadData): Drawing {
  const C = hex(d.color), W = 16
  const s: Shape[] = []
  if (d.style === 'centered') {
    s.push(text(W / 2, 2.3, d.org, { size: 16, bold: true, color: C }), text(W / 2, 1.7, d.tagline, { size: 8.5, color: GREY }),
      { t: 'line', pts: [[2, 1.25], [W - 2, 1.25]], stroke: C, lw: 1 }, text(W / 2, 0.85, d.address, { size: 8 }), text(W / 2, 0.4, d.contact, { size: 8, color: GREY }))
    return { w: W, h: 2.8, shapes: s }
  }
  if (d.style === 'side') {
    s.push({ t: 'rect', x: 0, y: 0, w: 0.25, h: 2.4, fill: C }, text(0.6, 1.9, d.org, { anchor: 'west', size: 16, bold: true, color: INK }),
      text(0.6, 1.3, d.tagline, { anchor: 'west', size: 8.5, color: C }),
      text(W, 1.9, d.address, { anchor: 'east', size: 8 }), text(W, 1.4, d.contact, { anchor: 'east', size: 8, color: GREY }),
      { t: 'line', pts: [[0.6, 0.6], [W, 0.6]], stroke: 'CCCCCC', lw: 0.5 })
    return { w: W, h: 2.4, shapes: s }
  }
  s.push({ t: 'rect', x: 0, y: 1.2, w: W, h: 1.5, fill: C }, text(0.4, 2.15, d.org, { anchor: 'west', size: 16, bold: true, color: 'FFFFFF' }),
    text(0.4, 1.55, d.tagline, { anchor: 'west', size: 8.5, color: 'FFFFFF' }),
    text(0, 0.8, d.address, { anchor: 'west', size: 8 }), text(W, 0.8, d.contact, { anchor: 'east', size: 8, color: GREY }))
  return { w: W, h: 2.7, shapes: s }
}

function signatureDrawing(d: SignatureData): Drawing {
  const n = Math.max(1, Math.min(4, d.rows.length)), W = 16, gap = 1, w = (W - gap * (n - 1)) / n, top = d.date ? 2.6 : 2
  const s: Shape[] = []
  d.rows.slice(0, n).forEach((r, i) => {
    const x = i * (w + gap)
    s.push({ t: 'line', pts: [[x, top - 0.9], [x + w, top - 0.9]], stroke: INK, lw: 0.6 },
      text(x, top - 1.25, r[0] ?? '', { anchor: 'west', bold: true }), text(x, top - 1.7, r[1] ?? '', { anchor: 'west', size: 8.5, color: GREY }))
    if (d.date) s.push(text(x, 0.2, 'Date:', { anchor: 'west', size: 8.5 }), { t: 'line', pts: [[x + 1, 0.1], [x + w, 0.1]], stroke: GREY, lw: 0.4, dash: true })
  })
  return { w: W, h: top, shapes: s }
}

function formDrawing(d: FormFieldsData): Drawing {
  // Rows as tall as the PDF's: a field of 1.4em (3.2em for several lines,
  // 1.1em for a tick box) on its line, 4pt below.
  const C = hex(d.color), W = 16, rowH = 0.87
  const rows = d.rows.filter(r => (r[0] ?? '').trim())
  const hgt = (r: string[]) => { const t = (r[1] ?? '').toLowerCase(); return t.startsWith('multi') ? 1.62 : t === 'checkbox' ? 0.74 : rowH }
  const gap = formGap(d), after = (r: string[]) => (gap - 1.4 + (has(r[3]) ? Math.max(0, num(r[3])) : 0)) / 10
  const H = rows.reduce((s, r) => s + hgt(r) + after(r), 0) + (d.title ? 0.85 : 0.1)
  const s: Shape[] = []
  let y = H
  if (d.title) { s.push(text(0, y - 0.35, d.title, { anchor: 'west', size: 13, bold: true, color: C })); y -= 0.85 }
  for (const r of rows) {
    const h = hgt(r), type = (r[1] ?? 'Text').toLowerCase()
    s.push(text(0, y - 0.38, r[0], { anchor: 'west', size: 9.5 }))
    if (type === 'checkbox') s.push({ t: 'rect', x: 5, y: y - 0.62, w: 0.45, h: 0.45, fill: 'FFFFFF', stroke: C, lw: 0.7 })
    else {
      const bh = h - 0.3
      s.push({ t: 'rect', x: 5, y: y - h + 0.1, w: W - 5, h: bh, fill: 'F4F8FC', stroke: C, lw: 0.5 })
      if (type === 'choice') s.push({ t: 'poly', pts: [[W - 0.55, y - 0.32], [W - 0.2, y - 0.32], [W - 0.375, y - 0.55]], fill: C },
        text(5.2, y - 0.38, (r[2] ?? '').split(',')[0]?.trim() ?? '', { anchor: 'west', size: 8.5, color: GREY }))
    }
    y -= h + after(r)
  }
  return { w: W, h: H, shapes: s }
}

// hyperref's form fields, in a Form environment: filled in in any PDF reader.
const formGap = (d: FormFieldsData) => (Number.isFinite(Number(d.gap)) && d.gap !== undefined ? Math.max(0, Math.min(40, Number(d.gap))) : 1.4)
function formLatex(d: FormFieldsData): string {
  const C = hex(d.color)
  const out = [`\\begingroup\\definecolor{kO}{HTML}{${C}}\\par\\medskip\\noindent`]
  if (d.title) out.push(`{\\large\\bfseries\\color{kO}${tex(d.title)}}\\par\\medskip`)
  out.push('\\begin{Form}', '\\renewcommand{\\LayoutTextField}[2]{\\makebox[4.8cm][l]{#1}#2}', '\\renewcommand{\\LayoutChoiceField}[2]{\\makebox[4.8cm][l]{#1}#2}',
    '\\renewcommand{\\LayoutCheckField}[2]{\\makebox[4.8cm][l]{#1}#2}', '\\noindent\\begin{tabular}{@{}l@{}}')
  d.rows.filter(r => (r[0] ?? '').trim()).forEach((r, i) => {
    const type = (r[1] ?? 'Text').toLowerCase(), label = tex(r[0]), name = `f${i}`
    // The space under this field: the form's, and the row's own on top.
    const sp = `\\\\[${Math.round((formGap(d) + (has(r[3]) ? Math.max(0, num(r[3])) : 0)) * 100) / 100}mm]`
    const style = 'bordercolor={0 0.3 0.6},backgroundcolor={0.95 0.97 0.99}'
    if (type === 'checkbox') out.push(`\\CheckBox[name=${name},width=1.1em,height=1.1em,${style}]{${label}} ${sp}`)
    else if (type === 'choice') {
      const opts = (r[2] ?? '').split(',').map(x => tex(x.trim())).filter(Boolean)
      out.push(`\\ChoiceMenu[combo,name=${name},width=10cm,height=1.4em,${style}]{${label}}{${opts.join(',')}} ${sp}`)
    } else if (type.startsWith('multi')) out.push(`\\TextField[name=${name},multiline=true,width=10cm,height=3.2em,${style}]{${label}} ${sp}`)
    else out.push(`\\TextField[name=${name},width=10cm,height=1.4em,${style}]{${label}} ${sp}`)
  })
  out.push('\\end{tabular}', '\\end{Form}\\par\\medskip\\endgroup')
  return out.join('\n')
}

function certificateDrawing(d: CertificateData): Drawing {
  const C = hex(d.color), W = 16, H = 11
  const s: Shape[] = [
    { t: 'rect', x: 0, y: 0, w: W, h: H, fill: 'FFFFFF', stroke: C, lw: 3 },
    { t: 'rect', x: 0.35, y: 0.35, w: W - 0.7, h: H - 0.7, stroke: C, lw: 0.8 },
    ...[[0.35, 0.35], [W - 0.35, 0.35], [0.35, H - 0.35], [W - 0.35, H - 0.35]].map(([x, y]): Shape => ({ t: 'circle', x, y, r: 0.22, fill: C })),
    text(W / 2, H - 2, d.title, { size: 20, bold: true, color: C }),
    { t: 'line', pts: [[W / 2 - 3, H - 2.7], [W / 2 + 3, H - 2.7]], stroke: C, lw: 0.6 },
    text(W / 2, H - 3.7, d.presented, { size: 10, color: GREY }),
    text(W / 2, H - 4.9, d.name, { size: 20, bold: true, color: INK }),
  ]
  // The reason, wrapped to about 70 characters a line.
  const words = d.reason.split(/\s+/), rl: string[] = []
  for (const w of words) { if (rl.length && (rl[rl.length - 1] + ' ' + w).length <= 70) rl[rl.length - 1] += ' ' + w; else rl.push(w) }
  rl.slice(0, 3).forEach((l, i) => s.push(text(W / 2, H - 6.1 - i * 0.55, l, { size: 10 })))
  s.push({ t: 'line', pts: [[1.8, 2.1], [6.3, 2.1]], stroke: INK, lw: 0.5 }, text(4.05, 1.65, d.date, { size: 9 }), text(4.05, 1.15, 'Date', { size: 8, color: GREY }),
    { t: 'line', pts: [[W - 6.3, 2.1], [W - 1.8, 2.1]], stroke: INK, lw: 0.5 }, text(W - 4.05, 1.65, d.signer, { size: 9 }), text(W - 4.05, 1.15, 'Signature', { size: 8, color: GREY }),
    { t: 'circle', x: W / 2, y: 2, r: 1, fill: C }, { t: 'circle', x: W / 2, y: 2, r: 0.8, stroke: 'FFFFFF', lw: 0.8 },
    { t: 'poly', pts: [[W / 2 - 0.6, 1.2], [W / 2 - 0.9, 0.2], [W / 2 - 0.3, 0.5], [W / 2, 1.1]], fill: C },
    { t: 'poly', pts: [[W / 2 + 0.6, 1.2], [W / 2 + 0.9, 0.2], [W / 2 + 0.3, 0.5], [W / 2, 1.1]], fill: C })
  return { w: W, h: H, shapes: s }
}

function stampDrawing(d: StampData): Drawing {
  const C = hex(d.color), a = (Number(d.angle) || 0) * Math.PI / 180
  const w = Math.max(3, d.text.length * 0.55 + 1.2), h = d.sub ? 1.9 : 1.3, cx = 3.5, cy = 1.6
  const rot = (x: number, y: number): [number, number] => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]
  const box = (pw: number, ph: number) => [rot(-pw / 2, -ph / 2), rot(pw / 2, -ph / 2), rot(pw / 2, ph / 2), rot(-pw / 2, ph / 2), rot(-pw / 2, -ph / 2)]
  const deg = Number(d.angle) || 0
  const s: Shape[] = [{ t: 'line', pts: box(w, h), stroke: C, lw: 2.4 }, { t: 'line', pts: box(w - 0.25, h - 0.25), stroke: C, lw: 0.7 }]
  const [tx, ty] = rot(0, d.sub ? 0.22 : 0)
  s.push({ t: 'text', x: tx, y: ty, s: d.text, size: 20, bold: true, color: C, rotate: deg })
  if (d.sub) { const [sx, sy] = rot(0, -0.55); s.push({ t: 'text', x: sx, y: sy, s: d.sub, size: 9, color: C, rotate: deg }) }
  return { w: 7, h: 3.2, shapes: s }
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

// An event's time ("09:30", "14:00-15:30") in hours, and its text.
function timed(e: string): { from: number | null; to: number | null; text: string } {
  const m = /^\s*(\d{1,2})[:.h](\d{2})(?:\s*[-–]\s*(\d{1,2})[:.h](\d{2}))?\s+(.*)$/.exec(e)
  if (!m) return { from: null, to: null, text: e.trim() }
  const from = Number(m[1]) + Number(m[2]) / 60
  const to = m[3] ? Number(m[3]) + Number(m[4]) / 60 : from + 1
  return { from, to: Math.max(to, from + 0.25), text: m[5].trim() }
}

// The events of each day of the month.
function eventsByDay(d: CalendarData, days: number): Map<number, string[]> {
  const ev = new Map<number, string[]>()
  for (const r of d.rows) { const k = Math.round(num(r[0])); if (k >= 1 && k <= days && (r[1] ?? '').trim()) ev.set(k, [...(ev.get(k) ?? []), r[1].trim()]) }
  return ev
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s)
const hh = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:00`

function calendarDrawing(d: CalendarData): Drawing {
  if (d.view === 'week') return weekDrawing(d)
  if (d.view === 'day') return dayDrawing(d)
  return monthDrawing(d)
}

// A week, Monday (or Sunday) to Sunday, hour by hour from 8:00 to 19:00;
// events without a time across the top.
function weekDrawing(d: CalendarData): Drawing {
  const C = hex(d.color), y0 = Number(d.year) || 2026, m0 = Math.max(1, Math.min(12, Number(d.month) || 1)) - 1
  const days = new Date(Date.UTC(y0, m0 + 1, 0)).getUTCDate()
  const pick = Math.max(1, Math.min(days, Math.round(Number(d.day) || 1)))
  const at = new Date(Date.UTC(y0, m0, pick))
  const back = d.monday ? (at.getUTCDay() + 6) % 7 : at.getUTCDay()
  const start = new Date(at.getTime() - back * 864e5)
  const dates = Array.from({ length: 7 }, (_, i) => new Date(start.getTime() + i * 864e5))
  const ev = eventsByDay(d, days)
  const H0 = 8, H1 = 19, rh = 0.62, lw = 1.1, cw = (16 - lw) / 7, allDay = 0.9
  const grid = (H1 - H0) * rh, head = 0.75
  const H = grid + allDay + head + 0.9
  const top = grid + allDay + head
  // ISO week number.
  const t = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()))
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7))
  const week = Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7)
  const last = dates[6]
  const span = `${dates[0].getUTCDate()} ${MONTHS[dates[0].getUTCMonth()]}${dates[0].getUTCFullYear() !== last.getUTCFullYear() ? ' ' + dates[0].getUTCFullYear() : ''} – ${last.getUTCDate()} ${MONTHS[last.getUTCMonth()]} ${last.getUTCFullYear()}`
  const s: Shape[] = [text(0, H - 0.35, `Week ${week}`, { anchor: 'west', size: 14, bold: true, color: C }), text(16, H - 0.35, span, { anchor: 'east', size: 9.5, color: GREY })]
  dates.forEach((dt, i) => {
    const x = lw + i * cw
    const wd = dt.getUTCDay(), weekend = wd === 0 || wd === 6
    s.push({ t: 'rect', x, y: top - head, w: cw, h: head, fill: C, stroke: 'FFFFFF', lw: 0.5 },
      text(x + cw / 2, top - head / 2, `${WEEKDAYS[wd].slice(0, 3)} ${dt.getUTCDate()}`, { size: 8.5, bold: true, color: 'FFFFFF' }))
    s.push({ t: 'rect', x, y: grid, w: cw, h: allDay, fill: weekend ? 'F3F3F3' : 'FAFAFA', stroke: 'CCCCCC', lw: 0.4 })
    s.push({ t: 'rect', x, y: 0, w: cw, h: grid, fill: weekend ? 'F7F7F7' : 'FFFFFF', stroke: 'CCCCCC', lw: 0.4 })
    if (dt.getUTCMonth() !== m0) return
    const list = (ev.get(dt.getUTCDate()) ?? []).map(timed)
    list.filter(e => e.from === null).slice(0, 2).forEach((e, j) => {
      s.push({ t: 'rect', x: x + 0.05, y: grid + allDay - 0.42 - j * 0.42, w: cw - 0.1, h: 0.36, fill: C, r: 0.05 },
        text(x + 0.1, grid + allDay - 0.24 - j * 0.42, clip(e.text, 14), { anchor: 'west', size: 6, color: 'FFFFFF' }))
    })
    for (const e of list) {
      if (e.from === null) continue
      const a = Math.max(H0, Math.min(H1, e.from)), b = Math.max(a + 0.25, Math.min(H1, e.to!))
      if (a >= H1) continue
      const yTop = grid - (a - H0) * rh, yBot = grid - (b - H0) * rh
      s.push({ t: 'rect', x: x + 0.06, y: yBot + 0.03, w: cw - 0.12, h: yTop - yBot - 0.06, fill: 'E3ECF8', stroke: C, lw: 0.6, r: 0.06 },
        text(x + 0.12, yTop - 0.2, clip(e.text, 14), { anchor: 'west', size: 6, color: INK, bold: true }))
    }
  })
  s.push(text(lw / 2, grid + allDay / 2, 'All day', { size: 6, color: GREY }))
  for (let h = H0; h < H1; h++) {
    const y = grid - (h - H0) * rh
    s.push(text(lw - 0.1, y - 0.18, hh(h), { anchor: 'east', size: 6, color: GREY }), { t: 'line', pts: [[lw, y], [16, y]], stroke: 'E0E0E0', lw: 0.3 })
  }
  return { w: 16, h: H, shapes: s }
}

// One day hour by hour (7:00 to 20:00) beside its to-do list and notes:
// events with a time go in the schedule, the others are the to-dos.
function dayDrawing(d: CalendarData): Drawing {
  const C = hex(d.color), y0 = Number(d.year) || 2026, m0 = Math.max(1, Math.min(12, Number(d.month) || 1)) - 1
  const days = new Date(Date.UTC(y0, m0 + 1, 0)).getUTCDate()
  const day = Math.max(1, Math.min(days, Math.round(Number(d.day) || 1)))
  const dt = new Date(Date.UTC(y0, m0, day))
  const list = (eventsByDay(d, days).get(day) ?? []).map(timed)
  const H0 = 7, H1 = 20, rh = 0.72, lw = 1.2, sw = 9.4, gap = 0.5, px = lw + sw + gap, pw = 16 - px
  const grid = (H1 - H0) * rh, H = grid + 1.3
  const s: Shape[] = [
    text(0, H - 0.4, `${WEEKDAYS[dt.getUTCDay()]} ${day} ${MONTHS[m0]} ${y0}`, { anchor: 'west', size: 14, bold: true, color: C }),
    { t: 'rect', x: lw, y: 0, w: sw, h: grid, fill: 'FFFFFF', stroke: 'CCCCCC', lw: 0.4 },
  ]
  for (let h = H0; h <= H1; h++) {
    const y = grid - (h - H0) * rh
    if (h < H1) s.push(text(lw - 0.1, y - 0.2, hh(h), { anchor: 'east', size: 7, color: GREY }))
    s.push({ t: 'line', pts: [[lw, y], [lw + sw, y]], stroke: 'D6D6D6', lw: 0.4 })
    if (h < H1) s.push({ t: 'line', pts: [[lw, y - rh / 2], [lw + sw, y - rh / 2]], stroke: 'EEEEEE', lw: 0.3 })
  }
  for (const e of list) {
    if (e.from === null) continue
    const a = Math.max(H0, Math.min(H1, e.from)), b = Math.max(a + 0.25, Math.min(H1, e.to!))
    if (a >= H1) continue
    const yTop = grid - (a - H0) * rh, yBot = grid - (b - H0) * rh
    s.push({ t: 'rect', x: lw + 0.08, y: yBot + 0.04, w: sw - 0.16, h: yTop - yBot - 0.08, fill: 'E3ECF8', stroke: C, lw: 0.7, r: 0.08 },
      text(lw + 0.2, yTop - 0.25, clip(e.text, 52), { anchor: 'west', size: 7.5, color: INK, bold: true }))
  }
  // To do (the events without a time), then lines for notes.
  const todoH = grid * 0.5
  s.push({ t: 'rect', x: px, y: grid - 0.6, w: pw, h: 0.6, fill: C, stroke: C, lw: 0.4 }, text(px + 0.2, grid - 0.3, 'To do', { anchor: 'west', size: 9, bold: true, color: 'FFFFFF' }),
    { t: 'rect', x: px, y: grid - todoH, w: pw, h: todoH - 0.6, fill: 'FFFFFF', stroke: 'CCCCCC', lw: 0.4 })
  const todos = list.filter(e => e.from === null)
  const rows = Math.floor((todoH - 0.8) / 0.6)
  for (let i = 0; i < rows; i++) {
    const y = grid - 0.6 - 0.45 - i * 0.6
    s.push({ t: 'rect', x: px + 0.2, y: y - 0.12, w: 0.26, h: 0.26, fill: 'FFFFFF', stroke: C, lw: 0.6 }, { t: 'line', pts: [[px + 0.6, y - 0.16], [px + pw - 0.2, y - 0.16]], stroke: 'E3E3E3', lw: 0.3 })
    if (todos[i]) s.push(text(px + 0.6, y, clip(todos[i].text, 34), { anchor: 'west', size: 7.5, color: INK }))
  }
  const notesTop = grid - todoH - 0.4
  s.push({ t: 'rect', x: px, y: notesTop - 0.6, w: pw, h: 0.6, fill: C, stroke: C, lw: 0.4 }, text(px + 0.2, notesTop - 0.3, 'Notes', { anchor: 'west', size: 9, bold: true, color: 'FFFFFF' }),
    { t: 'rect', x: px, y: 0, w: pw, h: notesTop - 0.6, fill: 'FFFFFF', stroke: 'CCCCCC', lw: 0.4 })
  for (let y = notesTop - 1.2; y > 0.2; y -= 0.6) s.push({ t: 'line', pts: [[px + 0.2, y], [px + pw - 0.2, y]], stroke: 'E3E3E3', lw: 0.3 })
  return { w: 16, h: H, shapes: s }
}

function monthDrawing(d: CalendarData): Drawing {
  const C = hex(d.color), y0 = Number(d.year) || 2026, m0 = Math.max(1, Math.min(12, Number(d.month) || 1)) - 1
  const days = new Date(Date.UTC(y0, m0 + 1, 0)).getUTCDate()
  let first = new Date(Date.UTC(y0, m0, 1)).getUTCDay()   // 0 = Sunday
  if (d.monday) first = (first + 6) % 7
  const names = d.monday ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const weeks = Math.ceil((first + days) / 7), cw = 16 / 7, ch = 1.6, H = weeks * ch + 1.4
  const ev = new Map<number, string[]>()
  for (const r of d.rows) { const k = Math.round(num(r[0])); if (k >= 1 && k <= days && (r[1] ?? '').trim()) ev.set(k, [...(ev.get(k) ?? []), r[1].trim()]) }
  const s: Shape[] = [text(0, H - 0.35, `${MONTHS[m0]} ${y0}`, { anchor: 'west', size: 14, bold: true, color: C })]
  names.forEach((n, i) => { s.push({ t: 'rect', x: i * cw, y: weeks * ch, w: cw, h: 0.6, fill: C, stroke: 'FFFFFF', lw: 0.5 }, text(i * cw + cw / 2, weeks * ch + 0.3, n, { size: 8.5, bold: true, color: 'FFFFFF' })) })
  for (let k = 0; k < weeks * 7; k++) {
    const col = k % 7, row = Math.floor(k / 7), day = k - first + 1, x = col * cw, y = (weeks - 1 - row) * ch
    const weekend = d.monday ? col >= 5 : col === 0 || col === 6
    s.push({ t: 'rect', x, y, w: cw, h: ch, fill: day < 1 || day > days ? 'F5F5F5' : weekend ? 'FAFAFA' : 'FFFFFF', stroke: 'CCCCCC', lw: 0.4 })
    if (day >= 1 && day <= days) {
      s.push(text(x + 0.15, y + ch - 0.25, String(day), { anchor: 'west', size: 8.5, bold: true, color: ev.has(day) ? C : INK }))
      ;(ev.get(day) ?? []).slice(0, 2).forEach((e, j) => {
        s.push({ t: 'rect', x: x + 0.08, y: y + ch - 0.85 - j * 0.45, w: cw - 0.16, h: 0.38, fill: C, r: 0.06 },
          text(x + 0.15, y + ch - 0.66 - j * 0.45, e.length > 16 ? e.slice(0, 15) + '…' : e, { anchor: 'west', size: 6, color: 'FFFFFF' }))
      })
    }
  }
  return { w: 16, h: H, shapes: s }
}

// A floor plan from rooms in metres: walls, door swings, windows, names,
// areas and overall dimensions, fitted to 15 cm.
function floorPlanDrawing(d: FloorPlanData): Drawing {
  const C = hex(d.color)
  const rooms = d.rooms.map(r => ({ name: r[0] ?? '', x: num(r[1]), y: num(r[2]), w: num(r[3]), d: num(r[4]) })).filter(r => [r.x, r.y, r.w, r.d].every(Number.isFinite) && r.w > 0 && r.d > 0)
  if (!rooms.length) return { w: 6, h: 1, shapes: [text(3, 0.5, 'No rooms yet: Edit… to add them.', { color: GREY })] }
  const X0 = Math.min(...rooms.map(r => r.x)), Y0 = Math.min(...rooms.map(r => r.y))
  const X1 = Math.max(...rooms.map(r => r.x + r.w)), Y1 = Math.max(...rooms.map(r => r.y + r.d))
  const k = Math.min(15 / (X1 - X0), 12 / (Y1 - Y0)), ox = d.dims ? 1 : 0.2, oy = 0.2
  const P = (x: number, y: number): [number, number] => [ox + (x - X0) * k, oy + (y - Y0) * k]
  const s: Shape[] = []
  for (const r of rooms) {
    const [x, y] = P(r.x, r.y)
    s.push({ t: 'rect', x, y, w: r.w * k, h: r.d * k, fill: 'FFFFFF', stroke: C, lw: 3 })
  }
  for (const r of rooms) {
    const [cx, cy] = P(r.x + r.w / 2, r.y + r.d / 2)
    s.push(text(cx, cy + (d.areas ? 0.2 : 0), r.name, { size: 8.5, bold: true }))
    if (d.areas) s.push(text(cx, cy - 0.25, `${(r.w * r.d).toFixed(1)} m²`, { size: 7.5, color: GREY }))
  }
  for (const o of d.openings) {
    const type = (o[0] ?? '').toLowerCase(), x = num(o[1]), y = num(o[2]), L = num(o[3]), vert = (o[4] ?? 'h').toLowerCase().startsWith('v')
    if (![x, y, L].every(Number.isFinite)) continue
    const [ax, ay] = P(x, y), Lk = L * k, t = 0.16
    const gap: Shape = vert ? { t: 'rect', x: ax - t, y: ay, w: 2 * t, h: Lk, fill: 'FFFFFF' } : { t: 'rect', x: ax, y: ay - t, w: Lk, h: 2 * t, fill: 'FFFFFF' }
    s.push(gap)
    if (type.startsWith('door')) {
      if (vert) s.push({ t: 'line', pts: [[ax, ay], [ax + Lk, ay]], stroke: C, lw: 0.6 }, { t: 'arc', x: ax, y: ay, r: Lk, a0: 0, a1: 90, stroke: C, lw: 0.4 })
      else s.push({ t: 'line', pts: [[ax, ay], [ax, ay + Lk]], stroke: C, lw: 0.6 }, { t: 'arc', x: ax, y: ay, r: Lk, a0: 0, a1: 90, stroke: C, lw: 0.4 })
    } else {
      if (vert) s.push({ t: 'line', pts: [[ax - t, ay], [ax - t, ay + Lk]], stroke: C, lw: 0.5 }, { t: 'line', pts: [[ax, ay], [ax, ay + Lk]], stroke: C, lw: 0.5 }, { t: 'line', pts: [[ax + t, ay], [ax + t, ay + Lk]], stroke: C, lw: 0.5 })
      else s.push({ t: 'line', pts: [[ax, ay - t], [ax + Lk, ay - t]], stroke: C, lw: 0.5 }, { t: 'line', pts: [[ax, ay], [ax + Lk, ay]], stroke: C, lw: 0.5 }, { t: 'line', pts: [[ax, ay + t], [ax + Lk, ay + t]], stroke: C, lw: 0.5 })
    }
  }
  const [px0, py0] = P(X0, Y0), [px1, py1] = P(X1, Y1)
  if (d.dims) {
    const dy = py1 + 0.6, dx = px0 - 0.6
    s.push({ t: 'line', pts: [[px0, dy], [px1, dy]], stroke: GREY, lw: 0.4 }, { t: 'line', pts: [[px0, dy - 0.15], [px0, dy + 0.15]], stroke: GREY, lw: 0.4 },
      { t: 'line', pts: [[px1, dy - 0.15], [px1, dy + 0.15]], stroke: GREY, lw: 0.4 }, text((px0 + px1) / 2, dy + 0.25, `${(X1 - X0).toFixed(2)} m`, { size: 8 }),
      { t: 'line', pts: [[dx, py0], [dx, py1]], stroke: GREY, lw: 0.4 }, { t: 'line', pts: [[dx - 0.15, py0], [dx + 0.15, py0]], stroke: GREY, lw: 0.4 },
      { t: 'line', pts: [[dx - 0.15, py1], [dx + 0.15, py1]], stroke: GREY, lw: 0.4 }, text(dx - 0.3, (py0 + py1) / 2, `${(Y1 - Y0).toFixed(2)} m`, { size: 8, rotate: 90 }))
  }
  return { w: px1 + 0.3, h: py1 + (d.dims ? 1.1 : 0.3), shapes: s }
}

function titleBlockDrawing(d: TitleBlockData): Drawing {
  const C = hex(d.color), W = 16, H = 3.6
  const s: Shape[] = [{ t: 'rect', x: 0, y: 0, w: W, h: H, fill: 'FFFFFF', stroke: C, lw: 1.2 }]
  const cell = (x: number, y: number, w: number, h: number, label: string, value: string, big = false) => {
    s.push({ t: 'rect', x, y, w, h, stroke: C, lw: 0.4 }, text(x + 0.12, y + h - 0.22, label.toUpperCase(), { anchor: 'west', size: 6, color: GREY }),
      text(x + 0.12, y + (big ? h * 0.4 : h * 0.35), value, { anchor: 'west', size: big ? 11 : 8.5, bold: big }))
  }
  s.push({ t: 'rect', x: 0, y: 0, w: 4.4, h: H, fill: C })
  // The practice's name, wrapped to fit the panel (about 20 characters a line).
  const fl: string[] = []
  for (const w of d.firm.split(/\s+/)) { if (fl.length && (fl[fl.length - 1] + ' ' + w).length <= 20) fl[fl.length - 1] += ' ' + w; else fl.push(w) }
  fl.slice(0, 3).forEach((l, i, a) => s.push(text(2.2, H / 2 + (a.length - 1) * 0.25 - i * 0.5, l, { size: 8.5, bold: true, color: 'FFFFFF' })))
  cell(4.4, 2.4, 5.8, 1.2, 'Project', d.project, true); cell(10.2, 2.4, 5.8, 1.2, 'Client', d.client)
  cell(4.4, 1.2, 11.6, 1.2, 'Drawing title', d.title, true)
  const w = 11.6 / 6
  ;[['Drawing no.', d.number], ['Scale', d.scale], ['Date', d.date], ['Drawn', d.drawn], ['Checked', d.checked], ['Rev', d.revision]]
    .forEach(([l, v], i) => cell(4.4 + i * w, 0, w, 1.2, l, v))
  return { w: W, h: H, shapes: s }
}

function scaleBarDrawing(d: ScaleBarData): Drawing {
  const C = hex(d.color)
  const ratio = num((/1\s*:\s*([\d.]+)/.exec(d.scale) ?? [])[1]) || 100
  const L = Math.max(1, Number(d.length) || 5)
  // Metres to centimetres on paper at this scale.
  const k = 100 / ratio
  const segs = L <= 10 ? Math.round(L) : 5, segM = L / segs, segCm = segM * k
  const s: Shape[] = []
  for (let i = 0; i < segs; i++) s.push({ t: 'rect', x: i * segCm, y: 0.8, w: segCm, h: 0.25, fill: i % 2 ? 'FFFFFF' : C, stroke: C, lw: 0.5 })
  for (let i = 0; i <= segs; i++) s.push(text(i * segCm, 0.45, `${+(i * segM).toFixed(2)}`, { size: 7 }))
  s.push(text(segs * segCm + 0.25, 0.45, 'm', { anchor: 'west', size: 7 }), text(0, 1.45, `Scale ${d.scale}`, { anchor: 'west', size: 8, bold: true }))
  let W = segs * segCm + 0.8
  if (d.north) {
    const cx = W + 1.2, cy = 1, a = (Number(d.angle) || 0) * Math.PI / 180
    const r = (x: number, y: number): [number, number] => [cx + x * Math.cos(a) + y * Math.sin(a), cy - x * Math.sin(a) + y * Math.cos(a)]
    s.push({ t: 'circle', x: cx, y: cy, r: 0.75, stroke: C, lw: 0.5 },
      { t: 'poly', pts: [r(0, 0.7), r(-0.3, -0.5), r(0, -0.25)], fill: C }, { t: 'poly', pts: [r(0, 0.7), r(0.3, -0.5), r(0, -0.25)], fill: 'FFFFFF', stroke: C, lw: 0.5 })
    const [nx, ny] = r(0, 1.05)
    s.push(text(nx, ny, 'N', { size: 9, bold: true, color: C }))
    W = cx + 1.2
  }
  return { w: W, h: 2.2, shapes: s }
}

// ------------------------------------------------------------ business

// Words wrapped to lines of about n characters.
function wrap(s: string, n: number): string[] {
  const out: string[] = []
  let line = ''
  for (const w of s.split(/\s+/).filter(Boolean)) {
    if (line && (line + ' ' + w).length > n) { out.push(line); line = w } else line = line ? line + ' ' + w : w
  }
  if (line) out.push(line)
  return out
}

// An organisation chart from who reports to whom: each person a box with
// their role, their team spread out under them, joined by elbow lines.
export function orgLayout(rows: string[][]) {
  const people = rows.filter(r => (r[0] ?? '').trim()).map(r => ({ name: r[0].trim(), role: (r[1] ?? '').trim(), boss: (r[2] ?? '').trim() }))
  const key = (s: string) => s.toLowerCase()
  const byName = new Map(people.map(p => [key(p.name), p]))
  const kids = new Map<string, typeof people>()
  const roots: typeof people = []
  for (const p of people) {
    const b = p.boss && byName.get(key(p.boss))
    if (b && b !== p) { const k = kids.get(key(b.name)) ?? []; k.push(p); kids.set(key(b.name), k) } else roots.push(p)
  }
  const pos = new Map<string, { x: number; depth: number }>()
  let slot = 0
  const seen = new Set<string>()
  const place = (p: typeof people[number], depth: number): number => {
    if (seen.has(key(p.name))) return pos.get(key(p.name))?.x ?? slot
    seen.add(key(p.name))
    const ch = kids.get(key(p.name)) ?? []
    const x = ch.length ? ch.map(c => place(c, depth + 1)).reduce((a, b) => a + b, 0) / ch.length : slot++
    pos.set(key(p.name), { x, depth })
    return x
  }
  for (const r of roots) place(r, 0)
  return { people, kids, pos, slots: Math.max(1, slot), depth: Math.max(0, ...[...pos.values()].map(v => v.depth)) }
}

function orgChartDrawing(d: OrgChartData): Drawing {
  const C = hex(d.color)
  const L = orgLayout(d.rows)
  const bw = 3.3, bh = 1.25, gx = 0.35, gy = 0.9
  const X = (x: number) => x * (bw + gx) + bw / 2
  const Y = (depth: number) => (L.depth - depth) * (bh + gy)
  const shapes: Shape[] = []
  for (const p of L.people) {
    const at = L.pos.get(p.name.toLowerCase())
    if (!at) continue
    const ch = (L.kids.get(p.name.toLowerCase()) ?? []).map(c => L.pos.get(c.name.toLowerCase())!).filter(Boolean)
    if (ch.length) {
      const mid = Y(at.depth) - gy / 2
      shapes.push({ t: 'line', pts: [[X(at.x), Y(at.depth)], [X(at.x), mid]], stroke: GREY, lw: 0.8 })
      const xs = ch.map(c => X(c.x))
      if (xs.length > 1) shapes.push({ t: 'line', pts: [[Math.min(...xs), mid], [Math.max(...xs), mid]], stroke: GREY, lw: 0.8 })
      for (const c of ch) shapes.push({ t: 'line', pts: [[X(c.x), mid], [X(c.x), Y(c.depth) + bh]], stroke: GREY, lw: 0.8 })
    }
  }
  for (const p of L.people) {
    const at = L.pos.get(p.name.toLowerCase())
    if (!at) continue
    const x = X(at.x) - bw / 2, y = Y(at.depth), top = at.depth === 0
    shapes.push({ t: 'rect', x, y, w: bw, h: bh, fill: top ? C : 'FFFFFF', stroke: C, lw: 0.9, r: 0.12 })
    if (!top) shapes.push({ t: 'rect', x, y: y + bh - 0.1, w: bw, h: 0.1, fill: C })
    shapes.push(text(x + bw / 2, y + bh * 0.6, clip(p.name, 24), { size: 8.5, bold: true, color: top ? 'FFFFFF' : INK }))
    if (p.role) shapes.push(text(x + bw / 2, y + bh * 0.27, clip(p.role, 28), { size: 7.5, color: top ? 'FFFFFF' : GREY }))
  }
  return { w: L.slots * (bw + gx) - gx, h: (L.depth + 1) * (bh + gy) - gy, shapes }
}

// A SWOT analysis (or any 2 x 2 grid): four coloured quadrants, a title
// band on each, an item a line.
const SWOT_COLORS = ['2E7D32', 'E65100', '1F6FB5', 'C62828']
function swotDrawing(d: SwotData): Drawing {
  const W = 16, gap = 0.25, w = (W - gap) / 2, lh = 0.45, head = 0.7
  const items = [0, 1, 2, 3].map(i => lines(d.items[i] ?? '').flatMap(l => wrap(l, 44).map((t, k) => (k ? '   ' : '• ') + t)))
  const rowH = [0, 1].map(r => head + 0.35 + Math.max(2, items[r * 2].length, items[r * 2 + 1].length) * lh)
  const H = rowH[0] + rowH[1] + gap
  const shapes: Shape[] = []
  for (let i = 0; i < 4; i++) {
    const col = i % 2, row = Math.floor(i / 2)
    const x = col * (w + gap), h = rowH[row], y = row === 0 ? H - h : 0
    const C = SWOT_COLORS[i]
    shapes.push({ t: 'rect', x, y, w, h, fill: 'FFFFFF', stroke: C, lw: 0.9, r: 0.12 },
      { t: 'rect', x, y: y + h - head, w, h: head, fill: C, r: 0.12 },
      text(x + 0.3, y + h - head / 2, d.titles[i] ?? '', { anchor: 'west', size: 11, bold: true, color: 'FFFFFF' }))
    items[i].forEach((t, k) => shapes.push(text(x + 0.3, y + h - head - 0.4 - k * lh, t, { anchor: 'west', size: 8.5, color: INK })))
  }
  return { w: W, h: H, shapes }
}

// Options side by side, a feature a row: "yes" / "no" as ✓ and ✗.
export const markOf = (s: string) => (/^(yes|y|true|✓|✔|x)$/i.test(s.trim()) ? '✓' : /^(no|n|false|✗|✘|-|—)$/i.test(s.trim()) ? '✗' : s)
function compareTable(d: CompareData): TableSpec {
  const opts = d.options.split(',').map(o => o.trim()).filter(Boolean).slice(0, 5)
  const n = Math.max(1, opts.length)
  return {
    title: d.title || undefined, cols: [{ align: 'l', width: 5.5 }, ...Array.from({ length: n }, () => ({ align: 'c' as const }))],
    header: ['', ...opts], color: d.color,
    rows: d.rows.filter(r => r.some(c => (c ?? '').trim())).map(r => ({ cells: [r[0] ?? '', ...Array.from({ length: n }, (_, i) => markOf(r[1 + i] ?? ''))] })),
  }
}

// ------------------------------------------------------------ mail

// Sheets of labels (A4, Avery's layouts, mm): columns, rows, label size,
// the top-left label's corner and the pitch to the next one.
export const LABEL_SHEETS: Record<string, { name: string; cols: number; rows: number; w: number; h: number; left: number; top: number; dx: number; dy: number }> = {
  L7160: { name: 'L7160: 21 a sheet (3 × 7), 63.5 × 38.1 mm', cols: 3, rows: 7, w: 63.5, h: 38.1, left: 7.2, top: 15.1, dx: 66.0, dy: 38.1 },
  L7163: { name: 'L7163: 14 a sheet (2 × 7), 99.1 × 38.1 mm', cols: 2, rows: 7, w: 99.1, h: 38.1, left: 4.65, top: 15.1, dx: 101.6, dy: 38.1 },
  L7165: { name: 'L7165: 8 a sheet (2 × 4), 99.1 × 67.7 mm', cols: 2, rows: 4, w: 99.1, h: 67.7, left: 4.65, top: 13.1, dx: 101.6, dy: 67.7 },
  L7173: { name: 'L7173: 10 a sheet (2 × 5), 99.1 × 57 mm', cols: 2, rows: 5, w: 99.1, h: 57, left: 4.65, top: 6, dx: 101.6, dy: 57 },
  L7651: { name: 'L7651: 65 a sheet (5 × 13), 38.1 × 21.2 mm', cols: 5, rows: 13, w: 38.1, h: 21.2, left: 4.75, top: 10.7, dx: 40.6, dy: 21.2 },
}
// Envelopes (mm): size, and where the address goes from the top left.
export const ENVELOPES: Record<string, { name: string; w: number; h: number; x: number; y: number }> = {
  DL: { name: 'DL, 220 × 110 mm', w: 220, h: 110, x: 100, y: 50 },
  C5: { name: 'C5, 229 × 162 mm (A5 flat)', w: 229, h: 162, x: 110, y: 80 },
  C6: { name: 'C6, 162 × 114 mm (A4 folded twice)', w: 162, h: 114, x: 70, y: 55 },
  US10: { name: 'US #10, 241 × 105 mm', w: 241.3, h: 104.8, x: 110, y: 45 },
}
const CARD = { cols: 2, rows: 5, w: 85, h: 55, left: 20, top: 11, dx: 85, dy: 55 }
const A4: [number, number] = [210, 297]

const mm = (n: number) => `${Math.round(n * 100) / 100}mm`
// A block of text set at (x, y) mm from the page's top left.
const at = (x: number, y: number, w: number, body: string, opts = '') =>
  `\\node[anchor=north west,align=left,inner sep=0pt,text width=${mm(w)}${opts}] at ([xshift=${mm(x)},yshift=-${mm(y)}]current page.north west) {\\hyphenpenalty=10000 ${body}};`

// Pages of their own at a paper size of their own: an overlay on each
// (TikZ's current page), the document's own size back after them.
function ownPages(wmm: number, hmm: number, pages: string[][]): string {
  const out = ['\\clearpage', '\\begingroup',
    '\\edef\\ktPW{\\the\\pdfpagewidth}\\edef\\ktPH{\\the\\pdfpageheight}\\edef\\ktW{\\the\\paperwidth}\\edef\\ktH{\\the\\paperheight}',
    `\\global\\pdfpagewidth=${mm(wmm)}\\global\\pdfpageheight=${mm(hmm)}\\global\\paperwidth=${mm(wmm)}\\global\\paperheight=${mm(hmm)}`]
  pages.forEach((nodes, i) => {
    if (i) out.push('\\clearpage')
    out.push('\\thispagestyle{empty}\\noindent\\begin{tikzpicture}[remember picture,overlay]', ...nodes, '\\end{tikzpicture}\\null')
  })
  out.push('\\clearpage', '\\global\\pdfpagewidth=\\ktPW\\global\\pdfpageheight=\\ktPH\\global\\paperwidth=\\ktW\\global\\paperheight=\\ktH', '\\endgroup')
  return out.join('\n')
}

const texLines = (ls: string[]) => ls.map(tex).join('\\\\')
const blocks = (s: string) => s.split(/\n\s*\n/).map(b => lines(b)).filter(b => b.length)

// The labels, a sheet a page: each address in turn (or the first one on
// every label), more sheets when there are more addresses.
export function labelPages(d: LabelsData): string[][][] {
  const S = LABEL_SHEETS[d.sheet] ?? LABEL_SHEETS.L7160
  const per = S.cols * S.rows
  let all = blocks(d.addresses)
  if (d.fill && all.length) all = Array.from({ length: per }, () => all[0])
  const pages: string[][][] = []
  for (let i = 0; i < Math.max(1, all.length); i += per) pages.push(all.slice(i, i + per))
  return pages
}

function labelsLatex(d: LabelsData): string {
  const S = LABEL_SHEETS[d.sheet] ?? LABEL_SHEETS.L7160
  const pad = Math.min(5, S.h * 0.12), font = S.h < 30 ? '\\scriptsize' : '\\small'
  return ownPages(A4[0], A4[1], labelPages(d).map(sheet => sheet.flatMap((addr, i) => {
    const c = i % S.cols, r = Math.floor(i / S.cols), x = S.left + c * S.dx, y = S.top + r * S.dy
    const box = d.outline ? [`\\draw[gray!40,line width=0.3pt,rounded corners=1.5mm] ([xshift=${mm(x)},yshift=-${mm(y)}]current page.north west) rectangle ++(${mm(S.w)},-${mm(S.h)});`] : []
    return [...box, at(x + pad, y + pad, S.w - 2 * pad, texLines(addr), `,font=${font}`)]
  })))
}

function labelsDrawing(d: LabelsData): Drawing {
  const S = LABEL_SHEETS[d.sheet] ?? LABEL_SHEETS.L7160
  const sheets = labelPages(d), W = A4[0] / 10, H = A4[1] / 10
  const shapes: Shape[] = [{ t: 'rect', x: 0, y: 0, w: W, h: H, fill: 'FFFFFF', stroke: 'BBBBBB', lw: 0.5 }]
  const size = S.h < 30 ? 5.5 : 7.5
  for (let i = 0; i < S.cols * S.rows; i++) {
    const c = i % S.cols, r = Math.floor(i / S.cols), x = (S.left + c * S.dx) / 10, top = H - (S.top + r * S.dy) / 10
    shapes.push({ t: 'rect', x, y: top - S.h / 10, w: S.w / 10, h: S.h / 10, stroke: 'C8C8C8', lw: 0.4, r: 0.15 })
    const addr = sheets[0][i]
    if (addr) addr.slice(0, 5).forEach((l, k) => shapes.push(text(x + 0.35, top - 0.45 - k * (size / 20), clip(l, Math.floor(S.w / 2.2)), { anchor: 'west', size, color: INK })))
  }
  if (sheets.length > 1) shapes.push(text(W / 2, -0.5, `${sheets.length} sheets`, { size: 8, color: GREY }))
  return { w: W, h: H, shapes }
}

function envelopeLatex(d: EnvelopeData): string {
  const E = ENVELOPES[d.size] ?? ENVELOPES.DL
  const from = lines(d.from), to = lines(d.to)
  return ownPages(E.w, E.h, [[
    ...(from.length ? [at(12, 10, 80, texLines(from), ',font=\\footnotesize')] : []),
    at(E.x, E.y, E.w - E.x - 12, texLines(to)),
  ]])
}

function envelopeDrawing(d: EnvelopeData): Drawing {
  const E = ENVELOPES[d.size] ?? ENVELOPES.DL
  const W = E.w / 10, H = E.h / 10
  const shapes: Shape[] = [{ t: 'rect', x: 0, y: 0, w: W, h: H, fill: 'FFFFFF', stroke: '999999', lw: 0.6 },
    { t: 'line', pts: [[0, H], [W / 2, H * 0.55], [W, H]], stroke: 'DDDDDD', lw: 0.5 }]
  lines(d.from).forEach((l, k) => shapes.push(text(1.2, H - 1.2 - k * 0.42, l, { anchor: 'west', size: 7.5, color: GREY })))
  lines(d.to).forEach((l, k) => shapes.push(text(E.x / 10, H - E.y / 10 - 0.2 - k * 0.55, l, { anchor: 'west', size: 10, color: INK })))
  return { w: W, h: H, shapes }
}

// Business cards (85 x 55 mm, ten to an A4 sheet) or name badges: one a
// person, or each person's repeated to fill the sheet.
export function cardPages(d: CardsData): string[][][] {
  const per = CARD.cols * CARD.rows
  let all = d.rows.filter(r => (r[0] ?? '').trim())
  // Filling the sheet: each person's card repeated in turn.
  if (d.fill && all.length && all.length < per) { const each = Math.floor(per / all.length); all = all.flatMap(r => Array.from({ length: each }, () => r)) }
  const pages: string[][][] = []
  for (let i = 0; i < Math.max(1, all.length); i += per) pages.push(all.slice(i, i + per))
  return pages
}

// A card's vCard 3.0 (its QR code): the name, organisation, role, phone,
// email, address and website (the address's part that is a web address).
export function cardVCard(d: CardsData, r: string[]): string {
  const esc = (s: string) => s.trim().replace(/\\/g, '\\\\').replace(/[,;]/g, m => '\\' + m)
  const name = (r[0] ?? '').trim(), parts = name.split(/\s+/)
  const bits = d.address.split('·').map(x => x.trim()).filter(Boolean)
  const web = bits.find(b => /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(b)), adr = bits.filter(b => b !== web).join(', ')
  return ['BEGIN:VCARD', 'VERSION:3.0', `N:${esc(parts.length > 1 ? parts[parts.length - 1] : name)};${esc(parts.slice(0, -1).join(' '))};;;`, `FN:${esc(name)}`,
    d.org.trim() && `ORG:${esc(d.org)}`, (r[1] ?? '').trim() && `TITLE:${esc(r[1])}`, (r[2] ?? '').trim() && `TEL;TYPE=WORK,VOICE:${r[2].trim()}`,
    (r[3] ?? '').trim() && `EMAIL;TYPE=INTERNET:${r[3].trim()}`, adr && `ADR;TYPE=WORK:;;${esc(adr)};;;;`, web && `URL:${web}`, 'END:VCARD'].filter(Boolean).join('\n')
}
// The QR code's dark modules (row, column), and how many a side.
export function qrModules(text: string): { n: number; dark: [number, number][] } {
  const q = qrcode(0, 'M')
  q.addData(text || ' ', 'Byte')
  q.make()
  const n = q.getModuleCount(), dark: [number, number][] = []
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) dark.push([r, c])
  return { n, dark }
}
// \qrcode's escapes (a backslash before each special character), a new
// line as \?.
const qrTex = (s: string) => s.replace(/[\\{}#%&$^_~]/g, c => '\\' + c).replace(/\n/g, '\\?')
const QR_MM = 17, LOGO = { w: 20, h: 13 }

function cardsLatex(d: CardsData): string {
  const C = hex(d.color), logo = (d.logo ?? '').trim(), qr = !!d.qr && d.style !== 'badge'
  // Text kept clear of the logo (top right) and the QR code (bottom right).
  const tw = (narrow: boolean) => CARD.w - 12 - (narrow ? QR_MM + 2 : 0)
  return ownPages(A4[0], A4[1], cardPages(d).map(sheet => sheet.flatMap((r, i) => {
    const c = i % CARD.cols, row = Math.floor(i / CARD.cols), x = CARD.left + c * CARD.dx, y = CARD.top + row * CARD.dy
    const corner = `([xshift=${mm(x)},yshift=-${mm(y)}]current page.north west)`
    const out = d.outline ? [`\\draw[gray!35,line width=0.3pt] ${corner} rectangle ++(${mm(CARD.w)},-${mm(CARD.h)});`] : []
    out.push(`\\fill[kOc] ${corner} rectangle ++(${mm(CARD.w)},-2mm);`)
    if (logo) out.push(`\\node[anchor=north east,inner sep=0pt] at ([xshift=${mm(x + CARD.w - 4)},yshift=-${mm(y + 4.5)}]current page.north west) {\\IfFileExists{${logo}}{\\includegraphics[width=${LOGO.w}mm,height=${LOGO.h}mm,keepaspectratio]{${logo}}}{\\fcolorbox{gray!50}{white}{\\makebox[${LOGO.w - 2}mm][c]{\\rule{0pt}{${LOGO.h - 3}mm}\\raisebox{4mm}{\\scriptsize\\color{gray}Logo}}}}};`)
    if (d.style === 'badge') {
      out.push(at(x + 6, y + 14, CARD.w - 12, `\\centering{\\LARGE\\bfseries ${tex(r[0] ?? '')}}\\\\[2mm]{\\large ${tex(r[1] ?? '')}}\\\\[4mm]{\\small\\color{kOc}${tex(d.org)}}`))
    } else {
      out.push(at(x + 6, y + 8, tw(!!logo), `{\\large\\bfseries ${tex(r[0] ?? '')}}\\\\{\\small ${tex(r[1] ?? '')}}`),
        at(x + 6, y + (qr ? 24 : 27), tw(qr), `{\\small\\bfseries\\color{kOc}${tex(d.org)}}\\\\{\\footnotesize ${texLines([r[2] ?? '', r[3] ?? ''].filter(Boolean))}}\\\\{\\scriptsize\\color{gray}${tex(d.address)}}`))
      if (qr) out.push(`\\node[anchor=south east,inner sep=0pt] at ([xshift=${mm(x + CARD.w - 4)},yshift=-${mm(y + CARD.h - 4)}]current page.north west) {\\qrcode[height=${QR_MM}mm]{${qrTex(cardVCard(d, r))}}};`)
    }
    return out
  }))).replace('\\begingroup', `\\begingroup\\definecolor{kOc}{HTML}{${C}}`)
}

function cardsDrawing(d: CardsData): Drawing {
  const C = hex(d.color), W = A4[0] / 10, H = A4[1] / 10, logo = (d.logo ?? '').trim(), qr = !!d.qr && d.style !== 'badge', up = qr ? 0.3 : 0
  const sheet = cardPages(d)[0]
  const shapes: Shape[] = [{ t: 'rect', x: 0, y: 0, w: W, h: H, fill: 'FFFFFF', stroke: 'BBBBBB', lw: 0.5 }]
  for (let i = 0; i < CARD.cols * CARD.rows; i++) {
    const c = i % CARD.cols, row = Math.floor(i / CARD.cols), x = (CARD.left + c * CARD.dx) / 10, top = H - (CARD.top + row * CARD.dy) / 10
    shapes.push({ t: 'rect', x, y: top - CARD.h / 10, w: CARD.w / 10, h: CARD.h / 10, stroke: 'D0D0D0', lw: 0.4 },
      { t: 'rect', x, y: top - 0.2, w: CARD.w / 10, h: 0.2, fill: C })
    const r = sheet[i]
    if (!r) continue
    if (logo) {
      const lx = x + (CARD.w - 4 - LOGO.w) / 10, ly = top - 0.45 - LOGO.h / 10
      // A picture the page can load (a web address); otherwise a box saying where the logo goes.
      if (/^(https?:|data:)/.test(logo)) shapes.push({ t: 'image', x: lx, y: ly, w: LOGO.w / 10, h: LOGO.h / 10, href: logo })
      else shapes.push({ t: 'rect', x: lx, y: ly, w: LOGO.w / 10, h: LOGO.h / 10, fill: 'FFFFFF', stroke: 'BBBBBB', lw: 0.4 }, text(lx + LOGO.w / 20, ly + LOGO.h / 20, 'Logo', { size: 6, color: GREY }))
    }
    if (d.style === 'badge') {
      shapes.push(text(x + CARD.w / 20, top - 2.0, r[0] ?? '', { size: 13, bold: true, color: INK }), text(x + CARD.w / 20, top - 2.9, r[1] ?? '', { size: 9, color: INK }),
        text(x + CARD.w / 20, top - 3.9, d.org, { size: 8, color: C }))
    } else {
      shapes.push(text(x + 0.6, top - 1.1, r[0] ?? '', { anchor: 'west', size: 10, bold: true, color: INK }), text(x + 0.6, top - 1.6, r[1] ?? '', { anchor: 'west', size: 8, color: INK }),
        text(x + 0.6, top - 3.0 + up, d.org, { anchor: 'west', size: 8, bold: true, color: C }),
        text(x + 0.6, top - 3.45 + up, [r[2], r[3]].filter(Boolean).join('  ·  '), { anchor: 'west', size: 6.5, color: INK }),
        text(x + 0.6, top - 3.95 + up, clip(d.address, qr ? 40 : 60), { anchor: 'west', size: 5.5, color: GREY }))
      if (qr) {
        // The QR code's modules as one path, as the PDF's \qrcode draws them.
        const { n, dark } = qrModules(cardVCard(d, r)), s = QR_MM / 10 / n, qx = x + (CARD.w - 4 - QR_MM) / 10, qy = top - (CARD.h - 4) / 10
        shapes.push({ t: 'path', fill: '000000', segs: dark.flatMap(([rr, cc]): PathSeg[] => {
          const px = qx + cc * s, py = qy + (n - rr) * s
          return [['M', px, py], ['L', px + s, py], ['L', px + s, py - s], ['L', px, py - s], ['Z']]
        }) })
      }
    }
  }
  return { w: W, h: H, shapes }
}

// ---- Teaching: teachers' and lecturers' elements ----

const list = (s: string) => s.split(',').map(x => x.trim()).filter(Boolean)
const W_ = (n: number) => '_'.repeat(Math.max(8, n))

function lessonPlanTable(d: LessonPlanData): TableSpec {
  const rows: TableRow[] = [{ cells: ['Learning objectives'], style: 'heading' }, ...lines(d.objectives).map((o, i) => ({ cells: [(d.met ?? []).includes(i) ? '✓' : '☐', o, ''], src: TICK.lesson + i, toggles: [true, false, false] })),
    { cells: ['Activities'], style: 'heading' }, ...d.rows.filter(r => r.some(c => (c ?? '').trim())).map(r => ({ cells: [r[0] ?? '', r[1] ?? '', r[2] ?? ''] })),
    { cells: ['Reflection: what went well, what to change'], style: 'heading' }, { cells: ['', W_(40), ''] }, { cells: ['', W_(40), ''] }]
  return { title: d.title, info: [[d.info], []], cols: [{ align: 'l' }, { align: 'l', width: 9 }, { align: 'l', width: 4.5 }], header: ['Minutes', 'Activity', 'Resources'], rows, color: d.color }
}

function worksheetTable(d: WorksheetData): TableSpec {
  const rows: TableRow[] = []
  d.rows.filter(r => (r[0] ?? '').trim()).forEach((r, i) => {
    rows.push({ cells: [`${i + 1}.`, r[0], has(r[1]) ? `[${num(r[1])}]` : ''] })
    for (let k = 0; k < Math.max(0, Math.min(8, d.lines)); k++) rows.push({ cells: ['', W_(40), ''] })
  })
  const total = d.rows.reduce((t, r) => t + (has(r[1]) ? num(r[1]) : 0), 0)
  return { title: d.title, info: [['Name: ______________________'], [`Date: ____________   Total: ____ / ${total}`]], cols: [{ align: 'l' }, { align: 'l', width: 13 }, { align: 'r' }], rows, color: d.color }
}

// A level's points: its number in brackets ("Good (3)"), else by place
// (the best, first, the most).
export const rubricPoints = (levels: string[], i: number) => { const m = /\((\d+(?:\.\d+)?)\)/.exec(levels[i] ?? ''); return m ? Number(m[1]) : levels.length - i }

// A marking rubric; a click on a level's cell chooses it for the student
// (scores), shown ticked, and the Score column and total appear.
function rubricTable(d: RubricData): TableSpec {
  const lv = list(d.levels).slice(0, 5)
  const sc = (d.scores ?? []).map(v => (typeof v === 'number' && v >= 0 && v < lv.length ? v : null))
  const scored = sc.some(v => v !== null)
  const crit = d.rows.map((r, src) => ({ r, src })).filter(({ r }) => (r[0] ?? '').trim())
  const rows: TableRow[] = crit.map(({ r, src }) => {
    const v = sc[src] ?? null
    const cells = [r[0], ...lv.map((_, i) => (v === i ? `✓ ${r[i + 1] ?? ''}`.trim() : r[i + 1] ?? ''))]
    if (scored) cells.push(v === null ? '' : String(rubricPoints(lv, v)))
    return { cells, src, toggles: [false, ...lv.map(() => true), ...(scored ? [false] : [])], colors: [undefined, ...lv.map((_, i) => (v === i ? GOOD : undefined))], tip: 'Click to choose this level' }
  })
  if (scored) {
    const got = crit.reduce((t, { src }) => t + (sc[src] != null ? rubricPoints(lv, sc[src]!) : 0), 0)
    const max = crit.length * Math.max(...lv.map((_, i) => rubricPoints(lv, i)))
    rows.push({ cells: ['Total', ...lv.map(() => ''), `${got} / ${max}`], style: 'total' })
  }
  return { title: d.title, ...((d.student ?? '').trim() ? { info: [[`Student: ${d.student!.trim()}`], []] as [string[], string[]] } : {}),
    cols: [{ align: 'l', width: 2.8 }, ...lv.map(() => ({ align: 'l' as const, width: scored ? 2.9 : 3.2 })), ...(scored ? [{ align: 'r' as const }] : [])],
    header: ['Criterion', ...lv, ...(scored ? ['Score'] : [])], rows, color: d.color }
}

function gradeBookTable(d: GradeBookData): TableSpec {
  const tasks = list(d.tasks).slice(0, 8), out = list(d.outOf).map(num)
  const total = out.slice(0, tasks.length).reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0)
  const rows: TableRow[] = d.rows.filter(r => (r[0] ?? '').trim()).map(r => {
    const got = tasks.map((_, i) => (has(r[i + 1]) ? num(r[i + 1]) : NaN))
    const sum = got.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0)
    const pct = total ? Math.round(sum / total * 100) : 0
    return { cells: [r[0], ...got.map(g => (Number.isFinite(g) ? String(g) : '')), String(sum), `${pct}%`], colors: [undefined, ...got.map(() => undefined), undefined, pct >= 70 ? GOOD : pct < 50 ? BAD : undefined] }
  })
  const avg = (i: number) => { const v = rows.map(r => num(r.cells[i])).filter(Number.isFinite); return v.length ? (Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10).toString() : '' }
  rows.push({ cells: ['Class average', ...tasks.map((_, i) => avg(i + 1)), avg(tasks.length + 1), ''], style: 'total' })
  return { title: d.title, cols: [{ align: 'l' }, ...tasks.map(() => ({ align: 'r' as const })), { align: 'r' }, { align: 'r' }],
    header: ['Student', ...tasks.map((t, i) => (Number.isFinite(out[i]) ? `${t} (/${out[i]})` : t)), `Total (/${total})`, '%'], rows, color: d.color }
}

function classTimetableTable(d: ClassTimetableData): TableSpec {
  const days = list(d.days).slice(0, 7)
  return { title: d.title, cols: [{ align: 'l' }, ...days.map(() => ({ align: 'c' as const }))], header: ['', ...days],
    rows: d.rows.filter(r => r.some(c => (c ?? '').trim())).map(r => (days.every((_, i) => !(r[i + 1] ?? '').trim()) ? { cells: [r[0]], style: 'heading' as const } : { cells: [r[0], ...days.map((_, i) => r[i + 1] ?? '')] })), color: d.color }
}

function reportCommentsTable(d: ReportCommentsData): TableSpec {
  return { title: d.title, cols: [{ align: 'l' }, { align: 'c' }, { align: 'l', width: 11 }], header: ['Student', 'Grade', 'Comment'],
    rows: d.rows.filter(r => (r[0] ?? '').trim()).map(r => ({ cells: [r[0], r[1] ?? '', r[2] ?? ''] })), color: d.color }
}

function moduleOutlineTable(d: ModuleOutlineData): TableSpec {
  return { title: d.title, info: [[d.info], []], cols: [{ align: 'c' }, { align: 'l', width: 6.5 }, { align: 'l', width: 4.5 }, { align: 'l', width: 3.2 }], header: ['Week', 'Topic', 'Reading', 'Due'],
    rows: d.rows.filter(r => r.some(c => (c ?? '').trim())).map(r => ({ cells: [r[0] ?? '', r[1] ?? '', r[2] ?? '', r[3] ?? ''] })), color: d.color }
}

function assessBriefTable(d: AssessBriefData): TableSpec {
  const rows: TableRow[] = [['Module', d.module], ['Weighting', d.weight], ['Deadline', d.deadline], ['Length', d.length], ['Submission', d.submit]]
    .filter(([, v]) => (v ?? '').trim()).map(([k, v]) => ({ cells: [k, v] }))
  rows.push({ cells: ['Learning outcomes assessed'], style: 'heading' }, ...lines(d.outcomes).map((o, i) => ({ cells: [`LO${i + 1}`, o] })),
    { cells: ['The task'], style: 'heading' }, { cells: ['', d.task] })
  return { title: d.title, cols: [{ align: 'l' }, { align: 'l', width: 12 }], rows, color: d.color }
}

function markSchemeTable(d: MarkSchemeData): TableSpec {
  const rows: TableRow[] = d.rows.filter(r => (r[0] ?? '').trim()).map(r => ({ cells: [r[0], r[1] ?? '', has(r[2]) ? String(num(r[2])) : (r[2] ?? ''), ''] }))
  const total = d.rows.reduce((t, r) => t + (has(r[2]) ? num(r[2]) : 0), 0)
  rows.push({ cells: ['', 'Total', String(total), ''], style: 'total' })
  return { title: d.title, cols: [{ align: 'l' }, { align: 'l', width: 8 }, { align: 'r' }, { align: 'r' }], header: ['Criterion', 'What earns the marks', 'Marks', 'Awarded'], rows, color: d.color }
}

function readingListTable(d: ReadingListData): TableSpec {
  const rows: TableRow[] = []
  let level = ''
  for (const r of d.rows.filter(r => (r[1] ?? '').trim() || (r[2] ?? '').trim())) {
    if ((r[0] ?? '').trim() && r[0] !== level) { level = r[0]; rows.push({ cells: [level], style: 'heading' }) }
    rows.push({ cells: [r[1] ?? '', r[2] ?? '', r[3] ?? ''] })
  }
  return { title: d.title, cols: [{ align: 'l', width: 4.5 }, { align: 'l', width: 8.5 }, { align: 'r' }], header: ['Author', 'Title', 'Year'], rows, color: d.color }
}

// ---- Teaching (2): exam paper, quiz, report cards, timetable from a list ----

// An exam paper: a cover (school, subject, paper, time, the candidate's
// boxes, instructions, total marks), then the numbered questions with
// lines to answer on; with answerKey an ANSWER KEY page after it, each
// question's model answer.
export function examPaperTables(d: ExamPaperData): TableSpec[] {
  const qs = d.rows.filter(r => (r[0] ?? '').trim())
  const total = qs.reduce((t, r) => t + (has(r[1]) ? num(r[1]) : 0), 0)
  const cover: TableSpec = { title: d.school, info: [[d.subject, d.paper], [`Time allowed: ${d.time}`, `Total marks: ${total}`]],
    cols: [{ align: 'l' }, { align: 'l', width: 12 }], rows: [
      { cells: ['Candidate name', W_(40)] }, { cells: ['Candidate number', W_(40)] }, { cells: ['Centre number', W_(40)] },
      { cells: ['Instructions'], style: 'heading' }, ...lines(d.instructions).map(l => ({ cells: ['•', l] })),
      { cells: ['For the examiner\'s use'], style: 'heading' }, { cells: ['Total', `____ / ${total}`] }], color: d.color }
  const rows: TableRow[] = []
  qs.forEach((r, i) => {
    rows.push({ cells: [`${i + 1}.`, r[0], has(r[1]) ? `[${num(r[1])}]` : ''] })
    for (let k = 0; k < Math.max(0, Math.min(8, d.lines)); k++) rows.push({ cells: ['', W_(40), ''] })
  })
  rows.push({ cells: ['', 'Total', String(total)], style: 'total' })
  const paper: TableSpec = { title: `${d.subject} - ${d.paper}`, cols: [{ align: 'l' }, { align: 'l', width: 13 }, { align: 'r' }], rows, note: 'END OF QUESTIONS', color: d.color }
  if (!d.answerKey) return [cover, paper]
  const key: TableSpec = { title: `ANSWER KEY - ${d.subject}`, info: [[d.paper], []], cols: [{ align: 'l' }, { align: 'l', width: 6.5 }, { align: 'l', width: 6.5 }, { align: 'r' }],
    header: ['', 'Question', 'Model answer', 'Marks'], rows: [...qs.map((r, i) => ({ cells: [`${i + 1}.`, r[0], r[2] ?? '', has(r[1]) ? String(num(r[1])) : ''] })),
      { cells: ['', 'Total', '', String(total)], style: 'total' as const }], color: d.color }
  return [cover, paper, key]
}

// Each table on its own page (the cover, the questions, the key).
const pagesOf = (ts: TableSpec[]) => ts.map(tableLatex).join('\n\\clearpage\n')

// A quiz: multiple choice (A-D, a circle each), true or false, and
// matching (the right-hand column shuffled the same way each time, a box
// for the letter). The teacher's copy ticks the answers.
const QUIZ_TYPES = ['Multiple choice', 'True-false', 'Matching'] as const
export { QUIZ_TYPES }
const quizType = (s: string) => { const t = (s ?? '').toLowerCase(); return t.startsWith('t') ? 'tf' : t.startsWith('ma') ? 'match' : 'mc' }
const strHash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.codePointAt(0)!) >>> 0; return h }
// Which of the options the answer means: a letter (B), or the option's text.
const answerIndex = (ans: string, opts: string[]) => {
  const a = (ans ?? '').trim()
  if (/^[A-Ha-h]$/.test(a)) return a.toUpperCase().charCodeAt(0) - 65
  return opts.findIndex(o => o.toLowerCase() === a.toLowerCase())
}
export function quizTable(d: QuizData): TableSpec {
  const rows: TableRow[] = []
  let marks = 0
  d.rows.filter(r => (r[1] ?? '').trim()).forEach((r, i) => {
    const type = quizType(r[0]), opts = (r[2] ?? '').split('|').map(x => x.trim()).filter(Boolean)
    rows.push({ cells: [`${i + 1}.`, r[1], ''] })
    if (type === 'mc' || type === 'tf') {
      const os = type === 'tf' ? ['True', 'False'] : opts.slice(0, 6)
      const right = answerIndex(r[3], os)
      marks++
      const L = (k: number) => (type === 'tf' ? '' : `${String.fromCharCode(65 + k)}  `)
      os.forEach((o, k) => rows.push({ cells: ['', `${d.teacher && k === right ? '✓' : '○'}  ${L(k)}${o}`, ''], colors: [undefined, d.teacher && k === right ? GOOD : undefined] }))
    } else {
      const pairs = opts.map(p => { const [a, ...b] = p.split('='); return [a.trim(), b.join('=').trim()] }).filter(p => p[0] || p[1])
      const order = pairs.map((_, k) => k).sort((a, b) => strHash(pairs[a][1] + a) - strHash(pairs[b][1] + b))
      // A shuffle that leaves a pair in its own row is turned one along.
      if (order.length > 1 && order.every((v, k) => v === k)) order.push(order.shift()!)
      marks += pairs.length
      pairs.forEach((p, k) => {
        const letter = String.fromCharCode(65 + order.indexOf(k))
        rows.push({ cells: ['', `(${k + 1}) ${p[0]}   ${d.teacher ? `✓ ${letter}` : '☐'}`, `${String.fromCharCode(65 + k)}  ${pairs[order[k]][1]}`],
          colors: [undefined, d.teacher ? GOOD : undefined] })
      })
    }
  })
  return { title: d.title + (d.teacher ? ' - teacher\'s copy' : ''), info: [['Name: ________________'], [`Score: ____ / ${marks}`]],
    cols: [{ align: 'l' }, { align: 'l', width: 8.5 }, { align: 'l', width: 5.5 }], rows, color: d.color }
}

// Report cards: each student's results (rows with an empty name belong to
// the student above), a card each.
export function reportCards(d: ReportCardsData): TableSpec[] {
  const studs: { name: string; rows: string[][] }[] = []
  for (const r of d.rows) {
    if ((r[0] ?? '').trim()) studs.push({ name: r[0].trim(), rows: [] })
    if (studs.length && ((r[1] ?? '').trim() || (r[2] ?? '').trim() || (r[3] ?? '').trim())) studs[studs.length - 1].rows.push(r)
  }
  const sig = list(d.signatures).map(s => `${s}: ____________________   Date: __________`).join('\n')
  return studs.map(s => ({ title: `${d.school} - Report card`, info: [[s.name], [d.term]] as [string[], string[]],
    cols: [{ align: 'l' as const }, { align: 'c' as const }, { align: 'l' as const, width: 9.5 }], header: ['Subject', 'Result', 'Comment'],
    rows: s.rows.map(r => ({ cells: [r[1] ?? '', r[2] ?? '', r[3] ?? ''] })), note: sig || undefined, color: d.color }))
}
function reportCardsLatex(d: ReportCardsData): string {
  const cards = reportCards(d)
  return d.perPage ? `\\clearpage\n${pagesOf(cards)}\n\\clearpage` : cards.map(tableLatex).join('\n\\bigskip\n')
}

// A timetable worked out from its sessions: each placed in turn (the
// longest first) on the day that has the fewest periods taken and none of
// the same module yet, at the first periods where its class, teacher and
// room are all free. The same list always gives the same timetable.
export interface Placed { row: number; day: number; period: number; len: number }
export function autoTimetable(d: AutoTimetableData): { placed: Placed[]; unplaced: number[] } {
  const days = list(d.days).slice(0, 7).length || 5, P = Math.max(1, Math.min(12, Math.round(d.periods) || 6))
  const busy = new Set<string>()
  const key = (kind: string, name: string, day: number, p: number) => `${kind}|${name.trim().toLowerCase()}|${day}|${p}`
  const sessions: { row: number; len: number }[] = []
  d.rows.forEach((r, i) => {
    if (!(r[0] ?? '').trim()) return
    const n = Math.max(0, Math.min(10, Math.round(num(r[3])) || 1)), len = Math.max(1, Math.min(P, Math.round(num(r[4])) || 1))
    for (let k = 0; k < n; k++) sessions.push({ row: i, len })
  })
  sessions.sort((a, b) => b.len - a.len || a.row - b.row)
  const placed: Placed[] = [], unplaced: number[] = [], load = Array(days).fill(0), used = Array.from({ length: days }, () => Array(P).fill(0))
  for (const s of sessions) {
    const r = d.rows[s.row]
    const res = [['c', r[0] ?? ''], ['t', r[1] ?? ''], ['r', r[2] ?? '']].filter(([, n]) => n.trim())
    // Each free place scored: a day that already has this module, a busy
    // day, periods already taken by others, later in the day - the lowest
    // wins, the first of equals (so always the same).
    let best: { day: number; p: number; score: number } | null = null
    for (let day = 0; day < days; day++) {
      const same = placed.some(p => p.row === s.row && p.day === day)
      for (let p = 0; p + s.len <= P; p++) {
        const span = Array.from({ length: s.len }, (_, k) => p + k)
        if (span.some(q => res.some(([k, n]) => busy.has(key(k, n, day, q))))) continue
        const score = (same ? 1000 : 0) + load[day] * 3 + span.reduce((t, q) => t + used[day][q] * 10, 0) + p
        if (!best || score < best.score) best = { day, p, score }
      }
    }
    const done = !!best
    if (best) {
      for (let q = best.p; q < best.p + s.len; q++) { res.forEach(([k, n]) => busy.add(key(k, n, best!.day, q))); used[best.day][q]++ }
      placed.push({ row: s.row, day: best.day, period: best.p, len: s.len }); load[best.day] += s.len
    }
    if (!done) unplaced.push(s.row)
  }
  return { placed, unplaced }
}
function autoTimetableTable(d: AutoTimetableData): TableSpec {
  const days = list(d.days).slice(0, 7), P = Math.max(1, Math.min(12, Math.round(d.periods) || 6)), times = list(d.times)
  const { placed, unplaced } = autoTimetable(d)
  const grid = Array.from({ length: P }, () => days.map(() => [] as string[]))
  for (const p of placed) {
    const r = d.rows[p.row]
    for (let k = 0; k < p.len; k++) grid[p.period + k][p.day].push(`${r[0]}${k ? ' (cont.)' : ''} · ${[r[1], r[2]].filter(x => (x ?? '').trim()).join(', ')}`)
  }
  const miss = [...new Set(unplaced)].map(i => `${d.rows[i][0]} (${unplaced.filter(x => x === i).length})`)
  return { title: d.title, cols: [{ align: 'l' }, ...days.map(() => ({ align: 'l' as const, width: 2.9 }))], header: ['', ...days],
    rows: grid.map((g, p) => ({ cells: [`${p + 1}  ${times[p] ?? ''}`.trim(), ...g.map(c => c.join('; '))] })),
    note: miss.length ? `Could not be placed without a clash: ${miss.join(', ')}.` : 'Every session placed: no teacher, room or class twice in one period.', color: d.color }
}

// A module outline's weeks as a Gantt chart: a bar for each week's topic,
// a diamond where something is due.
export function moduleGantt(d: ModuleOutlineData): Drawing {
  const rows = d.rows.filter(r => (r[1] ?? '').trim() || (r[3] ?? '').trim())
  const C = hex(d.color), n = Math.max(1, rows.length), LW = 6, W = 16, cw = (W - LW) / n, rh = 0.55, H = (n + 1) * rh + 0.3
  const shapes: Shape[] = []
  rows.forEach((_, i) => { if (i % 2 === 0) shapes.push({ t: 'rect', x: LW + i * cw, y: 0.3, w: cw, h: H - 0.55, fill: 'F4F6F9' }) })
  rows.forEach((r, i) => shapes.push(text(LW + i * cw + cw / 2, H - 0.25, (r[0] ?? '').trim() || String(i + 1), { size: 7.5, bold: true, color: GREY })))
  rows.forEach((r, i) => {
    const y = H - 0.55 - (i + 1) * rh + rh / 2
    shapes.push(text(LW - 0.15, y, clip(r[1] || r[3] || '', 38), { anchor: 'east', size: 7.5, color: INK }))
    if ((r[1] ?? '').trim()) shapes.push({ t: 'rect', x: LW + i * cw + 0.06, y: y - 0.16, w: cw - 0.12, h: 0.32, fill: C, r: 0.06 })
    if ((r[3] ?? '').trim()) {
      const x = LW + (i + 1) * cw, s = 0.2
      shapes.push({ t: 'poly', pts: [[x, y + s], [x + s, y], [x, y - s], [x - s, y]], fill: 'E65100' },
        text(x + 0.3 > W - 2 ? x - 0.3 - cw + 0.1 : x + 0.3, y, clip(r[3], 26), { anchor: x + 0.3 > W - 2 ? 'east' : 'west', size: 6.5, color: 'E65100' }))
    }
  })
  shapes.push({ t: 'line', pts: [[LW, 0.3], [W, 0.3]], stroke: 'BBBBBB', lw: 0.5 }, text(LW, 0.05, 'Week', { anchor: 'west', size: 6, color: GREY }),
    { t: 'poly', pts: [[LW + 1.2, 0.17], [LW + 1.32, 0.05], [LW + 1.2, -0.07], [LW + 1.08, 0.05]], fill: 'E65100' }, text(LW + 1.4, 0.05, 'due', { anchor: 'west', size: 6, color: GREY }))
  return { w: W, h: H, shapes }
}

// Infographic tiles: a coloured icon (fontawesome5), a big number, a caption.
// [fontawesome5 name, what it shows, the character the editor draws].
export const INFO_ICONS: [string, string, string][] = [
  ['users', 'People', '👥'], ['user', 'Person', '👤'], ['graduation-cap', 'Education', '🎓'], ['book', 'Book', '📖'], ['star', 'Star', '★'],
  ['heart', 'Heart', '♥'], ['globe', 'World', '🌐'], ['flask', 'Science', '⚗'], ['atom', 'Physics', '⚛'], ['chart-line', 'Growth', '📈'],
  ['chart-bar', 'Chart', '📊'], ['clock', 'Time', '🕒'], ['check-circle', 'Done', '✅'], ['trophy', 'Award', '🏆'], ['lightbulb', 'Idea', '💡'],
  ['home', 'Home', '⌂'], ['briefcase', 'Work', '💼'], ['phone', 'Phone', '☎'], ['envelope', 'Mail', '✉'], ['cog', 'Settings', '⚙'],
  ['leaf', 'Nature', '🌿'], ['pound-sign', 'Money', '£'], ['laptop', 'Computer', '💻'], ['calendar-alt', 'Calendar', '📅'],
]
export function infographicDrawing(d: InfographicData): Drawing {
  const C = hex(d.color), tiles = d.rows.filter(r => r.some(c => (c ?? '').trim()))
  const cols = Math.max(2, Math.min(4, Math.round(d.cols) || 3)), nr = Math.max(1, Math.ceil(tiles.length / cols))
  const W = 16, gap = 0.35, tw = (W - gap * (cols - 1)) / cols, th = 3.4, top = d.title.trim() ? 0.9 : 0, H = nr * th + (nr - 1) * gap + top
  const shapes: Shape[] = []
  if (top) shapes.push(text(W / 2, H - 0.35, d.title, { size: 13, bold: true, color: C }))
  tiles.forEach((r, i) => {
    const c = i % cols, row = Math.floor(i / cols), x = c * (tw + gap), y = H - top - (row + 1) * th - row * gap
    const name = (r[0] ?? '').trim(), ic = INFO_ICONS.find(k => k[0] === name)
    shapes.push({ t: 'rect', x, y, w: tw, h: th, fill: 'F5F7FA', stroke: 'DDE3EA', lw: 0.5, r: 0.2 },
      { t: 'circle', x: x + tw / 2, y: y + th - 0.85, r: 0.55, fill: C })
    if (name) shapes.push(text(x + tw / 2, y + th - 0.85, ic?.[2] ?? '●', { pt: 13, color: 'FFFFFF', tex: `\\faIcon{${name.replace(/[^a-z0-9-]/gi, '')}}` }))
    shapes.push(text(x + tw / 2, y + 1.35, r[1] ?? '', { pt: 20, bold: true, color: C }),
      text(x + tw / 2, y + 0.5, clip(r[2] ?? '', 34), { size: 8.5, color: INK }))
  })
  return { w: W, h: H, shapes }
}

// The boxes ticked on the page (TableRow.src): which element row a click
// was on, the ranges keeping each kind of row apart.
const TICK = { priority: 0, habit: 100, goal: 200, day: 300, lesson: 400 }
const flip = <T,>(list: T[] | undefined, v: T): T[] => { const l = [...(list ?? [])]; const i = l.indexOf(v); if (i >= 0) l.splice(i, 1); else l.push(v); return l }

// A box clicked on the page: the element's data changed as a tick does
// (true when it was one of its boxes).
export function officeToggle(kind: string, d: Record<string, any>, src: number, col: number): boolean {
  switch (kind) {
    case 'attendance': { const r = d.rows?.[src]; if (!r) return false; while (r.length <= col) r.push(''); r[col] = nextAttendMark(r[col]); return true }
    case 'lessonplan': d.met = flip(d.met, src - TICK.lesson); return true
    case 'rubric': {
      // The level clicked chosen for the criterion; clicked again, none.
      if (!d.rows?.[src] || col < 1) return false
      const sc: (number | null)[] = [...(d.scores ?? [])]
      while (sc.length <= src) sc.push(null)
      sc[src] = sc[src] === col - 1 ? null : col - 1
      if (sc.some(v => v !== null)) d.scores = sc; else delete d.scores
      return true
    }
    case 'dayjournal':
      if (src >= TICK.habit) { const h = (d.habits as string).split(',').map(x => x.trim()).filter(Boolean)[src - TICK.habit]; if (h) d.habitsDone = flip(d.habitsDone, h) } else d.done = flip(d.done, src - TICK.priority)
      return true
    case 'weekjournal':
      d.ticks = flip(d.ticks, src >= TICK.day ? `${src - TICK.day}:${col - 2}` : `goal:${src - TICK.goal}`); return true
  }
  return false
}

// An attendance mark, in the order a click goes through them.
export const ATTEND_MARKS = ['', '✓', 'A', 'L']
export function nextAttendMark(v: string): string { const i = ATTEND_MARKS.indexOf((v ?? '').trim()); return ATTEND_MARKS[(i + 1) % ATTEND_MARKS.length] }
function attendanceTable(d: AttendanceData): TableSpec {
  const ss = list(d.sessions).slice(0, 12)
  return { title: d.title, cols: [{ align: 'l' }, ...ss.map(() => ({ align: 'c' as const }))], header: ['Student', ...ss],
    rows: d.rows.flatMap((r, src) => ((r[0] ?? '').trim() ? [{
      cells: [r[0], ...ss.map((_, i) => ATTEND_MARKS.includes((r[i + 1] ?? '').trim()) && (r[i + 1] ?? '').trim() ? (r[i + 1] ?? '').trim() : '☐')],
      colors: [undefined, ...ss.map((_, i) => ({ A: BAD, L: 'E65100' } as Record<string, string>)[(r[i + 1] ?? '').trim()])],
      src, toggles: [false, ...ss.map(() => true)],
    }] : [])), note: 'Key: ✓ present, A absent, L late.', color: d.color }
}

// A seating plan: desks in rows and columns of pairs, the board at the
// front, a name on each desk.
function seatingDrawing(d: SeatingData): Drawing {
  const C = hex(d.color), cols = Math.max(1, Math.min(6, Math.round(d.cols))), rowsN = Math.max(1, Math.min(8, Math.round(d.rowsN)))
  const names = list(d.names)
  const dw = 4.4, dh = 1.3, gx = 0.8, gy = 0.7, W = cols * dw + (cols - 1) * gx, H = rowsN * dh + (rowsN - 1) * gy + 2.4
  const shapes: Shape[] = [{ t: 'rect', x: W * 0.2, y: H - 0.6, w: W * 0.6, h: 0.45, fill: C }, text(W / 2, H - 0.38, 'Board', { size: 8, bold: true, color: 'FFFFFF' })]
  let k = 0
  for (let r = 0; r < rowsN; r++) for (let c = 0; c < cols; c++) {
    const x = c * (dw + gx), y = H - 1.6 - (r + 1) * dh - r * gy
    shapes.push({ t: 'rect', x, y, w: dw, h: dh, fill: 'F7F9FC', stroke: '888888', lw: 0.5, r: 0.1 }, { t: 'line', pts: [[x + dw / 2, y], [x + dw / 2, y + dh]], stroke: 'BBBBBB', lw: 0.4 })
    for (const half of [0, 1]) shapes.push(text(x + dw / 4 + half * dw / 2, y + dh / 2, clip(names[k++] ?? '', 12), { size: 8, color: INK }))
  }
  shapes.push(text(W / 2, 0.15, d.title, { size: 9, bold: true, color: C }))
  return { w: W, h: H, shapes }
}

// ---- Memo, purchase order, price list, tickets, rota, journals ----

// A memo or fax cover: its heading block (To, From, CC, Date, Subject),
// the memo's text following it in the document.
function memoTable(d: MemoData): TableSpec {
  const rows: TableRow[] = [['To', d.to], ['From', d.from], ['CC', d.cc], ['Date', d.date], ...(d.kind === 'Fax' ? [['Pages', d.pages]] : []), ['Subject', d.subject]]
    .filter(([, v]) => (v ?? '').trim()).map(([k, v]) => ({ cells: [k, v], style: k === 'Subject' ? 'subtotal' : 'normal' }))
  return { title: d.urgent ? `${d.kind.toUpperCase()} - URGENT` : d.kind.toUpperCase(), cols: [{ align: 'l' }, { align: 'l', width: 12 }], rows, color: d.color }
}

// A purchase order: what is bought from whom, the invoice's totals.
function purchaseTable(d: PurchaseData): TableSpec {
  const t = invoiceTable({ from: d.deliver, to: d.supplier, number: d.number, date: d.date, due: '', currency: d.currency, vat: d.vat, notes: '', color: d.color,
    rows: d.rows.map(r => [[r[0], r[1]].filter(x => (x ?? '').trim()).join(' - '), r[2] ?? '', r[3] ?? '']) } as unknown as InvoiceData)
  return {
    ...t, title: `Purchase order ${d.number}`,
    info: [lines(d.supplier).length ? ['Supplier', ...lines(d.supplier)] : [], ['Deliver to', ...lines(d.deliver), `Order date: ${d.date}`, ...(d.needed ? [`Needed by: ${d.needed}`] : [])]],
    note: [d.notes, 'Authorised by: ______________________   Date: ____________'].filter(Boolean).join('\n'),
  }
}

// A price list or catalogue: categories as headings, each item's code,
// name, description and price.
function priceListTable(d: PriceListData): TableSpec {
  const rows: TableRow[] = d.rows.filter(r => r.some(c => (c ?? '').trim())).map(r => (r.slice(1).every(c => !(c ?? '').trim())
    ? { cells: [r[0] ?? ''], style: 'heading' as const }
    : { cells: [r[0] ?? '', r[1] ?? '', r[2] ?? '', has(r[3]) ? money(num(r[3]), d.currency, 2, false) : (r[3] ?? '')] }))
  return { title: d.title, cols: [{ align: 'l' }, { align: 'l' }, { align: 'l', width: 7 }, { align: 'r' }], header: ['Code', 'Item', 'Description', 'Price'], rows, note: d.note || undefined, color: d.color }
}

// A rota: each person's shift a day, each shift in its own colour.
const SHIFT_COLOURS = ['1F6FB5', 'E65100', '6A1B9A', '2E7D32', 'C62828', '00838F']
export function rotaDays(d: RotaData): string[] { return d.days.split(',').map(x => x.trim()).filter(Boolean).slice(0, 10) }
function rotaTable(d: RotaData): TableSpec {
  const days = rotaDays(d)
  const codes = [...new Set(d.rows.flatMap(r => r.slice(1, days.length + 1)).map(c => (c ?? '').trim()).filter(c => c && c !== '-'))]
  const colour = (c: string) => (c && c !== '-' ? SHIFT_COLOURS[codes.indexOf(c) % SHIFT_COLOURS.length] : GREY)
  const rows: TableRow[] = d.rows.filter(r => (r[0] ?? '').trim()).map(r => {
    const cells = [r[0], ...days.map((_, i) => (r[i + 1] ?? '').trim())]
    return { cells, colors: cells.map((c, i) => (i ? colour(c) : undefined)) }
  })
  return { title: d.title, cols: [{ align: 'l' }, ...days.map(() => ({ align: 'c' as const }))], header: ['', ...days], rows, note: d.key ? `Key: ${d.key}` : undefined, color: d.color }
}

// A day's journal page: the top priorities to tick, the day hour by hour,
// the habits to tick and room for notes.
function dayJournalTable(d: DayJournalData): TableSpec {
  const rows: TableRow[] = [{ cells: ['Top priorities'], style: 'heading' }]
  // Each priority's text when typed in, a line to write on otherwise.
  const todo = (d.todo ?? []).map(x => x.trim())
  for (let i = 0; i < Math.max(1, Math.min(8, d.priorities, Math.max(d.priorities, todo.filter(Boolean).length))); i++) rows.push({ cells: [(d.done ?? []).includes(i) ? '✓' : '☐', todo[i] || '_'.repeat(60)], src: TICK.priority + i, toggles: [true, false] })
  rows.push({ cells: ['Schedule'], style: 'heading' })
  const a = Math.max(0, Math.min(23, Math.round(d.start))), b = Math.max(a + 1, Math.min(24, Math.round(d.end)))
  const notes = new Map((d.hours ?? []).map(([h, n]) => [Number.parseInt(h, 10), (n ?? '').trim()]))
  for (let h = a; h < b; h++) {
    const n = notes.get(h)
    rows.push({ cells: [`${String(h).padStart(2, '0')}:00`, n || '_'.repeat(60)], style: n ? 'normal' : 'muted' })
  }
  const habits = d.habits.split(',').map(x => x.trim()).filter(Boolean)
  // Each habit a box of its own to tick.
  if (habits.length) { rows.push({ cells: ['Habits'], style: 'heading' }); habits.forEach((x, i) => rows.push({ cells: [(d.habitsDone ?? []).includes(x) ? '✓' : '☐', x], src: TICK.habit + i, toggles: [true, false] })) }
  rows.push({ cells: ['Notes and gratitude'], style: 'heading' })
  const nl = lines(d.notes ?? '')
  for (const l of nl) rows.push({ cells: ['', l] })
  for (let i = nl.length; i < 2; i++) rows.push({ cells: ['', '_'.repeat(60)] })
  return { title: d.date, cols: [{ align: 'l' }, { align: 'l', width: 13.5 }], rows, color: d.color }
}

// A week's journal page: the goals, each day's plans with its habits to tick.
function weekJournalTable(d: WeekJournalData): TableSpec {
  const habits = d.habits.split(',').map(x => x.trim()).filter(Boolean).slice(0, 5)
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  const rows: TableRow[] = []
  const ticked = new Set(d.ticks ?? [])
  for (let i = 0; i < Math.max(0, Math.min(6, d.goals)); i++) rows.push({ cells: [i ? '' : 'Goals', `${ticked.has(`goal:${i}`) ? '✓' : '☐'} ${'_'.repeat(34)}`, ...habits.map(() => '')], src: TICK.goal + i, toggles: [false, true, ...habits.map(() => false)] })
  days.forEach((day, di) => rows.push({ cells: [day, '_'.repeat(38), ...habits.map((_, h) => (ticked.has(`${di}:${h}`) ? '✓' : '☐'))], src: TICK.day + di, toggles: [false, false, ...habits.map(() => true)] }))
  rows.push({ cells: ['Review', '_'.repeat(38), ...habits.map(() => '')], style: 'muted' })
  return { title: d.week, cols: [{ align: 'l' }, { align: 'l', width: 8.5 }, ...habits.map(() => ({ align: 'c' as const }))], header: ['', 'Plans', ...habits], rows, color: d.color }
}

// Tickets, ten to an A4 sheet (95 x 54 mm), each with a stub to tear off
// and the same number on both: a concert's, or a raffle's with the
// buyer's name and phone on the stub.
const TICKET = { cols: 2, rows: 5, w: 95, h: 54, left: 10, top: 13.5, stub: 30 }
export const ticketNumbers = (d: TicketsData): number[] => Array.from({ length: Math.max(1, Math.min(500, Math.round(d.count))) }, (_, i) => Math.round(d.first) + i)
const ticketNo = (n: number) => `No. ${String(n).padStart(3, '0')}`
function ticketsLatex(d: TicketsData): string {
  const per = TICKET.cols * TICKET.rows, nums = ticketNumbers(d), pages: string[][] = []
  for (let p = 0; p < nums.length; p += per) {
    pages.push(nums.slice(p, p + per).flatMap((n, i) => {
      const c = i % TICKET.cols, r = Math.floor(i / TICKET.cols), x = TICKET.left + c * TICKET.w, y = TICKET.top + r * TICKET.h
      const corner = `([xshift=${mm(x)},yshift=-${mm(y)}]current page.north west)`
      const stub = d.style === 'raffle'
        ? `{\\bfseries\\color{kOt}${ticketNo(n)}}\\\\[2mm]{\\scriptsize Name\\\\[3mm]\\rule{24mm}{0.3pt}\\\\[1mm]Phone\\\\[3mm]\\rule{24mm}{0.3pt}}`
        : `{\\bfseries\\color{kOt}${ticketNo(n)}}\\\\[2mm]{\\scriptsize ${tex(d.event)}\\\\${tex(d.price)}}`
      const main = d.style === 'raffle'
        ? `{\\large\\bfseries\\color{kOt}${tex(d.event)}}\\\\[1mm]{\\small Raffle ticket ${ticketNo(n)}}\\\\[2mm]{\\footnotesize Draw: ${tex(d.when)}\\\\${tex(d.where)}}\\\\[2mm]{\\bfseries ${tex(d.price)}}`
        : `{\\large\\bfseries\\color{kOt}${tex(d.event)}}\\\\[2mm]{\\footnotesize ${tex(d.when)}\\\\${tex(d.where)}}\\\\[2mm]{\\bfseries ${tex(d.price)}}\\hfill{\\small ${ticketNo(n)}}`
      return [`\\draw[gray!45,line width=0.3pt] ${corner} rectangle ++(${mm(TICKET.w)},-${mm(TICKET.h)});`,
        `\\fill[kOt] ${corner} rectangle ++(${mm(TICKET.w)},-2mm);`,
        `\\draw[gray!70,dashed,line width=0.4pt] ([xshift=${mm(x + TICKET.stub)},yshift=-${mm(y + 2)}]current page.north west) -- ++(0,-${mm(TICKET.h - 2)});`,
        at(x + 3, y + 6, TICKET.stub - 5, stub), at(x + TICKET.stub + 4, y + 7, TICKET.w - TICKET.stub - 8, main)]
    }))
  }
  return ownPages(A4[0], A4[1], pages).replace('\\begingroup', `\\begingroup\\definecolor{kOt}{HTML}{${hex(d.color)}}`)
}
function ticketsDrawing(d: TicketsData): Drawing {
  const C = hex(d.color), W = A4[0] / 10, H = A4[1] / 10
  const nums = ticketNumbers(d)
  const shapes: Shape[] = [{ t: 'rect', x: 0, y: 0, w: W, h: H, fill: 'FFFFFF', stroke: 'BBBBBB', lw: 0.5 }]
  for (let i = 0; i < TICKET.cols * TICKET.rows; i++) {
    const n = nums[i]
    if (n === undefined) break
    const c = i % TICKET.cols, r = Math.floor(i / TICKET.cols), x = (TICKET.left + c * TICKET.w) / 10, top = H - (TICKET.top + r * TICKET.h) / 10
    const sx = x + TICKET.stub / 10
    shapes.push({ t: 'rect', x, y: top - TICKET.h / 10, w: TICKET.w / 10, h: TICKET.h / 10, stroke: 'C8C8C8', lw: 0.4 },
      { t: 'rect', x, y: top - 0.2, w: TICKET.w / 10, h: 0.2, fill: C },
      { t: 'line', pts: [[sx, top - 0.2], [sx, top - TICKET.h / 10]], stroke: '999999', lw: 0.4, dash: true } as Shape,
      text(x + 0.3, top - 0.8, ticketNo(n), { anchor: 'west', size: 8, bold: true, color: C }),
      text(x + 0.3, top - 1.3, d.style === 'raffle' ? 'Name ______' : clip(d.event, 16), { anchor: 'west', size: 5.5, color: GREY }),
      text(sx + 0.4, top - 0.9, clip(d.event, 30), { anchor: 'west', size: 10, bold: true, color: C }),
      text(sx + 0.4, top - 1.6, d.style === 'raffle' ? `Raffle ticket ${ticketNo(n)}` : clip(d.when, 44), { anchor: 'west', size: 6.5, color: INK }),
      text(sx + 0.4, top - 2.1, clip(d.style === 'raffle' ? `Draw: ${d.when}` : d.where, 44), { anchor: 'west', size: 6.5, color: INK }),
      text(sx + 0.4, top - 3.2, d.price, { anchor: 'west', size: 9, bold: true, color: INK }))
  }
  return { w: W, h: H, shapes }
}

// The mail merge: the recipients, and a mark where the merged part of the
// document begins (serializer.ts repeats what follows it for each one).
export const MERGE_MARK = '%kTeX-mail-merge\n'
export const mergeFields = (d: MailMergeData) => d.fields.split(',').map(f => f.trim()).filter(Boolean)
export const mergeRows = (d: MailMergeData) => d.rows.filter(r => r.some(c => (c ?? '').trim()))

function mailMergeDrawing(d: MailMergeData): Drawing {
  const C = hex(d.color), f = mergeFields(d), rows = mergeRows(d), W = 16
  const shown = rows.slice(0, 4)
  const H = 1.6 + shown.length * 0.45 + (rows.length > shown.length ? 0.45 : 0)
  const shapes: Shape[] = [{ t: 'rect', x: 0, y: 0, w: W, h: H, fill: 'F7FAFE', stroke: C, lw: 0.8, r: 0.15 },
    text(0.35, H - 0.45, `Mail merge: ${rows.length} recipient${rows.length === 1 ? '' : 's'}`, { anchor: 'west', size: 10, bold: true, color: C }),
    text(0.35, H - 0.95, `Everything after this prints once for each, ${d.newpage ? 'each on a new page' : 'one after another'}. Fields: ${f.map(x => `{{${x}}}`).join(' ')}`, { anchor: 'west', size: 7.5, color: GREY })]
  shown.forEach((r, i) => shapes.push(text(0.35, H - 1.45 - i * 0.45, clip(r.map(c => (c ?? '').replace(/\s*\|\s*/g, ', ')).filter(Boolean).join('  ·  '), 110), { anchor: 'west', size: 8, color: INK })))
  if (rows.length > shown.length) shapes.push(text(0.35, H - 1.45 - shown.length * 0.45, `… and ${rows.length - shown.length} more`, { anchor: 'west', size: 8, color: GREY }))
  return { w: W, h: H, shapes }
}

// A line of contact details, each after its icon (Font Awesome): phone,
// email, website, address, LinkedIn. The editor shows a picture of it.
const CONTACT_ICONS: [keyof ContactLineData, string, string][] = [
  ['phone', '\\faPhone', '☎'], ['email', '\\faEnvelope', '✉'], ['web', '\\faGlobe', '⊕'], ['address', '\\faMapMarker*', '⌖'], ['linkedin', '\\faLinkedin', 'in'],
]
const contactItems = (d: ContactLineData) => CONTACT_ICONS.filter(([k]) => String(d[k] ?? '').trim())

function contactLatex(d: ContactLineData): string {
  const items = contactItems(d).map(([k, icon]) => `\\mbox{{\\color{kO}${icon}}\\,${tex(String(d[k]))}}`)
  const align = d.align === 'left' ? '\\raggedright' : d.align === 'right' ? '\\raggedleft' : '\\centering'
  return `\\begingroup\\definecolor{kO}{HTML}{${hex(d.color)}}\\par\\smallskip\\noindent{${align}\\small ${items.join('\\quad\n')}\\par}\\smallskip\\endgroup`
}

function contactDrawing(d: ContactLineData): Drawing {
  const C = hex(d.color), W = 16, items = contactItems(d)
  const widths = items.map(([k]) => 0.55 + String(d[k]).length * 0.165)
  const total = widths.reduce((a, b) => a + b, 0) + Math.max(0, items.length - 1) * 0.5
  let x = d.align === 'left' ? 0 : d.align === 'right' ? W - total : (W - total) / 2
  const shapes: Shape[] = []
  items.forEach(([k, , glyph], i) => {
    shapes.push(text(x, 0.3, glyph, { anchor: 'west', size: 9, bold: true, color: C }), text(x + 0.45, 0.3, String(d[k]), { anchor: 'west', size: 8.5, color: INK }))
    x += widths[i] + 0.5
  })
  return { w: W, h: 0.6, shapes }
}

// ------------------------------------------------------------ book
// Established packages, as their manuals use them: epigraph, verse, etoc,
// endnotes. The page shows a picture of what they print.

// A CV's section, written as curve's rubric: \entry*[when] then the text
// (curve sets each entry's key in the margin column, a bullet before the
// text). Other classes get a stand-in rubric of the same look (officeDefs).
const cvRows = (d: CvSectionData) => (d.rows ?? []).map(r => [0, 1, 2].map(i => String(r[i] ?? '').trim())).filter(r => r.some(Boolean))

function cvSectionLatex(d: CvSectionData): string {
  const entries = cvRows(d).map(([when, what, more]) => {
    const key = tex(when).replace(/–/g, '--').replace(/—/g, '---').replace(/[[\]]/g, c => `{${c}}`)
    const text = [what && `\\textbf{${tex(what)}}`, more && tex(more)].filter(Boolean).join(', ')
    return `\\entry*[${key}] ${text}`
  })
  return `\\begin{rubric}{${tex(d.title.trim())}}\n${(entries.length ? entries : ['\\entry*[]~']).join('\n')}\n\\end{rubric}`
}

// For the Word export: the heading, then a row an entry.
function cvSectionTable(d: CvSectionData): TableSpec {
  return {
    title: d.title.trim(), color: '333333', cols: [{ align: 'l' }, { align: 'l', width: 12 }],
    rows: cvRows(d).map(([when, what, more]) => ({ cells: [when, [what, more].filter(Boolean).join(', ')] })),
  }
}

function epigraphLatex(d: EpigraphData): string {
  return `\\epigraph{${tex(d.quote.trim())}}{\\textit{${tex(d.source.trim())}}}`
}

function epigraphDrawing(d: EpigraphData): Drawing {
  const W = 16, x0 = W * 0.55, lines = wrap(d.quote, 40)
  const h = lines.length * 0.42 + 1.1
  const shapes: Shape[] = lines.map((l, i) => text(x0, h - 0.3 - i * 0.42, l, { anchor: 'west', size: 8.5, color: INK }))
  const ry = h - 0.3 - lines.length * 0.42
  shapes.push({ t: 'line', pts: [[x0, ry], [W, ry]], stroke: '777777', lw: 0.4 }, text(W, ry - 0.35, d.source, { anchor: 'east', size: 8.5, color: GREY }))
  return { w: W, h, shapes }
}

const stanzas = (s: string) => s.split(/\n\s*\n/).map(b => b.split('\n').map(l => l.trim()).filter(Boolean)).filter(b => b.length)

// verse's environment: a stanza's lines ended by \\, its last by \\!.
function poemLatex(d: PoemData): string {
  const body = stanzas(d.text).map(st => st.map(tex).join('\\\\\n') + '\\\\!').join('\n\n').replace(/\\\\!$/, '')
  return `${d.title.trim() ? `\\poemtitle*{${tex(d.title.trim())}}\n` : ''}\\begin{verse}\n${body}\n\\end{verse}`
}

function poemDrawing(d: PoemData): Drawing {
  const W = 16, st = stanzas(d.text), lh = 0.5
  const rows = st.reduce((a, b) => a + b.length, 0) + Math.max(0, st.length - 1) * 0.6
  const head = d.title.trim() ? 0.9 : 0
  const h = head + rows * lh + 0.3
  const shapes: Shape[] = []
  if (head) shapes.push(text(W / 2, h - 0.35, d.title, { size: 11, bold: true, color: INK }))
  let y = h - head - 0.35
  st.forEach((block, i) => {
    if (i) y -= 0.6 * lh
    for (const l of block) { shapes.push(text(3, y, l, { anchor: 'west', size: 10, color: INK })); y -= lh }
  })
  return { w: W, h, shapes }
}

// etoc's contents of the chapter it stands in, under a small heading (not
// a chapter of its own, which would start a page).
function chapTocLatex(d: ChapTocData): string {
  const head = d.title.trim() ? `\\par\\noindent\\textbf{${tex(d.title.trim())}}\\par\\smallskip` : '\\par'
  return `\\begingroup\\etocsettocstyle{${head}}{\\par\\medskip}\\localtableofcontents\\endgroup`
}

function chapTocDrawing(d: ChapTocData): Drawing {
  const W = 16
  return { w: W, h: 1.6, shapes: [
    text(0, 1.3, d.title.trim() || 'Contents', { anchor: 'west', size: 10, bold: true, color: INK }),
    { t: 'rect', x: 0, y: 0.1, w: W, h: 0.85, stroke: 'BBBBBB', lw: 0.4, r: 0.1 },
    text(0.3, 0.52, 'The sections of this chapter, with their pages, listed here by LaTeX (etoc).', { anchor: 'west', size: 8.5, color: GREY }),
  ] }
}

// endnotes: every footnote becomes a note collected here.
function endnotesDrawing(_d: EndnotesData): Drawing {
  const W = 16
  return { w: W, h: 1.6, shapes: [
    text(0, 1.3, 'Notes', { anchor: 'west', size: 12, bold: true, color: INK }),
    { t: 'rect', x: 0, y: 0.1, w: W, h: 0.85, stroke: 'BBBBBB', lw: 0.4, r: 0.1 },
    text(0.3, 0.52, 'The document\'s footnotes, numbered, printed here as endnotes (endnotes).', { anchor: 'west', size: 8.5, color: GREY }),
  ] }
}

// ------------------------------------------------------------ dispatcher

// more: further tables after the first, each on a page of its own in the
// PDF (an exam's questions and answer key); viewNote: a line the page
// shows under them only. A table and a drawing both: the drawing below.
export interface OfficeOut { table?: TableSpec; drawing?: Drawing; latex?: string; more?: TableSpec[]; viewNote?: string }

export function officeRender(kind: OfficeKind, data: unknown): OfficeOut {
  const d = data as never
  if ((FIELD_KINDS as readonly string[]).includes(kind)) return fieldRender(kind as FieldKind, data)
  if ((FANCY_KINDS as readonly string[]).includes(kind)) return fancyRender(kind as FancyKind, data)
  switch (kind) {
    case 'fintable': return { table: finTable(d) }
    case 'invoice': return { table: invoiceTable(d) }
    case 'quote': return { table: quoteTable(d) }
    case 'memo': return { table: memoTable(d) }
    case 'lessonplan': return { table: lessonPlanTable(d) }
    case 'worksheet': return { table: worksheetTable(d) }
    case 'rubric': return { table: rubricTable(d) }
    case 'gradebook': return { table: gradeBookTable(d) }
    case 'seating': return { drawing: seatingDrawing(d) }
    case 'classtimetable': return { table: classTimetableTable(d) }
    case 'reportcomments': return { table: reportCommentsTable(d) }
    case 'moduleoutline': {
      const t = moduleOutlineTable(d)
      if (!(d as ModuleOutlineData).gantt) return { table: t }
      const g = moduleGantt(d)
      return { table: t, drawing: g, latex: `${tableLatex(t)}\n\\par\\medskip\\noindent\\begin{center}\n${drawingTikz(g)}\n\\end{center}` }
    }
    case 'exampaper': { const [cover, ...more] = examPaperTables(d); return { table: cover, more, latex: `\\clearpage\n${pagesOf([cover, ...more])}\n\\clearpage` } }
    case 'quiz': return { table: quizTable(d) }
    case 'reportcards': {
      const cards = reportCards(d)
      return { table: cards[0] ?? { cols: [{ align: 'l' }], rows: [], color: (d as ReportCardsData).color }, latex: reportCardsLatex(d),
        viewNote: `${cards.length} report card${cards.length === 1 ? '' : 's'}${(d as ReportCardsData).perPage ? ', each on a page of its own' : ''} - the first shown here` }
    }
    case 'autotimetable': return { table: autoTimetableTable(d) }
    case 'infographic': return { drawing: infographicDrawing(d) }
    case 'assessbrief': return { table: assessBriefTable(d) }
    case 'markscheme': return { table: markSchemeTable(d) }
    case 'readinglist': return { table: readingListTable(d) }
    case 'attendance': return { table: attendanceTable(d) }
    case 'purchase': return { table: purchaseTable(d) }
    case 'pricelist': return { table: priceListTable(d) }
    case 'rota': return { table: rotaTable(d) }
    case 'dayjournal': return { table: dayJournalTable(d) }
    case 'weekjournal': return { table: weekJournalTable(d) }
    case 'tickets': return { drawing: ticketsDrawing(d), latex: ticketsLatex(d) }
    case 'expenses': return { table: expensesTable(d) }
    case 'timesheet': return { table: timesheetTable(d) }
    case 'orgchart': return { drawing: orgChartDrawing(d) }
    case 'swot': return { drawing: swotDrawing(d) }
    case 'compare': return { table: compareTable(d) }
    case 'labels': return { drawing: labelsDrawing(d), latex: labelsLatex(d) }
    case 'envelope': return { drawing: envelopeDrawing(d), latex: envelopeLatex(d) }
    case 'cards': return { drawing: cardsDrawing(d), latex: cardsLatex(d) }
    case 'epigraph': return { drawing: epigraphDrawing(d), latex: epigraphLatex(d) }
    case 'cvsection': return { latex: cvSectionLatex(d), table: cvSectionTable(d) }
    case 'poem': return { drawing: poemDrawing(d), latex: poemLatex(d) }
    case 'chaptoc': return { drawing: chapTocDrawing(d), latex: chapTocLatex(d) }
    case 'endnotes': return { drawing: endnotesDrawing(d), latex: '\\theendnotes' }
    case 'contactline': return { drawing: contactDrawing(d), latex: contactLatex(d) }
    case 'mailmerge': return { drawing: mailMergeDrawing(d), latex: MERGE_MARK }
    case 'budget': return { table: budgetTable(d) }
    case 'loan': return { table: loanTable(d) }
    case 'agenda': return { table: agendaTable(d) }
    case 'actions': return { table: actionsTable(d) }
    case 'rooms': return { table: roomsTable(d) }
    case 'revisions': return { table: revisionsTable(d) }
    case 'kpi': return { drawing: kpiDrawing(d) }
    case 'waterfall': return { drawing: waterfallDrawing(d) }
    case 'letterhead': return { drawing: letterheadDrawing(d) }
    case 'signature': return { drawing: signatureDrawing(d) }
    case 'formfields': return { drawing: formDrawing(d), latex: formLatex(d) }
    case 'certificate': return { drawing: certificateDrawing(d) }
    case 'stamp': return { drawing: stampDrawing(d) }
    case 'calendar': return { drawing: calendarDrawing(d) }
    case 'floorplan': return { drawing: floorPlanDrawing(d) }
    case 'titleblock': return { drawing: titleBlockDrawing(d) }
    case 'scalebar': return { drawing: scaleBarDrawing(d) }
  }
  return {}
}

export function officeLatex(kind: OfficeKind, data: unknown): string {
  const o = officeRender(kind, data)
  if (o.latex) return o.latex
  if (o.table) return tableLatex(o.table)
  return `\\par\\medskip\\noindent\\begin{center}\n${drawingTikz(o.drawing!)}\n\\end{center}`
}

// Packages the elements need: tables, drawings, forms.
// The \\usetikzlibrary / pgfplots lines they need.
export function officeDefs(kinds: Set<string>): string[] {
  const defs = [...fieldPackages(kinds).defs, ...fancyPackages(kinds).defs]
  // Notes (Endnotes): the footnotes are collected for it.
  if (kinds.has('endnotes')) defs.push('\\let\\footnote=\\endnote')
  // A CV section outside curve: a rubric of the same look - the heading
  // centred, each entry's key in a 2.2 cm column and a bullet.
  if (kinds.has('cvsection')) defs.push(
    '\\ProvideDocumentCommand\\ktRubEntry{s o}{\\par\\noindent\\hangindent=2.6cm\\hangafter=1\\makebox[2.2cm][l]{\\IfValueT{#2}{#2}}\\makebox[0.4cm][l]{\\textbullet}}',
    '\\ProvideDocumentEnvironment{rubric}{m +b}{\\par\\bigskip{\\centering\\large\\bfseries #1\\par}\\medskip\\begingroup\\parindent=0pt\\let\\entry\\ktRubEntry #2\\par\\endgroup\\medskip}{}')
  return defs
}

export function officePackages(kinds: Set<string>): string[] {
  const pk: string[] = []
  const used = OFFICE_KINDS.filter(k => kinds.has(k))
  if (!used.length) return pk
  pk.push('xcolor')
  if (used.some(k => officeRender(k, OFFICE_DEFAULTS[k]).table)) pk.push('booktabs', 'array', 'colortbl', 'tabularx')
  if (used.some(k => { const o = officeRender(k, OFFICE_DEFAULTS[k]); return o.drawing && !o.latex }) || ['labels', 'envelope', 'cards', 'tickets'].some(k => kinds.has(k))) pk.push('tikz')
  if (kinds.has('formfields')) pk.push('hyperref')
  if (kinds.has('compare')) pk.push('amssymb', 'amsmath')
  if (['dayjournal', 'weekjournal', 'lessonplan', 'attendance', 'rubric', 'quiz'].some(k => kinds.has(k))) pk.push('amssymb')
  // A module outline's Gantt chart (an option), cards' QR code and logo.
  if (kinds.has('moduleoutline')) pk.push('tikz')
  if (kinds.has('cards')) pk.push('qrcode', 'graphicx')
  if (kinds.has('infographic')) pk.push('fontawesome5')
  if (kinds.has('contactline')) pk.push('fontawesome5')
  if (kinds.has('epigraph')) pk.push('epigraph')
  if (kinds.has('poem')) pk.push('verse')
  if (kinds.has('chaptoc')) pk.push('etoc')
  if (kinds.has('endnotes')) pk.push('endnotes')
  pk.push(...fieldPackages(kinds).pkgs, ...fancyPackages(kinds).pkgs)
  return pk
}
