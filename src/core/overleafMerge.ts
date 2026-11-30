// What co-authors changed on Overleaf, brought into the document open in
// kTeX - the same document, never a copy of it.
//
// Overleaf holds the document as LaTeX (main.tex); kTeX holds it as its
// model, with more in it than LaTeX says back (fonts, colours, boxes, the
// look of a table). Reading their whole main.tex back would lose that. So
// kTeX keeps the BASE of each linked document: the LaTeX Overleaf had at the
// last send or get, and the document it was made from. Then:
//
//   1. the base LaTeX and their LaTeX are both read by the same importer:
//      blocks they did not touch come out the same, so comparing the two
//      says exactly what they changed (theirs vs base, block by block);
//   2. the base document is lined up with the base LaTeX read back, by the
//      text of each block (stretches that do not line up go together);
//   3. their document is the base document with only their changes made in
//      it: a stretch they changed is taken from their LaTeX, every other
//      stays as kTeX had it; settings they changed in the preamble (a
//      package, the margins, the title) are changed too;
//   4. that is merged with the document open now (core/docMerge.ts): your
//      edits and theirs in different places are both kept; a paragraph you
//      both changed keeps yours with theirs on it as tracked changes.

import { contentId, lcsPairs, mergeDocuments, type MergeOptions, type MergeReport } from './docMerge.ts'
import { importTex, type ImportFs } from './importers.ts'
import type { Block, DocMeta, Document, Inline } from './model.ts'
import { fromJson, toJson } from './model.ts'

export interface OverleafBase {
  // main.tex as Overleaf had it after the last send or get.
  tex: string
  // The document that LaTeX stands for.
  doc: Document
}

// Every word of a block (its text, equations, captions, cells), squeezed to
// letters and digits: how a block of the model is found again among the
// blocks its LaTeX reads back as.
function words(n: unknown, out: string[] = []): string[] {
  if (typeof n === 'string') out.push(n)
  else if (Array.isArray(n)) for (const x of n) words(x, out)
  else if (n && typeof n === 'object') {
    for (const [k, v] of Object.entries(n)) {
      if (k === 'type' || k === 'marks' || k === 'path' || k === 'placement' || k === 'width' || k === 'style'
        || k === 'align' || k === 'extra' || k === 'height' || k === 'color') continue
      words(v, out)
    }
  }
  return out
}
const looseKey = (b: Block) => `${b.type}:${words(b).join(' ').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')}`
const exactKey = (b: Block) => JSON.stringify(b)

// The parts of the model a LaTeX preamble says nothing of: a change there
// is not theirs, only how the importer reads.
const PREAMBLE_LIST_KEYS = new Set(['preamble_extras'])

// The settings they changed in the preamble, made in `meta` (a copy).
export function theirMeta(meta: DocMeta, before: DocMeta, after: DocMeta): DocMeta {
  const out: DocMeta = JSON.parse(JSON.stringify(meta))
  const o = out as unknown as Record<string, unknown>
  const b = before as unknown as Record<string, unknown>, a = after as unknown as Record<string, unknown>
  for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) {
    if (JSON.stringify(b[k]) === JSON.stringify(a[k])) continue
    if (PREAMBLE_LIST_KEYS.has(k)) {
      // Line by line: the lines they added go in, those they took out go.
      const was = new Set(String(b[k] ?? '').split('\n')), now = new Set(String(a[k] ?? '').split('\n'))
      const lines = String(o[k] ?? '').split('\n').filter(l => !(was.has(l) && !now.has(l)))
      for (const l of now) if (!was.has(l) && l.trim() && !lines.includes(l)) lines.push(l)
      o[k] = lines.join('\n').replace(/^\n+|\n+$/g, '')
    } else if (k === 'packages') {
      const was = new Set((b[k] as string[]) ?? []), now = new Set((a[k] as string[]) ?? [])
      const list = ((o[k] as string[]) ?? []).filter(p => !(was.has(p) && !now.has(p)))
      for (const p of now) if (!was.has(p) && !list.includes(p)) list.push(p)
      o[k] = list
    } else {
      o[k] = a[k]
    }
  }
  return out
}

// A heading-like block's text as plain inlines.
const plainInlines = (s: string): Inline[] => (s ? [{ type: 'Text', text: s, marks: [] } as Inline] : [])

// Front-matter blocks LaTeX keeps in the preamble (\title, \author): never
// taken from the body read back.
const FRONT = new Set(['Title', 'Author', 'Affiliation', 'Correspondence'])

// The lines that wrap the whole body (three columns, a letter): written
// again from the settings, and read back they would make the body one
// block, so their edits could not be told from one paragraph to the next.
const unwrapped = (tex: string) =>
  tex.replace(/^\\(?:begin\{(?:multicols\*?|letter)\}.*|end\{(?:multicols\*?|letter)\})[ \t]*$/gm, '')

export interface TheirChanges {
  // The base document with their changes made in it.
  doc: Document
  // How many stretches of blocks they changed, and whether any settings.
  stretches: number
  settings: boolean
}

// The base document with what they changed on Overleaf (their main.tex
// against the base's) made in it. `baseDir` and `fs` are where the LaTeX's
// \input files and pictures are (the Overleaf project's folder).
export function theirChanges(base: OverleafBase, theirTex: string, baseDir: string | null = null,
  fs?: ImportFs): TheirChanges {
  const N = base.doc.children
  if (theirTex === base.tex) return { doc: fromJson(toJson(base.doc)), stretches: 0, settings: false }
  const read = (tex: string) => (fs ? importTex(unwrapped(tex), baseDir, fs) : importTex(unwrapped(tex), baseDir))
  const Bdoc = read(base.tex), Tdoc = read(theirTex)
  const B = Bdoc.children, T = Tdoc.children

  // Units: the base document's blocks lined up with the base LaTeX's, one
  // with one where their words agree, else stretch with stretch.
  interface Unit { n0: number; n1: number; b0: number; b1: number }
  const units: Unit[] = []
  let pn = -1, pb = -1
  const gap = (n: number, b: number) => {
    if (n > pn + 1 || b > pb + 1) units.push({ n0: pn + 1, n1: n, b0: pb + 1, b1: b })
  }
  for (const [n, b] of lcsPairs(N.map(looseKey), B.map(looseKey))) {
    gap(n, b)
    units.push({ n0: n, n1: n + 1, b0: b, b1: b + 1 })
    pn = n; pb = b
  }
  gap(N.length, B.length)
  const unitOfB: number[] = Array.from({ length: B.length }, () => -1)
  units.forEach((u, i) => { for (let b = u.b0; b < u.b1; b++) unitOfB[b] = i })

  // Their edits: the base LaTeX read back against theirs, block for block.
  const pairs = lcsPairs(B.map(exactKey), T.map(exactKey))
  const kept = new Set(pairs.map(([b]) => b))
  const unitOfT: number[] = Array.from({ length: T.length }, () => -2)
  for (const [b, t] of pairs) unitOfT[t] = unitOfB[b]
  const changed: boolean[] = Array.from({ length: units.length }, () => false)
  for (let b = 0; b < B.length; b++) if (!kept.has(b)) changed[unitOfB[b]] = true
  // A block of theirs that is new: inside a unit (between two of its kept
  // blocks) it changes that unit; between units it comes after the one before.
  const after = new Map<number, Block[]>()
  for (let t = 0; t < T.length; t++) {
    if (unitOfT[t] !== -2) continue
    let up = -1, down = units.length
    for (let s = t - 1; s >= 0; s--) if (unitOfT[s] >= 0 && unitOfT[s] !== -2) { up = unitOfT[s]; break }
    for (let s = t + 1; s < T.length; s++) if (unitOfT[s] >= 0 && unitOfT[s] !== -2) { down = unitOfT[s]; break }
    if (up === down && up >= 0) { unitOfT[t] = up; changed[up] = true } else {
      unitOfT[t] = -1
      if (!after.has(up)) after.set(up, [])
      after.get(up)!.push(T[t])
    }
  }

  const out: Block[] = [...(after.get(-1) ?? [])]
  let stretches = after.size
  units.forEach((u, i) => {
    if (!changed[i]) out.push(...N.slice(u.n0, u.n1))
    else {
      stretches++
      // Their version of the stretch; the title block (kept in the preamble)
      // stays as it was.
      out.push(...N.slice(u.n0, u.n1).filter(b => FRONT.has(b.type)))
      for (let t = 0; t < T.length; t++) if (unitOfT[t] === i && !FRONT.has(T[t].type)) out.push(T[t])
    }
    out.push(...(after.get(i) ?? []).filter(b => !FRONT.has(b.type)))
  })

  // Settings: what they changed in the preamble.
  const meta = theirMeta(base.doc.meta, Bdoc.meta, Tdoc.meta)
  const settings = JSON.stringify(meta) !== JSON.stringify(base.doc.meta)
  // A new \title or \author: the title block says it.
  for (const k of ['title', 'author'] as const) {
    if (Bdoc.meta[k] === Tdoc.meta[k]) continue
    const block = out.findIndex(b => b.type === (k === 'title' ? 'Title' : 'Author'))
    if (block >= 0) out[block] = { ...out[block], children: plainInlines(Tdoc.meta[k]) } as Block
  }
  const doc = fromJson(toJson({ ...base.doc, children: out, meta } as Document))
  return { doc, stretches, settings }
}

export interface OverleafMerge {
  // The document open now, with their changes in it.
  doc: Document
  // The new base: their LaTeX, and the document it stands for.
  base: OverleafBase
  report: MergeReport
  // Nothing came from Overleaf.
  unchanged: boolean
}

// Their Overleaf version merged into `ours` (the document open now).
export function mergeFromOverleaf(base: OverleafBase, ours: Document, theirTex: string, opt: MergeOptions,
  baseDir: string | null = null, fs?: ImportFs): OverleafMerge {
  if (theirTex === base.tex) {
    return { doc: ours, base, report: { fromThem: 0, clashes: 0, bothKept: 0, tracked: 0 }, unchanged: true }
  }
  const theirs = theirChanges(base, theirTex, baseDir, fs).doc
  const { doc, report } = mergeDocuments(base.doc, ours, theirs, opt)
  return { doc, base: { tex: theirTex, doc: theirs }, report, unchanged: false }
}

// ---------- pictures ----------
//
// A figure's picture is a file in a different folder on each side (the
// opened .ktex's, the Overleaf project's), and renamed figure_NNN when sent:
// compared by path, every figure would read as changed. Merged, each is
// named by its content ('kfig:<id>.png'); `files` remembers a file for each.

const CANON = /^kfig:[0-9a-f]+(\.[^./]*)?$/
type Reader = (path: string) => Promise<Uint8Array | null>

export async function figuresByContent(doc: Document, read: Reader, files: Map<string, string>): Promise<Document> {
  const name = async (p: string): Promise<string> => {
    if (!p || CANON.test(p)) return p
    const data = await read(p).catch(() => null)
    if (!data) return p
    const dot = p.lastIndexOf('.')
    const canon = `kfig:${contentId(data)}${dot > p.lastIndexOf('/') ? p.slice(dot) : ''}`
    if (!files.has(canon)) files.set(canon, p)
    return canon
  }
  const children: Block[] = []
  for (const b of doc.children) {
    if (b.type !== 'Figure' || !b.path) { children.push(b); continue }
    const extra = b.extra ? await Promise.all(b.extra.map(async e => ({ ...e, path: await name(e.path) }))) : undefined
    children.push({ ...b, path: await name(b.path), ...(extra ? { extra } : {}) })
  }
  return { ...doc, children }
}

// The figures' files back in place of their content names.
export function figuresByPath(doc: Document, files: Map<string, string>): Document {
  const back = (p: string) => files.get(p) ?? p
  return {
    ...doc,
    children: doc.children.map(b => (b.type !== 'Figure' || !b.path ? b
      : { ...b, path: back(b.path), ...(b.extra ? { extra: b.extra.map(e => ({ ...e, path: back(e.path) })) } : {}) })),
  }
}

export interface OverleafFileMerge extends OverleafMerge {
  // A file for each picture of the merged document (by content name): yours
  // where you have it, else the Overleaf project's.
  files: Map<string, string>
}

// mergeFromOverleaf with the pictures compared by content. `readOurs` reads
// a picture of the open document; `folder` is the Overleaf project's.
export async function mergeOverleafVersion(base: OverleafBase, ours: Document, theirTex: string, opt: MergeOptions,
  folder: string, fs: ImportFs, readOurs: Reader, readTheirs: Reader): Promise<OverleafFileMerge> {
  const files = new Map<string, string>()
  const o = await figuresByContent(ours, readOurs, files)
  if (theirTex === base.tex) {
    return { doc: ours, base, report: { fromThem: 0, clashes: 0, bothKept: 0, tracked: 0 }, unchanged: true, files }
  }
  const t = await figuresByContent(theirChanges(base, theirTex, folder, fs).doc, readTheirs, files)
  const { doc, report } = mergeDocuments(base.doc, o, t, opt)
  return { doc, base: { tex: theirTex, doc: t }, report, unchanged: false, files }
}

// The base kept on disk (JSON): the LaTeX and the document.
export function baseToJson(b: OverleafBase, extra: Record<string, unknown> = {}): string {
  return JSON.stringify({ ...extra, tex: b.tex, document: JSON.parse(toJson(b.doc)) })
}
export function baseFromJson(text: string): (OverleafBase & Record<string, unknown>) | null {
  try {
    const o = JSON.parse(text)
    if (typeof o?.tex !== 'string' || !o.document) return null
    return { ...o, tex: o.tex, doc: fromJson(JSON.stringify(o.document)) }
  } catch {
    return null
  }
}
