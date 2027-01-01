// The editor's side of a live session.
import { Plugin, Selection, type EditorState, type Transaction } from 'prosemirror-state'
import { ReplaceStep } from 'prosemirror-transform'
import { Fragment, Slice, type Node as PMNode } from 'prosemirror-model'
import { keymap } from 'prosemirror-keymap'
import type { Awareness } from 'y-protocols/awareness'
import { redo, undo, yCursorPlugin, ySyncPlugin, ySyncPluginKey, yUndoPlugin } from 'y-prosemirror'
import { mergeNotes } from '../core/commentThread.ts'
import type { SharedDoc } from './sharedDoc.ts'

export { redo as liveRedo, undo as liveUndo }

// A co-author's edits (or an undo) coming in from the shared document.
export function isRemote(tr: Transaction): boolean {
  return !!(tr.getMeta(ySyncPluginKey) as { isChangeOrigin?: boolean } | undefined)?.isChangeOrigin
}

// y-prosemirror brings a co-author's keystroke in by replacing the whole
// document, which would lose every spelling mark, fold and page break, and
// redraw every figure. This is the same change, only where it is.
export function narrowed(state: EditorState, tr: Transaction): Transaction {
  const a = state.doc, b = tr.doc
  const out = state.tr
  const from = a.content.findDiffStart(b.content)
  if (from !== null) {
    let { a: toA, b: toB } = a.content.findDiffEnd(b.content)!
    const overlap = from - Math.min(toA, toB)
    if (overlap > 0) { toA += overlap; toB += overlap }
    let done = false
    const step = new ReplaceStep(from, toA, b.slice(from, toB))
    try {
      const r = step.apply(a)
      if (r.doc?.eq(b)) { out.step(step); done = true }
    } catch { /* the ends are at different depths: whole blocks, below */ }
    if (!done) {
      // The blocks that changed, whole.
      let i = 0
      const n = Math.min(a.childCount, b.childCount)
      while (i < n && a.child(i).eq(b.child(i))) i++
      let j = 0
      while (j < n - i && a.child(a.childCount - 1 - j).eq(b.child(b.childCount - 1 - j))) j++
      const size = (d: PMNode, f: number, t: number) => { let s = 0; for (let k = f; k < t; k++) s += d.child(k).nodeSize; return s }
      const at = size(a, 0, i)
      out.step(new ReplaceStep(at, at + size(a, i, a.childCount - j), new Slice(Fragment.fromArray(Array.from({ length: b.childCount - i - j }, (_, k) => b.child(i + k))), 0, 0)))
    }
  }
  try { out.setSelection(Selection.fromJSON(out.doc, tr.selection.toJSON())) } catch { /* mapped */ }
  for (const key of [ySyncPluginKey, 'addToHistory'] as const) {
    const m = tr.getMeta(key as string) as unknown
    if (m !== undefined) out.setMeta(key as string, m)
  }
  if ((tr.getMeta(ySyncPluginKey) as { isUndoRedoOperation?: boolean })?.isUndoRedoOperation) out.scrollIntoView()
  return out
}

// What the editor puts right by itself (a table row short of a cell, a box
// without its first line) must be put right once, not by everyone at the same
// time: after a co-author's edit, by the window with the lowest number.
export function leads(aw: Awareness): boolean {
  const ids = [...aw.getStates()].filter(([, s]) => !(s as { reads?: boolean }).reads).map(([id]) => id)
  return ids.length > 0 && Math.min(...ids) === aw.clientID
}

// Two co-authors who replied to one comment at the same moment leave two
// copies of it on the same words: one comment with both replies.
export function joinComments(state: EditorState): Transaction | null {
  const tr = state.tr
  state.doc.descendants((n, pos) => {
    if (!n.isText || n.marks.length < 2) return
    const seen = new Map<unknown, typeof n.marks[number]>()
    for (const m of n.marks) {
      if (m.type.name !== 'comment') continue
      const first = seen.get(m.attrs.gid)
      if (!first) { seen.set(m.attrs.gid, m); continue }
      const one = m.type.create({ ...first.attrs, note: mergeNotes(first.attrs.note as string, m.attrs.note as string), resolved: first.attrs.resolved || m.attrs.resolved })
      tr.removeMark(pos, pos + n.nodeSize, first).removeMark(pos, pos + n.nodeSize, m).addMark(pos, pos + n.nodeSize, one)
      seen.set(m.attrs.gid, one)
    }
  })
  return tr.docChanged ? tr : null
}

export interface LiveEditorOptions {
  shared: SharedDoc
  awareness: Awareness
  reads: () => boolean
  // A picture's path as the session names it (app/liveFiles.ts); the same
  // path when it has one already.
  sharePath: (path: string) => string
}

export interface LivePlugins {
  plugins: Plugin[]
  wrap(plugins: Plugin[]): Plugin[]
}

export function livePlugins(o: LiveEditorOptions): LivePlugins {
  const remote = (trs: readonly Transaction[]) => trs.some(isRemote)
  // y-prosemirror does not look at what is appended to a co-author's edit:
  // an empty transaction afterwards makes it.
  let fixed = false
  const own = new Plugin({
    filterTransaction: tr => !(tr.docChanged && o.reads() && !isRemote(tr)),
    appendTransaction(trs, old, state) {
      if (!trs.some(t => t.docChanged)) return null
      if (remote(trs)) return leads(o.awareness) && !o.reads() ? joinComments(state) : null
      // A block's memory of the file it came from (convert.ts) is this
      // window's own, and a picture's path this computer's.
      const before = new Set<PMNode>()
      old.doc.forEach(n => { before.add(n) })
      const tr = state.tr
      state.doc.forEach((n, pos) => {
        if (before.has(n)) return
        if (n.attrs.orig) tr.setNodeAttribute(pos, 'orig', null)
        if (n.type.name !== 'figure') return
        const path = o.sharePath(n.attrs.path as string)
        if (path !== n.attrs.path) tr.setNodeAttribute(pos, 'path', path)
        const extra = (n.attrs.extra ?? []) as { path: string }[]
        if (extra.some(e => o.sharePath(e.path) !== e.path)) tr.setNodeAttribute(pos, 'extra', extra.map(e => ({ ...e, path: o.sharePath(e.path) })))
      })
      return tr.docChanged ? tr : null
    },
    view: () => ({
      update(view) {
        if (!fixed) return
        fixed = false
        queueMicrotask(() => { if (!view.isDestroyed) view.dispatch(view.state.tr.setMeta('addToHistory', false)) })
      },
    }),
  })
  const wrap = (p: Plugin): Plugin => {
    const append = p.spec.appendTransaction
    if (!append) return p
    return new Plugin({
      ...p.spec,
      appendTransaction(trs, old, state) {
        const tr = append.call(this, trs, old, state)
        if (!tr?.docChanged || !remote(trs)) return tr
        if (o.reads() || !leads(o.awareness)) return null
        fixed = true
        return tr
      },
    })
  }
  return {
    plugins: [
      keymap({ 'Mod-z': undo, 'Mod-y': redo, 'Mod-Shift-z': redo }),
      ySyncPlugin(o.shared.fragment), yCursorPlugin(o.awareness), yUndoPlugin(), wrap(own),
    ],
    wrap: ps => ps.map(wrap),
  }
}

// The same blocks, as far as the reader can tell: their ids differ each time
// a document is read in.
const sig = (n: PMNode) => JSON.stringify(n.toJSON(), (k, v: unknown) => (k === 'gid' || k === 'orig' ? undefined : v))

// The open document changed to `next` as an edit: only the blocks that
// differ are touched (the Code tab, a merge from Overleaf), so a
// co-author's paragraph is not replaced under them.
export function editTo(state: EditorState, next: PMNode): Transaction {
  const a: PMNode[] = [], b: PMNode[] = []
  state.doc.forEach(n => { a.push(n) })
  next.forEach(n => { b.push(n) })
  const sa = a.map(sig), sb = b.map(sig)
  let i = 0
  while (i < a.length && i < b.length && sa[i] === sb[i]) i++
  let j = 0
  while (j < a.length - i && j < b.length - i && sa[a.length - 1 - j] === sb[b.length - 1 - j]) j++
  const A = a.length - i - j, B = b.length - i - j
  // The longest common run of what is between.
  const keep: [number, number][] = []
  if (A * B <= 4_000_000) {
    const w = B + 1, len = new Uint16Array((A + 1) * w)
    for (let x = A - 1; x >= 0; x--) for (let y = B - 1; y >= 0; y--) {
      len[x * w + y] = sa[i + x] === sb[i + y] ? len[(x + 1) * w + y + 1] + 1 : Math.max(len[(x + 1) * w + y], len[x * w + y + 1])
    }
    for (let x = 0, y = 0; x < A && y < B;) {
      if (sa[i + x] === sb[i + y]) { keep.push([x, y]); x++; y++ } else if (len[(x + 1) * w + y] >= len[x * w + y + 1]) x++
      else y++
    }
  }
  const tr = state.tr
  const pos: number[] = [0]
  for (const n of a) pos.push(pos[pos.length - 1] + n.nodeSize)
  keep.push([A, B])
  let x1 = A, y1 = B
  // From the end, so the places before are still right.
  const marks: [number, number][] = [[-1, -1], ...keep.slice(0, -1)]
  for (let k = marks.length - 1; k >= 0; k--) {
    const [x, y] = marks[k]
    if (x1 - x > 1 || y1 - y > 1) tr.replaceWith(pos[i + x + 1], pos[i + x1], b.slice(i + y + 1, i + y1))
    x1 = x
    y1 = y
  }
  return tr
}
