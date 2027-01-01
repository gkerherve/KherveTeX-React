// The document as it is shared in a live session, in one Yjs document:
//   'doc'     the editor's tree, through y-prosemirror (paragraphs, tables...)
//   'meta'    the document's settings, one entry a field
//   'list:*'  settings that are lists (packages, pen strokes, review
//             decisions), one entry an item: two people adding keep both
//   'bib'     the references, one entry a BibTeX entry
//   'files'   the pictures: their path in the document -> the encrypted file
import * as Y from 'yjs'
import { prosemirrorToYXmlFragment } from 'y-prosemirror'
import { Fragment, type Node as PMNode } from 'prosemirror-model'
import { docMeta, type DocMeta } from '../core/model.ts'
import { schema } from '../editor/schema.ts'
import { PROTOCOL } from './protocol.ts'

// Each person's own, never sent: how they view the text, whether their own
// edits are tracked, where their reference library is.
const LOCAL = ['ref_library', 'track_changes', 'markup', 'visual_font_family', 'source_tex'] as const
const LISTS = ['packages', 'review_log', 'ink'] as const
type ListField = (typeof LISTS)[number]

function hash(s: string): string {
  let a = 0x811c9dc5, b = 0x1b873593
  for (let i = 0; i < s.length; i++) {
    a = Math.imul(a ^ s.charCodeAt(i), 0x01000193)
    b = Math.imul(b ^ s.charCodeAt(i), 0x85ebca6b) ^ (b >>> 13)
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36)
}

// What a block may hold in this kTeX. Two windows that differ in it must not
// share: y-prosemirror deletes what the schema does not know.
export const SCHEMA_ID = `${PROTOCOL}-${hash(JSON.stringify([
  Object.entries(schema.nodes).map(([n, t]) => [n, t.spec.content ?? '', t.spec.marks ?? null, Object.keys(t.spec.attrs ?? {}).sort()]),
  Object.entries(schema.marks).map(([n, t]) => [n, Object.keys(t.spec.attrs ?? {}).sort()]),
]))}`

// A block as it is shared: without its memory of the file it was read from
// (convert.ts), which is this window's own, and its pictures under the names
// the session gives them.
export function sharedBlock(n: PMNode, sharePath: (p: string) => string): PMNode {
  const attrs = { ...n.attrs }
  if (attrs.orig) attrs.orig = null
  if (n.type.name === 'figure') {
    attrs.path = sharePath(attrs.path as string)
    attrs.extra = ((attrs.extra ?? []) as { path: string }[]).map(e => ({ ...e, path: sharePath(e.path) }))
  }
  return n.type.create(attrs, n.content, n.marks)
}

const itemKey = (f: ListField, v: unknown): string => {
  if (f === 'packages') return String(v)
  if (f === 'review_log') return hash(JSON.stringify(v))
  // A stroke is its points: its word's place moves as text is typed.
  const { anchor: _a, page: _p, ...rest } = v as Record<string, unknown>
  return hash(JSON.stringify(rest))
}

interface Item { v: unknown; o: number }

export class SharedDoc {
  readonly y = new Y.Doc()
  readonly fragment = this.y.getXmlFragment('doc')
  readonly meta = this.y.getMap<unknown>('meta')
  readonly bib = this.y.getMap<string>('bib')
  readonly files = this.y.getMap<string>('files')
  private readonly lists = Object.fromEntries(LISTS.map(f => [f, this.y.getMap<Item>(`list:${f}`)])) as Record<ListField, Y.Map<Item>>

  // The first window's document becomes the session's.
  seed(doc: PMNode, meta: DocMeta, sharePath: (p: string) => string = p => p): void {
    const blocks: PMNode[] = []
    doc.forEach(n => { blocks.push(sharedBlock(n, sharePath)) })
    this.y.transact(() => {
      prosemirrorToYXmlFragment(doc.copy(Fragment.fromArray(blocks)), this.fragment)
      this.writeMeta(meta)
    })
  }

  get empty(): boolean { return this.fragment.length === 0 }

  // Only what differs is written, so two people changing two settings (the
  // margins, the font) both keep theirs.
  writeMeta(meta: DocMeta): void {
    this.y.transact(() => {
      const m = meta as unknown as Record<string, unknown>
      const skip = new Set<string>([...LOCAL, ...LISTS])
      for (const [k, v] of Object.entries(m)) {
        if (skip.has(k) || v === undefined) continue
        if (JSON.stringify(this.meta.get(k)) !== JSON.stringify(v)) this.meta.set(k, structuredClone(v))
      }
      for (const k of [...this.meta.keys()]) if (m[k] === undefined) this.meta.delete(k)
      for (const f of LISTS) {
        const y = this.lists[f]
        const items = (m[f] as unknown[] | undefined) ?? []
        const keys = new Set<string>()
        let last = Math.max(0, ...[...y.values()].map(i => i.o))
        for (const v of items) {
          const k = itemKey(f, v)
          keys.add(k)
          const old = y.get(k)
          if (!old) y.set(k, { v: structuredClone(v), o: ++last })
          else if (JSON.stringify(old.v) !== JSON.stringify(v)) y.set(k, { v: structuredClone(v), o: old.o })
        }
        for (const k of [...y.keys()]) if (!keys.has(k)) y.delete(k)
      }
    })
  }

  // The shared settings, with this person's own ones kept.
  readMeta(mine: DocMeta): DocMeta {
    const out: Record<string, unknown> = Object.fromEntries([...this.meta.entries()].map(([k, v]) => [k, structuredClone(v)]))
    for (const f of LISTS) {
      const items = [...this.lists[f].entries()].sort(([ka, a], [kb, b]) => a.o - b.o || (ka < kb ? -1 : 1)).map(([, i]) => structuredClone(i.v))
      if (items.length || f === 'packages') out[f] = items
    }
    for (const k of LOCAL) if (mine[k] !== undefined) out[k] = mine[k]
    return docMeta(out as Partial<DocMeta>)
  }

  // `fn` when the settings change by another's hand.
  onMeta(fn: () => void): void {
    const on = (_e: unknown, tr: Y.Transaction) => { if (!tr.local) fn() }
    this.meta.observe(on)
    for (const f of LISTS) this.lists[f].observe(on)
  }

  // `before`: the entries this window last had. What it dropped since is
  // dropped for everyone; what it never had is left alone.
  writeBib(before: Map<string, string>, now: Map<string, string>): void {
    this.y.transact(() => {
      for (const [k, v] of now) if (this.bib.get(k) !== v && before.get(k) !== v) this.bib.set(k, v)
      for (const k of before.keys()) if (!now.has(k)) this.bib.delete(k)
    })
  }
}
