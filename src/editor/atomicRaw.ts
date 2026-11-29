// LaTeX blocks the page view shows as one object, never as code: an
// element (Insert ▸ Elements), a page break, an exam's questions and its
// cover. Like an element, a click selects one, × removes it, its grip
// moves it, and Backspace or Delete next to it never eats into its LaTeX
// (a page break half deleted left a red "\newpag" that could not be got
// rid of). A poster's \block{Title}{ ... } is a run of blocks: its title
// line and its closing brace.
import type { Node as PMNode } from 'prosemirror-model'
import type { EditorState } from 'prosemirror-state'
import { isExamCover, isQuestionsBlock } from '../core/exam.ts'
import { parseWidget } from '../core/widgets.ts'
import { layoutKey } from './plugins.ts'

export const PAGE_BREAK_RE = /^\s*\\(?:newpage|clearpage|cleardoublepage|pagebreak)\s*$/

export function isPageBreak(n: PMNode | null | undefined): boolean {
  return !!n && n.type.name === 'raw_latex' && PAGE_BREAK_RE.test(n.textContent)
}

function docClass(state: EditorState | null): string {
  if (!state) return ''
  return (layoutKey.getState(state)?.meta.documentclass || '').toLowerCase()
}

// An exam's questions or cover, drawn as printed.
export function isExamBlock(n: PMNode | null | undefined, state: EditorState | null): boolean {
  if (!n || n.type.name !== 'raw_latex' || docClass(state) !== 'exam') return false
  const t = n.textContent
  return isQuestionsBlock(t) || isExamCover(t)
}

export function isAtomicRaw(n: PMNode | null | undefined, state: EditorState | null): boolean {
  if (!n || n.type.name !== 'raw_latex') return false
  if (parseWidget(n.textContent) || isPageBreak(n) || isExamBlock(n, state)) return true
  // A poster block's title line and closing brace.
  return (posterBlockHead(n) || posterBlockFoot(n)) && docClass(state) === 'tikzposter'
}

// What removing the object at `pos` takes away: a poster block whole
// (from its title line or its closing brace), else the block itself.
export function atomicRange(doc: PMNode, pos: number): { from: number; to: number } | null {
  const n = doc.nodeAt(pos)
  if (!n) return null
  if (posterBlockHead(n)) return posterBlockRange(doc, pos) ?? { from: pos, to: pos + n.nodeSize }
  if (posterBlockFoot(n)) {
    let head = -1
    doc.forEach((b, p) => { if (p < pos && posterBlockHead(b)) head = p })
    const r = head >= 0 ? posterBlockRange(doc, head) : null
    if (r && r.to === pos + n.nodeSize) return r
  }
  return { from: pos, to: pos + n.nodeSize }
}

// The poster block holding the selection (its title line's position and
// settings), or null.
export function posterBlockAt(state: EditorState): { at: number; head: PosterHead } | null {
  const pos = state.selection.from
  let found: { at: number; head: PosterHead } | null = null
  state.doc.forEach((n, p) => {
    if (p > pos || n.type.name !== 'raw_latex') return
    const h = parsePosterHead(n.textContent)
    if (h) { const r = posterBlockRange(state.doc, p); found = r && pos < r.to ? { at: p, head: h } : null }
  })
  return found
}

export const POSTER_BLOCK_RE = /^\s*\\block\s*\{([\s\S]*)\}\s*\{\s*$/
// A block placed freely on the poster (serializer.ts posterFreeOpen):
// \kTblock{x}{y}{width}{colour}{Title}{ - x, y from the paper's top left,
// in cm; the colour HTML, empty for the theme's.
export const POSTER_FREE_RE = /^\s*\\kTblock\{(-?[\d.]+)\}\{(-?[\d.]+)\}\{([\d.]+)\}\{([0-9A-Fa-f]{6})?\}\{([\s\S]*)\}\{\s*$/
export interface PosterHead { free: boolean; x: number; y: number; w: number; color: string; title: string }
export function parsePosterHead(text: string): PosterHead | null {
  const f = POSTER_FREE_RE.exec(text)
  if (f) return { free: true, x: +f[1], y: +f[2], w: +f[3], color: (f[4] ?? '').toUpperCase(), title: f[5] === '\\mbox{}' ? '' : f[5] }
  const b = POSTER_BLOCK_RE.exec(text)
  return b ? { free: false, x: 0, y: 0, w: 0, color: '', title: b[1] } : null
}
export const posterBlockHead = (n: PMNode | null | undefined) => !!n && n.type.name === 'raw_latex' && parsePosterHead(n.textContent) !== null
export const posterBlockFoot = (n: PMNode | null | undefined) => !!n && n.type.name === 'raw_latex' && /^\s*\}\s*$/.test(n.textContent)

// A poster block's range [from, to) from its title line at `pos`.
export function posterBlockRange(doc: PMNode, pos: number): { from: number; to: number } | null {
  const head = doc.nodeAt(pos)
  if (!posterBlockHead(head)) return null
  let to = pos + head!.nodeSize
  let found = false
  doc.forEach((n, p) => {
    if (found || p < to) return
    to = p + n.nodeSize
    if (posterBlockFoot(n)) found = true
  })
  return found ? { from: pos, to } : null
}
