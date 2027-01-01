// Word's buttons beside Share: a new comment, the mode (Editing,
// Reviewing, Viewing) and Share. On the blue title bar's right end (macOS
// app), else at the right of the ribbon's tab row.
import { useEffect, useRef, useState } from 'react'
import { MODE_EVENT, editMode, type EditMode } from '../app/actions/share'
import { useLiveUi } from '../app/liveState'
import { runAction } from '../app/actions'
import { Icon } from './icons'
import { N_, t, useLanguage } from '../i18n'

// Word's buttons at the right of the tab row: a new comment, the mode
// (Editing, Reviewing, Viewing) and Share.
const MODES: [EditMode, string, string, string][] = [
  ['editing', N_('Editing'), N_('Edit the document directly'), 'mode_editing'],
  ['reviewing', N_('Reviewing'), N_('Your changes become suggestions (Track Changes), and you can comment'), 'mode_reviewing'],
  ['viewing', N_('Viewing'), N_('Read the document; nothing can be changed'), 'mode_viewing'],
]
// Share: Overleaf first (what most co-authors use), the email and the
// other apps each in a submenu, and working together in kTeX itself - not
// yet tried with real co-authors - at the bottom.
interface ShareCommand { id: string; label: string; text?: string }
interface ShareSubmenu { label: string; text?: string; items: ShareCommand[] }
type ShareRow = ShareCommand | ShareSubmenu | '-'

const SHARE_MENU: ShareRow[] = [
  { id: 'live_together', label: N_('Edit together… (beta)'), text: N_('Live, with a link: you see each other type. No account needed') },
  '-',
  { id: 'overleaf_send', label: N_('Send to Overleaf'), text: N_('To its Overleaf project; what co-authors changed there comes in first') },
  { id: 'overleaf_get', label: N_('Get changes from Overleaf'), text: N_('What co-authors changed on Overleaf, into this document') },
  { id: 'overleaf_open', label: N_('Open in Overleaf'), text: N_('The linked project, in your browser') },
  { label: N_('Free Overleaf plan'), text: N_('Without Overleaf\'s Git: as a zip'), items: [
    { id: 'overleaf_zip', label: N_('Download for Overleaf (.zip)…'), text: N_('To upload on Overleaf as a new project') },
    { id: 'overleaf_zip_get', label: N_('Get changes from an Overleaf .zip…'), text: N_('The project downloaded from Overleaf (Menu ▸ Download ▸ Source)') },
  ] },
  '-',
  { label: N_('Email'), text: N_('The PDF, or the document to review'), items: [
    { id: 'share:email_pdf', label: N_('The PDF, with Mail'), text: N_('Compile, then a new mail with the PDF attached') },
    { id: 'share:outlook', label: N_('The PDF, with Outlook'), text: N_('Compile, then a new Outlook message with the PDF attached') },
    { id: 'share:email_ktex', label: N_('The document (.ktex), with Mail'), text: N_('They review it in kTeX with Track Changes, and send it back') },
    { id: 'share:outlook_ktex', label: N_('The document (.ktex), with Outlook'), text: N_('The same, with Outlook') },
  ] },
  { label: N_('Send the PDF'), text: N_('To another app'), items: [
    { id: 'share:teams', label: N_('In Teams'), text: N_('Shown ready to drag into a Teams chat') },
    { id: 'share:whatsapp', label: N_('With WhatsApp'), text: N_('Compile, then share it in WhatsApp') },
    { id: 'share:reveal_pdf', label: N_('Show it in the Finder'), text: N_('To drop it into any other app') },
  ] },
  '-',
  { label: N_('Co-authors in kTeX (beta)'), text: N_('Not yet tried with real co-authors'), items: [
    { id: 'coauthors', label: N_('Co-authors… (beta)'), text: N_('Share it (private, on GitHub) and invite people to write it with you') },
    { id: 'sync', label: N_('Sync with co-authors (beta)'), text: N_('Send your changes and bring theirs in') },
  ] },
]

export function WordControls({ onBar = false }: { onBar?: boolean }) {
  useLanguage()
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
  const live = useLiveUi()
  const mode = editMode()
  const cur = MODES.find(m => m[0] === mode)!
  const go = (id: string) => { setOpen(null); setSub(null); void runAction(id) }
  const item = (c: ShareCommand) => (
    <button key={c.id} type='button' role='menuitem' onClick={() => go(c.id)}>
      <span><b>{t(c.label)}</b>{c.text && <small>{t(c.text)}</small>}</span>
    </button>
  )
  return (
    <div className={'rb-word' + (onBar ? ' rb-word-bar' : '')} ref={box}>
      <button type='button' className='rb-word-icon' title={t('New comment (⌥⌘M): a note on the selected text')}
        aria-label={t('New comment')} onClick={() => { void runAction('comment') }}>
        <Icon name='comment' size={18} />
      </button>
      <div className='rb-word-drop'>
        <button type='button' className={'rb-pill rb-mode-' + mode} aria-haspopup='menu' aria-expanded={open === 'mode'}
          title={t(cur[2])} onClick={() => setOpen(open === 'mode' ? null : 'mode')}>
          <Icon name={cur[3]} size={15} /> {t(cur[1])} <span className='rb-caret'>▾</span>
        </button>
        {open === 'mode' && (
          <div className='rb-pop' role='menu'>
            {MODES.map(([m, label, text, icon]) => (
              <button key={m} type='button' role='menuitemradio' aria-checked={m === mode} className={m === mode ? 'on' : ''}
                onClick={() => go(`mode:${m}`)}>
                <Icon name={icon} size={20} />
                <span><b>{t(label)}</b><small>{t(text)}</small></span>
              </button>
            ))}
          </div>
        )}
      </div>
      {live.state !== 'off' && live.people.length > 0 && (
        <button type='button' className={'rb-pill rb-live' + (live.state === 'online' ? '' : ' off')} title={live.people.map(p => p.name).join(', ')}
          onClick={() => go('live_together')}>
          <span style={{ display: 'flex' }}>{live.people.slice(0, 5).map(p => <span key={p.id} className='rb-live-dot' style={{ background: p.color }} />)}</span>
          {live.state === 'online' ? t('{0} here', live.people.length) : t('Offline')}
        </button>
      )}
      <div className='rb-word-drop'>
        <button type='button' className='rb-pill rb-share' aria-haspopup='menu' aria-expanded={open === 'share'}
          title={t('Share this document')} onClick={() => { setSub(null); setOpen(open === 'share' ? null : 'share') }}>
          <Icon name='share' size={15} /> {t('Share')} <span className='rb-caret'>▾</span>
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
                    <span><b>{t(row.label)}</b>{row.text && <small>{t(row.text)}</small>}</span>
                    <span className='rb-sub-caret' aria-hidden='true'>›</span>
                  </button>
                  {sub === row.label && <div className='rb-pop rb-flyout' role='menu' aria-label={t(row.label)}>{row.items.map(item)}</div>}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

