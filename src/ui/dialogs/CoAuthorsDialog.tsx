// Review ▸ Co-authors: working on one document with others. In order:
//   1. sign in to GitHub (once; the GitHub window does it);
//   2. share the document - a private repository is made for it;
//   3. invite co-authors by their GitHub name - GitHub emails them, and they
//      open it here, under "Invited to work with you";
//   4. Sync (Review ▸ Sync, or simply saving) sends your work and brings
//      theirs in, merged.
// The app's side is app/actions/collab.ts; the sync itself app/collab.ts.
import { useEffect, useState } from 'react'
import * as gh from '../../core/github'
import { coAuthors, type GitHubSession } from '../../app/github'
import type { SyncResult } from '../../app/collab'
import { openDialog, type Close } from './dialogHost'
import './gitDialogs.css'

export interface CoAuthorsEnv {
  // Git is there (the desktop app).
  available: boolean
  github: GitHubSession
  // The work's file (a project's main document), null while unsaved.
  docPath: () => string | null
  isProject: () => boolean
  // What the shared place is named after: the project's title, else the
  // document's name.
  title: () => string
  save: () => Promise<void>
  // The GitHub window, to sign in.
  signIn: () => Promise<void>
  sync: () => Promise<SyncResult | null>
  review: () => boolean
  setReview: (on: boolean) => void
  openUrl: (url: string) => void
  chooseFolder: () => Promise<string | null>
  openDocument: (path: string, all: string[]) => Promise<void>
  // Another command (the GitHub window, other Git servers).
  openAction: (id: string) => void
}

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e))
const folderOf = (p: string) => p.replace(/[\\/][^\\/]*$/, '')
const stemOf = (p: string) => p.replace(/^.*[\\/]/, '').replace(/\.[^.]*$/, '')

function CoAuthorsDialog({ env, close }: { env: CoAuthorsEnv; close: Close<void> }) {
  const s = env.github
  const [, setTick] = useState(0)
  const redraw = () => setTick(t => t + 1)
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [docPath, setDocPath] = useState(env.docPath())
  const [repo, setRepo] = useState<string | null>(null)
  const [people, setPeople] = useState<gh.Collaborator[]>([])
  const [invited, setInvited] = useState<gh.RepoInvitation[]>([])
  const [mine, setMine] = useState<gh.MyInvitation[]>([])
  const [who, setWho] = useState('')
  const [review, setReview] = useState(env.review())

  const work = async (what: string, f: () => Promise<void>) => {
    setBusy(what)
    setMessage(null)
    try {
      await f()
    } catch (e) {
      setMessage({ ok: false, text: errText(e) })
    } finally {
      setBusy('')
      redraw()
    }
  }

  const refresh = async () => {
    const p = env.docPath()
    setDocPath(p)
    const r = p ? await s.connectedRepo(folderOf(p)) : null
    setRepo(r)
    if (s.user) {
      setMine(await gh.myInvitations(s.host.fetch, s.token).catch(() => []))
      if (r) {
        const c = await coAuthors(s, r).catch(() => ({ people: [] as gh.Collaborator[], invited: [] as gh.RepoInvitation[] }))
        setPeople(c.people)
        setInvited(c.invited)
      }
    }
  }

  useEffect(() => {
    if (!env.available) return
    void work('Looking at who works on this document…', async () => {
      if (!s.user) await s.restore()
      await refresh()
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const signIn = () => work('', async () => { await env.signIn(); if (!s.user) await s.restore(); await refresh() })
  const saveFirst = () => work('Saving…', async () => { await env.save(); await refresh() })
  const share = () => work('Sharing on GitHub…', async () => {
    const name = env.title() || stemOf(docPath!)
    const [ok, msg, made] = await s.publish(docPath!, name, true, env.isProject())
    setMessage({ ok, text: ok ? `Shared: ${made?.full_name ?? name} (private - only the people you invite can see it). Now invite your co-authors.` : msg })
    await refresh()
  })
  const invite = () => work(`Inviting ${who}…`, async () => {
    const fresh = await gh.inviteCollaborator(s.host.fetch, s.token, repo!, who)
    setMessage({ ok: true, text: fresh
      ? `${who} is invited: GitHub emails them. They open it in kTeX under Review ▸ Co-authors ▸ Invited to work with you.`
      : `${who} can already work on it.` })
    setWho('')
    await refresh()
  })
  const remove = (login: string) => work('', async () => {
    await gh.removeCollaborator(s.host.fetch, s.token, repo!, login)
    await refresh()
  })
  const cancel = (inv: gh.RepoInvitation) => work('', async () => {
    await gh.cancelInvitation(s.host.fetch, s.token, repo!, inv.id)
    await refresh()
  })
  const sync = () => work('Syncing…', async () => {
    const r = await env.sync()
    if (r) setMessage({ ok: r.ok, text: r.message })
    await refresh()
  })
  const accept = (inv: gh.MyInvitation) => work(`Opening ${inv.repository.full_name}…`, async () => {
    await gh.acceptInvitation(s.host.fetch, s.token, inv.id)
    const parent = await env.chooseFolder()
    if (!parent) { setMessage({ ok: true, text: 'Accepted. Open it later from here, or with File ▸ Share ▸ GitHub ▸ Open from GitHub.' }); await refresh(); return }
    const [ok, msg, dest, docs] = await s.download(inv.repository, parent)
    if (!ok) { setMessage({ ok: false, text: msg }); return }
    if (!docs.length) { setMessage({ ok: true, text: `Downloaded to ${dest}: it holds no kTeX document yet.` }); return }
    close()
    await env.openDocument(docs[0], docs)
  })

  const me = s.user?.login ?? ''
  const owner = repo ? repo.split('/')[0] : ''

  return (
    <div className='dlg dlg-github dlg-coauthors' role='dialog' aria-label='Co-authors (beta)'
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close() } }}>
      <div className='dlg-title'>Co-authors <span className='beta-tag'>beta</span></div>
      <div className='dlg-body'>
        <p className='ca-beta' role='note'><span className='beta-tag'>beta</span> Working together is new: it works, but it has
          not yet been tried with real co-authors. Keep a copy of important documents, and tell us what goes wrong
          (Help ▸ Send feedback).</p>
        <p className='ca-intro'>Work on one document together, each in your own copy. <b>Sync</b> - or simply saving - sends
          your work and brings theirs in. Edits in different places are both kept; a paragraph you both changed keeps yours,
          with theirs on it as tracked changes, signed with their name: <b>Accept</b> takes theirs, <b>Reject</b> keeps yours.</p>

        {!env.available ? (
          <section className='gh-section'>
            <p>Working together needs the kTeX desktop app: the online version cannot keep a shared copy.</p>
          </section>
        ) : !s.user ? (
          <section className='gh-section'>
            <h3>1. Sign in to GitHub</h3>
            <p>The shared copy is kept on GitHub, private to you and the people you invite. Sign in once on this computer
              (a free GitHub account is enough).</p>
            <div className='gh-row'><button type='button' onClick={() => void signIn()}>Sign in to GitHub…</button></div>
          </section>
        ) : !docPath ? (
          <section className='gh-section'>
            <h3>2. Save the document</h3>
            <div className='gh-row'>
              <span>Save it first; then it can be shared.</span>
              <button type='button' onClick={() => void saveFirst()}>Save…</button>
            </div>
          </section>
        ) : !repo ? (
          <section className='gh-section'>
            <h3>2. Share {env.isProject() ? 'the project' : 'the document'}</h3>
            <p>A private place is made for it on GitHub (<b>{gh.repoName(env.title() || stemOf(docPath))}</b>, in your account): only you
              and the co-authors you invite can see it.</p>
            <div className='gh-row'><button type='button' className='ca-primary' disabled={!!busy} onClick={() => void share()}>
              Share {env.isProject() ? 'the project' : 'this document'}</button></div>
          </section>
        ) : (
          <>
            <section className='gh-section'>
              <h3>Shared as <a href={gh.webUrl(repo)} onClick={e => { e.preventDefault(); env.openUrl(gh.webUrl(repo)) }}>{repo}</a></h3>
              <div className='ca-people' role='list' aria-label='Co-authors'>
                {people.map(p => (
                  <div key={p.login} className='ca-person' role='listitem'>
                    <span className='ca-dot' />
                    <b>{p.login}</b>
                    {p.login === me && <span className='gh-tag'>you</span>}
                    {p.login === owner && <span className='gh-tag'>owner</span>}
                    {me === owner && p.login !== me && (
                      <button type='button' className='ca-small' title={`${p.login} can no longer change it (their copy stays theirs)`}
                        onClick={() => void remove(p.login)}>Remove</button>)}
                  </div>
                ))}
                {invited.map(i => (
                  <div key={i.id} className='ca-person invited' role='listitem'>
                    <span className='ca-dot' />
                    <b>{i.invitee?.login ?? '?'}</b><span className='gh-tag'>invited</span>
                    <button type='button' className='ca-small' onClick={() => void cancel(i)}>Cancel</button>
                  </div>
                ))}
              </div>
              <form className='gh-row' onSubmit={e => { e.preventDefault(); void invite() }}>
                <span>Invite a co-author:</span>
                <input value={who} placeholder='their GitHub username' aria-label='GitHub username of the co-author'
                  onChange={e => setWho(e.target.value)} />
                <button type='submit' disabled={!who.trim() || !!busy}>Invite</button>
              </form>
            </section>
            <section className='gh-section'>
              <div className='gh-row'>
                <button type='button' className='ca-primary' disabled={!!busy} onClick={() => void sync()}>Sync now</button>
                <span className='gh-muted'>Saving syncs too, and their changes come in by themselves when you have nothing unsaved.</span>
              </div>
              <label className='ca-check'>
                <input type='checkbox' checked={review} onChange={e => { env.setReview(e.target.checked); setReview(e.target.checked) }} />
                Bring their edits in as tracked changes, to accept or reject one by one (a supervisor's corrections)
              </label>
            </section>
          </>
        )}

        {env.available && s.user && mine.length > 0 && (
          <section className='gh-section'>
            <h3>Invited to work with you</h3>
            {mine.map(inv => (
              <div key={inv.id} className='gh-row'>
                <span><b>{inv.inviter?.login ?? 'Someone'}</b> invites you to <b>{inv.repository.full_name}</b>.</span>
                <button type='button' disabled={!!busy} onClick={() => void accept(inv)}>Accept and open…</button>
              </div>
            ))}
          </section>
        )}

        {env.available && (
          <p className='ca-more'>Also: <a href='#' onClick={e => { e.preventDefault(); close(); env.openAction('github') }}>the GitHub
            window</a> (publish to, or open from, any of your repositories) · <a href='#' onClick={e => { e.preventDefault(); close();
            env.openAction('configure_remotes') }}>other Git servers (GitLab…)</a> · co-authors on Overleaf: Compile ▸ Overleaf, or Share.</p>
        )}

        {(busy || message) && (
          <div className={'gh-status' + (message && !message.ok ? ' error' : '')} role='status'>
            {busy || message?.text}
          </div>
        )}
      </div>
      <div className='dlg-buttons'>
        <button type='button' onClick={() => close()}>Close</button>
      </div>
    </div>
  )
}

export function showCoAuthors(env: CoAuthorsEnv): Promise<void | null> {
  return openDialog<void>(close => <CoAuthorsDialog env={env} close={close} />)
}
