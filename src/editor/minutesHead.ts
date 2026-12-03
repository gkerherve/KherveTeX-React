// What two office classes print around their title, read from the
// preamble as the class reads it; the page view paints it where the PDF
// has it.
//
// meetingmins (minutes of a meeting): what its \maketitle prints under the
// committee - "Minutes for <date>" ("Agenda for", "Notes for", "Chair's
// Agenda for" with those class options) and the Present, Absent and Also
// present lines
// (\setpresent, \setabsent, \setalsopresent; \chair{X} prints "X (Chair)").

export interface MinutesHead {
  heading: string
  // \setdate (or \date); null: \today.
  date: string | null
  // [label, text] lines of its description list.
  items: [string, string][]
}

// The argument of the last \cmd{...} in the source (braces balanced).
export function arg(src: string, cmd: string): string | null {
  const re = new RegExp(`\\\\${cmd}\\s*\\{`, 'g')
  let found: number | null = null
  for (let m = re.exec(src); m; m = re.exec(src)) found = m.index + m[0].length
  if (found === null) return null
  let depth = 1
  let j = found
  for (; j < src.length && depth; j++) {
    if (src[j] === '\\') { j++; continue }
    if (src[j] === '{') depth++
    else if (src[j] === '}') depth--
  }
  return depth ? null : src.slice(found, j - 1)
}

// The LaTeX of a name list as printed: roles in brackets, ties as spaces.
export function plainMinutes(tex: string): string {
  let s = tex
  for (let k = 0; k < 3; k++) {
    s = s.replace(/\\role\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '$1 ($2)')
      .replace(/\\chair\s*\{([^{}]*)\}/g, '$1 (Chair)')
      .replace(/\\secretary\s*\{([^{}]*)\}/g, '$1 (Secretary)')
  }
  return s.replace(/~/g, ' ').replace(/\\[,;: ]/g, ' ').replace(/\\([&%$#_])/g, '$1')
    .replace(/\\[a-zA-Z]+\*?/g, '').replace(/[{}]/g, '').replace(/\s+/g, ' ').trim()
}

export function minutesHead(preamble: string, classOptions: string): MinutesHead {
  const opts = classOptions.split(',').map(o => o.trim().toLowerCase())
  const dateTex = arg(preamble, 'setdate') ?? arg(preamble, 'date')
  const date = dateTex === null ? null : plainMinutes(dateTex)
  if (opts.includes('agenda')) return { heading: 'Agenda for', date, items: [] }
  if (opts.includes('chair')) {
    const members = plainMinutes(arg(preamble, 'setmembers') ?? 'None')
    return { heading: 'Chair\'s Agenda for', date, items: [['Members:', '☐ ' + members.split(/,\s*/).join(',   ☐ ')]] }
  }
  const items: [string, string][] = [['Present:', plainMinutes(arg(preamble, 'setpresent') ?? '')]]
  const absent = plainMinutes(arg(preamble, 'setabsent') ?? arg(preamble, 'absent') ?? '')
  if (absent) items.push(['Absent:', absent])
  const also = plainMinutes(arg(preamble, 'setalsopresent') ?? arg(preamble, 'alsopresent') ?? '')
  if (also) items.push(['Also present:', also])
  return { heading: opts.includes('notes') ? 'Notes for' : 'Minutes for', date, items }
}

// curve (a CV): \makeheaders' lines above the name (\leftheader,
// \rightheader, a line each per \\) and the \subtitle under it.
export interface CurveHead { left: string[]; right: string[]; subtitle: string | null }

export function curveHead(preamble: string, headers: boolean): CurveHead {
  const split = (s: string | null) => (headers && s ? s.split(/\\\\(?:\[[^\]]*\])?/).map(plainMinutes).filter(Boolean) : [])
  const sub = arg(preamble, 'subtitle')
  return { left: split(arg(preamble, 'leftheader')), right: split(arg(preamble, 'rightheader')), subtitle: sub === null ? null : plainMinutes(sub) || null }
}
