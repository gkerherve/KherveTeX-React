// Review ▸ Decisions: every tracked change and comment accepted or
// rejected in this document, newest first, with who made it and who
// decided, when - and the ones not decided yet, first, each a click away
// in the text. Shown all, not decided, accepted only or rejected only; the
// list follows the document while it is open.
import { useEffect, useState } from 'react'
import type { ReviewEntry } from '../../core/model'
import { openDialog, type Close } from './dialogHost'
import './editorDialogs.css'

const KIND: Record<ReviewEntry['kind'], string> = { insertion: 'Insertion', deletion: 'Deletion', comment: 'Comment' }

function when(iso: string | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  return isNaN(d.getTime()) ? iso : d.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

// A change or comment not accepted or rejected yet.
export interface PendingItem { kind: ReviewEntry['kind']; text: string; note?: string; author: string; made?: string }

export interface DecisionsSource {
  entries(): ReviewEntry[]
  pending(): PendingItem[]
  goTo(i: number): void
  clear(): void
}

export function reviewLogDialog(src: DecisionsSource): Promise<null> {
  return openDialog<null>(close => <Log src={src} close={close} />, { modeless: true })
}

type Show = 'all' | 'pending' | 'accepted' | 'rejected'

function Log({ src, close }: { src: DecisionsSource; close: Close<null> }) {
  const [show, setShow] = useState<Show>('all')
  const [list, setList] = useState(() => src.entries())
  const [todo, setTodo] = useState(() => src.pending())
  // The document changes while the window is open (a decision, a comment).
  useEffect(() => {
    const t = window.setInterval(() => {
      const e = src.entries(), p = src.pending()
      setList(l => (JSON.stringify(l) === JSON.stringify(e) ? l : e))
      setTodo(l => (JSON.stringify(l) === JSON.stringify(p) ? l : p))
    }, 700)
    return () => window.clearInterval(t)
  }, [src])
  const rows = show === 'pending' ? [] : [...list].reverse().filter(e => show === 'all' || e.decision === show)
  const open = show === 'all' || show === 'pending' ? todo : []
  const count = (d: ReviewEntry['decision']) => list.filter(e => e.decision === d).length
  const asText = () => [...open.map(e => `Not decided\t${KIND[e.kind]}\t"${e.text}"${e.note ? `\t(${e.note})` : ''}\tby ${e.author || '?'}`), ...rows.map(e => `${e.decision === 'accepted' ? 'Accepted' : 'Rejected'}\t${KIND[e.kind]}\t"${e.text}"${e.note ? `\t(${e.note})` : ''}\tby ${e.author || '?'}\tdecided by ${e.by}, ${when(e.at)}`)].join('\n')
  return (
    <div className='dlg dlg-ed dlg-revlog' role='dialog' aria-label='Review decisions'
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(null) } }}>
      <div className='dlg-title'>Review decisions</div>
      <div className='dlg-body'>
        <div className='rl-filter'>
          {(['all', 'pending', 'accepted', 'rejected'] as const).map(k => (
            <button key={k} type='button' className={show === k ? 'on' : ''} onClick={() => setShow(k)}>
              {k === 'all' ? `All (${list.length + todo.length})` : k === 'pending' ? `Not decided (${todo.length})`
                : k === 'accepted' ? `Accepted (${count('accepted')})` : `Rejected (${count('rejected')})`}
            </button>
          ))}
        </div>
        {rows.length + open.length === 0 ? (
          <div className='rl-empty'>{list.length || todo.length ? 'Nothing here.' : 'No tracked change or comment in this document, and none accepted or rejected yet. Each one is listed here, not decided until you click Accept or Reject; the decisions are kept in the document.'}</div>
        ) : (
          <div className='rl-list'>
            <div className='rl-row rl-head'><span>Decision</span><span>Kind</span><span>Text</span><span>Made by</span><span>Decided by</span></div>
            {open.map((e, i) => (
              <div key={`p${i}`} className='rl-row pending' role='button' tabIndex={0} title='Go to it in the text'
                onClick={() => src.goTo(i)} onKeyDown={ev => { if (ev.key === 'Enter') src.goTo(i) }}>
                <span className='rl-dec'>… Not decided</span>
                <span className='rl-kind'>{KIND[e.kind]}</span>
                <span className='rl-text'>
                  <span className={e.kind === 'deletion' ? 'del' : e.kind === 'insertion' ? 'ins' : ''}>{e.text || '(empty)'}</span>
                  {e.note && <span className='rl-note'>{e.note}</span>}
                </span>
                <span className='rl-who'>{e.author || '—'}{e.made ? <small>{when(e.made)}</small> : null}</span>
                <span className='rl-who'>—</span>
              </div>
            ))}
            {rows.map((e, i) => (
              <div key={i} className={`rl-row ${e.decision}`}>
                <span className='rl-dec'>{e.decision === 'accepted' ? '✓ Accepted' : '✗ Rejected'}</span>
                <span className='rl-kind'>{KIND[e.kind]}</span>
                <span className='rl-text'>
                  <span className={e.kind === 'deletion' ? 'del' : e.kind === 'insertion' ? 'ins' : ''}>{e.text || '(empty)'}</span>
                  {e.note && <span className='rl-note'>{e.note}</span>}
                </span>
                <span className='rl-who'>{e.author || '—'}{e.made ? <small>{when(e.made)}</small> : null}</span>
                <span className='rl-who'>{e.by}<small>{when(e.at)}</small></span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className='dlg-buttons'>
        <button type='button' disabled={!rows.length && !open.length} onClick={() => { void navigator.clipboard?.writeText(asText()) }}>Copy list</button>
        <button type='button' disabled={!list.length} title='Forget the decisions (what is not decided stays listed)' onClick={() => { src.clear(); setList([]) }}>Clear decisions</button>
        <span style={{ flex: 1 }} />
        <button type='button' onClick={() => close(null)}>Close</button>
      </div>
    </div>
  )
}
