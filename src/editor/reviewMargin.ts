// The review margin: Word's comment balloons beside the page. Each
// comment mark (grouped by gid) gets a card level with its text, showing
// author, date and note, with Accept and Reject: either one clears the
// comment and keeps the text; Review ▸ Decisions records which. A click on
// a card selects the text.

// Told of each decision (the app writes it into the Decisions list), asked
// for a reply, and for the names that are yours (an @ of one stands out).
export const reviewHooks = {
  decided: (_accept: boolean, _s: CommentSpan) => {},
  reply: (_s: CommentSpan) => {},
  me: (): string[] => [],
}
import { TextSelection } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { schema } from './schema.ts'
import { t } from '../i18n/index.ts'
import { mentions, parseThread } from '../core/commentThread.ts'

export interface CommentSpan {
  gid: number
  from: number
  to: number
  ranges: { from: number; to: number }[]
  note: string
  author: string
  timestamp: string
  text: string
}

export function commentSpans(view: EditorView): CommentSpan[] {
  const byGid = new Map<number, CommentSpan>()
  view.state.doc.descendants((node, pos) => {
    if (!node.isInline) return true
    const m = node.marks.find(x => x.type === schema.marks.comment)
    if (!m) return false
    const end = pos + node.nodeSize
    let s = byGid.get(m.attrs.gid)
    if (!s) {
      s = { gid: m.attrs.gid, from: pos, to: end, ranges: [], note: m.attrs.note, author: m.attrs.author,
        timestamp: m.attrs.timestamp, text: '' }
      byGid.set(m.attrs.gid, s)
    }
    const last = s.ranges[s.ranges.length - 1]
    if (last && last.to === pos) last.to = end
    else s.ranges.push({ from: pos, to: end })
    s.to = end
    s.text += node.isText ? node.text : '…'
    return false
  })
  return [...byGid.values()]
}

// The first place of a comment's text the page shows: the markup views
// hide insertions or deletions (display: none), and a hidden piece has no
// place of its own - its card went to the top of the page view.
function firstShown(v: EditorView, s: CommentSpan): number {
  let at = -1
  v.state.doc.nodesBetween(s.from, s.to, (node, pos) => {
    if (at >= 0) return false
    if (!node.isInline) return true
    const dom = v.nodeDOM(pos)
    const el = dom && (dom.nodeType === 1 ? dom as HTMLElement : dom.parentElement)
    if (el && el.getClientRects().length) at = Math.max(pos, s.from)
    return false
  })
  return at >= 0 ? at : s.from
}

function shortDate(ts: string): string {
  const d = new Date(ts)
  return isNaN(d.getTime()) ? ts : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

// The comment column beside the page (its 20 px gap, 250 px cards and a
// little room after): the page view counts it in the page's width when
// there are comments, so fitting the width shows them.
export const REVIEW_COLUMN_PX = 290
export const REVIEW_EVENT = 'kt-review-shown'
let reviewShown = false
export function hasReviewColumn(): boolean { return reviewShown }
// Shown once in a document, the column stays (the last comment settled
// made the page jump wider) until another document is opened.
let reviewKept = false
export function resetReviewColumn(): void { reviewKept = false }
function setReviewShown(on: boolean): void {
  if (on === reviewShown) return
  reviewShown = on
  window.dispatchEvent(new CustomEvent(REVIEW_EVENT))
}

// The comment `gid`'s note, changed (a reply put to it): false when it is
// no longer there.
export function setCommentNote(view: EditorView, gid: number, change: (note: string) => string): boolean {
  const s = commentSpans(view).find(c => c.gid === gid)
  if (!s) return false
  const tr = view.state.tr
  view.state.doc.nodesBetween(s.from, s.to, (node, pos) => {
    if (!node.isInline) return true
    const m = node.marks.find(x => x.type === schema.marks.comment && x.attrs.gid === gid)
    if (m) tr.removeMark(pos, pos + node.nodeSize, m).addMark(pos, pos + node.nodeSize, m.type.create({ ...m.attrs, note: change(m.attrs.note) }))
    return false
  })
  view.dispatch(tr)
  return true
}

// A text with its @names set apart, the ones that are you more so.
function withMentions(el: HTMLElement, text: string): void {
  const me = reviewHooks.me()
  for (const piece of text.split(/((?<![\p{L}\p{N}_])@[\p{L}\p{N}_-]+)/u)) {
    if (!piece.startsWith('@')) { el.append(piece); continue }
    const at = document.createElement('span')
    at.className = mentions(piece, me) ? 'kt-mention me' : 'kt-mention'
    at.textContent = piece
    el.append(at)
  }
}

export class ReviewMargin {
  readonly el: HTMLElement
  private frame = 0
  private mount: HTMLElement
  private view: () => EditorView

  constructor(mount: HTMLElement, view: () => EditorView) {
    this.mount = mount
    this.view = view
    this.el = document.createElement('div')
    this.el.className = 'kt-review'
    this.el.addEventListener('mousedown', e => e.stopPropagation())
    mount.appendChild(this.el)
  }

  schedule(): void {
    cancelAnimationFrame(this.frame)
    this.frame = requestAnimationFrame(() => this.render())
  }

  destroy(): void {
    cancelAnimationFrame(this.frame)
    this.mount.classList.remove('kt-has-review')
    setReviewShown(false)
  }

  // Accept or Reject: the comment goes, its text stays.
  private settle(s: CommentSpan, accept: boolean): void {
    const v = this.view()
    const tr = v.state.tr
    for (const r of s.ranges) tr.removeMark(r.from, r.to, schema.marks.comment)
    v.dispatch(tr)
    reviewHooks.decided(accept, s)
    v.focus()
  }

  private select(s: CommentSpan): void {
    const v = this.view()
    v.dispatch(v.state.tr.setSelection(TextSelection.create(v.state.doc, s.from, s.to)))
    v.focus()
  }

  render(): void {
    const v = this.view()
    if (!v.dom.isConnected) return
    const spans = commentSpans(v)
    if (spans.length) reviewKept = true
    const shown = spans.length > 0 || reviewKept
    this.mount.classList.toggle('kt-has-review', shown)
    setReviewShown(shown)
    this.el.replaceChildren()
    if (!spans.length) {
      if (shown) {
        const none = document.createElement('div')
        none.className = 'kt-review-none'
        none.textContent = t('No comments left. Review ▸ Decisions lists the ones accepted or rejected.')
        this.el.appendChild(none)
      }
      return
    }
    const box = this.mount.getBoundingClientRect()
    const scale = box.width / (this.mount.offsetWidth || 1) || 1
    const { from: selFrom, to: selTo } = v.state.selection
    let floor = 0
    for (const s of spans) {
      let want = 0
      try { want = (v.coordsAtPos(firstShown(v, s)).top - box.top) / scale } catch { /* keep 0 */ }
      const card = document.createElement('div')
      card.className = 'kt-review-card'
      if (selFrom <= s.to && selTo >= s.from) card.classList.add('active')
      const head = document.createElement('div')
      head.className = 'kt-review-head'
      const who = document.createElement('b')
      who.textContent = s.author || t('Comment')
      const when = document.createElement('span')
      when.textContent = s.timestamp ? shortDate(s.timestamp) : ''
      head.append(who, when)
      const quote = document.createElement('div')
      quote.className = 'kt-review-quote'
      quote.textContent = s.text.length > 80 ? s.text.slice(0, 80) + '…' : s.text
      const note = document.createElement('div')
      note.className = 'kt-review-note'
      const thread = parseThread(s.note)
      withMentions(note, thread.note || t('(no note)'))
      const replies = thread.replies.map(r => {
        const el = document.createElement('div')
        el.className = 'kt-review-reply'
        const by = head.cloneNode() as HTMLElement
        const name = document.createElement('b')
        name.textContent = r.author
        const at = document.createElement('span')
        at.textContent = r.time.startsWith('1970') ? '' : shortDate(r.time.replace(' ', 'T'))
        by.append(name, at)
        const text = document.createElement('div')
        text.className = 'kt-review-note'
        withMentions(text, r.text)
        el.append(by, text)
        return el
      })
      const btns = document.createElement('div')
      btns.className = 'kt-review-btns'
      const ok = document.createElement('button')
      ok.textContent = t('✓ Accept')
      ok.title = t('Accept the comment: it is cleared, the text stays as it is, and Review ▸ Decisions lists it as accepted')
      ok.onclick = e => { e.stopPropagation(); this.settle(s, true) }
      const no = document.createElement('button')
      no.textContent = t('✕ Reject')
      no.title = t('Reject the comment: it is cleared, the text stays as it is, and Review ▸ Decisions lists it as rejected')
      no.onclick = e => { e.stopPropagation(); this.settle(s, false) }
      const re = document.createElement('button')
      re.textContent = t('↩ Reply')
      re.title = t('Answer this comment: the reply stands under it, with your name. Write @ and a name to call on someone.')
      re.onclick = e => { e.stopPropagation(); reviewHooks.reply(s) }
      btns.append(ok, re, no)
      card.append(head, quote, note, ...replies, btns)
      card.onclick = () => this.select(s)
      card.onmouseenter = () => this.hover(s.gid, true)
      card.onmouseleave = () => this.hover(s.gid, false)
      this.el.appendChild(card)
      const top = Math.max(want, floor)
      card.style.top = `${top}px`
      floor = top + card.offsetHeight + 6
    }
  }

  private hover(gid: number, on: boolean): void {
    const v = this.view()
    for (const s of commentSpans(v)) {
      if (s.gid !== gid) continue
      for (let p = s.from; p < s.to; p++) {
        const d = v.domAtPos(p).node
        const el = (d.nodeType === 1 ? d : d.parentElement) as HTMLElement | null
        el?.closest('.kt-comment')?.classList.toggle('kt-comment-hot', on)
      }
    }
  }
}
