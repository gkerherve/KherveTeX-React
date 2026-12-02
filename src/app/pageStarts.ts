// Where each compiled PDF page starts, by SyncTeX (core/synctex.ts
// pageStarts): the document block each page's first line comes from and
// how far into it. The page view then looks for a page's first words in
// that block only; and where LaTeX printed each figure. No SyncTeX (the online engine), or a document the PDF
// is no longer of: null, and the words alone decide.
import { gunzipSync, strFromU8 } from 'fflate'
import { basename, dirname } from '../core/paths'
import type { Document } from '../core/model'
import { serializeBlock } from '../core/serializer'
import { floatPlaces, pageStarts, parseSynctex, type FloatPlace, type PageStart } from '../core/synctex.ts'
import { platform } from '../platform/index.ts'

export async function pdfPageStarts(pdfPath: string, doc: Document): Promise<{ starts: (PageStart | null)[]; floats: (FloatPlace | null)[] } | null> {
  const fs = platform()
  const synPath = pdfPath.replace(/\.pdf$/i, '.synctex.gz')
  const texPath = pdfPath.replace(/\.pdf$/i, '.tex')
  if (!(await fs.exists(synPath).catch(() => false))) return null
  const data = parseSynctex(strFromU8(gunzipSync(await fs.readFile(synPath))))
  const source = new TextDecoder().decode(await fs.readFile(texPath))
  const main = basename(texPath).toLowerCase()
  const dir = dirname(texPath).replace(/\\/g, '/').toLowerCase()
  const tag = [...data.inputs].find(([, p]) => {
    const q = p.replace(/\\/g, '/').toLowerCase()
    return q.endsWith('/' + main) || q === main || q === `./${main}` || q === `${dir}/${main}`
  })?.[0]
  if (tag === undefined) return null
  const blocks = doc.children.map(b => { try { return serializeBlock(b as never) } catch { return '' } })
  const isFloat = doc.children.map(b => b.type === 'Figure')
  return { starts: pageStarts(data, tag, source, blocks, isFloat), floats: floatPlaces(data, tag, source, blocks, isFloat) }
}
