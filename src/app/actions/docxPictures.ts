// The Word export (core/docxExport.ts) writes a LaTeX block it cannot
// write itself - a TikZ drawing, one of kTeX's elements, a package's
// environment - as the PDF prints it: the picture the page shows for that
// block, cut from the last compiled PDF (app/rawPictures.ts). No compile
// yet, or no picture for it: the block's LaTeX, as before.
import { setBlockPictureSource } from '../../core/docxExport'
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
