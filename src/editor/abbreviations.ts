// Abbreviations on the page (core/abbreviations.ts): each \ac{key} shows
// what LaTeX prints there - in full the first time, "X-ray photoelectron
// spectroscopy (XPS)", then "XPS" - and \printacronyms shows the list, the
// abbreviations used, sorted, under its title, as acro sets them.
import type { Node as PMNode } from 'prosemirror-model'
import { Plugin, PluginKey, type EditorState } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'
import { acronymShown, isAcronymUse, listTitle, parseAcronyms, type Acronym } from '../core/abbreviations.ts'
import { layoutKey } from './plugins.ts'
import { t } from '../i18n/index.ts'

export const acroKey = new PluginKey<DecorationSet>('kt-acro')

// Uses that count as the first (LaTeX writes it in full): \ac, \acp, \acf.
const MARKS_USED = new Set(['ac', 'acp', 'acf'])

function listWidget(title: string, used: Acronym[], titleCss: string): HTMLElement {
  const box = document.createElement('div')
  box.className = 'kt-toc kt-acro-list'
  box.contentEditable = 'false'
  const h = document.createElement('div')
  h.className = 'kt-toc-title'
  h.textContent = title
  if (titleCss) h.style.cssText = titleCss
  box.appendChild(h)
  if (!used.length) {
    const none = document.createElement('div')
    none.className = 'kt-acro-none'
    none.textContent = t('No abbreviation used yet (References ▸ Abbreviation).')
    box.appendChild(none)
  }
  for (const a of used) {
    const row = document.createElement('div')
    row.className = 'kt-acro-row'
    const s = document.createElement('b')
    s.textContent = a.short
    const l = document.createElement('span')
    l.textContent = a.long
    row.append(s, l)
    box.appendChild(row)
  }
  return box
}

function build(doc: PMNode, state: EditorState | null): DecorationSet {
  const meta = state ? layoutKey.getState(state)?.meta : null
  const all = parseAcronyms(meta?.preamble_extras ?? '')
  const lists: { pos: number; size: number; title: string }[] = []
  if (!all.length && !doc.textContent.includes('printacronyms')) {
    let any = false
    doc.descendants(n => { if (n.type.name === 'inline_raw' && isAcronymUse(n.attrs.latex)) any = true; return !any })
    if (!any) return DecorationSet.empty
  }
  const byKey = new Map(all.map(a => [a.key, a]))
  const seen = new Set<string>()
  const decos: Decoration[] = []
  doc.descendants((node, pos) => {
    if (node.type.name === 'inline_raw') {
      const u = isAcronymUse(node.attrs.latex)
      if (!u) return false
      const a = byKey.get(u.key)
      const text = a ? acronymShown(u.cmd, a, !seen.has(u.key)) : `${u.key}?`
      if (a && MARKS_USED.has(u.cmd.toLowerCase())) seen.add(u.key)
      if (a && !MARKS_USED.has(u.cmd.toLowerCase())) seen.add(`~${u.key}`)
      decos.push(Decoration.node(pos, pos + node.nodeSize, {
        'data-acro': text,
        title: a ? t('{0}: {1} (abbreviation; References ▸ Abbreviation to change it)', a.short, a.long) : t('“{0}” is not declared: References ▸ Abbreviation', u.key),
      }))
      return false
    }
    if (node.type.name === 'raw_latex') {
      const t = listTitle(node.textContent)
      if (t !== null) lists.push({ pos, size: node.nodeSize, title: t })
      return false
    }
    return true
  })
  if (lists.length) {
    // acro lists the abbreviations used, sorted by their short form.
    const used = all.filter(a => seen.has(a.key) || seen.has(`~${a.key}`))
      .sort((x, y) => x.short.localeCompare(y.short, undefined, { sensitivity: 'base' }))
    const tc = state ? layoutKey.getState(state)?.layout.toc.titleChar : null
    const css = tc ? `font-family:${tc.family};font-size:${tc.sizePx}px;font-weight:${tc.bold ? 700 : 400};font-style:${tc.italic ? 'italic' : 'normal'}` : ''
    for (const l of lists) {
      decos.push(Decoration.widget(l.pos + l.size, () => listWidget(l.title, used, css),
        { side: 1, key: `acro-list:${l.title}:${used.map(a => `${a.short}=${a.long}`).join('|')}:${css}`, ignoreSelection: true }))
    }
  }
  return DecorationSet.create(doc, decos)
}

export function abbreviationsPlugin(): Plugin<DecorationSet> {
  return new Plugin<DecorationSet>({
    key: acroKey,
    state: {
      init: (_c, state) => build(state.doc, state),
      apply: (tr, prev, _old, state) => (tr.docChanged || tr.getMeta(layoutKey) ? build(state.doc, state) : prev),
    },
    props: { decorations: state => acroKey.getState(state) },
  })
}
