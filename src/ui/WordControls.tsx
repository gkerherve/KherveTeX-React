// Word's buttons beside Share: a new comment, the mode (Editing,
// Reviewing, Viewing) and Share. On the blue title bar's right end (macOS
// app), else at the right of the ribbon's tab row.
import { useEffect, useRef, useState } from 'react'
import { MODE_EVENT, editMode, type EditMode } from '../app/actions/share'
import { runAction } from '../app/actions'
import { Icon } from './icons'

// Word's buttons at the right of the tab row: a new comment, the mode
// (Editing, Reviewing, Viewing) and Share.
const MODES: [EditMode, string, string, string][] = [
  ['editing', 'Editing', 'Edit the document directly', 'mode_editing'],
  ['reviewing', 'Reviewing', 'Your changes become suggestions (Track Changes), and you can comment', 'mode_reviewing'],
  ['viewing', 'Viewing', 'Read the document; nothing can be changed', 'mode_viewing'],
]
// Share: Overleaf first (what most co-authors use), the email and the
// other apps each in a submenu, and working together in kTeX itself - not
// yet tried with real co-authors - at the bottom.
interface ShareCommand { id: string; label: string; text?: string }
interface ShareSubmenu { label: string; text?: string; items: ShareCommand[] }
type ShareRow = ShareCommand | ShareSubmenu | '-'

const SHARE_MENU: ShareRow[] = [
  { id: 'overleaf_send', label: 'Send to Overleaf', text: 'To its Overleaf project; what co-authors changed there comes in first' },
  { id: 'overleaf_get', label: 'Get changes from Overleaf', text: 'What co-authors changed on Overleaf, into this document' },
  { id: 'overleaf_open', label: 'Open in Overleaf', text: 'The linked project, in your browser' },
  { label: 'Free Overleaf plan', text: 'Without Overleaf\'s Git: as a zip', items: [
    { id: 'overleaf_zip', label: 'Download for Overleaf (.zip)…', text: 'To upload on Overleaf as a new project' },
    { id: 'overleaf_zip_get', label: 'Get changes from an Overleaf .zip…', text: 'The project downloaded from Overleaf (Menu ▸ Download ▸ Source)' },
  ] },
  '-',
  { label: 'Email', text: 'The PDF, or the document to review', items: [
    { id: 'share:email_pdf', label: 'The PDF, with Mail', text: 'Compile, then a new mail with the PDF attached' },
    { id: 'share:outlook', label: 'The PDF, with Outlook', text: 'Compile, then a new Outlook message with the PDF attached' },
    { id: 'share:email_ktex', label: 'The document (.ktex), with Mail', text: 'They review it in kTeX with Track Changes, and send it back' },
    { id: 'share:outlook_ktex', label: 'The document (.ktex), with Outlook', text: 'The same, with Outlook' },
  ] },
  { label: 'Send the PDF', text: 'To another app', items: [
    { id: 'share:teams', label: 'In Teams', text: 'Shown ready to drag into a Teams chat' },
    { id: 'share:whatsapp', label: 'With WhatsApp', text: 'Compile, then share it in WhatsApp' },
    { id: 'share:reveal_pdf', label: 'Show it in the Finder', text: 'To drop it into any other app' },
  ] },
  '-',
  { label: 'Co-authors in kTeX (beta)', text: 'Not yet tried with real co-authors', items: [
    { id: 'coauthors', label: 'Co-authors… (beta)', text: 'Share it (private, on GitHub) and invite people to write it with you' },
    { id: 'sync', label: 'Sync with co-authors (beta)', text: 'Send your changes and bring theirs in' },
  ] },
]

export function WordControls({ onBar = false }: { onBar?: boolean }) {
  const [open, setOpen] = useState<'mode' | 'share' | null>(null)
  // The Share submenu shown (by its label).
  const [sub, setSub] = useState<string | null>(null)
  const [, tick] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const on = () => tick(n => n + 1)
    window.addEventListener(MODE_EVENT, on)
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(null) }
    document.addEventListener('mousedown', away)
    return () => { window.removeEventListener(MODE_EVENT, on); document.removeEventListener('mousedown', away) }
  }, [])
  const mode = editMode()
  const cur = MODES.find(m => m[0] === mode)!
  const go = (id: string) => { setOpen(null); setSub(null); void runAction(id) }
  const item = (c: ShareCommand) => (
    <button key={c.id} type='button' role='menuitem' onClick={() => go(c.id)}>
      <span><b>{c.label}</b>{c.text && <small>{c.text}</small>}</span>
    </button>
  )
  return (
    <div className={'rb-word' + (onBar ? ' rb-word-bar' : '')} ref={box}>
      <button type='button' className='rb-word-icon' title='New comment (⌥⌘M): a note on the selected text'
        aria-label='New comment' onClick={() => { void runAction('comment') }}>
        <Icon name='comment' size={18} />
      </button>
      <div className='rb-word-drop'>
        <button type='button' className={'rb-pill rb-mode-' + mode} aria-haspopup='menu' aria-expanded={open === 'mode'}
          title={cur[2]} onClick={() => setOpen(open === 'mode' ? null : 'mode')}>
          <Icon name={cur[3]} size={15} /> {cur[1]} <span className='rb-caret'>▾</span>
        </button>
        {open === 'mode' && (
          <div className='rb-pop' role='menu'>
            {MODES.map(([m, label, text, icon]) => (
              <button key={m} type='button' role='menuitemradio' aria-checked={m === mode} className={m === mode ? 'on' : ''}
                onClick={() => go(`mode:${m}`)}>
                <Icon name={icon} size={20} />
                <span><b>{label}</b><small>{text}</small></span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className='rb-word-drop'>
        <button type='button' className='rb-pill rb-share' aria-haspopup='menu' aria-expanded={open === 'share'}
          title='Share this document' onClick={() => { setSub(null); setOpen(open === 'share' ? null : 'share') }}>
          <Icon name='share' size={15} /> Share <span className='rb-caret'>▾</span>
        </button>
        {open === 'share' && (
          <div className='rb-pop rb-pop-share' role='menu'>
            {SHARE_MENU.map((row, k) => {
              if (row === '-') return <div key={`sep${k}`} className='rb-pop-sep' role='separator' />
              if (!('items' in row)) return <div key={row.id} onMouseEnter={() => setSub(null)}>{item(row)}</div>
              return (
                <div key={row.label} className='rb-sub' onMouseEnter={() => setSub(row.label)}>
                  <button type='button' role='menuitem' aria-haspopup='menu' aria-expanded={sub === row.label}
                    className={sub === row.label ? 'on' : ''} onClick={() => setSub(sub === row.label ? null : row.label)}>
                    <span><b>{row.label}</b>{row.text && <small>{row.text}</small>}</span>
                    <span className='rb-sub-caret' aria-hidden='true'>›</span>
                  </button>
                  {sub === row.label && <div className='rb-pop rb-flyout' role='menu' aria-label={row.label}>{row.items.map(item)}</div>}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

