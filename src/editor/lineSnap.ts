// WebKit (Safari, and the desktop app's web view) sets every line on a
// whole number of pixels: a line-height of 19.33 px is 19, of 23.99 px is
// 23. A page of forty lines then ends half a line to a line and a half
// higher than it should, and holds a line more than the PDF's.
//
// Where the engine does that, line heights are given as the nearest whole
// pixel (never a pixel short for a hair under), and what each line was
// meant to take stays on the block as --kt-lh, for the page breaks to
// count (paginate.ts): a sheet is full when its lines at their true height
// would be.
let whole: boolean | null = null

export function wholeLines(): boolean {
  if (whole !== null) return whole
  if (typeof document === 'undefined' || !document.body) return false
  const d = document.createElement('div')
  d.style.cssText = 'position:absolute;visibility:hidden;left:-9999px;top:0;font:16px serif;line-height:19.6px;white-space:pre;'
  d.textContent = 'a\na\na\na\na'
  document.body.appendChild(d)
  const h = d.getBoundingClientRect().height
  d.remove()
  // Five lines of 19.6 px: 98 px, or 95 where lines are whole pixels.
  whole = h > 0 && Math.abs(h - 98) > 1
  return whole
}

// The line height to ask for.
export function snapLine(px: number): number {
  return wholeLines() ? Math.max(1, Math.round(px)) : px
}

// For tests.
export function setWholeLines(on: boolean | null): void { whole = on }
