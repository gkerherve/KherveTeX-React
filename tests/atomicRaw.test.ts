// LaTeX blocks shown as one object (editor/atomicRaw.ts): page breaks,
// and a poster block removed whole from its title line or its brace.
import { describe, expect, it } from 'vitest'
import { schema } from '../src/editor/schema.ts'
import { atomicRange, isPageBreak, posterBlockRange } from '../src/editor/atomicRaw.ts'

const raw = (t: string) => schema.nodes.raw_latex.create(null, schema.text(t))
const para = (t: string) => schema.nodes.paragraph.create(null, t ? schema.text(t) : null)

describe('atomic LaTeX blocks', () => {
  it('knows a page break', () => {
    expect(isPageBreak(raw('\\newpage'))).toBe(true)
    expect(isPageBreak(raw(' \\clearpage '))).toBe(true)
    expect(isPageBreak(raw('\\newpag'))).toBe(false)
    expect(isPageBreak(para('\\newpage'))).toBe(false)
  })

  it('takes a poster block whole', () => {
    const doc = schema.nodes.doc.create(null, [para('before'), raw('\\block{A}{'), para('text'), para('more'), raw('}'), raw('\\block{B}{'), para('b'), raw('}')])
    const head = doc.child(0).nodeSize
    const end = head + doc.child(1).nodeSize + doc.child(2).nodeSize + doc.child(3).nodeSize + doc.child(4).nodeSize
    expect(posterBlockRange(doc, head)).toEqual({ from: head, to: end })
    // From its closing brace too.
    const foot = end - doc.child(4).nodeSize
    expect(atomicRange(doc, foot)).toEqual({ from: head, to: end })
    // Anything else: just itself.
    expect(atomicRange(doc, 0)).toEqual({ from: 0, to: head })
  })
})
