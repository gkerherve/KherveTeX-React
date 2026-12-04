// Template fields: {{Client}}, {{Date}}... typed in a document saved as a
// template (File ▸ Save as Template). A new document started from it asks
// for each field's value and has them filled in everywhere: the text,
// headings, tables, the title/author meta and the elements' own data
// (a certificate's name, a badge's...). The same {{Field}} syntax as the
// Mail merge element, whose own fields are left for the merge.
import type { Document } from './model.ts'
import { parseWidget, widgetText } from './widgets.ts'
import { mergeFields, type MailMergeData } from './office.ts'

const FIELD_RE = /\{\{([^{}]+?)\}\}/g

const keyOf = (name: string) => name.trim().toLowerCase()

// Every string in a JSON-like value, in order.
function eachString(v: unknown, f: (s: string) => void): void {
  if (typeof v === 'string') f(v)
  else if (Array.isArray(v)) v.forEach(x => eachString(x, f))
  else if (v && typeof v === 'object') Object.values(v).forEach(x => eachString(x, f))
}

// A copy of a JSON-like value with every string mapped.
export function mapStrings<T>(v: T, f: (s: string) => string): T {
  if (typeof v === 'string') return f(v) as T
  if (Array.isArray(v)) return v.map(x => mapStrings(x, f)) as T
  if (v && typeof v === 'object') {
    const o: Record<string, unknown> = {}
    for (const [k, x] of Object.entries(v)) o[k] = mapStrings(x, f)
    return o as T
  }
  return v
}

// {{Field}}s in a string filled from a lookup (null leaves one as it is).
export function fillString(s: string, value: (name: string) => string | null): string {
  return s.replace(FIELD_RE, (m0, k: string) => value(k) ?? m0)
}

// The names used by the document's Mail merge elements (lower case).
function mergeNames(doc: Document): Set<string> {
  const names = new Set<string>()
  eachString(doc, s => {
    const w = parseWidget(s)
    if (w?.kind === 'mailmerge') mergeFields(w.data as MailMergeData).forEach(n => names.add(keyOf(n)))
  })
  return names
}

// The fields of a document, each once (first spelling, in order), without
// those a Mail merge fills.
export function findFields(doc: Document): string[] {
  const skip = mergeNames(doc), seen = new Set<string>(), out: string[] = []
  const scan = (s: string) => {
    for (const m of s.matchAll(FIELD_RE)) {
      const name = m[1].trim(), k = keyOf(name)
      if (!name || skip.has(k) || seen.has(k)) continue
      seen.add(k)
      out.push(name)
    }
  }
  eachString(doc, s => {
    const w = parseWidget(s)
    if (w) { if (w.kind !== 'mailmerge') eachString(w.data, scan) } else scan(s)
  })
  return out
}

// An element's block text with its data's {{Field}}s filled, its LaTeX
// written again from the filled data; other text as it is.
export function fillWidgetText(text: string, value: (name: string) => string | null): string {
  const w = parseWidget(text)
  if (!w || w.kind === 'mailmerge') return text
  const data = mapStrings(w.data, s => fillString(s, value))
  if (JSON.stringify(data) === JSON.stringify(w.data)) return text
  return widgetText(w.kind, data as never)
}

// A copy of the document with the fields filled (names matched ignoring
// case; fields with no value are kept).
export function fillDocument(doc: Document, values: Record<string, string>): Document {
  const map = new Map(Object.entries(values).map(([k, v]) => [keyOf(k), v]))
  const value = (name: string) => map.get(keyOf(name)) ?? null
  return mapStrings(doc, s => parseWidget(s) ? fillWidgetText(s, value) : fillString(s, value))
}
