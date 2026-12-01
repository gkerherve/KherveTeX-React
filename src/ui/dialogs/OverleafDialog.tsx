// File > Share > Overleaf: the project link and a token, in plain words.
// A port of khervedoc/overleaf_dialog.py.
import { useState } from 'react'
import { strip } from '../../core/py'
import { openDialog, type Close } from './dialogHost'
import { N_, t } from '../../i18n'

// The actions app/actions/overleaf.ts opens it with, and its titles, for
// the translation extractor.
void [N_('Send to'), N_('Get from'), N_('Link to'),
  N_('Send to Overleaf'), N_('Get from Overleaf'), N_('Link to Overleaf')]

export interface OverleafAnswer {
  link: string
  token: string
}

function OverleafDialog({ action, link: link0, token: token0, close }: {
  action: string; link: string; token: string; close: Close<OverleafAnswer>
}) {
  const [link, setLink] = useState(link0)
  const [token, setToken] = useState(token0)
  const accept = () => close({ link: strip(link), token: strip(token) })
  return (
    <form className="dlg dlg-overleaf" role="dialog" aria-label={t(`${action} Overleaf`)}
      onSubmit={e => { e.preventDefault(); accept() }}>
      <div className="dlg-title">{t(`${action} Overleaf`)}</div>
      <div className="dlg-body">
        <div>
          {t('Collaborators edit the project on overleaf.com; kTeX sends your version there and gets theirs back as a document.')}<br /><br />
          {t('1. Open the project on Overleaf and copy the address from the browser.')}<br />
          {t('2. In Overleaf, open Account Settings › Git Integration and create a token.')}<br /><br />
          <span className="dlg-muted">{t('Git access needs an Overleaf plan that includes it. On a free plan, use File › Share › Download for Overleaf and upload the zip with Overleaf\'s New Project › Upload Project.')}</span>
        </div>
        <div className="dlg-form">
          <label htmlFor="overleaf-link">{t('Project link:')}</label>
          <input id="overleaf-link" autoFocus value={link} onChange={e => setLink(e.target.value)}
            placeholder="https://www.overleaf.com/project/…" />
          <label htmlFor="overleaf-token">{t('Git token:')}</label>
          <input id="overleaf-token" type="password" value={token} onChange={e => setToken(e.target.value)}
            placeholder="olp_…" autoComplete="off" />
        </div>
        <div className="dlg-muted">{t('The token is saved in your system\'s keychain, so you only enter it once. Clear the field to forget it.')}</div>
        <div className="dlg-muted">{t('Comments: Overleaf keeps the comments and tracked changes of its Review panel to itself, so they never reach kTeX. Ask co-authors to write theirs in the text: a {0} line, {1}, or the changes package\'s {2}, {3} and {4}, which is how kTeX writes yours.',
          '%', '\\todo{note}', '\\highlight[id=Name, comment={note}]{words}', '\\added', '\\deleted')}</div>
      </div>
      <div className="dlg-buttons">
        <button type="submit">{t(action)}</button>
        <button type="button" onClick={() => close(null)}>{t('Cancel')}</button>
      </div>
    </form>
  )
}

// OverleafDialog(action, link, token).exec(): the trimmed link and token, or
// null when cancelled.
export function askOverleaf(action: string, link = '', token = ''): Promise<OverleafAnswer | null> {
  return openDialog<OverleafAnswer>(close => (
    <OverleafDialog action={action} link={link} token={token} close={close} />
  ))
}
