// Share ▸ Edit together: one document open in several windows, everyone
// seeing the others type. The window is ui/dialogs/LiveDialog.tsx, the
// session app/live.ts.
import { dirname, join } from '../../core/paths'
import { packKtex } from '../../core/kdocz'
import { document as newDocument, paragraph, toJson, type Document } from '../../core/model'
import { editor } from '../../editor/controller'
import { parseLink, type LiveLink } from '../../live/crypto'
import type { WhyClosed } from '../../live/connection'
import { platform } from '../../platform'
import { information, messageBox, question, warning } from '../../platform/MessageBox'
import { setSetting } from '../../platform/settings'
import { promptText } from '../../ui/dialogs/EditorDialogs'
import { showLive } from '../../ui/dialogs/LiveDialog'
import { t } from '../../i18n'
import { registerActions, runAction } from '../actions'
import { docStem } from '../compile'
import type { LiveRecord, LiveSession } from '../live'
import { setLiveUi } from '../liveState'
import { appStore, replaceDoc } from '../store'
import { userName } from './editor'
import { fileAccess, offerSaveBefore, openPath } from './file'
import { setBundledBib } from './refs'

let session: LiveSession | null = null
let busy = false
let ending = false

const status = (s: string) => appStore().set({ status: s })

// ---- the sessions to come back to: with their keys, so kept as secrets ----

const SECRET = 'live-sessions'
const DAYS = 30
export async function liveRecords(): Promise<LiveRecord[]> {
  try {
    const all = JSON.parse(await platform().secretGet(SECRET) ?? '[]') as LiveRecord[]
    return all.filter(r => r?.room && r.key && r.token && Date.now() - r.at < DAYS * 86_400_000)
  } catch { return [] }
}
async function keep(r: LiveRecord): Promise<void> {
  const rest = (await liveRecords()).filter(x => x.room !== r.room)
  await platform().secretSet(SECRET, JSON.stringify([{ ...r, at: Date.now() }, ...rest].slice(0, 8))).catch(() => {})
}
export async function forget(room: string): Promise<void> {
  const rest = (await liveRecords()).filter(x => x.room !== room)
  await platform().secretSet(SECRET, rest.length ? JSON.stringify(rest) : '').catch(() => {})
}

function whyText(why: string, theirs = 0): string {
  switch (why as WhyClosed | 'offline') {
    case 'gone': return t('This session no longer exists: it was ended, or nobody used it for 30 days.')
    case 'denied': return t('This link no longer works: the person who shared the document has replaced it. Ask for the new one.')
    case 'version': return theirs ? t('This session uses kTeX v{0}, another version than yours. Update both to the newest kTeX, then join again.', theirs)
      : t('This session uses another version of kTeX. Update both to the newest kTeX, then join again.')
    case 'full': return t('This session is full.')
    case 'size': return t('This document is too large to edit together.')
    case 'busy': return t('Too many requests at once. Wait a minute, then try again.')
    case 'key': return t('This link is not complete or not right: the document cannot be read with it. Copy the whole link again.')
    case 'ended': return t('The live session was ended by the person who shared it. The document stays open here, as your own copy: save it to keep it.')
    default: return t('The live server cannot be reached. Check your internet connection, then try again.')
  }
}

function over(why: WhyClosed): void {
  const was = session
  session = null
  if (was?.reads) void runAction('mode:editing')
  if (why === 'left' || ending) return
  if (why === 'ended' || why === 'gone') { if (was) void forget(was.record.room) }
  void information('Edit together', whyText(why, was?.conn.theirApp) + (why === 'ended' ? '' : '\n\n' + t('The document stays open here, as your own copy.')))
}

async function myName(): Promise<string | null> {
  const has = userName()
  if (has) return has
  const r = await promptText(t('Your name'), t('Your name, as your co-authors see it beside your caret:'), '')
  if (!r?.trim()) return null
  setSetting('user/name', r.trim())
  return r.trim()
}

async function readyEditor() {
  for (let i = 0; i < 100; i++) {
    const e = editor()
    if (e) return e
    await new Promise(r => setTimeout(r, 100))
  }
  throw new Error('no editor')
}

export async function startLive(): Promise<string | null> {
  if (session || busy) return null
  const s = appStore().get()
  if (s.project) return t('A project of several documents cannot be edited together live yet. Open one document on its own, or share the project with Review ▸ Co-authors.')
  if (s.doc.meta.source_tex !== undefined) return t('A LaTeX file opened as it is cannot be edited together live. Use “Edit visually” first.')
  const name = await myName()
  if (!name) return ''
  busy = true
  setLiveUi({ state: 'connecting' })
  try {
    const { LiveSession } = await import('../live')
    session = await LiveSession.start(await readyEditor(), name, titleOf(), over)
    await keep(session.record)
    status(t('You are editing together: send the link to your co-authors.'))
    return null
  } catch (e) {
    session = null
    setLiveUi(null)
    return whyText((e as Error).message)
  } finally { busy = false }
}

function titleOf(): string {
  const s = appStore().get()
  return (s.path ? docStem(s.path) : '') || s.doc.meta.title || t('Untitled')
}

// Joins with a link, or comes back to a session (`record`).
export async function joinLive(link: LiveLink, record: LiveRecord | null = null): Promise<string | null> {
  if (busy) return null
  if (session) return t('Leave the session you are in first.')
  record ??= (await liveRecords()).find(r => r.room === link.room && r.token === link.token) ?? null
  const name = await myName()
  if (!name) return ''
  if (!(await offerSaveBefore(t('joining the live session')))) return ''
  busy = true
  setLiveUi({ state: 'connecting' })
  let s: LiveSession | null = null
  try {
    const ed = await readyEditor()
    const { LiveSession } = await import('../live')
    s = await LiveSession.connect(record ?? link, record, name, over)
    // Your own file of it, when it is where it was: it goes on as that file.
    const path = record?.path && await platform().exists(record.path).catch(() => false) ? record.path : null
    let mine: Document | null = null
    if (path) {
      if (appStore().get().path !== path) await openPath(path)
      if (appStore().get().path === path) mine = appStore().get().doc
    }
    if (!mine) {
      replaceDoc(newDocument([paragraph([])], s.meta()), { path: null, dirty: false })
      setBundledBib('')
    }
    await s.makeFolder()
    const before = mine ? toJson(mine) : ''
    await s.attach(ed)
    ed.flushExport()
    // What was written in the file outside the session is not lost.
    if (mine && path && before !== toJson(appStore().get().doc)) {
      const copy = join(dirname(path), `${docStem(path)} ${t('(before joining)')}.ktex`)
      await platform().writeFile(copy, await packKtex(mine, dirname(path), fileAccess())).catch(() => {})
    }
    session = s
    if (s.reads) await runAction('mode:viewing')
    await keep({ ...s.record, title: s.record.title || s.title || titleOf() })
    status(s.reads ? t('You are reading this document live.') : t('You are editing together.'))
    return null
  } catch (e) {
    const why = (e as Error).message
    if (s) await s.leave().catch(() => {})
    session = null
    setLiveUi(null)
    if (why === 'gone' && record) await forget(record.room)
    return whyText(why, s?.conn.theirApp)
  } finally { busy = false }
}

export async function leaveLive(): Promise<void> {
  await session?.leave()
  status(t('You left the live session. The document here is now your own copy.'))
}

export async function endLive(): Promise<string | null> {
  const s = session
  if (!s || !(await question('Edit together', t('End the session for everyone?\n\nThe links stop working and the document is removed from the live server. Everyone keeps the copy they have open.')))) return ''
  ending = true
  try {
    await s.conn.end()
    await s.leave()
    await forget(s.record.room)
    status(t('The live session is over. The document here is your own copy.'))
    return null
  } catch { return whyText('offline') } finally { ending = false }
}

export async function newLink(role: 'edit' | 'view'): Promise<string | null> {
  if (!session) return ''
  const answer = await messageBox({
    title: 'Edit together', icon: 'question',
    text: t('Make a new link?\n\nThe old one stops working at once, also for those who are here with it.'),
    buttons: [{ label: 'New link', default: true }, { label: 'Cancel' }],
  })
  if (answer !== 'New link') return ''
  try {
    await session.relink(role)
    await keep(session.record)
    return null
  } catch { return whyText('offline') }
}

// kTeX online opened with a link.
export async function joinFromAddress(): Promise<boolean> {
  const link = parseLink(location.hash)
  if (!link) { await warning('Edit together', whyText('key')); return false }
  const why = await joinLive(link)
  if (why) await warning('Edit together', why)
  return why === null
}
if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => { if (location.hash.startsWith('#live=') && !session) void joinFromAddress() })
}

export async function openLive(): Promise<void> {
  await showLive({
    start: startLive, leave: leaveLive, end: endLive, newLink, records: liveRecords,
    join: async text => { const l = parseLink(text); return l ? joinLive(l) : whyText('key') },
    resume: r => joinLive(r, r),
    forget,
    copy: text => navigator.clipboard.writeText(text),
  })
}

registerActions({ live_together: () => openLive() })
