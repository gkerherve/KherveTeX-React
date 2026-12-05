// The page's side of "Show in Code / PDF / Visual" (core/sourceMap.ts):
// each top-level block's text with the ProseMirror position of each of its
// characters, the caret as (block, offsets in that text), and the way back.
import { NodeSelection, TextSelection } from 'prosemirror-state'
import type { Node as PMNode } from 'prosemirror-model'
import type { EditorView } from 'prosemirror-view'
import type { Block } from '../core/model.ts'
import { blockFromPM, captionText } from './convert.ts'
import { flashRects } from '../ui/flash.ts'

export interface BlockText { text: string; pos: number[] }

// The text a block shows: its text blocks one after another (a line break
// between), an equation or other object as a space, a figure its caption.
export function blockText(node: PMNode, start: number): BlockText {
  let text = ''
  const pos: number[] = []
  const put = (s: string, p: number) => { for (const c of s) { text += c; pos.push(p) } }
  if (node.type.name === 'figure' || node.type.name === 'table') {
    if (node.type.name === 'figure') put(captionText(node.attrs.caption || ''), start)
  }
  if (node.isLeaf || node.type.name === 'figure') return { text, pos }
  let first = true
  node.descendants((n, p) => {
    const at = start + 1 + p
    if (n.isTextblock) {
      if (!first) put('\n', at)
      first = false
      return true
    }
    if (n.isText) { const s = n.text!; for (let k = 0; k < s.length; k++) { text += s[k]; pos.push(at + k) } return false }
    if (n.isInline && n.isLeaf) { put(' ', at); return false }
    return true
  })
  return { text, pos }
}

// Every top-level block: its model block (null: a node the model drops)
// and its text.
export function syncBlocks(view: EditorView): { blocks: (Block | null)[]; texts: string[] } {
  const blocks: (Block | null)[] = []
  const texts: string[] = []
  view.state.doc.forEach((node, offset) => {
    blocks.push(blockFromPM(node))
    texts.push(blockText(node, offset).text)
  })
  return { blocks, texts }
}

// Index of the first character at or after `p`.
function charAt(bt: BlockText, p: number): number {
  let lo = 0, hi = bt.pos.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (bt.pos[mid] < p) lo = mid + 1
    else hi = mid
  }
  return lo
}

// The selection as block index and offsets in its text.
export function syncSelection(view: EditorView): { block: number; from: number; to: number } | null {
  const { doc, selection } = view.state
  if (!doc.childCount) return null
  const block = Math.min(doc.childCount - 1, selection.$from.index(0))
  let offset = 0
  for (let i = 0; i < block; i++) offset += doc.child(i).nodeSize
  const bt = blockText(doc.child(block), offset)
  const from = charAt(bt, selection.from)
  // A selection running into later blocks stops at this block's end.
  const to = selection.to <= offset + doc.child(block).nodeSize ? charAt(bt, selection.to) : bt.text.length
  return { block, from, to: Math.max(from, to) }
}

// Select [from, to) of block `block`'s text, scroll it to the middle and
// flash it.
export function revealSync(view: EditorView, block: number, from: number, to: number): boolean {
  const doc = view.state.doc
  if (block < 0 || block >= doc.childCount) return false
  let offset = 0
  for (let i = 0; i < block; i++) offset += doc.child(i).nodeSize
  const node = doc.child(block)
  const bt = blockText(node, offset)
  let sel
  if (node.isTextblock || (!node.isAtom && bt.pos.length)) {
    const a = bt.pos[Math.min(from, bt.pos.length - 1)] ?? offset + 1
    const b = to > from ? (bt.pos[Math.min(to, bt.pos.length) - 1] ?? a) + 1 : (from >= bt.pos.length ? (bt.pos[bt.pos.length - 1] ?? a - 1) + 1 : a)
    try { sel = TextSelection.create(doc, a, Math.max(a, b)) } catch { sel = null }
  }
  if (!sel) {
    try { sel = node.isAtom || !node.isTextblock ? NodeSelection.create(doc, offset) : TextSelection.near(doc.resolve(offset + 1)) } catch { return false }
  }
  view.dispatch(view.state.tr.setSelection(sel))
  view.focus()
  // In the middle of the view, then a flash on the place (a caret alone:
  // its word).
  centre(view, sel.from)
  requestAnimationFrame(() => {
    let a = sel!.from, b = sel!.to
    if (a === b && bt.pos.length) {
      const k = charAt(bt, a)
      let s = k, e = k
      while (s > 0 && /[\p{L}\p{N}]/u.test(bt.text[s - 1])) s--
      while (e < bt.text.length && /[\p{L}\p{N}]/u.test(bt.text[e])) e++
      if (e > s) { a = bt.pos[s]; b = bt.pos[e - 1] + 1 }
    }
    flashRects(rangeRects(view, a, b))
  })
  return true
}

// Scroll the page so position `pos` sits in the middle of the window.
function centre(view: EditorView, pos: number): void {
  let box: HTMLElement | null = view.dom.parentElement
  while (box && !(box.scrollHeight > box.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(box).overflowY))) box = box.parentElement
  try {
    const c = view.coordsAtPos(pos)
    if (box) {
      const r = box.getBoundingClientRect()
      box.scrollTop += (c.top + c.bottom) / 2 - (r.top + r.height / 2)
      const cx = c.left - r.left
      if (cx < 20 || cx > r.width - 20) box.scrollLeft += cx - r.width / 2
      return
    }
  } catch { /* fall back to the block */ }
  const { node: dom } = view.domAtPos(pos)
  const el = dom instanceof HTMLElement ? dom : dom.parentElement
  el?.scrollIntoView({ block: 'center' })
}

function rangeRects(view: EditorView, a: number, b: number): DOMRect[] {
  try {
    if (a === b) {
      const c = view.coordsAtPos(a)
      return [new DOMRect(c.left - 1, c.top, 3, c.bottom - c.top)]
    }
    const s = view.domAtPos(a), e = view.domAtPos(b)
    const r = document.createRange()
    r.setStart(s.node, s.offset)
    r.setEnd(e.node, e.offset)
    const rects = [...r.getClientRects()].filter(x => x.width > 0.5 && x.height > 0.5)
    if (rects.length) return rects
    const sel = view.state.selection
    if (sel instanceof NodeSelection) {
      const d = view.nodeDOM(sel.from)
      if (d instanceof HTMLElement) return [d.getBoundingClientRect()]
    }
  } catch { /* a position the DOM cannot show */ }
  return []
}
