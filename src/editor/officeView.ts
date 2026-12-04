// The Admin & Office, Accountants and Architect elements in the editor,
// as the PDF shows them (core/office.ts): a table as an HTML table, a
// drawing as SVG.
import { OFFICE_KINDS, officeRender, type OfficeKind, type TableSpec } from '../core/office.ts'
import { drawingSvg } from './widgetView.ts'
import { t as tx } from '../i18n/index.ts'
import { rubricElement } from './rubricView.ts'
import type { CvSectionData } from '../core/office.ts'

export const isOfficeKind = (k: string): k is OfficeKind => (OFFICE_KINDS as readonly string[]).includes(k)

function table(t: TableSpec, onCell?: (row: number, col: number) => void): HTMLElement {
  const C = '#' + t.color
  const box = document.createElement('div')
  box.className = 'kt-o-table'
  if (t.title) { const h = document.createElement('div'); h.className = 'kt-o-title'; h.style.color = C; h.textContent = t.title; box.appendChild(h) }
  if (t.info) {
    const info = document.createElement('div'); info.className = 'kt-o-info'
    t.info.forEach((ls, side) => {
      const b = document.createElement('div'); b.style.textAlign = side ? 'right' : 'left'
      ls.forEach((l, i) => { const p = document.createElement('div'); p.textContent = l; if (!i) p.style.fontWeight = '700'; b.appendChild(p) })
      info.appendChild(b)
    })
    box.appendChild(info)
  }
  const tb = document.createElement('table')
  tb.style.setProperty('--kO', C)
  if (t.header) {
    const tr = tb.createTHead().insertRow()
    t.header.forEach((h, i) => { const th = document.createElement('th'); th.textContent = h; if (!t.cols[i]?.width) th.style.whiteSpace = 'nowrap'; th.style.textAlign = t.cols[i]?.align === 'r' ? 'right' : t.cols[i]?.align === 'c' ? 'center' : 'left'; tr.appendChild(th) })
  }
  const body = tb.createTBody()
  for (const r of t.rows) {
    const tr = body.insertRow()
    if (r.style && r.style !== 'normal') tr.className = `kt-o-${r.style}`
    if (r.style === 'heading') { const td = tr.insertCell(); td.colSpan = t.cols.length; td.textContent = r.cells[0] ?? ''; td.style.color = C; continue }
    r.cells.forEach((c, i) => {
      const td = tr.insertCell(); td.textContent = c
      // A line to write on (a run of _), as the PDF's rule to the cell's end.
      if (/_{8,}/.test(c)) { td.textContent = c.replace(/_{8,}/g, '').trimEnd() + ' '; const w = document.createElement('span'); w.className = 'kt-o-wl'; td.appendChild(w) }
      const a = t.cols[i]?.align
      td.style.textAlign = a === 'r' ? 'right' : a === 'c' ? 'center' : 'left'
      // A column of a set width (cm) wraps at it; the others never wrap,
      // as LaTeX's l, c and r columns.
      const w = t.cols[i]?.width
      if (w) { td.style.width = `${w}cm`; td.style.minWidth = `${w}cm`; td.style.maxWidth = `${w}cm` } else td.style.whiteSpace = 'nowrap'
      if (r.colors?.[i]) td.style.color = '#' + r.colors[i]
      // A comparison's tick and cross, coloured as printed.
      if (c === '✓') { td.style.color = '#2E7D32'; td.style.fontWeight = '700' } else if (c === '✗') td.style.color = '#C62828'
      // A cell a click changes (an attendance mark), as a checklist's box.
      if (onCell && r.toggles?.[i] && r.src !== undefined) {
        const src = r.src
        td.classList.add('kt-o-toggle')
        td.title = r.tip ? tx(r.tip) : r.cells[i] === '☐' || r.cells[i]?.startsWith('☐') || r.cells[i]?.startsWith('✓') ? tx('Click to tick or untick') : tx('Click: present, absent, late, empty')
        td.addEventListener('mousedown', ev => { ev.preventDefault(); ev.stopPropagation(); onCell(src, i) })
      }
    })
  }
  box.appendChild(tb)
  // The note, and its signature lines well below it (as tableLatex).
  if (t.note) {
    const ls = t.note.split('\n'), sig = ls.filter(l => /_{5,}/.test(l)), text = ls.filter(l => !/_{5,}/.test(l))
    if (text.length) { const n = document.createElement('div'); n.className = 'kt-o-note'; n.style.whiteSpace = 'pre-line'; n.textContent = text.join('\n'); box.appendChild(n) }
    if (sig.length) { const n = document.createElement('div'); n.className = 'kt-o-sign'; for (const l of sig) { const d = document.createElement('div'); d.textContent = l; n.appendChild(d) } box.appendChild(n) }
  }
  return box
}

export function officeView(body: HTMLElement, kind: OfficeKind, data: unknown, onCell?: (row: number, col: number) => void) {
  // A CV section: drawn as curve prints its rubric, the title of each
  // entry in bold.
  if (kind === 'cvsection') {
    const d = data as CvSectionData
    const rows = (d.rows ?? []).map(r => [0, 1, 2].map(i => String(r[i] ?? '').trim())).filter(r => r.some(Boolean))
    body.appendChild(rubricElement<[string, string]>('kt-rub-box', [d.title.trim(), ''], rows.map(([when, what, more]) => ({ key: ['', when], text: [what, more] })),
      (el, [bold, rest]) => {
        if (bold) { const b = document.createElement('b'); b.textContent = bold; el.appendChild(b) }
        if (rest) el.append(bold ? `, ${rest}` : rest)
      }))
    return
  }
  const o = officeRender(kind, data)
  if (o.table) body.appendChild(table(o.table, onCell))
  // Further tables (an exam's questions and answer key): each a page of
  // its own in the PDF, a dashed page break between them here.
  for (const t of o.more ?? []) {
    const br = document.createElement('div'); br.className = 'kt-o-pagebreak'
    br.style.cssText = 'border-top:1px dashed #bbb;margin:14px 0;text-align:center;font-size:10px;color:#999'
    br.textContent = tx('New page'); body.appendChild(br)
    body.appendChild(table(t, onCell))
  }
  if (o.viewNote) { const n = document.createElement('div'); n.className = 'kt-o-note'; n.style.fontStyle = 'italic'; n.textContent = o.viewNote; body.appendChild(n) }
  // A drawing alone, or under the table (a module outline's Gantt chart).
  if (o.drawing) body.appendChild(drawingSvg(o.drawing))
}
