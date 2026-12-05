// "Show in Visual / Code / PDF": the same place in another view, exactly.
//
// The Visual page, the Code view and the PDF meet at the document's
// blocks: a block is found in the LaTeX as the serializer writes it
// (core/sourceMap.ts), and in the PDF by SyncTeX (core/synctex.ts: which
// lines of the .tex set which boxes of which page). Inside a block the
// place is carried by its words, so the jump lands on the very word (or
// the very selection), not just the paragraph.
//
// The view jumped to is shown first (the tab switched, the PDF panel
// brought back), then the place is selected there, centred and flashed.
// Without SyncTeX (the online engine, Typst) the PDF side searches the
// block's words in the whole PDF.
import { gunzipSync, strFromU8 } from 'fflate'
import type { Block } from '../core/model.ts'
import {
  blockAtOffset, contextWords, findWordInContext, latexPlain, lineOf, lineStart, locateBlocks, mapOffset,
  plainIndex, sourceOffset, words,
} from '../core/sourceMap.ts'
import { lineAt, mainTag, parseSynctex, regionsOf, type SyncData } from '../core/synctex.ts'
import { codeViewApi } from '../codeview/codeViewApi.ts'
import { pdfApi, type PdfHit, type PdfPlace } from '../preview/PdfView.tsx'
import { setCommandChecked } from '../ui/commands.ts'
import { compileUi } from './compile.ts'
import { editorApi } from './editorApi.ts'
import { appStore, isWritingTab } from './store.ts'
import { platform } from '../platform/index.ts'

// A place in the Visual page: block index and offsets in its text.
interface Place { block: number; from: number; to: number }

const frame = () => new Promise<void>(r => requestAnimationFrame(() => r()))
async function until<T>(get: () => T | null | undefined, frames = 60): Promise<T | null> {
  for (let i = 0; i < frames; i++) {
    const v = get()
    if (v) return v
    await frame()
  }
  return get() ?? null
}

// The page's blocks (pending edits handed to the store first).
function pageBlocks(): { blocks: (Block | null)[]; texts: string[] } | null {
  const ed = editorApi()
  if (!ed?.syncBlocks) return null
  ed.flush?.()
  return ed.syncBlocks()
}

// ---------- LaTeX <-> page ----------

// The page place of source range [a, b) of `src`.
function placeOfSource(src: string, a: number, b: number, blocks: (Block | null)[], texts: string[]): Place | null {
  const spans = locateBlocks(src, blocks)
  const i = blockAtOffset(spans, a)
  if (i < 0) return null
  const span = spans[i]!
  const plain = latexPlain(src, span[0], span[1])
  const from = mapOffset(plain.text, texts[i], plainIndex(plain, a))
  const to = b > a ? (b >= span[1] ? texts[i].length : mapOffset(plain.text, texts[i], plainIndex(plain, b))) : from
  return { block: i, from, to: Math.max(from, to) }
}

// The source range of a page place in `src` (null: its block is not in it).
function sourceOfPlace(src: string, p: Place, blocks: (Block | null)[], texts: string[]): [number, number] | null {
  const spans = locateBlocks(src, blocks)
  const span = spans[p.block]
  if (!span) return null
  const plain = latexPlain(src, span[0], span[1])
  const text = texts[p.block]
  const a = sourceOffset(plain, mapOffset(text, plain.text, p.from), span[1])
  if (p.to <= p.from) return [a, a]
  const kb = mapOffset(text, plain.text, p.to)
  return [a, Math.max(a, sourceOffset(plain, kb, span[1]))]
}

// ---------- the switches ----------

async function showVisual(): Promise<boolean> {
  if (!isWritingTab(appStore().get().tab)) appStore().set({ tab: 'visual' })
  // The page is laid out again once shown: wait for it.
  await frame(); await frame()
  return !!editorApi()
}

async function showCode() {
  if (appStore().get().tab !== 'code') appStore().set({ tab: 'code' })
  return until(() => codeViewApi())
}

async function showPdf() {
  const st = appStore().get()
  // _show_side_tab: bring the side panel back if the PDF is hidden.
  if (st.layout !== 'side' && st.layout !== 'window') {
    appStore().set({ layout: 'side', autoCompile: true })
    setCommandChecked('side_by_side', true)
  }
  let api = await until(() => pdfApi(), 30)
  if (!api && appStore().get().layout === 'window') {
    // The PDF in its own window answers no jumps: show it beside.
    appStore().set({ layout: 'side' })
    setCommandChecked('side_by_side', true)
    api = await until(() => pdfApi(), 30)
  }
  // The pages are measured once the PDF is read.
  return until(() => (api && api.pageCount() > 0 ? api : null), 60)
}

// ---------- SyncTeX ----------

interface Sync { data: SyncData; tag: number; source: string }
let syncCache: { key: string; sync: Sync | null } | null = null

// The last compile's SyncTeX and .tex (null: none, as from the online
// engine or Typst).
async function loadSync(): Promise<Sync | null> {
  const pdfPath = compileUi().pdfPath
  if (!pdfPath || compileUi().engine === 'typst') return null
  const key = `${pdfPath}|${appStore().get().compile.serial}`
  if (syncCache?.key === key) return syncCache.sync
  let sync: Sync | null = null
  try {
    const fs = platform()
    const synPath = pdfPath.replace(/\.pdf$/i, '.synctex.gz')
    const texPath = pdfPath.replace(/\.pdf$/i, '.tex')
    if (await fs.exists(synPath)) {
      const data = parseSynctex(strFromU8(gunzipSync(await fs.readFile(synPath))))
      const source = new TextDecoder().decode(await fs.readFile(texPath))
      const tag = mainTag(data, texPath)
      if (tag !== undefined) sync = { data, tag, source }
    }
  } catch { sync = null }
  syncCache = { key, sync }
  return sync
}

// ---------- to the PDF ----------

async function placeToPdf(p: Place, texts: string[], blocks: (Block | null)[]): Promise<boolean> {
  const text = texts[p.block] ?? ''
  const ctx = contextWords(text, p.from, 4, 4)
  const sel = p.to > p.from ? words(text.slice(p.from, p.to)).map(w => text.slice(p.from + w.start, p.from + w.end)) : []
  const ws = words(text)
  const place: PdfPlace = {
    words: ctx.words, index: ctx.index, selection: sel,
    anchor: ws.slice(0, 6).map(w => text.slice(w.start, w.end)),
    regions: [],
  }
  const sync = await loadSync()
  if (sync) {
    const spans = locateBlocks(sync.source, blocks)
    const span = spans[p.block]
    if (span) {
      // TeX tags a paragraph's lines with the line it ends on: the blank
      // line after it, the next \item, the next block's first line or
      // \end{document}. So a block runs to the line before the next one.
      const l0 = lineOf(sync.source, span[0])
      const next = spans.slice(p.block + 1).find(r => !!r && r[0] > span[1])
      const end = sync.source.indexOf('\\end{document}', span[1])
      const l1 = next ? Math.max(l0, lineOf(sync.source, next[0]) - 1)
        : end >= 0 ? lineOf(sync.source, end) : lineOf(sync.source, span[1])
      // The caret's own line first (an item of a list, a row of a table:
      // set when the next one starts), then the whole block.
      const at = sourceOfPlace(sync.source, p, blocks, texts)
      if (at) {
        const l = lineOf(sync.source, at[0])
        const own = regionsOf(sync.data, sync.tag, l, Math.min(l1, Math.max(l, lineOf(sync.source, at[1])) + 1))
        place.lineRegions = own.map(r => ({ page: r.page, x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 }))
      }
      place.regions = regionsOf(sync.data, sync.tag, l0, l1)
        .map(r => ({ page: r.page, x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 }))
    }
  }
  const api = await showPdf()
  if (!api) return false
  return api.showPlace(place)
}

// ---------- from the PDF ----------

// The page block a PDF point was set from (SyncTeX), or -1.
async function blockOfPdfHit(hit: PdfHit, blocks: (Block | null)[]): Promise<number> {
  const sync = await loadSync()
  if (!sync) return -1
  const line = lineAt(sync.data, sync.tag, hit.page, hit.x, hit.y)
  if (line === null) return -1
  return blockAtOffset(locateBlocks(sync.source, blocks), lineStart(sync.source, line))
}

// The clicked word in the page's text: in block `near` (and the blocks
// beside it) when SyncTeX named one, else anywhere.
function findHitIn(texts: string[], hit: PdfHit, near: number): Place | null {
  const order: number[] = []
  if (near >= 0) for (const d of [0, 1, -1, 2, -2]) if (near + d >= 0 && near + d < texts.length) order.push(near + d)
  for (let i = 0; i < texts.length; i++) if (!order.includes(i)) order.push(i)
  // Three words or more anywhere (nearest blocks first); fewer only in
  // the block SyncTeX named and its neighbours.
  for (const i of order) {
    const r = findWordInContext(texts[i], hit.words, hit.index, 0, 3)
    if (r) return { block: i, from: r[0], to: r[0] }
  }
  for (const i of order.slice(0, near >= 0 ? 5 : texts.length)) {
    const r = findWordInContext(texts[i], hit.words, hit.index)
    if (r) return { block: i, from: r[0], to: r[0] }
  }
  return near >= 0 ? { block: near, from: 0, to: 0 } : null
}

// ---------- the six jumps ----------

export async function codeToVisual(src: string, a: number, b: number): Promise<void> {
  const pb = pageBlocks()
  const p = pb ? placeOfSource(src, a, b, pb.blocks, pb.texts) : null
  if (!(await showVisual())) return
  if (p && editorApi()?.revealSync?.(p.block, p.from, p.to)) return
  // In the preamble, or a block not found: the caret line's words.
  const s = codeViewApi()?.cursorSnippet()
  if (s) editorApi()?.revealText(s)
}

export async function codeToPdf(src: string, a: number, b: number): Promise<void> {
  const pb = pageBlocks()
  const p = pb ? placeOfSource(src, a, b, pb.blocks, pb.texts) : null
  if (p && pb) { await placeToPdf(p, pb.texts, pb.blocks); return }
  // Not in a block (the preamble, \maketitle...): the line's own boxes.
  const sync = await loadSync()
  const api = await showPdf()
  if (!api) return
  const line = src.slice(src.lastIndexOf('\n', a - 1) + 1, (src.indexOf('\n', a) + 1 || src.length + 1) - 1)
  const plain = latexPlain(line).text
  const ctx = contextWords(plain, 0, 0, 6)
  const place: PdfPlace = { words: ctx.words, index: 0, selection: [], anchor: [], regions: [] }
  if (sync && sync.source === src) {
    const l = lineOf(src, a)
    place.regions = regionsOf(sync.data, sync.tag, l, l).map(r => ({ page: r.page, x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 }))
  }
  api.showPlace(place)
}

export async function visualToCode(): Promise<void> {
  const pb = pageBlocks()
  const p = editorApi()?.syncSelection?.() ?? null
  const api = await showCode()
  if (!api || !pb || !p) return
  const src = api.text()
  const r = sourceOfPlace(src, p, pb.blocks, pb.texts)
  if (r) { api.revealRange(r[0], r[1]); return }
  const text = pb.texts[p.block] ?? ''
  const ctx = contextWords(text, p.from)
  const body = Math.max(0, src.indexOf('\\begin{document}'))
  const plain = latexPlain(src, body)
  const hit = findWordInContext(plain.text, ctx.words, ctx.index)
  if (hit) api.revealRange(sourceOffset(plain, hit[0], src.length), sourceOffset(plain, hit[0], src.length))
}

export async function visualToPdf(): Promise<void> {
  const pb = pageBlocks()
  const p = editorApi()?.syncSelection?.() ?? null
  if (!pb || !p) return
  await placeToPdf(p, pb.texts, pb.blocks)
}

export async function pdfToVisual(hit: PdfHit): Promise<void> {
  const pb = pageBlocks()
  const near = pb ? await blockOfPdfHit(hit, pb.blocks) : -1
  const p = pb ? findHitIn(pb.texts, hit, near) : null
  if (!(await showVisual())) return
  if (p && editorApi()?.revealSync?.(p.block, p.from, p.to)) return
  if (hit.line) editorApi()?.revealText(hit.line)
}

export async function pdfToCode(hit: PdfHit): Promise<void> {
  const pb = pageBlocks()
  const near = pb ? await blockOfPdfHit(hit, pb.blocks) : -1
  const p = pb ? findHitIn(pb.texts, hit, near) : null
  const api = await showCode()
  if (!api) return
  const src = api.text()
  if (p && pb) {
    const r = sourceOfPlace(src, p, pb.blocks, pb.texts)
    if (r) { api.revealRange(r[0], r[1]); return }
  }
  // Not a block's text (a title the class prints, the preamble's words):
  // the words in the LaTeX.
  const plain = latexPlain(src)
  const r = findWordInContext(plain.text, hit.words, hit.index)
  if (r) { const at = sourceOffset(plain, r[0], src.length); api.revealRange(at, at); return }
  if (hit.line) api.scrollToSnippet(hit.line)
}
