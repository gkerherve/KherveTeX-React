// The PDF's geometry on screen: per-block fonts, margins, line heights,
// indents, heading / theorem / equation numbers and the labels a class
// prints around blocks. A port of DocumentEditor._apply_page_layout and
// its helpers (editor.py), computed from the ProseMirror document instead
// of QTextBlock formats. Pixel values are at 100 % zoom; App scales the
// whole page.
import { formatDate } from '../core/dateFormat.ts'
import { docNames, documentLanguage, translatedLabel, type DocNames } from '../core/languages.ts'
import { elegantKind, elegantLabel, elegantLook } from './elegantTheorems.ts'
import type { PdfTypography } from '../app/pageAnchors.ts'
import type { Node as PMNode } from 'prosemirror-model'
import { CALLOUT_KINDS, classSupportsChapter, isCallout, THEOREM_KINDS, type DocMeta } from '../core/model.ts'
import { byCode, DPI } from '../core/pageSizes.ts'
import { classKeepsOwnText } from '../core/serializer.ts'
import { lookFor, numberLabel, type LabelSpec, type Look, type StyleKey, type StyleSpec } from './classLooks.ts'
import { moderncvLook } from './cvView.ts'
import { posterLook } from './posterView.ts'
import { baselineskipPt, pdfFont, type ScreenFont } from './latexFonts.ts'

// Where Qt puts the baseline within a fixed-height line, from the line's
// top (Latin Modern's ascent over its line height).
import { tocBlock } from './toc.ts'
import { curveHead, minutesHead } from './minutesHead.ts'
import { rawFloats } from '../core/references.ts'
import { parseWidget } from '../core/widgets.ts'
// 1 -> A, 26 -> Z, 27 -> AA (LaTeX's \\Alph stops at Z).
function letterOf(n: number): string {
  let out = ''
  for (let k = n; k > 0; k = Math.floor((k - 1) / 26)) out = String.fromCharCode(65 + ((k - 1) % 26)) + out
  return out || '0'
}

export const PAGE_BREAK_RE = /^\s*\\(?:newpage|clearpage|pagebreak|cleardoublepage)\s*$/
export const BASELINE_AT = 0.79
export const PX_PER_CM = 96 / 2.54
export const PT_PX = 96 / 72
// Latin Modern's hhea ascent + descent: QFontMetricsF.height() in em.
export const FONT_HEIGHT_EM = 1.407

// ---- per-block user state encoding (editor.py) ----
export const S = {
  PARAGRAPH: 0, TITLE: 7, AUTHOR: 8, ABSTRACT: 9, KEYWORDS: 10, CHAPTER: 11,
  FRAME: 12, AFFILIATION: 13, CORRESPONDENCE: 14, THEOREM: 15, BOX: 16,
  HEADING_STAR_BASE: 20, CHAPTER_STAR: 31, MATH_BLOCK: 99, FIGURE: 100, TABLE: 101, RAW: 102,
} as const

const TITLE_BLOCK_KEYS: Record<number, StyleKey> = {
  [-1]: 'title', [-2]: 'author', [-3]: 'abstract', [-4]: 'keywords',
  [-6]: 'frame', [-7]: 'affiliation', [-8]: 'correspondence',
}

// apply_heading's code for a text-block style, null for anything that is
// not a styled text line.
export function styleCode(state: number): number | null {
  switch (state) {
    case S.PARAGRAPH: return 0
    case S.TITLE: return -1
    case S.AUTHOR: return -2
    case S.ABSTRACT: return -3
    case S.KEYWORDS: return -4
    case S.CHAPTER: case S.CHAPTER_STAR: return -5
    case S.FRAME: return -6
    case S.AFFILIATION: return -7
    case S.CORRESPONDENCE: return -8
  }
  if (state >= 1 && state <= 5) return state
  if (state > S.HEADING_STAR_BASE && state <= S.HEADING_STAR_BASE + 5) return state - S.HEADING_STAR_BASE
  return null
}

// The look entry that draws a block in this state.
export function styleKey(state: number): StyleKey | null {
  const code = styleCode(state)
  if (code === null || code === 0) return null
  if (code === -5) return 'h1'
  return TITLE_BLOCK_KEYS[code] ?? (`h${code}` as StyleKey)
}

// The Qt user state a ProseMirror text node stands for.
export function stateOf(node: PMNode): number {
  const a = node.attrs
  switch (node.type.name) {
    case 'paragraph': case 'list_item': return S.PARAGRAPH
    case 'title': return S.TITLE
    case 'author': return S.AUTHOR
    case 'abstract': return S.ABSTRACT
    case 'keywords': return S.KEYWORDS
    case 'frame': return S.FRAME
    case 'affiliation': return S.AFFILIATION
    case 'correspondence': return S.CORRESPONDENCE
    case 'theorem': return S.THEOREM
    case 'box': return S.BOX
    case 'section':
      if (a.level === 0) return a.numbered ? S.CHAPTER : S.CHAPTER_STAR
      return a.numbered ? a.level : S.HEADING_STAR_BASE + a.level
    case 'math_block': return S.MATH_BLOCK
    case 'figure': return S.FIGURE
    case 'table': return S.TABLE
    default: return S.RAW
  }
}

// The editor's screen family: the user's explicit choice, or the PDF's.
const SCREEN_FONTS_FOR_LATEX: Record<string, string[]> = {
  default: ['Latin Modern Roman', 'LM Roman 10', 'CMU Serif', 'Computer Modern', 'Times New Roman', 'Times'],
  times: ['Times New Roman', 'Times', 'TeX Gyre Termes', 'Nimbus Roman'],
  palatino: ['Palatino Linotype', 'Palatino', 'TeX Gyre Pagella', 'Book Antiqua'],
  helvetica: ['Helvetica', 'Arial', 'TeX Gyre Heros', 'Liberation Sans'],
  courier: ['Courier New', 'Courier', 'TeX Gyre Cursor'],
  charter: ['Charter', 'Bitstream Charter', 'XCharter'],
  libertine: ['Linux Libertine O', 'Linux Libertine', 'Libertinus Serif'],
}

export function screenFontFor(meta: DocMeta): string {
  const chosen = meta.visual_font_family
  if (chosen && chosen !== 'Georgia') return `'${chosen}'`
  if (meta.body_font_family === 'default') return pdfFont(moderncvLook(lookFor(meta.documentclass, meta.body_font_pt), meta).body.font).family
  const list = SCREEN_FONTS_FOR_LATEX[meta.body_font_family]
  if (list) return [...list, chosen || 'Georgia'].map(f => `'${f}'`).join(', ') + ', serif'
  return `'${chosen || 'Georgia'}'`
}

export interface CharStyle {
  family: string
  sizePx: number
  bold: boolean
  italic: boolean
  upper: boolean
  // '' = the page's own text colour.
  color: string
}

export interface PaintedLabel {
  text: string
  family: string
  bold: boolean
  italic: boolean
  color: string
  sizePx: number
  // Baseline above the block's first baseline, px (negative: below).
  up: number
  centred: boolean
  // The \\maketitle date (right-click: remove it or change its format).
  date?: boolean
  // Run-in labels: x from the line start.
  left?: number
}

export interface BlockLayout {
  pos: number
  // Position of the item inside its list, for list items.
  state: number
  char: CharStyle | null
  align: 'left' | 'center' | 'right' | 'justify'
  // Qt block format margins (px), before collapsing.
  top: number
  bottom: number
  left: number
  right: number
  indent: number
  // A styled or nested list item's label (listLabels).
  marker?: string
  // px, 'normal' or a proportional factor.
  lineHeight: number | 'normal' | { proportional: number }
  // Painted before the first line, as HEADING_NUMBER / THEOREM_LABEL.
  number: string
  numberGap: number
  numberStyle: 'heading' | 'theorem' | 'proof' | 'callout' | 'ebox' | 'ebrun' | null
  // elegantbook's theorem boxes and coloured labels (elegantTheorems.ts):
  // every paragraph of a boxed one carries its colour and suit.
  elegant?: { boxed: boolean; color: string; suit: string; italic: boolean }
  equationNumber: string
  // A captioned figure's or table's number as its caption prints it
  // ("4.2" in a class with chapters, "3" in an article).
  floatNumber?: string
  above: PaintedLabel[]
  runIn: PaintedLabel | null
  breakBefore: boolean
  // The break is only where the compiled PDF starts a page.
  pdfBreak?: boolean
  // The new page is a right-hand one (a chapter in a two-sided book):
  // LaTeX leaves the left-hand page before it blank.
  oddPage?: boolean
  // Set down its sheet as report sets its abstract on a page of its own
  // (\\titlepage's \\vfil above it and below it, paginate.ts).
  centreSheet?: boolean
  // CSS margin-top after Qt's margin collapsing.
  gap: number
  // A heading the next paragraph's first line continues on (\paragraph).
  runInHeading?: boolean
  spans?: boolean
  // A first line grown tall to set its baseline low: Qt puts the baseline
  // at BASELINE_AT of that height; CSS gets there with padding.
  tall?: { lead: number; padTop: number; padBottom: number }
  // Room under a block for a label painted below it (the \\maketitle date
  // under a title block that runs across the columns).
  padBottom?: number
  // A rule under the block (px under its text): the one-line
  // \\maketitle's \\hrule.
  ruleBelow?: number
  // A thebibliography block, drawn as the reference list LaTeX prints:
  // its unnumbered title (\refname / \bibname) and the entries.
  bib?: { title: string; titleChar: CharStyle; bodyChar: CharStyle }
}

export interface RunningHead {
  pos: number; isChapter: boolean; text: string; level: number; title: string; number: string
}

export interface PageGeometry {
  widthPx: number
  heightPx: number
  topPx: number
  bottomPx: number
  leftPx: number
  rightPx: number
  cols: number
  colGapPx: number
}

export interface DocLayout {
  look: Look
  geometry: PageGeometry
  blocks: BlockLayout[]
  heads: RunningHead[]
  bodyChar: CharStyle
  fields: Record<string, string>
  // The reference list LaTeX prints at the end (\bibliography): its
  // title and the title's look.
  bibTitle: { title: string; titleChar: CharStyle }
  // The words the page prints, in the document's language (languages.ts).
  names: DocNames
  // A table of contents (list of figures, tables) as LaTeX sets it: its
  // title an unnumbered chapter (or section) title, its entries on the
  // body's line spacing, a chapter's entry 1em lower.
  toc: TocLook
  // LaTeX's lengths the drawn blocks are set with (px): the body's line,
  // \\intextsep around a figure or table, \\abovecaptionskip.
  // linePx: a line of the body; floatLinePx: a line in a figure or table
  // (their rows and captions stay single-spaced whatever the line spacing).
  spacing: { linePx: number; floatLinePx: number; intextPx: number; capSkipPx: number }
}

export interface TocLook { titleChar: CharStyle; titleTop: number; titleBelow: number; rowPx: number; rowGap: number; chapterGap: number; titles?: Record<string, string> }

interface LBlock {
  node: PMNode
  pos: number
  state: number
  text: string
  isTable: boolean
  item?: { index: number; count: number; label?: string }
}

// The text the Qt block holds: inline objects count as characters.
function blockText(node: PMNode): string {
  if (node.type.name === 'math_block') return node.attrs.latex
  if (node.type.name === 'raw_float') return node.attrs.text
  let s = ''
  node.descendants(n => {
    if (n.isText) s += n.text
    else if (n.isInline && n.isLeaf) s += n.type.name === 'line_sep' ? ' ' : '￼'
    return true
  })
  return s
}

// The labels a styled or nested list prints, item by item (serializer's
// listLabelCommands and LaTeX's nesting: 1. (a) i. A. / • – ∗ ·), or null
// for a plain one-level list (the browser's own markers).
const BULLETS: Record<string, string> = { disc: '•', circle: '◦', square: '▪', dash: '–', arrow: '▹', check: '✓', diamond: '⋄' }
const LEVEL_BULLETS = ['•', '–', '∗', '·']
function roman(n: number): string {
  const t: [number, string][] = [[10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]
  let out = ''
  for (const [v, r] of t) while (n >= v) { out += r; n -= v }
  return out
}
const alph = (n: number) => String.fromCharCode(96 + ((n - 1) % 26) + 1)
export function listLabels(list: PMNode): string[] | null {
  const style: string = list.attrs.style || ''
  let nested = false
  list.forEach((it) => { if (it.attrs.level) nested = true })
  if (!style && !nested) return null
  const out: string[] = []
  const counts = [0, 0, 0, 0]
  list.forEach((it) => {
    const lv = Math.min(3, Math.max(0, it.attrs.level || 0))
    counts[lv]++
    for (let k = lv + 1; k < 4; k++) counts[k] = 0
    if (!list.attrs.ordered) { out.push(BULLETS[style] ?? LEVEL_BULLETS[lv]); return }
    const n = counts[lv]
    if (style === 'legal') { out.push(counts.slice(0, lv + 1).join('.') + '.'); return }
    if (lv === 0) {
      const f: Record<string, string> = {
        paren: `${n})`, alpha: `${alph(n)}.`, alphaparen: `${alph(n)})`, Alpha: `${alph(n).toUpperCase()}.`,
        roman: `${roman(n)}.`, Roman: `${roman(n).toUpperCase()}.`,
      }
      out.push(f[style] ?? `${n}.`)
      return
    }
    out.push(lv === 1 ? `(${alph(n)})` : lv === 2 ? `${roman(n)}.` : `${alph(n).toUpperCase()}.`)
  })
  return out
}

function collect(doc: PMNode): LBlock[] {
  const out: LBlock[] = []
  doc.forEach((node, offset) => {
    if (node.type.name === 'list') {
      node.forEach((item, o) => {
        out.push({
          node: item, pos: offset + 1 + o, state: S.PARAGRAPH, text: blockText(item), isTable: false,
          item: { index: out.length, count: node.childCount },
        })
      })
      // Fix the item numbers relative to the list.
      const first = out.length - node.childCount
      for (let i = first; i < out.length; i++) out[i].item!.index = i - first
      // A styled or nested list: each item's label as the PDF prints it.
      const labels = listLabels(node)
      if (labels) for (let i = first; i < out.length; i++) out[i].item!.label = labels[i - first]
      return
    }
    const isTable = node.type.name === 'table' || node.type.name === 'figure'
    out.push({ node, pos: offset, state: stateOf(node), text: isTable ? '' : blockText(node), isTable })
  })
  return out
}

const NUMBERABLE_ENV_RE = /\\begin\{((?:align|gather|multline|flalign|alignat|eqnarray)\*?)\}/

// The gaps between the rows of a display, down its tallest part: 0 for a
// one-line equation, 2 for a three-row matrix or cases, the rows of an
// aligned plus those of the tallest matrix inside it.
export function displayRowGaps(latex: string): number {
  const stack: { rows: number; inner: number }[] = [{ rows: 0, inner: 0 }]
  const re = /\\begin\{[^}]*\}|\\end\{[^}]*\}|\\\\/g
  let m: RegExpExecArray | null
  while ((m = re.exec(latex))) {
    const top = stack[stack.length - 1]
    if (m[0] === '\\\\') top.rows++
    else if (m[0].startsWith('\\begin')) stack.push({ rows: 0, inner: 0 })
    else if (stack.length > 1) {
      const done = stack.pop()!
      const parent = stack[stack.length - 1]
      parent.inner = Math.max(parent.inner, done.rows + done.inner)
    }
  }
  while (stack.length > 1) { const done = stack.pop()!; const parent = stack[stack.length - 1]; parent.inner = Math.max(parent.inner, done.rows + done.inner) }
  return stack[0].rows + stack[0].inner
}

export function mathBlockIsNumbered(latex: string, numbered: boolean): boolean {
  const m = NUMBERABLE_ENV_RE.exec(latex)
  if (m) return !m[1].endsWith('*')
  return !!numbered
}

// Text width measurement for run-in headings and labels.
let canvas: CanvasRenderingContext2D | null | undefined
export function textWidth(text: string, c: { family: string; sizePx: number; bold: boolean; italic: boolean }): number {
  if (canvas === undefined) {
    canvas = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null
  }
  if (!canvas) return text.length * c.sizePx * 0.5
  canvas.font = `${c.italic ? 'italic ' : ''}${c.bold ? '700' : '400'} ${c.sizePx}px ${c.family}`
  return canvas.measureText(text).width
}

const TODAY = () => new Date()
// `pdfBreaks`: the blocks the compiled PDF starts a page with; with
// `pdfPaged` those are the title-page breaks too, in place of the ones the
// class look predicts (a short abstract shares its page with the keywords).
//
// `pdf`: the compiled PDF's body size and columns. When the PDF's body
// size differs from the class look's (the look measured the class at its
// default size; [11pt]amsart prints at 10.95 pt), every size and space of
// the look is scaled to it; its columns replace the look's.
// A \setlength{\parskip}{...} among the document's own preamble lines (an
// imported Word document with no space between its paragraphs sets 0pt):
// it comes after KherveTeX's 0.8em in the LaTeX, so it is what the PDF uses.
export function parskipFromExtras(extras: string, emPx: number, pt: number): number | null {
  const ms = [...(extras || '').matchAll(/\\setlength\s*\{\s*\\parskip\s*\}\s*\{\s*(-?[\d.]+)\s*(pt|bp|em|ex|mm|cm|in)?\s*(?:plus[^}]*)?\}/g)]
  if (!ms.length) return null
  const m = ms[ms.length - 1]
  const v = parseFloat(m[1])
  if (!Number.isFinite(v)) return null
  const per: Record<string, number> = { pt, bp: pt * 72.27 / 72, em: emPx, ex: emPx * 0.43, mm: pt * 2.845, cm: pt * 28.45, in: pt * 72.27 }
  return Math.max(0, v * (per[m[2] ?? 'pt'] ?? pt))
}

export function layoutDocument(doc: PMNode, meta: DocMeta, headingOffset: number[] = [0, 0, 0, 0, 0, 0],
  pdfBreaks: ReadonlySet<number> = new Set(), pdfPaged = false, pdf: PdfTypography | null = null,
  // The Continuous tab: no block starts a sheet (each keeps its space before).
  noPages = false): DocLayout {
  // The words the page prints, in the document's language.
  const names = docNames(meta)
  // moderncv's own fonts and colours on its measured sizes (cvView.ts).
  const measured = posterLook(moderncvLook(lookFor(meta.documentclass, meta.body_font_pt), meta), meta, doc)
  const k = pdf ? pdf.bodyPt / measured.body.size : 1
  const scaled = pdf && Math.abs(k - 1) > 0.04 && k > 0.6 && k < 1.6 ? scaleLook(measured, k) : measured
  // A \\maketitle redefined as one line (the planners' header: the title
  // on the left, the author on the right, a rule under them).
  const inlineTitle = INLINE_TITLE_RE.test(meta.preamble_extras || '')
  // Date switched off (Insert > Date, or \\date{} in the preamble): the page
  // shows none.
  const noDate = meta.show_date === false || inlineTitle || /\\date\{\s*\}/.test(meta.preamble_extras || '')
  const lookOwn = noDate ? { ...scaled, date: undefined } : scaled
  // curve: \makeheaders' address lines above the name set it 40.5 pt
  // lower than the class was measured with (its PDF).
  const cv = /^curve$/i.test((meta.documentclass || '').trim())
    ? curveHead(meta.preamble_extras || '', /\\makeheaders/.test((meta.preamble_extras || '') + doc.textContent)) : null
  const look = cv && (cv.left.length || cv.right.length) && lookOwn.title?.top
    ? { ...lookOwn, title: { ...lookOwn.title, top: lookOwn.title.top + 40.48 } } : lookOwn
  const g = look.geometry
  const pt = PT_PX
  const page = byCode(meta.page_size)
  // A class with a fixed paper size prints on its own page.
  const followsPage = g.follows_page !== false
  const [pw, ph] = meta.landscape ? [page.height_in, page.width_in] : [page.width_in, page.height_in]
  const widthPx = followsPage ? Math.round(pw * DPI) : Math.round(g.page_w * pt)
  const heightPx = followsPage ? Math.round(ph * DPI) : Math.round(g.page_h * pt)
  // A class that ignores the document's margins prints with its own.
  const side = (key: 'top' | 'bottom' | 'left' | 'right', cm: number) => {
    const own = g[key]
    return g.follows_margins !== false || own === undefined || own === null ? cm * PX_PER_CM : own * pt
  }
  const topPx = side('top', meta.margin_top_cm)
  const geometry: PageGeometry = {
    widthPx, heightPx, topPx, bottomPx: side('bottom', meta.margin_bottom_cm),
    leftPx: side('left', meta.margin_left_cm), rightPx: side('right', meta.margin_right_cm),
    cols: g.follows_margins !== false ? Math.max(1, Math.trunc(meta.column_count || 1)) : Math.max(1, Math.trunc(g.cols || 1)),
    colGapPx: (g.colsep || 10) * pt,
  }
  // Only when the PDF shows its columns: pages of tables and elements do
  // not, and the document's own setting stands.
  if (pdf && pdf.colsSure !== false && pdf.cols !== geometry.cols) {
    geometry.cols = pdf.cols
    if (pdf.colGapPt) geometry.colGapPx = pdf.colGapPt * pt
  }

  // A class with its own margins, printed with others than its look was
  // measured with (an option changes them): the text area ends where the
  // PDF's full pages end.
  if (pdf?.bodyBottomPt && g.follows_margins === false) {
    const bottom = heightPx - pdf.bodyBottomPt * pt
    if (bottom > 20 && bottom < heightPx * 0.3 && Math.abs(bottom - geometry.bottomPx) > 10) geometry.bottomPx = bottom
  }

  const visual = screenFontFor(meta)
  const replaced = (meta.visual_font_family !== '' && meta.visual_font_family !== 'Georgia')
    || meta.body_font_family !== 'default'
  // Family, bold, italic for a PDF font; a roman font the user replaced
  // (Format > font) follows that choice, as the LaTeX does.
  const screenFont = (pdfName: string): ScreenFont => {
    const f = pdfFont(pdfName)
    if (replaced && !pdfName.includes('Sans')) return { ...f, family: visual }
    return f
  }
  const styleChar = (key: string, scale = 1): CharStyle => {
    const spec = ((look as unknown as Record<string, StyleSpec | undefined>)[key]) ?? look.body
    const f = screenFont(spec.font)
    const color = (spec as StyleSpec).color ?? '#000000'
    return {
      family: f.family, bold: f.bold, italic: f.italic, sizePx: spec.size * scale * pt,
      upper: !!(spec as StyleSpec).upper, color: color !== '#000000' ? color : '',
    }
  }
  const bodyChar: CharStyle = {
    family: visual, sizePx: look.body.size * pt, bold: false, italic: false, upper: false, color: '',
  }
  const classChapters = classSupportsChapter(meta.documentclass)
  const headingChar = (level: number): CharStyle =>
    level >= 1 ? styleChar(`h${level}`) : styleChar('h1', classChapters ? 1.0 : 1.44)
  const frameChar = (): CharStyle => look.frame ? styleChar('frame')
    : { family: 'system-ui, sans-serif', sizePx: 18 * pt, bold: true, italic: false, upper: false, color: '#1565C0' }
  const charFor = (state: number): CharStyle | null => {
    const code = styleCode(state)
    if (state === S.THEOREM || state === S.BOX) return bodyChar
    if (code === null) return null
    if (code === 0) return bodyChar
    if (code === -5) return headingChar(0)
    if (code === -6) return frameChar()
    if (code < 0) return styleChar(TITLE_BLOCK_KEYS[code])
    return headingChar(code)
  }

  const blocks = collect(doc)
  const labelEntry = (spec: LabelSpec | StyleSpec, text0: string, upPx: number, centred: boolean): PaintedLabel => {
    // In the document's language, as babel prints the class's words.
    const text = translatedLabel(text0, names)
    const f = screenFont(spec.font)
    const color = spec.color ?? '#000000'
    return {
      text, family: f.family, bold: f.bold, italic: f.italic,
      color: color === '#000000' ? '' : color, sizePx: spec.size * pt, up: upPx, centred: !!centred,
    }
  }

  const body = look.body
  const emPx = body.size * pt
  // The document's own line spacing and paragraph settings, where its
  // class takes them (a journal, poster or CV class prints its own).
  const indentMode = meta.paragraph_indent || classKeepsOwnText(meta)
  const extrasParskip = indentMode ? null : parskipFromExtras(meta.preamble_extras + (meta.design?.para_space_pt !== undefined ? `\\setlength{\\parskip}{${meta.design.para_space_pt}pt}` : ''), emPx, pt)
  const spacing = classKeepsOwnText(meta) ? 1 : Math.max(0.5, Number(meta.line_spacing || 1.0))
  const stretch = baselineskipPt(meta.body_font_pt, spacing) / baselineskipPt(meta.body_font_pt, 1.0)
  const bodyLinePx = body.leading * stretch * pt
  // The standard classes' lengths at the document's size (size10.clo,
  // size11.clo, size12.clo): \\intextsep, and each list level's
  // [\\topsep, \\parsep, \\itemsep] with \\partopsep.
  const sizeStep = (meta.body_font_pt || body.size) >= 11.5 ? 2 : (meta.body_font_pt || body.size) >= 10.5 ? 1 : 0
  const intextPx = [12, 12, 14][sizeStep] * pt
  const partopsep = [2, 3, 3][sizeStep]
  const LIST_SEP: [number, number, number][] = [
    [[8, 4, 4], [9, 4.5, 4.5], [10, 5, 5]][sizeStep] as [number, number, number],
    [[4, 2, 2], [4.5, 2, 2], [5, 2.5, 2.5]][sizeStep] as [number, number, number],
    [[2, 0, 2], [2, 0, 2], [2.5, 0, 2.5]][sizeStep] as [number, number, number],
  ]
  const listSep = (level: number) => LIST_SEP[Math.max(0, Math.min(2, level || 0))]
  // The space between paragraphs outside a list (\\parskip).
  const parskipPx = indentMode ? (body.parskip || 0) * pt : extrasParskip ?? 0.8 * emPx
  // What the document's own settings add around a block, beyond the
  // distances measured in its class (single-spaced, paragraphs indented):
  // the space between paragraphs, which LaTeX puts before every paragraph
  // - a heading, the text under it, a display, the text after a figure -
  // and the line spacing, which stretches a heading's own line and the
  // line a block is set from as it does the body's (\baselinestretch).
  const parExtra = indentMode ? 0 : parskipPx / pt
  const lineExtra = stretch - 1

  // ---- _title_page_breaks ----
  const titleBreaks = new Set<number>()
  if (!noPages && !pdfPaged && !(meta.class_options || '').includes('notitlepage')) {
    let pg: number | null = null
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i]
      if (b.isTable || !b.text) continue
      const code = styleCode(b.state)
      const key = code !== null ? TITLE_BLOCK_KEYS[code] : undefined
      const spec = (k: string) => (look as unknown as Record<string, StyleSpec | undefined>)[k]
      if (key && key !== 'frame' && pg === null && key !== 'title') pg = spec(key)?.page ?? 0
      else if (key === 'title' && pg === null) pg = spec('title')?.page ?? 0
      if (pg === null) break
      let want: number
      if (key && key !== 'frame') {
        want = spec(key)?.page ?? pg
      } else {
        want = spec('h1')?.page ?? pg
        if (want > pg) titleBreaks.add(i)
        break
      }
      if (want > pg) { titleBreaks.add(i); pg = want }
    }
  }

  // meetingmins prints "Minutes for <date>" and who was present and
  // absent under its committee (the title): painted there as the date is,
  // the room for them kept before the next block. Steps measured in its
  // PDF (pt): title to that line, to the first name list, between lists
  // (one line each), and from the last list to a heading after it.
  const mins = /^meetingmins$/i.test((meta.documentclass || '').trim())
    ? minutesHead(meta.preamble_extras || '', meta.class_options || '') : null
  const headLabels: PaintedLabel[] = []
  let headGap: number | null = null
  if (cv && look.title) {
    // curve's PDF: the header lines 50 pt above the name, 12 pt apart (the
    // right one set flush right); the subtitle 24.9 pt under it.
    const roman: LabelSpec = { text: '', font: look.body.font, size: look.body.size, color: '#000000' }
    const textPx = geometry.widthPx - geometry.leftPx - geometry.rightPx
    cv.left.forEach((l, k) => headLabels.push(labelEntry(roman, l, (49.88 - k * look.body.leading) * pt, false)))
    cv.right.forEach((l, k) => {
      const e = labelEntry(roman, l, (50.93 - k * look.body.leading) * pt, false)
      headLabels.push({ ...e, left: textPx - textWidth(e.text, e) })
    })
    if (cv.subtitle) headLabels.push(labelEntry({ text: '', font: 'LMRoman12-Italic', size: 20.66, color: '#000000' }, cv.subtitle, -24.91 * pt, true))
    // The first rubric's own top space (its CSS) comes on top of this.
    headGap = cv.subtitle ? 16.6 : 0
  }
  if (mins) {
    const roman: LabelSpec = { text: '', font: look.body.font, size: look.body.size, color: '#000000' }
    const bold: LabelSpec = { ...roman, font: look.h1?.font ?? look.body.font }
    const textPx = geometry.widthPx - geometry.leftPx - geometry.rightPx
    const date = mins.date ?? formatDate(meta.date_format ?? '', TODAY(), false, documentLanguage(meta))
    let y = 16.25
    headLabels.push(labelEntry(roman, `${mins.heading} ${date}`, -y * pt, true))
    y += 34.02 - 19.93
    for (const [lab, text] of mins.items) {
      y += 19.93
      const head = labelEntry(bold, lab, -y * pt, false)
      headLabels.push(head)
      const r = labelEntry(roman, '', 0, false)
      // Its description list: the names after the label, wrapped lines
      // from the list's left margin (25 pt).
      let x = textWidth(lab, head) + 4.9 * pt
      let line = ''
      for (const w of text.split(' ').filter(Boolean)) {
        const t = line ? `${line} ${w}` : w
        if (line && x + textWidth(t, r) > textPx) {
          headLabels.push({ ...r, text: line, up: -y * pt, left: x })
          y += look.body.leading
          x = 25 * pt
          line = w
        } else line = t
      }
      if (line) headLabels.push({ ...r, text: line, up: -y * pt, left: x })
    }
    headGap = y + (mins.items.length ? 34.30 : 18.5) - (look.h1?.above ?? 23.9)
  }
  // The room under the title for the date (or the lines painted there).
  const dateGap: number | null = look.date?.gap ?? headGap

  // ---- _date_blocks ----
  let dateLine = -1, afterDate = -1
  if (look.date || headLabels.length) {
    let last = -1
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i]
      if (b.isTable || !b.text) continue
      const code = styleCode(b.state)
      if (code === -1 || code === -2 || code === -7 || code === -8) last = i
      else { afterDate = last >= 0 ? i : -1; break }
    }
    dateLine = last
  }

  const hasChapterBlocks = blocks.some(b => b.state === S.CHAPTER)
  const offset = [...headingOffset]
  const hasChapters = hasChapterBlocks || offset[0] > 0 || classChapters
  const heads: RunningHead[] = []
  let spanning = true
  // The offset counts the earlier documents' headings by their level
  // (Heading 1 at index 1). In a class with chapters Heading 1 is the
  // chapter and every level counts one place up here: without the shift a
  // project's second document was "Chapter 1" again, its sections 1.1.
  const counters = classChapters ? [offset[0] + (offset[1] ?? 0), ...offset.slice(2), 0] : [...offset]
  let eq = 0, thm = 0
  // elegantbook: each kind its own counter, within the chapter.
  const elegant = elegantLook(meta)
  const ebCount = new Map<string, number>()
  // Captioned figures and tables, numbered as \caption does (by chapter
  // where there are chapters).
  let figs = 0, tabs = 0
  // Before the first chapter (a thesis's front matter) the PDF numbers them
  // 1, 2 - not 0.1.
  const floatPrefix = () => hasChapters && (appendix || counters[0] > 0) ? `${appendix ? letterOf(counters[0]) : counters[0]}.` : ''
  // After \appendix: the top level restarts and is lettered (A, B, C),
  // a chapter called "Appendix A" (the contents list does the same, toc.ts).
  let appendix = false
  const APPENDIX_RE = /^\s*\\appendix\b/
  const COUNTER_NAMES = ['chapter', 'section', 'subsection', 'subsubsection', 'paragraph', 'subparagraph']
  let prevState: number | null = null
  let prevLead = body.leading
  const out: BlockLayout[] = []
  // The gap above a heading that follows a heading (by block index).
  const after = new Map<number, number>()

  const styleLead = (key: StyleKey): number => {
    const spec = look[key] ?? body
    let lead = spec.size * 1.2
    if (key === 'abstract' || key === 'keywords') {
      const measured = (spec as StyleSpec).leading || 0
      if (spec.size < measured && measured < spec.size * 2) lead = measured
    }
    return lead
  }

  const runInPull = (headingLead: number) => -((1 - BASELINE_AT) * headingLead + BASELINE_AT * body.leading)

  // Something printed on the current sheet since it began: a page break
  // on a sheet still empty (at the start, straight after another break)
  // does nothing in LaTeX, so it starts no sheet here either.
  let onSheet = false
  const isBreakAt = (k: number) => k >= 0 && blocks[k].state === S.RAW && PAGE_BREAK_RE.test(blocks[k].text)
  const openRight = opensRight(meta.documentclass, meta.class_options)
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i]
    const L: BlockLayout = {
      pos: b.pos, state: b.state, char: charFor(b.state), align: 'left', top: 0, bottom: 0, left: 0, right: 0,
      indent: 0, lineHeight: 'normal', number: '', numberGap: 0, numberStyle: null, equationNumber: '',
      above: [], runIn: null, breakBefore: false, gap: 0,
    }
    // What the sheet holds before this block: the block before it, unless
    // it was a page break; a sheet it began starts empty.
    if (i > 0) onSheet = (out[i - 1].breakBefore ? false : onSheet) || !isBreakAt(i - 1)
    out.push(L)
    if (b.isTable) {
      if (b.node.attrs.caption && b.node.type.name === 'figure') L.floatNumber = floatPrefix() + (++figs)
      else if (b.node.attrs.caption && b.node.type.name === 'table') L.floatNumber = floatPrefix() + (++tabs)
      // A figure or table float set in the text: \\intextsep above and below.
      L.top = intextPx
      // The text after it is a new paragraph: its \parskip too.
      L.bottom = intextPx + parExtra * pt
      // After a page break, on a new sheet, as a paragraph would be.
      if (!noPages && geometry.cols <= 1 && isBreakAt(i - 1) && onSheet) L.breakBefore = true
      continue
    }
    const state = b.state
    const node = b.node
    const text = b.text
    // Base block formats, as _render_block / _make_theorem_block set them.
    if (node.type.name === 'paragraph') L.align = node.attrs.alignment
    else if (state === S.THEOREM) {
      L.align = 'justify'
      // A theorem is a trivlist: \topsep + \partopsep (and the \parskip)
      // above and below; amsthm's proof leaves only a few points; a
      // callout box (tcolorbox) its own small margins.
      const next = blocks[i + 1]
      const goesOn = !!next && !next.isTable && next.state === S.THEOREM && !next.node.attrs.start
      const kind: string = node.attrs.kind || 'theorem'
      // A callout's title bar is one single-spaced line, and its text
      // starts and ends on a line's own height: with a line spacing the
      // box is two stretches shorter than its lines drawn stretched.
      const sep = isCallout(kind) ? Math.max(0, 9 - lineExtra * body.leading * pt) : kind === 'proof' ? 4 + parExtra * pt : (listSep(0)[0] + partopsep) * pt + parskipPx
      L.top = node.attrs.start ? sep : 0
      L.bottom = goesOn ? 0 : sep
    } else if (state === S.BOX) {
      // \fbox{\parbox{..}}: flush left, a \medskip above, the frame drawn
      // by CSS. The box stands on the line's axis, so with its frame it
      // takes hardly more than its lines.
      L.align = 'left'
      L.top = 2
      L.bottom = parExtra * pt
    } else if (state === S.MATH_BLOCK) L.align = 'center'
    else if (state === S.TITLE || state === S.AUTHOR || state === S.AFFILIATION || state === S.CORRESPONDENCE) L.align = 'center'
    else if (state === S.RAW) {
      L.top = 6; L.bottom = 6
      // A sidebar beside the next paragraph takes no room of its own.
      if (/^% kTeX sidebar \{.*"position":"(?:left|right)"/.test(text)) { L.top = 0; L.bottom = 0 }
    }

    // Start a new sheet exactly where the compiled PDF does; with columns
    // a forced break would only start a new column, so paging is left to
    // the layout there.
    let startsSheet = titleBreaks.has(i) || (geometry.cols <= 1 && pdfBreaks.has(b.pos))
    // Only because the PDF starts a page here (not a break in the text).
    const pdfOnly = startsSheet && !titleBreaks.has(i)
    if (state === S.RAW && BIB_ENV_RE.test(text)) {
      L.bib = { title: classChapters ? names.bibliography : names.references, titleChar: styleChar('h1'), bodyChar }
      // \bibname is a \chapter*: a new page, unless the PDF says otherwise.
      if (classChapters && i !== 0 && !pdfPaged) { startsSheet = true; L.oddPage = openRight }
    }
    // \\tableofcontents and the lists are \\chapter* too.
    // (Not in memoir, whose title and contents share the first page.)
    if (state === S.RAW && tocBlock(text) && classChapters && i !== 0 && !pdfPaged && (meta.documentclass || '').toLowerCase() !== 'memoir') {
      startsSheet = true
      L.oddPage = openRight
    }
    if (isBreakAt(i - 1) && /cleardoublepage/.test(blocks[i - 1].text)) L.oddPage = openRight
    // After a page break (\newpage, \clearpage), the next block starts a
    // new sheet, as Word's page break does.
    // After a page break, unless nothing was printed on the sheet before it.
    if (geometry.cols <= 1 && isBreakAt(i - 1) && onSheet) startsSheet = true
    if (noPages) startsSheet = false
    const textBreak = !noPages && geometry.cols <= 1 && isBreakAt(i - 1) && onSheet
    if (state === S.RAW && PAGE_BREAK_RE.test(text)) { L.top = 0; L.bottom = 0 }
    // Figures and tables written by hand count in the numbers of the others.
    if (state === S.RAW && /\\begin\{(?:figure|table)/.test(text)) {
      for (const f of rawFloats(text)) { if (f.kind === 'figure') figs++; else if (f.kind === 'table') tabs++ }
    }
    if (state === S.RAW && APPENDIX_RE.test(text)) {
      appendix = true
      const top = hasChapters ? 0 : 1
      for (let k = top; k < counters.length; k++) counters[k] = 0
    }
    // \setcounter / \addtocounter on a heading counter (a project's
    // document left out of the PDF: the next keeps its number).
    if (state === S.RAW && /\\(?:set|addto)counter/.test(text)) {
      for (const m of text.matchAll(/^\s*\\(set|addto)counter\s*\{(chapter|section|subsection|subsubsection|paragraph|subparagraph)\}\s*\{\s*(-?\d+)\s*\}/gm)) {
        const k = COUNTER_NAMES.indexOf(m[2])
        counters[k] = m[1] === 'set' ? Number(m[3]) : counters[k] + Number(m[3])
      }
    }
    // A LaTeX block right under the title (a table of contents, an exam's
    // cover) keeps the room for the date the title prints over it.
    if (state === S.RAW && i === afterDate && dateGap !== null && !out[dateLine]?.spans) L.top = Math.max(L.top, dateGap * pt)
    L.breakBefore = startsSheet
    // Later rules (a break before it, a chapter) make it a break of the text.
    L.pdfBreak = pdfOnly && !textBreak
    let number = ''
    let level: number | null = state === S.CHAPTER ? 0 : (state >= 1 && state <= 5 ? state : null)
    // report / book serialise Heading 1 as \chapter.
    if (classChapters && level) level -= 1
    if (level === 0 && text.trim() && i !== 0 && !noPages) {
      L.breakBefore = true
      L.pdfBreak = false
      L.oddPage = openRight
      startsSheet = true
    }
    if (level !== null) {
      if (level === 0) { eq = 0; figs = 0; tabs = 0 }
      counters[level] += 1
      for (let k = level + 1; k < counters.length; k++) counters[k] = 0
      const start = hasChapters ? 0 : 1
      const parts = counters.slice(start, level + 1).map(String)
      if (appendix && parts.length) parts[0] = letterOf(counters[start])
      number = parts.join('.')
      const chapterNumber = number
      const chapterWord = appendix ? 'Appendix' : 'Chapter'
      const key = styleKey(state)!
      const spec = look[key] ?? ({} as StyleSpec)
      const aboveChapter = level === 0 && !!look.chapter_label
      if (!aboveChapter) number = numberLabel(spec.prefix ?? '', number)
      if ((level <= 1 || state <= 2) && text.trim()) {
        heads.push({
          pos: b.pos, isChapter: level === 0,
          text: (level === 0 ? `${appendix ? names.appendix : names.chapter} ${chapterNumber}. ` : number ? `${translatedLabel(number, names)} ` : '') + text.trim(),
          level: Math.max(1, state >= 1 && state <= 5 ? state : 1),
          title: text.trim(), number: level !== 0 ? number.replace(/\.+$/, '') : chapterNumber,
        })
      }
      if (aboveChapter) number = `${chapterWord} ${chapterNumber}`
    }
    if (state === S.MATH_BLOCK && mathBlockIsNumbered(node.attrs.latex, node.attrs.numbered)) {
      eq += 1
      L.equationNumber = hasChapters ? `(${appendix ? letterOf(counters[0]) : counters[0]}.${eq})` : `(${eq})`
    }
    if (state === S.MATH_BLOCK) {
      // \abovedisplayskip / \belowdisplayskip: 12pt at 12pt.
      // A display is a paragraph of its own: the \parskip before it and
      // before the text after it, and the line it hangs from and the line
      // after it are a stretched line apart.
      // With a line spacing, setspace stretches the display skips by it
      // too (about the type size each), a short equation hangs a
      // stretched line under the text and the text after it a stretched
      // line lower, and the rows of a matrix, an aligned or a cases stand
      // a stretched line apart. A tall one-line equation (a fraction, a
      // sum with limits) already fills its line: only part of that.
      const latex: string = node.attrs.latex || ''
      const gaps = displayRowGaps(latex)
      const tall = gaps === 0 && /\\(?:[dt]?frac|i*int|oint|sum|prod|binom|big[a-z]+|left)(?![A-Za-z])/.test(latex)
      const grow = lineExtra * (tall ? body.size : body.leading * (1 + gaps) + 2 * body.size) / 2
      L.top = 0.8 * emPx + (parExtra + grow) * pt
      L.bottom = 0.8 * emPx + (parExtra + grow) * pt
    }
    const key = styleKey(state)
    const nextIsBody = (() => {
      const n = blocks[i + 1]
      return !!n && !n.isTable && n.state === S.PARAGRAPH && !n.item
    })()
    const runInNext = !!(key && key.startsWith('h') && look[key]?.run_in && nextIsBody)
    let labels: PaintedLabel[] = []
    if (key) {
      labels = layOutStyled(L, key, startsSheet, prevState, state, i === afterDate, number, prevLead, i === 0,
        runInNext)
      if (inlineTitle && (key === 'title' || key === 'author')) {
        labels = []
        inlineHeader(L, key, blocks[i + 1]?.state === S.AUTHOR)
      }
      const spans: boolean = spanning && geometry.cols > 1 && spansColumns(key)
      spanning = spans
      // \maketitle runs across the columns of the first sheet.
      L.spans = spans
    } else {
      spanning = false
    }
    if (i === dateLine && look.date) {
      const d = look.date
      const now = TODAY()
      const t = formatDate(meta.date_format ?? '', now, !!d.day_first, documentLanguage(meta))
      labels.push({ ...labelEntry(d as unknown as LabelSpec, t, -d.gap * pt, d.centred ?? true), date: true })
      // Across the columns the date must sit inside the title block: the
      // gap before the first body block would push down only its column.
      if (L.spans) L.padBottom = d.gap * pt
    } else if (i === dateLine && headLabels.length) {
      labels.push(...headLabels)
    }
    L.above = labels
    const onOwnLine = key === 'h1' && !!look.chapter_label && /^(?:Chapter|Appendix) /.test(number)
    if (!onOwnLine && number) {
      L.number = translatedLabel(number, names)
      L.numberStyle = 'heading'
      const gap = look[key ?? 'h1']?.num_gap
      const c = L.char ?? bodyChar
      // What the class leaves between number and title.
      L.numberGap = gap !== null && gap !== undefined ? gap * pt : c.sizePx * FONT_HEIGHT_EM * 0.8
    }
    applyRunInLabel(L, key, prevState, state)
    if (level !== null && level <= (hasChapters ? 0 : 1)) thm = 0  // \newtheorem{theorem}{...}[section]
    if (level === 0) ebCount.clear()
    const ek = elegant && state === S.THEOREM && !isCallout(node.attrs.kind) ? elegantKind(elegant, node.attrs.kind || 'theorem') : null
    if (ek) L.elegant = { boxed: ek.boxed, color: ek.color, suit: ek.suit, italic: ek.italic }
    if (ek?.boxed) {
      // tcolorbox: elegantbook's before skip (8pt), and as much after.
      const nx = blocks[i + 1]
      const more = !!nx && !nx.isTable && nx.state === S.THEOREM && !nx.node.attrs.start && nx.node.attrs.kind === node.attrs.kind
      L.top = node.attrs.start ? 8 * pt : 0
      L.bottom = more ? 0 : 8 * pt
    }
    if (ek && node.attrs.start) {
      const kind: string = node.attrs.kind || 'theorem'
      const n = (ebCount.get(kind) ?? 0) + 1
      ebCount.set(kind, n)
      const name = THEOREM_KINDS[kind] ?? (kind.charAt(0).toUpperCase() + kind.slice(1).toLowerCase())
      L.number = elegantLabel(ek, translatedLabel(name, names), `${hasChapters ? counters[0] : counters[1]}.${n}`, node.attrs.title || '')
      L.numberStyle = ek.boxed ? 'ebox' : 'ebrun'
      L.numberGap = bodyChar.sizePx * FONT_HEIGHT_EM * 0.4
    } else if (ek) {
      // A box's next paragraph: no label of its own.
    } else if (state === S.THEOREM && node.attrs.start && isCallout(node.attrs.kind)) {
      // A callout box: its title bar, not a theorem number.
      L.number = node.attrs.title || CALLOUT_KINDS[node.attrs.kind].name
      L.numberStyle = 'callout'
      L.numberGap = 0
    } else if (state === S.THEOREM && node.attrs.start) {
      const kind: string = node.attrs.kind || 'theorem'
      let name = THEOREM_KINDS[kind] ?? (kind.charAt(0).toUpperCase() + kind.slice(1).toLowerCase())
      if (kind !== 'proof') {
        thm += 1
        const start = hasChapters ? 0 : 1
        const sec = counters.slice(start, 2).join('.')
        name += sec.replace(/^[0.]+|[0.]+$/g, '') ? ` ${sec}.${thm}` : ` ${thm}`
      }
      const title: string = node.attrs.title || ''
      const label = title ? `${name} (${title}).` : `${name}.`
      L.number = label
      L.numberStyle = label.startsWith('Proof') ? 'proof' : 'theorem'
      L.numberGap = bodyChar.sizePx * FONT_HEIGHT_EM * 0.4
    }
    if (state === S.PARAGRAPH || state === S.BOX || state === S.THEOREM) L.lineHeight = bodyLinePx * (node.type.name === 'paragraph' && node.attrs.spacing ? node.attrs.spacing : 1)
    else if (key) { /* set with the style's own leading */ }
    else if (Math.abs(spacing - 1.0) > 0.01) L.lineHeight = { proportional: spacing }
    else L.lineHeight = 'normal'
    // Word's indents (cm) and space before / after (pt).
    if (node.type.name === 'paragraph') {
      const a = node.attrs
      if (a.left_cm) L.left += a.left_cm / 2.54 * 72 * pt
      if (a.right_cm) L.right += a.right_cm / 2.54 * 72 * pt
      if (a.before_pt) L.top += a.before_pt * pt
      if (a.after_pt) L.bottom += a.after_pt * pt
    }
    if (b.item) {
      // LaTeX's list spacing: \topsep + \partopsep (and the \parskip)
      // around the list, \itemsep + \parsep between items (13pt and
      // 10pt at 12pt); a nested list opens after its own \topsep and the
      // \parsep of the item it is in.
      const lv: number = node.attrs.level || 0
      const prevItem = b.item.index > 0 ? blocks[i - 1] : null
      const pl: number = prevItem ? prevItem.node.attrs.level || 0 : 0
      const around = (listSep(0)[0] + partopsep) * pt + parskipPx
      if (!prevItem) L.top = around
      else if (lv > pl) L.top = (listSep(lv)[0] + listSep(pl)[1]) * pt
      else L.top = (listSep(lv)[2] + listSep(lv)[1]) * pt
      L.bottom = b.item.index === b.item.count - 1 ? around : 0
      // A list item's block format is Qt's default: flush left.
      L.align = 'left'
      // Nested: 40 px a level, as the list's own indent.
      L.left = (node.attrs.level || 0) * 40
      if (b.item.label !== undefined) L.marker = b.item.label
    }
    if (state === S.PARAGRAPH && !b.item) {
      // LaTeX never indents the first paragraph after a heading, title
      // or display block.
      const followsPara = prevState === S.PARAGRAPH
      if (indentMode) {
        const indents = followsPara || body.indent_first
        L.indent = indents ? (body.parindent || 0) * pt : 0
        L.bottom = 0
        L.top = i === afterDate && dateGap !== null ? (out[dateLine]?.spans ? 0 : dateGap * pt) : followsPara ? (body.parskip || 0) * pt : 0
      } else {
        L.indent = 0
        L.bottom = extrasParskip ?? 0.8 * emPx
      }
      const prevB = blocks[i - 1]
      const prevL = out[i - 1]
      if (prevB && !prevB.isTable && prevL && prevL.runInHeading) {
        layOutRunInParagraph(L, prevB, prevL)
      }
    }
    if (key && runInNext) L.runInHeading = true
    // A heading straight after a heading: LaTeX leaves only the first
    // one's space below it (\@startsection adds no space above while
    // \if@nobreak is set), not the larger of the two. That space is what
    // the first leaves over a line of text (`below`, baseline to
    // baseline), less that line, plus this heading's own line. The first
    // heading's line may be a tall one (a chapter opening its document
    // takes its drop as line height): what hangs under its baseline is
    // taken off, so a section under such a chapter is not set lower.
    if (key && key.startsWith('h') && i > 0 && !L.breakBefore) {
      const pk = blocks[i - 1].isTable ? null : styleKey(blocks[i - 1].state)
      const ps = pk && pk.startsWith('h') ? look[pk] : null
      if (ps && !ps.run_in && ps.below !== null && ps.below !== undefined && !out[i - 1].runInHeading) {
        const lead = styleLead(key)
        const prevLine = out[i - 1].lineHeight
        const under = (1 - BASELINE_AT) * (typeof prevLine === 'number' ? prevLine / pt : styleLead(pk!))
        after.set(i, (ps.below - body.leading + lead - under - BASELINE_AT * lead + parExtra + lineExtra * lead) * pt)
      }
    }
    if (text.trim() || state !== S.PARAGRAPH) {
      prevState = state
      prevLead = key && typeof L.lineHeight === 'number' ? L.lineHeight / pt : body.leading * stretch
    }
  }

  // ---- Qt's flow: a block's top margin and the previous block's bottom
  // margin collapse to the larger; the first block's top margin is
  // ignored.
  for (let i = 0; i < out.length; i++) {
    out[i].gap = i === 0 ? 0 : after.get(i) ?? Math.max(out[i].top, out[i - 1].bottom)
    // An empty line between spaced paragraphs is a bare line (\null), not
    // a paragraph: no \parskip before it, only before the text after it.
    const b = blocks[i], p = blocks[i - 1]
    if (i > 0 && !indentMode && !b.isTable && b.state === S.PARAGRAPH && !b.item && !b.text.trim()
      && !p.isTable && p.state === S.PARAGRAPH && !p.item && !after.has(i)) out[i].gap = 0
  }

  const fields: Record<string, string> = {}
  for (const b of blocks) {
    const f = b.state === S.TITLE ? 'title' : b.state === S.AUTHOR ? 'author' : b.state === S.AFFILIATION ? 'affil' : ''
    if (f && !(f in fields) && b.text.trim()) fields[f] = b.text.trim()
  }
  // \\chapter*{Contents}: its title where a numbered chapter's "Chapter N"
  // line is; \\section*{Contents} in a class without chapters.
  const h1 = look.h1
  const tocTitleChar = styleChar('h1', classChapters ? 1.0 : 1.44)
  const h1Lead = styleLead('h1')
  const tocTop = classChapters && h1?.top
    ? Math.max(0, h1.top - topPx / pt - (look.chapter_label?.gap ?? 0) - BASELINE_AT * h1Lead) * pt
    : (h1?.above ?? 0) * pt
  const toc: TocLook = {
    titleChar: tocTitleChar, titleTop: tocTop, titleBelow: (h1?.below ?? 12) * pt,
    // Each entry is a paragraph: the line, and the \\parskip between paragraphs.
    rowPx: bodyLinePx, rowGap: indentMode ? (body.parskip || 0) * pt : extrasParskip ?? 0.8 * emPx,
    chapterGap: classChapters ? body.size * pt : 0,
    titles: { tableofcontents: names.contents, listoffigures: names.listfigure, listoftables: names.listtable },
  }
  return {
    look, geometry, blocks: out, heads, bodyChar, fields, toc,
    spacing: { linePx: bodyLinePx, floatLinePx: body.leading * pt, intextPx, capSkipPx: 10 * pt },
    bibTitle: { title: classChapters ? names.bibliography : names.references, titleChar: styleChar('h1') },
    names,
  }

  // ---------- helpers that close over the layout state ----------

  // The one-line \\maketitle: {\\LARGE\\bfseries title}\\hfill{\\large author},
  // then \\vspace{3pt}\\hrule\\vspace{4pt}. The author line is drawn over
  // the title's, on the right, its baseline on the title's.
  function inlineHeader(L: BlockLayout, key: 'title' | 'author', authorNext: boolean): void {
    const big = body.size * 1.728, bigLead = big * 1.25
    const large = body.size * 1.2, largeLead = large * 1.2
    L.left = L.right = 0
    L.tall = undefined
    if (key === 'title') {
      L.char = { ...bodyChar, sizePx: big * pt, bold: true, italic: false, upper: false }
      L.align = 'left'
      L.lineHeight = bigLead * pt
      L.top = 0
      L.bottom = authorNext ? -bigLead * pt : 4 * pt
      if (!authorNext) L.ruleBelow = 3 * pt
    } else {
      L.char = { ...bodyChar, sizePx: large * pt, bold: false, italic: false, upper: false }
      L.align = 'right'
      L.lineHeight = largeLead * pt
      // Baselines level (each about 0.78 down its line).
      const drop = BASELINE_AT * (bigLead - largeLead)
      L.top = (drop - bigLead) * pt
      L.bottom = 4 * pt
      L.ruleBelow = (bigLead - largeLead - drop + 3) * pt
    }
  }

  function spansColumns(key: StyleKey): boolean {
    if (g.follows_margins !== false) return ['title', 'author', 'affiliation', 'correspondence'].includes(key)
    return !!look[key]?.wide
  }

  // _lay_out_styled_block: a title-block or heading line exactly where the
  // class sets it: alignment, insets and baseline distances, all measured.
  function layOutStyled(L: BlockLayout, key: StyleKey, startsSheet: boolean, prev: number | null, state: number,
    underTitle: boolean, number: string, prevLeadPt: number, firstBlock: boolean,
    runInNext: boolean): PaintedLabel[] {
    const spec = look[key]
    if (!spec) return []
    L.align = spec.align === 'center' ? 'center' : 'left'
    if (key === 'abstract' || key === 'keywords') L.align = 'justify'
    const lead = styleLead(key)
    L.lineHeight = lead * pt
    const bodyLead = body.leading
    const labels: PaintedLabel[] = []
    const sameAsPrevious = state === prev && key === 'abstract'
    // The abstract alone on a page between the title page and the first
    // chapter: report's (and extreport's) titlepage centres it down the
    // page (KOMA's scrreprt does not).
    if (key === 'abstract' && !sameAsPrevious && /^(?:ext)?report$/i.test(meta.documentclass || '') && look.title && look.h1 && (spec.page ?? 0) > (look.title.page ?? 0)
      && (look.h1.page ?? 0) > (spec.page ?? 0)) L.centreSheet = true
    L.bottom = 0
    let above = spec.above ?? null
    if (key === 'correspondence') above = lead  // printed as a footnote; keep the lines together
    if (key === 'abstract' || key === 'keywords') {
      L.left = (spec.inset_left ?? 0) * pt
      L.right = (spec.inset_right ?? 0) * pt
    } else if (spec.align !== 'center') {
      L.left = (spec.indent ?? 0) * pt
      L.right = 0
    } else {
      L.left = 0
      L.right = 0
    }
    if (sameAsPrevious) {
      L.top = 0
      L.bottom = 0
      return []
    }
    let up = 0
    if (key === 'abstract' && spec.label_above) {
      const lab = spec.label_above
      up = lab.gap ?? 0
      labels.push(labelEntry(lab, lab.text, up * pt, !!lab.centred))
      above = up + (lab.gap_prev ?? 0)
    }
    if (key === 'h1' && look.chapter_label) {
      const lab = look.chapter_label
      // The title is a paragraph under the "Chapter N" line.
      up = (lab.gap ?? 0) + parExtra + lineExtra * lead
      const parts = number.split(/\s+/)
      // After \appendix, "Appendix A" (\appendixname) in place of "Chapter".
      const word = number.startsWith('Appendix ') && /^Chapter$/i.test(lab.text.trim()) ? 'Appendix' : lab.text
      const t = number ? `${word} ${parts[parts.length - 1]}`.trim() : ''
      if (t) labels.push(labelEntry(lab, t, up * pt, !!lab.centred))
    }
    if (underTitle && above !== null && dateGap !== null) above += dateGap
    if (startsSheet || firstBlock || above === null) {
      // Top of a sheet: measured down from the top of the text block.
      // Only the title page and a chapter's opening page set their first
      // line low; any other heading starting a page sits at the top.
      const opensLow = key === 'title' || key === 'author' || (key === 'h1' && classChapters)
      // A chapter's opening: its "Chapter N" line and its title are each
      // a paragraph on a stretched line.
      const chapterLabel = key === 'h1' && classChapters && look.chapter_label
      const opening = key === 'h1' && classChapters
        ? parExtra + lineExtra * lead + (chapterLabel ? parExtra + lineExtra * (look.chapter_label!.size ?? spec.size) * 1.2 : 0) : 0
      const drop = opensLow && spec.top ? spec.top - topPx / pt + opening : BASELINE_AT * lead
      if (firstBlock) {
        // Qt ignores the first block's top margin. One line can take the
        // drop as line height, which sets its baseline just as low.
        L.top = 0
        if (drop > BASELINE_AT * lead && blockLines(L) === 1) {
          const tall = drop / BASELINE_AT
          L.lineHeight = tall * pt
          L.tall = {
            lead: lead * pt, padTop: BASELINE_AT * (tall - lead) * pt, padBottom: (1 - BASELINE_AT) * (tall - lead) * pt,
          }
          // Pull back what that leaves under the baseline.
          L.bottom = -(1 - BASELINE_AT) * tall * pt
        } else if (drop > BASELINE_AT * lead) {
          // Several lines (a long chapter title): the drop as space above
          // the first line, so a "Chapter 1" label above it stays below
          // the header as in the PDF.
          L.tall = { lead: lead * pt, padTop: (drop - BASELINE_AT * lead) * pt, padBottom: 0 }
        }
        return labels
      }
      L.top = Math.max(0, drop - BASELINE_AT * lead) * pt
    } else {
      // May be negative under a first line grown tall (see above).
      const own = key.startsWith('h') ? parExtra + lineExtra * lead : 0
      L.top = (above + own - (1 - BASELINE_AT) * prevLeadPt - BASELINE_AT * lead) * pt
    }
    const below = spec.below
    if (key.startsWith('h') && below !== null && below !== undefined && !spec.run_in) {
      // The text under it: a paragraph, on a stretched line (the page
      // view's taller line already sets its letters part of the way down).
      L.bottom = Math.max(0, below + parExtra + (1 - BASELINE_AT) * lineExtra * bodyLead - (1 - BASELINE_AT) * lead - BASELINE_AT * bodyLead) * pt
    } else if (key.startsWith('h') && runInNext) {
      // Up by just enough that the next line shares this baseline.
      L.bottom = runInPull(lead) * pt
    } else {
      L.bottom = 0
    }
    return labels
  }

  // A one-line title takes its drop as line height. Lines are counted
  // from the text at the style's size against the text width.
  function blockLines(L: BlockLayout): number {
    const b = blocks[out.indexOf(L)]
    const c = L.char ?? bodyChar
    const width = geometry.widthPx - geometry.leftPx - geometry.rightPx - L.left - L.right
    const text = c.upper ? b.text.toUpperCase() : b.text
    return Math.max(1, Math.ceil(textWidth(text, c) / Math.max(1, width)))
  }

  // "Abstract." or "Keywords:" set in front of the block's first line.
  function applyRunInLabel(L: BlockLayout, key: StyleKey | null, prev: number | null, state: number) {
    const spec = key === 'abstract' || key === 'keywords' ? (look[key] ?? null) : null
    let label: LabelSpec | null | undefined = spec?.label
    if (key === 'keywords' && !label) {
      label = { text: 'Keywords:', font: body.font.replace('Regular', 'Bold'), size: body.size, color: '#000000' }
    }
    const firstOf = state !== prev
    if (label && firstOf) {
      const entry = labelEntry(label, label.text, 0, false)
      const indent = (spec?.first_indent ?? 0) * pt
      entry.left = indent
      L.runIn = entry
      L.indent = indent + textWidth(entry.text + ' ', {
        family: entry.family, sizePx: entry.sizePx, bold: entry.bold, italic: entry.italic,
      })
      return
    }
    L.runIn = null
    if (key === 'abstract') L.indent = (firstOf ? spec?.first_indent ?? 0 : 0) * pt
    else if (key === 'keywords') L.indent = 0
  }

  // This paragraph's first line continues on the heading's line, after
  // its text, punctuation and the gap the class leaves.
  function layOutRunInParagraph(L: BlockLayout, heading: LBlock, HL: BlockLayout) {
    const key = styleKey(heading.state)!
    const spec = look[key]!
    const c = HL.char ?? bodyChar
    let width = HL.left + HL.indent + textWidth(heading.text, c)
    if (HL.number) width += textWidth(HL.number, c) + HL.numberGap
    const column = geometry.widthPx - geometry.leftPx - geometry.rightPx
    if (column > 0 && width > column) width %= column  // the heading wrapped: its last line counts
    const suffix = spec.suffix ?? ''
    const gap = spec.run_gap
    const gapPx = gap !== null && gap !== undefined ? gap * pt : body.size * pt * 0.5
    if (suffix) {
      const entry = labelEntry(spec, suffix, 0, false)
      entry.left = width
      L.runIn = entry
      width += textWidth(suffix, c)
    }
    L.indent = width + gapPx
    L.top = runInPull(spec.size * 1.2) * pt
    L.bottom = 0
  }
}


// The sheet size the visual tab draws for `meta`: the document's paper,
// or the class's own when it fixes one (a poster, a slide).
export function pagePx(meta: DocMeta): { width: number; height: number } {
  const g = lookFor(meta.documentclass, meta.body_font_pt).geometry
  if (g.follows_page !== false) {
    const p = byCode(meta.page_size)
    const [w, h] = meta.landscape ? [p.height_in, p.width_in] : [p.width_in, p.height_in]
    return { width: Math.round(w * DPI), height: Math.round(h * DPI) }
  }
  return { width: Math.round(g.page_w * PT_PX), height: Math.round(g.page_h * PT_PX) }
}

// A class look with every type size and vertical or indent space scaled by
// k (positions on the page and the paper stay).
const SCALED_KEYS = new Set(['size', 'leading', 'above', 'below', 'parindent', 'first_indent', 'indent',
  'num_gap', 'gap', 'gap_prev'])
function scaleLook(look: Look, k: number): Look {
  const scale = (v: unknown, key: string): unknown => {
    if (typeof v === 'number') return SCALED_KEYS.has(key) ? v * k : v
    if (Array.isArray(v)) return v.map(x => scale(x, key))
    if (v && typeof v === 'object') {
      return Object.fromEntries(Object.entries(v).map(([kk, x]) => [kk, kk === 'geometry' || kk === 'furniture' ? x : scale(x, kk)]))
    }
    return v
  }
  return scale(look, '') as Look
}

// ---------- the compiled PDF's page starts (paged_edit.py) ----------

// Collapse whitespace, strip accents and lowercase, so PDF-extracted text
// can match the editor's (_normalize_for_match).
export function normalizeForMatch(s: string): string {
  return s.normalize('NFKD').replace(/\p{Mn}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase()
}

// Where a PDF page's first line (normalised) starts in a block's text, or
// -1. A match at the block's start always counts; one inside the block
// (a page starting mid-paragraph) only when the key is long enough to be
// unambiguous (anchor_offset).
//
// An inline object (equation, citation, cross-reference, footnote mark) is
// U+FFFC in the editor's text but printed text in the PDF ("With $k_m$
// fixed" reads "With km fixed"): each one matches any short run of the
// PDF's characters, so a page starting on such a line is still found.
export function anchorOffset(blockText: string, keyNorm: string): number {
  const list = tocBlock(blockText)
  if (list) return LIST_TITLES[list.kind].includes(keyNorm) ? 0 : -1
  if (BIB_BLOCK_RE.test(blockText) && LIST_TITLES.bibliography.includes(keyNorm)) return 0
  if (blockText.includes(OBJ)) return wildAnchorOffset(blockText, keyNorm)
  const norm = normalizeForMatch(blockText)
  if (!norm) return -1
  if (keyNorm.length < 16) {
    if (norm === keyNorm) return 0
  } else if (norm.startsWith(keyNorm) || (norm.length >= 3 && keyNorm.startsWith(norm))) {
    return 0
  }
  if (keyNorm.length >= 12) {
    const idx = norm.indexOf(keyNorm)
    if (idx > 0) return Math.min(blockText.length, idx)
  }
  return -1
}

// A raw \tableofcontents (\listoffigures, \listoftables) is one line in
// the editor and a page or more in the PDF, which starts with its title in
// the document's language.
const LIST_TITLES: Record<string, string[]> = {
  tableofcontents: ['contents', 'table of contents', 'inhaltsverzeichnis', 'indice', 'sommario',
    'table des matieres', 'sommaire', 'содержание', 'оглавление', 'indice general', 'inhoudsopgave',
    'spis tresci', 'innehall', 'indholdsfortegnelse', 'sisallys', 'obsah'],
  listoffigures: ['list of figures', 'elenco delle figure', 'abbildungsverzeichnis', 'table des figures',
    'liste des figures', 'список иллюстрации', 'список рисунков', 'indice de figuras', 'lijst van figuren',
    'spis rysunkow', 'figurer'],
  // The reference list of a raw thebibliography / \bibliography /
  // \printbibliography block, whose title the PDF prints above it.
  bibliography: ['bibliography', 'references', 'bibliografia', 'literaturverzeichnis', 'literatur',
    'bibliographie', 'references bibliographiques', 'список литературы', 'литература',
    'riferimenti bibliografici', 'referencias', 'bibliografie', 'referenties', 'litteratur', 'kirjallisuus'],
  listoftables: ['list of tables', 'elenco delle tabelle', 'tabellenverzeichnis', 'liste des tableaux',
    'список таблиц', 'indice de tablas', 'indice de cuadros', 'lijst van tabellen', 'spis tabel', 'tabeller'],
}

const BIB_ENV_RE = /\\begin\{thebibliography\}/

// Two-sided with chapters on right-hand pages (\\cleardoublepage leaves a
// blank left-hand page): the book classes by default, others when asked.
const TWO_SIDED = new Set(['book', 'memoir', 'scrbook', 'amsbook', 'tufte-book', 'mimosis'])
export function opensRight(documentclass: string, classOptions = ''): boolean {
  const cls = (documentclass || '').toLowerCase()
  const opts = (classOptions || '').toLowerCase().split(/[\s,]+/)
  if (opts.includes('oneside') || opts.includes('openany')) return false
  if (TWO_SIDED.has(cls)) return true
  return opts.includes('twoside') && opts.includes('openright')
}
const INLINE_TITLE_RE = /\\renewcommand\{?\\maketitle\}?\{[^\n]*\\@title[^\n]*\\hfill[^\n]*\\@author/
const BIB_BLOCK_RE = /^\s*\\(?:begin\{thebibliography\}|bibliography\{|printbibliography\b)/

const OBJ = '\ufffc'
// How many printed characters one inline object may stand for.
const OBJ_SPAN = 40

// Where `key` matches `norm` from i, an object matching 0..OBJ_SPAN of the
// key's characters: the index in `norm` after the match, or -1. The key
// may end inside an object's text. At least half the key (and 6
// characters) must match literally, so an object cannot stand for it all.
function wildMatch(norm: string, i: number, key: string): number {
  const need = Math.min(key.length, Math.max(6, Math.ceil(key.length / 2)))
  const go = (i: number, j: number, lit: number): number => {
    for (;;) {
      if (j >= key.length) return lit >= need ? i : -1
      if (i >= norm.length) return -1
      if (norm[i] === OBJ) {
        for (let n = Math.min(OBJ_SPAN, key.length - j); n >= 0; n--) {
          const end = go(i + 1, j + n, lit)
          if (end >= 0) return end
        }
        return -1
      }
      if (norm[i] !== key[j]) return -1
      i++
      j++
      lit++
    }
  }
  return go(i, 0, 0)
}

function wildAnchorOffset(blockText: string, keyNorm: string): number {
  const norm = normalizeForMatch(blockText)
  if (!norm.replace(new RegExp(OBJ, 'g'), '').trim()) return -1
  const end = wildMatch(norm, 0, keyNorm)
  // A short key must be the whole line; a long one may be the line's start.
  if (end >= 0 && (keyNorm.length >= 16 || end === norm.length)) return 0
  if (keyNorm.length >= 12) {
    for (let i = 1; i < norm.length; i++) {
      if (norm[i - 1] !== ' ' && norm[i - 1] !== OBJ) continue
      if (wildMatch(norm, i, keyNorm) >= 0) return Math.min(blockText.length, i)
    }
  }
  return -1
}

// [page, its first printed lines, and - from SyncTeX, after a desktop
// compile - the top-level block it starts in and how far into it].
export type PageAnchor = [number, string] | [number, string, { block: number; frac: number }]

// The text blocks (by position) the last compiled PDF starts a page with
// (_pdf_page_start_blocks). Only pages that begin at a block's start are
// forced; anchors match in order, each search after the previous hit.
export function pdfPageStartBlocks(doc: PMNode, anchors: readonly PageAnchor[]): Set<number> {
  // The blocks anchorTargets starts a page with (a page starting inside a
  // paragraph breaks there, not before the block). One matcher for both:
  // this one skipped figures, so a page the PDF starts with a figure broke
  // at the paragraph after it, the figure left alone on a sheet.
  return new Set(anchorTargets(doc, anchors).filter(t => t.offset === 0).map(t => t.pos))
}

// Each anchor's block and the offset of its text in it, for finding the
// line a PDF page starts on (page_anchor_positions).
// A caption's LaTeX as the words it prints.
// The most text one PDF page holds (a small-type A4 page runs to about
// 6000 characters): the reach of a page-start search past the last start.
const MAX_PAGE_CHARS = 9000

function captionText(latex: string): string {
  return latex.replace(/\\[A-Za-z]+\*?/g, ' ').replace(/\\(.)/g, '$1').replace(/[{}$]/g, '').replace(/\s+/g, ' ').trim()
}

const TITLE_AREA: ReadonlySet<number> = new Set([S.TITLE, S.AUTHOR, S.AFFILIATION, S.CORRESPONDENCE])

export function anchorTargets(doc: PMNode, anchors: readonly PageAnchor[]): { page: number; pos: number; offset: number }[] {
  const out: { page: number; pos: number; offset: number }[] = []
  const blocks = collect(doc)
  // What each block prints, as far as a page's first words show it: a
  // figure its caption, a table its cells, an element the words in its
  // settings (its title, labels, items) rather than its LaTeX.
  const printed = (b: (typeof blocks)[number]): string => {
    if (b.node.type.name === 'figure') return captionText(b.node.attrs.caption || '')
    if (b.isTable) {
      const cells: string[] = []
      b.node.descendants(n => { if (n.type.name === 'table_cell' || n.type.name === 'table_header') { cells.push(n.textContent); return false } return true })
      return cells.join(' ')
    }
    if (b.node.type.name === 'raw_latex') {
      const w = parseWidget(b.text)
      if (w) {
        const words: string[] = []
        const walk = (v: unknown) => {
          if (typeof v === 'string') { if (!/^#?[0-9A-Fa-f]{6}$/.test(v) && /[A-Za-z]{2}/.test(v)) words.push(v) }
          else if (Array.isArray(v)) v.forEach(walk)
          else if (v && typeof v === 'object') Object.values(v).forEach(walk)
        }
        walk(w.data)
        return words.join(' ')
      }
    }
    return b.text
  }
  const texts = blocks.map(printed)
  // Where each block's text starts in the document's running text: a
  // PDF page holds a few thousand characters, so a match far beyond the
  // last page start is a phrase that recurs later, not this page's start
  // (a thesis's "taken at a photon energy" in a caption's second line
  // matched a paragraph twenty pages on, and every page in between lost
  // its start).
  const startOf: number[] = []
  let run = 0
  for (const t of texts) { startOf.push(run); run += t.length + 1 }
  let at = 0
  let atChar = 0
  let atPage = 0
  // About how much of the running text a page holds.
  const perPage = run / Math.max(1, anchors.length ? anchors[anchors.length - 1][0] : 1)
  for (const anchor of anchors) {
    const [page, snippet] = anchor
    const reach = MAX_PAGE_CHARS * Math.max(1, page - atPage)
    const tooFar = (i: number, offset: number) => atPage > 0 && startOf[i] + offset - atChar > reach
    // A page holds a page of text: the next one cannot start a few words
    // after the last start (a phrase repeated further into its paragraph).
    const tooNear = (i: number, offset: number) => atPage > 0 && startOf[i] + offset - atChar < 400 * (page - atPage)
      && startOf[i] + offset >= atChar && i === at
    const hit = (i: number, offset: number) => {
      out.push({ page, pos: blocks[i].pos, offset })
      at = i; atChar = startOf[i] + offset; atPage = page
    }
    // A chapter's label on the title's line ("Chapter 1 Linear systems",
    // elegantbook, KOMA): the title is what the document holds.
    const label = /^(?:chapter|chapitre|kapitel|capitolo|cap[ií]tulo|hoofdstuk|rozdział|appendix|annexe|anhang|part|lecture)\s+[0-9a-z]{1,4}[.:]?\s+(?=\S{2})/i
    const lines0 = (snippet || '').split('\n').map(s => s.trim())
    // Keys that lost their label: cut short at 24 characters with it, they
    // match the start of the heading ("Chapter 2 Controllabilit").
    const unlabelled = new Set(lines0.filter(l => label.test(l)).map(l => normalizeForMatch(l.replace(label, '').slice(0, 24))))
    const keys = lines0.map(s => s.replace(label, '')).map(s => normalizeForMatch(s.slice(0, 24))).filter(k => k.length >= 3)
    // The words the page goes on with, to confirm a match inside a
    // paragraph: a phrase such as "secondary electron cut-o" can recur,
    // and an earlier paragraph holding it made a page start far too soon.
    const confirms = (i: number, offset: number, k: number): boolean => {
      const next = keys.slice(k + 1).find(x => x.length >= 8)
      if (!next) return true
      const ahead = normalizeForMatch(texts[i].slice(offset) + ' ' + texts.slice(i + 1, i + 4).join(' ')).slice(0, 1500)
      // Up to a citation's bracket: the editor holds a citation as an
      // object, not its printed "(Nakamura and Fox, 2022)".
      const words = next.slice(0, 12).split(/[([]/)[0].trim()
      return ahead.includes(words.length >= 6 ? words : next.slice(0, 12))
    }
    // Found by a later line of the page at block `j`: the page may start
    // with the element or table before it (over empty lines) that prints
    // its first lines (a Gantt chart's "Month" header is in no setting, so
    // its words did not start the page's).
    const elementBefore = (j: number, k: number): number => {
      const before = keys.slice(0, k).filter(x => x.length >= 5)
      const lo = out.length ? at + 1 : 0
      let best = j
      for (let e = j - 1; e >= lo; e--) {
        const b = blocks[e]
        if (b.node.type.name === 'paragraph' && !b.text.trim()) continue
        // Displayed maths: its lines are not text the page's match.
        if (b.node.type.name === 'math_block') { best = e; continue }
        if ((b.isTable || parseWidget(b.text)) && before.some(x => normalizeForMatch(texts[e]).includes(x))) return e
        break
      }
      return best
    }
    // SyncTeX named the block the page starts in (and how far into it):
    // the page's first words are looked for there only, at the place
    // nearest that share of the block - a sentence the document repeats
    // can no longer start the page in another paragraph. Checked against
    // the words, else the search below decides.
    const st = anchor.length > 2 ? anchor[2] : undefined
    // A page that starts with a figure (a page of floats, the figure at
    // its top): no page start - the figure is drawn there by where the PDF
    // printed it (paginate.ts), not by breaking the text at its anchor.
    if (st && st.block < doc.childCount && st.frac <= 0 && doc.child(st.block).type.name === 'figure') continue
    if (st && st.block < doc.childCount && keys.length) {
      let pos = 0
      for (let c = 0; c < st.block; c++) pos += doc.child(c).nodeSize
      const i = blocks.findIndex(b => b.pos === pos)
      const key = keys[0]
      if (i >= 0 && (out.length === 0 || i >= at) && !blocks[i].isTable && doc.child(st.block).isTextblock) {
        const norm = normalizeForMatch(blocks[i].text)
        let off = -1
        if (st.frac <= 0) {
          if (anchorOffset(blocks[i].text, key) === 0 || keys.slice(0, 3).some(k => k.length >= 6 && norm.startsWith(k))) off = 0
        } else if (key.length >= 6) {
          const want = st.frac * norm.length
          let gap = Infinity
          for (let from = 0, x = norm.indexOf(key); x >= 0; from = x + 1, x = norm.indexOf(key, from)) {
            if (Math.abs(x - want) < gap) { gap = Math.abs(x - want); off = x }
          }
          if (off === 0) off = -1
          else if (off > 0) off = Math.min(blocks[i].text.length, off)
        }
        if (off >= 0) { hit(i, off); continue }
      }
    }
    // The page the document itself starts on: its title's first line, then
    // more of the title block (its next line, the authors). A journal
    // class prints front pages before it (elsarticle's highlights page,
    // which repeats the title: the last such page is the article's own).
    // The sheets then count from that page; the pages before it have
    // nothing in the document. A running head is the title's line alone.
    // (Not once a page has been found further into the document: the
    // title printed again there, as APA does over its first text page, is
    // not where the document starts.)
    if (page >= 2 && blocks.length && blocks[0].pos === 0 && TITLE_AREA.has(blocks[0].state) && out.every(o => o.pos === 0 && o.offset === 0)) {
      const t0 = normalizeForMatch(texts[0])
      const ki = keys.findIndex(x => x.length >= 8 && t0.startsWith(x))
      if (ki >= 0 && ki <= 2) {
        let area = t0.slice(keys[ki].length)
        for (let b = 1; b < Math.min(blocks.length, 6) && TITLE_AREA.has(blocks[b].state); b++) area += ' ' + normalizeForMatch(texts[b])
        if (keys.slice(ki + 1, ki + 4).some(x => x.length >= 6 && area.includes(x.slice(0, 14)))) {
          out.length = 0
          out.push({ page, pos: 0, offset: 0 })
          at = 0; atChar = 0; atPage = page
          continue
        }
      }
    }
    search: for (const [k, keyNorm] of keys.entries()) {
      // A figure's caption prints after its label ("Figure 1: ...", and
      // in a report or thesis "Figure 2.9: ...", "Figure A.1: ...").
      const capKey = keyNorm.replace(/^(?:figure|fig\.?|table)\s*(?:[a-z]\.)?\d+(?:[.-]\d+)*[a-z]?\s*[.:|]?\s*/, '')
      for (let i = at; i < blocks.length; i++) {
        if (tooFar(i, 0)) break
        // The first page starts with the first block: a later page cannot
        // (only inside it, a long first paragraph running on).
        const firstBlock = page >= 2 && i === 0 && blocks[0].pos === 0
        // A figure by its caption: a page the PDF starts with a figure
        // (one that floated to its top) starts with the caption's text.
        if (blocks[i].node.type.name === 'figure') {
          if (firstBlock) continue
          const cap = normalizeForMatch(texts[i])
          if (cap && capKey.length >= 8 && (cap.startsWith(capKey) || capKey.startsWith(cap))) {
            // Found by a later line: the page may start with the displayed
            // maths or the element just before the figure.
            hit(k > 0 ? elementBefore(i, k) : i, 0); break search
          }
          continue
        }
        // A table or an element: the page starts with it when its words
        // start with the page's.
        if (blocks[i].isTable || parseWidget(blocks[i].text)) {
          if (firstBlock) continue
          const own = normalizeForMatch(texts[i])
          const key12 = keyNorm.slice(0, 12)
          if (own && key12.length >= 6 && own.startsWith(key12)) {
            // Identical elements (four calendars of one month) cannot tell
            // which one the page starts with: none then.
            let twin = false
            for (let j = i + 1; j < blocks.length && !tooFar(j, 0); j++) {
              if ((blocks[j].isTable || parseWidget(blocks[j].text)) && normalizeForMatch(texts[j]).startsWith(key12)) { twin = true; break }
            }
            if (!twin) { hit(k > 0 ? elementBefore(i, k) : i, 0); break search }
            // No start for this page rather than a wrong one: a later
            // line would only find a block further down the page.
            break search
          }
          continue
        }
        // Where block `b` holds the page's line, checked; -1 when not.
        const textAt = (b: number): number => {
          let x = anchorOffset(blocks[b].text, keyNorm)
          if (x < 0 && unlabelled.has(keyNorm) && keyNorm.length >= 8 && blocks[b].node.type.name === 'section'
            && normalizeForMatch(blocks[b].text).startsWith(keyNorm)) x = 0
          // A heading is never split by a page: a start found on its second
          // line (wrapped elsewhere in the editor) is the heading's.
          if (x > 0 && blocks[b].node.type.name === 'section') x = 0
          if (page >= 2 && b === 0 && blocks[0].pos === 0 && x === 0) return -1
          // The title block is on the first page: its words at the top of
          // a later page are the running head ("N. VARGA", the title in
          // capitals in amsart), not where that page starts.
          if (x >= 0 && page >= 2 && TITLE_AREA.has(blocks[b].state)) return -1
          if (x > 0 && !confirms(b, x, k)) return -1
          return x >= 0 && !tooFar(b, x) && !tooNear(b, x) ? x : -1
        }
        let idx = textAt(i)
        if (idx >= 0) {
          // The same words further on too (a sentence the document
          // repeats): the place nearest to where this page should start,
          // by the text a page holds, not simply the first.
          const want = atChar + perPage * (page - Math.max(1, atPage))
          let best = i, bestGap = Math.abs(startOf[i] + idx - want)
          for (let j = i + 1, seen = 0; j < blocks.length && !tooFar(j, 0) && seen < 60; j++) {
            if (blocks[j].isTable || blocks[j].node.type.name === 'figure') continue
            const x = textAt(j)
            if (x < 0) continue
            seen++
            const gap = Math.abs(startOf[j] + x - want)
            if (gap < bestGap) { best = j; bestGap = gap; idx = x }
            else if (startOf[j] > want) break
          }
          i = best
          // Found by a later line of the page (its first ones did not
          // match) at a block's start, right after displayed maths: the
          // page starts with that maths (an equation's lines are not text).
          let j = i
          if (k > 0 && idx === 0) j = elementBefore(j, k)
          // Found by a later line close to the block's start: the page's
          // first line(s) were that block's opening ("Home:" in bold came
          // out as a line too short to match), so it starts the block.
          // Or no further into the block than the lines that did not
          // match can hold (a theorem's "Theorem 1.1 (Title)" label, an
          // item's number, are printed but not in its text): the page
          // cannot start after the block's start then.
          const near = k > 0 && idx > 0 && (idx <= 40 || idx <= k * 90)
          hit(j, j === i && !near ? idx : 0)
          break search
        }
      }
    }
  }
  return out
}
