// Posters in the page view as their PDFs print them.
//
// tikzposter: the title, authors and \institute in a white box across the
// page; \begin{columns} ... \column{w} ... \end{columns} as page columns,
// each \block{Title}{ ... } as tikzposter's Default box (a title bar in
// colour two with the title in white bold, a white body framed in colour
// two), the blocks after \end{columns} across the page, on the poster's
// background colour.
// a0poster: \begin{multicols}{N} as N page columns at \columnsep, the size
// it switches to (\veryHuge) as the body size, a \section redefined to a
// size as that size, and the title block (a center environment of sized
// lines) drawn across the columns.
// Either: the paper and orientation of the class options.
//
// The markers stay the RawLatex they are; one holding the caret shows its
// LaTeX. Measured from tectonic's PDFs of the gallery's posters.
import type { Node as PMNode } from 'prosemirror-model'
import { NodeSelection, Plugin, PluginKey, TextSelection, type EditorState } from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'
import type { DocMeta } from '../core/model.ts'
import type { Look } from './classLooks.ts'
import { latexToHtml } from './cvView.ts'
import { layoutKey } from './plugins.ts'
import { atomicRange, parsePosterHead, POSTER_FREE_RE, type PosterHead } from './atomicRaw.ts'
import { startMove } from './blockMover.ts'
import { posterBlockOpen, posterFreeOpen } from '../core/serializer.ts'
import { N_, t } from '../i18n/index.ts'

export const posterKey = new PluginKey('kt-poster')

type PosterClass = 'tikzposter' | 'a0poster'
export function posterClass(meta: DocMeta): PosterClass | null {
  const c = (meta.documentclass || '').toLowerCase()
  return c === 'tikzposter' || c === 'a0poster' ? c : null
}

const CM = 72.27 / 2.54
// Portrait paper, pt.
const PAPER: Record<string, [number, number]> = {
  a0: [2383.94, 3370.39], a1: [1683.78, 2383.94], a2: [1190.55, 1683.78],
  a3: [841.89, 1190.55], a4: [595.28, 841.89], a0b: [2594.0, 3401.6],
}

// tikzposter's Default theme and layout (independent of the paper).
const TP = {
  margin: 42.5,         // page edge to the blocks
  colsep: 53,           // between the columns
  titleTop: 43,         // the title box from the top
  border: 11.34,        // the frames' line (0.4 cm)
  pad: 28.45,           // block frame to its text (1 cm)
  gap: 42.5,            // between blocks
  head: 86,             // a block's title bar
  headSize: 42.84,      // its title
}

// a0poster's sizes at a0 (pt), as the PDF sets them.
const A0_SIZES: Record<string, number> = {
  tiny: 11.95, scriptsize: 14.34, footnotesize: 17.21, small: 20.66, normalsize: 24.79, large: 29.75,
  Large: 35.7, LARGE: 42.84, huge: 51.41, Huge: 61.69, veryHuge: 74.02, VeryHuge: 88.83, VERYHuge: 106.6,
}
const SIZE_RE = /\\(tiny|scriptsize|footnotesize|small|normalsize|large|Large|LARGE|huge|Huge|veryHuge|VeryHuge|VERYHuge)\b/

// ---------- xcolor ----------

const BASE: Record<string, [number, number, number]> = {
  red: [1, 0, 0], green: [0, 1, 0], blue: [0, 0, 1], black: [0, 0, 0], white: [1, 1, 1],
  cyan: [0, 1, 1], magenta: [1, 0, 1], yellow: [1, 1, 0], orange: [1, 0.5, 0], gray: [0.5, 0.5, 0.5],
  grey: [0.5, 0.5, 0.5], darkgray: [0.25, 0.25, 0.25], lightgray: [0.75, 0.75, 0.75], brown: [0.75, 0.5, 0.25],
  purple: [0.75, 0, 0.25], violet: [0.5, 0, 0.5], teal: [0, 0.5, 0.5], olive: [0.5, 0.5, 0], lime: [0.75, 1, 0],
  pink: [1, 0.75, 0.75],
}

// "blue!55!black", "blue!20" (the rest white), "orange": as #rrggbb.
export function xcolor(expr: string): string | null {
  const parts = expr.trim().split('!')
  let rgb = BASE[parts[0]]
  if (!rgb) return null
  for (let k = 1; k < parts.length; k += 2) {
    const pct = Number(parts[k]) / 100
    const other = BASE[parts[k + 1] ?? 'white']
    if (!Number.isFinite(pct) || !other) return null
    rgb = rgb.map((c, j) => c * pct + other[j] * (1 - pct)) as [number, number, number]
  }
  return '#' + rgb.map(c => Math.round(c * 255).toString(16).padStart(2, '0')).join('')
}

function tikzColors(meta: DocMeta): { two: string; background: string } {
  const x = meta.preamble_extras || ''
  const style = /\\usecolorstyle\s*\[([^\]]*)\]/.exec(x)?.[1] ?? ''
  const two = /colorTwo\s*=\s*([\w!.]+)/.exec(style)?.[1]
  const bg = /\\colorlet\s*\{backgroundcolor\}\s*\{([\w!.]+)\}/.exec(x)?.[1]
  return { two: (two && xcolor(two)) || '#ccccff', background: (bg && xcolor(bg)) || '#ffffff' }
}

export function posterBackground(meta: DocMeta): string | null {
  return posterClass(meta) === 'tikzposter' ? tikzColors(meta).background : null
}

// ---------- the look ----------

function rawTexts(doc: PMNode): string[] {
  const out: string[] = []
  doc.forEach(n => { if (n.type.name === 'raw_latex') out.push(n.textContent) })
  return out
}

// A poster whose blocks are placed freely (\kTblock): one sheet, its
// blocks drawn where they stand, no columns.
export function isFreePoster(doc: PMNode | null): boolean {
  let free = false
  doc?.forEach(n => { if (!free && n.type.name === 'raw_latex' && POSTER_FREE_RE.test(n.textContent)) free = true })
  return free
}

export function posterLook(look: Look, meta: DocMeta, doc: PMNode | null): Look {
  const cls = posterClass(meta)
  if (!cls) return look
  const out = JSON.parse(JSON.stringify(look)) as Look
  const g = out.geometry
  const opts = (meta.class_options || '').split(',').map(s => s.trim())
  const paper = opts.map(o => o.replace(/paper$/, '')).find(o => o in PAPER)
  const landscape = opts.includes('landscape') ? true : opts.includes('portrait') ? false : g.page_w > g.page_h
  if (paper) {
    const [w, h] = PAPER[paper]
    g.page_w = landscape ? h : w
    g.page_h = landscape ? w : h
  }
  const raws = doc ? rawTexts(doc) : []
  if (cls === 'tikzposter') {
    g.left = g.right = TP.margin
    g.top = TP.titleTop
    g.bottom = TP.margin
    // Its columns are laid out by the page itself (the plugin below).
    for (const k of ['title', 'author'] as const) {
      const spec = (out as unknown as Record<string, { wide?: boolean } | undefined>)[k]
      if (spec) spec.wide = true
    }
  } else {
    const multi = raws.find(t => /\\begin\{multicols\}\{\d+\}/.test(t))
    if (multi) {
      g.cols = Number(/\\begin\{multicols\}\{(\d+)\}/.exec(multi)![1])
      const sep = /\\setlength\s*\{\\columnsep\}\s*\{([\d.]+)\s*(cm|mm|pt)\}/.exec(meta.preamble_extras || '')
      g.colsep = sep ? Number(sep[1]) * (sep[2] === 'cm' ? CM : sep[2] === 'mm' ? CM / 10 : 1) : 2 * CM
      const size = SIZE_RE.exec(multi)?.[1]
      if (size) {
        const k = A0_SIZES[size] / out.body.size
        out.body = { ...out.body, size: A0_SIZES[size], leading: out.body.leading * k }
      }
    }
    // \renewcommand\section{...\VeryHuge\bfseries}: the section titles' size.
    const sec = /\\renewcommand\s*\\section\s*\{[\s\S]*?\\(VERYHuge|VeryHuge|veryHuge|Huge|huge|LARGE|Large|large)\b/
      .exec(meta.preamble_extras || '')
    const h1 = (out as unknown as Record<string, { size: number; num_gap?: number | null } | undefined>).h1
    if (sec && h1) {
      h1.size = A0_SIZES[sec[1]]
      if (h1.num_gap) h1.num_gap = h1.size
    }
  }
  return out
}

// ---------- drawing ----------

function sourceToggle(view: () => EditorView | null, at: number): (e: MouseEvent) => void {
  return e => {
    const v = view()
    if (!v) return
    e.preventDefault()
    v.dispatch(v.state.tr.setSelection(TextSelection.create(v.state.doc, at)))
    v.focus()
  }
}

function widget(html: string, cls: string, at: number, view: () => EditorView | null): HTMLElement {
  const el = document.createElement('div')
  el.className = cls
  el.contentEditable = 'false'
  el.innerHTML = html
  el.title = t('Click to edit its LaTeX')
  el.addEventListener('mousedown', sourceToggle(view, at))
  return el
}

// A center environment of lines: brace groups that set a size and
// \bfseries ("{\VeryHuge\bfseries title\\ second line}"), each broken at
// \\, and the \\[skip] between them; a \hrule after it.
function centerHtml(text: string): string {
  const body = /\\begin\{center\}([\s\S]*?)\\end\{center\}/.exec(text)?.[1] ?? text
  const toPt = (n: string, u: string) => Number(n) * (u === 'cm' ? CM : u === 'mm' ? CM / 10 : 1)
  // Top-level groups and the text between them.
  const parts: { text: string; group: boolean; skipAfter: number }[] = []
  let i = 0
  while (i < body.length) {
    if (body[i] === '{') {
      let depth = 0
      let k = i
      for (; k < body.length; k++) {
        if (body[k] === '\\') { k++; continue }
        if (body[k] === '{') depth++
        else if (body[k] === '}' && --depth === 0) break
      }
      parts.push({ text: body.slice(i + 1, k), group: true, skipAfter: 0 })
      i = k + 1
      continue
    }
    const sep = /^\\\\(?:\[([\d.]+)\s*(cm|mm|pt)\])?/.exec(body.slice(i))
    if (sep) {
      if (parts.length) parts[parts.length - 1].skipAfter = sep[1] ? toPt(sep[1], sep[2]) : 0
      i += sep[0].length
      continue
    }
    const next = body.slice(i).search(/\{|\\\\/)
    const chunk = next < 0 ? body.slice(i) : body.slice(i, i + next)
    if (chunk.trim()) parts.push({ text: chunk, group: false, skipAfter: 0 })
    i += next < 0 ? chunk.length : next || 1
  }
  let html = ''
  for (const part of parts) {
    const size = SIZE_RE.exec(part.text)?.[1]
    const bold = /\\bfseries\b/.test(part.text)
    const inner = part.text.replace(/\\(?:[A-Za-z]*[Hh]uge|LARGE|Large|large|bfseries|normalsize|small)\b\s*/g, '')
    const lines = inner.split(/\\\\(?:\[[^\]]*\])?/).map(l => l.trim()).filter(Boolean)
    // Latin Modern has bold only at 10 and 12 pt.
    const font = bold ? "font-family:'KTeX LMRoman12','Latin Modern Roman',serif;font-weight:700;" : ''
    const style = `${size ? `font-size:${A0_SIZES[size]}pt;line-height:1.2;` : ''}${font}`
    html += `<div style="${style}${part.skipAfter ? `margin-bottom:${part.skipAfter}pt;` : ''}">`
      + lines.map(l => `<div>${latexToHtml(l, '#000')}</div>`).join('') + '</div>'
  }
  if (/\\hrule/.test(text.slice(text.indexOf('\\end{center}')))) html += '<hr class="kt-poster-rule">'
  return html
}

// A center environment holding a booktabs tabular and a caption line.
function tabularHtml(text: string): string | null {
  const m = /\\begin\{tabular\}\{([lcr|]+)\}([\s\S]*?)\\end\{tabular\}/.exec(text)
  if (!m) return null
  const aligns = m[1].replace(/\|/g, '').split('').map(c => (c === 'r' ? 'right' : c === 'c' ? 'center' : 'left'))
  const rows: string[] = []
  let rule = 'top'
  for (const raw of m[2].split(/\\\\/)) {
    let r = raw
    let cls = ''
    if (/\\toprule/.test(r)) cls += ' kt-poster-top'
    if (/\\midrule/.test(r)) { rule = 'mid'; r = r.replace(/\\midrule/, '') }
    if (/\\bottomrule/.test(r)) { rule = 'bottom'; r = r.replace(/\\bottomrule/, '') }
    r = r.replace(/\\toprule/, '').trim()
    if (!r) {
      if (rule === 'mid' && rows.length) rows[rows.length - 1] = rows[rows.length - 1].replace('<tr class="', '<tr class="kt-poster-mid ')
      if (rule === 'bottom' && rows.length) rows[rows.length - 1] = rows[rows.length - 1].replace('<tr class="', '<tr class="kt-poster-bottom ')
      rule = ''
      continue
    }
    const cells = r.split('&').map((c, j) => `<td style="text-align:${aligns[j] ?? 'left'}">${latexToHtml(c.trim(), '#000')}</td>`)
    rows.push(`<tr class="${cls.trim()}${rule === 'mid' ? '' : ''}">${cells.join('')}</tr>`)
    rule = ''
  }
  const after = text.slice(text.indexOf('\\end{tabular}') + '\\end{tabular}'.length)
    .replace(/^\\\\(\[[^\]]*\])?/, '').replace(/\\end\{center\}[\s\S]*$/, '').trim()
  return `<table class="kt-poster-table"><tbody>${rows.join('')}</tbody></table>`
    + (after ? `<div class="kt-poster-caption">${latexToHtml(after, '#000')}</div>` : '')
}

// The title line of the block the element `el` stands in.
function headAt(view: EditorView, el: HTMLElement): number {
  if (!el.isConnected) return -1
  const at = view.posAtDOM(el, 0)
  if (at < 0) return -1
  const $p = view.state.doc.resolve(at)
  return $p.depth >= 1 ? $p.before(1) : -1
}

// Braces balanced (a title must not close the block early).
function balanced(s: string): boolean {
  let d = 0
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\') { i++; continue }
    if (s[i] === '{') d++
    else if (s[i] === '}' && --d < 0) return false
  }
  return d === 0
}

// A poster block's title bar: its title (a click edits it in place),
// × on the right to remove it with its text; a click on the bar selects
// the block. A block in columns has a grip to drag it between blocks; a
// block placed freely is dragged by its bar anywhere on the sheet, made
// wider or narrower by the handle at the bar's right end, and given a
// colour of its own by the swatch.
export const PX_PER_CM = 96 / 2.54
const SNAP_CM = 0.5
const BLOCK_COLORS: [string, string][] = [['', N_('Theme')], ['1F6FB5', N_('Blue')], ['00838F', N_('Teal')], ['2E7D32', N_('Green')], ['E65100', N_('Orange')],
  ['C62828', N_('Red')], ['AD1457', N_('Pink')], ['6A1B9A', N_('Purple')], ['455A64', N_('Slate')], ['212121', N_('Black')]]

// The DOM of every top-level node of the block whose title line is at `at`.
function blockDoms(view: EditorView, at: number): HTMLElement[] {
  const r = atomicRange(view.state.doc, at)
  if (!r) return []
  const out: HTMLElement[] = []
  view.state.doc.forEach((_n, p) => {
    if (p >= r.from && p < r.to) { const d = view.nodeDOM(p); if (d instanceof HTMLElement) out.push(d) }
  })
  return out
}

function rewriteHead(view: EditorView, at: number, h: PosterHead): void {
  const node = view.state.doc.nodeAt(at)
  if (!node) return
  const text = h.free ? posterFreeOpen(h) : posterBlockOpen(h.title)
  if (text !== node.textContent) view.dispatch(view.state.tr.replaceWith(at + 1, at + node.nodeSize - 1, view.state.schema.text(text)))
}

// The sheet in cm, and where the text's flow starts on it (px).
export interface Sheet { wCm: number; hCm: number; leftPx: number; topPx: number }

// Every placed block: its title line's position, its \kTblock settings
// and how tall it is (cm, as last measured).
export interface FreeBlock { at: number; head: PosterHead; hCm: number }
export function freeBlocks(state: EditorState): FreeBlock[] {
  const ms = freeMeasures(state)
  const out: FreeBlock[] = []
  let i = -1
  state.doc.forEach((n, p) => {
    if (n.type.name !== 'raw_latex') return
    const h = parsePosterHead(n.textContent)
    if (h) i += 1
    if (h?.free) out.push({ at: p, head: h, hCm: (ms[i]?.height ?? 0) / PX_PER_CM })
  })
  return out
}

// A placed block dragged by its title bar: it follows the mouse in half-
// centimetre steps, and snaps to the edges of the other blocks, the
// sheet's margins and its centre line when near them (a blue guide shows
// which); its place in cm shows beside it. Esc puts it back. A press that
// does not move is a click (onClick).
const SNAP_PX = 9

// The outline that follows the mouse while a block is dragged or
// widened: the page's own boxes are left alone (the editor would draw
// them again) and the block jumps to its place when let go.
function ghostOf(doms: HTMLElement[], title: string, color: string): { el: HTMLElement; rect: DOMRect } {
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity
  for (const d of doms) {
    const q = d.getBoundingClientRect()
    if (!q.width && !q.height) continue
    l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom)
  }
  const rect = new DOMRect(l, t, Math.max(0, r - l), Math.max(0, b - t))
  const el = document.createElement('div')
  el.className = 'kt-tp-ghost'
  el.style.cssText = `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;--kt-ghost:${color};`
  const label = document.createElement('div')
  label.className = 'kt-tp-ghost-title'
  label.textContent = title.replace(/\\[a-zA-Z]+\*?|[{}$]/g, '').trim() || 'Untitled block'
  el.appendChild(label)
  el.hidden = true
  document.body.appendChild(el)
  return { el, rect }
}
const blockColor = (el: HTMLElement, head: PosterHead) => head.color ? '#' + head.color : getComputedStyle(el).getPropertyValue('--kt-tp-two').trim() || '#6d93cf'

function dragFree(view: EditorView, el: HTMLElement, head: PosterHead, sheet: Sheet, e: MouseEvent, onClick: () => void): void {
  const at = headAt(view, el)
  if (at < 0) return
  const doms = blockDoms(view, at)
  const flow = view.dom as HTMLElement
  const zoom = flow.getBoundingClientRect().width / (flow.offsetWidth || 1) || 1
  const ghost = ghostOf(doms, head.title, blockColor(el, head))
  const all = freeBlocks(view.state)
  const me = all.find(b => b.at === at)
  const others = all.filter(b => b.at !== at)
  const ownH = me?.hCm ?? 0
  const tol = SNAP_PX / zoom / PX_PER_CM
  const margin = sheet.leftPx / PX_PER_CM
  // Lines a block's edges are drawn to: x for its left or right edge (or
  // its centre), y for its top or foot.
  const xs: number[] = [margin, sheet.wCm - margin]
  const ys: number[] = []
  for (const o of others) {
    xs.push(o.head.x, o.head.x + o.head.w)
    ys.push(o.head.y, o.head.y + o.hCm, o.head.y + o.hCm + 1)
  }
  const snapAxis = (v: number, size: number, lines: number[], centre: number | null) => {
    let best = Math.round(v / SNAP_CM) * SNAP_CM
    let line: number | null = null
    let d = tol
    for (const l of lines) {
      if (Math.abs(v - l) < d) { d = Math.abs(v - l); best = l; line = l }
      if (Math.abs(v + size - l) < d) { d = Math.abs(v + size - l); best = l - size; line = l }
    }
    if (centre !== null && Math.abs(v + size / 2 - centre) < d) { best = centre - size / 2; line = centre }
    return { v: best, line }
  }
  const guideX = document.createElement('div')
  const guideY = document.createElement('div')
  const tip = document.createElement('div')
  guideX.className = 'kt-tp-guide kt-tp-guide-x'
  guideY.className = 'kt-tp-guide kt-tp-guide-y'
  tip.className = 'kt-tp-readout'
  guideX.hidden = guideY.hidden = tip.hidden = true
  document.body.append(guideX, guideY, tip)
  // Sheet cm to the screen.
  const fr0 = flow.getBoundingClientRect()
  const sx = (cm: number) => fr0.left + (cm * PX_PER_CM - sheet.leftPx) * zoom
  const sy = (cm: number) => fr0.top + (cm * PX_PER_CM - sheet.topPx) * zoom
  const x0 = e.clientX, y0 = e.clientY
  let nx = head.x, ny = head.y, moved = false
  document.body.classList.add('kt-moving')
  const move = (ev: MouseEvent) => {
    const dx = (ev.clientX - x0) / zoom, dy = (ev.clientY - y0) / zoom
    if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return
    moved = true
    // An axis the mouse has hardly moved along stays as it was.
    const still = (d: number) => Math.abs(d / PX_PER_CM) < tol
    const ax = still(dx) ? { v: head.x, line: null } : snapAxis(head.x + dx / PX_PER_CM, head.w, xs, sheet.wCm / 2)
    const ay = still(dy) ? { v: head.y, line: null } : snapAxis(head.y + dy / PX_PER_CM, ownH, ys, null)
    nx = Math.max(0, Math.min(sheet.wCm - head.w, ax.v))
    ny = Math.max(0, Math.min(Math.max(0, sheet.hCm - Math.max(ownH, 2)), ay.v))
    ghost.el.hidden = false
    ghost.el.style.left = `${ghost.rect.left + (nx - head.x) * PX_PER_CM * zoom}px`
    ghost.el.style.top = `${ghost.rect.top + (ny - head.y) * PX_PER_CM * zoom}px`
    guideX.hidden = ax.line === null || nx !== ax.v
    if (!guideX.hidden) { guideX.style.left = `${sx(ax.line!)}px`; guideX.style.top = `${sy(0)}px`; guideX.style.height = `${sheet.hCm * PX_PER_CM * zoom}px` }
    guideY.hidden = ay.line === null || ny !== ay.v
    if (!guideY.hidden) { guideY.style.top = `${sy(ay.line!)}px`; guideY.style.left = `${sx(0)}px`; guideY.style.width = `${sheet.wCm * PX_PER_CM * zoom}px` }
    tip.hidden = false
    tip.textContent = t('x {0} cm · y {1} cm', fmtCm(nx), fmtCm(ny))
    tip.style.left = `${ev.clientX + 14}px`
    tip.style.top = `${ev.clientY + 16}px`
  }
  const finish = (keep: boolean) => {
    window.removeEventListener('mousemove', move, true)
    window.removeEventListener('mouseup', up, true)
    window.removeEventListener('keydown', key, true)
    document.body.classList.remove('kt-moving')
    guideX.remove(); guideY.remove(); tip.remove(); ghost.el.remove()
    if (!moved) { if (keep) onClick(); return }
    // The block's title line is where it was: nothing changed the text
    // while dragging.
    const node = view.state.doc.nodeAt(at)
    if (keep && node && parsePosterHead(node.textContent) && (nx !== head.x || ny !== head.y)) {
      rewriteHead(view, at, { ...head, x: nx, y: ny })
      view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, at)))
    }
    view.focus()
  }
  const up = () => finish(true)
  const key = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); finish(false) } }
  window.addEventListener('mousemove', move, true)
  window.addEventListener('mouseup', up, true)
  window.addEventListener('keydown', key, true)
}
const fmtCm = (v: number) => (Math.round(v * 10) / 10).toString()

// A press that turns into a drag past a few pixels (onDrag), or a click.
function pressOrDrag(e: MouseEvent, onDrag: () => void, onClick: () => void): void {
  const x0 = e.clientX, y0 = e.clientY
  const move = (ev: MouseEvent) => {
    if (Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < 5) return
    done()
    onDrag()
  }
  const up = () => { done(); onClick() }
  const done = () => { window.removeEventListener('mousemove', move, true); window.removeEventListener('mouseup', up, true) }
  window.addEventListener('mousemove', move, true)
  window.addEventListener('mouseup', up, true)
}

function blockBar(view: EditorView, head: PosterHead, sheet: Sheet): HTMLElement {
  const title = head.title
  const el = document.createElement('div')
  el.className = 'kt-tp-head-title' + (head.free ? ' kt-tp-free' : '')
  el.contentEditable = 'false'
  el.title = head.free
    ? t('Poster block: drag the bar to move it, the right-hand handle to widen it; click the title to rename it, the swatch for its colour, × removes it')
    : t('Poster block: drag the bar to move it to another place in the columns; click the title to rename it, × removes it')
  const text = document.createElement('span')
  text.className = 'kt-tp-head-text'
  text.innerHTML = title.trim() ? latexToHtml(title, '#fff') : `<i>${t('Untitled block')}</i>`
  text.title = t('Click to rename the block')
  const x = document.createElement('button')
  x.type = 'button'
  x.className = 'kt-widget-close kt-tp-close'
  x.textContent = '×'
  x.title = t('Remove the block and its text')
  const stop = (e: Event) => { e.preventDefault(); e.stopPropagation() }
  const parts: HTMLElement[] = [text, x]
  if (!head.free) {
    const grip = document.createElement('span')
    grip.className = 'kt-tp-grip'
    grip.textContent = '⋮⋮'
    grip.title = t('Drag to move the block')
    grip.addEventListener('mousedown', e => { stop(e); const at = headAt(view, el); if (at >= 0) startMove(view, at) })
    parts.unshift(grip)
  } else {
    // Its colour: a swatch opening the palette.
    const sw = document.createElement('button')
    sw.type = 'button'
    sw.className = 'kt-tp-swatch'
    sw.title = t('The block\'s colour')
    sw.style.background = head.color ? '#' + head.color : 'var(--kt-tp-two)'
    sw.addEventListener('mousedown', e => {
      stop(e)
      document.querySelector('.kt-tp-palette')?.remove()
      const pal = document.createElement('div')
      pal.className = 'kt-tp-palette'
      const r = sw.getBoundingClientRect()
      pal.style.left = `${r.left}px`
      pal.style.top = `${r.bottom + 4}px`
      for (const [hex, name] of BLOCK_COLORS) {
        const b = document.createElement('button')
        b.type = 'button'
        b.title = t(name)
        b.className = 'kt-tp-pal-item' + (hex === head.color ? ' on' : '')
        b.style.background = hex ? '#' + hex : 'linear-gradient(135deg, #ccccff 50%, #fff 50%)'
        b.addEventListener('mousedown', ev => {
          stop(ev)
          pal.remove()
          const at = headAt(view, el)
          if (at >= 0) rewriteHead(view, at, { ...head, color: hex })
          view.focus()
        })
        pal.appendChild(b)
      }
      document.body.appendChild(pal)
      const away = (ev: MouseEvent) => { if (!pal.contains(ev.target as Node)) { pal.remove(); window.removeEventListener('mousedown', away, true) } }
      window.addEventListener('mousedown', away, true)
    })
    // Wider or narrower: the handle at the bar's right end.
    const size = document.createElement('span')
    size.className = 'kt-tp-resize'
    size.title = t('Drag to make the block wider or narrower')
    size.addEventListener('mousedown', e => {
      stop(e)
      const at = headAt(view, el)
      if (at < 0) return
      const doms = blockDoms(view, at)
      const flow = view.dom as HTMLElement
      const zoom = flow.getBoundingClientRect().width / (flow.offsetWidth || 1) || 1
      const ghost = ghostOf(doms, head.title, blockColor(el, head))
      const tip = document.createElement('div')
      tip.className = 'kt-tp-readout'
      tip.hidden = true
      document.body.appendChild(tip)
      const x0 = e.clientX
      let w = head.w
      const move = (ev: MouseEvent) => {
        w = Math.round(Math.max(6, Math.min(sheet.wCm - head.x, head.w + (ev.clientX - x0) / zoom / PX_PER_CM)) / SNAP_CM) * SNAP_CM
        ghost.el.hidden = false
        ghost.el.style.width = `${ghost.rect.width + (w - head.w) * PX_PER_CM * zoom}px`
        tip.hidden = false
        tip.textContent = t('width {0} cm', fmtCm(w))
        tip.style.left = `${ev.clientX + 14}px`
        tip.style.top = `${ev.clientY + 16}px`
      }
      const up = () => {
        window.removeEventListener('mousemove', move, true)
        window.removeEventListener('mouseup', up, true)
        ghost.el.remove(); tip.remove()
        if (w !== head.w) rewriteHead(view, at, { ...head, w })
        view.focus()
      }
      window.addEventListener('mousemove', move, true)
      window.addEventListener('mouseup', up, true)
    })
    parts.unshift(sw)
    parts.push(size)
  }
  el.append(...parts)
  el.addEventListener('mousedown', e => {
    if (e.target instanceof HTMLInputElement) return
    stop(e)
    const at = headAt(view, el)
    if (at < 0) return
    const select = () => { view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, at))); view.focus() }
    // In columns: dragged between the blocks (a line shows where it lands).
    if (!head.free) { pressOrDrag(e, () => startMove(view, at), select); return }
    // Placed freely: the bar drags the block anywhere on the sheet.
    dragFree(view, el, head, sheet, e, select)
  })
  x.addEventListener('mousedown', e => {
    stop(e)
    const at = headAt(view, el)
    const r = at >= 0 ? atomicRange(view.state.doc, at) : null
    if (!r) return
    const tr = view.state.tr.delete(r.from, r.to)
    if (!tr.doc.childCount) tr.insert(0, view.state.schema.nodes.paragraph.create())
    tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(r.from, tr.doc.content.size))))
    view.dispatch(tr.scrollIntoView())
    view.focus()
  })
  const rename = () => {
    const input = document.createElement('input')
    input.className = 'kt-tp-head-input'
    input.value = title
    input.setAttribute('aria-label', t('Block title'))
    let done = false
    const finish = (save: boolean) => {
      if (done) return
      done = true
      const at = headAt(view, el)
      const next = input.value.replace(/\s*\n\s*/g, ' ')
      if (save && at >= 0 && next !== title && balanced(next)) rewriteHead(view, at, { ...head, title: next })
      else input.replaceWith(text)
      view.focus()
    }
    input.addEventListener('keydown', ev => {
      ev.stopPropagation()
      if (ev.key === 'Enter') { ev.preventDefault(); finish(true) }
      else if (ev.key === 'Escape') { ev.preventDefault(); finish(false) }
    })
    input.addEventListener('blur', () => finish(true))
    input.addEventListener('mousedown', ev => ev.stopPropagation())
    text.replaceWith(input)
    input.focus()
    input.select()
  }
  text.addEventListener('mousedown', e => {
    stop(e)
    if (head.free) dragFree(view, el, head, sheet, e, rename)
    else pressOrDrag(e, () => { const at = headAt(view, el); if (at >= 0) startMove(view, at) }, rename)
  })
  return el
}
const MARK_RE = /^\s*(?:\\begin\{columns\}|\\column\s*\{[^}]*\}|\\end\{columns\}|\\begin\{multicols\}\{\d+\}|\\end\{multicols\}|\\(?:veryHuge|VeryHuge|VERYHuge|Huge|huge|LARGE|Large|large|normalsize)\b|\\raggedright\b|\\centering\b|\s)+\s*$/

// Where each freely placed block stands in the text's own flow (its
// title line's top and left from the flow's, and how tall it runs), by
// block order: measured after every change, so it can be drawn moved to
// its place on the sheet.
interface FreeMeasure { top: number; left: number; height: number }
const measureKey = new PluginKey<FreeMeasure[]>('kt-poster-measure')
// The placed blocks as last measured, in order (px of the page).
export function freeMeasures(state: EditorState): FreeMeasure[] { return measureKey.getState(state) ?? [] }

export function posterPlugin(): Plugin[] {
  let viewRef: EditorView | null = null
  const view = () => viewRef
  const decorate = (state: EditorState): DecorationSet => {
    const ls = layoutKey.getState(state)
    const cls = ls ? posterClass(ls.meta) : null
    if (!ls || !cls) return DecorationSet.empty
    const meta = ls.meta
    const caret = state.selection.empty ? state.selection.head : -1
    const decos: Decoration[] = []
    // Its LaTeX shows once the caret was put in it: a document just opened
    // has the caret at its start, in the title, and is not focused.
    const focused = viewRef?.hasFocus() ?? false
    const holds = (pos: number, node: PMNode) => focused && caret > pos && caret < pos + node.nodeSize
    const hideRaw = (pos: number, node: PMNode, extra = '') => {
      if (holds(pos, node)) return false
      decos.push(Decoration.node(pos, pos + node.nodeSize, { class: 'kt-poster-mark', style: extra }))
      return true
    }
    const colors = tikzColors(meta)
    const vars = `--kt-tp-two:${colors.two};--kt-tp-border:${TP.border}pt;--kt-tp-pad:${TP.pad}pt;`
      + `--kt-tp-gap:${TP.gap}pt;--kt-tp-head:${TP.head}pt;--kt-tp-head-size:${TP.headSize}pt;--kt-tp-margin:${TP.margin}pt;`
    const g = ls.layout.geometry
    const sheet: Sheet = { wCm: g.widthPx / PX_PER_CM, hCm: g.heightPx / PX_PER_CM, leftPx: g.leftPx, topPx: g.topPx }
    const measures = measureKey.getState(state) ?? []
    // Every block's place, as the PDF has it: a block placed freely at its
    // x, y and width; a block in tikzposter's columns at its column's left
    // and width (\column{share} of the text width), under the one before
    // in its column; a block outside the columns across the page. Each is
    // drawn moved there from where it stands in the text's flow (its
    // measure): the page never uses CSS columns for a poster, whose boxes
    // WebKit (the desktop app's engine) places wrongly when asked.
    const placeOf = new Map<number, { style: string; height: number }>()
    if (cls === 'tikzposter') {
      const PT = 96 / 72
      const textW = g.widthPx - 2 * g.leftPx, colsep = TP.colsep * PT, gap = TP.gap * PT
      let x = 0, w = textW, inCols = false, col = -1
      let cursor: number | null = null
      const colY = new Map<number, number>()
      let k = -1
      state.doc.forEach((n, p) => {
        if (n.type.name !== 'raw_latex') return
        const t = n.textContent
        const base = () => cursor ?? measures[0]?.top ?? 0
        if (/\\begin\{columns\}/.test(t)) { inCols = true; x = 0; w = 0; cursor = base() }
        for (const c of t.matchAll(/\\column\s*\{([\d.]+)\}/g)) {
          if (w) x += w + colsep
          const f = parseFloat(c[1]) || 0.5
          w = f * textW + f * colsep - colsep
          col += 1
          colY.set(col, base())
        }
        if (/\\end\{columns\}/.test(t)) {
          inCols = false
          x = 0
          w = textW
          if (colY.size) cursor = Math.max(...colY.values())
          colY.clear()
        }
        const head = parsePosterHead(t)
        if (!head) return
        k += 1
        const m = measures[k]
        if (!m) return
        if (head.free) {
          const dx = head.x * PX_PER_CM - g.leftPx - m.left
          const dy = head.y * PX_PER_CM - g.topPx - m.top
          placeOf.set(p, { height: m.height, style: `width:${head.w * PX_PER_CM}px;transform:translate(${dx}px,${dy}px);` + (head.color ? `--kt-tp-two:#${head.color};` : '') })
          return
        }
        const top = inCols ? colY.get(col) ?? base() : base()
        placeOf.set(p, { height: m.height, style: `width:${Math.max(40, w)}px;transform:translate(${x - m.left}px,${top - m.top}px);` })
        if (inCols) colY.set(col, top + m.height + gap)
        else cursor = top + m.height + gap
      })
    }
    // The style that puts every node of the current block at its place.
    let place = ''
    let placeH = 0
    let inBlock = false
    let front = false
    let titleDone = false
    state.doc.forEach((node, pos) => {
      const name = node.type.name
      const text = name === 'raw_latex' ? node.textContent : ''
      if (cls === 'tikzposter') {
        if (name === 'title' || name === 'author') {
          decos.push(Decoration.node(pos, pos + node.nodeSize, { class: `kt-tp-titlebox kt-tp-${name}`, style: vars }))
          if (name === 'author' && !titleDone) {
            titleDone = true
            const inst = /\\institute\s*\{([^}]*)\}/.exec(meta.preamble_extras || '')?.[1]
            decos.push(Decoration.widget(pos + node.nodeSize - 1, () => {
              const el = document.createElement('div')
              el.className = 'kt-tp-institute'
              el.contentEditable = 'false'
              el.innerHTML = inst ? latexToHtml(inst, '#000') : ''
              return el
            }, { key: `tp-inst:${inst}`, side: 1, ignoreSelection: true }))
          }
          return
        }
        if (name === 'raw_latex') {
          if (MARK_RE.test(text)) { hideRaw(pos, node); return }
          const head = parsePosterHead(text)
          if (head) {
            inBlock = true
            const pl = placeOf.get(pos)
            place = pl?.style ?? ''
            placeH = pl?.height ?? 0
            // The block holding the caret (or selected) is drawn over the others.
            const r = atomicRange(state.doc, pos)
            front = !!r && state.selection.from >= pos && state.selection.from < r.to
            const style = vars + place
            // An object, as a box is: its title edited on the bar, × to
            // remove it; never its LaTeX.
            decos.push(Decoration.node(pos, pos + node.nodeSize, { class: 'kt-tp-head' + (place ? ' kt-tp-placed' : '') + (place && front ? ' kt-tp-front' : ''), style }))
            decos.push(Decoration.widget(pos + 1, v => blockBar(v, head, sheet),
              { key: `tp-head:${text}:${sheet.wCm.toFixed(1)}`, side: -1, ignoreSelection: true, stopEvent: () => true }))
            return
          }
          if (/^\s*\}\s*$/.test(text) && inBlock) {
            inBlock = false
            // A placed block takes no room in the flow: the next one starts
            // where it did.
            const out = place ? place + `margin-bottom:calc(${-placeH}px - var(--kt-tp-gap));` : ''
            decos.push(Decoration.node(pos, pos + node.nodeSize, { class: 'kt-tp-foot' + (place ? ' kt-tp-placed' : '') + (place && front ? ' kt-tp-front' : ''), style: vars + out }))
            place = ''
            return
          }
        }
        if (inBlock) {
          const L = ls.layout.blocks.find(b => b.pos === pos)
          decos.push(Decoration.node(pos, pos + node.nodeSize, {
            class: 'kt-tp-body' + (place ? ' kt-tp-placed' : '') + (place && front ? ' kt-tp-front' : ''), style: vars + place + `margin-top:0;padding-top:${L?.gap ?? 0}px;`,
          }))
        }
        return
      }
      // a0poster
      if (name !== 'raw_latex') return
      if (MARK_RE.test(text)) { hideRaw(pos, node); return }
      if (/^\s*\\begin\{center\}/.test(text) && !/\\begin\{tabular\}|\\begin\{tikzpicture\}/.test(text)) {
        if (holds(pos, node)) return
        const first = !titleDone
        titleDone = true
        decos.push(Decoration.node(pos, pos + node.nodeSize, {
          class: 'kt-poster-drawn', ...(first ? { 'data-span': '1', style: 'column-span:all;' } : {}),
        }))
        decos.push(Decoration.widget(pos + 1, () => widget(centerHtml(text), 'kt-poster-center', pos + 1, view),
          { key: `a0-center:${text}`, side: -1 }))
        return
      }
      const table = /\\begin\{tabular\}/.test(text) ? tabularHtml(text) : null
      if (table && !holds(pos, node)) {
        decos.push(Decoration.node(pos, pos + node.nodeSize, { class: 'kt-poster-drawn' }))
        decos.push(Decoration.widget(pos + 1, () => widget(table, 'kt-poster-center', pos + 1, view),
          { key: `a0-table:${text}`, side: -1 }))
      }
    })
    return DecorationSet.create(state.doc, decos)
  }
  // Measures each placed block where the flow puts it (transforms do not
  // move a box's layout position): its title line's top and left from the
  // flow's, and from there to its closing line's foot.
  const measure = (v: EditorView): FreeMeasure[] => {
    const flow = v.dom as HTMLElement
    const fr = flow.getBoundingClientRect()
    const zoom = fr.width / (flow.offsetWidth || 1) || 1
    const shift = (el: HTMLElement) => { const t = getComputedStyle(el).transform; return t && t !== 'none' ? new DOMMatrix(t) : new DOMMatrix() }
    const out: FreeMeasure[] = []
    let head: HTMLElement | null = null
    v.state.doc.forEach((n, p) => {
      if (n.type.name !== 'raw_latex') return
      const h = parsePosterHead(n.textContent)
      if (h) { head = v.nodeDOM(p) as HTMLElement | null; return }
      if (head && /^\s*\}\s*$/.test(n.textContent)) {
        const foot = v.nodeDOM(p) as HTMLElement | null
        if (foot) {
          const hr = head.getBoundingClientRect(), ft = foot.getBoundingClientRect(), m = shift(head)
          out.push({ top: (hr.top - fr.top) / zoom - m.m42, left: (hr.left - fr.left) / zoom - m.m41, height: (ft.bottom - hr.top) / zoom })
        }
        head = null
      }
    })
    return out
  }
  const same = (a: FreeMeasure[], b: FreeMeasure[]) => a.length === b.length && a.every((x, i) => Math.abs(x.top - b[i].top) < 0.5 && Math.abs(x.left - b[i].left) < 0.5 && Math.abs(x.height - b[i].height) < 0.5)
  const measurer = new Plugin<FreeMeasure[]>({
    key: measureKey,
    state: {
      init: () => [],
      apply: (tr, prev) => (tr.getMeta(measureKey) as FreeMeasure[] | undefined) ?? prev,
    },
    view(v) {
      let frame = 0
      const check = () => {
        frame = 0
        const ls = layoutKey.getState(v.state)
        if (!ls || posterClass(ls.meta) !== 'tikzposter') return
        const m = measure(v)
        if (!same(m, measureKey.getState(v.state) ?? [])) v.dispatch(v.state.tr.setMeta(measureKey, m).setMeta('addToHistory', false))
      }
      return {
        update: () => { if (!frame) frame = requestAnimationFrame(check) },
        destroy: () => { if (frame) cancelAnimationFrame(frame) },
      }
    },
  })
  return [new Plugin({
    key: posterKey,
    view(v) {
      viewRef = v
      return { destroy() { viewRef = null } }
    },
    props: {
      decorations: decorate,
      // A block selected (its bar clicked): the arrows move a placed one
      // (half a centimetre, 2 cm with Shift), Delete removes it whole.
      handleKeyDown(v, e) {
        const sel = v.state.selection
        if (!(sel instanceof NodeSelection) || sel.node.type.name !== 'raw_latex') return false
        const head = parsePosterHead(sel.node.textContent)
        if (!head) return false
        if (e.key === 'Delete' || e.key === 'Backspace') {
          const r = atomicRange(v.state.doc, sel.from)
          if (!r) return false
          const tr = v.state.tr.delete(r.from, r.to)
          if (!tr.doc.childCount) tr.insert(0, v.state.schema.nodes.paragraph.create())
          tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(r.from, tr.doc.content.size))))
          v.dispatch(tr.scrollIntoView())
          return true
        }
        const dirs: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
        const d = dirs[e.key]
        if (!d || !head.free || e.metaKey || e.ctrlKey || e.altKey) return false
        const ls = layoutKey.getState(v.state)
        const g = ls?.layout.geometry
        const wCm = g ? g.widthPx / PX_PER_CM : 1e4, hCm = g ? g.heightPx / PX_PER_CM : 1e4
        const step = e.shiftKey ? 2 : SNAP_CM
        const x = Math.max(0, Math.min(wCm - head.w, head.x + d[0] * step))
        const y = Math.max(0, Math.min(hCm - 2, head.y + d[1] * step))
        const at = sel.from
        rewriteHead(v, at, { ...head, x, y })
        v.dispatch(v.state.tr.setSelection(NodeSelection.create(v.state.doc, at)))
        return true
      },
    },
  }), measurer]
}
