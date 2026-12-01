// Co-authors' Overleaf edits brought into the document open in kTeX
// (core/overleafMerge.ts): only what they changed changes.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as M from '../src/core/model.ts'
import type { Block, Document, Inline } from '../src/core/model.ts'
import { baseFromJson, baseToJson, mergeFromOverleaf, theirChanges } from '../src/core/overleafMerge.ts'
import { serializeDocument, serializeInlines } from '../src/core/serializer.ts'

const golden = JSON.parse(readFileSync(new URL('./golden/documents.json', import.meta.url), 'utf-8'))
const sample = (name: string): Document => M.fromJson(golden[name].document_json)
const opt = { author: 'Ann Lee', time: '2026-11-30T10:00:00' }

const plain = (inl: Inline[], way: 'accept' | 'reject' | 'as is' = 'as is'): string => inl.map(n => {
  if (n.type !== 'Text') return 'children' in n ? plain(n.children as Inline[], way) : ''
  const ins = n.marks.some(m => m.startsWith('ins:')), del = n.marks.some(m => m.startsWith('del:'))
  if (way === 'accept' && del) return ''
  if (way === 'reject' && ins) return ''
  return n.text
}).join('')
const textOf = (b: Block, way: 'accept' | 'reject' | 'as is' = 'as is') => ('children' in b ? plain(b.children as Inline[], way) : '')
const keys = (d: Document) => d.children.map(b => JSON.stringify(b))
// The blocks of `b` not in `a`.
const added = (a: Document, b: Document) => { const k = new Set(keys(a)); return b.children.filter(x => !k.has(JSON.stringify(x))) }

// A paragraph's LaTeX, found once in the document's.
function paragraphAt(doc: Document, tex: string, skip = 0): [number, string] {
  let seen = 0
  for (let i = 0; i < doc.children.length; i++) {
    const b = doc.children[i]
    if (b.type !== 'Paragraph') continue
    const s = serializeInlines(b.children)
    if (s.length > 40 && tex.split(s).length === 2 && seen++ === skip) return [i, s]
  }
  throw new Error('no paragraph')
}

describe('what co-authors changed on Overleaf', () => {
  const doc = sample('example-science-xps-surface-science-paper')
  const tex = serializeDocument(doc)
  const base = { tex, doc }

  it('nothing changed: the same document, block for block', () => {
    expect(keys(theirChanges(base, tex + '\n').doc)).toEqual(keys(doc))
  })

  it('a sentence added to one paragraph: that paragraph only', () => {
    const [i, para] = paragraphAt(doc, tex)
    const r = theirChanges(base, tex.replace(para, para + ' Measured twice.'))
    expect(r.doc.children.length).toBe(doc.children.length)
    expect(added(doc, r.doc)).toHaveLength(1)
    expect(textOf(r.doc.children[i])).toMatch(/Measured twice\.$/)
  })

  it('a new paragraph, a removed paragraph', () => {
    const [i, para] = paragraphAt(doc, tex)
    const [j, gone] = paragraphAt(doc, tex, 3)
    const theirs = tex.replace(para, para + '\n\nA new paragraph from Overleaf.').replace(gone + '\n', '')
    const r = theirChanges(base, theirs)
    const texts = r.doc.children.map(b => textOf(b))
    expect(texts[i + 1]).toBe('A new paragraph from Overleaf.')
    expect(texts).not.toContain(textOf(doc.children[j]))
    expect(r.doc.children.length).toBe(doc.children.length)
  })

  it('a package added in the preamble comes in; the rest of the settings stay kTeX\'s', () => {
    const theirs = tex.replace('\\begin{document}', '\\usepackage{siunitx}\n\\begin{document}')
    const r = theirChanges(base, theirs)
    expect(r.settings).toBe(true)
    expect(r.doc.meta.packages).toContain('siunitx')
    const { packages: _a, ...rest } = r.doc.meta, { packages: _b, ...was } = doc.meta
    expect(rest).toEqual(was)
    expect(keys(r.doc)).toEqual(keys(doc))
  })

  it('a new title', () => {
    const d = M.document([M.title([M.text('Old title')]), M.paragraph([M.text('Some text long enough to be found again.')])])
    const t = serializeDocument(d)
    const r = theirChanges({ tex: t, doc: d }, t.replace('\\title{Old title}', '\\title{A better title}'))
    expect(textOf(r.doc.children[0])).toBe('A better title')
  })

  it('three columns, a letter: the wrapping does not make one block of the body', () => {
    for (const name of ['meta-cols-3-article', 'example-letters---cv-letter']) {
      const d = sample(name), t = serializeDocument(d)
      const [i, para] = paragraphAt(d, t)
      const r = theirChanges({ tex: t, doc: d }, t.replace(para, para + ' More.'))
      expect(added(d, r.doc), name).toHaveLength(1)
      expect(textOf(r.doc.children[i])).toMatch(/More\.$/)
    }
  })

  it('on every saved document, one paragraph changed is one block changed', () => {
    let tried = 0, exact = 0
    for (const name of Object.keys(golden)) {
      if (golden[name].tex.startsWith('!ERROR') || /poster/.test(name)) continue
      const d = sample(name), t = serializeDocument(d)
      let at: [number, string]
      try { at = paragraphAt(d, t) } catch { continue }
      tried++
      const r = theirChanges({ tex: t, doc: d }, t.replace(at[1], at[1] + ' Zebra.'))
      if (added(d, r.doc).length === 1 && r.doc.children.length === d.children.length) exact++
    }
    expect(tried).toBeGreaterThan(150)
    expect(exact).toBe(tried)
  })
})

describe('merged into the document open in kTeX', () => {
  const doc = sample('example-science-xps-surface-science-paper')
  const tex = serializeDocument(doc)
  const base = { tex, doc }
  const edit = (d: Document, i: number, s: string): Document =>
    ({ ...d, children: d.children.map((b, k) => (k === i ? M.paragraph([M.text(s)]) : b)) })

  it('your edit and theirs in different paragraphs: both kept, nothing marked', () => {
    const [i, para] = paragraphAt(doc, tex)
    const [j] = paragraphAt(doc, tex, 2)
    const ours = edit(doc, j, 'My rewritten paragraph.')
    const m = mergeFromOverleaf(base, ours, tex.replace(para, para + ' Theirs.'), opt)
    expect(textOf(m.doc.children[j])).toBe('My rewritten paragraph.')
    expect(textOf(m.doc.children[i])).toMatch(/Theirs\.$/)
    expect(m.report.clashes).toBe(0)
    expect(JSON.stringify(m.doc)).not.toMatch(/"(ins|del):/)
  })

  it('with their edits as tracked changes (an option, off by default): an edit only they made is marked with their name', () => {
    const [i, para] = paragraphAt(doc, tex)
    const theirTex = tex.replace(para, para + ' Theirs.')
    const off = mergeFromOverleaf(base, doc, theirTex, opt)
    expect(JSON.stringify(off.doc)).not.toMatch(/"(ins|del):/)
    const on = mergeFromOverleaf(base, doc, theirTex, { ...opt, asChanges: true })
    expect(on.report.tracked).toBe(1)
    expect(textOf(on.doc.children[i], 'reject')).toBe(textOf(doc.children[i]))
    expect(textOf(on.doc.children[i], 'accept')).toBe(`${textOf(doc.children[i])} Theirs.`)
    const marks = (on.doc.children[i] as M.Paragraph).children.flatMap(n => (n.type === 'Text' ? n.marks : []))
    expect(marks).toContain('ins:Ann%20Lee|2026-11-30T10:00:00')
    // Paragraphs they did not touch carry no marks.
    expect(on.doc.children.filter((_, k) => k !== i).some(b => /"(ins|del):/.test(JSON.stringify(b)))).toBe(false)
  })

  it('the same paragraph changed on both sides: yours, with theirs on it as tracked changes', () => {
    const [i, para] = paragraphAt(doc, tex)
    const ours = edit(doc, i, 'My version of it.')
    const m = mergeFromOverleaf(base, ours, tex.replace(para, 'Their version of it, from Overleaf.'), opt)
    expect(m.report.clashes).toBe(1)
    expect(textOf(m.doc.children[i], 'reject')).toBe('My version of it.')
    expect(textOf(m.doc.children[i], 'accept')).toBe('Their version of it, from Overleaf.')
  })

  it('the base moves on: the next get finds only what is new', () => {
    const [i, para] = paragraphAt(doc, tex)
    const t1 = tex.replace(para, para + ' One.')
    const m1 = mergeFromOverleaf(base, doc, t1, opt)
    const [, para2] = paragraphAt(doc, tex, 2)
    const t2 = t1.replace(para2, para2 + ' Two.')
    const m2 = mergeFromOverleaf(m1.base, m1.doc, t2, opt)
    expect(textOf(m2.doc.children[i])).toMatch(/One\.$/)
    expect(m2.doc.children.map(b => textOf(b)).filter(s => / Two\.$/.test(s))).toHaveLength(1)
    expect(mergeFromOverleaf(m2.base, m2.doc, t2, opt).unchanged).toBe(true)
  })

  it('keeps on disk', () => {
    const back = baseFromJson(baseToJson(base, { commit: 'abc' }))!
    expect(back.tex).toBe(tex)
    expect(M.toJson(back.doc)).toBe(M.toJson(doc))
    expect(back.commit).toBe('abc')
  })
})
