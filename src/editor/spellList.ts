// The Spelling panel's view of the visual editor: every mistake of the
// document's prose with where it is (DocumentEditor.misspellings), and
// the change that corrects one (DocumentEditor.replace_range).
import type { Node as PMNode } from 'prosemirror-model'
import type { EditorState, Transaction } from 'prosemirror-state'
import { contextAround, type SpellHighlighter } from '../spell/spellcheck.ts'
import type { GrammarChecker, GrammarIssue } from '../spell/grammar.ts'

// A text block's text with the document position of each character;
// inline objects read as U+FFFC, which no word contains.
export function blockChars(node: PMNode, start: number): { text: string; pos: number[] } {
  let text = ''
  const pos: number[] = []
  node.forEach((child, off) => {
    if (child.isText) {
      const t = child.text!
      for (let i = 0; i < t.length; i++) { text += t[i]; pos.push(start + off + i) }
    } else {
      text += '￼'
      pos.push(start + off)
    }
  })
  return { text, pos }
}

// One spelling mistake, as the Spelling panel lists it: where it is in
// the document, the word, and the text around it in its paragraph.
export interface Misspelling {
  start: number
  end: number
  word: string
  before: string
  after: string
  // A grammar finding (grammar.ts), not a spelling mistake.
  grammar?: GrammarIssue
}

// Every unknown word of the document's prose, in order
// (DocumentEditor.misspellings): the same blocks as the underline.
export function misspellings(doc: PMNode, sh: SpellHighlighter): Misspelling[] {
  const out: Misspelling[] = []
  doc.descendants((node, p) => {
    if (!node.isTextblock) return true
    if (node.type.spec.code) return false
    const { text, pos } = blockChars(node, p + 1)
    for (const [a, b] of sh.misspelledRanges(text)) {
      if (b <= a) continue
      const [before, after] = contextAround(text, a, b)
      out.push({ start: pos[a], end: pos[b - 1] + 1, word: text.slice(a, b), before, after })
    }
    return false
  })
  return out
}

// The transaction that puts `text` in place of [start, end) if it still
// reads `word`, keeping the word's marks (bold, italic, font), as the
// right-click suggestions do; null when the text moved on.
export function replaceWord(state: EditorState, start: number, end: number, word: string,
  text: string): Transaction | null {
  const doc = state.doc
  if (start < 0 || end > doc.content.size || doc.textBetween(start, end, '\n', '\uFFFC') !== word) return null
  if (!text) return state.tr.delete(start, end)
  const marks = (start < end ? doc.resolve(start).marksAcross(doc.resolve(end)) : doc.resolve(start).marks()) ?? []
  return state.tr.replaceWith(start, end, state.schema.text(text, marks))
}

// Each text block of the prose, with its text and each character's place.
export function eachBlock(doc: PMNode, f: (text: string, pos: number[]) => void): void {
  doc.descendants((node, p) => {
    if (!node.isTextblock) return true
    if (node.type.spec.code) return false
    const { text, pos } = blockChars(node, p + 1)
    f(text, pos)
    return false
  })
}

export const issueSpan = (pos: number[], i: GrammarIssue): [number, number] | null => {
  if (i.end <= i.start || i.end > pos.length) return null
  return [pos[i.start], pos[i.end - 1] + 1]
}

// Every finding of the document's prose, as the Spelling & Grammar panel
// lists them (with the spelling mistakes).
export function grammarItems(doc: PMNode, gc: GrammarChecker): Misspelling[] {
  const out: Misspelling[] = []
  if (!gc.isEnabled()) return out
  eachBlock(doc, (text, pos) => {
    for (const i of gc.issues(text) ?? []) {
      const s = issueSpan(pos, i)
      if (!s) continue
      const [before, after] = contextAround(text, i.start, i.end)
      out.push({ start: s[0], end: s[1], word: i.problem, before, after, grammar: i })
    }
  })
  return out
}
