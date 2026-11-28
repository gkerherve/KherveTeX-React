// Show formatting marks (¶), as Word shows them: every space typed is a
// middle dot (·), every tab an arrow (→), so two spaces show as two dots.
// The page keeps each space's width as typed; LaTeX prints any run of
// spaces as one, which the PDF shows. Display only: decorations over the
// characters, built only while the marks are on.
import type { Node as PMNode } from 'prosemirror-model'
import { Plugin, PluginKey, type EditorState } from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'

interface MarksState { on: boolean; decos: DecorationSet }
const key = new PluginKey<MarksState>('kt-space-marks')

// LaTeX blocks are code: their spaces are not marked.
const CODE = new Set(['raw_latex', 'raw_float', 'math_block'])

function build(doc: PMNode): DecorationSet {
  const decos: Decoration[] = []
  doc.descendants((node, pos, parent) => {
    if (CODE.has(node.type.name)) return false
    if (!node.isText || (parent && CODE.has(parent.type.name))) return true
    const t = node.text ?? ''
    for (let i = 0; i < t.length; i++) {
      const c = t[i]
      if (c === ' ' || c === '\u00a0') decos.push(Decoration.inline(pos + i, pos + i + 1, { class: c === ' ' ? 'kt-sp' : 'kt-sp kt-nbsp' }))
      else if (c === '\t') decos.push(Decoration.inline(pos + i, pos + i + 1, { class: 'kt-tab' }))
    }
    return false
  })
  return DecorationSet.create(doc, decos)
}

// The switch outlives one document: a document opened while the marks
// are on shows them at once.
let wanted = false

export function setSpaceMarks(view: EditorView, on: boolean): void {
  wanted = on
  view.dispatch(view.state.tr.setMeta(key, on).setMeta('addToHistory', false))
}

export function spaceMarksPlugin(): Plugin<MarksState> {
  return new Plugin<MarksState>({
    key,
    state: {
      init: (_c, s) => (wanted ? { on: true, decos: build(s.doc) } : { on: false, decos: DecorationSet.empty }),
      apply: (tr, prev, _old, s: EditorState) => {
        const turn = tr.getMeta(key) as boolean | undefined
        const on = turn ?? prev.on
        if (!on) return prev.on ? { on: false, decos: DecorationSet.empty } : prev
        if (turn !== undefined && !prev.on) return { on, decos: build(s.doc) }
        return tr.docChanged ? { on, decos: build(s.doc) } : prev
      },
    },
    props: { decorations: s => key.getState(s)?.decos },
  })
}
