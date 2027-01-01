// Share ▸ Edit together: start a live session and give out its links, join
// one with a link, see who is here. The app's side is app/actions/live.ts.
import { useEffect, useState } from 'react'
import type { LiveRecord } from '../../app/live'
import { useLiveUi } from '../../app/liveState'
import { openDialog, type Close } from './dialogHost'
import { t } from '../../i18n'
import './gitDialogs.css'

// Each gives null when done, '' when the user changed their mind, else why not.
type Outcome = Promise<string | null>
export interface LiveEnv {
  start(): Outcome
  join(link: string): Outcome
  resume(r: LiveRecord): Outcome
  leave(): Promise<void>
  end(): Outcome
  newLink(role: 'edit' | 'view'): Outcome
  records(): Promise<LiveRecord[]>
  forget(room: string): Promise<void>
  copy(text: string): Promise<void>
}

function LiveDialog({ env, close }: { env: LiveEnv; close: Close<void> }) {
  const live = useLiveUi()
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const [copied, setCopied] = useState('')
  const [records, setRecords] = useState<LiveRecord[]>([])
  const on = live.state !== 'off' && live.people.length > 0
  useEffect(() => { void env.records().then(setRecords) }, [env, on])

  const work = async (what: string, f: () => Outcome | Promise<void>, done?: () => void) => {
    setBusy(what)
    setMessage('')
    const why = await f()
    setBusy('')
    if (why) setMessage(why)
    else if (why === null) done?.()
  }
  const copy = async (which: string, text: string) => {
    try {
      await env.copy(text)
      setCopied(which)
      setTimeout(() => setCopied(''), 2000)
    } catch { setMessage(t('The link could not be copied: select it and copy it yourself.')) }
  }
  const linkRow = (which: 'edit' | 'view', label: string, text: string) => (
    <div className='lv-link'>
      <label htmlFor={`lv-${which}`}>{label}</label>
      <div className='gh-row'>
        <input id={`lv-${which}`} readOnly value={text} onFocus={e => e.target.select()} />
        <button type='button' className='ca-primary' onClick={() => void copy(which, text)}>{copied === which ? t('Copied') : t('Copy')}</button>
        {live.role === 'owner' && <button type='button' disabled={!!busy || live.state !== 'online'} title={t('The old link stops working')}
          onClick={() => void work('', () => env.newLink(which))}>{t('Replace…')}</button>}
      </div>
    </div>
  )

  return (
    <div className='dlg dlg-github dlg-live' role='dialog' aria-label={t('Edit together (beta)')}
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close() } }}>
      <div className='dlg-title'>{t('Edit together')} <span className='beta-tag'>{t('beta')}</span></div>
      <div className='dlg-body'>
        {on ? (
          <>
            <section className='gh-section'>
              <h3>{t('Who is here')}</h3>
              <div className='ca-people' role='list'>
                {live.people.map(p => (
                  <div key={p.id} className='ca-person' role='listitem'>
                    <span className='ca-dot' style={{ background: p.color }} /><b>{p.name}</b>
                    {p.me && <span className='gh-tag'>{t('you')}</span>}
                    {p.reads && <span className='gh-tag'>{t('reading')}</span>}
                  </div>
                ))}
              </div>
              <p className={'lv-state' + (live.state === 'online' ? '' : ' off')} role='status'>
                {live.state !== 'online' ? t('Not connected. Keep working: your changes are sent when the connection is back.')
                  : live.unsent ? t('Sending your changes…') : t('Connected. Everything is sent.')}
              </p>
              {live.trouble && <p className='lv-state off'>{t('The picture {0} could not be sent or fetched. A picture can be at most 12 MB, and a session\'s pictures 60 MB in all.', live.trouble)}</p>}
            </section>
            <section className='gh-section'>
              <h3>{t('Invite with a link')}</h3>
              {live.editLink && linkRow('edit', t('Can edit'), live.editLink)}
              {live.viewLink && linkRow('view', t('Can only read'), live.viewLink)}
              <p className='gh-muted'>{t('It opens kTeX online, with nothing to install; in the kTeX app, paste it in this window. Anyone with a link can open the document: send it only to your co-authors.')}</p>
            </section>
            <section className='gh-section'>
              <div className='gh-row'>
                <button type='button' disabled={!!busy} onClick={() => void work(t('Sending your last changes…'), env.leave, close)}>{t('Leave')}</button>
                {live.role === 'owner' && <button type='button' disabled={!!busy || live.state !== 'online'} onClick={() => void work('', env.end, close)}>{t('End for everyone…')}</button>}
                <span className='gh-muted'>{t('You keep the document either way. Save it to have your own file.')}</span>
              </div>
            </section>
          </>
        ) : (
          <>
            <p className='ca-beta' role='note'><span className='beta-tag'>{t('beta')}</span> {t('Editing together live is new. Save your own copy of important documents, and tell us what goes wrong (Help ▸ Send feedback).')}</p>
            <section className='gh-section'>
              <h3>{t('Share this document')}</h3>
              <p>{t('You get a link to send. Whoever opens it sees the document and types in it with you, each with their own caret. No account is needed.')}</p>
              <div className='gh-row'><button type='button' className='ca-primary' disabled={!!busy} onClick={() => void work(t('Sharing the document…'), env.start)}>{t('Start editing together')}</button></div>
            </section>
            <section className='gh-section'>
              <h3>{t('Join with a link')}</h3>
              <form className='gh-row' onSubmit={e => { e.preventDefault(); void work(t('Joining…'), () => env.join(link), close) }}>
                <input value={link} placeholder='https://…#live=…' aria-label={t('The link you were sent')} onChange={e => setLink(e.target.value)} />
                <button type='submit' disabled={!link.trim() || !!busy}>{t('Join')}</button>
              </form>
            </section>
            {records.length > 0 && (
              <section className='gh-section'>
                <h3>{t('Go back to')}</h3>
                {records.map(r => (
                  <div key={r.room} className='gh-row'>
                    <span className='lv-title'>{r.title || t('Untitled')} <small>{new Date(r.at).toLocaleDateString()}</small></span>
                    <button type='button' disabled={!!busy} onClick={() => void work(t('Joining…'), () => env.resume(r), close)}>{t('Join again')}</button>
                    <button type='button' disabled={!!busy} title={t('Take it off this list')} onClick={() => void env.forget(r.room).then(env.records).then(setRecords)}>{t('Forget')}</button>
                  </div>
                ))}
              </section>
            )}
            <p className='gh-muted'>{t('The document is encrypted on your computer: the live server cannot read it. It is deleted there when you end the session, or after 30 days without use.')}</p>
          </>
        )}
        {(busy || message) && <div className={'gh-status' + (message && !busy ? ' error' : '')} role='status'>{busy || message}</div>}
      </div>
      <div className='dlg-buttons'><button type='button' onClick={() => close()}>{t('Close')}</button></div>
    </div>
  )
}

export function showLive(env: LiveEnv): Promise<void | null> {
  return openDialog<void>(close => <LiveDialog env={env} close={close} />)
}
