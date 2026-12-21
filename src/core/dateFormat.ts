// The date under the title: the class's own \today, or one of these
// formats (right-click the date on the page).
import { documentLanguage, monthNames, type DocLanguage } from './languages.ts'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December']

export const DATE_FORMATS: [string, string][] = [
  ['d_month_y', '9 November 2026'],
  ['month_d_y', 'November 9, 2026'],
  ['month_y', 'November 2026'],
  ['dd_mm_yyyy', '09/11/2026'],
  ['iso', '2026-11-09'],
]

const pad = (n: number) => String(n).padStart(2, '0')

// `format` '' is the class default: day first or month first (or, the
// document in a language, \today as babel prints it).
export function formatDate(format: string, now: Date, dayFirst = false, lang: DocLanguage | null = null): string {
  if (!format && lang) return lang.today(now)
  const d = now.getDate(), m = (lang ? monthNames(lang) : MONTHS)[now.getMonth()], y = now.getFullYear()
  switch (format) {
    case 'd_month_y': return `${d} ${m} ${y}`
    case 'month_d_y': return `${m} ${d}, ${y}`
    case 'month_y': return `${m} ${y}`
    case 'dd_mm_yyyy': return `${pad(d)}/${pad(now.getMonth() + 1)}/${y}`
    case 'iso': return `${y}-${pad(now.getMonth() + 1)}-${pad(d)}`
    default: return dayFirst ? `${d} ${m} ${y}` : `${m} ${d}, ${y}`
  }
}

// The \date{...} line for a document's meta, or '' to leave \today.
export function dateCommand(meta: { show_date?: boolean, date_format?: string, packages?: string[] }, now = new Date()): string {
  if (meta.show_date === false) return '\\date{}'
  if (meta.date_format) return `\\date{${formatDate(meta.date_format, now, false, documentLanguage(meta))}}`
  return ''
}

const two = (n: number) => String(n).padStart(2, '0')

// ISO 8601 in local time: 2026-12-21, 2026-12-21 14:30,
// 2026-12-21T14:30:05+01:00.
export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}
export function isoDateTime(d: Date): string {
  return `${isoDate(d)} ${two(d.getHours())}:${two(d.getMinutes())}`
}
export function isoTimestamp(d: Date): string {
  const off = -d.getTimezoneOffset()
  const zone = off === 0 ? 'Z' : `${off > 0 ? '+' : '-'}${two(Math.floor(Math.abs(off) / 60))}:${two(Math.abs(off) % 60)}`
  return `${isoDate(d)}T${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}${zone}`
}

// The date the PDF is made, as YYYY-MM-DD: TeX's own \year, \month, \day.
export const ISO_DATE_FIELD = '\\the\\year-\\ifnum\\month<10 0\\fi\\the\\month-\\ifnum\\day<10 0\\fi\\the\\day'
