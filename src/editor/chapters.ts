// Chapters: the parts of one document (a thesis's chapters, an article's
// sections) - each heading at the document's top level and everything up
// to the next one. Each can be left out of the compile (between the
// not-compile markers, noCompile.ts) and folded away in the editor (shown
// as one bar, its blocks not laid out: a long thesis types lighter).
// The bar over each chapter heading and the Chapters window
// (app/actions/chapters.ts) both work through these commands.
import type { Node as PMNode } from 'prosemirror-model'
import { Plugin, PluginKey, TextSelection, type EditorState, type Transaction } from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'
import { ncHooks, setCompiled, topBlocks } from './noCompile.ts'
import { t } from '../i18n/index.ts'

export interface Chapter {
  index: number
  title: string
  // Stable name for the folded list (title, and which one of that title).
  key: string
  // Its heading's position; `from` takes in a not-compile marker just
  // before it; `end` is where the next chapter starts.
  heading: number
  from: number
  end: number
  level: number
  paragraphs: number
  figures: number
  tables: number
  equations: number
  compiled: boolean
}

// Whether the document's class has chapters (report, book, a thesis
// class): only there are its Heading 1s chapters. In an article a Heading 1
// is a section, never a chapter (set by the layout plugin from the class).
let chapterClass = true
export function setChapterClass(on: boolean): void { chapterClass = on }
export function hasChapterClass(): boolean { return chapterClass }
ncHooks.chapterHeading = node => chapterClass && node.type.name === 'section' && (node.attrs.level as number) <= 1

export function chapters(doc: PMNode): Chapter[] {
  if (!chapterClass) return []
  const tops = topBlocks(doc)
  let level = Infinity
  for (const t of tops) if (t.node.type.name === 'section') level = Math.min(level, t.node.attrs.level as number)
  // Only \chapter (Heading 1, or a chapter heading): a document whose
  // headings all start at Heading 2 has sections, not chapters.
  if (level === Infinity || level > 1) return []
  const out: Chapter[] = []
  const seen = new Map<string, number>()
  tops.forEach((t, i) => {
    if (t.node.type.name !== 'section' || t.node.attrs.level !== level) return
    const title = t.node.textContent.trim() || 'Untitled'
    const n = (seen.get(title) ?? 0) + 1
    seen.set(title, n)
    const prev = tops[i - 1]
    const from = prev && prev.marker === 'start' && prev.paired ? prev.pos : t.pos
    if (out.length) out[out.length - 1].end = from
    out.push({ index: out.length, title, key: n > 1 ? `${title}#${n}` : title, heading: t.pos, from, end: doc.content.size, level,
      paragraphs: 0, figures: 0, tables: 0, equations: 0, compiled: true })
  })
  // What each holds, and whether it is compiled (all of it left out = not).
  for (const c of out) {
    let content = 0, hidden = 0
    for (const t of tops) {
      if (t.pos < c.from || t.pos >= c.end || t.marker) continue
      content++
      if (t.hidden) hidden++
      const name = t.node.type.name
      if (t.pos === c.heading) continue
      if (name === 'figure') c.figures++
      else if (name === 'table') c.tables++
      else if (name === 'math_block') c.equations++
      else if (name !== 'raw_latex' && name !== 'section') c.paragraphs++
    }
    c.compiled = !(content > 0 && hidden === content)
  }
  return out
}

// Shown and compiled are one: a chapter not hidden is in the page view and
// in the PDF; a hidden one is folded to its bar and left out of the PDF (so
// the pages around it follow the PDF, and a hide or show recompiles).
// `hidden`: the keys of the chapters to hide; the others are shown.
function showChapters(state: EditorState, hidden: ReadonlySet<string>): Transaction {
  const list = chapters(state.doc)
  const tops = topBlocks(state.doc)
  let change = false
  for (const c of list) {
    const show = !hidden.has(c.key)
    // A shown chapter keeps the parts of it left out on their own.
    if (c.compiled === show) continue
    change = true
    for (const t of tops) if (!t.marker && t.pos >= c.from && t.pos < c.end) t.hidden = !show
  }
  const tr = change ? setCompiled(state, tops, () => false, true) : state.tr
  const folded = new Set(list.filter(c => hidden.has(c.key)).map(c => c.key))
  tr.setMeta(foldKey, { folded })
  if (!change) tr.setMeta('addToHistory', false)
  // The caret leaves what folds: to the heading of the chapter it was in.
  const head = tr.mapping.map(state.selection.head)
  for (const c of chapters(tr.doc)) {
    if (!folded.has(c.key)) continue
    const hEnd = c.heading + tr.doc.nodeAt(c.heading)!.nodeSize
    if (head > hEnd && head < c.end) tr.setSelection(TextSelection.near(tr.doc.resolve(hEnd - 1)))
  }
  return tr
}

// Compile a chapter (and show it), or leave it out (and hide it).
export function setChapterCompiled(index: number, on: boolean) {
  return (state: EditorState, dispatch?: (tr: Transaction) => void): boolean => {
    const c = chapters(state.doc)[index]
    if (!c) return false
    const hidden = new Set(foldedChapters(state))
    if (on) hidden.delete(c.key); else hidden.add(c.key)
    if (dispatch) dispatch(showChapters(state, hidden))
    return true
  }
}

// Fold away exactly the chapters left out of the compile (a document
// opened): what is hidden is what the PDF leaves out.
export function foldLeftOut() {
  return (state: EditorState, dispatch?: (tr: Transaction) => void): boolean => {
    const keys = chapters(state.doc).filter(c => !c.compiled).map(c => c.key)
    dispatch?.(state.tr.setMeta(foldKey, { folded: new Set(keys) }).setMeta('addToHistory', false))
    return true
  }
}

// Move chapter `index` to before chapter `before` (or to the end).
export function moveChapter(index: number, before: number | null) {
  return (state: EditorState, dispatch?: (tr: Transaction) => void): boolean => {
    const list = chapters(state.doc)
    const c = list[index]
    if (!c) return false
    const target = before === null ? state.doc.content.size : list[before]?.from
    if (target === undefined || (target >= c.from && target <= c.end)) return false
    if (dispatch) {
      const slice = state.doc.slice(c.from, c.end)
      const tr = state.tr.delete(c.from, c.end)
      tr.insert(tr.mapping.map(target), slice.content)
      dispatch(tr.scrollIntoView())
    }
    return true
  }
}

// ---- folding (the editor only; not saved in the document) ----

interface FoldState { folded: ReadonlySet<string> }
export const foldKey = new PluginKey<FoldState>('kt-chapters')

export function foldedChapters(state: EditorState): ReadonlySet<string> {
  return foldKey.getState(state)?.folded ?? new Set()
}

// Hide (or show) one chapter: out of (or back in) the PDF too.
export function setChapterFolded(key: string, on: boolean) {
  return (state: EditorState, dispatch?: (tr: Transaction) => void): boolean => {
    const hidden = new Set(foldedChapters(state))
    for (const c of chapters(state.doc)) if (!c.compiled) hidden.add(c.key)
    if (on) hidden.add(key); else hidden.delete(key)
    if (dispatch) dispatch(showChapters(state, hidden))
    return true
  }
}

// Hide exactly these chapters, show the others (Show all, Hide all, one
// chapter at a time).
export function setFoldedChapters(keys: Iterable<string>) {
  return (state: EditorState, dispatch?: (tr: Transaction) => void): boolean => {
    dispatch?.(showChapters(state, new Set(keys)))
    return true
  }
}

// Told when the folded chapters change (the app keeps them per document).
// onUpdate: the text or the caret changed (the Documents panel marks the
// chapter the caret is in).
export const chapterHooks = { onFold: (_keys: string[]) => {}, openWindow: () => {}, onUpdate: () => {} }

// The chapter holding `pos` (-1 before the first).
export function chapterAt(list: readonly Chapter[], pos: number): number {
  let at = -1
  for (const c of list) if (c.from <= pos) at = c.index
  return at
}

export interface OutlineEntry { title: string; level: number; pos: number }

// The headings inside a chapter, below its own level.
export function outlineOf(doc: PMNode, c: Chapter): OutlineEntry[] {
  const out: OutlineEntry[] = []
  doc.forEach((node, pos) => {
    if (pos <= c.heading || pos >= c.end || node.type.name !== 'section') return
    if ((node.attrs.level as number) <= c.level || !node.textContent.trim()) return
    out.push({ title: node.textContent.trim(), level: (node.attrs.level as number) - c.level, pos })
  })
  return out
}

function describe(c: Chapter): string {
  const parts: string[] = []
  const n = (k: number, one: string, many: string) => { if (k) parts.push(k > 1 ? many : one) }
  n(c.paragraphs, t('{0} paragraph', c.paragraphs), t('{0} paragraphs', c.paragraphs))
  n(c.figures, t('{0} figure', c.figures), t('{0} figures', c.figures))
  n(c.tables, t('{0} table', c.tables), t('{0} tables', c.tables))
  n(c.equations, t('{0} equation', c.equations), t('{0} equations', c.equations))
  return parts.join(', ') || t('empty')
}

function bar(view: EditorView, c: Chapter, folded: boolean): HTMLElement {
  const el = document.createElement('span')
  el.className = 'kt-ch-bar' + (folded ? ' folded' : '')
  el.contentEditable = 'false'
  const button = (text: string, title: string, run: () => void, cls = '') => {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'kt-ch-btn ' + cls
    b.textContent = text
    b.title = title
    b.addEventListener('mousedown', ev => { ev.preventDefault(); ev.stopPropagation(); run(); view.focus() })
    el.appendChild(b)
  }
  if (folded) {
    const note = document.createElement('span')
    note.className = 'kt-ch-note'
    note.textContent = t('Hidden: {0}', describe(c))
    el.appendChild(note)
  }
  button(folded ? t('Show') : t('Hide'), folded ? t('Show this chapter again, in the editor and in the PDF') : t('Hide this chapter, in the editor and in the PDF (it is left out of the compile)'),
    () => setChapterFolded(c.key, !folded)(view.state, view.dispatch))
  button(c.compiled ? t('✓ Compile') : t('✗ Not compiled'), c.compiled ? t('Click to leave this chapter out of the PDF preview (Export keeps it)') : t('Click to compile this chapter again'),
    () => setChapterCompiled(c.index, !c.compiled)(view.state, view.dispatch), c.compiled ? 'on' : 'off')
  button(t('Chapters…'), t('All the chapters: compile, show, add, import, reorder'), () => chapterHooks.openWindow())
  return el
}

function decorations(state: EditorState): DecorationSet {
  const list = chapters(state.doc)
  if (!list.length) return DecorationSet.empty
  const folded = foldedChapters(state)
  const decos: Decoration[] = []
  for (const c of list) {
    const isFolded = folded.has(c.key)
    const h = state.doc.nodeAt(c.heading)!
    decos.push(Decoration.node(c.heading, c.heading + h.nodeSize, { class: 'kt-chapter' + (isFolded ? ' kt-chapter-folded' : '') }))
    decos.push(Decoration.widget(c.heading + 1, view => bar(view, c, isFolded),
      { side: -1, ignoreSelection: true, key: `ch:${c.key}:${isFolded}:${c.compiled}:${describe(c)}:${c.index}` }))
    if (!isFolded) continue
    state.doc.forEach((node, pos) => {
      if (pos >= c.from && pos < c.end && pos !== c.heading) decos.push(Decoration.node(pos, pos + node.nodeSize, { class: 'kt-folded' }))
    })
  }
  return DecorationSet.create(state.doc, decos)
}

export function chaptersPlugin(): Plugin {
  return new Plugin<FoldState>({
    key: foldKey,
    state: {
      init: () => ({ folded: new Set() }),
      apply: (tr, prev) => {
        const m = tr.getMeta(foldKey) as FoldState | undefined
        if (m) { chapterHooks.onFold([...m.folded]); return m }
        return prev
      },
    },
    props: { decorations },
    view: () => ({
      update: (view, prev) => {
        if (view.state.doc !== prev.doc || !view.state.selection.eq(prev.selection)) chapterHooks.onUpdate()
      },
    }),
    // The caret never rests inside a folded chapter: it goes past it (moving
    // down) or to its heading (moving up).
    appendTransaction: (trs, old, state) => {
      if (!trs.some(t => t.selectionSet)) return null
      const folded = foldedChapters(state)
      if (!folded.size) return null
      const head = state.selection.head
      for (const c of chapters(state.doc)) {
        if (!folded.has(c.key)) continue
        const hEnd = c.heading + state.doc.nodeAt(c.heading)!.nodeSize
        if (head <= hEnd || head >= c.end) continue
        const down = head > old.selection.head
        const at = down ? Math.min(c.end, state.doc.content.size) : hEnd - 1
        return state.tr.setSelection(TextSelection.near(state.doc.resolve(at), down ? 1 : -1))
      }
      return null
    },
  })
}

// Back matter that stays last: the bibliography, the index.
const BACK_MATTER_RE = /^\s*\\(?:begin\{thebibliography\}|bibliography\{|bibliographystyle\{|printbibliography\b|printindex\b)/

// Where a new chapter goes: the end of the document, before any back
// matter (and the empty lines around it) that ends it.
export function chapterEnd(doc: PMNode): number | null {
  let at: number | null = null
  for (let i = doc.childCount - 1, pos = doc.content.size; i >= 0; i--) {
    const n = doc.child(i)
    pos -= n.nodeSize
    if (n.type.name === 'raw_latex' && BACK_MATTER_RE.test(n.textContent)) at = pos
    else if (!(n.type.name === 'paragraph' && !n.content.size)) break
  }
  return at
}
