// Where the same place is in the Visual page, the LaTeX and the PDF: the
// "Show in Visual / Code / PDF" jumps.
//
// The document's blocks are the common ground. Each block (a paragraph, a
// heading, a list...) is found in the LaTeX as the serializer writes it;
// inside a block the place is carried over by its words: the words of one
// view's text are matched to the other's (longest common run of words), so
// a caret after the third "the" of a paragraph lands after the third "the"
// of the other view, whatever LaTeX commands stand between the words.
import type { Block } from './model.ts'
import { serializeBlock, serializeInlines } from './serializer.ts'

// ---------- words ----------

export interface Word { key: string; start: number; end: number }

export const fold = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()

// The words of `text` (letters and digits), with where each stands.
export function words(text: string): Word[] {
  const out: Word[] = []
  for (const m of text.matchAll(/[\p{L}\p{N}]+/gu)) {
    out.push({ key: fold(m[0]), start: m.index!, end: m.index! + m[0].length })
  }
  return out
}

// The word holding `offset`, or the last before it (-1: none).
function wordAt(ws: Word[], offset: number): number {
  let k = -1
  for (let i = 0; i < ws.length; i++) {
    if (ws[i].start <= offset) k = i
    else break
  }
  return k
}

// Pairs [i, j]: word i of `a` is word j of `b`, the longest common run of
// words (dynamic programming; a greedy walk when the blocks are huge).
function matchWords(a: Word[], b: Word[]): Int32Array {
  const map = new Int32Array(a.length).fill(-1)
  const n = a.length, m = b.length
  if (!n || !m) return map
  if (n * m > 4_000_000) {
    let j = 0
    for (let i = 0; i < n && j < m; i++) {
      let k = j
      while (k < m && k < j + 40 && b[k].key !== a[i].key) k++
      if (k < m && b[k].key === a[i].key) { map[i] = k; j = k + 1 }
    }
    return map
  }
  const w = m + 1
  const dp = new Uint16Array((n + 1) * w)
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i * w + j] = a[i].key === b[j].key ? dp[(i + 1) * w + j + 1] + 1
        : Math.max(dp[(i + 1) * w + j], dp[i * w + j + 1])
    }
  }
  let i = 0, j = 0
  while (i < n && j < m) {
    if (a[i].key === b[j].key) { map[i] = j; i++; j++ }
    else if (dp[(i + 1) * w + j] >= dp[i * w + j + 1]) i++
    else j++
  }
  return map
}

// `offset` in text `from` carried to text `to`: the same word, the same
// letter in it.
export function mapOffset(from: string, to: string, offset: number): number {
  const a = words(from), b = words(to)
  if (!b.length) return 0
  const k = wordAt(a, offset)
  if (k < 0) return 0
  const map = matchWords(a, b)
  // The word itself, else the nearest matched word before it (and the
  // place just after that one).
  for (let i = k; i >= 0; i--) {
    const j = map[i]
    if (j < 0) continue
    if (i === k) return b[j].start + Math.min(Math.max(0, offset - a[k].start), b[j].end - b[j].start)
    return b[j].end
  }
  // Nothing matched before: the first matched word after it.
  for (let i = k + 1; i < a.length; i++) if (map[i] >= 0) return b[map[i]].start
  return 0
}

// Where the run of words `phrase` stands in `text` ([start, end] of the
// whole run), the occurrence nearest `near` when several do.
export function findPhrase(text: string, phrase: string[], near = 0): [number, number] | null {
  const want = phrase.map(fold).filter(Boolean)
  if (!want.length) return null
  const ws = words(text)
  let best: [number, number] | null = null
  for (let i = 0; i + want.length <= ws.length; i++) {
    let ok = true
    for (let k = 0; k < want.length && ok; k++) ok = ws[i + k].key === want[k]
    if (!ok) continue
    const hit: [number, number] = [ws[i].start, ws[i + want.length - 1].end]
    if (!best || Math.abs(hit[0] - near) < Math.abs(best[0] - near)) best = hit
  }
  return best
}

// The words around `offset` (up to `before` and `after` of them), and
// which of them holds the offset.
export function contextWords(text: string, offset: number, before = 3, after = 3): { words: string[]; index: number } {
  const ws = words(text)
  const k = wordAt(ws, offset)
  if (k < 0) return { words: ws.slice(0, after + 1).map(w => text.slice(w.start, w.end)), index: 0 }
  const from = Math.max(0, k - before)
  return { words: ws.slice(from, k + after + 1).map(w => text.slice(w.start, w.end)), index: k - from }
}

// Find the word at `index` of `phrase` in `text`, trying the whole phrase
// first, then shorter runs around that word (down to `minRun` words):
// [start, end] of that word.
export function findWordInContext(text: string, phrase: string[], index: number, near = 0, minRun = 1): [number, number] | null {
  if (!phrase.length) return null
  const tries: [number, number][] = []
  for (let span = phrase.length; span >= Math.min(minRun, phrase.length); span--) {
    // Runs of `span` words holding the word, most centred first.
    for (let lo = Math.max(0, index - span + 1); lo <= index && lo + span <= phrase.length; lo++) tries.push([lo, lo + span])
  }
  tries.sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]) || Math.abs(x[0] + x[1] - 2 * index) - Math.abs(y[0] + y[1] - 2 * index))
  for (const [lo, hi] of tries) {
    const hit = findPhrase(text, phrase.slice(lo, hi), near)
    if (!hit) continue
    // The run's words in the text: pick out the one asked for.
    const ws = words(text.slice(hit[0], hit[1]))
    const w = ws[index - lo]
    if (w) return [hit[0] + w.start, hit[0] + w.end]
  }
  return null
}

// The same search over a list of word keys (the PDF's words): where the
// word at `index` of `phrase` is, trying the whole phrase, then shorter
// runs around that word; the first place at or after `from` where `ok`
// accepts the word. -1: nowhere.
export function findInKeys(keys: readonly string[], phrase: readonly string[], index: number,
  ok: (i: number) => boolean = () => true, from = 0): number {
  const want = phrase.map(fold)
  if (!want.length || index < 0 || index >= want.length) return -1
  const runs: [number, number][] = []
  for (let span = want.length; span >= 1; span--) {
    for (let lo = Math.max(0, index - span + 1); lo <= index && lo + span <= want.length; lo++) runs.push([lo, lo + span])
  }
  runs.sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]) || Math.abs(x[0] + x[1] - 2 * index) - Math.abs(y[0] + y[1] - 2 * index))
  for (const [lo, hi] of runs) {
    // A single word says little: only a long one, or the only try left.
    if (hi - lo === 1 && want.length > 1 && want[index].length < 4) continue
    for (let i = from; i + (hi - lo) <= keys.length; i++) {
      let good = true
      for (let k = lo; k < hi && good; k++) good = keys[i + k - lo] === want[k]
      if (good && ok(i + index - lo)) return i + index - lo
    }
  }
  return -1
}

// Where the run `phrase` starts in `keys` at or after `from` (-1: nowhere).
export function findRun(keys: readonly string[], phrase: readonly string[], from = 0, ok: (i: number) => boolean = () => true): number {
  const want = phrase.map(fold)
  if (!want.length) return -1
  for (let i = from; i + want.length <= keys.length; i++) {
    let good = true
    for (let k = 0; k < want.length && good; k++) good = keys[i + k] === want[k]
    if (good && ok(i)) return i
  }
  return -1
}

// ---------- the text LaTeX prints ----------

// Commands whose braced arguments print nothing (or nothing of the text).
const SILENT_ARGS = new Set([
  'label', 'ref', 'eqref', 'pageref', 'autoref', 'cref', 'Cref', 'cite', 'citep', 'citet', 'citeauthor', 'citeyear',
  'nocite', 'includegraphics', 'begin', 'end', 'hspace', 'vspace', 'color', 'pagecolor', 'input', 'include',
  'usepackage', 'documentclass', 'bibliographystyle', 'bibliography', 'setlength', 'addtolength', 'setcounter',
  'addcontentsline', 'url', 'newcommand', 'renewcommand', 'kcomment', 'definecolor', 'rule', 'fontsize',
  'selectfont', 'fontfamily', 'thispagestyle', 'pagestyle', 'linespread', 'kTcell',
])
// Escaped characters that print as themselves.
const ESCAPED = new Set(['&', '%', '$', '#', '_', '{', '}'])

export interface Plain { text: string; at: number[] }

// The text `src[from, to)` prints, roughly, with the source offset of each
// character: commands, braces, comments and maths left out. Enough to
// match its words to the page's.
export function latexPlain(src: string, from = 0, to = src.length): Plain {
  let text = ''
  const at: number[] = []
  const put = (s: string, i: number) => { for (const c of s) { text += c; at.push(i) } }
  let i = from
  // Skip a balanced {...} or [...] starting at j; returns the index after it.
  const skipGroup = (j: number, open: string, close: string): number => {
    let depth = 0
    for (let k = j; k < to; k++) {
      const c = src[k]
      if (c === '\\') { k++; continue }
      if (c === open) depth++
      else if (c === close && --depth === 0) return k + 1
    }
    return to
  }
  while (i < to) {
    const c = src[i]
    if (c === '%') { while (i < to && src[i] !== '\n') i++; continue }
    if (c === '$') {
      // Maths: one placeholder (the page shows it as one object).
      const dbl = src[i + 1] === '$'
      let k = i + (dbl ? 2 : 1)
      while (k < to && !(src[k] === '$' && src[k - 1] !== '\\')) k++
      put(' ', i)
      i = Math.min(to, k + (dbl ? 2 : 1))
      continue
    }
    if (c === '\\') {
      const n = src[i + 1] ?? ''
      if (ESCAPED.has(n)) { put(n, i); i += 2; continue }
      if (n === '(' || n === '[') {
        const close = n === '(' ? '\\)' : '\\]'
        const k = src.indexOf(close, i + 2)
        put(' ', i)
        i = k < 0 || k >= to ? to : k + 2
        continue
      }
      if (!/[A-Za-z@]/.test(n)) { put(' ', i); i += 2; continue }
      let k = i + 1
      while (k < to && /[A-Za-z@]/.test(src[k])) k++
      const name = src.slice(i + 1, k)
      if (src[k] === '*') k++
      if (SILENT_ARGS.has(name)) {
        // Its options and arguments are not text.
        for (;;) {
          while (k < to && (src[k] === ' ')) k++
          if (src[k] === '[') k = skipGroup(k, '[', ']')
          else if (src[k] === '{') k = skipGroup(k, '{', '}')
          else break
        }
        put(' ', i)
      } else {
        // \textbf{...}, \section{...}: the argument is text; options are not.
        while (k < to && src[k] === '[') k = skipGroup(k, '[', ']')
        put(' ', i)
      }
      i = k
      continue
    }
    if (c === '{' || c === '}') { i++; continue }
    if (c === '~') { put(' ', i); i++; continue }
    put(c, i)
    i++
  }
  return { text, at }
}

// The source offset of plain-text index `k` (the end when past it).
export function sourceOffset(p: Plain, k: number, end: number): number {
  if (k < p.at.length) return p.at[Math.max(0, k)]
  return end
}

// The plain-text index of source offset `off`.
export function plainIndex(p: Plain, off: number): number {
  let lo = 0, hi = p.at.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (p.at[mid] < off) lo = mid + 1
    else hi = mid
  }
  return lo
}

// ---------- blocks in the LaTeX ----------

// The LaTeX of each block as it appears in the document's source. A
// theorem's paragraph is looked for by its text: the paragraphs of one
// theorem share one environment.
function blockVariants(b: Block): string[] {
  if (b.type === 'Theorem') return [serializeInlines(b.children)]
  const out: string[] = []
  const add = (opts: Parameters<typeof serializeBlock>[1]) => {
    try { const s = serializeBlock(b as never, opts).replace(/\s+$/, ''); if (s && !out.includes(s)) out.push(s) } catch { /* not this way */ }
  }
  add({})
  add({ hasChapters: true })
  add({ floatH: true })
  add({ breakTables: true })
  add({ hasChapters: true, floatH: true, breakTables: true })
  return out
}

// [start, end) of each block in `source`, in order; null where a block's
// place could not be told (it is then somewhere between its neighbours).
// Blocks the LaTeX holds in its preamble (\title{...}, \author{...}).
const HEAD = new Set(['Title', 'Author', 'Affiliation', 'Correspondence'])

export function locateBlocks(source: string, blocks: readonly (Block | null)[]): ([number, number] | null)[] {
  const out: ([number, number] | null)[] = []
  const body = Math.max(0, source.indexOf('\\begin{document}'))
  let cursor = body
  for (const b of blocks) {
    if (!b) { out.push(null); continue }
    if (HEAD.has(b.type)) {
      // By its words in the preamble: the lines they stand on.
      const own = 'children' in b ? serializeInlines(b.children as never) : ''
      const plain = latexPlain(source, 0, body)
      const first = words(latexPlain(own).text).slice(0, 6)
      const ownText = latexPlain(own).text
      let hit: [number, number] | null = null
      for (let n = first.length; n >= 1 && !hit; n--) {
        const f = findPhrase(plain.text, first.slice(0, n).map(w => ownText.slice(w.start, w.end)))
        if (!f) continue
        const a = sourceOffset(plain, f[0], body)
        const all = words(ownText), last = all[all.length - 1]
        const tail = last ? findPhrase(plain.text.slice(f[0]), [ownText.slice(last.start, last.end)]) : null
        const e = tail ? sourceOffset(plain, f[0] + tail[1] - 1, body) + 1 : a
        const ls = source.lastIndexOf('\n', a - 1) + 1
        let le = source.indexOf('\n', e)
        if (le < 0 || le > body) le = body
        hit = [ls, le]
      }
      out.push(hit)
      continue
    }
    let hit: [number, number] | null = null
    for (const v of blockVariants(b)) {
      const at = v ? source.indexOf(v, cursor) : -1
      if (at >= 0 && (!hit || at < hit[0])) hit = [at, at + v.length]
    }
    out.push(hit)
    if (hit) cursor = hit[1]
  }
  // A block not found as written (the class or the engine changed how it
  // is written): its first words, between the blocks around it.
  for (let i = 0; i < out.length; i++) {
    if (out[i] || !blocks[i]) continue
    const lo = i > 0 ? (out.slice(0, i).reverse().find(Boolean)?.[1] ?? 0) : Math.max(0, source.indexOf('\\begin{document}'))
    const hiIdx = out.findIndex((r, j) => j > i && !!r)
    const hi = hiIdx >= 0 ? out[hiIdx]![0] : source.length
    const plain = latexPlain(source, lo, hi)
    const own = latexPlain(blockVariants(blocks[i]!)[0] ?? '').text
    const first = words(own).slice(0, 6).map(w => own.slice(w.start, w.end))
    for (let n = first.length; n >= 2; n--) {
      const f = findPhrase(plain.text, first.slice(0, n))
      if (!f) continue
      // From the line it starts on to where the next block starts.
      let s = sourceOffset(plain, f[0], hi)
      s = source.lastIndexOf('\n', s - 1) + 1
      out[i] = [Math.max(lo, s), hi]
      // The one before ends where this starts.
      for (let j = i - 1; j >= 0; j--) if (out[j]) { if (out[j]![1] > out[i]![0]) out[j]![1] = out[i]![0]; break }
      break
    }
  }
  return out
}

// The block holding source offset `off` (the last one starting before it
// when it falls between blocks), or -1.
export function blockAtOffset(spans: readonly ([number, number] | null)[], off: number): number {
  let best = -1
  for (let i = 0; i < spans.length; i++) {
    const r = spans[i]
    if (!r) continue
    if (r[0] <= off) best = i
    if (r[0] <= off && off <= r[1]) return i
    if (r[0] > off) break
  }
  return best
}

// 1-based line of source offset `off`.
export function lineOf(source: string, off: number): number {
  let line = 1
  for (let i = 0; i < off && i < source.length; i++) if (source.charCodeAt(i) === 10) line++
  return line
}

// Source offset where 1-based line `line` starts.
export function lineStart(source: string, line: number): number {
  let at = 0
  for (let l = 1; l < line; l++) {
    const k = source.indexOf('\n', at)
    if (k < 0) return source.length
    at = k + 1
  }
  return at
}
