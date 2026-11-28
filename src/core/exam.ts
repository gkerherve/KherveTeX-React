// The exam class's blocks, read from their LaTeX: the questions
// (\begin{questions} ... \end{questions}, with points, parts, solutions
// and an empty answer box) and the cover above them (a framed note, a
// name line, the table of marks). The page view draws them from this and
// the Edit window fills its fields from it; serializer.ts writes them
// back (examQuestionsLatex, examCoverLatex).

export interface ExamPart { points: number; text: string; solution: string }
export interface ExamQuestion { points: number; text: string; parts: ExamPart[]; solution: string; box: string }
export interface ExamCover { note: string; double: boolean; name: string; grades: boolean }

// The {...} argument at `i` (s[i] === '{'): its text and the index after it.
export function bracedAt(s: string, i: number): [string, number] | null {
  if (s[i] !== '{') return null
  let depth = 0
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') { j++; continue }
    if (s[j] === '{') depth++
    else if (s[j] === '}' && --depth === 0) return [s.slice(i + 1, j), j + 1]
  }
  return null
}

function bracketAt(s: string, i: number): [string, number] | null {
  if (s[i] !== '[') return null
  const j = s.indexOf(']', i)
  return j < 0 ? null : [s.slice(i + 1, j), j + 1]
}

// \begin{questions} ... \end{questions}, its questions, parts and solutions.
export function parseQuestions(src: string): ExamQuestion[] | null {
  const body = /\\begin\{questions\}([\s\S]*)\\end\{questions\}/.exec(src)?.[1]
  if (body === undefined) return null
  const out: ExamQuestion[] = []
  let q: ExamQuestion | null = null
  let inParts = false
  let i = 0
  const take = (stop: RegExp): string => {
    const m = stop.exec(body.slice(i))
    const end = m ? i + m.index : body.length
    const t = body.slice(i, end).trim()
    i = end
    return t
  }
  const STOP = /\\question\b|\\part\b|\\begin\{(?:parts|solution)\}|\\end\{parts\}|\\makeemptybox/
  while (i < body.length) {
    const rest = body.slice(i)
    let m: RegExpExecArray | null
    if ((m = /^\s+/.exec(rest))) { i += m[0].length; continue }
    if ((m = /^\\question\b\s*/.exec(rest))) {
      i += m[0].length
      const opt = bracketAt(body, i)
      if (opt) i = opt[1]
      q = { points: Number(opt?.[0] ?? 0) || 0, text: take(STOP), parts: [], solution: '', box: '' }
      out.push(q)
      continue
    }
    if ((m = /^\\begin\{parts\}/.exec(rest))) { i += m[0].length; inParts = true; continue }
    if ((m = /^\\end\{parts\}/.exec(rest))) { i += m[0].length; inParts = false; continue }
    if ((m = /^\\part\b\s*/.exec(rest))) {
      if (!q || !inParts) return null
      i += m[0].length
      const opt = bracketAt(body, i)
      if (opt) i = opt[1]
      q.parts.push({ points: Number(opt?.[0] ?? 0) || 0, text: take(STOP), solution: '' })
      continue
    }
    if ((m = /^\\begin\{solution\}(?:\[[^\]]*\])?/.exec(rest))) {
      i += m[0].length
      const end = body.indexOf('\\end{solution}', i)
      if (end < 0 || !q) return null
      const sol = body.slice(i, end).trim()
      i = end + '\\end{solution}'.length
      if (inParts && q.parts.length) q.parts[q.parts.length - 1].solution = sol
      else q.solution = sol
      continue
    }
    if ((m = /^\\makeemptybox\s*/.exec(rest))) {
      i += m[0].length
      const b = bracedAt(body, i)
      if (!b || !q) return null
      i = b[1]
      q.box = b[0]
      continue
    }
    return null
  }
  return out
}

// A block that is the questions and nothing else.
export function isQuestionsBlock(src: string): boolean {
  return /^\s*\\begin\{questions\}/.test(src) && /\\end\{questions\}\s*$/.test(src) && parseQuestions(src) !== null
}

// The cover: only the commands drawn for it.
export function isExamCover(src: string): boolean {
  const known = /\\(?:begin|end)\{center\}|\\fbox|\\parbox|\\centering|\\vspace|\\makebox|\\enspace|\\hrulefill|\\gradetable|\\textwidth|\\mathrm|\\,|\\\\|\\(?:begin|end)\{flushleft\}/g
  const unknown = src.replace(known, '').match(/\\[A-Za-z]+/g)?.filter(c => !['\\textbf', '\\emph', '\\textit', '\\sqrt', '\\Omega'].includes(c))
  return !unknown?.length && /\\gradetable|\\fbox|\\makebox/.test(src)
}

// The cover's parts, for its Edit window: null when it is not the cover
// kTeX writes (a note in one or two frames, a name line, the marks).
export function parseExamCover(src: string): ExamCover | null {
  if (!isExamCover(src)) return null
  const fb = /\\fbox\{\\fbox\{\\parbox\{[^}]*\}\{/.exec(src) ?? /\\fbox\{\\parbox\{[^}]*\}\{/.exec(src)
  const note = fb ? (bracedAt(src, fb.index + fb[0].length - 1)?.[0] ?? '').replace(/^\s*\\centering\s*/, '') : ''
  const mk = /\\makebox\[[^\]]*\]\{/.exec(src)
  const line = mk ? bracedAt(src, mk.index + mk[0].length - 1)?.[0] ?? '' : ''
  const name = line.replace(/\\enspace|\\hrulefill/g, '').replace(/:\s*$/, '').trim()
  return { note: note.trim(), double: !!fb && fb[0].startsWith('\\fbox{\\fbox'), name, grades: /\\gradetable/.test(src) }
}

// The marks of each question (its own and its parts').
export function questionPoints(q: ExamQuestion): number {
  return q.points + q.parts.reduce((a, p) => a + p.points, 0)
}
