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
  return !!parseWidget(n.textContent) || isPageBreak(n) || isExamBlock(n, state)
}

export const POSTER_BLOCK_RE = /^\s*\\block\s*\{([\s\S]*)\}\s*\{\s*$/
export const posterBlockHead = (n: PMNode | null | undefined) => !!n && n.type.name === 'raw_latex' && POSTER_BLOCK_RE.test(n.textContent)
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
