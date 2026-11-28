// Posters (tikzposter). Insert ▸ Poster block adds a block: in a poster in
// columns, after the block the caret is in; on a poster whose blocks are
// placed freely, a placed block under the lowest one. Insert ▸ Poster
// blocks… opens the Poster window: every block with its title, place,
// width and colour, to change, remove or add; a poster still in columns
// can have its blocks placed freely there, each where it stands now.
// On the page a block is a box like the others (posterView.ts).
import type { Node as PMNode } from 'prosemirror-model'
import { TextSelection } from 'prosemirror-state'
import { posterBlockOpen, posterFreeOpen } from '../../core/serializer.ts'
import { atomicRange, parsePosterHead, posterBlockHead, type PosterHead } from '../../editor/atomicRaw.ts'
import { editor } from '../../editor/controller.ts'
import { freeMeasures, isFreePoster, PX_PER_CM } from '../../editor/posterView.ts'
import { information } from '../../platform/MessageBox'
import { officeDialog } from '../../ui/dialogs/OfficeDialog.tsx'
import { registerActions } from '../actions.ts'

const COLORS: [string, string][] = [['', 'Theme'], ['1F6FB5', 'Blue'], ['00838F', 'Teal'], ['2E7D32', 'Green'], ['E65100', 'Orange'],
  ['C62828', 'Red'], ['AD1457', 'Pink'], ['6A1B9A', 'Purple'], ['455A64', 'Slate'], ['212121', 'Black']]
const colorName = (hex: string) => COLORS.find(([h]) => h === hex.toUpperCase())?.[1] ?? (hex ? `#${hex}` : 'Theme')
const colorHex = (name: string) => COLORS.find(([, n]) => n === name)?.[0] ?? (/^#?[0-9a-f]{6}$/i.test(name) ? name.replace('#', '').toUpperCase() : '')
// Column markers a poster in columns has between its blocks.
const COLUMN_MARK = /^\s*(?:\\begin\{columns\}|\\column\s*\{[^}]*\}|\\end\{columns\}|\s)+\s*$/

function isPoster(): boolean {
  const e = editor()
  if (e && (e.meta.documentclass || '').toLowerCase() === 'tikzposter') return true
  void information('Poster', 'Poster blocks are for posters made with the tikzposter class (Examples ▸ Slides & posters ▸ Poster (tikzposter)). Elsewhere, Insert ▸ Box gives a coloured box with a title.')
  return false
}

interface Block { pos: number; node: PMNode; head: PosterHead; from: number; to: number }
function blocks(doc: PMNode): Block[] {
  const out: Block[] = []
  doc.forEach((n, p) => {
    const h = n.type.name === 'raw_latex' ? parsePosterHead(n.textContent) : null
    const r = h ? atomicRange(doc, p) : null
    if (h && r) out.push({ pos: p, node: n, head: h, from: r.from, to: r.to })
  })
  return out
}

const blockNodes = (head: string) => {
  const s = editor()!.view.state.schema
  return [s.nodes.raw_latex.create(null, s.text(head)), s.nodes.paragraph.create({ alignment: 'justify' }), s.nodes.raw_latex.create(null, s.text('}'))]
}

// The sheet in cm, and where each block stands on it now (from the page).
function sheetCm() {
  const e = editor()!
  const g = e.layout.geometry
  return { w: g.widthPx / PX_PER_CM, h: g.heightPx / PX_PER_CM, leftPx: g.leftPx, topPx: g.topPx }
}
function standing(pos: number): { x: number; y: number; w: number } | null {
  const e = editor()!
  const pre = e.view.nodeDOM(pos) as HTMLElement | null
  // The title bar (a real box: the line itself holds nothing but it).
  const dom = (pre?.querySelector('.kt-tp-head-title') as HTMLElement | null) ?? pre
  if (!dom) return null
  const flow = e.view.dom as HTMLElement
  const fr = flow.getBoundingClientRect(), r = dom.getBoundingClientRect()
  const zoom = fr.width / (flow.offsetWidth || 1) || 1
  const sh = sheetCm()
  // The flow starts at the sheet's margins; each sheet down is a page (a poster has one).
  return { x: ((r.left - fr.left) / zoom + sh.leftPx) / PX_PER_CM, y: ((r.top - fr.top) / zoom + sh.topPx) / PX_PER_CM, w: r.width / zoom / PX_PER_CM }
}

// The foot of a block on the sheet, in cm from the top (its closing line's
// bottom, as the page draws it).
function bottomCm(b: Block): number {
  const e = editor()!
  const doc = e.view.state.doc
  let footPos = -1
  doc.forEach((_n, p) => { if (p >= b.from && p < b.to) footPos = p })
  const foot = footPos >= 0 ? e.view.nodeDOM(footPos) as HTMLElement | null : null
  if (!foot) return b.head.y + 10
  const flow = e.view.dom as HTMLElement
  const fr = flow.getBoundingClientRect()
  const zoom = fr.width / (flow.offsetWidth || 1) || 1
  return ((foot.getBoundingClientRect().bottom - fr.top) / zoom + sheetCm().topPx) / PX_PER_CM
}

function insertPosterBlock(): void {
  if (!isPoster()) return
  const e = editor()!
  const st = e.view.state
  const doc = st.doc
  if (isFreePoster(doc)) {
    // Under the lowest placed block, at the left margin.
    const all = blocks(doc).filter(b => b.head.free)
    let y = 20
    for (const b of all) y = Math.max(y, bottomCm(b) + 2)
    const sh = sheetCm()
    const head = posterFreeOpen({ x: 2, y: Math.min(y, sh.h - 10), w: Math.min(26, sh.w - 4), color: '', title: 'New block' })
    const at = doc.content.size
    const tr = st.tr.insert(at, blockNodes(head))
    tr.setSelection(TextSelection.create(tr.doc, at + tr.doc.nodeAt(at)!.nodeSize + 1))
    e.view.dispatch(tr.scrollIntoView())
    e.view.focus()
    return
  }
  const $p = st.selection.$from
  const top = $p.depth >= 1 ? $p.before(1) : Math.min(st.selection.from, doc.content.size)
  // After the block the caret is in: its closing brace, or the end of the
  // top-level block the caret is in.
  let at = $p.depth >= 1 ? $p.after(1) : top
  let head = -1
  doc.forEach((n, p) => { if (p <= top && posterBlockHead(n)) head = p })
  if (head >= 0) {
    const r = atomicRange(doc, head)
    if (r && r.to > top) at = r.to
  }
  const nodes = blockNodes(posterBlockOpen('New block'))
  const tr = st.tr.insert(at, nodes)
  tr.setSelection(TextSelection.create(tr.doc, at + nodes[0].nodeSize + 1))
  e.view.dispatch(tr.scrollIntoView())
  e.view.focus()
}

// tikzposter's layout of a poster in columns, in cm: each block's x and
// width from its column (\\column{share} of the text width, 1.4 cm
// between columns, 1.5 cm margins), blocks after \\end{columns} across it.
const MARGIN_CM = 1.5, COLSEP_CM = 1.4, GAP_CM = 1.5
function columnPlaces(doc: PMNode, sheetW: number): Map<number, { col: number; x: number; w: number }> {
  const text = sheetW - 2 * MARGIN_CM
  const out = new Map<number, { col: number; x: number; w: number }>()
  let col = -1, x = MARGIN_CM, w = text, inColumns = false
  doc.forEach((n, p) => {
    if (n.type.name !== 'raw_latex') return
    const t = n.textContent
    if (/\\begin\{columns\}/.test(t)) { inColumns = true; x = MARGIN_CM; w = 0 }
    for (const m of t.matchAll(/\\column\s*\{([\d.]+)\}/g)) {
      if (w) x += w + COLSEP_CM
      const f = parseFloat(m[1]) || 0.5
      w = f * text + f * COLSEP_CM - COLSEP_CM
      col += 1
    }
    if (/\\end\{columns\}/.test(t)) { inColumns = false; col += 1; x = MARGIN_CM; w = text }
    const h = parsePosterHead(t)
    if (h && !h.free) out.set(p, { col: inColumns ? col : Math.max(col, 0) + 1000, x, w: w || text })
  })
  return out
}

const frames = (n: number) => new Promise<void>(r => { const step = (k: number) => (k ? requestAnimationFrame(() => step(k - 1)) : r()); step(n) })

async function posterWindow(): Promise<void> {
  if (!isPoster()) return
  const e = editor()!
  const list = blocks(e.view.state.doc)
  const free = list.some(b => b.head.free)
  const sh = sheetCm()
  // Where each block is (a block in columns: where the page shows it).
  const rows = list.map((b, i) => {
    const s = b.head.free ? null : standing(b.pos)
    const x = b.head.free ? b.head.x : s?.x ?? 2, y = b.head.free ? b.head.y : s?.y ?? 20, w = b.head.free ? b.head.w : s?.w ?? 26
    const r1 = (v: number) => String(Math.round(v * 2) / 2)
    return [String(i + 1), b.head.title, r1(x), r1(y), r1(w), colorName(b.head.color)]
  })
  const r = await officeDialog('Poster blocks', [
    ...(free ? [] : [{ key: 'free', label: 'Place the blocks freely: each can then be dragged anywhere on the sheet and given a colour (they start where they stand now)', value: 'true', type: 'check' as const }]),
  ], [{
    label: `Blocks - x and y from the paper's top left, in cm (the sheet is ${Math.round(sh.w * 10) / 10} x ${Math.round(sh.h * 10) / 10} cm)`,
    help: 'Remove a row to remove its block with its text; a row added at the end (no number) is a new block. On the page, drag a block by its title bar and widen it by the handle at the bar\'s right end.',
    cols: [{ name: 'No.', width: 3 }, { name: 'Title', width: 18 }, { name: 'x', width: 6, number: true }, { name: 'y', width: 6, number: true },
      { name: 'Width', width: 6, number: true }, { name: 'Colour', options: COLORS.map(([, n]) => n) }],
    rows,
  }])
  if (!r) return
  const toFree = free || r.values.free === 'true'
  // Placing a poster in columns freely: its blocks start in their columns.
  const converting = toFree && !free
  const places = converting ? columnPlaces(e.view.state.doc, sh.w) : null
  const num = (s: string, d: number) => { const v = parseFloat(String(s).replace(',', '.')); return Number.isFinite(v) ? v : d }
  const st = e.view.state
  let tr = st.tr
  const kept = new Map<number, string[]>()
  const added: string[][] = []
  for (const row of r.grids[0]) {
    const n = parseInt(row[0], 10)
    if (n >= 1 && n <= list.length && !kept.has(n)) kept.set(n, row)
    else if (row.slice(1).some(c => (c ?? '').trim())) added.push(row)
  }
  // From the last block back, so the positions before stay put.
  for (let i = list.length - 1; i >= 0; i--) {
    const b = list[i]
    const row = kept.get(i + 1)
    if (!row) { tr = tr.delete(b.from, b.to); continue }
    const pl = places?.get(b.pos)
    const h: PosterHead = {
      free: toFree, title: row[1] ?? b.head.title, x: pl ? pl.x : num(row[2], 2), y: pl ? 20 + i : num(row[3], 20),
      w: pl ? pl.w : Math.max(6, num(row[4], 26)), color: toFree ? colorHex(row[5] ?? '') : '',
    }
    const text = toFree ? posterFreeOpen(h) : posterBlockOpen(h.title)
    tr = tr.replaceWith(b.pos + 1, b.pos + b.node.nodeSize - 1, st.schema.text(text))
  }
  // Placed freely: the column markers between the blocks go.
  if (toFree) {
    const marks: { pos: number; size: number }[] = []
    tr.doc.forEach((n, p) => { if (n.type.name === 'raw_latex' && COLUMN_MARK.test(n.textContent)) marks.push({ pos: p, size: n.nodeSize }) })
    for (const m of marks.reverse()) tr = tr.delete(m.pos, m.pos + m.size)
  }
  for (const row of added) {
    const h: PosterHead = { free: toFree, title: row[1] || 'New block', x: num(row[2], 2), y: num(row[3], 20), w: Math.max(6, num(row[4], 26)), color: toFree ? colorHex(row[5] ?? '') : '' }
    tr = tr.insert(tr.doc.content.size, blockNodes(toFree ? posterFreeOpen(h) : posterBlockOpen(h.title)))
  }
  if (tr.docChanged) e.view.dispatch(tr.scrollIntoView())
  if (places) await stackColumns(places, list)
  e.view.focus()
}

// After placing a poster in columns freely: each column's blocks stacked
// under the title by their measured heights, as tikzposter stacked them.
async function stackColumns(places: Map<number, { col: number }>, before: Block[]): Promise<void> {
  const e = editor()!
  // The blocks as they were, in order: their columns.
  const cols = before.map(b => places.get(b.pos)?.col ?? 0)
  for (let k = 0; k < 20; k++) {
    await frames(2)
    if (freeMeasures(e.view.state).length >= blocks(e.view.state.doc).length) break
  }
  const now = blocks(e.view.state.doc)
  const m = freeMeasures(e.view.state)
  if (m.length < now.length) return
  // Under the title box: where it ends on the page.
  const flow = e.view.dom as HTMLElement
  const inst = flow.querySelector('.kt-tp-institute') as HTMLElement | null
  const fr = flow.getBoundingClientRect()
  const zoom = fr.width / (flow.offsetWidth || 1) || 1
  const sh = sheetCm()
  const titleBottom = inst ? ((inst.getBoundingClientRect().bottom - fr.top) / zoom + sh.topPx) / PX_PER_CM : 12
  const tops = new Map<number, number>()
  // Blocks after the columns start under the longest column.
  let lowest = titleBottom + GAP_CM
  const ys = now.map((_b, i) => {
    const col = cols[i] ?? 0
    const y = tops.get(col) ?? (col >= 1000 ? lowest : titleBottom + GAP_CM)
    const hCm = m[i].height / PX_PER_CM
    tops.set(col, y + hCm + GAP_CM)
    lowest = Math.max(lowest, y + hCm + GAP_CM)
    return Math.round(y * 2) / 2
  })
  // From the last block back: the positions before stay put.
  let tr = e.view.state.tr
  for (let i = now.length - 1; i >= 0; i--) {
    const b = now[i]
    tr = tr.replaceWith(b.pos + 1, b.pos + b.node.nodeSize - 1, e.view.state.schema.text(posterFreeOpen({ ...b.head, y: ys[i] })))
  }
  if (tr.docChanged) e.view.dispatch(tr)
}

registerActions({
  poster_block: () => insertPosterBlock(),
  poster_window: () => posterWindow(),
})
