// The text cursor, drawn by kTeX as Word draws its own: a bar as tall as
// the line it stands on, in the text's colour, solid while typing or
// moving and blinking on and off when still. The browser's caret is
// hidden: WebKit (the desktop app's engine) sized it from the font's
// extent, not the line, so in a table row it ran over the rules into the
// rows above and below and was easily lost.
import { Plugin } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'

function scrollerOf(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY
    if (o === 'auto' || o === 'scroll') return p
  }
  return null
}

export function caretPlugin(): Plugin {
  return new Plugin({
    view(view: EditorView) {
      const bar = document.createElement('div')
      bar.className = 'kt-caret'
      bar.hidden = true
      document.body.appendChild(bar)
      view.dom.classList.add('kt-own-caret')
      let last = ''
      let frame = 0
      const place = () => {
        frame = 0
        const sel = view.state.selection
        const dom = view.dom as HTMLElement
        const show = view.hasFocus() && sel.empty && sel.toJSON().type === 'text' && view.editable
          && !dom.classList.contains('ProseMirror-hideselection') && document.activeElement === dom
        if (!show) { bar.hidden = true; last = ''; return }
        let c: { left: number; top: number; bottom: number }
        try { c = view.coordsAtPos(sel.head) } catch { bar.hidden = true; return }
        // The line's height, centred on the letters (the font's box is taller).
        const at = view.domAtPos(sel.head)
        const el = (at.node.nodeType === 1 ? at.node : at.node.parentElement) as HTMLElement | null
        const cs = el ? getComputedStyle(el) : null
        const z = dom.getBoundingClientRect().width / (dom.offsetWidth || 1) || 1
        const fontPx = (cs ? parseFloat(cs.fontSize) : 16) * z
        const lhRaw = cs ? parseFloat(cs.lineHeight) : NaN
        const line = Number.isFinite(lhRaw) ? lhRaw * z : fontPx * 1.2
        const box = c.bottom - c.top
        const h = Math.max(fontPx, Math.min(box, line))
        const top = (c.top + c.bottom) / 2 - h / 2
        // Off the visible part of the page (scrolled away): not drawn over the ribbon.
        const sc = scrollerOf(dom)
        const r = sc?.getBoundingClientRect()
        if (r && (top + h < r.top || top > r.bottom || c.left < r.left || c.left > r.right)) { bar.hidden = true; return }
        const w = Math.max(2, Math.min(3, fontPx / 8))
        const key = `${c.left.toFixed(1)},${top.toFixed(1)},${h.toFixed(1)}`
        bar.style.cssText = `left:${c.left - w / 2}px;top:${top}px;height:${h}px;width:${w}px;background:${cs?.color || '#000'};`
        bar.hidden = false
        // Moved or typed: solid for a moment, then blinking again.
        if (key !== last) { bar.classList.remove('kt-caret-blink'); void bar.offsetWidth; bar.classList.add('kt-caret-blink') }
        last = key
      }
      const schedule = () => { if (!frame) frame = requestAnimationFrame(place) }
      // The page moves under the caret (scrolling, zoom, the sheets laid
      // out again): looked at a few times a second while focused.
      const tick = window.setInterval(() => { if (view.hasFocus() || !bar.hidden) schedule() }, 200)
      window.addEventListener('scroll', schedule, true)
      window.addEventListener('resize', schedule)
      view.dom.addEventListener('focus', schedule)
      view.dom.addEventListener('blur', schedule)
      schedule()
      return {
        update: schedule,
        destroy() {
          clearInterval(tick)
          if (frame) cancelAnimationFrame(frame)
          window.removeEventListener('scroll', schedule, true)
          window.removeEventListener('resize', schedule)
          view.dom.removeEventListener('focus', schedule)
          view.dom.removeEventListener('blur', schedule)
          view.dom.classList.remove('kt-own-caret')
          bar.remove()
        },
      }
    },
  })
}
