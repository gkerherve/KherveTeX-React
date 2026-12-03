// The Word export (core/docxExport.ts) writes a LaTeX block it cannot
// write itself - a TikZ drawing, one of kTeX's elements, a package's
// environment - as the PDF prints it: the picture the page shows for that
// block, cut from the last compiled PDF (app/rawPictures.ts). No compile
// yet, or no picture for it: the block's LaTeX, as before.
import { setBlockPictureSource, setDrawingRasterizer } from '../../core/docxExport'
import { editor } from '../../editor/controller'
import { PT_PX } from '../../editor/layout'
import { rawPicturesOf } from '../../editor/rawLook'

setBlockPictureSource(async latex => {
  const view = editor()?.view
  const pieces = view ? rawPicturesOf(view.state)?.get(latex)?.[0] : null
  if (!pieces?.length) return null
  return Promise.all(pieces.map(async p => ({
    png: new Uint8Array(await (await fetch(p.url)).arrayBuffer()),
    widthPt: p.width / PT_PX, heightPt: p.height / PT_PX, leftPt: Math.max(0, p.left) / PT_PX,
  })))
})

// One of kTeX's elements whose PDF picture is not known: its drawing (the
// shapes the page shows, as SVG) made a PNG at twice screen resolution.
setDrawingRasterizer(async (svg, widthCm, heightCm) => {
  const px = 96 / 2.54 * 2
  const w = Math.max(1, Math.round(widthCm * px)), h = Math.max(1, Math.round(heightCm * px))
  const img = new Image()
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(img, 0, 0, w, h)
  const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/png'))
  return blob ? new Uint8Array(await blob.arrayBuffer()) : null
})
