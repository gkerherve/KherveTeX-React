// SyncTeX: where each line of the LaTeX source was set in the PDF.
//
// tectonic writes document.synctex.gz beside the PDF (--synctex). The file
// lists, page by page, the boxes TeX shipped out, each tagged with the
// input file and line it came from. That is how the page view shows a
// block of LaTeX it cannot draw itself (an algorithm2e listing, a TikZ
// picture, any package's environment) as its own piece of the compiled
// page, in place of the code.
//
// Only what that needs is read: the input files, and each page's boxes and
// rules as a tree. A box is "of" a block when it and every box inside it
// come from the block's lines.

// TeX's scaled points in one PDF point (65536 sp = 1 pt = 72/72.27 bp).
const SP_PER_BP = 65536 * 72.27 / 72

export interface SyncBox {
  tag: number
  line: number
  // PDF points from the page's top left.
  x: number
  top: number
  bottom: number
  width: number
  kids: SyncBox[]
  // A rule: SyncTeX gives it the line TeX was at when the page went out,
  // not the line that drew it, so it goes with the box it is in.
  rule?: boolean
}

export interface SyncData {
  // Input files by tag (their paths as the engine saw them).
  inputs: Map<number, string>
  // Each page's top boxes, pages in order (index 0 = page 1).
  pages: SyncBox[][]
}

// A region of a page, in PDF points from its top left; `left`: how far it
// starts from the left of the column it stands in; `above` / `below`: the
// room to what is printed before and after it in that column (null at the
// column's top or foot).
export interface SyncRegion {
  page: number; x0: number; y0: number; x1: number; y1: number; left: number
  above: number | null; below: number | null
}

const BOX_RE = /^([[(hvr])(\d+),(\d+):(-?\d+),(-?\d+):(-?\d+),(-?\d+),(-?\d+)/

export function parseSynctex(text: string): SyncData {
  const inputs = new Map<number, string>()
  const pages: SyncBox[][] = []
  let unit = 1, mag = 1000, xOff = 0, yOff = 0
  let page: SyncBox[] | null = null
  let stack: SyncBox[] = []
  let content = false
  let from = 0
  const n = text.length
  while (from < n) {
    let to = text.indexOf('\n', from)
    if (to < 0) to = n
    const first = text.charCodeAt(from)
    if (!content) {
      const line = text.slice(from, to)
      if (line.startsWith('Input:')) {
        const colon = line.indexOf(':', 6)
        if (colon > 0) inputs.set(Number(line.slice(6, colon)), line.slice(colon + 1).trim())
      } else if (line.startsWith('Unit:')) unit = Number(line.slice(5)) || 1
      else if (line.startsWith('Magnification:')) mag = Number(line.slice(14)) || 1000
      else if (line.startsWith('X Offset:')) xOff = Number(line.slice(9)) || 0
      else if (line.startsWith('Y Offset:')) yOff = Number(line.slice(9)) || 0
      else if (line.startsWith('Content:')) content = true
    } else if (first === 123 /* { */) {
      page = []
      pages.push(page)
      stack = []
    } else if (first === 125 /* } */) {
      page = null
      stack = []
    } else if (first === 73 /* I: an input opened later */) {
      const line = text.slice(from, to)
      if (line.startsWith('Input:')) {
        const colon = line.indexOf(':', 6)
        if (colon > 0) inputs.set(Number(line.slice(6, colon)), line.slice(colon + 1).trim())
      }
    } else if (page && (first === 93 /* ] */ || first === 41 /* ) */)) {
      stack.pop()
    } else if (page && (first === 91 /* [ */ || first === 40 /* ( */ || first === 104 /* h */ || first === 118 /* v */ || first === 114 /* r: a rule */)) {
      const m = BOX_RE.exec(text.slice(from, to))
      if (m) {
        const k = unit * mag / 1000
        const h = (Number(m[4]) * k + xOff) / SP_PER_BP, v = (Number(m[5]) * k + yOff) / SP_PER_BP
        const W = Number(m[6]) * k / SP_PER_BP, H = Number(m[7]) * k / SP_PER_BP, D = Number(m[8]) * k / SP_PER_BP
        const box: SyncBox = { tag: Number(m[2]), line: Number(m[3]), x: Math.min(h, h + W), top: v - H, bottom: v + D, width: Math.abs(W), kids: [] }
        if (m[1] === 'r') box.rule = true
        const parent = stack[stack.length - 1]
        if (parent) parent.kids.push(box); else page.push(box)
        if (m[1] === '[' || m[1] === '(') stack.push(box)
      }
    }
    from = to + 1
  }
  return { inputs, pages }
}

// A page's text, without the page: the boxes standing in its columns,
// each with the column it stands in.
//
// The page, its head / body / foot stack and its columns are boxes too,
// made by the output routine while TeX read whatever line it had reached
// (a block's own lines when the block is what filled the page), so their
// lines say nothing. They are told by their size and by that line: a box
// as tall as most of the page, made on the line the page went out, is the
// body or a column; what stands beside one and was made on that line too
// is the running head or the foot.
const PAGE_SIZED = 0.6

function pageContent(boxes: SyncBox[]): { box: SyncBox; column: SyncBox | null }[] {
  const out: { box: SyncBox; column: SyncBox | null }[] = []
  if (!boxes.length) return out
  let top = Infinity, bottom = -Infinity
  const span = (b: SyncBox) => { top = Math.min(top, b.top); bottom = Math.max(bottom, b.bottom); b.kids.forEach(span) }
  boxes.forEach(span)
  const height = bottom - top
  const root = boxes[0]
  const big = (b: SyncBox) => b.kids.length > 0 && b.tag === root.tag && b.line === root.line && b.bottom - b.top >= PAGE_SIZED * height
  const ofPage = (b: SyncBox): boolean => !!b.rule || (b.tag === root.tag && b.line === root.line && b.kids.every(ofPage))
  const visit = (b: SyncBox, column: SyncBox | null) => {
    if (!big(b)) { out.push({ box: b, column }); return }
    const columns = b.kids.some(big)
    for (const k of b.kids) {
      if (big(k)) visit(k, b)
      else if (!columns || !ofPage(k)) out.push({ box: k, column: b })
    }
  }
  boxes.forEach(b => visit(b, null))
  return out
}

// The pieces of the pages set from lines `from`..`to` of input `tag`: one
// region a page (a block may run over a page break).
export function regionsOf(data: SyncData, tag: number, from: number, to: number): SyncRegion[] {
  const out: SyncRegion[] = []
  const inRange = (b: SyncBox) => b.tag === tag && b.line >= from && b.line <= to
  // The box and all it holds come from the block.
  const whole = (b: SyncBox): boolean => !!b.rule || (inRange(b) && b.kids.every(whole))
  data.pages.forEach((boxes, pi) => {
    let r: SyncRegion | null = null as SyncRegion | null
    let columnX = 0
    const take = (b: SyncBox, column: SyncBox | null) => {
      // A strut or a mark: nothing printed.
      if (b.width <= 0.01 || b.bottom - b.top <= 0.01) return
      if (!r) { r = { page: pi + 1, x0: b.x, y0: b.top, x1: b.x + b.width, y1: b.bottom, left: 0, above: null, below: null }; columnX = column ? column.x : b.x }
      else { r.x0 = Math.min(r.x0, b.x); r.y0 = Math.min(r.y0, b.top); r.x1 = Math.max(r.x1, b.x + b.width); r.y1 = Math.max(r.y1, b.bottom) }
    }
    const visit = (b: SyncBox, column: SyncBox | null) => {
      if (b.rule) return
      if (whole(b)) take(b, column)
      else b.kids.forEach(k => visit(k, b))
    }
    const content = pageContent(boxes)
    for (const c of content) visit(c.box, c.column)
    if (!r || r.y1 - r.y0 <= 0.05 || r.x1 - r.x0 <= 0.5) return
    r.left = r.x0 - columnX
    // Its neighbours in the column: what ends above it and starts below.
    for (const { box: b } of content) {
      if (b.bottom - b.top <= 0.01 || b.x + b.width <= r.x0 + 1 || b.x >= r.x1 - 1) continue
      if (b.bottom <= r.y0 + 0.5) r.above = Math.min(r.above ?? Infinity, Math.max(0, r.y0 - b.bottom))
      else if (b.top >= r.y1 - 0.5) r.below = Math.min(r.below ?? Infinity, Math.max(0, b.top - r.y1))
    }
    out.push(r)
  })
  return out
}

// The lines (1-based, inclusive) each of `blocks` takes in `source`, in
// order: the first place each is found after the one before it. null
// where a block is not in the source as it stands.
export function blockLines(source: string, blocks: readonly string[]): ([number, number] | null)[] {
  const out: ([number, number] | null)[] = []
  // The document's text (the preamble may hold the same words).
  let cursor = Math.max(0, source.indexOf('\\begin{document}'))
  let line = 1
  let counted = 0
  const lineAt = (index: number) => {
    for (let i = counted; i < index; i++) if (source.charCodeAt(i) === 10) line++
    counted = Math.max(counted, index)
    return line
  }
  for (const b of blocks) {
    const text = b.replace(/\s+$/, '')
    const at = text ? source.indexOf(text, cursor) : -1
    // At a line's start (not the same words inside another block).
    if (at < 0 || (at > 0 && source[at - 1] !== '\n')) { out.push(null); continue }
    const first = lineAt(at)
    const last = lineAt(at + text.length)
    out.push([first, last])
    cursor = at + text.length
  }
  return out
}

// Where each of `blocks` (LaTeX as written in `source`, input `tag`) was
// printed. A block that starts a paragraph has its lines made where the
// paragraph ends, at the blank line after it: that line is the block's too.
export function blockRegions(data: SyncData, tag: number, source: string, blocks: readonly string[]): SyncRegion[][] {
  const lines = source.split('\n')
  return blockLines(source, blocks).map(r => {
    if (!r) return []
    const blankAfter = r[1] < lines.length && lines[r[1]].trim() === ''
    return regionsOf(data, tag, r[0], blankAfter ? r[1] + 1 : r[1])
  })
}

// Where each PDF page starts, by SyncTeX rather than by its words: the
// index (in `blocks`, the document's blocks as LaTeX in `source`) of the
// block the page's first printed line comes from, and how far into it
// (`frac`: the share of that block's printed lines on the pages before -
// 0 when the page starts with the block). The page view matches a page's
// first words only inside that block, so a sentence the document repeats
// can no longer put a page start in the wrong paragraph. null for a page
// whose first line is not one of the blocks (a title page, a contents
// page, a block the source holds differently).
export interface PageStart { block: number; frac: number }

// `floats[i]`: block i floats (a figure): a page starts with the first
// text after the figures at its top; a page of floats alone, with its
// first figure.
export function pageStarts(data: SyncData, tag: number, source: string, blocks: readonly string[], floats: readonly boolean[] = []): (PageStart | null)[] {
  const ranges = blockLines(source, blocks)
  // A paragraph's lines are made where TeX read on to when it ended it:
  // the blank line after it, or \end{document} after the last one. So a
  // line is the block's that starts last at or before it - up to the end
  // of the document.
  const endDoc = source.slice(0, Math.max(0, source.lastIndexOf('\\end{document}'))).split('\n').length
  const blockOf = (line: number) => {
    if (line > endDoc) return -1
    let best = -1
    ranges.forEach((r, i) => { if (r && r[0] <= line) best = i })
    return best
  }
  // Each page's printed lines (boxes of the main input, tops rounded),
  // with the block each comes from.
  const pageLines = data.pages.map(boxes => {
    const seen = new Map<number, number>()
    const walk = (b: SyncBox) => {
      if (b.rule || b.width <= 0.01 || b.bottom - b.top <= 0.01) return
      if (b.tag === tag && !b.kids.length) {
        const top = Math.round(b.top)
        if (!seen.has(top)) seen.set(top, blockOf(b.line))
      }
      b.kids.forEach(walk)
    }
    pageContent(boxes).forEach(c => walk(c.box))
    return [...seen.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1])
  })
  const total = new Map<number, number>()
  for (const ls of pageLines) for (const b of ls) if (b >= 0) total.set(b, (total.get(b) ?? 0) + 1)
  const before = new Map<number, number>()
  return pageLines.map(ls => {
    const text = ls.find(b => b >= 0 && !floats[b])
    const first = text ?? (ls.length ? ls[0] : -1)
    const out = first >= 0 ? { block: first, frac: (before.get(first) ?? 0) / (total.get(first) || 1) } : null
    for (const b of ls) if (b >= 0) before.set(b, (before.get(b) ?? 0) + 1)
    return out
  })
}

// Where LaTeX printed each floating figure: its page, and where on it -
// at the top of the text, at the bottom, in the text ('here'), or on a
// page of floats ('page': no text of the document's on it). The page view
// draws the figure there (a [b] figure too tall for a page's foot goes to
// a page of its own at the end, as LaTeX sends it), instead of guessing.
// `floats[i]`: block i is a figure; null for the others and for a figure
// not found.
export interface FloatPlace { page: number; where: 'top' | 'bottom' | 'here' | 'page' }

export function floatPlaces(data: SyncData, tag: number, source: string, blocks: readonly string[], floats: readonly boolean[]): (FloatPlace | null)[] {
  const lines = source.split('\n')
  const ranges = blockLines(source, blocks)
  const floatLine = (line: number) => ranges.some((r, i) => floats[i] && r !== null && line >= r[0] && line <= r[1] + 1)
  const endDoc = source.slice(0, Math.max(0, source.lastIndexOf('\\end{document}'))).split('\n').length
  // Each page's text, the floats left out: its top and bottom.
  const text = data.pages.map(boxes => {
    let top = Infinity, bottom = -Infinity
    const walk = (b: SyncBox) => {
      if (b.rule || b.width <= 0.01 || b.bottom - b.top <= 0.01) return
      if (b.tag === tag && !b.kids.length && b.line <= endDoc && !floatLine(b.line)) { top = Math.min(top, b.top); bottom = Math.max(bottom, b.bottom) }
      b.kids.forEach(walk)
    }
    pageContent(boxes).forEach(c => walk(c.box))
    return { top, bottom }
  })
  return ranges.map((r, i) => {
    if (!floats[i] || !r) return null
    const blankAfter = r[1] < lines.length && lines[r[1]].trim() === ''
    const reg = regionsOf(data, tag, r[0], blankAfter ? r[1] + 1 : r[1])[0]
    if (!reg) return null
    const p = text[reg.page - 1]
    if (!p || p.top === Infinity) return { page: reg.page, where: 'page' }
    if (reg.y1 <= p.top + 1) return { page: reg.page, where: 'top' }
    if (reg.y0 >= p.bottom - 1) return { page: reg.page, where: 'bottom' }
    return { page: reg.page, where: 'here' }
  })
}

// Reverse search: the input line of `tag` that set the text at (x, y) of
// page `page` (1-based; PDF points from the top left). Only the boxes of
// printed lines count (all they print from one line): the one holding
// the point, else the nearest (between two lines, the page's own boxes
// would answer with the line the page was shipped at). null: no box.
export function lineAt(data: SyncData, tag: number, page: number, x: number, y: number): number | null {
  const boxes = data.pages[page - 1]
  if (!boxes) return null
  const prints = (b: SyncBox) => !b.rule && b.width > 0.01 && b.bottom - b.top > 0.01
  let best: { line: number; score: number } | null = null
  // A line of text: what it holds that prints comes from its own line.
  const uniform = (b: SyncBox): boolean => b.kids.every(k => !prints(k) || (k.tag === b.tag && k.line === b.line && uniform(k)))
  const visit = (b: SyncBox) => {
    if (prints(b) && b.tag === tag && b.line > 0 && uniform(b)) {
      const dx = x < b.x ? b.x - x : x > b.x + b.width ? x - b.x - b.width : 0
      const dy = y < b.top ? b.top - y : y > b.bottom ? y - b.bottom : 0
      const score = dy * 4 + dx
      if (!best || score < best.score) best = { line: b.line, score }
    }
    b.kids.forEach(visit)
  }
  boxes.forEach(visit)
  return (best as { line: number } | null)?.line ?? null
}

// The input tag of the main .tex file `texPath`, as pageStarts finds it.
export function mainTag(data: SyncData, texPath: string): number | undefined {
  const main = texPath.replace(/\\/g, '/').split('/').pop()!.toLowerCase()
  const dir = texPath.replace(/\\/g, '/').split('/').slice(0, -1).join('/').toLowerCase()
  return [...data.inputs].find(([, p]) => {
    const q = p.replace(/\\/g, '/').toLowerCase()
    return q.endsWith('/' + main) || q === main || q === `./${main}` || q === `${dir}/${main}`
  })?.[0]
}
