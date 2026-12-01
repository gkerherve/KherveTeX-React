// Live grammar checking: a blue double underline under what Harper finds
// (spell/grammar.ts), beside spelling's red wavy one, on the same text
// (every text block but code; math, citations and references are objects
// it does not read). A paragraph is checked a moment after typing pauses;
// until then the one being typed shows no grammar underline.
import type { Node as PMNode } from 'prosemirror-model'
import { Plugin, PluginKey, type EditorState } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'
import { grammarChecker } from '../spell/shared.ts'
import { shownMessage, type GrammarChecker, type GrammarIssue } from '../spell/grammar.ts'
import { blockChars, eachBlock, issueSpan as span } from './spellList.ts'

export const grammarKey = new PluginKey<GrammarState>('kt-grammar')
export const GRAMMAR_REFRESH = 'kt-grammar-refresh'

interface GrammarState {
  decos: DecorationSet
  // Paragraphs not checked yet.
  missing: string[]
}

function build(doc: PMNode, gc: GrammarChecker): GrammarState {
  if (!gc.isEnabled()) return { decos: DecorationSet.empty, missing: [] }
  const decos: Decoration[] = []
  const missing: string[] = []
  eachBlock(doc, (text, pos) => {
    const found = gc.issues(text)
    if (found === null) { missing.push(text); return }
    for (const i of found) {
      const s = span(pos, i)
      if (s) decos.push(Decoration.inline(s[0], s[1], { class: 'kt-grammar', title: shownMessage(i.message) }))
    }
  })
  return { decos: DecorationSet.create(doc, decos), missing }
}

// The finding under a document position, if any (the right-click menu).
export function grammarAt(state: EditorState, at: number): { from: number; to: number; issue: GrammarIssue } | null {
  const gc = grammarChecker()
  const $p = state.doc.resolve(at)
  const block = $p.parent
  if (!block.isTextblock || block.type.spec.code) return null
  const { text, pos } = blockChars(block, $p.start())
  for (const i of gc.issues(text) ?? []) {
    const s = span(pos, i)
    if (s && at >= s[0] && at <= s[1]) return { from: s[0], to: s[1], issue: i }
  }
  return null
}

// Paragraphs not checked yet, asked for once typing pauses.
export function grammarPlugin(): Plugin<GrammarState> {
  return new Plugin<GrammarState>({
    key: grammarKey,
    state: {
      init: (_c, state) => build(state.doc, grammarChecker()),
      apply: (tr, prev, _old, state) => tr.docChanged || tr.getMeta(GRAMMAR_REFRESH) ? build(state.doc, grammarChecker()) : prev,
    },
    props: { decorations: state => grammarKey.getState(state)!.decos },
    view(view) {
      let timer = 0
      const ask = (delay: number) => {
        clearTimeout(timer)
        timer = window.setTimeout(() => {
          const m = grammarKey.getState(view.state)?.missing ?? []
          if (m.length) grammarChecker().request(m)
        }, delay)
      }
      ask(300)
      return {
        update(v, prevState) {
          const now = grammarKey.getState(v.state)!, was = grammarKey.getState(prevState)!
          if (now !== was && now.missing.length) ask(v.state.doc !== prevState.doc ? 700 : 50)
        },
        destroy() { clearTimeout(timer) },
      }
    },
  })
}
