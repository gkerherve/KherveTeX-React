// Working together on one document: two co-authors edit their own copy,
// and each sync puts the other's work into theirs. Git cannot merge a .ktex
// (a ZIP) line by line, so the merge is done here, on the document itself,
// against the version both started from (the merge base):
//
//   - a block (paragraph, heading, figure, table...) only one of them
//     changed, added or removed takes that change;
//   - a paragraph both changed keeps yours, with theirs shown on it as their
//     tracked changes (their insertions underlined, their deletions struck
//     through, signed with their name): Accept takes theirs, Reject keeps
//     yours, and Review ▸ Decisions lists each one - nothing is lost and
//     nothing is decided for you;
//   - a figure, table or equation both changed keeps both versions, one
//     after the other, for you to delete the one you do not want.
//
//   - a comment is no edit of the words it stands on: comments of both are
//     kept, the replies of both put together, and one that either of you
//     settled is gone (unless the other has replied to it since).
//
// With `asChanges` every edit of theirs comes as tracked changes, also where
// it does not clash (a supervisor's corrections to review one by one).
// Pure functions: no files, no git; src/app/collab.ts drives them.
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate'
import { document as makeDocument, fromJson, projectFromJson, projectToJson, toJson } from './model.ts'
import type { Block, Comment, Document, Inline, Mark, Text } from './model.ts'
import { mergeNotes, parseThread, threadNote } from './commentThread.ts'
import { pyJson } from './py.ts'
import { serializeDocument } from './serializer.ts'

export interface MergeOptions {
  // Whose changes come in (the co-author's name) and when, for the marks.
  author: string
  time: string
  // Every change of theirs as tracked changes, not only the clashing ones.
  asChanges?: boolean
}

export interface MergeReport {
  // Blocks of theirs taken as they are (changed, added or removed).
  fromThem: number
  // Paragraphs (headings, list items...) both changed: theirs shown on
  // yours as tracked changes.
  clashes: number
  // Figures, tables, equations both changed: both versions kept.
  bothKept: number
  // Their edits shown as tracked changes where they did not clash.
  tracked: number
}

const emptyReport = (): MergeReport => ({ fromThem: 0, clashes: 0, bothKept: 0, tracked: 0 })

// ---------- sequences ----------

// The longest common subsequence of two key lists: the index pairs matched,
// in order. Common ends are matched first (most edits are a few blocks in a
// long document), the middle by dynamic programming.
export function lcsPairs(a: string[], b: string[]): [number, number][] {
  let s = 0
  while (s < a.length && s < b.length && a[s] === b[s]) s++
  let ea = a.length, eb = b.length
  while (ea > s && eb > s && a[ea - 1] === b[eb - 1]) { ea--; eb-- }
  const head: [number, number][] = Array.from({ length: s }, (_, i) => [i, i])
  const tail: [number, number][] = Array.from({ length: a.length - ea }, (_, i) => [ea + i, eb + i])
  const n = ea - s, m = eb - s
  const mid: [number, number][] = []
  if (n && m) {
    // dp[i][j]: the LCS length of a[s+i..ea) and b[s+j..eb).
    const w = m + 1
    const dp = new Uint32Array((n + 1) * w)
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i * w + j] = a[s + i] === b[s + j] ? dp[(i + 1) * w + j + 1] + 1 : Math.max(dp[(i + 1) * w + j], dp[i * w + j + 1])
      }
    }
    let i = 0, j = 0
    while (i < n && j < m) {
      if (a[s + i] === b[s + j]) { mid.push([s + i, s + j]); i++; j++ }
      else if (dp[(i + 1) * w + j] >= dp[i * w + j + 1]) i++
      else j++
    }
  }
  return [...head, ...mid, ...tail]
}

// ---------- inline text ----------

const isTrack = (m: string) => m.startsWith('ins:') || m.startsWith('del:')

// `c`: the comment the piece stands in. It is not part of the key, so the
// words match whether or not one of the two has commented on them.
interface Tok { key: string; node: Inline; c?: Comment }

// The same comment in two copies: who made it, when, and what it said first
// (its replies are not part of it).
const commentId = (c: Comment) => JSON.stringify([c.author, c.timestamp, parseThread(c.note).note])

// Every comment in a document, by its id, with its note.
function commentsIn(blocks: Block[]): Map<string, string> {
  const out = new Map<string, string>()
  const walk = (x: unknown): void => {
    if (Array.isArray(x)) { x.forEach(walk); return }
    if (!x || typeof x !== 'object') return
    if ((x as Comment).type === 'Comment') out.set(commentId(x as Comment), (x as Comment).note)
    Object.values(x).forEach(walk)
  }
  walk(blocks)
  return out
}

// The comments one of the two has settled since the base, the other having
// said nothing more in them.
function settledComments(base: Block[], ours: Block[], theirs: Block[]): Set<string> {
  const o = commentsIn(ours), t = commentsIn(theirs)
  const out = new Set<string>()
  for (const [id, note] of commentsIn(base)) {
    if (o.has(id) && t.has(id)) continue
    const left = o.get(id) ?? t.get(id)
    if (left === undefined || left === note) out.add(id)
  }
  return out
}

// A paragraph's inlines as words, spaces and signs (text) and whole objects
// (an equation, a citation, a link...), each with the key it is compared by.
function tokens(inl: Inline[]): Tok[] {
  const out: Tok[] = []
  for (const n of inl) {
    if (n.type === 'Text') {
      const style = n.marks.filter(m => !isTrack(m)).join(',')
      for (const piece of n.text.match(/\s+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu) ?? []) {
        out.push({ key: `T${style}\u0000${piece}`, node: { text: piece, marks: n.marks, type: 'Text' } })
      }
    } else if (n.type === 'Comment' && n.children.length && !n.children.some(c => c.type === 'Comment')) {
      for (const k of tokens(n.children)) out.push({ ...k, c: n })
    } else {
      out.push({ key: `O${JSON.stringify(n)}`, node: n })
    }
  }
  return out
}

function withMark(n: Inline, mark: Mark): Inline {
  if (n.type === 'Comment') return { ...n, children: n.children.map(c => withMark(c, mark)) }
  if (n.type !== 'Text') return n
  // Their deletion of what was inserted (by anyone, not yet accepted) is no
  // deletion to keep: the insertion just goes, as in Word.
  return { ...n, marks: [...n.marks.filter(m => !isTrack(m)), mark] }
}

// Neighbouring text runs with the same marks, joined again.
function joinTexts(inl: Inline[]): Inline[] {
  const out: Inline[] = []
  for (const n of inl) {
    const last = out[out.length - 1]
    if (n.type === 'Text' && last?.type === 'Text' && last.marks.join('\u0001') === n.marks.join('\u0001')) {
      out[out.length - 1] = { ...last, text: last.text + n.text } as Text
    } else out.push(n)
  }
  return out
}

// Theirs on yours as their tracked changes: what they wrote that you have
// not, inserted; what you have that they took out, deleted. Accept all
// gives their text, Reject all yours. An equation or citation only one of
// you has stays (it cannot carry a mark).
export function trackedInlines(ours: Inline[], theirs: Inline[], ins: Mark, del: Mark, settled: Set<string> = new Set()): Inline[] {
  const a = tokens(ours), b = tokens(theirs)
  const pairs = lcsPairs(a.map(t => t.key), b.map(t => t.key))
  const live = (c: Comment | undefined) => (c && !settled.has(commentId(c)) ? c : undefined)
  // Each comment's note, the replies of both in it. Two different comments
  // on the same words: theirs becomes a reply to yours.
  const notes = new Map<string, string>()
  for (const { c } of [...a, ...b]) {
    if (!c) continue
    const id = commentId(c), have = notes.get(id)
    notes.set(id, have === undefined ? c.note : mergeNotes(have, c.note))
  }
  const folded = new Map<string, string>()
  for (const [pi, pj] of pairs) {
    const oc = live(a[pi].c), tc = live(b[pj].c)
    if (!oc || !tc) continue
    const oid = commentId(oc), tid = commentId(tc)
    if (oid === tid || folded.has(tid) || folded.has(oid) || a.some(k => k.c && commentId(k.c) === tid)) continue
    const th = parseThread(notes.get(tid)!)
    const time = (tc.timestamp || '').slice(0, 16).replace('T', ' ')
    const first = { author: tc.author || 'Co-author', time: /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(time) ? time : '1970-01-01 00:00', text: th.note }
    notes.set(oid, mergeNotes(notes.get(oid)!, threadNote({ note: parseThread(oc.note).note, replies: [first, ...th.replies] })))
    folded.set(tid, oid)
  }
  const shown = (c: Comment | undefined) => (c && !folded.has(commentId(c)) ? c : undefined)
  const out: { node: Inline; c?: Comment }[] = []
  let i = 0, j = 0
  const flush = (ti: number, tj: number) => {
    for (; i < ti; i++) out.push({ node: withMark(a[i].node, del), c: a[i].c })
    for (; j < tj; j++) out.push({ node: withMark(b[j].node, ins), c: shown(live(b[j].c)) })
  }
  for (const [pi, pj] of pairs) {
    flush(pi, pj)
    out.push({ node: a[pi].node, c: live(a[pi].c) ?? shown(live(b[pj].c)) })
    i = pi + 1; j = pj + 1
  }
  flush(a.length, b.length)
  // Neighbouring pieces of one comment, in it again.
  const res: Inline[] = []
  let last: string | null = null
  for (const { node, c } of out) {
    const id = c ? commentId(c) : null
    const prev = res[res.length - 1]
    if (c && id === last && prev?.type === 'Comment') prev.children.push(node)
    else res.push(c ? { ...c, note: notes.get(id!) ?? c.note, children: [node] } : node)
    last = id
  }
  return joinTexts(res.map(n => (n.type === 'Comment' ? { ...n, children: joinTexts(n.children) } : n)))
}

// ---------- blocks ----------

const key = (b: unknown) => JSON.stringify(b)

// A block holding a line of text (its inlines can carry tracked changes).
function textOf(b: Block): Inline[] | null {
  return 'children' in b && Array.isArray(b.children) ? b.children : null
}

// One block of text with theirs on it as tracked changes. The block's own
// settings (alignment, level, label) are yours.
function trackedBlock(o: Block, t: Block, ins: Mark, del: Mark, settled: Set<string>): Block {
  if (o.type === 'List' && t.type === 'List') {
    return { ...o, items: trackedItems(o.items, t.items, ins, del, settled) }
  }
  return { ...o, children: trackedInlines(textOf(o)!, textOf(t)!, ins, del, settled) } as Block
}

function markAll(b: Block, mark: Mark): Block {
  if (b.type === 'List') return { ...b, items: b.items.map(it => ({ ...it, children: it.children.map(n => withMark(n, mark)) })) }
  const kids = textOf(b)
  return kids ? { ...b, children: kids.map(n => withMark(n, mark)) } as Block : b
}

function trackedItems<T extends { children: Inline[] }>(o: T[], t: T[], ins: Mark, del: Mark, settled: Set<string>): T[] {
  const pairs = lcsPairs(o.map(key), t.map(key))
  const out: T[] = []
  let i = 0, j = 0
  const gap = (ti: number, tj: number) => {
    // Items in the same place, one for one: the words changed.
    while (i < ti && j < tj) { out.push({ ...o[i], children: trackedInlines(o[i].children, t[j].children, ins, del, settled) }); i++; j++ }
    for (; i < ti; i++) out.push({ ...o[i], children: o[i].children.map(n => withMark(n, del)) })
    for (; j < tj; j++) out.push({ ...t[j], children: t[j].children.map(n => withMark(n, ins)) })
  }
  for (const [pi, pj] of pairs) { gap(pi, pj); out.push(o[pi]); i = pi + 1; j = pj + 1 }
  gap(o.length, t.length)
  return out
}

const sameKind = (a: Block, b: Block) => a.type === b.type && (textOf(a) !== null || a.type === 'List')

// The same words in both: only comments (or the block's settings) differ,
// so there is nothing to accept or reject.
function sameWords(a: Block, b: Block): boolean {
  const words = (x: Block) => key(x.type === 'List' ? x.items.map(it => tokens(it.children).map(k => k.key)) : tokens(textOf(x)!).map(k => k.key))
  return words(a) === words(b)
}

// Their run of blocks over yours, as their tracked changes: blocks in the
// same place and of the same kind have their words compared; a paragraph
// only they have is inserted, one only you have deleted (struck through,
// still there to reject); a figure, table or equation stands as it is - in
// a clash both versions are kept.
function trackedRun(o: Block[], t: Block[], ins: Mark, del: Mark, clash: boolean, rep: MergeReport, settled: Set<string>): Block[] {
  const pairs = lcsPairs(o.map(key), t.map(key))
  const out: Block[] = []
  let i = 0, j = 0
  const gap = (ti: number, tj: number) => {
    while (i < ti || j < tj) {
      const ob = i < ti ? o[i] : null, tb = j < tj ? t[j] : null
      if (ob && tb && sameKind(ob, tb)) {
        out.push(trackedBlock(ob, tb, ins, del, settled)); i++; j++
        if (sameWords(ob, tb)) rep.fromThem++
        else if (clash) rep.clashes++; else rep.tracked++
      } else if (ob && tb && ob.type === tb.type) {
        // A figure, table, equation both changed: both, yours first. Only
        // they changed it (no mark can show it): theirs.
        if (clash) { out.push(ob, tb); rep.bothKept++ } else { out.push(tb); rep.fromThem++ }
        i++; j++
      } else if (ob && (!tb || ti - i >= tj - j)) {
        const kids = textOf(ob)
        if (kids || ob.type === 'List') { out.push(markAll(ob, del)); if (clash) rep.clashes++; else rep.tracked++ }
        else if (clash) { out.push(ob); rep.bothKept++ }
        // Their removal of a figure (no mark to show it): done.
        else rep.fromThem++
        i++
      } else if (tb) {
        if (textOf(tb) || tb.type === 'List') { out.push(markAll(tb, ins)); if (clash) rep.clashes++; else rep.tracked++ }
        else { out.push(tb); if (clash) rep.bothKept++; else rep.fromThem++ }
        j++
      }
    }
  }
  for (const [pi, pj] of pairs) { gap(pi, pj); out.push(o[pi]); i = pi + 1; j = pj + 1 }
  gap(o.length, t.length)
  return out
}

// Settings: each one as whoever changed it left it; both changed it, yours.
// The Decisions list is the two put together.
function mergeMeta(base: Document['meta'] | null, ours: Document['meta'], theirs: Document['meta']): Document['meta'] {
  const out: Record<string, unknown> = { ...ours }
  const b = (base ?? {}) as Record<string, unknown>, o = ours as unknown as Record<string, unknown>, t = theirs as unknown as Record<string, unknown>
  for (const k of new Set([...Object.keys(o), ...Object.keys(t)])) {
    if (k === 'review_log') continue
    const kb = key(b[k]), ko = key(o[k]), kt = key(t[k])
    if (ko === kb && kt !== kb) {
      if (t[k] === undefined) delete out[k]
      else out[k] = t[k]
    }
  }
  const log = [...(ours.review_log ?? [])]
  const seen = new Set(log.map(key))
  for (const e of theirs.review_log ?? []) if (!seen.has(key(e))) { log.push(e); seen.add(key(e)) }
  if (log.length) out.review_log = log
  else delete out.review_log
  return out as unknown as Document['meta']
}

export function trackMark(kind: 'ins' | 'del', author: string, time: string): Mark {
  return `${kind}:${encodeURIComponent(author || 'Co-author')}|${time}` as Mark
}

// One side's edits against the base, as hunks: base[bs, be) became
// side[ss, se) (an insertion when bs === be, a removal when ss === se).
interface Hunk { bs: number; be: number; ss: number; se: number }

interface SideEdits { list: Hunk[]; match: Map<number, number>; byStart: Map<number, Hunk>; byEnd: Map<number, Hunk> }

function hunks(kb: string[], ks: string[]): SideEdits {
  const pairs = lcsPairs(kb, ks)
  const list: Hunk[] = []
  const match = new Map(pairs)
  let b = 0, s = 0
  for (const [pb, ps] of [...pairs, [kb.length, ks.length] as [number, number]]) {
    if (pb > b || ps > s) list.push({ bs: b, be: pb, ss: s, se: ps })
    b = pb + 1; s = ps + 1
  }
  // One side has one edit at most starting (or ending) at a place.
  const byStart = new Map(list.map(h => [h.bs, h]))
  const byEnd = new Map(list.filter(h => h.be > h.bs).map(h => [h.be, h]))
  return { list, match, byStart, byEnd }
}

// This side's blocks for the base stretch [cs, ce): what it inserted there
// (cs === ce), or what it has in place of the stretch - its insertions at
// the stretch's ends belong to the edits before and after.
function sideSlice(S: Block[], e: SideEdits, cs: number, ce: number): Block[] {
  if (cs === ce) {
    const h = e.byStart.get(cs)
    return h && h.be === h.bs ? S.slice(h.ss, h.se) : []
  }
  const hs = e.byStart.get(cs)
  const start = hs ? (hs.be > hs.bs ? hs.ss : hs.se) : e.match.get(cs)!
  const he = e.byEnd.get(ce)
  const end = he ? he.se : e.match.get(ce - 1)! + 1
  return S.slice(start, end)
}

// The three-way merge of a document: `base` the version both started from
// (null: none - the document was made on both sides). Each side's edits
// are found against the base; edits to different places are both made,
// edits to the same place are resolved by `resolve`.
export function mergeDocuments(base: Document | null, ours: Document, theirs: Document,
  opt: MergeOptions): { doc: Document; report: MergeReport } {
  const rep = emptyReport()
  const ins = trackMark('ins', opt.author, opt.time), del = trackMark('del', opt.author, opt.time)
  const B = base?.children ?? [], O = ours.children, T = theirs.children
  const settled = settledComments(B, O, T)
  const kb = B.map(key)
  const ho = hunks(kb, O.map(key)), ht = hunks(kb, T.map(key))
  // Every edit, by where it is in the base; an insertion before an edit
  // starting at the same place.
  const all = [...ho.list.map(h => ({ ...h, mine: true })), ...ht.list.map(h => ({ ...h, mine: false }))]
    .sort((a, b) => a.bs - b.bs || (a.be - a.bs) - (b.be - b.bs))
  // Edits that touch one another: the same stretch of the base, or one
  // inserted inside a stretch the other changed, or both inserted at one place.
  const clusters: { bs: number; be: number; mine: boolean; theirs: boolean }[] = []
  for (const h of all) {
    const c = clusters[clusters.length - 1]
    const touches = c && (h.bs < c.be || (h.bs === c.be && h.be === h.bs && c.bs === c.be) || (h.bs === h.be && h.bs > c.bs && h.bs < c.be))
    if (touches) { c.be = Math.max(c.be, h.be); if (h.mine) c.mine = true; else c.theirs = true }
    else clusters.push({ bs: h.bs, be: h.be, mine: h.mine, theirs: !h.mine })
  }
  const out: Block[] = []
  let pos = 0
  for (const c of clusters) {
    // The blocks neither changed, before this edit: as they are.
    out.push(...B.slice(pos, c.bs))
    const b = B.slice(c.bs, c.be)
    const o = sideSlice(O, ho, c.bs, c.be), t = sideSlice(T, ht, c.bs, c.be)
    if (!c.theirs) out.push(...o)
    else if (!c.mine) {
      if (opt.asChanges) out.push(...trackedRun(o, t, ins, del, false, rep, settled))
      else { out.push(...t); rep.fromThem += Math.max(t.length, b.length) }
    } else out.push(...resolve(b, o, t, ins, del, rep, settled))
    pos = c.be
  }
  out.push(...B.slice(pos))
  return { doc: makeDocument(out, mergeMeta(base?.meta ?? null, ours.meta, theirs.meta)), report: rep }
}

// The same stretch edited by both: what each kept, added and removed.
function resolve(b: Block[], o: Block[], t: Block[], ins: Mark, del: Mark, rep: MergeReport, settled: Set<string>): Block[] {
  const eq = (x: Block[], y: Block[]) => x.length === y.length && x.every((v, k) => key(v) === key(y[k]))
  if (eq(o, t)) return o
  // Both only added, here: yours, then theirs.
  if (!b.length) { rep.fromThem += t.length; return [...o, ...t] }
  const kb = new Set(b.map(key)), ko = new Set(o.map(key)), kt = new Set(t.map(key))
  // A block one removed and the other left as it was: removed.
  const t2 = t.filter(x => !(kb.has(key(x)) && !ko.has(key(x))))
  const o2 = o.filter(x => !(kb.has(key(x)) && !kt.has(key(x))))
  if (o2.length < o.length) rep.fromThem += o.length - o2.length
  const newO = o2.filter(x => !kb.has(key(x))), newT = t2.filter(x => !kb.has(key(x)))
  // A base block neither has any more: one changed it, the other removed or
  // changed it too - a real clash.
  const both = b.filter(x => !ko.has(key(x)) && !kt.has(key(x))).length
  if (!both && !newO.length) { rep.fromThem += newT.length; return t2 }
  if (!both && !newT.length) return o2
  if (eq(o2, t2)) return o2
  return trackedRun(o2, t2, ins, del, true, rep, settled)
}

// ---------- the project in a main .ktex ----------

type Json = Record<string, unknown>

function merge3Fields(b: Json | undefined, o: Json, t: Json): Json {
  const out: Json = { ...o }
  for (const k of new Set([...Object.keys(o), ...Object.keys(t)])) {
    const kb = key(b?.[k]), ko = key(o[k]), kt = key(t[k])
    if (ko === kb && kt !== kb) {
      if (t[k] === undefined) delete out[k]
      else out[k] = t[k]
    }
  }
  return out
}

// A project's documents and settings: a document either of you added is in,
// one removed (and not changed by the other) is out, each one's settings
// (ticked, numbering...) as whoever changed them left them.
export function mergeProjectJson(base: string | null, ours: string, theirs: string): string {
  if (ours === theirs || theirs === base) return ours
  if (ours === base) return theirs
  const b = base ? JSON.parse(base) as Json : null, o = JSON.parse(ours) as Json, t = JSON.parse(theirs) as Json
  const out = merge3Fields(b ?? undefined, o, t)
  const chap = (x: Json | null) => ((x?.chapters as Json[] | undefined) ?? [])
  const byPath = (l: Json[]) => new Map(l.map(c => [String(c.path), c]))
  const bm = byPath(chap(b)), om = byPath(chap(o)), tm = byPath(chap(t))
  const result: Json[] = []
  for (const c of chap(o)) {
    const p = String(c.path)
    const tc = tm.get(p), bc = bm.get(p)
    // Removed by them, not changed by you: out.
    if (!tc && bc && key(bc) === key(c)) continue
    result.push(tc ? merge3Fields(bc, c, tc) : c)
  }
  // Added by them: after the document it follows in theirs.
  chap(t).forEach((c, k) => {
    const p = String(c.path)
    if (om.has(p) || bm.has(p)) return
    const prev = k > 0 ? String(chap(t)[k - 1].path) : null
    const at = prev === null ? 0 : result.findIndex(r => String(r.path) === prev) + 1
    result.splice(at > 0 || prev === null ? at : result.length, 0, c)
  })
  out.chapters = result
  // Written as the app writes a project.
  return projectToJson(projectFromJson(JSON.stringify(out)))
}

// ---------- the .ktex container ----------

// A picture's identity: its bytes (FNV-1a and the length). The figures of
// a .ktex are numbered in the order the document shows them, so an added
// figure renumbers the ones after it: compared by number, every later
// figure would read as changed.
export function contentId(bytes: Uint8Array): string {
  let h = 0x811c9dc5
  for (let i = 0; i < bytes.length; i++) { h ^= bytes[i]; h = Math.imul(h, 0x01000193) >>> 0 }
  return `${h.toString(16).padStart(8, '0')}${bytes.length.toString(16)}`
}

interface Picture { ext: string; files: Record<string, Uint8Array> }

// A .ktex's document with its figures named by content ('kfig:<id>.png'),
// the pictures (with their drawing / flowchart siblings) put in `store`.
function byContent(files: Record<string, Uint8Array>, doc: Document, store: Map<string, Picture>): Document {
  const name = (p: string): string => {
    const data = files[p]
    if (!data) return p
    const dot = p.lastIndexOf('.')
    const stem = dot > p.lastIndexOf('/') ? p.slice(0, dot) : p
    const ext = dot > p.lastIndexOf('/') ? p.slice(dot) : ''
    const id = contentId(data)
    if (!store.has(id)) {
      const pic: Picture = { ext, files: {} }
      for (const [n, d] of Object.entries(files)) if (n.startsWith(stem + '.')) pic.files[n.slice(stem.length)] = d
      store.set(id, pic)
    }
    return `kfig:${id}${ext}`
  }
  const children = doc.children.map(b => {
    if (b.type !== 'Figure' || !b.path) return b
    return { ...b, path: name(b.path), ...(b.extra ? { extra: b.extra.map(e => ({ ...e, path: e.path ? name(e.path) : e.path })) } : {}) }
  })
  return makeDocument(children, doc.meta)
}

function unpack(bytes: Uint8Array): { doc: Document; files: Record<string, Uint8Array> } {
  const files = unzipSync(bytes)
  if (!('document.json' in files)) throw new Error('not a .ktex: no document.json')
  return { doc: fromJson(strFromU8(files['document.json'])), files }
}

const sameBytes = (a: Uint8Array | null | undefined, b: Uint8Array | null | undefined) =>
  !!a && !!b && a.length === b.length && a.every((v, i) => v === b[i])

// A BibTeX file's entries, by key, in order (the text before the first
// one kept with the first).
function bibEntries(text: string): [string, string][] {
  const out: [string, string][] = []
  const re = /@\w+\s*\{\s*([^,\s]+)\s*,/g
  const starts: [number, string][] = []
  for (let m = re.exec(text); m; m = re.exec(text)) starts.push([m.index, m[1]])
  starts.forEach(([at, k], i) => out.push([k, text.slice(i === 0 ? 0 : at, i + 1 < starts.length ? starts[i + 1][0] : text.length)]))
  return out
}

function mergeBib(base: Uint8Array | undefined, ours: Uint8Array | undefined, theirs: Uint8Array | undefined): Uint8Array | undefined {
  if (sameBytes(ours, theirs) || sameBytes(theirs, base)) return ours
  if (sameBytes(ours, base) || !ours) return theirs
  if (!theirs) return ours
  // Both changed the references: every entry of yours, then theirs' new ones.
  const mine = bibEntries(strFromU8(ours))
  const have = new Set(mine.map(([k]) => k))
  const extra = bibEntries(strFromU8(theirs)).filter(([k]) => !have.has(k)).map(([, t]) => t)
  return strToU8(strFromU8(ours).replace(/\s*$/, '\n') + extra.join(''))
}

// The three-way merge of a .ktex file (base null: made on both sides).
export function mergeKtex(base: Uint8Array | null, ours: Uint8Array, theirs: Uint8Array,
  opt: MergeOptions): { bytes: Uint8Array; doc: Document; report: MergeReport } {
  const store = new Map<string, Picture>()
  const b = base ? unpack(base) : null
  const o = unpack(ours), t = unpack(theirs)
  const bd = b ? byContent(b.files, b.doc, store) : null
  const od = byContent(o.files, o.doc, store), td = byContent(t.files, t.doc, store)
  const { doc, report } = mergeDocuments(bd, od, td, opt)
  // The pictures numbered again in the merged document's order.
  const files: Zippable = {}
  const named = new Map<string, string>()
  let n = 1
  const back = (p: string): string => {
    const m = /^kfig:([0-9a-f]+)(\.[^./]*)?$/.exec(p)
    if (!m) return p
    const done = named.get(m[1])
    if (done) return done
    const pic = store.get(m[1])
    if (!pic) return p
    const stem = `figures/figure_${String(n++).padStart(3, '0')}`
    for (const [ext, data] of Object.entries(pic.files)) files[stem + ext] = data
    named.set(m[1], stem + pic.ext)
    return stem + pic.ext
  }
  const out = makeDocument(doc.children.map(bl => {
    if (bl.type !== 'Figure' || !bl.path) return bl
    return { ...bl, path: back(bl.path), ...(bl.extra ? { extra: bl.extra.map(e => ({ ...e, path: e.path ? back(e.path) : e.path })) } : {}) }
  }), doc.meta)
  const proj = o.files['project.json'] || t.files['project.json']
  if (proj) {
    const pb = b?.files['project.json'], po = o.files['project.json'], pt = t.files['project.json']
    files['project.json'] = strToU8(po && pt ? mergeProjectJson(pb ? strFromU8(pb) : null, strFromU8(po), strFromU8(pt)) : strFromU8((po ?? pt)!))
  }
  files['manifest.json'] = o.files['manifest.json'] ?? strToU8(pyJson({ format: 'ktex', schema_version: 1, app: 'KherveTeX' }))
  files['document.json'] = strToU8(toJson(out))
  files['document.tex'] = strToU8(serializeDocument(out))
  const bib = mergeBib(b?.files['kherveref.bib'], o.files['kherveref.bib'], t.files['kherveref.bib'])
  if (bib) files['kherveref.bib'] = bib
  const readme = o.files['READ ME.txt'] ?? t.files['READ ME.txt']
  if (readme) files['READ ME.txt'] = readme
  return { bytes: zipSync(files, { level: 6 }), doc: out, report }
}

// What a merge did, for the person syncing: "" when nothing came in.
export function describeMerge(r: MergeReport, who: string): string {
  const parts: string[] = []
  const n = (k: number, one: string, many = one + 's') => `${k} ${k === 1 ? one : many}`
  if (r.fromThem) parts.push(`${n(r.fromThem, 'change')} from ${who} put in`)
  if (r.tracked) parts.push(`${n(r.tracked, 'edit')} of ${who}'s shown as tracked changes`)
  if (r.clashes) parts.push(`${n(r.clashes, 'paragraph')} you both changed: ${who}'s version is on yours as tracked changes (Accept takes it, Reject keeps yours)`)
  if (r.bothKept) parts.push(`${n(r.bothKept, 'figure, table or equation', 'figures, tables or equations')} you both changed: both versions kept, one after the other`)
  return parts.join('; ')
}
