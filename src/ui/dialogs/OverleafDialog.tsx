// Overleaf in two steps, as the user meets them: Set up Overleaf (the Git
// token of your Overleaf account, once for every document, with the steps
// to get it) and Link to an Overleaf project (this document's project).
// Started as a port of khervedoc/overleaf_dialog.py.
import { useState } from 'react'
import { strip } from '../../core/py'
import { platform } from '../../platform'
import { openDialog, type Close } from './dialogHost'
import { N_, t } from '../../i18n'

// The actions app/actions/overleaf.ts opens it with, and its titles, for
// the translation extractor.
void [N_('Send to'), N_('Get from'), N_('Link to'),
  N_('Send to Overleaf'), N_('Get from Overleaf'), N_('Link to Overleaf')]

export const OVERLEAF_ACCOUNT_SETTINGS = 'https://www.overleaf.com/user/settings'

// How to get the token, in Overleaf's own words: shown by Set up Overleaf
// and in Preferences ▸ Overleaf.
export function TokenSteps() {
  return (<>
    <div>{t('kTeX works with Overleaf through Git, using a token from your Overleaf account. You set it up once; every document then uses it.')}</div>
    <ol className='ol-steps'>
      <li>{t('Sign in to overleaf.com and open Account Settings (Account, top right).')}{' '}
        <button type='button' className='ol-link' onClick={() => { void platform().openUrl(OVERLEAF_ACCOUNT_SETTINGS) }}>
          {t('Open Overleaf Account Settings')}</button></li>
      <li>{t('Scroll to Git Integration and click Generate token. Overleaf shows the token only once.')}</li>
      <li>{t('Copy the token (it starts with olp_) and paste it here.')}</li>
    </ol>
    <div className='dlg-muted'>{t('Git integration needs an Overleaf plan that includes it (Standard, Professional, or through your university). On a free plan, use Download for Overleaf (.zip) instead.')}</div>
  </>)
}

function SetupDialog({ token: token0, close }: { token: string; close: Close<string> }) {
  const [token, setToken] = useState(token0)
  return (
    <form className='dlg dlg-overleaf' role='dialog' aria-label={t('Set up Overleaf')}
      onSubmit={e => { e.preventDefault(); if (strip(token)) close(strip(token)) }}>
      <div className='dlg-title'>{t('Set up Overleaf')}</div>
      <div className='dlg-body'>
        <TokenSteps />
        <div className='dlg-form'>
          <label htmlFor='overleaf-token'>{t('Git token:')}</label>
          <input id='overleaf-token' type='password' autoFocus value={token} onChange={e => setToken(e.target.value)}
            placeholder='olp_…' autoComplete='off' />
        </div>
        <div className='dlg-muted'>{t('The token is kept in your system’s keychain, for all your documents (Preferences ▸ Overleaf).')}</div>
      </div>
      <div className='dlg-buttons'>
        <button type='submit' disabled={!strip(token)}>{t('Continue')}</button>
        <button type='button' onClick={() => close(null)}>{t('Cancel')}</button>
      </div>
    </form>
  )
}

function LinkDialog({ action, link: link0, close }: { action: string; link: string; close: Close<string> }) {
  const [link, setLink] = useState(link0)
  return (
    <form className='dlg dlg-overleaf' role='dialog' aria-label={t(`${action} Overleaf`)}
      onSubmit={e => { e.preventDefault(); if (strip(link)) close(strip(link)) }}>
      <div className='dlg-title'>{t(`${action} Overleaf`)}</div>
      <div className='dlg-body'>
        <div>
          {t('Collaborators edit the project on overleaf.com; kTeX sends your version there and gets theirs back as a document.')}<br /><br />
          {t('Open the project on Overleaf and copy the address from the browser.')}
        </div>
        <div className='dlg-form'>
          <label htmlFor='overleaf-link'>{t('Project link:')}</label>
          <input id='overleaf-link' autoFocus value={link} onChange={e => setLink(e.target.value)}
            placeholder='https://www.overleaf.com/project/…' />
        </div>
        <div className='dlg-muted'>{t('Each document has its own project. The Git token is set once, in Set up Overleaf.')}</div>
        <div className='dlg-muted'>{t('Comments: Overleaf keeps the comments and tracked changes of its Review panel to itself, so they never reach kTeX. Ask co-authors to write theirs in the text: a {0} line, {1}, or the changes package\'s {2}, {3} and {4}, which is how kTeX writes yours.',
          '%', '\\todo{note}', '\\highlight[id=Name, comment={note}]{words}', '\\added', '\\deleted')}</div>
      </div>
      <div className='dlg-buttons'>
        <button type='submit' disabled={!strip(link)}>{t(action)}</button>
        <button type='button' onClick={() => close(null)}>{t('Cancel')}</button>
      </div>
    </form>
  )
}

// Set up Overleaf: the trimmed token, or null when cancelled.
export function askOverleafToken(token = ''): Promise<string | null> {
  return openDialog<string>(close => <SetupDialog token={token} close={close} />)
}

// The project link for Send, Get or Link: trimmed, or null when cancelled.
export function askOverleaf(action: string, link = ''): Promise<string | null> {
  return openDialog<string>(close => <LinkDialog action={action} link={link} close={close} />)
}
