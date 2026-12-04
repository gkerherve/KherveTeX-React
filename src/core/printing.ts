// Printing to a real printer (File ▸ Print), on macOS and Linux through
// CUPS: the printers from `lpstat`, what each can do from `lpoptions -l`
// (two-sided, colour, paper sizes, trays, quality), and the `lp` command
// that sends the PDF with the choices made in kTeX's Print window. Pure:
// the app runs the commands (app/actions/print.ts).

export interface Printer { name: string; state: string; isDefault: boolean }

// `lpstat -p -d`: "printer NAME is idle.  enabled since ..." lines and
// "system default destination: NAME".
export function parsePrinters(out: string): Printer[] {
  const def = /system default destination:\s*(\S+)/.exec(out)?.[1] ?? ''
  const list: Printer[] = []
  for (const line of out.split('\n')) {
    const m = /^printer\s+(\S+)\s+(?:is\s+)?(.*?)(?:\.\s|\.$|$)/.exec(line.trim())
    if (m) list.push({ name: m[1], state: stateOf(m[2]), isDefault: m[1] === def })
  }
  // The default first, then by name.
  return list.sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name))
}
const stateOf = (s: string) => (/idle/i.test(s) ? 'Ready' : /printing/i.test(s) ? 'Printing' : /disabled|stopped/i.test(s) ? 'Stopped' : s.trim() || 'Ready')

// A printer's name as people read it: HP_Color_LaserJet_Pro -> HP Color LaserJet Pro.
export const printerLabel = (name: string) => name.replace(/_/g, ' ')

export interface PrinterOption { key: string; label: string; choices: string[]; value: string }

// `lpoptions -p NAME -l`: "Duplex/2-Sided Printing: None *DuplexNoTumble DuplexTumble".
export function parseOptions(out: string): Record<string, PrinterOption> {
  const opts: Record<string, PrinterOption> = {}
  for (const line of out.split('\n')) {
    const m = /^([^/:]+)\/([^:]*):\s*(.*)$/.exec(line.trim())
    if (!m) continue
    const words = m[3].split(/\s+/).filter(Boolean)
    const value = (words.find(w => w.startsWith('*')) ?? words[0] ?? '').replace(/^\*/, '')
    opts[m[1]] = { key: m[1], label: m[2].trim(), choices: words.map(w => w.replace(/^\*/, '')), value }
  }
  return opts
}

export type Sides = 'one' | 'long' | 'short'
export interface PrintSettings {
  printer: string
  copies: number
  collate: boolean
  // '' = every page; else "1-3, 5, 8-".
  pages: string
  sides: Sides
  color: boolean
  paper: string           // a PageSize choice, '' = the printer's default
  tray: string            // an InputSlot choice, '' = automatic
  quality: string         // a cupsPrintQuality choice, '' = the printer's
  landscape: boolean | null  // null: as the document is
  perSheet: number        // 1, 2, 4, 6, 9 or 16
  fit: boolean            // scale each page to the paper
  reverse: boolean        // last page first
  title: string
}

// Page ranges as CUPS takes them ("1-3,5,8-12"), or null when not valid.
// An open end ("8-") runs to the last page.
export function pageRanges(text: string, last: number): string | null {
  const parts = text.split(/[,;]/).map(s => s.trim()).filter(Boolean)
  if (!parts.length) return ''
  const out: string[] = []
  for (const p of parts) {
    const m = /^(\d+)\s*(?:[-–]\s*(\d*))?$/.exec(p)
    if (!m) return null
    const a = Number(m[1]), b = m[2] === undefined ? a : m[2] === '' ? last : Number(m[2])
    if (a < 1 || b < a || a > last) return null
    out.push(a === b ? String(a) : `${a}-${Math.min(b, last)}`)
  }
  return out.join(',')
}

// How many sheets of paper the job takes (for the window's summary).
export function sheetCount(pages: number, s: Pick<PrintSettings, 'copies' | 'sides' | 'perSheet'>): number {
  const faces = Math.ceil(pages / Math.max(1, s.perSheet))
  return Math.ceil(faces / (s.sides === 'one' ? 1 : 2)) * Math.max(1, s.copies)
}

// The `lp` arguments for a PDF and the window's choices. Each -o is one
// CUPS standard option; printer-specific ones (tray, quality) only when
// the printer offers them.
export function lpArgs(pdf: string, s: PrintSettings, pageCount: number, opts: Record<string, PrinterOption> = {}): string[] {
  const a: string[] = []
  if (s.printer) a.push('-d', s.printer)
  a.push('-n', String(Math.max(1, Math.min(999, Math.round(s.copies) || 1))))
  if (s.title) a.push('-t', s.title)
  const o = (v: string) => a.push('-o', v)
  if (s.copies > 1) o(`collate=${s.collate ? 'true' : 'false'}`)
  const ranges = pageRanges(s.pages, pageCount)
  if (ranges) o(`page-ranges=${ranges}`)
  o(`sides=${s.sides === 'long' ? 'two-sided-long-edge' : s.sides === 'short' ? 'two-sided-short-edge' : 'one-sided'}`)
  o(`print-color-mode=${s.color ? 'color' : 'monochrome'}`)
  if (!s.color && opts.ColorModel?.choices.includes('Gray')) o('ColorModel=Gray')
  if (s.paper) o(`media=${s.paper}`)
  if (s.tray && opts.InputSlot?.choices.includes(s.tray)) o(`InputSlot=${s.tray}`)
  if (s.quality && opts.cupsPrintQuality?.choices.includes(s.quality)) o(`cupsPrintQuality=${s.quality}`)
  if (s.landscape === true) o('landscape')
  else if (s.landscape === false) o('portrait')
  if (s.perSheet > 1) { o(`number-up=${s.perSheet}`); o('number-up-layout=lrtb') }
  if (s.fit) o('fit-to-page')
  if (s.reverse) o('outputorder=reverse')
  a.push('--', pdf)
  return a
}

// The job's id from lp's answer: "request id is HP_Color-123 (1 file(s))".
export const jobId = (out: string) => /request id is (\S+)/.exec(out)?.[1] ?? ''

// The paper kTeX's document uses, as CUPS names it.
export const paperFor = (pageSize: string | undefined) => (/letter/i.test(pageSize ?? '') ? 'Letter' : /legal/i.test(pageSize ?? '') ? 'Legal' : /a5/i.test(pageSize ?? '') ? 'A5' : 'A4')
