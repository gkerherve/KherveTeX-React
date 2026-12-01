// Posters (tikzposter). Insert ▸ Poster block adds a block: in a poster in
// columns, after the block the caret is in; on a poster whose blocks are
// placed freely, a placed block under the lowest one. Insert ▸ Poster
// blocks… opens the Poster window: every block with its title, place,
// width and colour, to change, remove or add; a poster still in columns
// can have its blocks placed freely there, each where it stands now.
// On the page a block is a box like the others (posterView.ts).
import { Fragment, type Node as PMNode } from 'prosemirror-model'
import { NodeSelection, TextSelection } from 'prosemirror-state'
import { posterBlockOpen, posterFreeOpen } from '../../core/serializer.ts'
import { atomicRange, parsePosterHead, posterBlockAt, posterBlockHead, type PosterHead } from '../../editor/atomicRaw.ts'
import { moveBlocks } from '../../editor/blockMover.ts'
import { editor } from '../../editor/controller.ts'
import { isFreePoster, PX_PER_CM } from '../../editor/posterView.ts'
import { information } from '../../platform/MessageBox'
import { officeDialog } from '../../ui/dialogs/OfficeDialog.tsx'
import { registerActions } from '../actions.ts'
import { t } from '../../i18n/index.ts'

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

const MARGIN_CM = 1.5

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
  const r = await officeDialog(t('Poster blocks'), [
    ...(free ? [] : [{ key: 'free', label: t('Place the blocks freely: each can then be dragged anywhere on the sheet and given a colour (they start where they stand now)'), value: 'true', type: 'check' as const }]),
  ], [{
    label: t('Blocks - x and y from the paper\'s top left, in cm (the sheet is {0} x {1} cm)', Math.round(sh.w * 10) / 10, Math.round(sh.h * 10) / 10),
    help: t('Remove a row to remove its block with its text; a row added at the end (no number) is a new block. On the page, drag a block by its title bar and widen it by the handle at the bar\'s right end.'),
    cols: [{ name: t('No.'), width: 3 }, { name: t('Title'), width: 18 }, { name: 'x', width: 6, number: true }, { name: 'y', width: 6, number: true },
      { name: t('Width'), width: 6, number: true }, { name: t('Colour'), options: COLORS.map(([, n]) => n) }],
    rows,
  }])
  if (!r) return
  const toFree = free || r.values.free === 'true'
  // Placing a poster in columns freely: its blocks start where they stand
  // (the window's rows hold their places on the page).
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
    const h: PosterHead = {
      free: toFree, title: row[1] ?? b.head.title, x: num(row[2], 2), y: num(row[3], 20),
      w: Math.max(4, num(row[4], 26)), color: toFree ? colorHex(row[5] ?? '') : '',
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
  e.view.focus()
}

// Poster ▸ Place Freely: every block where it stands in its column, then
// free to be dragged anywhere.
function placeFreely(): void {
  const e = editor()!
  const list = blocks(e.view.state.doc)
  if (!list.length || list.some(b => b.head.free)) return
  const r1 = (v: number) => Math.round(v * 10) / 10
  const at = list.map(b => standing(b.pos))
  const st = e.view.state
  let tr = st.tr
  for (let i = list.length - 1; i >= 0; i--) {
    const b = list[i], s0 = at[i]
    const h: PosterHead = { free: true, title: b.head.title, x: r1(s0?.x ?? MARGIN_CM), y: r1(s0?.y ?? 20 + i), w: r1(Math.max(4, s0?.w ?? 26)), color: '' }
    tr = tr.replaceWith(b.pos + 1, b.pos + b.node.nodeSize - 1, st.schema.text(posterFreeOpen(h)))
  }
  const marks: { pos: number; size: number }[] = []
  tr.doc.forEach((n, p) => { if (n.type.name === 'raw_latex' && COLUMN_MARK.test(n.textContent)) marks.push({ pos: p, size: n.nodeSize }) })
  for (const m of marks.reverse()) tr = tr.delete(m.pos, m.pos + m.size)
  e.view.dispatch(tr)
  e.view.focus()
}

// Poster ▸ Place Freely off: back to tikzposter's columns. Blocks side by
// side become columns (left to right, each top to bottom); a block across
// most of the sheet goes after the columns, across the page.
function backToColumns(): void {
  const e = editor()!
  const st = e.view.state
  const list = blocks(st.doc)
  if (!list.some(b => b.head.free)) return
  const sh = sheetCm()
  const text = sh.w - 2 * MARGIN_CM
  const wide = list.filter(b => b.head.w > 0.75 * text).sort((a, b) => a.head.y - b.head.y)
  const narrow = list.filter(b => !wide.includes(b)).sort((a, b) => a.head.x - b.head.x)
  const cols: Block[][] = []
  for (const b of narrow) {
    const last = cols[cols.length - 1]
    if (last && b.head.x - last[0].head.x < Math.min(6, last[0].head.w / 2)) last.push(b)
    else cols.push([b])
  }
  for (const c of cols) c.sort((a, b) => a.head.y - b.head.y)
  const widths = cols.map(c => Math.max(...c.map(b => b.head.w)))
  const total = widths.reduce((a, b) => a + b, 0) || 1
  const raw = (t: string) => st.schema.nodes.raw_latex.create(null, st.schema.text(t))
  const blockFrag = (b: Block): PMNode[] => {
    const out: PMNode[] = [raw(posterBlockOpen(b.head.title))]
    st.doc.forEach((n, p) => { if (p > b.pos && p < b.to) out.push(n) })
    return out
  }
  const nodes: PMNode[] = []
  if (cols.length) {
    nodes.push(raw('\\begin{columns}'))
    cols.forEach((c, i) => {
      nodes.push(raw(`\\column{${(Math.round(widths[i] / total * 100) / 100).toFixed(2)}}`))
      for (const b of c) nodes.push(...blockFrag(b))
    })
    nodes.push(raw('\\end{columns}'))
  }
  for (const b of wide) nodes.push(...blockFrag(b))
  const at = Math.min(...list.map(b => b.from))
  let tr = st.tr
  for (const b of [...list].sort((a, b) => b.from - a.from)) tr = tr.delete(b.from, b.to)
  tr = tr.insert(at, Fragment.fromArray(nodes))
  tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(at + 1, tr.doc.content.size))))
  e.view.dispatch(tr.scrollIntoView())
  e.view.focus()
}

// ---------- the Poster tab ----------

// The block holding the caret (or selected), or a word on where to click.
function current(): Block | null {
  const e = editor()
  if (!e || !isPoster()) return null
  const at = posterBlockAt(e.view.state)?.at
  const b = at === undefined ? null : blocks(e.view.state.doc).find(x => x.pos === at) ?? null
  if (!b) void information('Poster', 'Click in a block first: its title bar or its text.')
  return b
}
function currentFree(): Block | null {
  const b = current()
  if (b && !b.head.free) {
    void information('Poster', 'The blocks are in tikzposter\'s columns. Poster ▸ Place Freely lets each block go anywhere on the sheet, at any width.')
    return null
  }
  return b
}
function setHead(b: Block, patch: Partial<PosterHead>, select = false): void {
  const e = editor()!
  const st = e.view.state
  const h = { ...b.head, ...patch }
  const text = h.free ? posterFreeOpen(h) : posterBlockOpen(h.title)
  const tr = st.tr.replaceWith(b.pos + 1, b.pos + b.node.nodeSize - 1, st.schema.text(text))
  if (select) tr.setSelection(NodeSelection.create(tr.doc, b.pos))
  e.view.dispatch(tr)
  e.view.focus()
}
const clampX = (x: number, w: number) => Math.max(0, Math.min(sheetCm().w - w, x))

function duplicateBlock(): void {
  const b = current()
  if (!b) return
  const e = editor()!
  const st = e.view.state
  const nodes: PMNode[] = []
  st.doc.forEach((n, p) => { if (p >= b.from && p < b.to) nodes.push(n) })
  if (b.head.free) {
    const h = { ...b.head, x: clampX(b.head.x + 1, b.head.w), y: Math.min(sheetCm().h - 4, b.head.y + 1) }
    nodes[0] = st.schema.nodes.raw_latex.create(null, st.schema.text(posterFreeOpen(h)))
  }
  // Placed freely: last in the text, so drawn over the others.
  const at = b.head.free ? Math.max(...blocks(st.doc).map(x => x.to)) : b.to
  const tr = st.tr.insert(at, Fragment.fromArray(nodes))
  tr.setSelection(NodeSelection.create(tr.doc, at))
  e.view.dispatch(tr.scrollIntoView())
  e.view.focus()
}

function deleteBlock(): void {
  const b = current()
  if (!b) return
  const e = editor()!
  const tr = e.view.state.tr.delete(b.from, b.to)
  if (!tr.doc.childCount) tr.insert(0, e.view.state.schema.nodes.paragraph.create())
  tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(b.from, tr.doc.content.size))))
  e.view.dispatch(tr.scrollIntoView())
  e.view.focus()
}

// Placed blocks overlap in the order of the text: the last one on top.
function restack(front: boolean): void {
  const b = currentFree()
  if (!b) return
  const e = editor()!
  const all = blocks(e.view.state.doc)
  const target = front ? Math.max(...all.map(x => x.to)) : Math.min(...all.map(x => x.from))
  const tr = moveBlocks(e.view.state, b.from, b.to, target)
  if (!tr) return
  const head = tr.doc.resolve(front ? target - (b.to - b.from) : target).pos
  tr.setSelection(NodeSelection.create(tr.doc, head))
  e.view.dispatch(tr)
  e.view.focus()
}

function align(where: 'left' | 'center' | 'right' | 'full'): void {
  const b = currentFree()
  if (!b) return
  const sh = sheetCm()
  const w = where === 'full' ? sh.w - 2 * MARGIN_CM : b.head.w
  const x = where === 'left' || where === 'full' ? MARGIN_CM : where === 'right' ? sh.w - MARGIN_CM - w : (sh.w - w) / 2
  setHead(b, { x: Math.round(x * 10) / 10, w: Math.round(w * 10) / 10 }, true)
}

function setField(field: string, value: string): void {
  const b = currentFree()
  const v = parseFloat(value)
  if (!b || !Number.isFinite(v)) return
  const sh = sheetCm()
  if (field === 'x') setHead(b, { x: clampX(v, b.head.w) })
  else if (field === 'y') setHead(b, { y: Math.max(0, Math.min(sh.h - 2, v)) })
  else if (field === 'w') { const w = Math.max(4, Math.min(sh.w - b.head.x, v)); setHead(b, { w }) }
}

function blockColor(hex: string): void {
  const b = currentFree()
  if (b) setHead(b, { color: hex }, true)
}

// The poster's colours: tikzposter's Default style with colours of one
// family (the title and frames, the block bars, highlights) and a pale
// background; the page shows them as the PDF prints them.
export const POSTER_SCHEMES: [string, string, string, string, string][] = [
  ['Blue', 'blue!55!black', 'blue!20', 'orange!80!black', 'blue!4'],
  ['Teal', 'teal!80!black', 'teal!25', 'orange!80!black', 'teal!5'],
  ['Green', 'green!40!black', 'green!20', 'orange!80!black', 'green!4'],
  ['Burgundy', 'red!55!black', 'red!15', 'blue!60!black', 'red!3'],
  ['Purple', 'violet!70!black', 'violet!20', 'orange!80!black', 'violet!4'],
  ['Orange', 'orange!80!black', 'orange!25', 'blue!60!black', 'orange!5'],
  ['Grey', 'black!70', 'black!12', 'red!70!black', 'black!3'],
]
export const POSTER_BACKGROUNDS: [string, string][] = [
  ['White', 'white'], ['Light grey', 'black!4'], ['Light blue', 'blue!4'], ['Light green', 'green!4'], ['Cream', 'yellow!8'], ['Light pink', 'red!4'],
]

function setPreamble(change: (pre: string) => string): void {
  const e = editor()
  if (!e || !isPoster()) return
  const pre = e.meta.preamble_extras || ''
  const next = change(pre)
  if (next !== pre) e.setMeta({ ...e.meta, preamble_extras: next })
}
const BG_RE = /\\colorlet\s*\{backgroundcolor\}\s*\{[^}]*\}\n?/
const STYLE_RE = /\\usecolorstyle\s*(\[[^\]]*\])?\s*\{[^}]*\}\n?/
function scheme(i: number): void {
  const [, one, two, three, bg] = POSTER_SCHEMES[i]
  setPreamble(pre => {
    const line = `\\usecolorstyle[colorOne=${one},colorTwo=${two},colorThree=${three}]{Default}\n`
    let p = STYLE_RE.test(pre) ? pre.replace(STYLE_RE, line) : line + pre
    const bgl = `\\colorlet{backgroundcolor}{${bg}}\n`
    p = BG_RE.test(p) ? p.replace(BG_RE, bgl) : p.replace(line, line + bgl)
    return p
  })
}
function background(i: number): void {
  const bgl = `\\colorlet{backgroundcolor}{${POSTER_BACKGROUNDS[i][1]}}\n`
  setPreamble(pre => BG_RE.test(pre) ? pre.replace(BG_RE, bgl) : pre.replace(STYLE_RE, m => m + bgl) || bgl + pre)
}

// The class options: paper (a0paper...), orientation, body size.
function classOption(kind: 'paper' | 'orient' | 'size', value: string): void {
  const e = editor()
  if (!e || !isPoster()) return
  const re = kind === 'paper' ? /^a\dpaper$/ : kind === 'orient' ? /^(portrait|landscape)$/ : /^\d+pt$/
  const opts = (e.meta.class_options || '').split(',').map(o => o.trim()).filter(Boolean).filter(o => !re.test(o))
  opts.push(value)
  e.setMeta({ ...e.meta, class_options: opts.join(',') })
}

async function institute(): Promise<void> {
  const e = editor()
  if (!e || !isPoster()) return
  const pre = e.meta.preamble_extras || ''
  const cur = /\\institute\s*\{([^}]*)\}/.exec(pre)?.[1] ?? ''
  const r = await officeDialog(t('Institute'), [{ key: 'inst', label: t('The line under the authors: department, university, place'), value: cur }])
  if (!r) return
  const v = (r.values.inst ?? '').replace(/[{}]/g, '').trim()
  const line = `\\institute{${v}}`
  setPreamble(p => /\\institute\s*\{[^}]*\}/.test(p) ? p.replace(/\\institute\s*\{[^}]*\}/, line) : `${p}${p && !p.endsWith('\n') ? '\n' : ''}${line}\n`)
}

registerActions({
  poster_block: () => insertPosterBlock(),
  poster_window: () => posterWindow(),
  poster_add: () => insertPosterBlock(),
  poster_all: () => posterWindow(),
  poster_dup: () => duplicateBlock(),
  poster_del: () => deleteBlock(),
  poster_free: () => { if (!isPoster()) return; if (isFreePoster(editor()!.view.state.doc)) backToColumns(); else placeFreely() },
  poster_front: () => restack(true),
  poster_back: () => restack(false),
  poster_align_left: () => align('left'),
  poster_align_center: () => align('center'),
  poster_align_right: () => align('right'),
  poster_full: () => align('full'),
  ...Object.fromEntries(['x', 'y', 'w'].map(f => [`posterfield:${f}`, (v: unknown) => setField(f, String(v ?? ''))])),
  poster_institute: () => institute(),
  ...Object.fromEntries(COLORS.map(([hex, name]) => [`poster_color_${name.toLowerCase()}`, () => blockColor(hex)])),
  ...Object.fromEntries(POSTER_SCHEMES.map(([name], i) => [`poster_scheme_${name.toLowerCase()}`, () => scheme(i)])),
  ...Object.fromEntries(POSTER_BACKGROUNDS.map(([name], i) => [`poster_bg_${name.toLowerCase().replace(/\s+/g, '_')}`, () => background(i)])),
  ...Object.fromEntries(['a0paper', 'a1paper', 'a2paper'].map(p => [`poster_paper_${p}`, () => classOption('paper', p)])),
  poster_portrait: () => classOption('orient', 'portrait'),
  poster_landscape: () => classOption('orient', 'landscape'),
  ...Object.fromEntries(['12pt', '14pt', '17pt', '20pt', '25pt'].map(z => [`poster_size_${z}`, () => classOption('size', z)])),
})
