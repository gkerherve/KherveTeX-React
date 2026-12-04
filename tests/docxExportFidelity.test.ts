// The Word export writes what the PDF shows, not LaTeX: tracked changes
// as Word's, the Font group's marks, inline LaTeX by what it prints, the
// contents and lists as Word fields, LaTeX blocks by their picture,
// numbered theorems, lists counted from 1, the page number.
import { strFromU8, unzipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { DOMParser } from '@xmldom/xmldom'
import { exportDocx, type DocxOptions } from '../src/core/docxExport.ts'
import * as M from '../src/core/model.ts'
import { declareLine } from '../src/core/abbreviations.ts'
import { defaultWidgetText, widgetText } from '../src/core/widgets.ts'
import { OFFICE_DEFAULTS } from '../src/core/office.ts'
import { memFs } from './docxMemFs.ts'

// A 1x1 PNG.
const PNG = new Uint8Array(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'))

async function parts(doc: M.Document, opts: DocxOptions = {}, files: Record<string, Uint8Array> = {}) {
  const z = unzipSync(await exportDocx(doc, '', memFs(files), null, opts))
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(z)) if (/\.(xml|rels)$/.test(k)) out[k] = strFromU8(v)
  // Every part is well-formed XML.
  for (const [k, xml] of Object.entries(out)) {
    let bad = ''
    new DOMParser({ onError: (_l: string, msg: string) => { bad = `${k}: ${msg}` } }).parseFromString(xml, 'text/xml')
    expect(bad).toBe('')
  }
  return out
}

describe('the Word export, as the PDF shows it', () => {
  it('tracked changes are Word\'s, signed with their author and time', async () => {
    const d = (await parts(M.document([M.paragraph([M.text('kept '), M.text('new', ['ins:Ann%20Lee|2026-11-30T10:00:00']),
      M.text('old', ['del:Ann%20Lee|2026-11-30T10:00:00'])])])))['word/document.xml']
    expect(d).toMatch(/<w:ins w:id="\d+" w:author="Ann Lee" w:date="2026-11-30T\d\d:00:00Z"><w:r><w:t>new<\/w:t><\/w:r><\/w:ins>/)
    expect(d).toMatch(/<w:del w:id="\d+" w:author="Ann Lee"[^>]*><w:r><w:delText>old<\/w:delText><\/w:r><\/w:del>/)
  })

  it('the Font group: colour, size, font, underline style', async () => {
    const d = (await parts(M.document([M.paragraph([M.text('x', ['color:#c00000', 'size:14', 'font:Georgia', 'uline:double'])])])))['word/document.xml']
    expect(d).toContain('<w:rFonts w:ascii="Georgia" w:hAnsi="Georgia"/>')
    expect(d).toContain('<w:color w:val="C00000"/>')
    expect(d).toContain('<w:sz w:val="28"/>')
    expect(d).toContain('<w:u w:val="double"/>')
  })

  it('inline LaTeX by what it prints: an abbreviation in full the first time, a symbol', async () => {
    const meta = M.docMeta()
    meta.preamble_extras = declareLine({ key: 'xps', short: 'XPS', long: 'X-ray photoelectron spectroscopy' })
    const d = (await parts(M.document([M.paragraph([M.inlineRaw('\\ac{xps}'), M.text(' then '), M.inlineRaw('\\ac{xps}'),
      M.text(' '), M.inlineRaw('\\LaTeX')])], meta)))['word/document.xml']
    expect(d).toContain('X-ray photoelectron spectroscopy (XPS)')
    expect(d).toMatch(/then <\/w:t><\/w:r><w:r><w:t>XPS<\/w:t>/)
    expect(d).toContain('<w:t>LaTeX</w:t>')
    expect(d).not.toContain('\\ac{')
  })

  it('a margin note is a Word comment in the margin', async () => {
    const p = await parts(M.document([M.paragraph([M.text('See here'), M.inlineRaw('\\kMarginNote[1F6FB5]{plain}{Measured at \\textbf{300 K}}')])]))
    expect(p['word/comments.xml']).toMatch(/w:author="Margin note"[^]*Measured at 300 K/)
    expect(p['word/document.xml']).not.toContain('kMarginNote')
  })

  it('a table of contents and a list of figures are Word fields; settings print nothing; a page break is Word\'s', async () => {
    const d = (await parts(M.document([M.rawLatex('\\tableofcontents'), M.rawLatex('\\listoffigures'), M.rawLatex('\\medskip\n\\noindent'),
      M.rawLatex('\\newpage'), M.section(1, [M.text('Intro')])])))['word/document.xml']
    expect(d).toContain('TOC \\o "1-3" \\h \\z \\u')
    expect(d).toContain('TOC \\h \\z \\c "Figure"')
    expect(d).toContain('w:fldCharType="begin" w:dirty="true"')
    expect(d).toContain('<w:br w:type="page"/>')
    expect(d).not.toMatch(/medskip|noindent|tableofcontents/)
  })

  it('code as code lines; another LaTeX block as the PDF\'s picture of it', async () => {
    const tikz = '\\begin{tikzpicture}\\draw (0,0) -- (1,1);\\end{tikzpicture}'
    const p = await parts(M.document([M.rawLatex('\\begin{lstlisting}\nprint(1)\nx = 2\n\\end{lstlisting}'), M.rawLatex(tikz)]),
      { blockPicture: t => (t === tikz ? [{ png: PNG, widthPt: 144, heightPt: 72, leftPt: 0 }] : null) })
    const d = p['word/document.xml']
    expect(d).toMatch(/Courier New[^]*?<w:t>print\(1\)<\/w:t>/)
    expect(d).not.toContain('lstlisting')
    expect(d).not.toContain('tikzpicture')
    // 2 inches wide.
    expect(d).toContain('<wp:extent cx="1828800"')
  })

  it('theorems carry their numbers, as LaTeX numbers them within the section', async () => {
    const d = (await parts(M.document([M.section(1, [M.text('A')]), M.theorem('theorem', 'Main', [M.text('t')]),
      M.theorem('lemma', '', [M.text('l')]), M.theorem('proof', '', [M.text('p')]), M.section(1, [M.text('B')]),
      M.theorem('theorem', '', [M.text('u')])])))['word/document.xml']
    expect(d).toContain('Theorem 1.1 (Main). ')
    expect(d).toContain('Lemma 1.2. ')
    expect(d).toContain('Proof. ')
    expect(d).toContain('Theorem 2.1. ')
  })

  it('each numbered list counts from 1; nested items in Word\'s level styles', async () => {
    const list = (items: M.ListItem[]) => ({ ...M.list(true, items) })
    const p = await parts(M.document([list([M.listItem([M.text('a')]), M.listItem([M.text('b')], 1)]),
      M.paragraph([M.text('between')]), list([M.listItem([M.text('c')])])]))
    expect(p['word/document.xml']).toContain('<w:pStyle w:val="ListNumber2"/>')
    expect(p['word/document.xml']).toMatch(/<w:numPr><w:ilvl w:val="0"\/><w:numId w:val="100"\/><\/w:numPr>/)
    expect(p['word/numbering.xml']).toMatch(/<w:num w:numId="100"><w:abstractNumId w:val="\d+"\/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"\/>/)
  })

  it('a figure as wide as the document says; the page number at the foot', async () => {
    const meta = M.docMeta({ margin_left_cm: 2.5, margin_right_cm: 2.5 })
    const p = await parts(M.document([M.figure({ path: 'a.png', caption: 'A', label: null, width: '0.5\\textwidth' })], meta), {}, { 'a.png': PNG })
    // A4 (21 cm) less 5 cm of margins: 16 cm, half of it 8 cm.
    expect(p['word/document.xml']).toMatch(/<wp:extent cx="(28[789]\d{4})"/)
    expect(p['word/footer1.xml']).toContain('w:instr=" PAGE "')
    expect(p['word/document.xml']).toMatch(/<w:sectPr[^>]*><w:footerReference w:type="default" r:id="rId\d+"\/>/)
  })

  it('kTeX\'s elements without a PDF picture: tables as Word tables, drawings as pictures, lists as text - never LaTeX', async () => {
    const doc = M.document([M.rawLatex(defaultWidgetText('invoice')), M.rawLatex(defaultWidgetText('chart')), M.rawLatex(defaultWidgetText('checklist'))])
    const d = (await parts(doc, { drawingPng: async () => PNG }))['word/document.xml']
    expect(d).toContain('<w:tbl>')
    expect(d).toContain('<w:drawing>')
    expect(d).toContain('☑')
    expect(d).not.toMatch(/\\(?:begin|draw|node|definecolor)/)
    // No way to make a picture: the element's name, not its code.
    const plain = (await parts(M.document([M.rawLatex(defaultWidgetText('chart'))])))['word/document.xml']
    expect(plain).toContain('[Chart]')
  })

  it('an attendance sheet: its boxes are Word checkboxes, ticked as on the page; A and L in colour', async () => {
    const data = structuredClone(OFFICE_DEFAULTS.attendance)
    data.rows = [['Ali Khan', '✓', 'A', 'L'], ['Bea Jones']]
    const d = (await parts(M.document([M.rawLatex(widgetText('attendance', data))])))['word/document.xml']
    expect(d).toMatch(/<w:document [^>]*xmlns:w14="http:\/\/schemas.microsoft.com\/office\/word\/2010\/wordml"/)
    expect(d).toContain('<w14:checkbox><w14:checked w14:val="1"/>')
    expect(d).toContain('<w14:checkbox><w14:checked w14:val="0"/>')
    expect(d).toMatch(/<w:color w:val="C62828"\/><\/w:rPr><w:t>A<\/w:t>/)
    expect(d).toMatch(/<w:color w:val="E65100"\/><\/w:rPr><w:t>L<\/w:t>/)
    expect(d).toContain('Attendance - CHEM2041 labs')
    expect(d).toContain('<w:tblLayout w:type="fixed"/>')
  })

  it('a daily journal: lines to write on are borders, not underscores', async () => {
    const d = (await parts(M.document([M.rawLatex(defaultWidgetText('dayjournal'))])))['word/document.xml']
    expect(d).not.toMatch(/_{8,}/)
    expect(d).toContain('<w:pBdr><w:bottom w:val="single"')
    expect(d).toContain('<w14:checkbox>')
  })

  it('a rota: the shift codes keep their colours', async () => {
    const d = (await parts(M.document([M.rawLatex(defaultWidgetText('rota'))])))['word/document.xml']
    const colours = new Set([...d.matchAll(/<w:color w:val="([0-9A-F]{6})"\/><\/w:rPr><w:t>[A-Z-]{1,2}<\/w:t>/g)].map(m => m[1]))
    expect(colours.size).toBeGreaterThan(1)
  })

  it('a purchase order: title, details left and right, header shaded, totals ruled, a line to sign on', async () => {
    const d = (await parts(M.document([M.rawLatex(defaultWidgetText('purchase'))])))['word/document.xml']
    expect(d).toMatch(/<w:t>Purchase order PO-[^<]*<\/w:t>/)
    expect(d).toContain('Northgate Office Supplies Ltd')
    expect(d).toContain('<w:jc w:val="right"/>')
    expect(d).toContain('<w:tblHeader w:val="true"/>')
    expect(d).toMatch(/<w:shd w:val="clear" w:color="auto" w:fill="[0-9A-F]{6}"\/>/)
    expect(d).toMatch(/<w:t[^>]*>Total[^<]*<\/w:t>/)
    expect(d).toContain('<w:tab w:val="left" w:leader="underscore"')
    expect(d).not.toMatch(/_{5,}/)
  })
})
