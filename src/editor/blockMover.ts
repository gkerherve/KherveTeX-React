// Moving a box, a table or an element (Insert ▸ Elements) by dragging it, as Word moves a table by its
// handle: hover over one and a grip shows in the left margin; drag the grip
// and a line shows where it will land between the blocks; let go to move it.
// A box moves whole (all its paragraphs).
import { NodeSelection, Plugin, TextSelection, type EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { parseWidget } from '../core/widgets.ts'
import { isAtomicRaw, posterBlockFoot, posterBlockHead } from './atomicRaw.ts'

// A drag started from a block's own handle (a page break's, a poster
// block's): dispatched on the editor's DOM with the block's position.
export const MOVE_EVENT = 'kt-move-start'
export function startMove(view: EditorView, pos: number): void {
  view.dom.dispatchEvent(new CustomEvent(MOVE_EVENT, { detail: { pos } }))
}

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
    units.push({ from: pos, to: end, movable: box || element || node.type.name === 'table' || node.type.name === 'math_block' })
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
  if (moved?.type.name === 'raw_latex' && (parseWidget(moved.textContent) || isAtomicRaw(moved, state))) tr.setSelection(NodeSelection.create(tr.doc, start))
  else tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(start + 1, tr.doc.content.size))))
  return tr
}

function rectOf(view: EditorView, pos: number): DOMRect | null {
  const dom = view.nodeDOM(pos)
  return dom instanceof HTMLElement ? dom.getBoundingClientRect() : null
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
      grip.title = 'Drag to move'
      grip.textContent = '⋮⋮'
      grip.hidden = true
      const line = document.createElement('div')
      line.className = 'kt-move-line'
      line.hidden = true
      document.body.append(grip, line)

      let hover: Unit | null = null
      let drag: { unit: Unit; target: number | null } | null = null
      let hideTimer = 0

      const place = (u: Unit) => {
        const r = rectOf(view, u.from)
        if (!r) return
        grip.style.left = `${r.left - 22}px`
        grip.style.top = `${r.top + 1}px`
        grip.hidden = false
      }
      const onMove = (e: MouseEvent) => {
        if (drag || !view.editable) return
        const at = view.posAtCoords({ left: e.clientX, top: e.clientY })
        // (A table and an equation show their own grip: views.ts.)
        const u = at ? blockUnits(view.state).find(x => x.movable && at.pos >= x.from && at.pos <= x.to && !['table', 'math_block'].includes(view.state.doc.nodeAt(x.from)?.type.name ?? '')) : undefined
        if (u) {
          clearTimeout(hideTimer)
          hover = u
          place(u)
        } else if (hover) {
          // A moment to reach the grip in the margin.
          clearTimeout(hideTimer)
          hideTimer = window.setTimeout(() => { if (!drag) { hover = null; grip.hidden = true } }, 400)
        }
      }
      const onScroll = () => { if (!drag) { hover = null; grip.hidden = true } }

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
          const r = rectOf(view, u.from)
          if (r && (r.width > 0 || r.height > 0)) cands.push({ pos: u.from, y: r.top - 2, left: r.left, width: r.width })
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
        document.body.classList.add('kt-moving')
        window.addEventListener('mousemove', dragMove, true)
        window.addEventListener('mouseup', dragEnd, true)
      })
      grip.addEventListener('mouseenter', () => clearTimeout(hideTimer))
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
        update() { if (!drag && hover) { hover = null; grip.hidden = true } },
        destroy() {
          view.dom.removeEventListener(MOVE_EVENT, onStart)
          host.removeEventListener('mousemove', onMove)
          sc?.removeEventListener('scroll', onScroll)
          grip.remove()
          line.remove()
        },
      }
    },
  })
}
