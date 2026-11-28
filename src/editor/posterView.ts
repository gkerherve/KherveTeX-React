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
    const start = isFreePoster(doc) ? -1 : raws.findIndex(t => /\\begin\{columns\}/.test(t))
    if (start >= 0) {
      let n = 0
      for (const t of raws.slice(start)) {
        n += (t.match(/\\column\b/g) ?? []).length
        if (/\\end\{columns\}/.test(t)) break
      }
      g.cols = Math.max(1, n)
      g.colsep = TP.colsep
    }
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
  el.title = 'Click to edit its LaTeX'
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
  const $p = view.state.doc.resolve(view.posAtDOM(el, 0))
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
const BLOCK_COLORS: [string, string][] = [['', 'Theme'], ['1F6FB5', 'Blue'], ['00838F', 'Teal'], ['2E7D32', 'Green'], ['E65100', 'Orange'],
  ['C62828', 'Red'], ['AD1457', 'Pink'], ['6A1B9A', 'Purple'], ['455A64', 'Slate'], ['212121', 'Black']]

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

function blockBar(view: EditorView, head: PosterHead, sheet: { wCm: number; hCm: number }): HTMLElement {
  const title = head.title
  const el = document.createElement('div')
  el.className = 'kt-tp-head-title' + (head.free ? ' kt-tp-free' : '')
  el.contentEditable = 'false'
  el.title = head.free
    ? 'Poster block: drag the bar to move it, the right-hand handle to widen it; click the title to rename it, the swatch for its colour, × removes it'
    : 'Poster block: click the title to rename it, drag ⋮⋮ to move it, × removes it'
  const text = document.createElement('span')
  text.className = 'kt-tp-head-text'
  text.innerHTML = title.trim() ? latexToHtml(title, '#fff') : '<i>Untitled block</i>'
  text.title = 'Click to rename the block'
  const x = document.createElement('button')
  x.type = 'button'
  x.className = 'kt-widget-close kt-tp-close'
  x.textContent = '×'
  x.title = 'Remove the block and its text'
  const stop = (e: Event) => { e.preventDefault(); e.stopPropagation() }
  const parts: HTMLElement[] = [text, x]
  if (!head.free) {
    const grip = document.createElement('span')
    grip.className = 'kt-tp-grip'
    grip.textContent = '⋮⋮'
    grip.title = 'Drag to move the block'
    grip.addEventListener('mousedown', e => { stop(e); const at = headAt(view, el); if (at >= 0) startMove(view, at) })
    parts.unshift(grip)
  } else {
    // Its colour: a swatch opening the palette.
    const sw = document.createElement('button')
    sw.type = 'button'
    sw.className = 'kt-tp-swatch'
    sw.title = 'The block\'s colour'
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
        b.title = name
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
    size.title = 'Drag to make the block wider or narrower'
    size.addEventListener('mousedown', e => {
      stop(e)
      const at = headAt(view, el)
      if (at < 0) return
      const doms = blockDoms(view, at)
      const flow = view.dom as HTMLElement
      const zoom = flow.getBoundingClientRect().width / (flow.offsetWidth || 1) || 1
      const x0 = e.clientX
      let w = head.w
      const move = (ev: MouseEvent) => {
        w = Math.max(6, Math.min(sheet.wCm - head.x, head.w + (ev.clientX - x0) / zoom / PX_PER_CM))
        for (const d of doms) d.style.width = `${w * PX_PER_CM}px`
      }
      const up = () => {
        window.removeEventListener('mousemove', move, true)
        window.removeEventListener('mouseup', up, true)
        for (const d of doms) d.style.width = ''
        rewriteHead(view, at, { ...head, w: Math.round(w / SNAP_CM) * SNAP_CM })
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
    if (!head.free) { select(); return }
    // Placed freely: the bar drags the block anywhere on the sheet (half-cm steps).
    const doms = blockDoms(view, at)
    const flow = view.dom as HTMLElement
    const zoom = flow.getBoundingClientRect().width / (flow.offsetWidth || 1) || 1
    const sx = e.clientX, sy = e.clientY
    let dx = 0, dy = 0, moved = false
    document.body.classList.add('kt-moving')
    const move = (ev: MouseEvent) => {
      dx = (ev.clientX - sx) / zoom
      dy = (ev.clientY - sy) / zoom
      if (Math.abs(dx) + Math.abs(dy) > 3) moved = true
      for (const d of doms) d.style.translate = `${dx}px ${dy}px`
    }
    const up = () => {
      window.removeEventListener('mousemove', move, true)
      window.removeEventListener('mouseup', up, true)
      document.body.classList.remove('kt-moving')
      for (const d of doms) d.style.translate = ''
      if (!moved) { select(); return }
      const snap = (v: number) => Math.round(v / SNAP_CM) * SNAP_CM
      const nx = Math.max(0, Math.min(sheet.wCm - head.w, snap(head.x + dx / PX_PER_CM)))
      const ny = Math.max(0, Math.min(sheet.hCm - 2, snap(head.y + dy / PX_PER_CM)))
      rewriteHead(view, at, { ...head, x: nx, y: ny })
    }
    window.addEventListener('mousemove', move, true)
    window.addEventListener('mouseup', up, true)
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
  text.addEventListener('mousedown', e => {
    stop(e)
    const input = document.createElement('input')
    input.className = 'kt-tp-head-input'
    input.value = title
    input.setAttribute('aria-label', 'Block title')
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
    const sheet = { wCm: g.widthPx / PX_PER_CM, hCm: g.heightPx / PX_PER_CM }
    const measures = measureKey.getState(state) ?? []
    let freeIndex = -1
    // The style that puts every node of the current free block at its place.
    let place = ''
    let inBlock = false
    let columnsDone = false
    let breakNext = false
    let seenColumn = false
    let titleDone = false
    state.doc.forEach((node, pos) => {
      const name = node.type.name
      const text = name === 'raw_latex' ? node.textContent : ''
      const span = columnsDone ? 'column-span:all;' : ''
      const brk = breakNext ? 'break-before:column;' : ''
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
          if (/\\end\{columns\}/.test(text)) columnsDone = true
          if (/\\column\b/.test(text)) {
            if (seenColumn) breakNext = true
            seenColumn = true
          }
          if (MARK_RE.test(text)) { hideRaw(pos, node); return }
          const head = parsePosterHead(text)
          if (head) {
            inBlock = true
            place = ''
            if (head.free) {
              // Drawn at x, y on the sheet, its width; moved there from
              // where it stands in the flow (its measure), in its colour.
              freeIndex += 1
              const m = measures[freeIndex]
              const dx = head.x * PX_PER_CM - g.leftPx - (m?.left ?? 0)
              const dy = head.y * PX_PER_CM - g.topPx - (m?.top ?? 0)
              place = `width:${head.w * PX_PER_CM}px;transform:translate(${dx}px,${dy}px);`
                + (head.color ? `--kt-tp-two:#${head.color};` : '')
            }
            const style = vars + (head.free ? '' : brk + span) + place
            breakNext = false
            // An object, as a box is: its title edited on the bar, × to
            // remove it; never its LaTeX.
            decos.push(Decoration.node(pos, pos + node.nodeSize, { class: 'kt-tp-head' + (head.free ? ' kt-tp-placed' : ''), style }))
            decos.push(Decoration.widget(pos + 1, v => blockBar(v, head, sheet),
              { key: `tp-head:${text}:${sheet.wCm.toFixed(1)}`, side: -1, ignoreSelection: true, stopEvent: () => true }))
            return
          }
          if (/^\s*\}\s*$/.test(text) && inBlock) {
            inBlock = false
            // A placed block takes no room in the flow: the next one starts
            // where it did.
            const m = place ? measures[freeIndex] : undefined
            const out = place ? place + (m ? `margin-bottom:calc(${-m.height}px - var(--kt-tp-gap));` : '') : span
            decos.push(Decoration.node(pos, pos + node.nodeSize, { class: 'kt-tp-foot' + (place ? ' kt-tp-placed' : ''), style: vars + out }))
            place = ''
            return
          }
        }
        if (inBlock) {
          const L = ls.layout.blocks.find(b => b.pos === pos)
          decos.push(Decoration.node(pos, pos + node.nodeSize, {
            class: 'kt-tp-body' + (place ? ' kt-tp-placed' : ''), style: vars + (place || span) + `margin-top:0;padding-top:${L?.gap ?? 0}px;`,
          }))
        } else if (span || brk) {
          decos.push(Decoration.node(pos, pos + node.nodeSize, { style: span + brk }))
          breakNext = false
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
      if (h?.free) { head = v.nodeDOM(p) as HTMLElement | null; return }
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
        if (!isFreePoster(v.state.doc)) return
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
    props: { decorations: decorate },
  }), measurer]
}
