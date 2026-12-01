// A page break (\newpage, \clearpage) on the page: a dotted line marked
// "Page break" under the text it ends, never printed. Like an element's
// box, hovering it shows a grip to drag it elsewhere and × to remove it;
// a click selects it (Backspace or Delete then remove it).
import { NodeSelection, Plugin, PluginKey, type EditorState } from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'
import { isPageBreak } from './atomicRaw.ts'
import { startMove } from './blockMover.ts'
import { deleteBlockAt } from './widgetCommands.ts'
import { N_, t } from '../i18n/index.ts'

const key = new PluginKey<DecorationSet>('kt-page-break')

// The block the bar belongs to: the page break just before it.
function breakBefore(view: EditorView, dom: HTMLElement): number {
  const p = view.posAtDOM(dom, 0)
  const before = view.state.doc.resolve(p).nodeBefore
  return before && isPageBreak(before) ? p - before.nodeSize : -1
}

function bar(view: EditorView, label: string): HTMLElement {
  const el = document.createElement('div')
  el.className = 'kt-pb'
  el.contentEditable = 'false'
  const line = document.createElement('div')
  line.className = 'kt-pb-line'
  line.title = t('{0}: click to select, drag ⋮⋮ to move it, × removes it', t(label))
  const text = document.createElement('span')
  text.className = 'kt-pb-label'
  text.textContent = t(label)
  const grip = document.createElement('span')
  grip.className = 'kt-pb-grip'
  grip.textContent = '⋮⋮'
  grip.title = t('Drag to move the page break')
  const x = document.createElement('button')
  x.type = 'button'
  x.className = 'kt-widget-close kt-pb-close'
  x.textContent = '×'
  x.title = t('Remove the page break')
  line.append(grip, text, x)
  el.appendChild(line)
  const at = (fn: (pos: number) => void) => (e: Event) => {
    e.preventDefault()
    e.stopPropagation()
    const pos = breakBefore(view, el)
    if (pos >= 0) fn(pos)
  }
  grip.addEventListener('mousedown', at(pos => startMove(view, pos)))
  x.addEventListener('mousedown', at(pos => { deleteBlockAt(pos)(view.state, view.dispatch); view.focus() }))
  line.addEventListener('mousedown', at(pos => {
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)))
    view.focus()
  }))
  return el
}

function build(state: EditorState): DecorationSet {
  const decos: Decoration[] = []
  state.doc.forEach((node, pos) => {
    if (!isPageBreak(node)) return
    const label = /\\cleardoublepage/.test(node.textContent) ? N_('Page break (next odd page)') : N_('Page break')
    // Before the sheet gap the pages put there (side -1), so it stays at
    // the foot of the text it ends.
    decos.push(Decoration.widget(pos + node.nodeSize, view => bar(view, label),
      { side: -2, ignoreSelection: true, stopEvent: () => true, key: `pb:${label}` }))
  })
  return DecorationSet.create(state.doc, decos)
}

export function pageBreakPlugin(): Plugin<DecorationSet> {
  return new Plugin<DecorationSet>({
    key,
    state: {
      init: (_c, s) => build(s),
      apply: (tr, prev, _o, s) => (tr.docChanged ? build(s) : prev),
    },
    props: { decorations: s => key.getState(s) },
  })
}
