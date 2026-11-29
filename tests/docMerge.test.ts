// Two co-authors' edits of one document, merged (core/docMerge.ts).
import { describe, expect, it } from 'vitest'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import * as M from '../src/core/model.ts'
import type { Block, Document, Inline } from '../src/core/model.ts'
import { describeMerge, mergeDocuments, mergeKtex, mergeProjectJson } from '../src/core/docMerge.ts'

const p = (s: string) => M.paragraph([M.text(s)])
const h = (s: string) => M.section(1, [M.text(s)])
const doc = (...b: Block[]) => M.document(b)
const opt = { author: 'Ann Lee', time: '2026-11-30T10:00:00' }

// The text of a block, with the tracked changes accepted or rejected.
const plain = (inl: Inline[], way: 'accept' | 'reject' | 'as is' = 'as is'): string => inl.map(n => {
  if (n.type !== 'Text') return 'children' in n ? plain(n.children, way) : ''
  const ins = n.marks.some(m => m.startsWith('ins:')), del = n.marks.some(m => m.startsWith('del:'))
  if (way === 'accept' && del) return ''
  if (way === 'reject' && ins) return ''
  return n.text
}).join('')
const texts = (d: Document, way: 'accept' | 'reject' | 'as is' = 'as is') =>
  d.children.map(b => ('children' in b ? plain(b.children, way) : `[${b.type}]`)).filter(s => s !== '')
const marks = (d: Document) => d.children.flatMap(b => ('children' in b ? b.children : []).flatMap(n => (n.type === 'Text' ? n.marks : [])))

describe('merging two co-authors\' edits', () => {
  const base = doc(h('Intro'), p('One.'), p('Two.'), p('Three.'))

  it('takes each one\'s change where only one of them changed', () => {
    const ours = doc(h('Intro'), p('One, mine.'), p('Two.'), p('Three.'))
    const theirs = doc(h('Intro'), p('One.'), p('Two.'), p('Three, theirs.'), p('Four, new.'))
    const { doc: d, report } = mergeDocuments(base, ours, theirs, opt)
    expect(texts(d)).toEqual(['Intro', 'One, mine.', 'Two.', 'Three, theirs.', 'Four, new.'])
    expect(marks(d)).toEqual([])
    expect(report).toMatchObject({ fromThem: 2, clashes: 0 })
  })

  it('a paragraph both changed: theirs on yours as their tracked changes', () => {
    const ours = doc(h('Intro'), p('One.'), p('Two, as I wrote it.'), p('Three.'))
    const theirs = doc(h('Intro'), p('One.'), p('Two, as Ann wrote it.'), p('Three.'))
    const { doc: d, report } = mergeDocuments(base, ours, theirs, opt)
    expect(report.clashes).toBe(1)
    // Accept all: theirs; Reject all: yours; signed with their name.
    expect(texts(d, 'accept')[2]).toBe('Two, as Ann wrote it.')
    expect(texts(d, 'reject')[2]).toBe('Two, as I wrote it.')
    expect(marks(d).every(m => m.includes('Ann%20Lee|2026-11-30T10:00:00'))).toBe(true)
    expect(describeMerge(report, 'Ann')).toMatch(/1 paragraph you both changed/)
  })

  it('one adds, the other removes, elsewhere', () => {
    const ours = doc(h('Intro'), p('One.'), p('Three.'))
    const theirs = doc(h('Intro'), p('One.'), p('Two.'), p('Two and a half.'), p('Three.'))
    expect(texts(mergeDocuments(base, ours, theirs, opt).doc)).toEqual(['Intro', 'One.', 'Two and a half.', 'Three.'])
  })

  it('a removal by one and an edit by the other of the same paragraph: the edit stays, the removal tracked', () => {
    const ours = doc(h('Intro'), p('One.'), p('Two, better.'), p('Three.'))
    const theirs = doc(h('Intro'), p('One.'), p('Three.'))
    const { doc: d } = mergeDocuments(base, ours, theirs, opt)
    expect(texts(d, 'reject')).toEqual(['Intro', 'One.', 'Two, better.', 'Three.'])
    expect(texts(d, 'accept')).toEqual(['Intro', 'One.', 'Three.'])
  })

  it('an equation both changed: both kept', () => {
    const b = doc(p('Before.'), M.mathBlock('E = mc^2', true))
    const { doc: d, report } = mergeDocuments(b, doc(p('Before.'), M.mathBlock('E = mc^3', true)), doc(p('Before.'), M.mathBlock('E = mc^4', true)), opt)
    expect(d.children.map(x => (x.type === 'MathBlock' ? x.latex : 'p'))).toEqual(['p', 'E = mc^3', 'E = mc^4'])
    expect(report.bothKept).toBe(1)
  })

  it('with "as tracked changes", their edits of paragraphs you did not touch come to review', () => {
    const theirs = doc(h('Intro'), p('One, corrected.'), p('Two.'), p('Three.'))
    const { doc: d, report } = mergeDocuments(base, base, theirs, { ...opt, asChanges: true })
    expect(report.tracked).toBe(1)
    expect(texts(d, 'reject')[1]).toBe('One.')
    expect(texts(d, 'accept')[1]).toBe('One, corrected.')
  })

  it('keeps formatting and objects in a clashing paragraph', () => {
    const b = doc(M.paragraph([M.text('Rate '), M.mathInline('k_1'), M.text(' is '), M.text('high', ['bold'])]))
    const o = doc(M.paragraph([M.text('Rate '), M.mathInline('k_1'), M.text(' is '), M.text('very high', ['bold'])]))
    const t = doc(M.paragraph([M.text('The rate '), M.mathInline('k_1'), M.text(' is '), M.text('high', ['bold']), M.text(' here.')]))
    const d = mergeDocuments(b, o, t, opt).doc
    expect(plain((d.children[0] as M.Paragraph).children, 'accept')).toBe('The rate  is high here.')
    expect(plain((d.children[0] as M.Paragraph).children, 'reject')).toBe('Rate  is very high')
    expect((d.children[0] as M.Paragraph).children.some(n => n.type === 'MathInline')).toBe(true)
  })

  it('settings: each as whoever changed it; the Decisions lists put together', () => {
    const b = M.document([p('x')], M.docMeta({ body_font_pt: 12, margin_left_cm: 2.5 }))
    const o = M.document([p('x')], M.docMeta({ body_font_pt: 12, margin_left_cm: 3, review_log: [{ decision: 'accepted', kind: 'comment', text: 'a', author: 'Ann', by: 'Me', at: '1' }] }))
    const t = M.document([p('x')], M.docMeta({ body_font_pt: 11, margin_left_cm: 2.5, review_log: [{ decision: 'rejected', kind: 'insertion', text: 'b', author: 'Me', by: 'Ann', at: '2' }] }))
    const m = mergeDocuments(b, o, t, opt).doc.meta
    expect([m.body_font_pt, m.margin_left_cm, m.review_log?.length]).toEqual([11, 3, 2])
  })
})

describe('merging .ktex files', () => {
  const png = (n: number) => new Uint8Array([137, 80, 78, 71, n, n, n])
  const ktex = (d: Document, pics: Record<string, Uint8Array> = {}, project?: string) => {
    const files: Record<string, Uint8Array> = { 'manifest.json': strToU8('{"format": "ktex"}'), 'document.json': strToU8(M.toJson(d)), ...pics }
    if (project) files['project.json'] = strToU8(project)
    return zipSync(files)
  }
  const fig = (path: string, caption: string) => M.figure({ path, caption })

  it('a figure added before the others: every picture stays with its figure', () => {
    const base = ktex(doc(p('Text.'), fig('figures/figure_001.png', 'A')), { 'figures/figure_001.png': png(1) })
    // They add figure B before A (their A becomes figure_002); you edit the text.
    const theirs = ktex(doc(p('Text.'), fig('figures/figure_001.png', 'B'), fig('figures/figure_002.png', 'A')),
      { 'figures/figure_001.png': png(2), 'figures/figure_002.png': png(1) })
    const ours = ktex(doc(p('Text, edited.'), fig('figures/figure_001.png', 'A')), { 'figures/figure_001.png': png(1) })
    const { bytes, report } = mergeKtex(base, ours, theirs, opt)
    const z = unzipSync(bytes)
    const d = M.fromJson(strFromU8(z['document.json']))
    const figs = d.children.filter(b => b.type === 'Figure') as M.Figure[]
    expect(figs.map(f => [f.caption, z[f.path]?.[4]])).toEqual([['B', 2], ['A', 1]])
    expect(texts(d)[0]).toBe('Text, edited.')
    expect(report.clashes).toBe(0)
    expect(strFromU8(z['document.tex'])).toContain('Text, edited.')
  })

  it('a project: documents either of you added are in it', () => {
    const proj = (...paths: string[]) => M.projectToJson(M.project({ chapters: paths.map(path => M.chapterEntry({ path, label: path })) }))
    const merged = M.projectFromJson(mergeProjectJson(proj('a.ktex', 'b.ktex'), proj('a.ktex', 'b.ktex', 'mine.ktex'), proj('a.ktex', 'theirs.ktex', 'b.ktex')))
    expect(merged.chapters.map(c => c.path)).toEqual(['a.ktex', 'theirs.ktex', 'b.ktex', 'mine.ktex'])
  })
})

describe('merging, on many random edits', () => {
  // A small seeded random, so a failure can be repeated.
  let seed = 7
  const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n }
  const words = ['alpha', 'beta', 'gamma', 'delta', 'one', 'two', 'three', 'four']
  const para = (k: number) => p(`${words[rnd(8)]} ${words[rnd(8)]} ${k}.`)
  // Edit the blocks in [from, to): change, insert after, or remove each one.
  const edit = (d: Block[], from: number, to: number, tag: string): Block[] => {
    const out: Block[] = []
    d.forEach((b, i) => {
      if (i < from || i >= to) { out.push(b); return }
      const r = rnd(4)
      if (r === 0) out.push(p(`${tag} changed ${i}.`))
      else if (r === 1) out.push(b, p(`${tag} added ${i}.`))
      else if (r === 2) { /* removed */ } else out.push(b)
    })
    return out
  }
  it('edits in different places: both made, nothing marked', () => {
    for (let run = 0; run < 200; run++) {
      const n = 6 + rnd(20)
      const base = Array.from({ length: n }, (_, k) => para(k))
      const cut = 2 + rnd(n - 4)
      // Yours before the cut, theirs after it, with a block between untouched.
      const ours = edit(base, 0, cut - 1, 'mine')
      const theirs = edit(base, cut, n, 'theirs')
      const want = [...ours.slice(0, ours.length - (n - cut + 1)), ...base.slice(cut - 1, cut), ...theirs.slice(cut)]
      const { doc: d } = mergeDocuments(doc(...base), doc(...ours), doc(...theirs), opt)
      expect(marks(d)).toEqual([])
      expect(texts(d)).toEqual(texts(doc(...want)))
    }
  })
  it('one side unchanged gives the other; the same edit on both gives it once', () => {
    for (let run = 0; run < 100; run++) {
      const n = 3 + rnd(12)
      const base = Array.from({ length: n }, (_, k) => para(k))
      const x = edit(base, 0, n, 'x')
      expect(texts(mergeDocuments(doc(...base), doc(...x), doc(...base), opt).doc)).toEqual(texts(doc(...x)))
      expect(texts(mergeDocuments(doc(...base), doc(...base), doc(...x), opt).doc)).toEqual(texts(doc(...x)))
      expect(texts(mergeDocuments(doc(...base), doc(...x), doc(...x), opt).doc)).toEqual(texts(doc(...x)))
    }
  })
})
