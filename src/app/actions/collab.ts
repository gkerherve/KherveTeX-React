// Review ▸ Co-authors and Review ▸ Sync: working on one document (or a
// project) with others. The window is ui/dialogs/CoAuthorsDialog.tsx, the
// sync app/collab.ts; this is the app's side of both:
//
//   - Sync (and every save of a shared document) sends your work and brings
//     your co-authors' in, merged, and reloads what changed where you were;
//   - every 90 seconds the shared copy is looked at: when a co-author has
//     sent changes, they come in at once if you have nothing unsaved, else
//     with your next save;
//   - a paragraph you both changed is reported, and is on the page as their
//     tracked changes for Accept / Reject.
import { readProjectJson } from '../../core/kdocz'
import { basename, dirname } from '../../core/paths'
import { platform } from '../../platform'
import { git } from '../../platform/git'
import { information, question, warning } from '../../platform/MessageBox'
import { setSetting, setting } from '../../platform/settings'
import { showCoAuthors } from '../../ui/dialogs/CoAuthorsDialog'
import { parseThread, mentions } from '../../core/commentThread'
import { editor } from '../../editor/controller'
import { commentSpans, reviewHooks } from '../../editor/reviewMargin'
import { promptItem } from '../../ui/dialogs/EditorDialogs'
import { registerActions, runAction } from '../actions'
import { CollabSession, names, type SyncResult } from '../collab'
import { docStem } from '../compile'
import { appStore } from '../store'
import { liveUi } from '../liveState'
import { userName } from './editor'
import { offerSaveBefore, openPath, save } from './file'
import { reloadCurrent, setPuller, setUploader } from './git'
import { githubSession, openGitHub } from './github'
import { session as projectSession } from './project'
import { t } from '../../i18n/index.ts'

function status(msg: string): void {
  appStore().set({ status: msg })
}

// Their edits as tracked changes, to accept or reject one by one (per
// shared folder): a supervisor's corrections.
const reviewKey = (folder: string) => `collab/review/${folder}`
export function reviewTheirs(folder: string): boolean {
  return setting<boolean>(reviewKey(folder), false)
}
export function setReviewTheirs(folder: string, on: boolean): void {
  setSetting(reviewKey(folder), on)
}

export function nowIso(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

let collab: CollabSession | null = null
function session(): CollabSession {
  if (!collab) {
    const pf = platform()
    const g = git()
    collab = new CollabSession({
      git: {
        commitAll: (d, m, s) => g.commitAll(d, m, s),
        fetch: (d, r) => g.fetch!(d, r),
        syncState: (d, r) => g.syncState!(d, r),
        fileAt: (d, o, p) => g.fileAt!(d, o, p),
        fastForward: (d, o) => g.fastForward!(d, o),
        commitMerge: (d, t, m, p) => g.commitMerge!(d, t, m, p),
        push: (d, r) => g.push(d, r),
        ensureIdentity: (d, n, e) => g.ensureIdentity?.(d, n, e) ?? Promise.resolve(false),
      },
      fs: { write: (p, d) => pf.writeFile(p, d), remove: p => pf.remove(p) },
      me: () => userName() || githubSession().user?.name || githubSession().user?.login || '',
      asChanges: () => { const f = sharedFolder(); return f ? reviewTheirs(f) : false },
      now: nowIso,
    })
  }
  return collab
}

// The file the open work is saved in: a project's main document, else the
// document; null while unsaved.
function workPath(): string | null {
  const s = appStore().get()
  return s.projectPath ?? s.path
}
function sharedFolder(): string | null {
  const p = workPath()
  return p ? dirname(p) : null
}

export function syncAvailable(): boolean {
  const g = git()
  return g.isAvailable() && !!g.fetch && !!g.syncState
}

// The page view's scroller and how far down it is, to come back to after a
// reload (the merged document replaces the open one).
function scroller(): HTMLElement | null {
  let el = document.querySelector<HTMLElement>('.kt-pages')?.parentElement ?? null
  while (el && !(el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement
  return el
}

// Run `change` (which replaces the open document) and come back to where
// the page view was.
export async function keepingPlace(change: () => Promise<void> | void): Promise<void> {
  const top = scroller()?.scrollTop ?? 0
  await change()
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 100))
    const sc = scroller()
    if (sc && sc.scrollHeight >= top) { sc.scrollTop = top; break }
  }
}

async function reloadKeepingPlace(): Promise<void> {
  await keepingPlace(async () => {
    const s = appStore().get()
    if (s.projectPath) await projectSession.openProjectFromPath(s.projectPath)
    else await reloadCurrent()
  })
}

// What others have said in the open document's comments: each comment and
// each reply not yours, to tell after a sync which of them are new.
function saidByOthers(): Map<string, string> {
  const out = new Map<string, string>()
  const ed = editor()
  if (!ed) return out
  const me = userName()
  for (const c of commentSpans(ed.view)) {
    const th = parseThread(c.note)
    for (const r of [{ author: c.author, time: c.timestamp, text: th.note }, ...th.replies]) {
      if (r.author !== me) out.set(JSON.stringify([r.author, r.time, r.text]), r.text)
    }
  }
  return out
}

// Your name in an @: as you sign, or your GitHub login.
reviewHooks.me = () => [userName(), githubSession().user?.name ?? '', githubSession().user?.login ?? ''].filter(Boolean)

let busy = false

// Sync now: save, send yours, bring theirs in. `quiet`: started by the app
// (a save, the watch), so no window unless something needs your eye.
export async function syncNow(quiet = false, saveFirst = true): Promise<SyncResult | null> {
  if (busy) {
    if (!quiet) status(t('A sync is already on its way…'))
    return null
  }
  if (!syncAvailable()) {
    if (!quiet) await warning('Sync (beta)', 'Working together needs the kTeX desktop app (git is not available in the browser version).')
    return null
  }
  // Live, everyone has the same text already; a merge on top of it would
  // bring the same edits in twice.
  if (liveUi().state !== 'off') {
    if (!quiet) await information('Sync (beta)', 'You are editing this document together live. Sync with GitHub again once the live session is over.')
    return null
  }
  const path = workPath()
  if (!path) {
    if (!quiet) await information('Sync (beta)', 'Save the document first, then share it with your co-authors (Review ▸ Co-authors).')
    return null
  }
  const folder = dirname(path)
  if (!(await git().getRemotes(folder).catch(() => [])).length) {
    if (!quiet && await question('Sync (beta)', 'This document is not shared yet.\n\nShare it with your co-authors now?')) await openCoAuthors()
    return null
  }
  busy = true
  try {
    if (saveFirst) await save()
    status(t('Syncing with your co-authors (beta)…'))
    const project = appStore().get().projectPath !== null
    const res = await session().sync(folder, project ? null : docStem(path), basename(path))
    await applyResult(res, quiet)
    return res
  } catch (e) {
    const msg = t('Sync (beta) failed: {0}', e instanceof Error ? e.message : String(e))
    status(msg)
    if (!quiet) await warning('Sync (beta)', msg)
    return null
  } finally {
    busy = false
  }
}

async function applyResult(res: SyncResult, quiet: boolean): Promise<void> {
  status(res.ok ? t('✔ Co-authors (beta): {0}', res.message) : t('⚠ Co-authors (beta): {0}', res.message))
  if (!res.ok) {
    if (!quiet) await warning('Sync (beta)', res.message)
    return
  }
  const open = appStore().get()
  const mine = (p: string) => p === open.path || p === open.projectPath || (open.projectPath !== null && dirname(p) === dirname(open.projectPath) && /\.ktex$/i.test(p))
  if (res.changed.some(mine)) {
    const before = saidByOthers()
    await reloadKeepingPlace()
    const fresh = [...saidByOthers()].filter(([k]) => !before.has(k)).map(([, text]) => text)
    const toMe = fresh.filter(text => mentions(text, reviewHooks.me())).length
    if (fresh.length) {
      const said = fresh.length === 1 ? t('1 new comment or reply') : t('{0} new comments and replies', fresh.length)
      status(`${t('✔ Co-authors (beta): {0}', res.message)} ${said}${toMe ? ` · ${t('You are mentioned (@) in {0} of them.', toMe)}` : ''}`)
    }
  }
  const who = names(res.authors)
  const notes: string[] = []
  const n = res.report.clashes, k = res.report.bothKept
  if (n) {
    notes.push(n === 1
      ? t('A paragraph you and {0} both changed: yours is kept, with {0}\'s version on it as tracked changes. Accept takes theirs, Reject keeps yours (Review ▸ Next goes from one to the next; Review ▸ Decisions lists them).', who)
      : t('{0} paragraphs you and {1} both changed: yours is kept, with {1}\'s version on it as tracked changes. Accept takes theirs, Reject keeps yours (Review ▸ Next goes from one to the next; Review ▸ Decisions lists them).', n, who))
  }
  if (k) {
    notes.push(k === 1
      ? t('A figure, table or equation you both changed: both versions are kept, one after the other. Delete the one you do not want.')
      : t('{0} figures, tables or equations you both changed: both versions are kept, one after the other. Delete the one you do not want.', k))
  }
  if (res.keptYours.length) {
    notes.push(t('Changed by both of you and kept as yours: {0}.', res.keptYours.map(p => basename(p)).join(', ')))
  }
  if (notes.length) await information('Synced with your co-authors (beta)', notes.join('\n\n'))
}

// ---- the watch: a co-author's changes, seen without asking ----

let watching = false
async function look(): Promise<void> {
  if (busy || liveUi().state !== 'off' || !syncAvailable() || document.hidden) return
  const folder = sharedFolder()
  if (!folder) return
  const g = git()
  if (!(await g.getRemotes(folder).catch(() => [])).length) return
  const [ok] = await g.fetch!(folder, 'origin').catch(() => [false, ''] as [boolean, string])
  if (!ok || busy) return
  const st = await g.syncState!(folder, 'origin').catch(() => null)
  if (!st || st.behind === 0) return
  // Nothing unsaved: theirs comes in now; else with your next save.
  if (!appStore().get().dirty) await syncNow(true, false)
  else status(t('↻ Co-authors (beta): {0} changed this document: it comes in when you save (or Review ▸ Sync).', names(st.authors)))
}

function watch(): void {
  if (watching || typeof window === 'undefined') return
  watching = true
  setInterval(() => { void look() }, 90_000)
  // A shared document just opened: what came in since, at once.
  let last: string | null = null
  const check = () => {
    const p = workPath()
    if (p !== last) {
      last = p
      if (p) setTimeout(() => { void look() }, 2500)
    }
  }
  const start = (tries = 0) => {
    try { appStore().subscribe(check) } catch { if (tries < 50) setTimeout(() => start(tries + 1), 20) }
  }
  start()
}

// ---- the window ----

export async function openCoAuthors(): Promise<void> {
  const pf = platform()
  await showCoAuthors({
    available: syncAvailable(),
    github: githubSession(),
    docPath: workPath,
    isProject: () => appStore().get().projectPath !== null,
    title: () => {
      const s = appStore().get()
      const p = s.projectPath ?? s.path
      return (s.projectPath ? projectSession.project?.meta.title : '') || (p ? p.replace(/^.*[\\/]/, '').replace(/\.[^.]*$/, '') : '')
    },
    save: () => save(),
    signIn: () => openGitHub(),
    sync: () => syncNow(false, true),
    review: () => { const f = sharedFolder(); return f ? reviewTheirs(f) : false },
    setReview: on => { const f = sharedFolder(); if (f) setReviewTheirs(f, on) },
    openUrl: url => { void pf.openUrl(url) },
    chooseFolder: async () => (await pf.openFolderDialog?.(t('Where to put the shared document'))) ?? null,
    openAction: id => { void runAction(id) },
    openDocument: async (path, all) => {
      let pick: string | null = path
      // A project: its main document (the one holding the project) opens
      // the whole of it - no question which chapter.
      const fa = { exists: (p: string) => pf.exists(p), read: (p: string) => pf.readFile(p), write: (p: string, d: Uint8Array) => pf.writeFile(p, d) }
      let main: string | null = null
      for (const p of all) if (/\.ktex$/i.test(p) && !main && await readProjectJson(p, fa).catch(() => null)) main = p
      if (main) pick = main
      else if (all.length > 1) {
        const dir = path.replace(/[\\/][^\\/]*$/, '')
        const list = all.map(p => (p.startsWith(dir) ? p.slice(dir.length + 1) : p))
        const chosen = await promptItem(t('Open the shared document'), t('The shared folder holds several documents. Open:'), list)
        pick = chosen === null ? null : all[list.indexOf(chosen)]
      }
      if (pick && await offerSaveBefore(t('opening {0}', pick.replace(/^.*[\\/]/, '')))) {
        // A project's main document opens the whole project.
        await openPath(pick)
      }
    },
  })
}

setUploader(async () => { if (!busy) await syncNow(true, false) })
setPuller(async () => { await syncNow(false, true) })
watch()

registerActions({
  coauthors: () => openCoAuthors(),
  sync: () => { void syncNow(false, true) },
})

