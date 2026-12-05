// The PDF preview — khervedoc/preview.py's PdfPreview over pdf.js instead
// of QPdfView: every page in a column with its shadow, live zoom or fit
// width, a status message in place of the PDF after a failed compile, and
// the "Show in Visual" / "Show in Code" right-click actions.
//
// A recompile keeps the reader's place: the page boxes stay in the column
// and each new page is drawn off-screen and swapped in, so the scroll
// position never jumps (show_pdf saved and restored the scroll bar).
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { ContextMenu, type ContextMenuState } from './ContextMenu'
import { FORMS_MODE, formLayer, formWidgets, loadPdf, pageText, saveFilled, type PDFDocumentProxy, type TextRun } from './pdfjs'
import { platform } from '../platform'
import { N_, t, useLanguage } from '../i18n'
import { findInKeys, findRun, fold } from '../core/sourceMap'

// QPdfView's zoom factor 1.0 shows a page at the screen's 96 dpi.
const PX_PER_PT = 96 / 72
// The page column's padding (.pdf-panel) on each side.
const PAD = 7

interface PageBox { w: number; h: number; viewBox: number[] }
interface Highlight { page: number; x: number; y: number; w: number; h: number }

// The word right-clicked in the PDF, for "Show in Visual / Code": its page
// (1-based), the point (PDF points from the page's top left), the words
// around it and which is the one clicked; `line`: the line's text.
export interface PdfHit { page: number; x: number; y: number; words: string[]; index: number; line: string }

export type ShowIn = (target: 'visual' | 'code', hit: PdfHit) => void

// A region of a page, PDF points from its top left.
export interface PdfRegion { page: number; x0: number; y0: number; x1: number; y1: number }

// "Show in PDF": the words around the caret (`index`: the caret's word)
// or the words selected, looked for in the regions SyncTeX names (the
// caret's own line first, then its block); `anchor`: the block's first
// words, to search from when there is no SyncTeX.
export interface PdfPlace {
  words: string[]; index: number; selection: string[]; anchor: string[]
  regions: PdfRegion[]; lineRegions?: PdfRegion[]
}

// A word of a page: its text and where it is (a word broken over two
// lines by a hyphen is one word with two rectangles).
interface PWord { key: string; text: string; page: number; rects: { x: number; y: number; w: number; h: number }[] }

export interface PdfViewProps {
  pdf: Uint8Array | null
  message: string | null
  // Percent; ignored while `fit` is on.
  zoom: number
  fit: boolean
  onShowIn?: ShowIn
  // The side panel answers "Show in PDF" (find_text) and current_page().
  primary?: boolean
}

// The preview the rest of the app talks to (MainWindow._pdf_side_panel).
export interface PdfApi {
  findText(text: string): Promise<boolean>
  // Show in PDF: mark that place and bring it to the middle.
  showPlace(place: PdfPlace): Promise<boolean>
  currentPage(): number
  pageCount(): number
  // Scroll so this point of page `page` (1-based; `frac` 0..1 down it)
  // sits in the middle of the panel: the PDF following the text.
  showSpot(page: number, frac: number): void
  // The page (1-based) the middle of the view shows and how far down it
  // (0..1): for the page view to follow the PDF.
  spotAtMiddle(): { page: number; frac: number } | null
}

// Sent when the user scrolls the PDF (the primary view).
export const PDF_SCROLLED = 'kt-pdf-scrolled'

let primaryApi: PdfApi | null = null
export function pdfApi(): PdfApi | null {
  return primaryApi
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim()

export function PdfView({ pdf, message, zoom, fit, onShowIn, primary }: PdfViewProps) {
  useLanguage()
  const anchor = useRef<HTMLDivElement>(null)
  const container = useRef<HTMLElement | null>(null)
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null)
  const [boxes, setBoxes] = useState<PageBox[]>([])
  const [width, setWidth] = useState(0)
  const [menu, setMenu] = useState<ContextMenuState | null>(null)
  const [highlight, setHighlight] = useState<Highlight[]>([])
  const [flashKey, setFlashKey] = useState(0)
  const slots = useRef<(HTMLDivElement | null)[]>([])
  const texts = useRef(new Map<number, TextRun[]>())
  const release = useRef<(() => void) | null>(null)

  useLayoutEffect(() => {
    const el = anchor.current?.parentElement ?? null
    container.current = el
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    setWidth(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  // Load each new PDF; the old one is released once the new one is in.
  useEffect(() => {
    let live = true
    if (!pdf) {
      setDoc(null)
      setBoxes([])
      return
    }
    void (async () => {
      try {
        const { doc: d, destroy } = await loadPdf(pdf)
        // All pages' sizes at once (one after another cost a round trip
        // to pdf.js's worker per page).
        const pages = await Promise.all(Array.from({ length: d.numPages }, (_, i) => d.getPage(i + 1)))
        const sizes: PageBox[] = pages.map(pg => { const vp = pg.getViewport({ scale: 1 }); return { w: vp.width, h: vp.height, viewBox: vp.viewBox } })
        if (!live) { destroy(); return }
        texts.current = new Map()
        setHighlight([])
        pwords.current = new Map()
        release.current?.()
        release.current = destroy
        setDoc(d)
        setBoxes(sizes)
      } catch (e) {
        console.error('pdf.js could not open the PDF', e)
      }
    })()
    return () => { live = false }
  }, [pdf])

  useEffect(() => () => { release.current?.(); release.current = null }, [])

  // A PDF with form fields: they can be filled in here and saved.
  const [hasForm, setHasForm] = useState(false)
  useEffect(() => { setHasForm(false) }, [doc])
  const saveForm = useCallback(async () => {
    if (!doc) return
    const path = await platform().saveFileDialog({ title: t('Save filled PDF'), defaultName: 'filled-form.pdf', filters: [{ name: 'PDF', extensions: ['pdf'] }] })
    if (!path) return
    await platform().writeFile(path, await saveFilled(doc))
  }, [doc])

  const widest = boxes.reduce((m, b) => Math.max(m, b.w), 0)
  // FitToWidth: the widest page fills the column.
  const scale = fit && widest > 0 && width > 0
    ? Math.max(0.1, (width - 2 * PAD) / widest)
    : Math.max(25, Math.min(400, zoom)) / 100 * PX_PER_PT

  // Draw the pages in and near the view at the current scale, nearest
  // first; the others keep their last drawing and are drawn when scrolled
  // to (redrawing a whole thesis after each compile held up the next one).
  const drawn = useRef(new Map<number, unknown>())
  const [scrollTick, setScrollTick] = useState(0)
  useEffect(() => { drawn.current = new Map() }, [doc, scale])
  useEffect(() => {
    const el = container.current
    if (!el) return
    let raf = 0
    const on = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; setScrollTick(t => t + 1) }) }
    el.addEventListener('scroll', on, { passive: true })
    return () => { el.removeEventListener('scroll', on); if (raf) cancelAnimationFrame(raf) }
  }, [])
  useEffect(() => {
    if (!doc || !boxes.length) return
    let cancelled = false
    const tasks: { cancel(): void }[] = []
    const el = container.current
    const top = el ? el.scrollTop : 0, h = el ? el.clientHeight : 800
    const mid = top + h / 2
    const near = (i: number) => {
      const s = slots.current[i]
      if (!s) return false
      return s.offsetTop + s.offsetHeight > top - h && s.offsetTop < top + 2 * h
    }
    const order = boxes.map((_, i) => i).filter(i => near(i) && drawn.current.get(i) !== doc).sort((a, b) => {
      const da = Math.abs((slots.current[a]?.offsetTop ?? 0) - mid)
      const db = Math.abs((slots.current[b]?.offsetTop ?? 0) - mid)
      return da - db
    })
    if (!order.length) return
    const ratio = window.devicePixelRatio || 1
    void (async () => {
      for (const i of order) {
        if (cancelled) return
        const slot = slots.current[i]
        if (!slot) continue
        try {
          const page = await doc.getPage(i + 1)
          const vp = page.getViewport({ scale: scale * ratio })
          // A form: its fields are drawn as inputs over the page instead.
          const widgets = await formWidgets(page).catch(() => [])
          const canvas = document.createElement('canvas')
          canvas.width = Math.ceil(vp.width)
          canvas.height = Math.ceil(vp.height)
          canvas.className = 'pdf-canvas'
          canvas.style.cssText = 'display:block;width:100%;height:100%'
          const task = page.render({ canvas, viewport: vp, ...(widgets.length ? { annotationMode: FORMS_MODE } : {}) })
          tasks.push(task)
          await task.promise
          if (cancelled) return
          slot.querySelector('canvas.pdf-canvas')?.remove()
          slot.prepend(canvas)
          drawn.current.set(i, doc)
          slot.querySelector('.kt-forms')?.remove()
          if (widgets.length) {
            slot.style.setProperty('--total-scale-factor', String(scale))
            slot.style.setProperty('--scale-factor', String(scale))
            slot.style.setProperty('--scale-round-x', '1px')
            slot.style.setProperty('--scale-round-y', '1px')
            const layer = await formLayer(doc, page, widgets, scale)
            if (cancelled) return
            slot.appendChild(layer)
            setHasForm(true)
          }
        } catch {
          // A cancelled render (newer PDF or zoom) is expected.
        }
      }
    })()
    return () => {
      cancelled = true
      for (const t of tasks) t.cancel()
    }
  }, [doc, boxes, scale, scrollTick])

  const runs = useCallback(async (i: number): Promise<TextRun[]> => {
    if (!doc) return []
    let r = texts.current.get(i)
    if (!r) {
      r = await pageText(doc, i)
      texts.current.set(i, r)
    }
    return r
  }, [doc])

  const currentPage = useCallback((): number => {
    const el = container.current
    if (!el || !boxes.length) return 0
    const mid = el.scrollTop + el.clientHeight / 2
    let best = 0
    slots.current.forEach((s, i) => { if (s && s.offsetTop <= mid) best = i })
    return best
  }, [boxes])

  // PdfPreview.find_text: jump to the first match and mark it.
  const findText = useCallback(async (text: string): Promise<boolean> => {
    const want = norm(text).toLowerCase()
    if (!doc || !want) return false
    const words = want.split(' ')
    for (const needle of [want, words.slice(0, 3).join(' ')]) {
      for (let i = 0; i < boxes.length; i++) {
        const rs = (await runs(i)).filter(r => r.str.trim())
        let joined = ''
        const starts: number[] = []
        for (const r of rs) {
          if (joined) joined += ' '
          starts.push(joined.length)
          joined += norm(r.str).toLowerCase()
        }
        const at = joined.indexOf(needle)
        if (at < 0) continue
        let k = 0
        while (k + 1 < starts.length && starts[k + 1] <= at) k++
        const r = rs[k]
        const box = boxes[i]
        if (!r || !box) return false
        const hl = { page: i, x: r.x - box.viewBox[0], y: box.viewBox[3] - r.y - r.h, w: Math.max(r.w, 8), h: r.h * 1.25 }
        setHighlight([hl])
        setFlashKey(k => k + 1)
        const slot = slots.current[i]
        const el = container.current
        if (slot && el) el.scrollTop = slot.offsetTop + hl.y * scale - el.clientHeight / 3
        return true
      }
    }
    return false
  }, [doc, boxes, runs, scale])

  // Each page's words with their rectangles (from pdf.js's text runs,
  // a run's width shared out over its characters).
  const pwords = useRef(new Map<number, PWord[]>())
  const pageWords = useCallback(async (i: number): Promise<PWord[]> => {
    const have = pwords.current.get(i)
    if (have) return have
    const box = boxes[i]
    const out: PWord[] = []
    if (!box) return out
    let prev: { r: TextRun; hyphen: boolean } | null = null
    for (const r of await runs(i)) {
      if (!r.str.trim()) continue
      const len = [...r.str].length || 1
      const left = r.x - box.viewBox[0], top = box.viewBox[3] - r.y - r.h
      const ms = [...r.str.matchAll(/[\p{L}\p{N}]+/gu)]
      ms.forEach((m, k) => {
        const a = Array.from(r.str.slice(0, m.index!)).length, n = Array.from(m[0]).length
        const rect = { x: left + r.w * a / len, y: top, w: Math.max(2, r.w * n / len), h: r.h }
        // The rest of a word broken at the line's end by a hyphen.
        const last = out[out.length - 1]
        if (k === 0 && prev?.hyphen && last && Math.abs(prev.r.y - r.y) > r.h / 2) {
          last.key += fold(m[0]); last.text += m[0]; last.rects.push(rect)
        } else out.push({ key: fold(m[0]), text: m[0], page: i, rects: [rect] })
      })
      prev = { r, hyphen: /[\p{L}]-$/u.test(r.str.trimEnd()) }
    }
    pwords.current.set(i, out)
    return out
  }, [boxes, runs])

  // Mark words [a, b] of `ws` (one rectangle a line) and scroll there.
  const markWords = useCallback((ws: PWord[], a: number, b: number) => {
    const hl: Highlight[] = []
    for (let k = a; k <= b; k++) {
      for (const r of ws[k].rects) {
        const line = hl.find(h => h.page === ws[k].page && Math.abs(h.y - r.y) < r.h / 2)
        if (line) { const x1 = Math.max(line.x + line.w, r.x + r.w); line.x = Math.min(line.x, r.x); line.w = x1 - line.x; line.h = Math.max(line.h, r.h) }
        else hl.push({ page: ws[k].page, x: r.x, y: r.y, w: r.w, h: r.h })
      }
    }
    return hl.map(h => ({ ...h, x: h.x - 1, y: h.y - h.h * 0.15, w: h.w + 2, h: h.h * 1.3 }))
  }, [])
  const showMarks = useCallback((hl: Highlight[]) => {
    if (!hl.length) return
    setHighlight(hl)
    setFlashKey(k => k + 1)
    const first = hl[0]
    const slot = slots.current[first.page]
    const el = container.current
    if (slot && el) el.scrollTop = Math.max(0, slot.offsetTop + (first.y + first.h / 2) * scale - el.clientHeight / 2)
  }, [scale])

  const showPlace = useCallback(async (place: PdfPlace): Promise<boolean> => {
    if (!doc || !boxes.length) return false
    const inside = (w: PWord, rs: PdfRegion[]) => rs.some(g => g.page - 1 === w.page && w.rects.some(r => {
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2
      return cx >= g.x0 - 2 && cx <= g.x1 + 2 && cy >= g.y0 - 2 && cy <= g.y1 + 2
    }))
    // Search the words of these pages, keeping to the words `ok` accepts.
    const search = async (pages: number[], ok: (w: PWord) => boolean, from: string[] = []): Promise<Highlight[] | null> => {
      const ws: PWord[] = []
      for (const p of pages) ws.push(...await pageWords(p))
      const keys = ws.map(w => w.key)
      let start = 0
      if (from.length) {
        // No SyncTeX: from the block's first words on.
        for (let n = Math.min(6, from.length); n >= 2 && !start; n--) start = Math.max(0, findRun(keys, from.slice(0, n)))
      }
      const good = (i: number) => !!ws[i] && ok(ws[i])
      if (place.selection.length) {
        const head = place.selection.slice(0, 6), tail = place.selection.slice(-6)
        const a = findRun(keys, head, start, good)
        if (a >= 0) {
          const b = place.selection.length <= 6 ? a + head.length - 1
            : findRun(keys, tail, a + 1) + tail.length - 1
          return markWords(ws, a, b >= a ? b : a + head.length - 1)
        }
      }
      const i = findInKeys(keys, place.words, place.index, good, start)
      return i >= 0 ? markWords(ws, i, i) : null
    }
    const pagesOf = (rs: PdfRegion[]) => [...new Set(rs.map(r => r.page - 1))].filter(p => p >= 0 && p < boxes.length).sort((a, b) => a - b)
    const tries: (() => Promise<Highlight[] | null>)[] = []
    const line = place.lineRegions ?? []
    if (line.length) tries.push(() => search(pagesOf(line), w => inside(w, line)))
    if (place.regions.length) {
      tries.push(() => search(pagesOf(place.regions), w => inside(w, place.regions)))
      tries.push(() => search(pagesOf(place.regions), () => true))
    } else {
      const all = boxes.map((_, i) => i)
      tries.push(() => search(all, () => true, place.anchor))
      tries.push(() => search(all, () => true))
    }
    for (const t of tries) {
      const hl = await t()
      if (hl) { showMarks(hl); return true }
    }
    // The words are not in the PDF (an equation, a picture): the box
    // SyncTeX names.
    const rs = line.length ? line : place.regions
    if (rs.length) {
      showMarks(rs.map(r => ({ page: r.page - 1, x: r.x0 - 2, y: r.y0 - 2, w: r.x1 - r.x0 + 4, h: r.y1 - r.y0 + 4 })))
      return true
    }
    return false
  }, [doc, boxes, pageWords, markWords, showMarks])

  useEffect(() => {
    if (!primary) return
    const showSpot = (page: number, frac: number) => {
      const slot = slots.current[Math.max(0, Math.min(boxes.length - 1, page - 1))]
      const el = container.current
      if (!slot || !el) return
      el.scrollTop = Math.max(0, slot.offsetTop + frac * slot.offsetHeight - el.clientHeight / 2)
    }
    const spotAtMiddle = () => {
      const el = container.current
      if (!el || !slots.current.length) return null
      const mid = el.scrollTop + el.clientHeight / 2
      for (let i = 0; i < boxes.length; i++) {
        const s = slots.current[i]
        if (!s) continue
        if (mid < s.offsetTop + s.offsetHeight || i === boxes.length - 1) {
          return { page: i + 1, frac: Math.max(0, Math.min(1, (mid - s.offsetTop) / Math.max(1, s.offsetHeight))) }
        }
      }
      return null
    }
    const api: PdfApi = { findText, showPlace, currentPage, pageCount: () => boxes.length, showSpot, spotAtMiddle }
    primaryApi = api
    const el = container.current
    const onScroll = () => window.dispatchEvent(new CustomEvent(PDF_SCROLLED))
    el?.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el?.removeEventListener('scroll', onScroll)
      if (primaryApi === api) primaryApi = null
    }
  }, [primary, findText, showPlace, currentPage, boxes])

  // The word under the pointer, the words around it and its line, for
  // the other views to find. The click point is read before awaiting:
  // React clears currentTarget once the handler returns.
  const hitAt = async (i: number, e: MouseEvent<HTMLDivElement>): Promise<PdfHit> => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - rect.left) / scale, y = (e.clientY - rect.top) / scale
    const ws = await pageWords(i)
    const empty: PdfHit = { page: i + 1, x, y, words: [], index: 0, line: '' }
    if (!ws.length) return empty
    let best = 0, bestD = Infinity
    ws.forEach((w, k) => {
      for (const r of w.rects) {
        const dx = x < r.x ? r.x - x : x > r.x + r.w ? x - r.x - r.w : 0
        const dy = y < r.y ? r.y - y : y > r.y + r.h ? y - r.y - r.h : 0
        const d = dy * 4 + dx
        if (d < bestD) { bestD = d; best = k }
      }
    })
    const from = Math.max(0, best - 4)
    const near = ws.slice(from, best + 5)
    const r0 = ws[best].rects[0]
    const line = norm(ws.filter(w => w.rects.some(r => Math.abs(r.y - r0.y) < r0.h / 2)).map(w => w.text).join(' '))
    return { page: i + 1, x, y, words: near.map(w => w.text), index: best - from, line: line.slice(0, 40) }
  }

  const onContext = (i: number) => (e: MouseEvent<HTMLDivElement>) => {
    if (!onShowIn) return
    e.preventDefault()
    const x = e.clientX
    const y = e.clientY
    const pending = hitAt(i, e)
    setMenu({
      x, y, items: [
        { label: N_('Show in Visual'), run: () => void pending.then(h => onShowIn('visual', h)) },
        { label: N_('Show in Code'), run: () => void pending.then(h => onShowIn('code', h)) },
      ],
    })
  }

  return (
    <div ref={anchor} style={{ display: 'contents' }}>
      {message && (
        <div className='pdf-message' style={{
          alignSelf: 'stretch', margin: -PAD, marginBottom: 0, padding: 8, color: '#333', background: '#f0f0f0',
          borderBottom: '1px solid #c0c0c0', textAlign: 'center', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere',
          font: '12px var(--ui-font)', userSelect: 'text',
        }}>{t(message)}</div>
      )}
      {!message && hasForm && primary !== false && (
        <div className='pdf-form-bar'>
          <span>{t('This PDF has a form: type in its fields here.')}</span>
          <button type='button' onClick={() => { void saveForm() }}>{t('Save filled PDF…')}</button>
        </div>
      )}
      {!message && boxes.map((b, i) => (
        <div key={i} ref={el => { slots.current[i] = el }} className='pdf-page'
          style={{ position: 'relative', width: Math.round(b.w * scale), height: Math.round(b.h * scale) }}
          onContextMenu={onContext(i)}>
          {highlight.filter(h => h.page === i).map((h, k) => (
            <div key={`${flashKey}-${k}`} className='pdf-mark' style={{
              position: 'absolute', left: h.x * scale, top: h.y * scale,
              width: h.w * scale, height: h.h * scale,
              background: 'rgba(255, 200, 0, 0.35)', outline: '1px solid rgba(220, 150, 0, 0.8)', pointerEvents: 'none',
            }} />
          ))}
        </div>
      ))}
      <ContextMenu menu={menu} onClose={() => setMenu(null)} />
    </div>
  )
}
