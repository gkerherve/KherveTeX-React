// How the editor draws what is not plain text: typeset equations, figure
// frames, tables with LaTeX's rules, citations and references as the PDF
// numbers them, footnotes, raw LaTeX. The looks follow editor.py's char
// and block formats (_link_format, _citation_format, _figure_block_format...).
import { parseDropCap, parseIcon, parseMarginNote } from '../core/widgets.ts'
import { parseMenuKeys, type MenuKeys } from '../core/menuKeys.ts'
import { dropCapElement, iconElement, marginNoteElement } from './widgetView.ts'
import { FANCY_RULE_GREY, parseFancy, tint } from '../core/fancyTable.ts'
import { autoTableAlignment, tableIsLong } from '../core/serializer.ts'
import type { Node as PMNode } from 'prosemirror-model'
import type { EditorView, NodeView, ViewMutationRecord } from 'prosemirror-view'
import { Plugin, TextSelection } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'
import { placementButton } from './placement.ts'
import { inlineInto } from './rawLook.ts'
import type { Inline, PictureLook } from '../core/model.ts'
import { renderMath } from '../math/render.ts'
import { captionHtml, cellDisplayText, cellLook, cellPictures } from './convert.ts'
import type { ReferenceResolver } from '../core/references.ts'
import { inlineRawLook, lengthEm } from './inlineRawLook.ts'
import { t } from '../i18n/index.ts'

export interface ViewHost {
  resolver(): ReferenceResolver
  bodyPx(): number
  textWidthPx(): number
  resolveImage(path: string): string | null
  onMathDoubleClick(pos: number, display: boolean): void
  onFigureDoubleClick(pos: number): void
  // A double-click on a figure's caption (or label): edit them.
  onCaptionDoubleClick(pos: number): void
  // A picture resized with its handles: its new LaTeX width.
  onFigureResized(pos: number, width: string): void
  onFootnoteDoubleClick(pos: number): void
}

function inlinePlain(nodes: Inline[]): string {
  return nodes.map(n => n.type === 'Text' ? n.text : 'children' in n ? inlinePlain(n.children) : '').join('')
}

function mathEl(latex: string, display: boolean, fontPx: number): HTMLElement {
  const span = document.createElement('span')
  span.className = display ? 'kt-math-svg kt-math-display' : 'kt-math-svg'
  try {
    const r = renderMath(latex, { display, fontPx })
    span.innerHTML = r.svg
    const svg = span.firstElementChild as HTMLElement | null
    if (svg) { svg.style.width = `${r.width}px`; svg.style.height = `${r.height}px` }
    span.style.width = `${r.width}px`
    span.style.height = `${r.height}px`
    // The equation's baseline on the line's.
    if (!display) span.style.verticalAlign = `${-(r.height - r.baseline)}px`
  } catch {
    span.textContent = latex
    span.classList.add('kt-math-source')
  }
  return span
}

class MathInlineView implements NodeView {
  dom: HTMLElement
  private node: PMNode
  private host: ViewHost
  constructor(node: PMNode, host: ViewHost, view: EditorView, getPos: () => number | undefined) {
    this.node = node
    this.host = host
    this.dom = document.createElement('span')
    this.dom.className = 'kt-math-inline'
    this.render()
    this.dom.addEventListener('dblclick', e => {
      e.preventDefault()
      const p = getPos()
      if (p !== undefined) host.onMathDoubleClick(p, false)
      void view
    })
  }
  private render() {
    this.dom.replaceChildren(mathEl(this.node.attrs.latex, false, this.host.bodyPx()))
    this.dom.title = this.node.attrs.latex
  }
  update(node: PMNode) {
    if (node.type !== this.node.type) return false
    if (node.attrs.latex !== this.node.attrs.latex) { this.node = node; this.render() }
    this.node = node
    return true
  }
  ignoreMutation() { return true }
  stopEvent() { return false }
}

// The equation number comes from the layout decoration (data-eqno) and
// is drawn right-aligned, centred on the equation (editor.css).
class MathBlockView implements NodeView {
  dom: HTMLElement
  private shown = ''
  private node: PMNode
  private host: ViewHost
  private math: HTMLElement
  private num: HTMLButtonElement
  constructor(node: PMNode, host: ViewHost, getPos: () => number | undefined, view: EditorView) {
    this.node = node
    this.host = host
    this.dom = document.createElement('div')
    this.dom.className = 'kt-block kt-math-block'
    this.math = document.createElement('div')
    this.math.className = 'kt-math-body'
    // As an element's: a grip in the margin to move it, × to remove it,
    // and (1) to number it or not, shown on hover.
    const grip = document.createElement('span')
    grip.className = 'kt-eq-grip'
    grip.textContent = '⋮⋮'
    grip.title = t('Drag to move the equation')
    this.num = document.createElement('button')
    this.num.type = 'button'
    this.num.className = 'kt-eq-num'
    this.num.textContent = '(1)'
    const x = document.createElement('button')
    x.type = 'button'
    x.className = 'kt-widget-close kt-eq-close'
    x.textContent = '\u00d7'
    x.title = t('Remove the equation (Undo brings it back)')
    for (const h of [grip, this.num, x]) h.contentEditable = 'false'
    this.dom.append(this.math, grip, this.num, x)
    const at = (fn: (p: number) => void) => (e: Event) => { e.preventDefault(); e.stopPropagation(); const p = getPos(); if (p !== undefined) fn(p) }
    grip.addEventListener('mousedown', at(p => view.dom.dispatchEvent(new CustomEvent('kt-move-start', { detail: { pos: p } }))))
    x.addEventListener('mousedown', at(p => {
      const st = view.state
      const tr = st.tr.delete(p, p + this.node.nodeSize)
      if (!tr.doc.childCount) tr.insert(0, st.schema.nodes.paragraph.create())
      tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(p, tr.doc.content.size))))
      view.dispatch(tr.scrollIntoView())
      view.focus()
    }))
    this.num.addEventListener('mousedown', at(p => {
      view.dispatch(view.state.tr.setNodeMarkup(p, null, { ...this.node.attrs, numbered: !this.node.attrs.numbered }))
      view.focus()
    }))
    this.render()
    this.dom.addEventListener('dblclick', e => {
      if ((e.target as HTMLElement).closest('.kt-eq-grip, .kt-eq-num, .kt-eq-close')) return
      e.preventDefault()
      const p = getPos()
      if (p !== undefined) host.onMathDoubleClick(p, true)
    })
  }
  render() {
    const on = !!this.node.attrs.numbered
    this.num.classList.toggle('on', on)
    this.num.title = on ? t('Numbered: click for no number') : t('Not numbered: click to number it')
    const key = `${this.node.attrs.latex}|${this.host.bodyPx()}`
    if (key === this.shown) return
    this.math.replaceChildren(mathEl(this.node.attrs.latex, true, this.host.bodyPx()))
    this.math.title = this.node.attrs.latex
    this.shown = key
  }
  update(node: PMNode) {
    if (node.type !== this.node.type) return false
    this.node = node
    this.render()
    return true
  }
  ignoreMutation() { return true }
}

// Word's eight sizing handles: corners and side midpoints. The picture
// keeps its aspect ratio (LaTeX sets only its width), so any handle scales
// the whole image (paged_edit.py _HANDLE_CURSORS).
const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

// The width a handle dragged by (dx, dy) gives a picture w0 x h0 on screen,
// kept between 24 px and the text width (mouseMoveEvent).
export function resizedWidth(handle: string, w0: number, h0: number, dx: number, dy: number,
  limit: number): number {
  let w: number
  if (handle.includes('e')) w = w0 + dx
  else if (handle.includes('w')) w = w0 - dx
  else if (h0) w = w0 * (h0 + (handle === 's' ? dy : -dy)) / h0
  else w = w0
  return Math.max(24, Math.min(Math.max(40, limit), w))
}

// The LaTeX width of a picture `w` px wide in a text `textW` px wide, as
// _on_image_resized records it ("0.53\textwidth").
export function widthSpec(w: number, textW: number): string {
  const frac = textW > 0 ? Math.max(0.05, Math.min(1, w / textW)) : 0.8
  return `${frac.toFixed(2)}\\textwidth`
}

// Word's crop: the share of the whole picture cut off each side
// [left, top, right, bottom] when a crop handle is dragged by (dx, dy),
// also shares of the whole picture. Never below 0, and at least 5 % kept.
export type Crop = [number, number, number, number]
export function croppedEdges(handle: string, c0: Crop, dx: number, dy: number): Crop {
  let [l, t0, r, b] = c0
  const KEEP = 0.05
  if (handle.includes('w')) l = Math.min(Math.max(0, l + dx), 1 - r - KEEP)
  if (handle.includes('e')) r = Math.min(Math.max(0, r - dx), 1 - l - KEEP)
  if (handle.includes('n')) t0 = Math.min(Math.max(0, t0 + dy), 1 - b - KEEP)
  if (handle.includes('s')) b = Math.min(Math.max(0, b - dy), 1 - t0 - KEEP)
  return [l, t0, r, b]
}

// The figure views by their element, for Crop (the Figure tab and the
// right-click menu) to reach the selected one.
const figureViews = new WeakMap<HTMLElement, FigureView>()

// Crop with the mouse, as Word does: the whole picture shown, what is cut
// off dimmed, black crop handles on the part kept. Enter or a click
// elsewhere crops; Esc leaves it as it was. Crop again also crops.
// False when the figure has no single picture to crop.
export function toggleFigureCrop(view: EditorView, pos: number): boolean {
  const dom = view.nodeDOM(pos) as HTMLElement | null
  const fv = dom ? figureViews.get(dom) : undefined
  return fv ? fv.toggleCrop() : false
}

// A picture as the Picture tab left it (core PictureLook): what LaTeX
// draws with adjustbox's trim and angle, \reflectbox and \fcolorbox.
const lookDrawn = (look: PictureLook | null | undefined): boolean =>
  !!look && (!!look.rotate || !!look.flip || !!look.border || !!look.crop?.some(v => v > 0))

function styledPicture(src: string, look: PictureLook, widthPx: number, onError: () => void): HTMLElement {
  const box = document.createElement('span')
  box.className = 'kt-pic-box'
  box.style.width = `${widthPx}px`
  const clip = document.createElement('span')
  clip.className = 'kt-pic-clip'
  const im = document.createElement('img')
  im.draggable = false
  im.onerror = onError
  const [l, t0, r, b] = look.crop ?? [0, 0, 0, 0]
  const rot = ((look.rotate ?? 0) % 360 + 360) % 360
  im.onload = () => {
    const nw = im.naturalWidth || 1, nh = im.naturalHeight || 1
    const cw = nw * Math.max(0.05, 1 - l - r), ch = nh * Math.max(0.05, 1 - t0 - b)
    // Turned by any angle: the box LaTeX makes round the turned picture,
    // sized to the figure's width.
    const a = rot * Math.PI / 180, cos = Math.abs(Math.cos(a)), sin = Math.abs(Math.sin(a))
    const s = widthPx / (cw * cos + ch * sin)
    const H = (cw * sin + ch * cos) * s
    box.style.height = `${H}px`
    Object.assign(clip.style, { width: `${cw * s}px`, height: `${ch * s}px`, left: `${(widthPx - cw * s) / 2}px`, top: `${(H - ch * s) / 2}px`,
      transform: `scale(${look.flip === 'h' ? -1 : 1}, ${look.flip === 'v' ? -1 : 1}) rotate(${rot}deg)` })
    Object.assign(im.style, { width: `${nw * s}px`, left: `${-l * nw * s}px`, top: `${-t0 * nh * s}px` })
  }
  im.src = src
  if (look.border) box.style.boxShadow = `0 0 0 ${look.border * 96 / 72.27}px #${/^#?[0-9a-fA-F]{6}$/.test(look.border_color ?? '') ? look.border_color!.replace('#', '') : '000000'}`
  clip.appendChild(im)
  box.appendChild(clip)
  return box
}

class FigureView implements NodeView {
  dom: HTMLElement
  private node: PMNode
  private host: ViewHost
  private getPos: () => number | undefined
  private view: EditorView
  constructor(node: PMNode, host: ViewHost, getPos: () => number | undefined, view: EditorView) {
    this.node = node
    this.host = host
    this.getPos = getPos
    this.view = view
    this.dom = document.createElement('div')
    this.dom.className = 'kt-block kt-figure'
    figureViews.set(this.dom, this)
    this.render()
    this.dom.addEventListener('dblclick', e => {
      e.preventDefault()
      const p = getPos()
      if (p === undefined) return
      const onCaption = (e.target as HTMLElement | null)?.closest?.('.kt-figure-caption, .kt-figure-label')
      if (onCaption) host.onCaptionDoubleClick(p)
      else host.onFigureDoubleClick(p)
    })
  }
  private shown = ''
  render() {
    // Being cropped: the crop's own drawing stays until it ends.
    if (this.crop) return
    const a = this.node.attrs
    const src = this.host.resolveImage(a.path)
    // Every image that finishes loading, and every reference refresh,
    // re-renders all atoms. Rebuilding an unchanged figure made a new
    // <img> each time, which the browser decodes again: a thesis with 76
    // figures created ~3000 of them on opening and kept the CPU busy for
    // minutes. Redraw only when what the figure shows has changed.
    // The text width only with an image: a figure built while the editor
    // view itself is still being made has none yet, and asking crashed.
    const extra: { path: string; height?: string; width?: string }[] = a.extra ?? []
    const key = [src ?? '', a.path, a.width, a.height, JSON.stringify(extra), JSON.stringify(a.look ?? null), a.caption, a.label, a.align, a.placement,
      src ? this.host.textWidthPx() : 0].join('\n')
    if (key === this.shown) return
    this.shown = key
    this.dom.dataset.align = a.align || 'center'
    const rows: HTMLElement[] = []
    const img = document.createElement('div')
    img.className = 'kt-figure-row kt-figure-image'
    const missing = (text: string) => {
      const s = document.createElement('span')
      s.className = 'kt-figure-missing'
      s.textContent = text
      img.replaceChildren(s)
    }
    if (extra.length > 0) {
      // Several pictures in one row, each at its own height.
      const row = document.createElement('span')
      row.className = 'kt-figure-pics'
      const pics = [{ path: a.path, height: a.height as string, width: a.width as string }, ...extra]
      for (const p of pics) {
        const s = this.host.resolveImage(p.path)
        const im = document.createElement('img')
        im.draggable = false
        if (s) im.src = s
        else im.alt = `[${t('Image: {0}', p.path)}]`
        if (p.height) im.style.height = `${lengthPx(p.height)}px`
        else im.style.width = `${figureWidthPx(p.width || '0.3\\textwidth', this.host.textWidthPx())}px`
        row.appendChild(im)
      }
      img.appendChild(row)
    } else if (src && lookDrawn(a.look)) {
      // Cropped, turned, flipped or framed (the Picture tab): drawn as
      // LaTeX does - the crop, then the turn, sized to the figure's width.
      const frame = document.createElement('span')
      frame.className = 'kt-figure-frame'
      frame.appendChild(styledPicture(src, a.look as PictureLook, figureWidthPx(a.width, this.host.textWidthPx()), () => missing(`[${t('Image not found: {0}', a.path)}]`)))
      for (const h of HANDLES) {
        const d = document.createElement('span')
        d.className = 'kt-handle'
        d.dataset.h = h
        d.addEventListener('pointerdown', e => this.startResize(e, h, frame.firstElementChild as HTMLElement))
        frame.appendChild(d)
      }
      img.appendChild(frame)
    } else if (src) {
      const im = document.createElement('img')
      im.src = src
      im.draggable = false
      im.style.width = `${figureWidthPx(a.width, this.host.textWidthPx())}px`
      im.onerror = () => missing(`[${t('Image not found: {0}', a.path)}]`)
      const frame = document.createElement('span')
      frame.className = 'kt-figure-frame'
      frame.appendChild(im)
      for (const h of HANDLES) {
        const d = document.createElement('span')
        d.className = 'kt-handle'
        d.dataset.h = h
        d.addEventListener('pointerdown', e => this.startResize(e, h, im))
        frame.appendChild(d)
      }
      img.appendChild(frame)
    } else {
      missing(`[${t('Image: {0}', a.path)}]`)
    }
    rows.push(img)
    if (a.caption) {
      const cap = document.createElement('div')
      cap.className = 'kt-figure-row kt-figure-caption'
      // "Figure 4.2:" as the PDF prints it: the number comes from the
      // layout (--kt-floatno on the figure), as the figures are counted.
      // The word itself from the document's language (--kt-figword, set
      // with the page's geometry).
      cap.innerHTML = `<span class="kt-fig-word"></span>: ${captionHtml(a.caption)}`
      rows.push(cap)
    }
    if (a.label) {
      const lab = document.createElement('div')
      lab.className = 'kt-figure-row kt-figure-label'
      lab.textContent = t('Label: {0}', a.label)
      rows.push(lab)
    }
    this.dom.replaceChildren(...rows, placementButton(this.node, this.view, this.getPos))
  }
  // Drag a handle: the picture follows the mouse, its share of the text
  // width shown; on release the width goes into the document.
  private startResize(e: PointerEvent, handle: string, im: HTMLElement) {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    const tgt = e.currentTarget as HTMLElement
    tgt.setPointerCapture(e.pointerId)
    // The page is drawn scaled (the zoom): mouse moves are in screen px.
    const scale = im.getBoundingClientRect().width / (im.offsetWidth || 1) || 1
    const w0 = im.offsetWidth
    const h0 = im.offsetHeight
    const textW = this.host.textWidthPx()
    const x0 = e.clientX
    const y0 = e.clientY
    const tip = document.createElement('span')
    tip.className = 'kt-size-tip'
    im.parentElement?.appendChild(tip)
    this.dom.classList.add('kt-resizing')
    let w = w0
    const move = (ev: PointerEvent) => {
      w = resizedWidth(handle, w0, h0, (ev.clientX - x0) / scale, (ev.clientY - y0) / scale, textW)
      im.style.width = `${w}px`
      tip.textContent = t('{0}% of the text width', Math.round(w / textW * 100))
    }
    const up = () => {
      tgt.removeEventListener('pointermove', move)
      tgt.removeEventListener('pointerup', up)
      tgt.removeEventListener('pointercancel', up)
      tip.remove()
      this.dom.classList.remove('kt-resizing')
      const pos = this.getPos()
      if (pos !== undefined && Math.abs(w - w0) >= 1) this.host.onFigureResized(pos, widthSpec(w, textW))
    }
    tgt.addEventListener('pointermove', move)
    tgt.addEventListener('pointerup', up)
    tgt.addEventListener('pointercancel', up)
  }
  // ---- Crop with the mouse ----
  private crop: { c: Crop; W: number; textW: number; end: () => void } | null = null
  private cropEnded = 0
  toggleCrop(): boolean {
    if (this.crop) { this.finishCrop(true); return true }
    // The click on Crop that ended a crop (a click elsewhere) is not a new one.
    if (Date.now() - this.cropEnded < 400) return true
    const a = this.node.attrs
    const src = this.host.resolveImage(a.path)
    if (!src || (a.extra ?? []).length) return false
    const c0: Crop = [...((a.look as PictureLook | null)?.crop ?? [0, 0, 0, 0])] as Crop
    const textW = this.host.textWidthPx()
    // The whole picture at the scale the kept part is shown at.
    const W = figureWidthPx(a.width, textW) / Math.max(0.05, 1 - c0[0] - c0[2])
    const row = this.dom.querySelector('.kt-figure-image') as HTMLElement | null
    if (!row) return false
    const stage = document.createElement('span')
    stage.className = 'kt-crop-stage'
    const ghost = document.createElement('img')
    ghost.draggable = false
    ghost.src = src
    ghost.style.width = `${W}px`
    const win = document.createElement('span')
    win.className = 'kt-crop-win'
    const clip = document.createElement('span')
    clip.className = 'kt-crop-clip'
    const inner = document.createElement('img')
    inner.draggable = false
    inner.src = src
    inner.style.width = `${W}px`
    clip.appendChild(inner)
    win.appendChild(clip)
    const tip = document.createElement('span')
    tip.className = 'kt-size-tip'
    const pctOf = (v: number) => Math.round(v * 100)
    const lay = (c: Crop) => {
      const H = ghost.offsetHeight || W * 0.75
      Object.assign(win.style, { left: `${c[0] * W}px`, top: `${c[1] * H}px`, width: `${(1 - c[0] - c[2]) * W}px`, height: `${(1 - c[1] - c[3]) * H}px` })
      Object.assign(inner.style, { left: `${-c[0] * W}px`, top: `${-c[1] * H}px` })
      tip.textContent = t('Cut off: left {0}%, top {1}%, right {2}%, bottom {3}%', pctOf(c[0]), pctOf(c[1]), pctOf(c[2]), pctOf(c[3]))
    }
    for (const h of HANDLES) {
      const d = document.createElement('span')
      d.className = 'kt-crop-h'
      d.dataset.h = h
      d.addEventListener('pointerdown', e => {
        if (e.button !== 0 || !this.crop) return
        e.preventDefault()
        e.stopPropagation()
        d.setPointerCapture(e.pointerId)
        // The page is drawn scaled (the zoom): mouse moves are in screen px.
        const scale = stage.getBoundingClientRect().width / (stage.offsetWidth || 1) || 1
        const x0 = e.clientX, y0 = e.clientY
        const start = this.crop.c
        const H = ghost.offsetHeight || 1
        const move = (ev: PointerEvent) => {
          if (!this.crop) return
          this.crop.c = croppedEdges(h, start, (ev.clientX - x0) / scale / W, (ev.clientY - y0) / scale / H)
          lay(this.crop.c)
        }
        const up = () => { d.removeEventListener('pointermove', move); d.removeEventListener('pointerup', up); d.removeEventListener('pointercancel', up) }
        d.addEventListener('pointermove', move)
        d.addEventListener('pointerup', up)
        d.addEventListener('pointercancel', up)
      })
      win.appendChild(d)
    }
    stage.append(ghost, win, tip)
    row.replaceChildren(stage)
    this.dom.classList.add('kt-cropping')
    ghost.onload = () => { if (this.crop) lay(this.crop.c) }
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      this.finishCrop(e.key === 'Enter')
    }
    const down = (e: PointerEvent) => { if (!stage.contains(e.target as Node)) this.finishCrop(true) }
    window.addEventListener('keydown', key, true)
    document.addEventListener('pointerdown', down, true)
    this.crop = { c: c0, W, textW, end: () => { window.removeEventListener('keydown', key, true); document.removeEventListener('pointerdown', down, true) } }
    lay(c0)
    return true
  }
  private finishCrop(apply: boolean) {
    const cr = this.crop
    if (!cr) return
    cr.end()
    this.crop = null
    this.cropEnded = Date.now()
    this.dom.classList.remove('kt-cropping')
    this.shown = ''
    const pos = this.getPos()
    const a = this.node.attrs
    const old: Crop = (a.look as PictureLook | null)?.crop ?? [0, 0, 0, 0]
    const c = cr.c.map(v => Math.round(v * 1000) / 1000) as Crop
    if (!apply || pos === undefined || c.every((v, i) => Math.abs(v - old[i]) < 0.001)) { this.render(); return }
    const look: PictureLook = { ...(a.look ?? {}) }
    if (c.some(v => v > 0)) look.crop = c
    else delete look.crop
    // The picture keeps its scale, as in Word: the kept part as wide as it was shown.
    const width = widthSpec(cr.W * (1 - c[0] - c[2]), cr.textW)
    this.view.dispatch(this.view.state.tr.setNodeMarkup(pos, undefined, { ...a, look: Object.keys(look).length ? look : null, width }))
  }
  update(node: PMNode) {
    if (node.type !== this.node.type) return false
    const changed = node.attrs !== this.node.attrs
    this.node = node
    // Changed under a crop (undo, another window): the crop is dropped.
    if (changed && this.crop) this.finishCrop(false)
    else if (changed) this.render()
    return true
  }
  destroy() { if (this.crop) { this.crop.end(); this.crop = null } }
  ignoreMutation() { return true }
  stopEvent(e: Event) {
    const cl = (e.target as HTMLElement | null)?.classList
    return !!cl && (cl.contains('kt-handle') || cl.contains('kt-crop-h') || (!!this.crop && e.type.startsWith('pointer')))
  }
}

// A LaTeX length (3.4cm, 12mm, 1.5in, 20pt) in CSS pixels; 110 when it
// is not one of those.
export function lengthPx(spec: string): number {
  const m = /^([\d.]+)\s*(cm|mm|in|pt)$/.exec((spec || '').trim())
  if (!m) return 110
  const n = Number(m[1])
  return Math.round(n * ({ cm: 37.8, mm: 3.78, in: 96, pt: 1.333 } as Record<string, number>)[m[2]])
}

// On-screen width of a figure from its LaTeX width (0.6\textwidth, 8cm,
// 3in...), as editor._figure_display_size.
export function figureWidthPx(widthSpec: string, textW: number): number {
  const spec = (widthSpec || '').trim()
  const m = /^([\d.]*)\s*\\(textwidth|linewidth|columnwidth|hsize)/.exec(spec)
  const u = /^([\d.]+)\s*(cm|mm|in|pt|bp|px)$/.exec(spec)
  let w: number
  if (m) w = parseFloat(m[1] || '1') * textW
  else if (u) {
    const per: Record<string, number> = { cm: 96 / 2.54, mm: 96 / 25.4, in: 96, pt: 96 / 72.27, bp: 96 / 72, px: 1 }
    w = parseFloat(u[1]) * per[u[2]]
  } else w = 0.8 * textW
  if (!Number.isFinite(w)) w = 0.8 * textW
  return Math.max(16, Math.min(w, textW))
}

const COL_SPEC_RE = /\||[@!<>]\{(?:[^{}]|\{[^{}]*\})*\}|[pmbw]\{(?:[^{}]|\{[^{}]*\})*\}|[lcrXSs]/g

// Per-column alignment and, for each of the ncols+1 boundaries, whether a
// vertical rule sits there (editor._parse_column_spec).
export function parseColumnSpec(spec: string, ncols: number): [string[], boolean[]] {
  let aligns: string[] = []
  let vrules: boolean[] = [false]
  for (const tok of (spec || '').match(COL_SPEC_RE) ?? []) {
    if (tok === '|') vrules[vrules.length - 1] = true
    else if ('@!<>'.includes(tok[0])) continue
    else { aligns.push(tok[0] === 'c' ? 'c' : tok[0] === 'r' ? 'r' : 'l'); vrules.push(false) }
  }
  aligns = [...aligns, ...Array(ncols).fill('l')].slice(0, ncols)
  vrules = [...vrules, ...Array(ncols + 1).fill(false)].slice(0, ncols + 1)
  return [aligns, vrules]
}

export function columnSpecTokens(spec: string): string[] {
  return (spec || '').match(COL_SPEC_RE) ?? []
}

// A data table drawn the way LaTeX typesets it (editor._apply_table_rules):
// horizontal rules only (plus '|' from the column spec), natural column
// widths, the caption underneath as "Table N: ...". The rules are cell
// decorations (tableCellStyles), never DOM edits ProseMirror would read
// back as typing.
class TableView implements NodeView {
  dom: HTMLElement
  contentDOM: HTMLElement
  private node: PMNode
  private table: HTMLTableElement
  private place: HTMLElement
  private view: EditorView
  private getPos: () => number | undefined
  constructor(node: PMNode, view: EditorView, getPos: () => number | undefined) {
    this.node = node
    this.view = view
    this.getPos = getPos
    this.dom = document.createElement('div')
    this.dom.className = 'kt-block kt-table-wrap'
    this.table = document.createElement('table')
    this.table.className = 'kt-table'
    this.contentDOM = document.createElement('tbody')
    this.table.appendChild(this.contentDOM)
    this.dom.appendChild(this.table)
    this.place = placementButton(node, view, getPos)
    this.dom.appendChild(this.place)
    this.handles = this.tableHandles()
    this.dom.append(...this.handles)
    this.size()
  }
  // As an element's: a grip in the margin to drag the table elsewhere
  // (blockMover.ts) and a × to remove it (Undo brings it back), shown on
  // hover with a light frame.
  private handles: HTMLElement[]
  private tableHandles(): HTMLElement[] {
    const grip = document.createElement('span')
    grip.className = 'kt-tbl-grip'
    grip.contentEditable = 'false'
    grip.textContent = '⋮⋮'
    grip.title = t('Drag to move the table')
    const x = document.createElement('button')
    x.type = 'button'
    x.className = 'kt-widget-close kt-tbl-close'
    x.contentEditable = 'false'
    x.textContent = '\u00d7'
    x.title = t('Remove the table (Undo brings it back)')
    grip.addEventListener('mousedown', e => {
      e.preventDefault(); e.stopPropagation()
      const pos = this.getPos()
      if (pos !== undefined) this.view.dom.dispatchEvent(new CustomEvent('kt-move-start', { detail: { pos } }))
    })
    x.addEventListener('mousedown', e => {
      e.preventDefault(); e.stopPropagation()
      const pos = this.getPos()
      if (pos === undefined) return
      const st = this.view.state
      const tr = st.tr.delete(pos, pos + this.node.nodeSize)
      if (!tr.doc.childCount) tr.insert(0, st.schema.nodes.paragraph.create())
      tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(pos, tr.doc.content.size))))
      this.view.dispatch(tr.scrollIntoView())
      this.view.focus()
    })
    return [grip, x]
  }
  // The placement button and the handles are not the table's content.
  ignoreMutation(m: ViewMutationRecord) { return this.place.contains(m.target as Node) || this.handles.some(h => h.contains(m.target as Node)) }
  // Columns with LaTeX widths (m{0.36\textwidth}) take that share of the
  // text width, as the PDF does; the cells' share is set by tableCellStyles.
  private size() {
    const spec = tableSpec(this.node)
    const fr = columnFractions(spec)
    const total = fr.reduce((a: number, b) => a + (b ?? 0), 0)
    const fixed = fr.length > 0 && fr.every((f) => f !== null)
    // p{0.3\textwidth} is the text's width, the \tabcolsep beside it;
    // p{\dimexpr0.3\linewidth-2\tabcolsep} is the whole column.
    const padded = spec.includes('\\dimexpr')
    this.table.style.width = fixed ? `${Math.min(100, total * 100 + (padded ? 0 : fr.length * 2))}%` : ''
    this.table.style.tableLayout = fixed ? 'fixed' : ''
    // Its own text size (Font size on a selection holding the table).
    const pt = this.node.attrs.font_size
    this.table.style.fontSize = pt ? `calc(1em * ${pt} / var(--kt-body-pt, 12))` : ''
  }
  update(node: PMNode) {
    if (node.type !== this.node.type) return false
    // With no column spec the widths follow the cells' text (tableSpec).
    const spec = node.attrs.alignment !== this.node.attrs.alignment || node.attrs.font_size !== this.node.attrs.font_size
      || (!node.attrs.alignment && tableSpec(node) !== tableSpec(this.node))
    if (node.attrs.placement !== this.node.attrs.placement) {
      const b = placementButton(node, this.view, this.getPos)
      this.place.replaceWith(b)
      this.place = b
    }
    this.node = node
    if (spec) this.size()
    return true
  }
}

// A table's column spec: its own, or the one its LaTeX gets when it has
// none (l columns, or p{} shares of the line for long text).
export function tableSpec(node: PMNode): string {
  if (node.attrs.alignment) return node.attrs.alignment
  let ncols = 0
  node.firstChild?.forEach(c => { ncols += c.attrs.colspan })
  return autoTableAlignment(tableRowsText(node), ncols)
}

// The cells' LaTeX, row by row, as the model's table holds it.
function tableRowsText(node: PMNode): string[][] {
  const rows: string[][] = []
  node.forEach(r => { const cells: string[] = []; r.forEach(c => cells.push(c.attrs.raw ?? c.textContent)); rows.push(cells) })
  return rows
}

// The table breaks across pages in the PDF (a longtable: a repeated
// header, a form's set widths, pictures in its cells, or too long for a
// page); any other is a tabular, kept whole on one page.
export function tableBreaks(node: PMNode): boolean {
  if (node.childCount <= 1) return false
  if (node.attrs.repeat_header || String(node.attrs.alignment || '').includes('\\dimexpr')) return true
  const rows = tableRowsText(node)
  return rows.some(r => r.some(c => c.includes('\\includegraphics'))) || tableIsLong(rows)
}

// Each column's width as a share of the text width, from p/m/b{0.36\textwidth}
// in the column spec; null for a natural-width column (l, c, r, 3cm).
export function columnFractions(spec: string): (number | null)[] {
  const out: (number | null)[] = []
  for (const tok of (spec || '').match(COL_SPEC_RE) ?? []) {
    if (tok === '|' || '@!<>'.includes(tok[0])) continue
    const m = /^[pmb]\{\s*([\d.]*)\s*\\(?:textwidth|linewidth|columnwidth|hsize)\s*\}$/.exec(tok)
    // A Word form's column: p{\dimexpr<share>\linewidth-2\tabcolsep\relax}.
    const d = /^[pmb]\{\\dimexpr\s*([\d.]+)\\(?:textwidth|linewidth)\b/.exec(tok)
    out.push(m ? parseFloat(m[1] || '1') : d ? parseFloat(d[1]) : null)
  }
  return out
}

// The maths of a cell's LaTeX ($...$ not escaped), if it has any.
const CELL_MATH_RE = /(?<!\\)\$((?:\\.|[^$\\])+)\$/g
export function cellHasMath(raw: string): boolean {
  CELL_MATH_RE.lastIndex = 0
  return CELL_MATH_RE.test(raw)
}

// A table cell: its text, editable, under a strip with the cell's pictures
// (\includegraphics in its LaTeX), drawn at the cell's width. A cell whose
// LaTeX holds maths ($\beta$, µmol h$^{-1}$) shows it as the PDF prints it
// until the caret goes into it; its LaTeX is then there to edit.
class TableCellView implements NodeView {
  dom: HTMLElement
  contentDOM: HTMLElement
  private pics: HTMLElement
  private look: HTMLElement
  private shown = ''
  private looked = ''
  private node: PMNode
  private host: ViewHost
  constructor(node: PMNode, host: ViewHost, view?: EditorView, getPos?: () => number | undefined) {
    this.node = node
    this.host = host
    this.dom = document.createElement('td')
    this.pics = document.createElement('div')
    this.pics.className = 'kt-cell-pics'
    this.pics.contentEditable = 'false'
    this.look = document.createElement('div')
    this.look.className = 'kt-cell-look'
    this.look.contentEditable = 'false'
    // A click on the drawn maths: the caret into the cell, to edit it.
    this.look.addEventListener('mousedown', e => {
      const p = getPos?.()
      if (!view || p === undefined) return
      e.preventDefault()
      const end = p + this.node.nodeSize - 1
      view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, end)))
      view.focus()
    })
    this.contentDOM = document.createElement('div')
    this.contentDOM.className = 'kt-cell-text'
    this.dom.append(this.pics, this.look, this.contentDOM)
    this.spans()
    this.render()
  }
  // The cell's LaTeX drawn: its text as the page shows it, its maths
  // typeset - while the cell's text is still its LaTeX's (not edited).
  private renderLook() {
    const raw: string = this.node.attrs.raw ?? ''
    // Maths, or dashes (-- printed as an en dash).
    const on = (cellHasMath(raw) || /(?<!-)--/.test(raw)) && this.node.textContent.trim() === cellDisplayText(raw)
    const key = on ? `${raw}|${this.host.bodyPx()}` : ''
    this.dom.classList.toggle('kt-has-look', on)
    if (key === this.looked) return
    this.looked = key
    this.look.replaceChildren()
    if (!on) return
    let last = 0
    CELL_MATH_RE.lastIndex = 0
    for (const m of raw.matchAll(CELL_MATH_RE)) {
      const before = cellDisplayText(raw.slice(last, m.index))
      if (before) this.look.append(document.createTextNode((m.index! > last && /\s$/.test(raw.slice(last, m.index)) ? before + ' ' : before)))
      this.look.append(mathEl(m[1], false, this.host.bodyPx()))
      last = m.index! + m[0].length
    }
    const after = cellDisplayText(raw.slice(last))
    if (after) this.look.append(document.createTextNode((/^\s/.test(raw.slice(last)) ? ' ' : '') + after))
    // Its dashes as printed: -- an en dash, --- an em dash.
    for (const n of this.look.childNodes) if (n.nodeType === 3) n.nodeValue = n.nodeValue!.replace(/---/g, '\u2014').replace(/--/g, '\u2013')
  }
  private spans() {
    const a = this.node.attrs
    if (a.colspan !== 1) this.dom.setAttribute('colspan', String(a.colspan)); else this.dom.removeAttribute('colspan')
    if (a.rowspan !== 1) this.dom.setAttribute('rowspan', String(a.rowspan)); else this.dom.removeAttribute('rowspan')
  }
  render() {
    this.renderLook()
    const pics = cellPictures(this.node.attrs.raw ?? '')
    const paths = pics.map((p) => p.path)
    const srcs = paths.map((p) => this.host.resolveImage(p))
    const key = pics.map((p, i) => `${p.cmd}|${srcs[i] ?? ''}`).join('\n')
    if (key === this.shown) return
    this.shown = key
    this.pics.replaceChildren(...paths.map((p, i) => {
      const src = srcs[i]
      if (!src) {
        const miss = document.createElement('div')
        miss.className = 'kt-figure-missing'
        miss.textContent = p.split('/').pop() ?? p
        return miss
      }
      const im = document.createElement('img')
      im.src = src
      im.alt = ''
      im.draggable = false
      // \linewidth fills the cell; any other width is the PDF's.
      const w = pics[i].width
      if (w && !/^[\d.]*\s*\\linewidth$/.test(w)) im.style.width = `${figureWidthPx(w, this.host.textWidthPx())}px`
      return im
    }))
    this.pics.style.display = paths.length ? '' : 'none'
  }
  update(node: PMNode) {
    if (node.type !== this.node.type) return false
    this.node = node
    this.spans()
    this.render()
    return true
  }
  ignoreMutation(m: { type: string; target: Node }) {
    return m.type !== 'selection' && (this.pics.contains(m.target) || this.look.contains(m.target))
  }
}

// The cell the caret is in: its LaTeX shown to edit, not its drawn maths.
export function cellEditPlugin(): Plugin {
  return new Plugin({
    props: {
      decorations(state) {
        const $h = state.selection.$head
        for (let d = $h.depth; d > 0; d--) {
          if ($h.node(d).type.name === 'table_cell') {
            const at = $h.before(d)
            return DecorationSet.create(state.doc, [Decoration.node(at, at + $h.node(d).nodeSize, { class: 'kt-cell-editing' })])
          }
        }
        return DecorationSet.empty
      },
    },
  })
}

// Is all the text of a cell's LaTeX inside \<cmd>{...}?
function allIn(raw: string, cmd: string): boolean {
  if (!raw.includes(`\\${cmd}{`)) return false
  let s = raw
  const re = new RegExp(`\\\\${cmd}\\{[^{}]*\\}`, 'g')
  for (let prev = ''; prev !== s;) {
    prev = s
    s = s.replace(re, '').replace(/\\textcolor\[HTML\]\{[0-9A-Fa-f]{6}\}\{([^{}]*)\}/g, '$1')
  }
  return !cellDisplayText(s).replace(/[\s~]/g, '')
}

// Each cell's borders, alignment, shading and weight, in document order.
export function tableCellStyles(node: PMNode): { offset: number; style: string }[] {
  const out: { offset: number; style: string }[] = []
  const a = node.attrs
  const style: string = a.style || ''
  const booktabs = style === 'booktabs' || style === 'striped'
  const fancy = parseFancy(style)
  const header = !!a.header
  const nrows = node.childCount
  let ncols = 0
  node.firstChild?.forEach(c => { ncols += c.attrs.colspan })
  const last = nrows - 1
  let [aligns, vrules] = parseColumnSpec(a.alignment || '', ncols)
  // No spec: the one the LaTeX gets (l columns, or p{} for long text).
  const spec: string = tableSpec(node)
  const colTokens = spec.match(COL_SPEC_RE)?.filter((t: string) => t !== '|' && !'@!<>'.includes(t[0])) ?? []
  const fr = columnFractions(spec)
  const fixed = fr.length === ncols && fr.every((f) => f !== null)
  const frTotal = fixed ? fr.reduce((x: number, y) => x + y!, 0) || 1 : 1
  if (style === 'grid') vrules = Array(ncols + 1).fill(true)
  let heavy = booktabs ? 1.4 : 0.8
  let thin = 0.8
  if (style === 'plain') heavy = thin = 0
  const taken: boolean[][] = []
  node.forEach((row, rowOffset, r) => {
    let c = 0
    row.forEach((cell, cellOffset) => {
      taken[r] = taken[r] ?? []
      while (taken[r][c]) c++
      for (let dr = 0; dr < cell.attrs.rowspan; dr++) {
        for (let dc = 0; dc < cell.attrs.colspan; dc++) {
          taken[r + dr] = taken[r + dr] ?? []
          taken[r + dr][c + dc] = true
        }
      }
      const bottomRow = r + cell.attrs.rowspan - 1
      const top = r === 0 ? heavy : 0
      // The rule under the first row only under a header row (as printed).
      const bottom = bottomRow >= last ? heavy : (r === 0 && last > 0 && header ? thin : style === 'grid' ? 0.8 : 0)
      const left = vrules[c] ? 0.8 : 0
      const right = vrules[Math.min(ncols, c + cell.attrs.colspan)] ? 0.8 : 0
      const shade: string | null = cell.attrs.shade
      const bg = shade ? shade : style === 'striped' && r > 0 && r % 2 === 0 ? '#eef3fa' : ''
      const raw: string = cell.attrs.raw ?? ''
      const unedited = cellDisplayText(raw) === cell.textContent.trim()
      const al = aligns[Math.min(c, aligns.length - 1)]
      const tok = colTokens[Math.min(c, colTokens.length - 1)] ?? ''
      let css = `border-top:${top}px solid ${top ? '#000' : 'transparent'};`
        + `border-bottom:${bottom}px solid ${bottom ? '#000' : 'transparent'};`
        + `border-left:${left}px solid ${left ? '#000' : 'transparent'};`
        + `border-right:${right}px solid ${right ? '#000' : 'transparent'};`
        + `text-align:${al === 'c' ? 'center' : al === 'r' ? 'right' : 'left'};`
        // A vertical rule stands beside LaTeX's column, not inside it.
        + (left || right ? `padding-left:${8 - left / 2}px;padding-right:${8 - right / 2}px;` : '')
        + (bg ? `background:${bg};` : '')
        + (tok[0] === 'm' ? 'vertical-align:middle;' : tok[0] === 'b' ? 'vertical-align:bottom;' : '')
        + (fixed && cell.attrs.colspan === 1 ? `width:${(fr[c]! / frTotal) * 100}%;` : '')
        // An l, c or r column never wraps in LaTeX (the table grows wider,
        // into the margin or the next column): nor does it here, so the
        // table is as tall as the PDF's.
        + (cell.attrs.colspan === 1 && /^[lcr]$/.test(tok) ? 'white-space:nowrap;--kt-cell-ws:pre;' : '')
        // Flush-left columns (the ones the table's text set, a form's):
        // LaTeX breaks no word there.
        // Its spaces give a little (TeX closes a line up by a third of a
        // space's shrink rather than set one more line).
        + (!a.alignment || /raggedright/.test(a.alignment) ? `-webkit-hyphens:manual;hyphens:manual;${/^[pmb]/.test(tok) ? 'word-spacing:-0.03em;' : ''}` : '')
        // booktabs leaves room around its rules (\belowrulesep 0.65ex under
        // \toprule and \midrule, \aboverulesep 0.4ex over \midrule and
        // \bottomrule): a tabular's \hline leaves none.
        + (booktabs && !fancy ? `padding-top:${r === 0 || (r === 1 && header) ? 0.28 : 0}em;padding-bottom:${(r === 0 && last > 0 && header) || bottomRow >= last ? 0.17 : 0}em;` : '')
      // Header row bold; unedited cells show their LaTeX's bold / italic.
      // Bold or italic only when all of the cell's text is (a Word form's
      // cell with a bold heading over plain text is not bold).
      if ((r === 0 && header) || (unedited && allIn(raw, 'textbf'))) css += 'font-weight:700;'
      if (unedited && (allIn(raw, 'textit') || allIn(raw, 'emph'))) css += 'font-style:italic;'
      if (unedited) css += cellLook(raw)
      if (fancy) {
        // Fancy styles: the colour's fills and rules win over the lines above.
        const C = '#' + fancy.color
        const head = r === 0 && header && nrows > 1
        const isLast = bottomRow >= last
        let topL = '0px solid transparent', botL = '0px solid transparent'
        if (fancy.kind === 'accent') {
          if (r === 0) topL = `1.6px solid ${C}`
          if (head) botL = `0.8px solid ${C}`
        } else if (fancy.kind === 'header' && !head && !isLast) botL = `0.6px solid #${FANCY_RULE_GREY}`
        if (isLast) botL = `${fancy.kind === 'accent' ? 1.6 : 1.3}px solid ${C}`
        css += `border-top:${topL};border-bottom:${botL};border-left:0;border-right:0;`
        if (head && fancy.kind !== 'accent') css += `background:${C};color:#fff;font-weight:700;`
        else if (head) css += `color:${C};font-weight:700;`
        else if (fancy.kind === 'banded' && r > 0 && r % 2 === 0 && !shade) css += `background:#${tint(fancy.color, 12)};`
      }
      out.push({ offset: 1 + rowOffset + 1 + cellOffset, style: css })
      c += cell.attrs.colspan
    })
  })
  return out
}

class RawFloatView implements NodeView {
  dom: HTMLElement
  private node: PMNode
  constructor(node: PMNode) {
    this.node = node
    this.dom = document.createElement('div')
    this.dom.className = 'kt-block kt-raw-float'
    this.render()
  }
  private render() {
    this.dom.textContent = rawFloatSummary(this.node.attrs.text)
  }
  update(node: PMNode) {
    if (node.type !== this.node.type) return false
    this.node = node
    this.render()
    return true
  }
  ignoreMutation() { return true }
}

// editor._latex_to_display: raw LaTeX simplified to readable text.
export function latexToDisplay(s: string): string {
  return s.replace(/\\textit\{([^}]*)\}/g, '$1').replace(/\\textbf\{([^}]*)\}/g, '$1')
    .replace(/\\textsc\{([^}]*)\}/g, '$1').replace(/\\emph\{([^}]*)\}/g, '$1')
    .replace(/\\text\{([^}]*)\}/g, '$1').replace(/\\mathrm\{([^}]*)\}/g, '$1')
    .replace(/\$/g, '').replace(/\\_/g, '_').replace(/\\&/g, '&')
}

function consumeBraced(s: string, i: number): string {
  let depth = 0
  for (let j = i; j < s.length; j++) {
    if (s[j] === '{') depth++
    else if (s[j] === '}') { depth--; if (depth === 0) return s.slice(i + 1, j) }
  }
  return s.slice(i + 1)
}

// "[figure*] caption  (label)": the compact summary of a figure* / table*.
export function rawFloatSummary(text: string): string {
  const cap = /\\caption\{/.exec(text)
  const capText = cap ? latexToDisplay(consumeBraced(text, cap.index + cap[0].length - 1) || '') : ''
  const lab = /\\label\{([^}]*)\}/.exec(text)
  const env = text.includes('\\begin{figure*}') ? 'figure*' : 'table*'
  let summary = `[${env}]`
  if (capText) summary += ` ${capText}`
  if (lab) summary += `  (${lab[1]})`
  return summary
}

// Insert ▸ Menu & Keys, as menukeys prints them: a menu path in linked
// boxes, keys as key caps joined by +, a folder path with ▸ between.
function menuKeysElement(dom: HTMLElement, mk: MenuKeys, latex: string) {
  dom.className = `kt-inline-raw kt-mk kt-mk-${mk.kind}`
  dom.title = latex
  const parts: HTMLElement[] = []
  mk.items.forEach((s, i) => {
    if (i) {
      const sep = document.createElement('span')
      sep.className = 'kt-mk-sep'
      sep.textContent = mk.kind === 'keys' ? '+' : mk.kind === 'menu' ? '' : '▸'
      parts.push(sep)
    }
    const b = document.createElement('span')
    b.className = 'kt-mk-item'
    b.textContent = s
    parts.push(b)
  })
  dom.replaceChildren(...parts)
}

// Raw inline LaTeX drawn the way the PDF shows it (a picture, a line
// break, nothing for \noindent), with the source kept beside it: the
// View > Show LaTeX source toggle (body.kt-latex-source) swaps the two.
function renderInlineRaw(dom: HTMLElement, latex: string, host: ViewHost) {
  // Layout ▸ Margin Note and Insert ▸ Drop Cap: drawn as the PDF shows them.
  const note = parseMarginNote(latex)
  if (note && !note.cmd) { marginNoteElement(dom, note); return }
  // \\marginnote{...}, \\sidenote{...}, \\marginpar{...} written in LaTeX
  // (the Tufte classes, a thesis): the note in the right margin too.
  const plain = /^\\(marginnote|sidenote|marginpar)\*?\s*(?:\[[^\]]*\])?\s*\{([\s\S]*)\}\s*$/.exec(latex.trim())
  if (plain) {
    marginNoteElement(dom, { color: '222222', style: 'plain', text: '' })
    const text = dom.querySelector<HTMLElement>('.kt-marginnote-text')!
    text.classList.add('kt-mn-latex')
    inlineInto(text, plain[2], host.bodyPx() * 0.8)
    dom.title = latex
    return
  }
  const cap = parseDropCap(latex)
  if (cap) { dropCapElement(dom, cap); return }
  const icon = parseIcon(latex)
  if (icon) { iconElement(dom, icon); return }
  const keys = parseMenuKeys(latex)
  if (keys) { menuKeysElement(dom, keys, latex); return }
  dom.title = latex
  const source = document.createElement('span')
  source.className = 'kt-raw-source'
  source.textContent = latex
  const look = inlineRawLook(latex)
  if (look.kind === 'source') {
    dom.className = 'kt-inline-raw'
    dom.replaceChildren(source)
    return
  }
  dom.className = 'kt-inline-raw kt-inline-raw-shown'
  const shown = document.createElement('span')
  shown.className = 'kt-raw-look'
  switch (look.kind) {
    case 'break': shown.appendChild(document.createElement('br')); break
    case 'none': break
    case 'space': shown.style.display = 'inline-block'; shown.style.width = `${look.em}em`; break
    case 'text': shown.textContent = look.text; break
    case 'image': {
      const src = host.resolveImage(look.path)
      if (!src) { shown.textContent = `[${t('image')}]`; shown.className += ' kt-raw-missing'; break }
      const im = document.createElement('img')
      im.className = 'kt-inline-image'
      im.src = src
      im.alt = look.path
      const body = host.bodyPx()
      const lenPx = (spec: string): number | null => {
        if (/\\(textwidth|linewidth|columnwidth|hsize)/.test(spec)) return figureWidthPx(spec, host.textWidthPx())
        const em = lengthEm(spec)
        return em === null ? null : em * body
      }
      const w = look.width ? lenPx(look.width) : null
      const h = look.height ? lenPx(look.height) : null
      if (w !== null) im.style.width = `${w}px`
      if (h !== null) im.style.height = `${h}px`
      if (w === null && h === null) {
        im.style.maxWidth = `${host.textWidthPx()}px`
        if (look.scale !== null) im.onload = () => { im.style.width = `${im.naturalWidth * look.scale!}px` }
      }
      if (look.raiseEm) im.style.verticalAlign = `${look.raiseEm * body}px`
      im.onerror = () => { shown.textContent = `[${t('Image not found: {0}', look.path)}]`; shown.className += ' kt-raw-missing' }
      shown.appendChild(im)
      break
    }
  }
  dom.replaceChildren(shown, source)
}

// Citations, references, footnotes and verbatim inlines: atoms showing
// their text the way editor.py's char formats do.
class AtomView implements NodeView {
  dom: HTMLElement
  private node: PMNode
  private host: ViewHost
  constructor(node: PMNode, host: ViewHost, getPos: () => number | undefined) {
    this.node = node
    this.host = host
    this.dom = document.createElement('span')
    this.render()
    if (node.type.name === 'footnote') {
      this.dom.addEventListener('dblclick', e => {
        e.preventDefault()
        const p = getPos()
        if (p !== undefined) host.onFootnoteDoubleClick(p)
      })
    }
  }
  render() {
    const n = this.node
    const a = n.attrs
    switch (n.type.name) {
      case 'citation':
        this.dom.className = 'kt-citation'
        this.dom.textContent = this.host.resolver().citeText(a.keys, a.style)
        this.dom.title = `\\cite{${(a.keys as string[]).join(',')}}`
        break
      case 'crossref':
        this.dom.className = 'kt-crossref'
        this.dom.textContent = this.host.resolver().refText(a.label, a.kind)
        this.dom.title = `\\${a.kind || 'ref'}{${a.label}}`
        break
      case 'footnote': {
        this.dom.className = 'kt-footnote'
        const note = inlinePlain(a.children as Inline[]) || 'footnote'
        const text = document.createElement('span')
        text.className = 'kt-footnote-text'
        text.textContent = note
        const mark = document.createElement('sup')
        mark.className = 'kt-footnote-mark'
        this.dom.replaceChildren(text, mark)
        this.dom.title = note
        break
      }
      case 'inline_raw':
        renderInlineRaw(this.dom, a.latex as string, this.host)
        break
      case 'inline_json': {
        const m = a.node as Inline | null
        this.dom.className = 'kt-inline-json'
        this.dom.textContent = m && m.type === 'Link' ? m.url : ''
        break
      }
    }
  }
  update(node: PMNode) {
    if (node.type !== this.node.type) return false
    this.node = node
    this.render()
    return true
  }
  ignoreMutation() { return true }
}

export function nodeViews(host: ViewHost, atoms: Set<{ render(): void }>) {
  const atom = (node: PMNode, _v: EditorView, getPos: () => number | undefined) => {
    const v = new AtomView(node, host, getPos)
    atoms.add(v)
    const destroy = () => atoms.delete(v)
    return Object.assign(v, { destroy })
  }
  return {
    math_inline: (node: PMNode, view: EditorView, getPos: () => number | undefined) => new MathInlineView(node, host, view, getPos),
    math_block: (node: PMNode, view: EditorView, getPos: () => number | undefined) =>
      new MathBlockView(node, host, getPos, view),
    figure: (node: PMNode, view: EditorView, getPos: () => number | undefined) => {
      // Registered so a loaded or redrawn image shows at once.
      const v = new FigureView(node, host, getPos, view)
      atoms.add(v)
      return Object.assign(v, { destroy: () => { atoms.delete(v) } })
    },
    table: (node: PMNode, view: EditorView, getPos: () => number | undefined) => new TableView(node, view, getPos),
    table_cell: (node: PMNode, view: EditorView, getPos: () => number | undefined) => {
      // Registered so a cell's picture shows once it has loaded.
      const v = new TableCellView(node, host, view, getPos)
      atoms.add(v)
      return Object.assign(v, { destroy: () => { atoms.delete(v) } })
    },
    raw_float: (node: PMNode) => new RawFloatView(node),
    citation: atom, crossref: atom, footnote: atom, inline_raw: atom, inline_json: atom,
  }
}
