// Replies to comments (core/commentThread.ts), and comments in a merge of
// two co-authors' copies (core/docMerge.ts).
import { describe, expect, it } from 'vitest'
import * as M from '../src/core/model.ts'
import { addReply, mentions, mergeNotes, parseThread } from '../src/core/commentThread.ts'
import { mergeDocuments } from '../src/core/docMerge.ts'
import { serializeDocument } from '../src/core/serializer.ts'
import { importTex } from '../src/core/importers.ts'

const at = '2027-01-01T10:15:00'
const opt = { author: 'Ann Lee', time: at }
const C = (text: string, note: string, author = 'Me') => M.comment([M.text(text)], { note, author, timestamp: '2026-12-30T09:00:00' })
const doc = (...kids: M.Inline[]) => M.document([M.paragraph(kids)])
const kids = (d: M.Document) => (d.children[0] as M.Paragraph).children
const comments = (d: M.Document) => kids(d).filter((n): n is M.Comment => n.type === 'Comment')
const plain = (inl: M.Inline[], drop = ''): string => inl.map(n => (n.type === 'Text' ? (drop && n.marks.some(m => m.startsWith(drop)) ? '' : n.text)
  : n.type === 'Comment' ? plain(n.children, drop) : '')).join('')

describe('replies', () => {
  const note = addReply(addReply('Which rate?\nThe first?', 'Ann Lee', at, 'See table 2.\nOr 3.'), 'Me', '2027-01-01T11:00:00', 'Thanks: done')

  it('stand in the note, whose and when', () => {
    expect(parseThread(note)).toEqual({ note: 'Which rate?\nThe first?', replies: [
      { author: 'Ann Lee', time: '2027-01-01 10:15', text: 'See table 2.\nOr 3.' },
      { author: 'Me', time: '2027-01-01 11:00', text: 'Thanks: done' }] })
    expect(parseThread('No replies — at all')).toEqual({ note: 'No replies — at all', replies: [] })
  })

  it('come back from LaTeX (Overleaf)', () => {
    const back = importTex(serializeDocument(doc(M.text('The '), C('rate', note), M.text('.'))))
    const p = back.children.find(b => b.type === 'Paragraph') as M.Paragraph
    expect(parseThread((p.children.find(n => n.type === 'Comment') as M.Comment).note)).toEqual(parseThread(note))
  })

  it('of both, by time, each once', () => {
    const a = addReply('Q', 'Me', '2027-01-01T12:00:00', 'later'), b = addReply('Q', 'Ann', at, 'sooner')
    expect(parseThread(mergeNotes(a, b)).replies.map(r => r.text)).toEqual(['sooner', 'later'])
    expect(mergeNotes(mergeNotes(a, b), b)).toBe(mergeNotes(a, b))
  })

  it('name people with @', () => {
    expect(mentions('@Ann can you check?', ['Ann Lee', 'annl'])).toBe(true)
    expect(mentions('ask @annl.', ['Ann Lee', 'annl'])).toBe(true)
    expect(mentions('@Anna, mail x@ann', ['Ann Lee'])).toBe(false)
    expect(mentions('@', [''])).toBe(false)
  })
})

describe('comments in a merge', () => {
  const base = doc(M.text('The rate is high and stable.'))

  it('a comment of yours in a paragraph they edited: the words stand once', () => {
    const ours = doc(M.text('The '), C('rate', 'which?'), M.text(' is high and stable.'))
    const { doc: d } = mergeDocuments(base, ours, doc(M.text('The rate is low and stable.')), opt)
    expect(plain(kids(d), 'del:')).toBe('The rate is low and stable.')
    expect(plain(kids(d), 'ins:')).toBe('The rate is high and stable.')
    expect(comments(d).map(c => [plain(c.children), c.note])).toEqual([['rate', 'which?']])
  })

  it('both only commented: both comments, nothing to accept or reject', () => {
    const ours = doc(M.text('The '), C('rate', 'which?'), M.text(' is high and stable.'))
    const theirs = doc(M.text('The rate is high and '), C('stable', 'sure?', 'Ann Lee'), M.text('.'))
    const { doc: d, report } = mergeDocuments(base, ours, theirs, opt)
    expect(comments(d).map(c => c.note)).toEqual(['which?', 'sure?'])
    expect(plain(kids(d))).toBe('The rate is high and stable.')
    expect(report).toMatchObject({ clashes: 0, fromThem: 1 })
  })

  const asked = (note: string) => doc(M.text('The '), C('rate', note), M.text(' is high and stable.'))

  it('both replied: one conversation', () => {
    const { doc: d } = mergeDocuments(asked('which?'), asked(addReply('which?', 'Me', '2027-01-01T12:00:00', 'B')), asked(addReply('which?', 'Ann', at, 'A')), opt)
    expect(comments(d)).toHaveLength(1)
    expect(parseThread(comments(d)[0].note).replies.map(r => r.text)).toEqual(['A', 'B'])
  })

  it('settled by one, the paragraph edited by the other: gone', () => {
    const theirs = doc(M.text('The '), C('rate', 'which?'), M.text(' is low and stable.'))
    expect(comments(mergeDocuments(asked('which?'), base, theirs, opt).doc)).toEqual([])
    expect(comments(mergeDocuments(asked('which?'), theirs, base, opt).doc)).toEqual([])
  })

  it('settled by one, answered by the other: kept', () => {
    const answered = asked(addReply('which?', 'Ann', at, 'wait'))
    expect(comments(mergeDocuments(asked('which?'), base, answered, opt).doc)).toHaveLength(1)
  })

  it('two comments on the same words: theirs under yours', () => {
    const { doc: d } = mergeDocuments(base, asked('which?'), doc(M.text('The '), C('rate', 'units?', 'Ann Lee'), M.text(' is high and stable.')), opt)
    expect(comments(d)).toHaveLength(1)
    expect(parseThread(comments(d)[0].note)).toEqual({ note: 'which?', replies: [{ author: 'Ann Lee', time: '2026-12-30 09:00', text: 'units?' }] })
  })
})
