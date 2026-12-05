// A short yellow flash over a place one of the "Show in …" actions jumped
// to, so the eye finds it (a caret alone is easy to miss).
const STYLE_ID = 'kt-flash-style'

function ensureStyle(): void {
  if (document.getElementById(STYLE_ID)) return
  const st = document.createElement('style')
  st.id = STYLE_ID
  st.textContent = `.kt-flash{position:fixed;pointer-events:none;z-index:9999;border-radius:2px;
background:rgba(255,200,0,.45);outline:2px solid rgba(230,150,0,.9);animation:kt-flash 1.8s ease-out forwards}
@keyframes kt-flash{0%,55%{opacity:1}100%{opacity:0}}`
  document.head.appendChild(st)
}

// Flash these rectangles (client coordinates).
export function flashRects(rects: readonly DOMRect[]): void {
  if (!rects.length) return
  ensureStyle()
  const els = rects.slice(0, 40).map(r => {
    const d = document.createElement('div')
    d.className = 'kt-flash'
    d.style.left = `${r.left - 1}px`
    d.style.top = `${r.top - 1}px`
    d.style.width = `${r.width + 2}px`
    d.style.height = `${r.height + 2}px`
    document.body.appendChild(d)
    return d
  })
  setTimeout(() => els.forEach(d => d.remove()), 1900)
}
