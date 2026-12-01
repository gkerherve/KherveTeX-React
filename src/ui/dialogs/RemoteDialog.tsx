// Connect the document to a cloud git service (GitHub, GitLab, ...) so it
// is backed up online and can be shared: a port of khervedoc/remote_dialog.py.
//
// The dialog walks the user through the setup in plain words instead of
// git jargon; several remotes and SSH URLs still work, just not
// front-and-centre.
import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react'
import { platform } from '../../platform'
import { git } from '../../platform/git'
import { critical, information, question, warning } from '../../platform/MessageBox'
import { promptText } from './EditorDialogs'
import { openDialog, type Close } from './dialogHost'
import { t } from '../../i18n'
import './gitDialogs.css'

// The access key's letter underlined, where the (translated) label has it.
function underline(label: string, key: string) {
  const at = label.toLowerCase().indexOf(key)
  if (at < 0) return label
  return <>{label.slice(0, at)}<u>{label[at]}</u>{label.slice(at + 1)}</>
}

function Intro({ connected }: { connected: boolean }) {
  // The intro adapts to whether a remote already exists.
  if (connected) return <div className='rem-intro'><b>{t('Your document is connected to:')}</b></div>
  return (
    <div className='rem-intro'>
      <b>{t('Connect your document to a cloud service')}</b><br /><br />
      {t('This lets you:')}<br />
      &nbsp;&nbsp;{'•'} {t('Back up your work online automatically')}<br />
      &nbsp;&nbsp;{'•'} {t('Share your document with collaborators')}<br />
      &nbsp;&nbsp;{'•'} {t('Download changes others have made')}<br /><br />
      <b>{t('How to get started:')}</b><br />
      &nbsp;&nbsp;{t('1. Create a repository on')} <a href='https://github.com/new'>GitHub</a>,{' '}
      <a href='https://gitlab.com/projects/new'>GitLab</a>{t(', or similar')}<br />
      &nbsp;&nbsp;{t('2. Copy the repository URL (it looks like {0})', 'https://github.com/you/my-paper.git')}<br />
      &nbsp;&nbsp;{t('3. Click "Add connection" below and paste the URL')}
    </div>
  )
}

function RemoteDialog({ repoDir, connected, close }: { repoDir: string; connected: boolean; close: Close<void> }) {
  const g = git()
  const rootRef = useRef<HTMLDivElement>(null)
  const [remotes, setRemotes] = useState<[string, string][]>([])
  const [row, setRow] = useState(-1)

  // _refresh
  const refresh = useCallback(async () => {
    const r = await g.getRemotes(repoDir)
    setRemotes(r)
    setRow(r.length ? 0 : -1)
  }, [g, repoDir])

  useEffect(() => { void refresh() }, [refresh])

  // setOpenExternalLinks(True): links open in the browser, not the app.
  const openLink = (e: MouseEvent) => {
    const a = (e.target as Element).closest('a[href]') as HTMLAnchorElement | null
    if (!a) return
    e.preventDefault()
    void platform().openUrl(a.href)
  }

  const add = async () => {
    const existing = new Set((await g.getRemotes(repoDir)).map(([n]) => n))
    const defaultName = existing.has('origin') ? '' : 'origin'
    const typed = await promptText(t('Add connection'), t('Connection name (most people use "origin"):'), defaultName)
    const name = (typed ?? '').trim()
    if (typed === null || !name) return
    if (existing.has(name)) {
      await warning(t('Already exists'),
        t('A connection called "{0}" already exists.', name) + '\n\n' + t('Use "Edit URL" to change where it points.'))
      return
    }
    const typedUrl = await promptText(t('Add connection'),
      t('Paste the repository URL here:') + '\n\n'
      + t('Examples:') + '\n'
      + '  https://github.com/username/my-paper.git\n'
      + '  git@github.com:username/my-paper.git')
    const url = (typedUrl ?? '').trim()
    if (typedUrl === null || !url) return
    if (!(await g.setRemote(repoDir, name, url))) {
      await critical(t('Could not add connection'), t('Something went wrong. Make sure the URL is valid and try again.'))
      return
    }
    await refresh()
    await information(t('Connected!'),
      t('Your document is now linked to:') + `\n\n  ${url}\n\n`
      + t('From now on, every time you save your document it will automatically be uploaded there.') + '\n\n'
      + t('You can also use Git → Download latest to get changes from collaborators.'))
  }

  const edit = async () => {
    const cur = remotes[row]
    if (!cur) {
      await information(t('Edit URL'), t('Select a connection in the list first.'))
      return
    }
    const [name, oldUrl] = cur
    const typed = await promptText(t('Edit "{0}"', name), t('New URL for "{0}":', name), oldUrl)
    const newUrl = (typed ?? '').trim()
    if (typed === null || !newUrl || newUrl === oldUrl) return
    if (!(await g.setRemote(repoDir, name, newUrl))) {
      await critical(t('Could not update'), t('Failed to update the URL. Make sure it is valid.'))
      return
    }
    await refresh()
  }

  const remove = async () => {
    const cur = remotes[row]
    if (!cur) {
      await information(t('Remove connection'), t('Select a connection in the list first.'))
      return
    }
    const [name] = cur
    const confirm = await question(t('Remove connection'),
      t('Remove the connection "{0}"?', name) + '\n\n'
      + t('This only removes the link from this computer — nothing is deleted on the server. You can always re-add it later.'))
    if (!confirm) return
    if (!(await g.removeRemote(repoDir, name))) {
      await critical(t('Could not remove'), t('Failed to remove "{0}". Try again or restart the app.', name))
      return
    }
    await refresh()
  }

  return (
    <div ref={rootRef} className='dlg dlg-remote' role='dialog' aria-label={t('Connect to cloud')}>
      <div className='dlg-title'>{t('Connect to cloud')}</div>
      <div className='dlg-body rem-body' onClick={openLink}>
        <Intro connected={connected} />
        <div className='rem-table'>
          <table>
            <thead><tr><th className='rem-name'>{t('Name')}</th><th>URL</th></tr></thead>
            <tbody>
              {remotes.map(([n, u], i) => (
                <tr key={n} className={i === row ? 'selected' : ''} onMouseDown={() => setRow(i)}>
                  <td className='rem-name' title={n}>{n}</td>
                  <td title={u}>{u}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className='rem-buttons'>
          <button type='button' accessKey='a' title={t("Add a new cloud link (you'll need the repository URL)")}
            onClick={() => void add()}>{'➕'} {underline(t('Add connection'), 'a')}</button>
          <button type='button' accessKey='e' title={t('Change the URL of the selected connection')}
            onClick={() => void edit()}>{'✏'} {underline(t('Edit URL'), 'e')}</button>
          <button type='button' accessKey='r' title={t('Remove this connection (does NOT delete anything on the server)')}
            onClick={() => void remove()}>{'✖'} {underline(t('Remove'), 'r')}</button>
        </div>
        <div className='rem-help'>
          <b>{t('Where do I find the URL?')}</b> {t('On GitHub, go to your repository page and click the green "Code" button — copy the HTTPS link. It looks like:')}{' '}
          <code>https://github.com/username/repo.git</code>
        </div>
      </div>
      <div className='dlg-buttons'>
        <button type='button' autoFocus onClick={() => close(null)}>{t('Close')}</button>
      </div>
    </div>
  )
}

// RemoteDialog(repo_dir, parent).exec()
export async function openRemoteDialog(repoDir: string): Promise<void> {
  const connected = (await git().getRemotes(repoDir)).length > 0
  await openDialog<void>(close => <RemoteDialog repoDir={repoDir} connected={connected} close={close} />)
}
