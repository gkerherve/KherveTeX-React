// LaTeX the page view cannot draw itself (an algorithm2e listing, a TikZ
// picture, any package's environment), shown as the PDF prints it: after a
// compile each such block's piece of its page is cut out of the PDF and
// handed to the editor, which shows the picture in place of the code (the
// code comes back while the caret is in the block).
//
// Where a block was printed comes from SyncTeX (core/synctex.ts), which
// tectonic writes beside the PDF. No SyncTeX (the online engine): the
// blocks stay as code.
import { gunzipSync, strFromU8 } from 'fflate'
import { basename, dirname, join } from '../core/paths'
import { blockRegions, parseSynctex, type SyncData, type SyncRegion } from '../core/synctex.ts'
import { PT_PX } from '../editor/layout.ts'
import { pictureWanted, type RawPicture, type RawPictures } from '../editor/rawLook.ts'
import { platform } from '../platform/index.ts'
import { loadPdf } from '../preview/pdfjs.ts'

// Canvas pixels to a CSS pixel: sharp on a high-density screen and when
// the page is zoomed in.
const DENSITY = 2
// Room kept around a block, in points: ink may pass its box by a little
// (a rule's width, an accent).
const PAD = 1.5
// A picture is not worth a canvas larger than this (a poster's page).
const MAX_SIDE = 6000

const norm = (p: string) => p.replace(/\\/g, '/')

// The .tex files of the build folder SyncTeX names, the main one first.
function texInputs(data: SyncData, dir: string, main: string): [number, string][] {
  const out: [number, string][] = []
  const root = norm(dir).replace(/\/+$/, '').toLowerCase()
  for (const [tag, raw] of data.inputs) {
    let p = norm(raw)
    if (!/\.tex$/i.test(p)) continue
    if (!/^(?:\/|[A-Za-z]:\/)/.test(p)) p = norm(join(dir, p.replace(/^\.\//, '')))
    else if (!p.toLowerCase().startsWith(root + '/')) continue
    out.push([tag, p])
  }
  return out.sort((a, b) => Number(basename(b[1]) === main) - Number(basename(a[1]) === main))
}

let serial = 0
let live: string[] = []

// The pictures of `texts` (the document's LaTeX blocks, in order) in the
// PDF at `pdfPath`; null when there is nothing to go by. `cls`: the
// document class.
export async function rawPictures(pdfPath: string, pdf: Uint8Array, texts: readonly string[], cls: string): Promise<RawPictures | null> {
  const mine = ++serial
  const wanted = texts.map(t => pictureWanted(t, cls))
  if (!wanted.some(Boolean)) return new Map()
  const fs = platform()
  const synPath = pdfPath.replace(/\.pdf$/i, '.synctex.gz')
  if (!(await fs.exists(synPath).catch(() => false))) return null
  let data: SyncData
  try { data = parseSynctex(strFromU8(gunzipSync(await fs.readFile(synPath)))) } catch { return null }
  const dir = dirname(pdfPath)
  const keys = texts.map(t => t.replace(/\s+$/, ''))
  const regions: SyncRegion[][] = texts.map(() => [])
  for (const [tag, path] of texInputs(data, dir, basename(pdfPath).replace(/\.pdf$/i, '.tex'))) {
    if (regions.every((r, i) => !wanted[i] || r.length)) break
    let source: string
    try { source = new TextDecoder().decode(await fs.readFile(path)) } catch { continue }
    blockRegions(data, tag, source, keys).forEach((r, i) => { if (wanted[i] && !regions[i].length) regions[i] = r })
  }
  // A standalone figure is its whole page: TeX boxes it at the end, so no
  // line of it is named.
  if (cls === 'standalone' && data.pages.length === 1 && wanted.filter(Boolean).length === 1 && regions.every(r => !r.length)) {
    regions[wanted.indexOf(true)] = [{ page: 1, x0: PAD, y0: PAD, x1: Infinity, y1: Infinity, left: 0, above: null, below: null }]
  }
  const byPage = new Map<number, { block: number; piece: number; r: SyncRegion }[]>()
  regions.forEach((rs, block) => rs.forEach((r, piece) => {
    if (!byPage.has(r.page)) byPage.set(r.page, [])
    byPage.get(r.page)!.push({ block, piece, r })
  }))
  const pieces: RawPicture[][] = texts.map(() => [])
  const made: string[] = []
  if (byPage.size) {
    const { doc, destroy } = await loadPdf(pdf)
    try {
      for (const [pageNo, list] of [...byPage].sort((a, b) => a[0] - b[0])) {
        if (mine !== serial) break
        if (pageNo > doc.numPages) continue
        const page = await doc.getPage(pageNo)
        const base = page.getViewport({ scale: 1 })
        const scale = Math.min(PT_PX * DENSITY, MAX_SIDE / Math.max(base.width, base.height))
        const vp = page.getViewport({ scale })
        const canvas = document.createElement('canvas')
        canvas.width = Math.ceil(vp.width)
        canvas.height = Math.ceil(vp.height)
        await page.render({ canvas, viewport: vp, background: 'rgba(0,0,0,0)' }).promise
        for (const { block, piece, r } of list) {
          const x0 = Math.max(0, r.x0 - PAD), y0 = Math.max(0, r.y0 - PAD)
          const x1 = Math.min(base.width, r.x1 + PAD), y1 = Math.min(base.height, r.y1 + PAD)
          const w = Math.round((x1 - x0) * scale), h = Math.round((y1 - y0) * scale)
          if (w < 1 || h < 1) continue
          const cut = document.createElement('canvas')
          cut.width = w
          cut.height = h
          cut.getContext('2d')!.drawImage(canvas, Math.round(x0 * scale), Math.round(y0 * scale), w, h, 0, 0, w, h)
          const blob = await new Promise<Blob | null>(res => cut.toBlob(res, 'image/png'))
          if (!blob) continue
          const url = URL.createObjectURL(blob)
          made.push(url)
          pieces[block][piece] = {
            url, width: (x1 - x0) * PT_PX, height: (y1 - y0) * PT_PX,
            left: (r.left - (r.x0 - x0)) * PT_PX, pad: (r.y0 - y0) * PT_PX,
            above: r.above === null ? null : r.above * PT_PX, below: r.below === null ? null : r.below * PT_PX,
          }
        }
        canvas.width = canvas.height = 0
        // The window stays live between pages.
        await new Promise(res => setTimeout(res))
      }
    } finally { destroy() }
  }
  // A newer compile took over: its pictures are the ones to show.
  if (mine !== serial) { made.forEach(u => URL.revokeObjectURL(u)); return null }
  const out: RawPictures = new Map()
  keys.forEach((k, i) => {
    if (!wanted[i]) return
    if (!out.has(k)) out.set(k, [])
    out.get(k)!.push(pieces[i].filter(Boolean))
  })
  // The pictures shown until now are let go once these are on the page.
  const old = live
  live = made
  setTimeout(() => old.forEach(u => URL.revokeObjectURL(u)), 3000)
  return out
}
