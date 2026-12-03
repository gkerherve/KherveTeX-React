// LaTeX kept as written (a letter's \opening and \closing, an exam's
// questions) drawn in the page view as the PDF prints it: the code shows
// only while the caret is in the block, to edit it. The commands below
// are drawn here; any other block is shown as its own piece of the
// compiled PDF (app/rawPictures.ts) once there is one, and a block that
// prints nothing (\appendix, \vspace) takes no room on the page.
import type { Node as PMNode } from 'prosemirror-model'
import { NodeSelection, Plugin, PluginKey, TextSelection, type EditorState } from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'
import type { DocMeta } from '../core/model.ts'
import { parseWidget } from '../core/widgets.ts'
import { renderMath } from '../math/render.ts'
import { tocBlock } from './toc.ts'
import { isExamCover, isQuestionsBlock, parseQuestions, type ExamQuestion } from '../core/exam.ts'
import { N_, t } from '../i18n/index.ts'

// ---------------------------------------------------------- small parser

// The {...} argument at `i` (s[i] === '{'): its text and the index after it.
function braced(s: string, i: number): [string, number] | null {
  if (s[i] !== '{') return null
  let depth = 0
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') { j++; continue }
    if (s[j] === '{') depth++
    else if (s[j] === '}' && --depth === 0) return [s.slice(i + 1, j), j + 1]
  }
  return null
}

// \cmd{arg} anywhere in `s` (the first one).
export function argOf(s: string, cmd: string): string | null {
  const re = new RegExp(`\\\\${cmd}\\s*\\{`)
  const m = re.exec(s)
  if (!m) return null
  return braced(s, m.index + m[0].length - 1)?.[0] ?? null
}

// \setkomavar{name}{value}.
function komavar(s: string, name: string): string | null {
  const re = new RegExp(`\\\\setkomavar\\s*\\{${name}\\}\\s*(?:\\[[^\\]]*\\])?\\s*\\{`)
  const m = re.exec(s)
  return m ? braced(s, m.index + m[0].length - 1)?.[0] ?? null : null
}

// ------------------------------------------------------ text with maths

const SYMBOLS: Record<string, string> = {
  ',': ' ', ';': ' ', ':': ' ', '!': '', ' ': ' ', '&': '&', '%': '%', '$': '$', '#': '#', '_': '_', '{': '{', '}': '}',
  ldots: '…', dots: '…', textendash: '–', textemdash: '—', enspace: ' ', quad: ' ', qquad: '  ',
  LaTeX: 'LaTeX', TeX: 'TeX', today: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }),
}
const STYLE: Record<string, string> = { textbf: 'b', emph: 'i', textit: 'i', textsc: 'span', texttt: 'code', underline: 'u', textsf: 'span', textrm: 'span' }

// Inline LaTeX (text, $maths$, \textbf{...}, \\) appended to `el`.
export function inlineInto(el: HTMLElement, s: string, fontPx: number): void {
  let text = ''
  const flush = () => { if (text) { el.append(text.replace(/~/g, ' ').replace(/---/g, '—').replace(/--/g, '–').replace(/``/g, '“').replace(/''/g, '”')); text = '' } }
  for (let i = 0; i < s.length;) {
    const c = s[i]
    if (c === '$') {
      const j = s.indexOf('$', i + 1)
      if (j < 0) { text += s.slice(i); break }
      flush()
      el.appendChild(math(s.slice(i + 1, j), fontPx))
      i = j + 1
      continue
    }
    if (c === '\\') {
      if (s[i + 1] === '\\') { flush(); el.appendChild(document.createElement('br')); i += 2; continue }
      const m = /^\\([A-Za-z]+|.)\s*/.exec(s.slice(i))!
      const name = m[1]
      let at = i + m[0].length
      if (STYLE[name] && s[at] === '{') {
        const b = braced(s, at)
        if (b) {
          flush()
          const span = document.createElement(STYLE[name])
          if (name === 'textsc') span.style.fontVariant = 'small-caps'
          if (name === 'textsf') span.style.fontFamily = 'sans-serif'
          inlineInto(span, b[0], fontPx)
          el.appendChild(span)
          i = b[1]
          continue
        }
      }
      if (name in SYMBOLS) { text += SYMBOLS[name]; i = /^[A-Za-z]/.test(name) ? at : i + 1 + name.length; continue }
      if (name === 'newline') { flush(); el.appendChild(document.createElement('br')); i = at; continue }
      // \\textcolor{colour}{text}: the text.
      if (name === 'textcolor' && s[at] === '{') {
        const c = braced(s, at)
        const b = c && braced(s, c[1])
        if (b) { flush(); const span = document.createElement('span'); span.dataset.color = c![0]; inlineInto(span, b[0], fontPx); el.appendChild(span); i = b[1]; continue }
      }
      // Europass's language levels (\\ecvCTwo: C2).
      const lv = /^ecv([ABC])(One|Two)$/.exec(name)
      if (lv) { text += lv[1] + (lv[2] === 'One' ? '1' : '2'); i = at; continue }
      if (name === 'hrulefill') { flush(); const r = document.createElement('span'); r.className = 'kt-rl-fill'; el.appendChild(r); i = at; continue }
      // Anything else: its argument's text, the command dropped.
      if (s[at] === '{') { const b = braced(s, at); if (b) { text += b[0]; i = b[1]; continue } }
      i = at
      continue
    }
    if (c === '{' || c === '}') { i++; continue }
    text += c
    i++
  }
  flush()
}

function math(latex: string, fontPx: number): HTMLElement {
  const span = document.createElement('span')
  span.className = 'kt-math-svg'
  try {
    const r = renderMath(latex, { display: false, fontPx })
    span.innerHTML = r.svg
    const svg = span.firstElementChild as HTMLElement | null
    if (svg) { svg.style.width = `${r.width}px`; svg.style.height = `${r.height}px` }
    span.style.verticalAlign = `${-(r.height - r.baseline)}px`
  } catch { span.textContent = latex }
  return span
}

function div(cls: string, parent?: HTMLElement): HTMLElement {
  const d = document.createElement('div')
  d.className = cls
  parent?.appendChild(d)
  return d
}
function lines(parent: HTMLElement, s: string, fontPx: number, cls = ''): HTMLElement {
  const d = div(cls, parent)
  inlineInto(d, s, fontPx)
  return d
}

// --------------------------------------------------------------- letters

const LETTER_CMDS = /^\\(?:begin\{letter\}|end\{letter\}|opening|closing|encl|cc|ps)(?![A-Za-z])/

function letterLook(text: string, meta: DocMeta, fontPx: number): HTMLElement | null {
  const src = text.trim()
  if (!src.split('\n').every(l => !l.trim() || LETTER_CMDS.test(l.trim()))) return null
  const pre = meta.preamble_extras || ''
  const koma = (meta.documentclass || '').toLowerCase().startsWith('scrlttr')
  const box = div('kt-rl kt-rl-letter')
  let i = 0
  while (i < src.length) {
    const rest = src.slice(i)
    const m = /^\s*\\(begin\{letter\}|end\{letter\}|opening|closing|encl|cc|ps)\s*/.exec(rest)
    if (!m) break
    i += m[0].length
    const cmd = m[1]
    if (cmd === 'end{letter}') continue
    const b = braced(src, i)
    if (!b) return null
    i = b[1]
    const arg = b[0]
    if (cmd === 'begin{letter}') {
      if (koma) {
        const name = komavar(pre, 'fromname') ?? ''
        const addr = (komavar(pre, 'fromaddress') ?? '').replace(/\\\\/g, ', ')
        if (name || addr) lines(box, [name, addr].filter(Boolean).join(', '), fontPx * 0.7, 'kt-rl-back')
        lines(box, arg, fontPx, 'kt-rl-to')
        const date = komavar(pre, 'date')
        lines(box, date ?? '\\today', fontPx, 'kt-rl-date')
        const subject = komavar(pre, 'subject')
        if (subject) lines(box, subject, fontPx, 'kt-rl-subject')
      } else {
        const from = argOf(pre, 'address')
        if (from) lines(box, from, fontPx, 'kt-rl-from')
        lines(box, argOf(pre, 'date') ?? '\\today', fontPx, 'kt-rl-from kt-rl-fromdate')
        lines(box, arg, fontPx, 'kt-rl-to')
      }
    } else if (cmd === 'opening') {
      lines(box, arg, fontPx, 'kt-rl-opening')
    } else if (cmd === 'closing') {
      const close = div(koma ? 'kt-rl-closing koma' : 'kt-rl-closing', box)
      lines(close, arg, fontPx)
      const sig = koma ? komavar(pre, 'signature') ?? komavar(pre, 'fromname') : argOf(pre, 'signature')
      if (sig) lines(close, sig, fontPx, 'kt-rl-sig')
    } else if (cmd === 'encl') {
      lines(box, `encl: ${arg}`, fontPx, 'kt-rl-encl')
    } else if (cmd === 'cc') {
      lines(box, `cc: ${arg}`, fontPx, 'kt-rl-encl')
    } else if (cmd === 'ps') {
      lines(box, arg, fontPx, 'kt-rl-encl')
    }
  }
  return box.childElementCount ? box : null
}

// --------------------------------------------------------------- Europass

// The europasscv class's commands and how many arguments each takes.
const ECV_ARGS: Record<string, number> = {
  'begin{europasscv}': 0, 'end{europasscv}': 0, ecvpersonalinfo: 0, ecvsection: 1, ecvtitle: 2, ecvitem: 2, ecvblueitem: 2,
  ecvmothertongue: 1, ecvlanguageheader: 0, ecvlanguage: 6, ecvlastlanguage: 6,
}

// A row of the CV's grid: the label (blue, right-aligned) and the content.
function ecvRow(box: HTMLElement, label: string, fontPx: number, cls = ''): HTMLElement {
  const row = div('kt-ecv-row ' + cls, box)
  lines(row, label, fontPx, 'kt-ecv-label')
  return div('kt-ecv-body', row)
}

// The content of an item: text, or a list (ecvitemize).
function ecvContent(el: HTMLElement, s: string, fontPx: number): void {
  const parts = s.split(/\\begin\{ecvitemize\}|\\end\{ecvitemize\}/)
  parts.forEach((part, k) => {
    if (k % 2 === 1) {
      const ul = document.createElement('ul')
      ul.className = 'kt-ecv-list'
      for (const it of part.split(/\\item\b/).slice(1)) { const li = document.createElement('li'); inlineInto(li, it.trim(), fontPx); ul.appendChild(li) }
      el.appendChild(ul)
    } else if (part.trim()) inlineInto(el, part.trim(), fontPx)
  })
}

// curve's rubric as printed: its name centred and bold, then each entry
// with its key (a date) in a column on the left and a bullet before the
// text. Sizes and steps from curve's PDF, in its 10 pt body's ems.
function rubricLook(text: string, fontPx: number): HTMLElement | null {
  const m = /^\s*\\begin\{rubric\}\{([^{}]*)\}([\s\S]*?)\\end\{rubric\}\s*$/.exec(text.replace(/(?<!\\)%.*$/gm, ''))
  if (!m) return null
  const parts = m[2].split(/\\entry\*?/)
  if (parts[0].trim()) return null
  const box = div('kt-rl kt-rl-rubric')
  box.style.fontSize = `${fontPx}px`
  lines(box, m[1], fontPx, 'kt-rub-head')
  const grid = div('kt-rub-grid', box)
  for (const part of parts.slice(1)) {
    const e = /^\s*(?:\[([^\]]*)\])?([\s\S]*)$/.exec(part)!
    if (/\\(?:subrubric|noentry|text)\b/.test(e[2])) return null
    lines(grid, e[1] ?? '', fontPx, 'kt-rub-key')
    const body = div('kt-rub-text', grid)
    const dot = document.createElement('span')
    dot.className = 'kt-rub-dot'
    dot.textContent = '•'
    body.appendChild(dot)
    inlineInto(body, e[2].trim(), fontPx)
  }
  return box
}

function europassLook(text: string, meta: DocMeta, fontPx: number): HTMLElement | null {
  const pre = meta.preamble_extras || ''
  const box = div('kt-rl kt-rl-ecv')
  let langs: HTMLTableElement | null = null
  const src = text.replace(/%.*$/gm, '')
  let i = 0
  while (i < src.length) {
    const m = /^\s*\\(begin\{europasscv\}|end\{europasscv\}|[A-Za-z]+)\s*/.exec(src.slice(i))
    if (!m) { if (src.slice(i).trim()) return null; break }
    const cmd = m[1]
    if (!(cmd in ECV_ARGS)) return null
    i += m[0].length
    const args: string[] = []
    for (let a = 0; a < ECV_ARGS[cmd]; a++) {
      const b = braced(src, i)
      if (!b) return null
      args.push(b[0])
      i = b[1]
      while (/\s/.test(src[i] ?? '')) i++
    }
    if (cmd !== 'ecvlanguage' && cmd !== 'ecvlastlanguage') langs = cmd === 'ecvlanguageheader' ? langs : null
    switch (cmd) {
      case 'ecvpersonalinfo': {
        const get = (c: string) => argOf(pre, c)
        const head = ecvRow(box, 'Personal information', fontPx, 'kt-ecv-section')
        lines(head, get('ecvname') ?? '', fontPx, 'kt-ecv-name')
        for (const c of ['ecvaddress', 'ecvmobile', 'ecvtelephone', 'ecvemail', 'ecvhomepage']) { const v = get(c); if (v) lines(head, v, fontPx, 'kt-ecv-info') }
        const facts = [['Date of birth', get('ecvdateofbirth')], ['Nationality', get('ecvnationality')]].filter(([, v]) => v)
        if (facts.length) {
          const d = div('kt-ecv-info kt-ecv-facts', head)
          facts.forEach(([k, v], j) => { const l = document.createElement('span'); l.className = 'kt-ecv-blue'; l.textContent = (j ? ' | ' : '') + k + ' '; d.append(l, v as string) })
        }
        break
      }
      case 'ecvsection': ecvRow(box, args[0], fontPx, 'kt-ecv-section kt-ecv-rule'); break
      case 'ecvtitle': { const b = ecvRow(box, args[0], fontPx, 'kt-ecv-titlerow'); const t = div('kt-ecv-title', b); ecvContent(t, args[1], fontPx); break }
      case 'ecvitem': ecvContent(ecvRow(box, args[0], fontPx), args[1], fontPx); break
      case 'ecvblueitem': ecvContent(ecvRow(box, args[0], fontPx, 'kt-ecv-blueitem'), args[1], fontPx); break
      case 'ecvmothertongue': lines(ecvRow(box, 'Mother tongue(s)', fontPx), args[0], fontPx); break
      case 'ecvlanguageheader': {
        const b = ecvRow(box, 'Other language(s)', fontPx)
        langs = document.createElement('table')
        langs.className = 'kt-ecv-langs'
        langs.innerHTML = '<tr><th></th><th colspan="2">UNDERSTANDING</th><th colspan="2">SPEAKING</th><th>WRITING</th></tr>'
          + '<tr class="sub"><th></th><th>Listening</th><th>Reading</th><th>Spoken interaction</th><th>Spoken production</th><th></th></tr>'
        b.appendChild(langs)
        break
      }
      case 'ecvlanguage': case 'ecvlastlanguage': {
        if (!langs) return null
        const tr = document.createElement('tr')
        args.forEach((a, k) => { const td = document.createElement(k ? 'td' : 'th'); inlineInto(td, a, fontPx); tr.appendChild(td) })
        langs.appendChild(tr)
        break
      }
    }
  }
  return box.childElementCount ? box : null
}

// ------------------------------------------------------------------ exams

type Q = ExamQuestion

const pts = (n: number) => (n ? `(${n})` : '')

function questionsLook(q: Q[], fontPx: number): HTMLElement {
  const box = div('kt-rl kt-rl-exam')
  q.forEach((x, n) => {
    const row = div('kt-rl-q', box)
    const head = div('kt-rl-qhead', row)
    lines(head, '', fontPx, 'kt-rl-qnum').textContent = `${n + 1}.`
    const qt = lines(head, x.text, fontPx, 'kt-rl-qtext')
    div('kt-rl-pts', head).textContent = pts(x.points)
    if (x.solution) solution(qt, x.solution, fontPx)
    x.parts.forEach((p, k) => {
      const ph = div('kt-rl-qhead kt-rl-part', row)
      div('kt-rl-qnum', ph).textContent = `(${String.fromCharCode(97 + k)})`
      const pt = lines(ph, p.text, fontPx, 'kt-rl-qtext')
      div('kt-rl-pts', ph).textContent = pts(p.points)
      if (p.solution) solution(pt, p.solution, fontPx)
    })
    if (x.box) {
      const e = div('kt-rl-emptybox', row)
      e.style.height = /em$/.test(x.box) ? `${parseFloat(x.box) * fontPx}px` : x.box
    }
  })
  return box
}

// A solution: the PDF prints none (only with \\printanswers), so a small
// tag at the end of the question, its working shown on hover; the page
// keeps the PDF's height.
function solution(parent: HTMLElement, s: string, fontPx: number): void {
  const tag = document.createElement('span')
  tag.className = 'kt-rl-soltag'
  tag.textContent = 'solution'
  const pop = div('kt-rl-solution', tag)
  const head = document.createElement('span')
  head.className = 'kt-rl-solhead'
  head.textContent = t('Solution - not printed (the exam class prints it with \\printanswers)')
  pop.appendChild(head)
  inlineInto(pop, s, fontPx)
  parent.append(' ', tag)
}

// The cover block above the questions: a framed note, a name line, the
// table of marks.
function examFrontLook(src: string, doc: PMNode, fontPx: number): HTMLElement | null {
  if (!isExamCover(src)) return null
  const box = div('kt-rl kt-rl-examfront')
  const fb = /\\fbox\{\\fbox\{\\parbox\{[^}]*\}\{/.exec(src) ?? /\\fbox\{\\parbox\{[^}]*\}\{/.exec(src)
  if (fb) {
    const arg = braced(src, fb.index + fb[0].length - 1)?.[0] ?? ''
    const frame = div('kt-rl-frame' + (fb[0].startsWith('\\fbox{\\fbox') ? ' double' : ''), box)
    lines(frame, arg.replace(/^\s*\\centering\s*/, ''), fontPx)
  }
  const mk = /\\makebox\[[^\]]*\]\{/.exec(src)
  if (mk) lines(box, braced(src, mk.index + mk[0].length - 1)?.[0] ?? '', fontPx, 'kt-rl-nameline')
  if (/\\gradetable/.test(src)) {
    // The questions in the document, for the table.
    let qs: Q[] = []
    doc.forEach(n => { if (n.type.name === 'raw_latex') { const p = parseQuestions(n.textContent); if (p) qs = qs.concat(p) } })
    if (qs.length) {
      const t = document.createElement('table')
      t.className = 'kt-rl-grades'
      const row = (label: string, cells: string[]) => {
        const tr = document.createElement('tr')
        for (const c of [label, ...cells]) { const td = document.createElement('td'); td.textContent = c; tr.appendChild(td) }
        t.appendChild(tr)
      }
      const p = qs.map(x => x.points + x.parts.reduce((a, b) => a + b.points, 0))
      row('Question:', [...qs.map((_, k) => String(k + 1)), 'Total'])
      row('Points:', [...p.map(String), String(p.reduce((a, b) => a + b, 0))])
      row('Score:', qs.map(() => '').concat(''))
      box.appendChild(t)
    }
  }
  return box
}

// --------------------------------------------------------------- plugin

export function rawLookOf(node: PMNode, doc: PMNode, meta: DocMeta | null, fontPx: number): HTMLElement | null {
  const text = node.textContent
  if (!meta) return null
  const cls = (meta.documentclass || '').toLowerCase()
  if (cls === 'letter' || cls === 'akletter' || cls.startsWith('scrlttr')) return letterLook(text, meta, fontPx)
  if (cls === 'europasscv') return europassLook(text, meta, fontPx)
  if (cls === 'curve') return rubricLook(text, fontPx)
  if (cls === 'exam') {
    const q = parseQuestions(text)
    if (q && /^\s*\\begin\{questions\}/.test(text) && /\\end\{questions\}\s*$/.test(text)) return questionsLook(q, fontPx)
    return examFrontLook(text, doc, fontPx)
  }
  return null
}

// ------------------------------------------------- the PDF's own picture

// A block's piece of a PDF page, in CSS px: `left` from the left of its
// column, `pad` the room kept above and below what is printed, `above`
// and `below` the room the PDF leaves to what comes before and after it
// (null at a page's top or foot).
export interface RawPicture {
  url: string; width: number; height: number; left: number; pad: number
  above: number | null; below: number | null
}
// By a block's LaTeX (its trailing space dropped): for each place that
// text stands in the document, in order, its pieces (one a page it runs
// over; none when it was not found in the PDF).
export type RawPictures = Map<string, RawPicture[][]>

const PT = 96 / 72
const UNIT_PT: Record<string, number> = { pt: 1, bp: 72.27 / 72, mm: 72.27 / 25.4, cm: 72.27 / 2.54, in: 72.27, pc: 12, em: 10, ex: 4.3 }
const SKIP_PT: Record<string, number> = { smallskip: 3, medskip: 6, bigskip: 12 }

// Commands that set something and print nothing, one to a line.
const SETTING_RE = new RegExp('^\\\\(?:'
  + '(?:appendix|frontmatter|mainmatter|backmatter|linenumbers|nolinenumbers|phantomsection|noindent|centering|raggedright|raggedleft'
  + '|sloppy|fussy|onehalfspacing|doublespacing|singlespacing|null|par|smallskip|medskip|bigskip|vfill|flushbottom|raggedbottom)(?![A-Za-z])'
  + '|(?:pagestyle|thispagestyle|pagenumbering|label|vspace\\*?|setstretch|bibliographystyle|graphicspath|selectlanguage|markboth|markright)\\s*(?:\\{[^{}]*\\}){1,2}'
  + '|(?:setcounter|addtocounter|setlength|addtolength)\\s*\\{[^{}]*\\}\\s*\\{[^{}]*\\}'
  + '|addcontentsline\\s*(?:\\{[^{}]*\\}){3}'
  + '|(?:begin|end)\\{(?:multicols\\*?|spacing|landscape|onehalfspace|doublespace|singlespace|sloppypar)\\}(?:\\{[^{}]*\\})?'
  + ')\\s*(?:%.*)?$')

// The room a block that prints nothing takes down the page, in px: 0 for
// a setting (\appendix, \pagestyle{...}), the space asked for a
// \vspace or \bigskip. null: the block prints something, or may.
export function silentRaw(text: string, fontPx: number): number | null {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean)
  if (!lines.length) return null
  let room = 0
  for (const l of lines) {
    if (/^%/.test(l)) continue
    if (!SETTING_RE.test(l)) return null
    const skip = /^\\(smallskip|medskip|bigskip)/.exec(l)
    if (skip) room += SKIP_PT[skip[1]] * PT
    const v = /^\\vspace\*?\s*\{\s*(-?[\d.]+)\s*(pt|bp|mm|cm|in|pc|em|ex|\\baselineskip)\s*\}/.exec(l)
    if (v) {
      const n = Number(v[1]) || 0
      room += v[2] === 'em' ? n * fontPx : v[2] === 'ex' ? n * fontPx * 0.43 : v[2] === '\\baselineskip' ? n * fontPx * 1.2 : n * UNIT_PT[v[2]] * PT * 72 / 72.27
    }
  }
  return Math.max(0, room)
}

const PAGE_BREAK_ONLY = /^\s*\\(?:newpage|clearpage|pagebreak|cleardoublepage)\s*$/

// Whether a block is one to show as its picture from the PDF: not one the
// editor draws by other means (an element, a table of contents, a
// bibliography, verbatim text, a CV's or a poster's own view), nor one
// that prints nothing.
export function pictureWanted(text: string, cls: string): boolean {
  if (!text.trim()) return false
  if (cls === 'moderncv' || cls === 'tikzposter' || cls === 'a0poster') return false
  if (parseWidget(text) || tocBlock(text) || verbatimParts(text)) return false
  if (text.includes('\\begin{thebibliography}') || PAGE_BREAK_ONLY.test(text)) return false
  if (text.split('\n').every(l => !l.trim() || /^\s*%/.test(l))) return false
  return silentRaw(text, 16) === null
}

interface LookState { decos: DecorationSet; editing: boolean; pictures: RawPictures | null }
const rawLookKey = new PluginKey<LookState>('kt-raw-look')

// The pictures the page shows now (the Word export puts them in place of
// the LaTeX it cannot write itself).
export function rawPicturesOf(state: EditorState): RawPictures | null {
  return rawLookKey.getState(state)?.pictures ?? null
}

// The compiled PDF's pictures of the document's LaTeX blocks (null: none).
export function setRawPictures(view: EditorView, pictures: RawPictures | null): void {
  view.dispatch(view.state.tr.setMeta(rawLookKey, { pictures }).setMeta('addToHistory', false))
}

// \\begin{verbatim} (lstlisting, Verbatim, minted) ... \\end{...}: the text
// set as the PDF prints it - typewriter, line for line - and edited in
// place; the two lines of LaTeX around it hidden.
const VERBATIM_RE = /^(\s*\\begin\{(verbatim\*?|Verbatim|lstlisting|minted)\}(?:\[[^\]\n]*\])?(?:\{[^}\n]*\})?\n)([\s\S]*?)(\n\\end\{\2\}\s*)$/
export function verbatimParts(text: string): { head: number; body: string; tail: number; kind: string } | null {
  const m = VERBATIM_RE.exec(text)
  return m ? { head: m[1].length, body: m[3], tail: m[4].length, kind: m[2] } : null
}

function verbatimDecos(doc: PMNode): Decoration[] {
  const out: Decoration[] = []
  doc.forEach((node, pos) => {
    if (node.type.name !== 'raw_latex') return
    const v = verbatimParts(node.textContent)
    if (!v) return
    const from = pos + 1, to = pos + node.nodeSize - 1
    out.push(Decoration.node(pos, pos + node.nodeSize, { class: 'kt-raw-verbatim', 'data-kind': /lstlisting|minted/.test(v.kind) ? 'Code' : 'Verbatim' }))
    out.push(Decoration.inline(from, from + v.head, { class: 'kt-verb-hide' }), Decoration.inline(to - v.tail, to, { class: 'kt-verb-hide' }))
  })
  return out
}

// The app's Edit window for a letter (app/actions/letter.ts); without it a
// click shows the LaTeX.
export const rawLookHooks: { letter: (() => void) | null; exam: ((pos: number) => void) | null } = { letter: null, exam: null }

// `meta`: the document's settings (the letter's sender, its class).
export function rawLookPlugin(meta: (state: EditorState) => DocMeta | null, fontPx: () => number): Plugin {
  // Click: the caret into the block, which shows its LaTeX.
  const toCode = (view: EditorView, pos: number) => {
    const at = view.state.doc.resolve(Math.min(pos + 1, view.state.doc.content.size))
    view.dispatch(view.state.tr.setSelection(TextSelection.near(at)))
    view.focus()
  }
  const build = (state: EditorState, editing: boolean, pictures: RawPictures | null): DecorationSet => {
    const m = meta(state)
    const cls = (m?.documentclass || '').toLowerCase()
    const decos: Decoration[] = verbatimDecos(state.doc)
    if (!m) return DecorationSet.create(state.doc, decos)
    const native = cls === 'letter' || cls === 'akletter' || cls.startsWith('scrlttr') || cls === 'exam' || cls === 'europasscv' || cls === 'curve'
    const { from, to } = state.selection
    // How many times each block's text has come up (the same LaTeX twice
    // is two pictures).
    const seen = new Map<string, number>()
    // An exam cover's table of marks is drawn from the questions: redrawn
    // when they change.
    let marks = ''
    if (cls === 'exam') state.doc.forEach(n => { if (n.type.name === 'raw_latex' && /\\begin\{questions\}/.test(n.textContent)) marks += n.textContent })
    state.doc.forEach((node, pos) => {
      if (node.type.name !== 'raw_latex') return
      const text = node.textContent
      const wanted = pictureWanted(text, cls)
      const key = text.replace(/\s+$/, '')
      const nth = seen.get(key) ?? 0
      if (wanted) seen.set(key, nth + 1)
      // Being edited (the caret moved or clicked into it): the code. A
      // document just opened, its caret at the start, keeps the drawing.
      // An exam's questions and cover are objects (atomicRaw.ts): a click
      // selects them, their Edit window changes them; never shown as code.
      const exam = cls === 'exam' && (isQuestionsBlock(text) || isExamCover(text))
      if (!exam && editing && from <= pos + node.nodeSize - 1 && to >= pos + 1) return
      const px = fontPx()
      const look = native ? rawLookOf(node, state.doc, m, px) : null
      if (look) {
        decos.push(Decoration.node(pos, pos + node.nodeSize, { class: 'kt-raw-widget kt-raw-looked' }))
        decos.push(Decoration.widget(pos + node.nodeSize, (view: EditorView) => {
          const el = rawLookOf(node, view.state.doc, m, px) ?? look
          el.classList.add('kt-widget')
          el.contentEditable = 'false'
          const isLetter = el.classList.contains('kt-rl-letter')
          if (exam) {
            const name = isQuestionsBlock(text) ? N_('Exam questions') : N_('Exam cover')
            el.title = rawLookHooks.exam ? t('{0}: click to select, double-click to edit', t(name))
              : t('{0}: click to select, double-click to edit its LaTeX', t(name))
            const at = () => {
              const p = view.posAtDOM(el, 0)
              const before = view.state.doc.resolve(p).nodeBefore
              return before ? p - before.nodeSize : -1
            }
            const tag = div('kt-widget-tag')
            tag.textContent = t(name)
            const x = document.createElement('button')
            x.type = 'button'
            x.className = 'kt-widget-close'
            x.textContent = '\u00d7'
            x.title = name === 'Exam questions' ? t('Remove the exam questions') : t('Remove the exam cover')
            x.addEventListener('mousedown', e => {
              e.preventDefault()
              e.stopPropagation()
              const p = at()
              const n = p >= 0 ? view.state.doc.nodeAt(p) : null
              if (!n) return
              const tr = view.state.tr.delete(p, p + n.nodeSize)
              tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(p, tr.doc.content.size))))
              view.dispatch(tr.scrollIntoView())
              view.focus()
            })
            el.prepend(tag)
            el.appendChild(x)
            el.addEventListener('mousedown', e => {
              e.preventDefault()
              const p = at()
              if (p < 0) return
              view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, p)))
              view.focus()
            })
            el.addEventListener('dblclick', e => {
              e.preventDefault()
              const p = at()
              if (p < 0) return
              if (rawLookHooks.exam) rawLookHooks.exam(p)
              else toCode(view, p)
            })
            return el
          }
          el.title = isLetter && rawLookHooks.letter ? 'Click to edit the letter (its LaTeX is in the Code view)' : 'Click to edit its LaTeX'
          el.addEventListener('mousedown', e => {
            e.preventDefault()
            // A letter: its Edit window.
            if (isLetter && rawLookHooks.letter) { rawLookHooks.letter(); return }
            toCode(view, pos)
          })
          return el
        }, { side: -1, ignoreSelection: true, key: `rl:${pos}:${cls}:${px}:${m.preamble_extras ?? ''}:${node.textContent}${/\\gradetable/.test(node.textContent) ? marks : ''}` }))
        return
      }
      // Prints nothing: no room on the page (a \vspace its space), a
      // small mark in the margin to reach its LaTeX.
      const room = cls === 'moderncv' || cls === 'tikzposter' || cls === 'a0poster' ? null : silentRaw(text, px)
      if (room !== null) {
        decos.push(Decoration.node(pos, pos + node.nodeSize, { class: 'kt-raw-widget kt-raw-looked' }))
        decos.push(Decoration.widget(pos + node.nodeSize, (view: EditorView) => {
          const el = div('kt-rl-silent')
          el.contentEditable = 'false'
          el.style.height = `${room}px`
          const mark = document.createElement('span')
          mark.className = 'kt-rl-mark'
          mark.textContent = 'TeX'
          mark.title = `${text.trim()}\n\n${t('Prints nothing. Click to edit its LaTeX.')}`
          mark.addEventListener('mousedown', e => { e.preventDefault(); toCode(view, pos) })
          el.appendChild(mark)
          return el
        }, { side: -1, ignoreSelection: true, key: `rs:${pos}:${room}:${text}` }))
        return
      }
      // Anything else: as the PDF prints it, once compiled.
      const pieces = wanted ? pictures?.get(key)?.[nth] : undefined
      if (!pieces?.length) return
      // The PDF's own room around it, in place of the page view's: the
      // text before ends at its last line's foot as the PDF's does; the
      // text after starts a little above its letters (a line's leading),
      // which the PDF's room does not count. At a page's top or foot the
      // PDF says nothing, and the page view's spacing stays.
      const above = pieces[0].above, below = pieces[pieces.length - 1].below
      decos.push(Decoration.node(pos, pos + node.nodeSize, above === null
        ? { class: 'kt-raw-widget kt-raw-looked' } : { class: 'kt-raw-widget kt-raw-looked kt-raw-flush' }))
      decos.push(Decoration.widget(pos + node.nodeSize, (view: EditorView) => {
        const el = div('kt-rl kt-rl-pdf kt-widget')
        el.contentEditable = 'false'
        el.title = t('Shown as in the PDF. Click to edit its LaTeX.')
        if (above !== null) el.style.marginTop = `${Math.max(0, above - 2)}px`
        if (below !== null) { el.style.marginBottom = `${Math.max(0, below - 0.3 * px)}px`; el.dataset.below = '1' }
        for (const p of pieces) {
          const piece = div('kt-rl-piece', el)
          const img = document.createElement('img')
          img.src = p.url
          img.decoding = 'sync'
          img.draggable = false
          img.alt = ''
          img.style.cssText = `width:${p.width}px;aspect-ratio:${p.width} / ${p.height};margin:${-p.pad}px 0 ${-p.pad}px ${p.left}px;`
          piece.appendChild(img)
        }
        el.addEventListener('mousedown', e => { e.preventDefault(); toCode(view, pos) })
        return el
      }, { side: -1, ignoreSelection: true, key: `rp:${pos}:${px}:${above}:${below}:${pieces.map(p => p.url).join(' ')}` }))
    })
    return DecorationSet.create(state.doc, decos)
  }
  let lastMeta: DocMeta | null = null
  let lastPx = 0
  return new Plugin<LookState>({
    key: rawLookKey,
    state: {
      init: (_c, s) => { lastMeta = meta(s); lastPx = fontPx(); return { decos: build(s, false, null), editing: false, pictures: null } },
      apply: (tr, prev, _old, s) => {
        // The class, the sender or the type size changed: drawn again.
        const changed = meta(s) !== lastMeta || fontPx() !== lastPx
        lastMeta = meta(s)
        lastPx = fontPx()
        const got = tr.getMeta(rawLookKey) as { pictures: RawPictures | null } | undefined
        const pictures = got ? got.pictures : prev.pictures
        const editing = tr.selectionSet ? true : prev.editing
        return tr.docChanged || tr.selectionSet || changed || got ? { decos: build(s, editing, pictures), editing, pictures } : prev
      },
    },
    props: { decorations: s => rawLookKey.getState(s)?.decos },
  })
}
