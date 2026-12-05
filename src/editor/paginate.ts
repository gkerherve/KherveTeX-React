// Real pages, as PagedTextEdit lays the QTextDocument out with a page
// size: a line that would cross a page's bottom margin moves to the next
// sheet, a block that must start a page (a chapter, the title page's end)
// does, a table moves row by row, figures and equations move whole. The
// editor is one flow; page breaks are spacers (plugins.ts) sized from a
// measurement of that flow with the spacers taken out again.
//
// In columns, PagedTextEdit lays the document out as pages one column wide
// and deals them out column by column, sheet by sheet (_column_slots).
// Here the flow is measured one column wide the same way, and each sheet's
// share is then set as one row of CSS columns, the rows separated by
// column-spanning spacers where the next sheet starts.
import type { EditorView } from 'prosemirror-view'
import type { PageGeometry } from './layout.ts'
import type { Spacer } from './plugins.ts'
import { tableBreaks } from './views.ts'

interface Unit {
  top: number
  bottom: number
  // The doc position a break before this unit goes to.
  pos: number
  // Where the spacer goes: before a block, at a line start, before a row.
  kind: Spacer['kind']
  // Must start a sheet (PageBreak_AlwaysBefore).
  forced: boolean
  // CSS margin above the block, kept by a forced break.
  gap: number
  // An empty line (Enter on an empty line): no text the PDF's page starts
  // can be found by.
  empty?: boolean
  // Forced only by where the PDF starts a page (not a page break or a
  // chapter in the text).
  pdfStart?: boolean
  // The PDF page it starts (a page start found in the text).
  page?: number
  // A row of a drawn table of contents (kind 'toc').
  row?: number
  // Set in the middle of the sheet it starts (report's abstract page).
  centre?: boolean
  // Starts a right-hand page (a book's chapter): an even page before it
  // stays blank.
  odd?: boolean
  // Columns of the table a row spacer sits in.
  cols?: number
  // The table has a rule between rows (grid): its continued part opens
  // with one, as longtable's \hline in the PDF.
  ruled?: boolean
  // A figure that floats (the document's figures float in its PDF).
  float?: boolean
  // The heading block a line belongs to (its position): in columns a
  // heading is never split, nor left at a column's foot.
  heading?: number
  // What it is short of its true height (px): an engine that sets lines
  // on whole pixels draws a 19.33 px line 19 px tall (lineSnap.ts). A
  // sheet is full when its lines at their true height would be.
  lag?: number
}

export interface PageMeasure {
  sheets: number
}

// WebKit (Safari, and the desktop app's web view) keeps a stale place for
// a column-spanning block (the \\maketitle that runs across the columns)
// after the columns change around it: the title disappears and the second
// column starts at the top of the page. Laying the columns out afresh puts
// it back. Chrome does not need it.
const STALE_SPANNERS = typeof navigator !== 'undefined'
  && /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg/.test(navigator.userAgent)

export function refreshColumns(page: HTMLElement): void {
  if (!STALE_SPANNERS || !page.classList.contains('kt-cols')) return
  page.classList.remove('kt-cols')
  void page.offsetHeight
  page.classList.add('kt-cols')
  void page.offsetHeight
}

function zoomOf(root: HTMLElement): number {
  const r = root.getBoundingClientRect()
  return root.offsetWidth ? r.width / root.offsetWidth : 1
}

// The line boxes of a text block, from its inline fragments' rectangles.
export function lineBands(el: HTMLElement): { top: number; bottom: number; left: number }[] {
  const range = document.createRange()
  range.selectNodeContents(el)
  const rects = [...range.getClientRects()].filter(r => r.height > 0 || r.width > 0)
  const block = el.getBoundingClientRect()
  if (!rects.length) return [{ top: block.top, bottom: block.bottom, left: block.left }]
  rects.sort((a, b) => a.top - b.top || a.left - b.left)
  const lines: { top: number; bottom: number; left: number }[] = []
  for (const r of rects) {
    const cur = lines[lines.length - 1]
    const mid = (r.top + r.bottom) / 2
    if (cur && mid < cur.bottom - 0.5) {
      cur.top = Math.min(cur.top, r.top)
      cur.bottom = Math.max(cur.bottom, r.bottom)
      cur.left = Math.min(cur.left, r.left)
    } else {
      lines.push({ top: r.top, bottom: r.bottom, left: r.left })
    }
  }
  // Line boxes meet half way between the glyph boxes: the first starts at
  // the block's top, the last ends at its bottom.
  const out = lines.map(l => ({ ...l }))
  out[0].top = block.top
  out[out.length - 1].bottom = block.bottom
  for (let i = 1; i < out.length; i++) {
    const cut = (lines[i - 1].bottom + lines[i].top) / 2
    out[i - 1].bottom = cut
    out[i].top = cut
  }
  return out
}

// Where each line after the first of a text block starts, by a binary
// search over its characters' boxes (posAtCoords per line re-reads the
// whole block's boxes: 0.25 ms a line, most of a long chapter's page
// pass). null where it cannot tell: a line that starts with a formula or
// a picture rather than text; the caller asks posAtCoords then.
export function lineStarts(view: EditorView, el: HTMLElement, cuts: number[]): (number | null)[] {
  const nodes: Text[] = []
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  for (let n = tw.nextNode(); n; n = tw.nextNode()) if ((n as Text).length) nodes.push(n as Text)
  const starts: number[] = []
  let total = 0
  for (const n of nodes) { starts.push(total); total += n.length }
  if (!total) return cuts.map(() => null)
  const range = document.createRange()
  const at = (i: number): [Text, number] => {
    let lo = 0, hi = nodes.length - 1
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (starts[m] <= i) lo = m; else hi = m - 1 }
    return [nodes[lo], i - starts[lo]]
  }
  // The middle of character i's box (a wrapped space may have none: -1).
  const mid = (i: number): number => {
    const [n, o] = at(i)
    range.setStart(n, o)
    range.setEnd(n, o + 1)
    const r = range.getClientRects()
    const box = r.length ? r[r.length - 1] : null
    return box && (box.height > 0) ? (box.top + box.bottom) / 2 : -1
  }
  return cuts.map(cut => {
    // First character below the cut.
    let lo = 0, hi = total
    while (lo < hi) {
      const m = (lo + hi) >> 1
      let y = mid(m), k = m
      while (y < 0 && k + 1 < total) y = mid(++k)
      if (y >= 0 && y > cut) hi = m; else lo = m + 1
    }
    if (lo >= total) return null
    const [n, o] = at(lo)
    // Something not text just before it on this line (a formula, a
    // picture): the line may start with that.
    if (o === 0) {
      const prev = lo > 0 ? at(lo - 1)[0] : null
      for (let x: Node | null = n; x && x !== el; x = x.parentNode) {
        const sib = x.previousSibling
        if (sib) {
          if (sib !== prev && !(prev && sib.contains(prev)) && !(sib.nodeType === 3)) return null
          break
        }
      }
    }
    try { return view.posAtDOM(n, o) } catch { return null }
  })
}

function cssGap(el: HTMLElement): number {
  return parseFloat(el.style.marginTop || '0') || 0
}

// The flow, unit by unit (_column_units): lines of text, table rows, and
// whole figures and equations, in document order, at y = f(client y).
function collectUnits(view: EditorView, y0: (clientY: number) => number, floats = false,
  z = 1,
  // The tallest a table LaTeX cannot break (a tabular) may be and still
  // move whole to the next sheet; 0: every table breaks row by row.
  wholeTable = 0): { units: Unit[]; spanEnd: number | null } {
  const units: Unit[] = []
  // A floating figure lifted out of the flow last time moved what follows
  // it up by its lift, and is drawn shifted: both are undone here, so the
  // units are measured where they sit with every figure in its place.
  let lifted = 0
  const y = (clientY: number) => y0(clientY) + lifted
  let spanEnd: number | null = null
  const oddAt = new Set<number>()
  let spanning = true
  // What each row of a table is short of its true height.
  const rowLag = parseFloat((view.dom as HTMLElement).style.getPropertyValue('--kt-float-lag')
    || (view.dom.parentElement?.style.getPropertyValue('--kt-float-lag') ?? '')) || 0
  const textUnits = (el: HTMLElement, start: number, forced: boolean, gap: number, heading?: number, pdfStart = false, blank = false) => {
    const bands = lineBands(el)
    const meant = parseFloat(el.style.getPropertyValue('--kt-lh'))
    const lag = meant > 0 ? meant - (parseFloat(el.style.lineHeight) || meant) : 0
    const fast = bands.length > 1 && !el.querySelector('[data-kt-pos]')
      ? lineStarts(view, el, bands.slice(1).map(l => l.top)) : []
    bands.forEach((l, i) => {
      let pos = start
      const quick = i > 0 ? fast[i - 1] : null
      if (quick != null) pos = quick
      else if (i > 0) {
        const at = { left: l.left + 0.5, top: (l.top + l.bottom) / 2 }
        // A line drawn by a widget standing for its source (a CV entry,
        // cvView.ts) breaks where that source starts.
        // Found by its box: off screen, elementFromPoint finds nothing.
        const owner = [...el.querySelectorAll<HTMLElement>('[data-kt-pos]')].find(w => {
          const r = w.getBoundingClientRect()
          return at.top >= r.top && at.top <= r.bottom
        })
        const hit = owner ? { pos: Number(owner.dataset.ktPos) } : view.posAtCoords(at)
        pos = hit ? hit.pos : start
      }
      units.push({ top: y(l.top), bottom: y(l.bottom), pos, kind: i === 0 ? 'block' : 'inline', forced: forced && i === 0, gap, heading,
        empty: blank || (el.tagName === 'P' && !el.textContent?.trim()), pdfStart: pdfStart && i === 0, lag: lag || undefined })
    })
  }
  view.state.doc.forEach((node, offset) => {
    const dom = view.nodeDOM(offset) as HTMLElement | null
    if (!dom || !(dom instanceof HTMLElement)) return
    if (dom.dataset.odd) oddAt.add(offset)
    // A folded chapter's blocks are not drawn.
    if (dom.classList.contains('kt-folded')) return
    // The title block spanning the columns comes first (SPANS_COLUMNS).
    if (spanning && dom.dataset.span === '1') {
      spanEnd = y(dom.getBoundingClientRect().bottom)
      return
    }
    spanning = false
    if (node.type.name === 'list') {
      node.forEach((_item, o) => {
        const li = view.nodeDOM(offset + 1 + o) as HTMLElement | null
        // Items space with padding (no margin collapsing), inside the box.
        if (li instanceof HTMLElement) textUnits(li, offset + 1 + o, false, 0)
      })
      return
    }
    // An element (Insert ▸ Elements, Science) and a table of contents are
    // drawn by the widget after their hidden LaTeX: one whole unit, moved
    // to the next sheet rather than cut by it.
    const drawn = dom.nextElementSibling
    // A table of contents: its title with the first entry, then each
    // entry, so a long one breaks between entries as LaTeX's does.
    // A block shown as its pictures from the PDF, one a page it ran over,
    // breaks between them the same way.
    if (node.type.name === 'raw_latex' && drawn instanceof HTMLElement && (drawn.classList.contains('kt-toc') || drawn.classList.contains('kt-rl-pdf'))) {
      const rows = [...drawn.querySelectorAll<HTMLElement>('.kt-toc-row, .kt-rl-piece')]
      const top = Math.min(dom.getBoundingClientRect().top, drawn.getBoundingClientRect().top)
      const firstBottom = rows.length ? rows[0].getBoundingClientRect().bottom : drawn.getBoundingClientRect().bottom
      units.push({ top: y(top), bottom: y(firstBottom), pos: offset, kind: 'block', forced: !!dom.dataset.break, pdfStart: dom.dataset.break === 'pdf', gap: cssGap(dom) })
      rows.slice(1).forEach((r, i) => {
        const rr = r.getBoundingClientRect()
        units.push({ top: y(rr.top), bottom: y(rr.bottom), pos: offset, kind: 'toc', row: i + 1, forced: false, gap: 0 })
      })
      return
    }
    if (node.type.name === 'raw_latex' && drawn instanceof HTMLElement && drawn.classList.contains('kt-widget')) {
      const dr = drawn.getBoundingClientRect()
      const top = Math.min(dom.getBoundingClientRect().top, dr.top)
      units.push({ top: y(top), bottom: y(dr.bottom), pos: offset, kind: 'block', forced: !!dom.dataset.break, pdfStart: dom.dataset.break === 'pdf', gap: cssGap(dom) })
      return
    }
    // A paragraph with a sidebar standing in it (its text flows around the
    // sidebar): one piece, moved whole, as a figure is. A break inside it
    // would stand beside the sidebar, and the lines never settled.
    if (node.isTextblock && dom.classList.contains('kt-has-wrap')) {
      const wr = dom.getBoundingClientRect()
      units.push({ top: y(wr.top), bottom: y(wr.bottom), pos: offset, kind: 'block', forced: !!dom.dataset.break, pdfStart: dom.dataset.break === 'pdf', gap: cssGap(dom) })
      return
    }
    if (node.isTextblock) {
      // A folded chapter is only its bar: it starts no sheet of its own
      // (all the chapters folded but one left a sheet for each bar).
      const bar = dom.classList.contains('kt-chapter-folded')
      // A block that takes no room (a LaTeX setting such as \\appendix, a
      // project document's start) prints nothing either: a chapter after
      // it starts no second sheet (a PDF page found at it had left one
      // blank before each document of a thesis).
      const nothing = node.type.name === 'raw_latex' && dom.getBoundingClientRect().height < 0.5
      textUnits(dom, offset, !!dom.dataset.break && !bar, cssGap(dom), node.type.name === 'section' ? offset : undefined, dom.dataset.break === 'pdf',
        isPageBreak(node) || nothing)
      return
    }
    const r = dom.getBoundingClientRect()
    if (node.type.name === 'table') {
      // A tabular is one box in the PDF: it moves whole to the next page.
      if (wholeTable > 0 && (r.bottom - r.top) / z <= wholeTable && !tableBreaks(node)) {
        units.push({ top: y(r.top), bottom: y(r.bottom), pos: offset, kind: 'block', forced: !!dom.dataset.break, pdfStart: dom.dataset.break === 'pdf', gap: cssGap(dom),
          lag: rowLag * node.childCount || undefined })
        return
      }
      // A longtable breaks row by row across pages; the caption under the
      // table goes with the last row.
      const trs = [...dom.querySelectorAll<HTMLElement>('tr')].filter(t => !t.classList.contains('kt-page-gap'))
      let cols = 0
      node.firstChild?.forEach(c => { cols += c.attrs.colspan })
      let rowStart = offset + 1
      node.forEach((row, _o, i) => {
        const tr = trs[i]
        if (!tr) { rowStart += row.nodeSize; return }
        const rr = tr.getBoundingClientRect()
        const last = i === node.childCount - 1
        units.push({
          top: y(i === 0 ? r.top : rr.top), bottom: y(last ? r.bottom : rr.bottom),
          pos: i === 0 ? offset : rowStart, kind: i === 0 ? 'block' : 'row', forced: i === 0 && !!dom.dataset.break, pdfStart: i === 0 && dom.dataset.break === 'pdf',
          gap: i === 0 ? cssGap(dom) : 0, cols, ruled: node.attrs.style === 'grid', lag: rowLag || undefined,
        })
        rowStart += row.nodeSize
      })
      return
    }
    // Its own placement wins over the document's: [H] stays, others float.
    const own: string = node.type.name === 'figure' ? node.attrs.placement || '' : ''
    if (node.type.name === 'figure' && (own ? !own.includes('H') : floats)) {
      const dy = parseFloat(dom.dataset.ktDy || '0') || 0
      const lift = parseFloat(dom.dataset.ktLift || '0') || 0
      // Its height from its own box: lifted, it overlaps what follows it,
      // whose spacers would otherwise count inside it.
      const top = y(r.top - dy * z)
      units.push({ top, bottom: top + r.height / z, pos: offset, kind: 'block', forced: false,
        gap: cssGap(dom), float: true })
      lifted += lift
      return
    }
    units.push({ top: y(r.top), bottom: y(r.bottom), pos: offset, kind: 'block', forced: !!dom.dataset.break, pdfStart: dom.dataset.break === 'pdf', gap: cssGap(dom),
      empty: isPageBreak(node) })
  })
  // The bibliography kTeX adds after the last block (no block of its own):
  // printed text, so the page break and empty lines before it are not the
  // document's empty end - without it, a \newpage before the References
  // was left out unless the cursor was below it.
  const bib = view.dom.querySelector<HTMLElement>(':scope > .kt-autobib')
  if (bib) {
    const r = bib.getBoundingClientRect()
    if (r.height > 0.5) units.push({ top: y(r.top), bottom: y(r.bottom), pos: view.state.doc.content.size, kind: 'block', forced: false, gap: cssGap(bib) })
  }
  for (const u of units) if (u.kind === 'block' && oddAt.has(u.pos)) u.odd = true
  // Centred down its sheet (report's abstract page), however the block
  // was measured (whole, or line by line).
  for (const u of units) {
    if (u.kind !== 'block') continue
    const dom = view.nodeDOM(u.pos)
    if (dom instanceof HTMLElement && dom.dataset.centre === '1') u.centre = true
  }
  return { units, spanEnd }
}

// A page break typed in (raw \newpage and the like): it prints nothing on
// the sheet it ends.
const PAGE_BREAK_RE = /^\s*\\(?:newpage|clearpage|cleardoublepage|pagebreak)\s*$/
const isPageBreak = (node: import('prosemirror-model').Node) => node.type.name === 'raw_latex' && PAGE_BREAK_RE.test(node.textContent)

// Where the compiled PDF starts a page: a block's position, or (`inline`)
// a position inside a paragraph, whose line then starts the sheet as a
// block the PDF starts a page with does. `blanks`: empty PDF pages just
// before it (a chapter kept to a right-hand page), drawn as blank sheets.
// Where the compiled PDF printed a figure (SyncTeX, core/synctex.ts
// floatPlaces): its top-level block, the page (1-based) and where on it.
export interface PdfFloat { block: number; page: number; where: 'top' | 'bottom' | 'here' | 'page' }
// The same by the figure's position in the editor, the page as a sheet.
export interface FloatAt { sheet: number; where: PdfFloat['where'] }

export interface PageStart { pos: number; inline: boolean; blanks: number; page?: number
  // An entry of a table of contents (its row, the title's being 0).
  row?: number }

// Mark the units the compiled PDF starts its pages with as forced (a block
// by its position, a line inside a paragraph by the position it holds);
// the blank pages before each, by unit index.
function forcePageStarts(units: Unit[], pageStarts: readonly PageStart[]): Map<number, number> {
  const blanks = new Map<number, number>()
  for (const s of pageStarts) {
    let hit = -1
    if (s.row !== undefined) {
      hit = units.findIndex(u => u.kind === 'toc' && u.pos === s.pos && u.row === s.row)
      if (hit > 0) { if (!units[hit].forced) units[hit].pdfStart = true; units[hit].forced = true; units[hit].page = s.page }
    } else if (s.inline) {
      for (let i = 0; i < units.length && units[i].pos <= s.pos; i++) hit = i
      if (hit > 0 && units[hit].kind === 'inline') Object.assign(units[hit], { forced: true, gap: 0, pdfStart: !units[hit].forced, page: s.page })
      // On the block's first line (a few words in, the editor's line
      // longer than the PDF's): the block starts the page.
      else if (hit > 0 && units[hit].kind === 'block') {
        if (!units[hit].forced) units[hit].pdfStart = true
        units[hit].forced = true
        units[hit].page = s.page
      } else hit = -1
    } else {
      hit = units.findIndex(u => u.kind === 'block' && u.pos === s.pos)
      if (hit > 0) { if (!units[hit].forced) units[hit].pdfStart = true; units[hit].forced = true; units[hit].page = s.page }
    }
    // LaTeX never breaks a page between a heading and the text under it:
    // a page start found at that text (the heading's own line not matched,
    // printed with its number) is the heading's.
    if (hit > 0 && units[hit].forced && units[hit].kind === 'block' && units[hit].heading === undefined
      && units[hit - 1].heading !== undefined && !units[hit - 1].forced) {
      let h = hit - 1
      while (h > 1 && units[h - 1].heading !== undefined && !units[h].forced) h--
      if (units[h].kind === 'block' && h > 0) {
        Object.assign(units[h], { forced: true, pdfStart: true, page: units[hit].page })
        if (units[hit].pdfStart) Object.assign(units[hit], { forced: false, pdfStart: false, page: undefined })
        hit = h
      }
    }
    if (hit > 0 && s.blanks > 0) blanks.set(hit, s.blanks)
  }
  return blanks
}

// Measure the flow and work out where the sheets break.
//
// `pdfPaged`: the forced breaks are where the compiled PDF starts its
// pages. Text that overruns a sheet by a little before the next of them
// then stays on it, into the bottom margin, rather than spilling a line or
// two onto a sheet of its own: the sheet ends where the PDF page does
// (the editor's type sets a few per cent taller or shorter than TeX's).
//
// `floats`: the document's figures float (LaTeX [htbp]). One that does not
// fit in what is left of a sheet is taken out of the flow there, the text
// after it filling the sheet, and drawn at the top of the next sheet, the
// text there starting under it: where LaTeX puts it.
// The footnotes at the foot of a sheet's text area: the top of the rule
// over notes `h` px tall (paintOverlay draws them there).
export const NOTE_SEP = 10
export function footNoteTop(geo: PageGeometry, sheet: number, h: number): number {
  return (sheet + 1) * geo.heightPx - geo.bottomPx - h - 4
}

export function computeSpacers(view: EditorView, geo: PageGeometry, page: HTMLElement,
  pageStarts: readonly PageStart[] = [], pdfPaged = false,
  floats = false,
  // The PDF's page count when every one of its page starts is known
  // (pageStarts): pages then break only there, as the PDF's do. A page
  // drawn a little taller than LaTeX sets it runs into its bottom margin
  // rather than spilling onto a sheet of its own (a nearly blank sheet,
  // and one more than the PDF).
  pdfPages = 0,
  // The text unchanged since that PDF: a page that runs long stays one
  // page (the next starts lower on the next sheet) rather than breaking
  // at the paper's edge, which is only for text typed since.
  pdfFresh = false,
  // The PDF's page count, its starts known or not: with the text unchanged
  // since it (pdfFresh), the pages between two starts found never number
  // more than the PDF's there (a page start not found left the editor to
  // break where its own type overflows, a sheet or two more than the PDF).
  pdfTotal = 0,
  // The breaks standing now: one found a few characters from where it
  // already stands, in the same paragraph, stays (see steadied).
  old: readonly Spacer[] = [],
  // Where the text first differs from the compiled PDF's (null: it does
  // not, or there is no PDF). From there on a sheet ends at the foot of
  // the text as typed, at once: text pushed past it (Enter, a pasted
  // paragraph) goes to the next sheet instead of running into the bottom
  // margin until the next compile. Before it, the pages stay the PDF's.
  editedFrom: number | null = null,
  // Where the PDF printed each floating figure (by its position): drawn
  // on that sheet, at its top, at its foot (the text there ending above
  // it), on a sheet of its own, or where it stands in the text - not
  // guessed. A figure without one is placed as below.
  floatAt: ReadonlyMap<number, FloatAt> = new Map(),
  // Each footnote's mark and the height of its note. LaTeX sets the notes
  // at the foot of the text area of the page their mark is on, and the
  // text there ends above them: a line that would run into them goes to
  // the next sheet, even where the PDF's pages are followed (the editor's
  // type a little taller than TeX's must not write over the notes).
  notes: readonly { pos: number; height: number }[] = []): { spacers: Spacer[]; measure: PageMeasure } {
  const root = view.dom as HTMLElement
  const z = zoomOf(page) || 1
  // y from the top of the first sheet.
  const origin = page.getBoundingClientRect().top
  const yOf = (clientY: number) => (clientY - origin) / z
  // Spacer heights currently in the flow, by DOM element.
  const gaps = [...root.querySelectorAll<HTMLElement>('.kt-page-gap')].map(el => {
    const r = el.getBoundingClientRect()
    const h = el.classList.contains('kt-page-gap-block')
      ? r.height / z + (parseFloat(el.style.marginBottom || '0') || 0)
      : r.height / z
    return { at: yOf(r.top), height: h }
  })
  // Natural y: measured y less the spacers above it.
  const natural = (v: number) => {
    let s = 0
    for (const g of gaps) if (g.at < v - 0.01) s += g.height
    return v - s
  }
  const { units } = collectUnits(view, c => natural(yOf(c)), floats, z,
    geo.heightPx - geo.topPx - geo.bottomPx)
  // The line a mid-paragraph page start falls on: the last line unit at or
  // before it.
  const blanks = forcePageStarts(units, pageStarts)

  const H = geo.heightPx
  const contentTop = (k: number) => k * H + geo.topPx
  // LaTeX's \textfloatsep: between the figures at a page's top or foot
  // and the text.
  const floatSep = 26
  // The figures the PDF printed at a page's foot: the text on that sheet
  // ends above them, by sheet.
  const footFloats = new Map<number, { pos: number; box: number; gap: number }[]>()
  for (const u of units) {
    const at = u.float ? floatAt.get(u.pos) : undefined
    if (at?.where === 'bottom') {
      if (!footFloats.has(at.sheet)) footFloats.set(at.sheet, [])
      footFloats.get(at.sheet)!.push({ pos: u.pos, box: u.bottom - u.top, gap: u.gap })
    }
  }
  const footCut = (k: number) => { const fs = footFloats.get(k); return fs ? fs.reduce((a, f) => a + f.box, 0) + 10 * (fs.length - 1) + floatSep : 0 }
  const contentBottom = (k: number) => (k + 1) * H - geo.bottomPx - footCut(k)
  const slack = pdfPaged ? geo.bottomPx * 0.6 : 0
  // Where the next forced break is, from each unit.
  const nextForced: number[] = new Array(units.length)
  for (let i = units.length - 1, n = units.length; i >= 0; i--) {
    nextForced[i] = n
    if (units[i].forced) n = i
  }
  // The PDF page the next page start found begins, from each unit: the
  // sheets before it are the PDF's pages before it.
  const nextPage: number[] = new Array(units.length)
  for (let i = units.length - 1, p = pdfTotal ? pdfTotal + 1 : Infinity; i >= 0; i--) {
    nextPage[i] = p
    if (units[i].page) p = units[i].page!
  }
  const bounded = pdfFresh && pdfTotal > 0
  // Empty lines right before a page break or a chapter: the PDF leaves
  // them out (serializer), so they start no sheet of their own.
  const beforeBreak: boolean[] = new Array(units.length).fill(false)
  for (let i = units.length - 1, brk = false; i >= 0; i--) {
    const u = units[i]
    const nothing = !!u.empty
    beforeBreak[i] = nothing && brk
    if (u.forced) brk = !u.pdfStart
    else if (!nothing) brk = false
  }
  // Empty lines (and page breaks) ending the document print nothing (the
  // serializer leaves them out): they start no sheet.
  let lastReal = units.length - 1
  while (lastReal >= 0 && units[lastReal].empty) lastReal--
  // Unless the caret is in them: typing goes there (Enter at the end, a
  // page break to write on).
  if (lastReal + 1 < units.length && view.state.selection.head >= units[lastReal + 1].pos) lastReal = units.length - 1
  const spacers: Spacer[] = []
  let shift = 0
  let k = 0
  let first = true
  // The notes whose marks are in each unit: the unit starting last at or
  // before the mark (a line unit starts where its line does).
  const notesIn = new Map<number, number>()
  for (const n of notes) {
    let best = -1
    units.forEach((u, j) => { if (u.pos <= n.pos && (best < 0 || u.pos >= units[best].pos)) best = j })
    if (best >= 0) notesIn.set(best, (notesIn.get(best) ?? 0) + n.height)
  }
  const unitNotes = (i: number): number => notesIn.get(i) ?? 0
  const noteH = new Map<number, number>()
  // \skip\footins: between the text and the rule over the notes.
  const noteSep = NOTE_SEP
  const noteTop = (sheet: number, extra: number) => {
    const h = (noteH.get(sheet) ?? 0) + extra
    return h > 0 ? footNoteTop(geo, sheet, h) - noteSep : Infinity
  }
  // Floating figures waiting for the top of the next sheet: where each is
  // drawn now (its top), its height and the space it gave up.
  let pending: { pos: number; top: number; box: number; lift: number }[] = []
  const capacity = H - geo.bottomPx - geo.topPx
  // A heading stays with what follows it (LaTeX allows no page break
  // after a heading): where the first line or object under each heading
  // ends, by the heading's first unit; headings straight after one
  // another go together.
  const keepEnd: number[] = new Array(units.length).fill(0)
  for (let i = 0; i < units.length; i++) {
    const u = units[i]
    if (u.heading === undefined || (i > 0 && units[i - 1].heading === u.heading)) continue
    let j = i
    while (j + 1 < units.length && units[j + 1].heading !== undefined && !units[j + 1].forced) j++
    if (j + 1 < units.length && !units[j + 1].forced && !units[j + 1].float && !units[j + 1].empty) j++
    if (j > i && units[j].bottom - u.top <= capacity * 0.7) keepEnd[i] = units[j].bottom
  }
  // Figures the PDF printed at the top of a later page, or on a page of
  // their own: the sheet each waits for.
  let waiting: { pos: number; top: number; box: number; lift: number; sheet: number; alone?: boolean }[] = []
  // The pending figures at the top of sheet `sheet`: their spacers, and
  // the height they take there.
  const placePending = (sheet: number): number => {
    // Those the PDF printed on this sheet (or one passed over) join them.
    const due = waiting.filter(w => w.sheet <= sheet)
    if (due.length) { waiting = waiting.filter(w => w.sheet > sheet); pending = [...due, ...pending] }
    if (!pending.length) return 0
    let at = contentTop(sheet)
    // A page of floats alone: LaTeX centres them down the page.
    if (pending.every(p => 'alone' in p && p.alone)) {
      const total = pending.reduce((a, p) => a + p.box, 0) + 10 * (pending.length - 1)
      at += Math.max(0, (capacity - total) / 2)
    }
    for (const p of pending) {
      spacers.push({ pos: p.pos, height: p.lift, kind: 'float', dy: at - p.top })
      at += p.box + 10
    }
    pending = []
    return at - 10 - contentTop(sheet) + floatSep
  }
  // Something but empty lines on the current sheet: a PDF page start found
  // by its first text, with empty lines above it, belongs to the sheet
  // those lines began (they are the top of that page, not one of their own).
  let sheetText = false
  // The bottom of what is placed so far.
  let lastBottom = 0
  // The current sheet began with text that ran on past the PDF's page.
  let ranOn = false
  // What the lines on the current sheet are short of their true height
  // (Unit.lag): the sheet is full that much sooner.
  let lag = 0
  units.forEach((u, i) => {
    if (i > lastReal && lastReal >= 0) return
    const t = u.top + shift
    // A heading is placed as tall as itself and the line under it.
    const own = u.bottom + shift
    const drawn = keepEnd[i] ? Math.max(own, keepEnd[i] + shift) : own
    const ownLag = u.lag ?? 0
    // Where it would end with the lines above it at their true height.
    const b = drawn + lag + ownLag
    const reach = lastBottom
    if (own - t > 1 && !u.empty) lastBottom = Math.max(lastBottom, own)
    // PDF paging: the sheet is the PDF page's, however long it runs.
    // A forced break goes to the sheet after the one the text before it
    // is on, not after the one its own top margin reaches (a chapter's
    // drop ran past the sheet's end: a blank sheet before the chapter).
    if (!pdfPages && !bounded) k = Math.max(k, Math.floor((u.forced && !first ? reach - 1 : t) / H))
    // Where the PDF printed it: at a page's foot, drawn there (the text on
    // that sheet ends above it); at the top of a later page or on a page
    // of its own, it waits for that sheet; in the text, it stays.
    const pdfAt = u.float ? floatAt.get(u.pos) : undefined
    if (pdfAt && pdfAt.where !== 'here' && !(pdfAt.where !== 'bottom' && pdfAt.sheet <= k)) {
      const box = u.bottom - u.top
      if (pdfAt.where === 'bottom') {
        const fs = footFloats.get(pdfAt.sheet) ?? []
        let y = (pdfAt.sheet + 1) * H - geo.bottomPx
        for (let j = fs.length - 1; j >= 0 && fs[j].pos !== u.pos; j--) y -= fs[j].box + 10
        spacers.push({ pos: u.pos, height: box + u.gap, kind: 'float', dy: y - box - t })
      } else waiting.push({ pos: u.pos, top: t, box, lift: box + u.gap, sheet: pdfAt.sheet, alone: pdfAt.where === 'page' })
      shift -= box + u.gap
      first = false
      return
    }
    if (u.float && !pdfAt) {
      const box = u.bottom - u.top
      const fits = b <= contentBottom(k) + 0.5 || t <= contentTop(k) + 1
      // Here when it fits and no figure before it waits (floats keep their
      // order); too tall for any sheet's top, it is not moved.
      if (box <= capacity * 0.95 && (!fits || pending.length || (u.forced && !first))) {
        pending.push({ pos: u.pos, top: t, box, lift: box + u.gap })
        shift -= box + u.gap
        first = false
        return
      }
    }
    let move = false
    let want = 0
    // The rest of this PDF page fits in the margin's slack.
    const fitsSlack = () => {
      if (!slack) return false
      let end = b
      for (let j = i + 1; j < nextForced[i]; j++) end = Math.max(end, units[j].bottom + shift)
      return end <= contentBottom(k) + slack
    }
    let skip = 0
    // The notes of the marks on this line: on this sheet, with the line.
    const ownNotes = unitNotes(i)
    // Running into the notes at this sheet's foot (its own, or those of
    // the lines above it): the next sheet.
    const intoNotes = !u.empty && !u.float && t > contentTop(k) + 1 && b > noteTop(k, ownNotes) + 0.5
    // Nothing printed on the sheet yet (empty lines, which the PDF leaves
    // out before a new page): a page break or chapter starts no new sheet,
    // as LaTeX's \newpage on an empty page does not.
    // Text reaching the paper's edge (the editor's type a little taller
    // than TeX's) goes to the next sheet whatever the PDF does: never across
    // the gap between sheets.
    const pastEdge = drawn > (k + 1) * H - geo.bottomPx * 0.35
    // Typed since the PDF: the sheet's own foot, not the PDF's page.
    const typed = editedFrom !== null && u.pos >= editedFrom
    // A sheet begun that way stands for the PDF's next page: its start, when
    // it comes, starts no sheet of its own.
    if (u.forced && !first && sheetText && !(u.pdfStart && ranOn)) {
      move = true
      ranOn = false
      skip = blanks.get(i) ?? 0
      // A right-hand page (no PDF to say where its blank pages are): the
      // left-hand one before it stays blank.
      if (u.odd && !pageStarts.length && (k + 1 + skip) % 2 === 1) skip += 1
      want = contentTop(k + 1 + skip) + u.gap
    } else if (intoNotes && !(u.forced && !first)) {
      move = true
      want = contentTop(k + 1)
      ranOn = !!pdfPages || (bounded && k + 1 >= nextPage[i] - 1)
    } else if (b > contentBottom(k) + 0.5 && t > contentTop(k) + 1 && (typed || !fitsSlack())
      // PDF paging: only near the paper's edge, not into the bottom margin.
      && (pastEdge || typed || (!pdfPages
      // A sheet more than the PDF has before its next page start: no.
      && (!bounded || k + 1 < nextPage[i] - 1)))
      && !beforeBreak[i]) {
      // Does not fit: the next sheet, with the gap above it dropped.
      move = true
      want = contentTop(k + 1)
      ranOn = !!pdfPages || (bounded && k + 1 >= nextPage[i] - 1)
    } else if (u.forced && u.pdfStart && ranOn) ranOn = false
    // Carried over the foot of a sheet by the space above it alone, into
    // the next sheet's top margin (a folded chapter's bar under another,
    // a heading's space at the very foot): down to where the text starts.
    else if (!pdfPages && !bounded && k > 0 && !first && !u.float && t < contentTop(k) - 1 && b > k * H) {
      const h = contentTop(k) - t
      spacers.push({ pos: u.pos, height: h, kind: u.kind, cols: u.cols, ruled: u.ruled, row: u.row })
      shift += h
      sheetText = false
    }
    if (move) {
      // The figures waiting go to the top of the new sheet, this unit
      // under them.
      want += placePending(k + 1 + skip)
      // Down the sheet as report sets its abstract page: \\vfil above it,
      // \\vfil and the ragged bottom's \\vfil below - a third of the room
      // above, two thirds below.
      if (u.centre) {
        let end = u.bottom
        for (let j = i + 1; j < nextForced[i]; j++) end = Math.max(end, units[j].bottom)
        want += Math.max(0, (capacity - (end - u.top) - u.gap) / 3)
      }
      // A spacer before a block sits above its margin; a page that ran
      // long (PDF paging) leaves its next start where it is.
      const h = Math.max(0, want - t)
      spacers.push({ pos: u.pos, height: h, kind: u.kind, cols: u.cols, ruled: u.ruled, row: u.row })
      shift += h
      k += 1 + skip
      sheetText = false
      lag = 0
    }
    lag += ownLag
    if (ownNotes) noteH.set(k, (noteH.get(k) ?? 0) + ownNotes)
    if (!u.empty) sheetText = true
    first = false
  })
  let last = 0
  units.forEach((u, i) => { if (i <= lastReal || lastReal < 0) last = Math.max(last, u.bottom) })
  last += shift
  // Figures still waiting at the end: a sheet of their own after the text
  // (the sheet the PDF printed them on, when it said).
  if (pending.length || waiting.length) {
    const sheet = Math.max(k + 1, ...waiting.map(w => w.sheet))
    last = Math.max(last, contentTop(sheet) + placePending(sheet))
  }
  const sheets = Math.max(pdfPages, 1, Math.ceil(Math.max(1, last) / H))
  steadied(view, spacers, old, true)
  return { spacers, measure: { sheets } }
}

// Columns: where each sheet starts (_column_slots over a flow measured
// one column wide), then the spanning spacers that put each sheet's share
// on a sheet of its own.
// `shrink[k]` takes px off sheet k's columns: a row of CSS columns
// balances a little differently from Qt's fill, and a sheet whose row ran
// past its bottom margin gives up its last lines on the next round.
//
// `pageStarts` / `pdfPaged` as for computeSpacers: each compiled PDF page
// starts a sheet, and a sheet overrunning a little before the next one
// keeps its text rather than moving it on.
export function computeColumnSpacers(view: EditorView, geo: PageGeometry, page: HTMLElement,
  old: readonly Spacer[], shrink: number[], pageStarts: readonly PageStart[] = [],
  pdfPaged = false, columnStarts: readonly PageStart[] = [],
  // Each footnote's mark and the height of its note, set at the foot of
  // its column inside the text area, as LaTeX does.
  foot: { notes: readonly { pos: number; height: number }[] } = { notes: [] },
  // By sheet: px to take off the spanner before it. Each sheet's text is
  // read where it really starts; WebKit set every sheet a couple of px
  // lower than the one before, which added up to a line or two a sheet
  // given away at the foot, and a sheet more at the end.
  nudge: number[] = [],
): { spacers: Spacer[]; measure: PageMeasure } {
  const z = zoomOf(page) || 1
  const yOf = (clientY: number) => (clientY - page.getBoundingClientRect().top) / z
  const H = geo.heightPx
  const top = geo.topPx
  const limit = H - geo.bottomPx

  // One column wide, spacers hidden: Qt's flow. Measured with the columns
  // off altogether: inside a column layout WebKit kept the title spanning
  // the columns at a stale place (after all the text), the text measured
  // a title's height too high, and every sheet ran that far past its foot.
  page.classList.remove('kt-cols')
  page.classList.add('kt-col-measure')
  let measured: ReturnType<typeof collectUnits>
  try {
    void page.offsetHeight
    measured = collectUnits(view, yOf)
  } finally {
    page.classList.remove('kt-col-measure')
    page.classList.add('kt-cols')
    void page.offsetHeight
    refreshColumns(page)
  }
  // The title spanning the columns ends before the first line under it:
  // WebKit placed that block's box wrongly (far down the flow) while the
  // columns were measured, and the first sheet started past its own text.
  const firstTop = measured.units.length ? measured.units[0].top : null
  let spanEnd = measured.spanEnd !== null && firstTop !== null && measured.spanEnd > firstTop ? firstTop : measured.spanEnd
  // No title spanning the columns: they start where the first text does
  // (under whatever stands above it), not at the top margin.
  if (spanEnd === null && firstTop !== null) spanEnd = firstTop - (measured.units[0].gap ?? 0)
  // A table that fits in one column moves whole to the next column, as in
  // the PDF (a column break cannot go between two rows of the page).
  const colRoom = limit - top
  const units: Unit[] = []
  const joined = new Map<number, number>()
  for (let i = 0; i < measured.units.length; i++) {
    const u = measured.units[i]
    let j = i
    while (j + 1 < measured.units.length && measured.units[j + 1].kind === 'row') j++
    // A heading is one unit with the first line after it (LaTeX keeps a
    // heading whole and with its text; WebKit moved a split heading's
    // lines to the next column on its own).
    if (u.heading !== undefined) {
      while (j + 1 < measured.units.length && measured.units[j + 1].heading === u.heading) j++
      if (j + 1 < measured.units.length && !measured.units[j + 1].forced) j++
    }
    if (j > i && measured.units[j].bottom - u.top <= colRoom) {
      units.push({ ...u, bottom: measured.units[j].bottom })
      // A block taken into the unit before it (the first line under a
      // heading): a page or column the PDF starts there starts at the unit.
      for (let k = i + 1; k <= j; k++) if (measured.units[k].kind === 'block') joined.set(measured.units[k].pos, u.pos)
      i = j
    } else units.push(u)
  }
  const atUnit = (starts: readonly PageStart[]) => starts.map(st => (!st.inline && joined.has(st.pos) ? { ...st, pos: joined.get(st.pos)! } : st))
  pageStarts = atUnit(pageStarts)
  columnStarts = atUnit(columnStarts)
  // The sheets the document itself starts (a chapter, \\newpage), before
  // the PDF's page starts are added.
  const ownStart = new Set(units.filter(u => u.forced))
  forcePageStarts(units, pageStarts)
  // WebKit cannot start a new sheet (a spanner) inside a list: it drew the
  // item twice and ran the rest into a third column off the page. So a
  // sheet never begins inside a list: each unit's list (its first unit's
  // index, or -1), and the PDF's page starts inside one moved to its start.
  const listFirst: number[] = units.map(() => -1)
  // The position before each unit's list (the top-level block).
  const listPos: number[] = units.map(() => -1)
  {
    const doc = view.state.doc
    let key: number | null = null, first = -1
    units.forEach((u, i) => {
      let k: number | null = null
      try {
        const $p = doc.resolve(u.pos)
        if ($p.depth === 0) k = $p.nodeAfter?.type.name === 'list' ? u.pos : null
        else if ($p.node(1).type.name === 'list') k = $p.before(1)
      } catch { k = null }
      if (k === null) { key = null; return }
      if (k !== key) { key = k; first = i }
      listFirst[i] = first
      listPos[i] = k
    })
    units.forEach((u, i) => {
      if (u.forced && listFirst[i] >= 0 && listFirst[i] < i) { u.forced = false; units[listFirst[i]].forced = true }
    })
  }
  // The PDF's own column starts (a document set in columns, compiled):
  // the editor's columns break exactly there, as LaTeX's do.
  const colForced = new Set<Unit>()
  for (const s of columnStarts) {
    let hit = -1
    if (s.inline) {
      // The line it falls in: its block's first line breaks before the
      // block (a PDF column starting with "• Home: the clipboard, ...").
      for (let i = 0; i < units.length && units[i].pos <= s.pos; i++) hit = i
    } else hit = units.findIndex(u => u.kind === 'block' && u.pos === s.pos)
    if (hit > 0 && !units[hit].forced) colForced.add(units[hit])
  }
  const followPdf = colForced.size > 0
  // Following the PDF's columns, a column may use its whole bottom margin
  // before a break of the editor's own: an extra sheet the PDF does not
  // have is worse than a few lines low (narrow columns set looser than
  // TeX's).
  // The bottom margin stays empty, as Page Setup sets it: no column runs
  // into it (it held the page number and the footnotes). A column the
  // editor sets taller than TeX's breaks a line or two early instead.
  const slack = 0
  // How far each rendered sheet's text runs past its bottom margin: from
  // the lines themselves (the last sheet too, which has no spanner after
  // it; WebKit also placed a spanner's box wrongly).
  if (old.length && old.every(s => s.kind === 'span' || s.kind === 'col' || s.kind === 'fill')) {
    // The lowest line of each column of each sheet, and the room its
    // footnotes take at that column's foot.
    const pageLeft = page.getBoundingClientRect().left
    const colW = (geo.widthPx - geo.leftPx - geo.rightPx - (geo.cols - 1) * geo.colGapPx) / geo.cols
    const colOf = (clientX: number) => Math.max(0, Math.min(geo.cols - 1,
      Math.floor(((clientX - pageLeft) / z - geo.leftPx) / (colW + geo.colGapPx))))
    const tops: number[] = []
    const lowest = new Map<string, number>()
    const noteRoom = new Map<string, number>()
    // Text WebKit ran into a column past the last (right of the page): a
    // row taller than measured overflows sideways, not down.
    const sideways: number[] = []
    const textRight = geo.widthPx - geo.rightPx + 2
    const blockPast = new Map<Element, boolean>()
    const pastLast = (n: Node): boolean => {
      let el: Element | null = n.parentElement
      while (el && el.parentElement !== view.dom) el = el.parentElement
      if (!el) return true
      let hit = blockPast.get(el)
      if (hit === undefined) {
        // Its fragment in this column: the leftmost of the block's boxes
        // right of the text (a block may run over several columns).
        const boxes = [...el.getClientRects()].filter(r => (r.left - pageLeft) / z > textRight - 4)
        hit = boxes.length > 0 && boxes.every(r => r.width / z <= colW + 24)
        blockPast.set(el, hit)
      }
      return hit
    }
    const walk = document.createTreeWalker(view.dom, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.nodeValue?.trim() || (n.parentElement?.closest('.kt-page-gap, .kt-labels'))) continue
      const r = document.createRange()
      r.selectNodeContents(n)
      for (const b of r.getClientRects()) {
        const y0 = yOf(b.top), y1 = yOf(b.bottom)
        const i = Math.floor(y0 / H)
        const k = `${i},${colOf(b.left + 1)}`
        if (i >= 0 && y1 > (lowest.get(k) ?? -Infinity)) lowest.set(k, y1)
        if (i >= 1 && y0 - i * H < (tops[i] ?? Infinity) && (b.left - pageLeft) / z <= textRight) tops[i] = y0 - i * H
        // In a column past the last: its whole block stands right of the
        // text. (A table or an element wider than its column only sticks
        // out of it, as in the PDF; taken for a column too many, it took a
        // quarter off every sheet it stood on.)
        if (i >= 0 && (b.left - pageLeft) / z > textRight && pastLast(n)) sideways[i] = (sideways[i] ?? 0) + (y1 - y0)
      }
    }
    for (const nt of foot.notes) {
      let c: { left: number; top: number }
      try { c = view.coordsAtPos(nt.pos) } catch { continue }
      const k = `${Math.floor(yOf(c.top) / H)},${colOf(c.left + 1)}`
      noteRoom.set(k, (noteRoom.get(k) ?? 0) + nt.height)
    }
    // How far below its top margin each sheet's text really starts: read
    // on the sheets that start with running text (a paragraph, or one
    // going on from the sheet before), whose first line stands at the top
    // margin, and carried over the others. WebKit set every sheet a couple
    // of px lower than the one before; that is taken off the spanner
    // before the sheet (nudge), and is not counted as text running past
    // the foot (it was, and every sheet gave up a line or two for it).
    const drift: number[] = [0]
    {
      const doc = view.state.doc
      let carry = 0
      old.filter(sp => sp.kind === 'span').forEach((sp, k) => {
        const at = tops[k + 1]
        let plain = sp.inline === true
        if (!plain) {
          const dom = view.nodeDOM(sp.pos)
          plain = doc.nodeAt(sp.pos)?.type.name === 'paragraph' && !(dom instanceof HTMLElement && dom.dataset.break)
        }
        if (at !== undefined && plain && Math.abs(at - top - carry) <= 8) {
          const step = at - top - carry
          if (Math.abs(step) > 0.4) nudge[k + 1] = Math.max(-30, Math.min(30, (nudge[k + 1] ?? 0) + step))
          carry = at - top
        }
        drift[k + 1] = carry
      })
    }
    // Against what the column may use, and never more than a quarter of a
    // column: the correction added up round after round and once left a
    // sheet almost empty.
    const overBy: number[] = []
    for (const [k, y] of lowest) {
      const i = Number(k.split(',')[0])
      overBy[i] = Math.max(overBy[i] ?? 0, y - (drift[i] ?? drift[drift.length - 1] ?? 0) - (i * H + limit + slack - (noteRoom.get(k) ?? 0)))
    }
    // Text in a column too many gives up a few lines a round, not all of
    // it at once: while the breaks were still settling a whole column's
    // text could stand there for one round, and the sheet lost a quarter
    // of its columns for good (seen in WebKit).
    sideways.forEach((h, i) => { overBy[i] = Math.max(overBy[i] ?? 0, Math.min(h, (limit - top) * 0.05)) })
    overBy.forEach((over, i) => {
      if (over > 1) shrink[i] = Math.min((shrink[i] ?? 0) + over, (limit - top) * 0.25)
    })
  }
  const starts: Unit[] = []
  // Column breaks and fillers: every column of every sheet is padded to
  // the sheet's bottom margin and each next column is a forced break, so
  // the browser has nothing left to balance (WebKit balanced a row too
  // short and ran its text into a third column off the page).
  const extra: Spacer[] = []
  let sheet = 0
  const flowTop = units.length ? units[0].top : top
  const span = spanEnd ?? flowTop
  const colTop = () => (sheet === 0 ? (spanEnd ?? top) : top)
  let usedFrom = span
  let vy = spanEnd ?? top
  let col = 0
  let atStart = true
  let prevBottom = span
  const target = () => limit - (shrink[sheet] ?? 0)
  // Where each sheet's row of columns ends (sheet coordinates): its
  // spanner then reaches exactly the next sheet's top margin.
  const rowEnds: number[] = []
  let rowEnd = 0
  // A filler's height is set once its row's end is known (all the
  // row's columns end at the same height, or WebKit balances again).
  const pending: { sp: Spacer; endY: number; sheet: number }[] = []
  const fill = (pos: number, inline: boolean, endY: number) => {
    rowEnd = Math.max(rowEnd, endY, target())
    const sp: Spacer = { pos, height: 0, kind: 'fill', inline }
    pending.push({ sp, endY, sheet })
    extra.push(sp)
  }
  // The empty columns left on a sheet: a break and a full filler each.
  const fillRest = (pos: number, inline: boolean) => {
    for (let c = col + 1; c < geo.cols; c++) {
      extra.push({ pos, height: 0, kind: 'col', inline })
      fill(pos, inline, colTop())
    }
  }
  // The top of the next unit the PDF starts a page with, for each unit.
  const nextForced: number[] = new Array(units.length).fill(Infinity)
  for (let i = units.length - 2; i >= 0; i--) nextForced[i] = units[i + 1].forced ? units[i + 1].top : nextForced[i + 1]
  // The footnotes each unit holds (their notes' heights).
  const noteOf = (ui: number) => {
    const from = units[ui].pos, to = ui + 1 < units.length ? units[ui + 1].pos : Infinity
    let h = 0
    for (const n of foot.notes) if (n.pos >= from && n.pos < to) h += n.height
    return h
  }
  // The notes of the column being filled.
  let noteH = 0
  // The first unit of the column being filled.
  let colStart = 0
  for (let ui = 0; ui < units.length; ui++) {
    let u = units[ui]
    const uNote = foot.notes.length ? noteOf(ui) : 0
    const notes = noteH + uNote
    // The last column of a PDF-paged sheet may run into the margin's slack
    // (not one with footnotes: they stand at the text area's foot).
    const room = target() - notes + (!notes && (col === geo.cols - 1 || followPdf) ? slack : 0)
    let over = vy + (u.bottom - usedFrom) > room
    // A line or two before the PDF's next page: kept on this sheet, low in
    // its margin, rather than alone on a sheet the PDF does not have.
    if (over && pdfPaged && !notes && !u.forced && col === geo.cols - 1 && nextForced[ui] - u.top <= geo.bottomPx * 0.35
      && vy + (nextForced[ui] - usedFrom) <= limit) over = false
    let colBreak = colForced.has(u) && col < geo.cols - 1
    // A column or page the PDF is said to start here, with the column not
    // half full and nothing tall coming: LaTeX fills its columns, so the
    // start was found at the wrong place (the same words printed twice).
    // It is let go rather than leave most of a sheet empty.
    let pdfForced = u.forced && !ownStart.has(u)
    // (A page start on the first sheet may be right: a title page is short.)
    if (!over && ((pdfForced && sheet > 0) || colBreak)) {
      const full = room - colTop()
      const used = vy + (prevBottom - usedFrom) - colTop()
      let tall = 0
      for (let k = ui; k < Math.min(units.length, ui + 3); k++) tall = Math.max(tall, units[k].bottom - units[k].top)
      if (full > 0 && used < full * 0.5 && tall < full * 0.3) { pdfForced = false; colBreak = false; if (u.forced && !ownStart.has(u)) u.forced = false }
    }
    if (atStart || !(over || u.forced || colBreak)) { atStart = false; prevBottom = u.bottom; noteH += uNote; continue }
    noteH = uNote
    // A new sheet inside a list that began lower in this column: the
    // sheet ends before the list instead (see listFirst).
    const lf = listFirst[ui]
    if ((u.forced || col === geo.cols - 1) && lf > colStart && lf < ui) {
      ui = lf
      u = units[ui]
      prevBottom = units[ui - 1].bottom
      noteH = foot.notes.length ? noteOf(ui) : 0
    }
    // A sheet starting at a list starts before the list, not inside it
    // before its first item.
    if ((u.forced || col === geo.cols - 1) && listFirst[ui] === ui && listPos[ui] >= 0 && u.pos !== listPos[ui]) {
      u = { ...u, kind: 'block', pos: listPos[ui] }
    }
    const inline = u.kind === 'inline'
    // This column ends here: padded down to the bottom margin.
    fill(u.pos, inline, vy + (prevBottom - usedFrom))
    if (u.forced || col === geo.cols - 1) {
      // The bottom margin stays empty, so a sheet ends before the PDF's
      // page does: when only a few lines are left before the PDF's next
      // page start, they would stand alone on a sheet. That page start is
      // let go and the text flows on instead.
      if (pdfPaged && !u.forced && nextForced[ui] - u.top <= (limit - top) * 0.3) {
        for (let k = ui + 1; k < units.length; k++) if (units[k].forced) { units[k].forced = false; break }
        for (let k = ui; k >= 0 && nextForced[k] !== Infinity; k--) nextForced[k] = Infinity
      }
      fillRest(u.pos, inline)
      rowEnds.push(rowEnd)
      rowEnd = 0
      // A row break needs a block for the spanner: never inside a table.
      starts.push(u.kind === 'row' ? { ...u, kind: 'block' } : u)
      col = 0
      sheet += 1
    } else {
      // A column break inside a table goes before the table's block.
      extra.push({ pos: u.pos, height: 0, kind: 'col', inline })
      col += 1
    }
    vy = colTop()
    // A chapter (a sheet the document starts) keeps its large space above
    // under the spanner ("Chapter 5"); WebKit drops other blocks' margins at
    // a break.
    usedFrom = u.top - (u.kind === 'block' && col === 0 && ownStart.has(u) ? u.gap : 0)
    prevBottom = u.bottom
    colStart = ui
  }
  // The last sheet: its columns filled too (the text stays in the first
  // ones, as LaTeX fills the left column first).
  if (units.length) {
    const end = view.state.doc.content.size
    fill(end, false, vy + (prevBottom - usedFrom))
    fillRest(end, false)
  }
  rowEnds.push(rowEnd)
  for (const f of pending) f.sp.height = Math.max(0, (rowEnds[f.sheet] ?? 0) - f.endY)
  // Fillers of no height are left out.
  for (let i = extra.length - 1; i >= 0; i--) if (extra[i].kind === 'fill' && extra[i].height < 0.5) extra.splice(i, 1)

  // Each spanner ends where the next sheet's text begins. Every column is
  // filled down to its sheet's bottom margin (less its shrink), so the
  // spanner starts there and its height is known: the rest of the sheet
  // and the next one's top margin (not measured: WebKit reported a
  // spanner's place wrongly and the next sheet's text began too early).
  let spacers: Spacer[] = starts.map((u, i) => ({
    pos: u.pos, height: H - Math.max(rowEnds[i] ?? 0, limit - (shrink[i] ?? 0)) + top - (nudge[i + 1] ?? 0), kind: 'span' as const, inline: u.kind === 'inline',
  }))
  // At one place: the filler ending a column, then the break (column or
  // sheet), then the next column's breaks and fillers, in that order.
  const order = (sp: Spacer) => (sp.kind === 'span' ? 1 : 0)
  spacers = [...extra.map((e, i) => ({ e, i })), ...spacers.map((e, i) => ({ e, i: 1e6 + i }))]
    .sort((a, b) => a.e.pos - b.e.pos || order(a.e) - order(b.e) || a.i - b.i).map(x => x.e)
  steadied(view, spacers, old, false)
  return { spacers, measure: { sheets: starts.length + 1 } }
}

// A break inside a paragraph that falls in a hyphenated word: with the
// break's own spacer standing in the word, the browser no longer
// hyphenates it there, the line (measured again) starts a few characters
// away, the break follows it, the word is whole again, and so on for ever
// (the breaks never settled, and the page was left wherever the last
// round stopped: a line in a margin, an element across the gap). A break
// found a few characters from where it already stands, in the same
// paragraph, stays there (and, on one column, as tall).
function steadied(view: EditorView, spacers: Spacer[], old: readonly Spacer[], height: boolean): void {
  const inside = (sp: Spacer) => sp.inline || sp.kind === 'inline'
  const stood = old.filter(inside)
  if (!stood.length) return
  const doc = view.state.doc
  const sameBlock = (a: number, b: number) => {
    try { const x = doc.resolve(a), y = doc.resolve(b); return x.depth > 0 && x.parent === y.parent && x.start() === y.start() } catch { return false }
  }
  for (const sp of spacers) {
    if (!inside(sp) || stood.some(o => o.pos === sp.pos)) continue
    const near = stood.find(o => o.kind === sp.kind && Math.abs(o.pos - sp.pos) <= 14 && sameBlock(o.pos, sp.pos))
    if (!near) continue
    sp.pos = near.pos
    if (height && Math.abs(near.height - sp.height) < 12) sp.height = near.height
  }
}

export function sameSpacers(a: readonly Spacer[], b: readonly Spacer[]): boolean {
  return a.length === b.length && a.every((s, i) =>
    s.pos === b[i].pos && s.kind === b[i].kind && Math.abs(s.height - b[i].height) < 0.75
    && Math.abs((s.dy ?? 0) - (b[i].dy ?? 0)) < 0.75)
}
