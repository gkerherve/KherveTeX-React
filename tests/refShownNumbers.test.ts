// A reference shows the number its target has on the page: the editor
// gives the resolver the page view's numbers (a report's chapters, a
// project's chapter), which win over the document's own count.
import { describe, expect, it } from 'vitest'
import * as M from '../src/core/model.ts'
import { ReferenceResolver } from '../src/core/references.ts'

describe('reference numbers', () => {
  const doc = M.document([
    M.section(1, [M.text('Methods')]),
    M.mathBlock('E = mc^2', true, 'eq:e'),
  ] as M.Block[], M.docMeta({ documentclass: 'report' }))

  it("the document's own count when the page view has said nothing", () => {
    const r = new ReferenceResolver(doc)
    expect(r.refText('eq:e', 'eqref')).toBe('(1)')
  })

  it("the page view's number when it has one (2.3 in the second chapter)", () => {
    const r = new ReferenceResolver(doc)
    r.shown = new Map([['eq:e', '2.3']])
    expect(r.refText('eq:e', 'eqref')).toBe('(2.3)')
    expect(r.refText('eq:e')).toBe('2.3')
    expect(r.refText('eq:none')).toBe('??')
  })
})
