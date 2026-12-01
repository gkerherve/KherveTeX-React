// A citation or a cross-reference clicked on the page: a small bar under it,
// as Word shows for a field - Edit (the citation's or the reference's
// dialog, on what it cites or refers to), Go to (a reference's figure,
// table, equation or heading) and × (removes it; Undo brings it back). A
// double-click edits it at once, and it can be dragged to another place in
// the text like a word.
import { NodeSelection, Plugin, TextSelection } from 'prosemirror-state'
import type { Node as PMNode } from 'prosemirror-model'
import type { EditorView } from 'prosemirror-view'
import { t } from '../i18n/index.ts'

// Asked of the app (actions/refs.ts, actions/editor.ts): open the dialog
// on this citation or reference; what it gives replaces the selected one.
export const EDIT_INLINE_REF = 'kt-edit-inline-ref'
export interface EditInlineRef { type: 'citation' | 'crossref'; attrs: Record<string, unknown> }

const isRef = (n: PMNode | null | undefined): n is PMNode =>
  !!n && (n.type.name === 'citation' || n.type.name === 'crossref')

// Where a label is defined: a heading, figure, table or equation carrying
// it, or a LaTeX block with \label{it}.
export function labelTarget(doc: PMNode, label: string): number | null {
  let found: number | null = null
  doc.descendants((n, pos) => {
    if (found !== null) return false
    if (n.attrs.label === label || (n.type.name === 'raw_latex' && n.textContent.includes(`\\label{${label}}`))) {
      found = pos
      return false
    }
    return true
  })
  return found
}

function editEvent(view: EditorView, pos: number): void {
  const n = view.state.doc.nodeAt(pos)
  if (!isRef(n)) return
  view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)))
  window.dispatchEvent(new CustomEvent<EditInlineRef>(EDIT_INLINE_REF,
    { detail: { type: n.type.name as EditInlineRef['type'], attrs: { ...n.attrs } } }))
}

export function inlineRefBarPlugin(): Plugin {
  return new Plugin({
    props: {
      handleDoubleClickOn(view, _pos, node, nodePos) {
        if (!isRef(node) || !view.editable) return false
        editEvent(view, nodePos)
        return true
      },
    },
    view(view) {
      const bar = document.createElement('div')
      bar.className = 'kt-ref-bar'
      bar.hidden = true
      const what = document.createElement('span')
      what.className = 'kt-ref-bar-what'
      const btn = (text: string, title: string, cls = '') => {
        const b = document.createElement('button')
        b.type = 'button'
        b.textContent = text
        b.title = title
        if (cls) b.className = cls
        return b
      }
      const edit = btn('Edit…', '')
      const go = btn('Go to', '')
      const remove = btn('×', '', 'kt-ref-bar-x')
      bar.append(what, edit, go, remove)
      document.body.append(bar)
      let at = -1

      const show = () => {
        const sel = view.state.selection
        const n = sel instanceof NodeSelection ? sel.node : null
        if (!isRef(n) || !view.editable || !view.hasFocus()) { bar.hidden = true; at = -1; return }
        at = sel.from
        const dom = view.nodeDOM(at)
        if (!(dom instanceof HTMLElement)) { bar.hidden = true; return }
        const r = dom.getBoundingClientRect()
        const cite = n.type.name === 'citation'
        const keys = (n.attrs.keys as string[]) ?? []
        what.textContent = cite ? t('Cites {0}', keys.join(', ') || t('nothing')) : t('Refers to {0}', n.attrs.label || t('nothing'))
        edit.title = cite ? t('Change what this citation cites, or its style (double-click does it too)')
          : t('Change what this reference refers to, or how it shows (double-click does it too)')
        go.hidden = cite
        go.title = t('Go to what it refers to')
        remove.title = cite ? t('Remove this citation (Undo brings it back)') : t('Remove this reference (Undo brings it back)')
        bar.style.left = `${Math.max(4, r.left)}px`
        bar.style.top = `${r.bottom + 4}px`
        bar.hidden = false
      }
      const keep = (e: Event) => { e.preventDefault(); e.stopPropagation() }
      edit.addEventListener('mousedown', e => { keep(e); if (at >= 0) editEvent(view, at) })
      go.addEventListener('mousedown', e => {
        keep(e)
        const n = at >= 0 ? view.state.doc.nodeAt(at) : null
        if (!isRef(n) || n.type.name !== 'crossref') return
        const target = labelTarget(view.state.doc, String(n.attrs.label))
        if (target === null) { what.textContent = t('Nothing in the document has the label {0}', n.attrs.label); return }
        const doc = view.state.doc
        view.dispatch(view.state.tr.setSelection(TextSelection.near(doc.resolve(Math.min(target + 1, doc.content.size)))).scrollIntoView())
        view.focus()
      })
      remove.addEventListener('mousedown', e => {
        keep(e)
        if (at < 0 || !isRef(view.state.doc.nodeAt(at))) return
        const tr = view.state.tr.delete(at, at + 1)
        view.dispatch(tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(at, tr.doc.content.size)))).scrollIntoView())
        view.focus()
      })
      const hide = () => { bar.hidden = true }
      const scroller = view.dom.closest('.desk')
      scroller?.addEventListener('scroll', show, { passive: true })
      view.dom.addEventListener('blur', () => setTimeout(() => { if (!view.hasFocus() && !bar.matches(':hover')) hide() }, 0))
      return {
        update: show,
        destroy() { scroller?.removeEventListener('scroll', show); bar.remove() },
      }
    },
  })
}
