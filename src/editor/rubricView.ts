// curve's rubric as printed - its name centred and bold, then each entry
// with its key (a date) in a column on the left and a bullet before the
// text (sizes in editor.css, from curve's PDF). Drawn for a rubric typed
// as LaTeX (rawLook.ts) and for the CV Section element (officeView.ts);
// `fill` puts a piece of text into its element.

export interface RubricEntry<T> { key: T; text: T }

export function rubricElement<T>(cls: string, title: T, entries: RubricEntry<T>[], fill: (el: HTMLElement, t: T) => void): HTMLElement {
  const box = document.createElement('div')
  box.className = cls
  const head = document.createElement('div')
  head.className = 'kt-rub-head'
  fill(head, title)
  const grid = document.createElement('div')
  grid.className = 'kt-rub-grid'
  for (const e of entries) {
    const key = document.createElement('div')
    key.className = 'kt-rub-key'
    fill(key, e.key)
    const body = document.createElement('div')
    body.className = 'kt-rub-text'
    const dot = document.createElement('span')
    dot.className = 'kt-rub-dot'
    dot.textContent = '•'
    body.appendChild(dot)
    fill(body, e.text)
    grid.append(key, body)
  }
  box.append(head, grid)
  return box
}
