// Commands for Insert ▸ Elements (checklist, progress bars, timeline, QR
// code, code listing: raw blocks holding their settings, core/widgets.ts)
// and the inline margin notes and drop caps. Each element, once selected,
// opens its own contextual ribbon tab (contextObject in commands.ts).
import { officeChecks } from '../ui/officeRibbon.ts'
import type { Node as PMNode } from 'prosemirror-model'
import { NodeSelection, TextSelection, type EditorState } from 'prosemirror-state'
import {
  defaultWidgetText, dropCapLatex, iconLatex, parseIcon, type IconRef, marginNoteLatex, parseDropCap, parseMarginNote, parseWidget, widgetText,
  type DropCap, type MarginNote, type Widget, type WidgetData, type WidgetKind,
} from '../core/widgets.ts'
import type { Command } from './commands.ts'
import { schema } from './schema.ts'

const N = schema.nodes

export interface WidgetAt { pos: number; node: PMNode; widget: Widget }

// The element selected (or holding the caret in its hidden LaTeX).
export function currentWidget(state: EditorState): WidgetAt | null {
  const sel = state.selection
  if (sel instanceof NodeSelection && sel.node.type === N.raw_latex) {
    const w = parseWidget(sel.node.textContent)
    return w ? { pos: sel.from, node: sel.node, widget: w } : null
  }
  const $p = sel.$from
  if ($p.parent.type === N.raw_latex && $p.depth >= 1) {
    const w = parseWidget($p.parent.textContent)
    if (w) return { pos: $p.before(), node: $p.parent, widget: w }
  }
  return null
}

// Insert an element with its example settings, selected.
export function insertWidget(kind: WidgetKind): Command {
  return (state, dispatch) => {
    const node = N.raw_latex.create(null, schema.text(defaultWidgetText(kind)))
    const sel = state.selection
    const $p = sel.$from
    let tr = state.tr
    let at: number
    if (sel instanceof NodeSelection && $p.depth === 0) at = sel.to
    else if ($p.depth === 0) at = $p.pos
    else {
      const top = $p.node(1)
      const topPos = $p.before(1)
      if (top.type === N.paragraph && top.content.size === 0) {
        tr = tr.delete(topPos, topPos + top.nodeSize)
        at = topPos
      } else if ($p.depth === 1 && $p.parent.isTextblock && $p.parentOffset === 0) at = topPos
      else at = topPos + top.nodeSize
    }
    if (!dispatch) return true
    tr = tr.insert(at, node)
    // Somewhere to type after it.
    const after = at + node.nodeSize
    const next = tr.doc.resolve(after).nodeAfter
    if (!next || !next.isTextblock) tr = tr.insert(after, N.paragraph.create({ alignment: 'justify' }))
    tr = tr.setSelection(NodeSelection.create(tr.doc, at))
    dispatch(tr.scrollIntoView())
    return true
  }
}

// Change the selected element's settings; it stays selected.
export function updateWidget<K extends WidgetKind>(fn: (data: WidgetData[K], kind: K) => WidgetData[K] | void): Command {
  return (state, dispatch) => {
    const w = currentWidget(state)
    if (!w) return false
    const data = structuredClone(w.widget.data) as WidgetData[K]
    const next = fn(data, w.widget.kind as K) ?? data
    if (dispatch) {
      const node = N.raw_latex.create(w.node.attrs, schema.text(widgetText(w.widget.kind as K, next)))
      const tr = state.tr.replaceWith(w.pos, w.pos + w.node.nodeSize, node)
      tr.setSelection(NodeSelection.create(tr.doc, w.pos))
      dispatch(tr)
    }
    return true
  }
}

// Select the element at pos (a click on its drawing).
export function selectBlockAt(pos: number): Command {
  return (state, dispatch) => {
    const node = state.doc.nodeAt(pos)
    if (!node) return false
    if (dispatch) dispatch(state.tr.setSelection(NodeSelection.create(state.doc, pos)))
    return true
  }
}

export function deleteBlockAt(pos: number): Command {
  return (state, dispatch) => {
    const node = state.doc.nodeAt(pos)
    if (!node) return false
    if (dispatch) {
      const tr = state.tr.delete(pos, pos + node.nodeSize)
      tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(pos, tr.doc.content.size))))
      dispatch(tr.scrollIntoView())
    }
    return true
  }
}

// ---------- inline: margin notes and drop caps ----------

export type InlineSpecial = { kind: 'marginnote'; pos: number; note: MarginNote } | { kind: 'dropcap'; pos: number; cap: DropCap }
  | { kind: 'icon'; pos: number; icon: IconRef }

export function currentInlineSpecial(state: EditorState): InlineSpecial | null {
  const sel = state.selection
  if (!(sel instanceof NodeSelection) || sel.node.type !== N.inline_raw) return null
  const latex: string = sel.node.attrs.latex
  const note = parseMarginNote(latex)
  if (note) return { kind: 'marginnote', pos: sel.from, note }
  const cap = parseDropCap(latex)
  if (cap) return { kind: 'dropcap', pos: sel.from, cap }
  const icon = parseIcon(latex)
  if (icon) return { kind: 'icon', pos: sel.from, icon }
  return null
}

// Replace the selected inline's LaTeX; it stays selected.
function setInlineLatex(pos: number, latex: string): Command {
  return (state, dispatch) => {
    if (dispatch) {
      const tr = state.tr.setNodeMarkup(pos, undefined, { latex })
      tr.setSelection(NodeSelection.create(tr.doc, pos))
      dispatch(tr)
    }
    return true
  }
}

export function updateMarginNote(fn: (n: MarginNote) => void): Command {
  return (state, dispatch) => {
    const s = currentInlineSpecial(state)
    if (s?.kind !== 'marginnote') return false
    const n = { ...s.note }
    fn(n)
    return setInlineLatex(s.pos, marginNoteLatex(n))(state, dispatch)
  }
}

export function updateDropCap(fn: (d: DropCap) => void): Command {
  return (state, dispatch) => {
    const s = currentInlineSpecial(state)
    if (s?.kind !== 'dropcap') return false
    const d = { ...s.cap }
    fn(d)
    return setInlineLatex(s.pos, dropCapLatex(d))(state, dispatch)
  }
}

// Move up / Move down for a margin note: to the end of the paragraph
// before, or the start of the one after (the margin beside it).
export function moveSpecial(dir: -1 | 1): Command {
  return (state, dispatch) => {
    const sel = state.selection
    if (!(sel instanceof NodeSelection) || sel.node.type !== N.inline_raw) return false
    const $p = state.doc.resolve(sel.from)
    const here = $p.before($p.depth)
    let target: number | null = null
    state.doc.descendants((n, pos) => {
      if (!n.isTextblock) return true
      if (n.type === N.raw_latex) return false
      if (dir < 0 && pos < here) target = pos + n.nodeSize - 1
      if (dir > 0 && pos > here && target === null) target = pos + 1
      return false
    })
    if (target === null) return false
    if (dispatch) {
      const tr = state.tr.delete(sel.from, sel.to)
      const at = tr.mapping.map(target)
      tr.insert(at, sel.node)
      tr.setSelection(NodeSelection.create(tr.doc, at))
      dispatch(tr.scrollIntoView())
    }
    return true
  }
}

// A margin note at the caret (after the selection), selected.
export function insertMarginNote(note: MarginNote): Command {
  return (state, dispatch) => {
    const $p = state.selection.$to
    if (!$p.parent.inlineContent || $p.parent.type === N.raw_latex) return false
    if (dispatch) {
      const at = state.selection.to
      const tr = state.tr.insert(at, N.inline_raw.create({ latex: marginNoteLatex(note) }))
      tr.setSelection(NodeSelection.create(tr.doc, at))
      dispatch(tr.scrollIntoView())
    }
    return true
  }
}

// A drop cap from the first word of the caret's paragraph.
export function insertDropCap(color = '000000'): Command {
  return (state, dispatch) => {
    const $p = state.selection.$from
    const para = $p.parent
    if (para.type !== N.paragraph || $p.depth < 1) return false
    const start = $p.start()
    const first = para.firstChild
    if (!first?.isText) return false
    const m = /^\s*(\S)(\S*)/u.exec(first.text!)
    if (!m) return false
    if (dispatch) {
      const lead = m[0].length - m[1].length - m[2].length
      const cap: DropCap = { lines: 3, letter: m[1], rest: m[2], color, margin: false, smallcaps: true }
      const tr = state.tr.replaceWith(start + lead, start + m[0].length, N.inline_raw.create({ latex: dropCapLatex(cap) }))
      tr.setSelection(NodeSelection.create(tr.doc, start + lead))
      dispatch(tr.scrollIntoView())
    }
    return true
  }
}

// The drop cap back to plain text.
export const removeDropCap: Command = (state, dispatch) => {
  const s = currentInlineSpecial(state)
  if (s?.kind !== 'dropcap') return false
  if (dispatch) {
    const text = s.cap.letter + s.cap.rest
    const tr = state.tr.replaceWith(s.pos, s.pos + 1, schema.text(text))
    tr.setSelection(TextSelection.create(tr.doc, s.pos + text.length))
    dispatch(tr)
  }
  return true
}

// Delete the selected element, note or drop cap.
export const deleteSpecial: Command = (state, dispatch) => {
  const w = currentWidget(state)
  if (w) return deleteBlockAt(w.pos)(state, dispatch)
  const s = currentInlineSpecial(state)
  if (s?.kind === 'dropcap') return removeDropCap(state, dispatch)
  if (s) {
    if (dispatch) dispatch(state.tr.delete(s.pos, s.pos + 1))
    return true
  }
  return false
}

// Close: the caret after the element, so its tab goes away.
export const leaveSpecial: Command = (state, dispatch) => {
  const w = currentWidget(state)
  if (w) {
    const after = w.pos + w.node.nodeSize
    if (dispatch) {
      let tr = state.tr
      const next = tr.doc.resolve(after).nodeAfter
      if (!next || !next.isTextblock) tr = tr.insert(after, N.paragraph.create({ alignment: 'justify' }))
      tr.setSelection(TextSelection.near(tr.doc.resolve(after + 1)))
      dispatch(tr.scrollIntoView())
    }
    return true
  }
  const s = currentInlineSpecial(state)
  if (s) {
    if (dispatch) dispatch(state.tr.setSelection(TextSelection.create(state.doc, s.pos + 1)))
    return true
  }
  return false
}

// The tab's checked buttons, from the selected element's settings.
export function syncElementChecks(state: EditorState, check: (id: string, on: boolean) => void): void {
  const w = currentWidget(state)
  if (w) {
    const d = w.widget.data as unknown as Record<string, unknown>
    switch (w.widget.kind) {
      case 'checklist':
        check(d.style === 'circle' ? 'ck_circle' : 'ck_box', true)
        check(`ck_cols_${d.columns || 1}`, true)
        check('ck_grey', !!d.grey_done)
        break
      case 'progress':
        check(`pg_${d.style}`, true)
        check(`pg_${d.length}`, true)
        check('pg_percent', !!d.percent)
        break
      case 'timeline': check(`tl_${d.layout}`, true); break
      case 'qrcode':
        check(Number(d.size) <= 2 ? 'qr_small' : Number(d.size) >= 4.5 ? 'qr_large' : 'qr_medium', true)
        check(`qr_${d.align}`, true)
        break
      case 'pullquote': check(`pq_${d.style}`, true); break
      case 'sidebar': check(`sb_${d.position}`, true); break
      case 'rating': check(`rt_${d.symbol}`, true); check(`rt_max_${d.max}`, true); check('rt_value', !!d.show_value); break
      case 'gauge': check(`gg_${d.style}`, true); break
      case 'steps': check(`st_${d.layout}`, true); break
      case 'gantt': check('gt_grid', !!d.grid); break
      case 'chart': check(`ch_${d.type}`, true); check(`ch_${d.size}`, true); check('ch_legend', !!d.legend); check('ch_zero', d.zero !== false); break
      case 'plot': check('plot_reverse', !!d.reverse_x); check('plot_points', !!d.points); check('plot_yticks', !!d.y_ticks); break
      case 'circuit': check(`circ_${d.layout}`, true); break
      case 'feynman': check(`fey_${d.process}`, true); break
      case 'mo': check(`mo_${d.molecule}`, true); break
      case 'element': check('el_mass', !!d.show_mass); break
      case 'hazard': for (const k of ['explos', 'flame', 'flame-O', 'bottle', 'acid', 'skull', 'exclam', 'health', 'aqpol']) check(`ghs_${k}`, (d.pictograms as string[]).includes(k)); check(d.signal === 'Warning' ? 'hz_warning' : 'hz_danger', true); break
      case 'algorithm': check('alg_numbers', !!d.numbers); break
      case 'notebook': check(d.layout === 'above' ? 'nb_above' : 'nb_beside', true); check('nb_signature', !!d.signature); check('nb_witness', !!(d.witness ?? d.signature)); break
      case 'signs': check('sg_captions', !!d.captions); for (const k of (d.signs as string[])) check(`sg_${k}`, true); break
      case 'forces': check(`fb_${d.object}`, true); break
      case 'optics': check(`op_${d.lens}`, true); break
      case 'wave': check('wv_labels', !!d.labels); check('wv_second', !!d.second); check(`wv_k_${d.kind ?? 'sine'}`, true); check(d.axis === 't' ? 'wv_t' : 'wv_x', true); check('wv_axes', d.axes !== false); check('wv_peaks', !!d.peaks); check('wv_arrow', !!d.arrow); break
      case 'function': check('fn_grid', !!d.grid); break
      case 'triangle': check('tri_angles', !!d.angles); break
      case 'stats': check(d.kind === 'boxplot' ? 'st_box' : 'st_hist', true); break
      case 'unitcircle': check('uc_proj', !!d.projections); break
      case 'geometry': check(`geo_${d.shape}`, true); check('geo_sides', !!d.sides); check('geo_angles', !!d.angles); check('geo_ticks', !!d.ticks); check('geo_fill', !!d.fill); break
      default: officeChecks(w.widget.kind, d, check); break
      case 'code':
        check(`cd_${d.theme}`, true)
        check('cd_numbers', !!d.numbers)
        check('cd_frame', !!d.frame)
        break
    }
    return
  }
  const sp = currentInlineSpecial(state)
  if (sp?.kind === 'marginnote') check(`mn_${sp.note.style}`, true)
  if (sp?.kind === 'icon') check(`ic_${sp.icon.size}`, true)
  if (sp?.kind === 'dropcap') {
    check(`dc_lines_${sp.cap.lines}`, true)
    check(sp.cap.margin ? 'dc_margin' : 'dc_dropped', true)
    check('dc_smallcaps', sp.cap.smallcaps)
  }
}

export function updateIcon(fn: (i: IconRef) => void): Command {
  return (state, dispatch) => {
    const s = currentInlineSpecial(state)
    if (s?.kind !== 'icon') return false
    const i = { ...s.icon }
    fn(i)
    return setInlineLatex(s.pos, iconLatex(i))(state, dispatch)
  }
}

// An icon at the caret (replacing the selection), selected.
export function insertIcon(icon: IconRef): Command {
  return (state, dispatch) => {
    const $p = state.selection.$from
    if (!$p.parent.inlineContent || $p.parent.type === N.raw_latex) return false
    if (dispatch) {
      const at = state.selection.from
      const tr = state.tr.replaceSelectionWith(N.inline_raw.create({ latex: iconLatex(icon) }), false)
      tr.setSelection(NodeSelection.create(tr.doc, at))
      dispatch(tr.scrollIntoView())
    }
    return true
  }
}

// Insert a chart (or any element) with these settings after the table
// holding the caret, selected.
export function insertWidgetAfterTable(kind: WidgetKind, data: unknown): Command {
  return (state, dispatch) => {
    const $p = state.selection.$from
    let tablePos = -1, table: PMNode | null = null
    for (let d = $p.depth; d > 0; d--) if ($p.node(d).type === N.table) { tablePos = $p.before(d); table = $p.node(d) }
    if (!table) return false
    if (dispatch) {
      const at = tablePos + table.nodeSize
      const node = N.raw_latex.create(null, schema.text(widgetText(kind, data as never)))
      let tr = state.tr.insert(at, node)
      const after = at + node.nodeSize
      const next = tr.doc.resolve(after).nodeAfter
      if (!next || !next.isTextblock) tr = tr.insert(after, N.paragraph.create({ alignment: 'justify' }))
      tr = tr.setSelection(NodeSelection.create(tr.doc, at))
      dispatch(tr.scrollIntoView())
    }
    return true
  }
}

// The table holding the caret, as rows of cell text.
export function currentTableRows(state: EditorState): string[][] | null {
  const $p = state.selection.$from
  for (let d = $p.depth; d > 0; d--) {
    const n = $p.node(d)
    if (n.type !== N.table) continue
    const rows: string[][] = []
    n.forEach(r => { const cells: string[] = []; r.forEach(c => cells.push(c.textContent)); rows.push(cells) })
    return rows
  }
  return null
}
