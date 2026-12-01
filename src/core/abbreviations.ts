// Abbreviations (References ▸ Abbreviation): acro's \DeclareAcronym in the
// document's preamble (kept in preamble_extras, so a .ktex stays a .ktex),
// \ac{key} in the text (an inline piece of LaTeX), and \printacronyms for
// the list. LaTeX writes the first use in full, "X-ray photoelectron
// spectroscopy (XPS)", and "XPS" after; the page shows the same
// (acronymShown). acro needs no extra program, so it compiles everywhere.

export interface Acronym {
  key: string
  short: string
  long: string
}

// The {...} group at s[i] === '{': [content, index after it].
function group(s: string, i: number): [string, number] | null {
  if (s[i] !== '{') return null
  let depth = 0
  for (let j = i; j < s.length; j++) {
    if (s[j] === '{') depth++
    else if (s[j] === '}' && --depth === 0) return [s.slice(i + 1, j), j + 1]
  }
  return null
}

// key = value, key = {value, with commas}
function keyValues(s: string): Record<string, string> {
  const out: Record<string, string> = {}
  let i = 0
  while (i < s.length) {
    const m = /\s*([a-z-]+)\s*=\s*/y
    m.lastIndex = i
    const k = m.exec(s)
    if (!k) break
    i = m.lastIndex
    let v = ''
    if (s[i] === '{') {
      const g = group(s, i)
      if (!g) break
      v = g[0]
      i = g[1]
    } else {
      const end = s.indexOf(',', i)
      v = s.slice(i, end < 0 ? s.length : end).trim()
      i = end < 0 ? s.length : end
    }
    out[k[1]] = v.trim()
    while (i < s.length && /[\s,]/.test(s[i])) i++
  }
  return out
}

const DECLARE = /\\DeclareAcronym\s*\{([^{}]+)\}\s*\{/g

// Every abbreviation the preamble declares, in order.
export function parseAcronyms(preamble: string): Acronym[] {
  const out: Acronym[] = []
  for (const m of preamble.matchAll(DECLARE)) {
    const g = group(preamble, m.index! + m[0].length - 1)
    if (!g) continue
    const kv = keyValues(g[0])
    if (kv.short || kv.long) out.push({ key: m[1].trim(), short: kv.short ?? m[1].trim(), long: kv.long ?? '' })
  }
  return out
}

const braced = (s: string) => (/[,={}]/.test(s) ? `{${s.replace(/[{}]/g, '')}}` : s)
export const declareLine = (a: Acronym) => `\\DeclareAcronym{${a.key}}{short = ${braced(a.short)}, long = ${braced(a.long)}}`

// The preamble with this abbreviation declared (or its declaration changed).
export function withAcronym(preamble: string, a: Acronym): string {
  const lines = (preamble || '').split('\n')
  const at = lines.findIndex(l => new RegExp(`^\\s*\\\\DeclareAcronym\\s*\\{${a.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\}`).test(l))
  if (at >= 0) lines[at] = declareLine(a)
  else lines.push(declareLine(a))
  return lines.join('\n').replace(/^\n+/, '')
}

export function withoutAcronym(preamble: string, key: string): string {
  return (preamble || '').split('\n').filter(l => !new RegExp(`^\\s*\\\\DeclareAcronym\\s*\\{${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\}`).test(l)).join('\n')
}

// A key from the short form: "XPS" -> "xps", "Ti-6Al-4V" -> "ti6al4v".
export function acronymKey(short: string, taken: Iterable<string> = []): string {
  const base = short.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '') || 'abbr'
  const used = new Set(taken)
  let k = base, n = 2
  while (used.has(k)) k = `${base}${n++}`
  return k
}

// An abbreviation in the text: \ac{xps}, \acs (short), \acl (long), \acf
// (full), \acp (plural); \Ac... with a capital.
export const USE_RE = /^\s*\\(ac|Ac|acs|acl|Acl|acf|Acf|acp|Acp)\s*\{([^{}]+)\}\s*$/

export const useLatex = (key: string) => `\\ac{${key}}`

export function isAcronymUse(latex: string): { cmd: string; key: string } | null {
  const m = USE_RE.exec(latex)
  return m ? { cmd: m[1], key: m[2].trim() } : null
}

// What LaTeX prints for one use: `first` is whether it is the first \ac
// of that abbreviation in the document.
export function acronymShown(cmd: string, a: Acronym, first: boolean): string {
  const plural = cmd.toLowerCase() === 'acp'
  const s = plural ? `${a.short}s` : a.short
  const l = plural ? `${a.long}s` : a.long
  const lower = cmd.toLowerCase()
  let text = lower === 'acs' ? s : lower === 'acl' ? l : lower === 'acf' || first ? `${l} (${s})` : s
  if (/^[A-Z]/.test(cmd)) text = text.charAt(0).toUpperCase() + text.slice(1)
  return text
}

// The list's block: \printacronyms with its title in the document's language.
export const PRINT_RE = /^\s*\\printacronyms\s*(?:\[([^\]]*)\])?\s*$/
export const printLatex = (title: string) => `\\printacronyms[name=${braced(title)}]`
export function listTitle(latex: string): string | null {
  const m = PRINT_RE.exec(latex)
  if (!m) return null
  const name = /name\s*=\s*(\{[^}]*\}|[^,\]]+)/.exec(m[1] ?? '')
  return name ? name[1].replace(/^\{|\}$/g, '').trim() : 'Acronyms'
}
