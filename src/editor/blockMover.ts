// Moving a box, a table, a figure or an element (Insert ▸ Elements) by dragging it, as Word moves a table by its
// handle: hover over one and a grip shows in the left margin; drag the grip
// and a line shows where it will land between the blocks; let go to move it.
// A box moves whole (all its paragraphs).
import { NodeSelection, Plugin, TextSelection, type EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { parseWidget } from '../core/widgets.ts'
import { isCallout } from '../core/model.ts'
import { isAtomicRaw, parsePosterHead, posterBlockFoot, posterBlockHead } from './atomicRaw.ts'
import { TOC_TITLES, tocBlock } from './toc.ts'
import { listTitle } from '../core/abbreviations.ts'
import { t } from '../i18n/index.ts'

// A drag started from a block's own handle (a page break's, a poster
// block's): dispatched on the editor's DOM with the block's position.
export const MOVE_EVENT = 'kt-move-start'
export function startMove(view: EditorView, pos: number): void {
  view.dom.dispatchEvent(new CustomEvent(MOVE_EVENT, { detail: { pos } }))
}

// The reference list written out (\\begin{thebibliography}).
export const isBibList = (text: string) => text.includes('\\begin{thebibliography}')
// The event an edit button sends (the editor opens References ▸ Bibliography).
export const BIB_EDIT_EVENT = 'kt-bibliography'

// A run of top-level blocks that moves as one: a box's paragraphs, a table,
// or (as a place to drop) any other block.
interface Unit { from: number; to: number; movable: boolean }

export function blockUnits(state: EditorState): Unit[] {
  const units: Unit[] = []
  // A poster's \block{Title}{ ... }: its title line, its text and its
  // closing brace move as one.
  let poster: Unit | null = null
  state.doc.forEach((node, pos) => {
    const end = pos + node.nodeSize
    if (poster) {
      poster.to = end
      if (posterBlockFoot(node)) poster = null
      return
    }
    if (posterBlockHead(node)) {
      poster = { from: pos, to: end, movable: true }
      units.push(poster)
      return
    }
    // A box, or a theorem, lemma, proof… (its paragraphs move together).
    const box = node.type.name === 'theorem'
    const prev = units[units.length - 1]
    // A paragraph continuing the box before it joins that box.
    if (box && !node.attrs.start && prev?.movable && prev.to === pos) {
      const before = state.doc.nodeAt(prev.from)
      if (before?.type.name === 'theorem' && before.attrs.kind === node.attrs.kind) { prev.to = end; return }
    }
    // Insert ▸ Elements (checklists, progress bars, timelines...) move too.
    // A page break, an exam's questions or cover.
    const element = node.type.name === 'raw_latex' && isAtomicRaw(node, state)
    // A table of contents, a list of figures or of tables.
    // A table of contents, list of figures... or the list of abbreviations.
    const toc = node.type.name === 'raw_latex' && (!!tocBlock(node.textContent) || listTitle(node.textContent) !== null || isBibList(node.textContent))
    units.push({ from: pos, to: end, movable: box || element || toc || ['table', 'math_block', 'figure'].includes(node.type.name) })
  })
  return units
}

// The transaction moving [from, to) to the boundary at target (a unit's start
// or the end of the document); the caret goes to the start of what moved.
export function moveBlocks(state: EditorState, from: number, to: number, target: number) {
  if (target >= from && target <= to) return null
  const slice = state.doc.slice(from, to)
  const tr = state.tr
  let start: number
  if (target > to) {
    tr.insert(target, slice.content)
    tr.delete(from, to)
    start = target - (to - from)
  } else {
    tr.delete(from, to)
    tr.insert(target, slice.content)
    start = target
  }
  // An element stays selected (its tab open); else the caret at its start.
  const moved = tr.doc.nodeAt(start)
  if (moved?.type.name === 'figure' || (moved?.type.name === 'raw_latex' && (parseWidget(moved.textContent) || isAtomicRaw(moved, state)))) tr.setSelection(NodeSelection.create(tr.doc, start))
  else tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(start + 1, tr.doc.content.size))))
  return tr
}

function rectOf(view: EditorView, pos: number): DOMRect | null {
  const dom = view.nodeDOM(pos)
  if (!(dom instanceof HTMLElement)) return null
  // A table of contents: its LaTeX line is hidden, the list drawn after it.
  const next = dom.nextElementSibling
  if (next instanceof HTMLElement && next.classList.contains('kt-toc')) return next.getBoundingClientRect()
  // The reference list: its title hangs out to the left of the entries.
  const title = dom.querySelector(':scope > .kt-bib-title')
  if (title) {
    const r = dom.getBoundingClientRect(), tr = title.getBoundingClientRect()
    return new DOMRect(Math.min(r.left, tr.left), r.top, r.right - Math.min(r.left, tr.left), r.height)
  }
  return dom.getBoundingClientRect()
}

function scrollerOf(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY
    if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return p
  }
  return null
}

export function blockMoverPlugin(): Plugin {
  return new Plugin({
    view(view) {
      const grip = document.createElement('div')
      grip.className = 'kt-move-grip'
      grip.title = t('Drag to move')
      grip.textContent = '⋮⋮'
      grip.hidden = true
      // A theorem, lemma, proof…: a × at its top right removes it with its
      // text (Undo brings it back). A coloured box has its own × (plugins.ts).
      const close = document.createElement('button')
      close.type = 'button'
      close.className = 'kt-move-close'
      close.textContent = '\u00d7'
      close.hidden = true
      // The reference list: a ✎ beside the × opens References ▸ Bibliography.
      const edit = document.createElement('button')
      edit.type = 'button'
      edit.className = 'kt-move-close kt-move-edit'
      edit.textContent = '\u270e'
      edit.title = t('Edit the references…')
      edit.hidden = true
      const line = document.createElement('div')
      line.className = 'kt-move-line'
      line.hidden = true
      document.body.append(grip, close, edit, line)

      let hover: Unit | null = null
      let drag: { unit: Unit; target: number | null } | null = null
      let hideTimer = 0

      const place = (u: Unit) => {
        const r = rectOf(view, u.from)
        if (!r) return
        grip.style.left = `${r.left - 22}px`
        grip.style.top = `${r.top + 1}px`
        grip.hidden = false
        const n = view.state.doc.nodeAt(u.from)
        const toc = n?.type.name === 'raw_latex' ? tocBlock(n.textContent) : null
        const acro = n?.type.name === 'raw_latex' && listTitle(n.textContent) !== null
        const bib = n?.type.name === 'raw_latex' && isBibList(n.textContent)
        if (bib) {
          edit.style.left = `${r.right + 30}px`
          edit.style.top = `${r.top + 1}px`
          edit.hidden = false
        } else edit.hidden = true
        if (toc || acro || bib || n?.type.name === 'figure' || (n?.type.name === 'theorem' && !isCallout(n.attrs.kind))) {
          close.title = n?.type.name === 'figure' ? t('Remove this figure (Undo brings it back)') : bib ? t('Remove the reference list (Undo brings it back)') : acro ? t('Remove the list of abbreviations (Undo brings it back)') : toc ? t('Remove this {0} (Undo brings it back)', toc.kind === 'tableofcontents' ? t('Table of Contents') : t(TOC_TITLES[toc.kind]))
            : t('Remove this {0} and its text (Undo brings it back)', t(n!.attrs.kind))
          close.style.left = `${r.right + 6}px`
          close.style.top = `${r.top + 1}px`
          close.hidden = false
        } else close.hidden = true
      }
      const hide = () => { hover = null; grip.hidden = true; close.hidden = true; edit.hidden = true }
      const onMove = (e: MouseEvent) => {
        if (drag || !view.editable) return
        const at = view.posAtCoords({ left: e.clientX, top: e.clientY })
        // (A table and an equation show their own grip: views.ts; a poster
        // block placed freely is dragged by its title bar: posterView.ts.)
        const own = (x: Unit) => {
          const n = view.state.doc.nodeAt(x.from)
          return ['table', 'math_block'].includes(n?.type.name ?? '') || (n?.type.name === 'raw_latex' && !!parsePosterHead(n.textContent))
        }
        const u = at ? blockUnits(view.state).find(x => x.movable && at.pos >= x.from && at.pos <= x.to && !own(x)) : undefined
        if (u) {
          clearTimeout(hideTimer)
          hover = u
          place(u)
        } else if (hover) {
          // A moment to reach the grip in the margin.
          clearTimeout(hideTimer)
          hideTimer = window.setTimeout(() => { if (!drag) hide() }, 400)
        }
      }
      const onScroll = () => { if (!drag) hide() }

      // The boundary nearest the mouse: before a unit, or at the very end.
      // In columns (a poster, a two-column page) the column under the mouse
      // first: a boundary in another column is only taken when none is.
      type Cand = { pos: number; y: number; left: number; width: number }
      const nearest = (x: number, y: number, moving: Unit): Cand | null => {
        let best: Cand | null = null
        let bestD = Infinity
        const units = blockUnits(view.state)
        const cands: Cand[] = []
        for (const u of units) {
          // (Not a poster's hidden \column markers: they sit where the text
          // runs, not where the page draws its columns.)
          const dom = view.nodeDOM(u.from)
          if (dom instanceof HTMLElement && dom.classList.contains('kt-poster-mark')) continue
          const r = rectOf(view, u.from)
          if (r && (r.width > 0 || r.height > 0)) cands.push({ pos: u.from, y: r.top - 2, left: r.left, width: r.width })
        }
        // A poster block: also just under it (the last place in its column).
        for (const u of units) {
          const n = view.state.doc.nodeAt(u.from)
          if (n?.type.name !== 'raw_latex' || !parsePosterHead(n.textContent)) continue
          const foot = view.state.doc.resolve(u.to).nodeBefore
          const r = foot ? rectOf(view, u.to - foot.nodeSize) : null
          const h = rectOf(view, u.from)
          if (r && h) cands.push({ pos: u.to, y: r.bottom + 2, left: h.left, width: h.width })
        }
        const last = units[units.length - 1]
        const lr = last && rectOf(view, last.from)
        if (lr) cands.push({ pos: view.state.doc.content.size, y: lr.bottom + 2, left: lr.left, width: lr.width })
        for (const c of cands) {
          if (c.pos >= moving.from && c.pos <= moving.to) continue
          const off = x < c.left - 30 || x > c.left + c.width + 30 ? 100000 : 0
          const d = Math.abs(c.y - y) + off
          if (d < bestD) { best = c; bestD = d }
        }
        return best
      }
      const dragMove = (e: MouseEvent) => {
        if (!drag) return
        e.preventDefault()
        // Near the top or bottom of the page: scroll it.
        const sc = scrollerOf(view.dom)
        if (sc) {
          const r = sc.getBoundingClientRect()
          if (e.clientY < r.top + 40) sc.scrollTop -= 14
          else if (e.clientY > r.bottom - 40) sc.scrollTop += 14
        }
        const b = nearest(e.clientX, e.clientY, drag.unit)
        drag.target = b?.pos ?? null
        if (b) {
          line.style.left = `${b.left}px`
          line.style.width = `${b.width}px`
          line.style.top = `${b.y}px`
          line.hidden = false
        } else line.hidden = true
        grip.style.top = `${e.clientY - 9}px`
      }
      const dragEnd = () => {
        window.removeEventListener('mousemove', dragMove, true)
        window.removeEventListener('mouseup', dragEnd, true)
        document.body.classList.remove('kt-moving')
        line.hidden = true
        grip.hidden = true
        close.hidden = true
        edit.hidden = true
        const d = drag
        drag = null
        hover = null
        if (!d || d.target === null) return
        const tr = moveBlocks(view.state, d.unit.from, d.unit.to, d.target)
        if (tr) view.dispatch(tr)
        view.focus()
      }
      grip.addEventListener('mousedown', e => {
        if (e.button !== 0 || !hover) return
        e.preventDefault()
        drag = { unit: hover, target: null }
        close.hidden = true
        edit.hidden = true
        document.body.classList.add('kt-moving')
        window.addEventListener('mousemove', dragMove, true)
        window.addEventListener('mouseup', dragEnd, true)
      })
      grip.addEventListener('mouseenter', () => clearTimeout(hideTimer))
      close.addEventListener('mouseenter', () => clearTimeout(hideTimer))
      edit.addEventListener('mouseenter', () => clearTimeout(hideTimer))
      edit.addEventListener('mousedown', e => {
        if (e.button !== 0 || !hover) return
        e.preventDefault()
        e.stopPropagation()
        const pos = hover.from
        hide()
        view.dom.dispatchEvent(new CustomEvent(BIB_EDIT_EVENT, { bubbles: true, detail: { pos } }))
      })
      close.addEventListener('mousedown', e => {
        if (e.button !== 0 || !hover) return
        e.preventDefault()
        e.stopPropagation()
        const { from, to } = hover
        hide()
        const tr = view.state.tr.delete(from, to)
        if (!tr.doc.childCount) tr.insert(0, view.state.schema.nodes.paragraph.create())
        tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(from, tr.doc.content.size))))
        view.dispatch(tr.scrollIntoView())
        view.focus()
      })
      // A block's own handle (a page break's, a poster block's title bar).
      const onStart = (e: Event) => {
        const pos = (e as CustomEvent<{ pos: number }>).detail?.pos
        const u = blockUnits(view.state).find(x => x.movable && x.from === pos)
        if (!u || drag) return
        hover = u
        drag = { unit: u, target: null }
        document.body.classList.add('kt-moving')
        window.addEventListener('mousemove', dragMove, true)
        window.addEventListener('mouseup', dragEnd, true)
      }
      view.dom.addEventListener(MOVE_EVENT, onStart)

      const host = view.dom.parentElement ?? view.dom
      host.addEventListener('mousemove', onMove)
      const sc = scrollerOf(view.dom)
      sc?.addEventListener('scroll', onScroll)
      return {
        // The text changed under it: the grip and × go until the next hover
        // (not for a selection or the page being laid out again).
        update(v, prev) { if (!drag && hover && v.state.doc !== prev.doc) hide() },
        destroy() {
          view.dom.removeEventListener(MOVE_EVENT, onStart)
          host.removeEventListener('mousemove', onMove)
          sc?.removeEventListener('scroll', onScroll)
          grip.remove()
          close.remove()
          edit.remove()
          line.remove()
        },
      }
    },
  })
}
