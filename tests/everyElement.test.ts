// What the installers' TeX bundle is checked with (compiler.ts
// bundleDocuments: warmed by scripts/warm_extra.mjs, compiled offline by
// scripts/smoke_test.mjs): every element and inline element, and the
// clashes compiling them all together found.
import { describe, expect, it } from 'vitest'
import * as M from '../src/core/model.ts'
import { bundleDocuments, everyElementDocument, includegraphicsTargets, inlineElementsDocument, rewriteIncludegraphics, stripImages } from '../src/core/compiler.ts'
import { serializeDocument } from '../src/core/serializer.ts'
import { DEFAULTS, defaultWidgetText, widgetLatex } from '../src/core/widgets.ts'
import { TEMPLATE_CHOICES } from '../src/ui/ribbonModel.ts'

describe('the bundle\'s documents', () => {
  it('hold every element, inline element and picture option', () => {
    const names = bundleDocuments(TEMPLATE_CHOICES).map(([n]) => n)
    expect(names).toContain('every element')
    expect(names).toContain('inline elements')
    const every = everyElementDocument()
    for (const k of Object.keys(DEFAULTS)) expect(every).toContain(`% kTeX ${k} `)
    expect(every).toContain('\\usepackage{adjustbox}')
    // The picture is absent: its box, not a file the compile cannot find.
    expect(every).not.toContain('{picture.png}')
    const inline = inlineElementsDocument()
    for (const s of ['\\keys{', '\\menu{', '\\directory{', '\\kIcon', '\\kMarginNote', '\\lettrine']) expect(inline).toContain(s)
  })
})

describe('a cropped or turned picture (\\adjincludegraphics)', () => {
  const tex = '\\adjincludegraphics[trim={{0.1\\width} 0 0 0},clip,width=0.5\\textwidth]{figs/a.png}'
  it('has its path resolved, or a box when it is missing, as \\includegraphics', () => {
    expect(rewriteIncludegraphics(tex, '/doc', p => p === '/doc/figs/a.png')).toBe('\\adjincludegraphics[trim={{0.1\\width} 0 0 0},clip,width=0.5\\textwidth]{/doc/figs/a.png}')
    expect(rewriteIncludegraphics(tex, '/doc', () => false)).toContain('[missing image: figs/a.png]')
    expect(includegraphicsTargets(tex, '/doc')).toEqual(['/doc/figs/a.png'])
    expect(stripImages(tex)).not.toContain('adjincludegraphics')
  })
})

describe('elements together', () => {
  it('hyperref after a Poem\'s verse when a Fillable Form loads it', () => {
    const doc = M.document([M.rawLatex(defaultWidgetText('formfields')), M.rawLatex(defaultWidgetText('poem'))])
    const tex = serializeDocument(doc)
    expect(tex.indexOf('\\usepackage{verse}')).toBeLessThan(tex.indexOf('\\usepackage{hyperref}'))
  })
  it('a quantum circuit leaves \\ctrl to Menu & Keys', () => {
    expect(widgetLatex('quantum', DEFAULTS.quantum)).not.toContain('\\ctrl{')
    expect(widgetLatex('quantum', DEFAULTS.quantum)).toContain('\\control{}')
  })
})
