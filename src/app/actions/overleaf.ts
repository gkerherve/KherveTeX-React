// File > Share (and the Review tab's Share group): Send to Overleaf, Get
// changes from Overleaf, Download for Overleaf. MainWindow._overleaf_send,
// _overleaf_get and _export_latex_zip in khervedoc/mainwindow.py.
//
// The git calls go through the OverleafIo set with setOverleafIo (git2-rs in
// the desktop app). Until one is set, the git command-line client is run
// through the platform, so Overleaf works wherever git is installed.
import { unzipSync } from 'fflate'
import { exportLatexZip } from '../../core/kdocz'
import type { FileAccess } from '../../core/kdocz'
import { gitUrl } from '../../core/overleaf'
import { cliOverleafIo } from '../../core/overleafCli'
import * as overleaf from '../../core/overleaf'
import { overleafHost, overleafIo, setOverleafHost, setOverleafIo } from '../../core/overleafIo'
import type { OverleafHost, OverleafIo } from '../../core/overleafIo'
import { basename, dirname, isAbsolute, join, suffix, withSuffix } from '../../core/paths'
import { platform } from '../../platform'
import { information, question, warning } from '../../platform/MessageBox'
import { loadSettings, setSetting, setting } from '../../platform/settings'
import { askOverleaf, askOverleafToken } from '../../ui/dialogs/OverleafDialog'
import { registerActions, runAction } from '../actions'
import { appStore, replaceDoc } from '../store'
import { PREFS_EVENT, pref } from '../prefs'
import type { Document } from '../../core/model'
import { describeMerge } from '../../core/docMerge'
import { importTex } from '../../core/importers'
import type { MainFile } from '../../core/overleaf'
import { baseFromJson, baseToJson, changedOnOverleaf, figuresByContent, figuresByPath, mergeOverleafVersion, picturesFor, sentBase, sharedWithBase,
  type OverleafBase } from '../../core/overleafMerge'
import { strip } from '../../core/py'
import { names } from '../collab'
import { keepingPlace, nowIso } from './collab'
import { session as projectSession } from './project'
import * as projectStore from '../../core/projectStore'
import type { StoreFs } from '../../core/projectStore'
import { masterChanges, mergeChapterFromOverleaf, projectBaseFromJson, projectBaseToJson, projectLatex,
  type ChapterSource, type ProjectBase } from '../../core/overleafProject'
import { chapterStem } from '../../core/serializer'
import { onAfterSave, save, showMessage } from './file'
import { setCommandChecked } from '../../ui/commands'
import { latexPackageExtras, refreshKherverefBib } from './refs'
import { N_, t } from '../../i18n/index.ts'

// The Overleaf git token, for this run only: never written to disk.
let overleafToken = ''

function platformFs(): FileAccess {
  const p = platform()
  return { exists: p.exists, read: p.readFile, write: p.writeFile }
}

const isMac = () => typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform)
const isWindows = () => typeof navigator !== 'undefined' && /Win/i.test(navigator.platform)

// The host MainWindow is, over the platform layer.
function platformHost(): OverleafHost {
  const p = platform()
  return {
    fs: platformFs(),
    // Where QSettings("kherveDOC", "kherveDOC") keeps its file: the clones
    // sit beside it as in the Python app.
    settingsDir: async () => {
      const home = await p.homeDir()
      if (isMac()) return join(home, 'Library/Preferences')
      if (isWindows()) return join(home, 'AppData/Roaming/kherveDOC')
      return join(home, '.config/kherveDOC')
    },
    settingValue: (key) => {
      const v = setting<unknown>(key, null)
      return typeof v === 'string' ? v : null
    },
    setSettingValue: (key, value) => setSetting(key, value),
    saveFileDialog: (title, defaultName, filter) => p.saveFileDialog({ title, defaultName, filters: [filter] }),
    cwd: () => '.',
    kherverefBib: (doc) => refreshKherverefBib(doc),
  }
}

function host(): OverleafHost {
  try {
    return overleafHost()
  } catch {
    setOverleafHost(platformHost())
    return overleafHost()
  }
}

// The git command line, through the platform.
export function platformGitIo(): OverleafIo {
  const p = platform()
  return cliOverleafIo({
    fs: platformFs(), run: (prog, args, o) => p.run(prog, args, o), listDir: d => p.listDir(d),
    mkdir: d => p.mkdir(d), remove: f => p.remove(f),
  })
}

function io(): OverleafIo {
  try {
    return overleafIo()
  } catch {
    setOverleafIo(platformGitIo())
    return overleafIo()
  }
}

// The project a document is linked to; a whole project (a thesis) is linked
// as one, by its main document.
function overleafLinkKey(): string {
  const s = appStore().get()
  return s.projectPath ? overleaf.linkKey(s.projectPath, null) : overleaf.linkKey(s.path, s.projectPath, s.docId)
}

// AutoSync is the open document's own (the switch on the title bar): on
// for it, it says nothing of the others. Kept beside its link. A saved
// document that synced while AutoSync was one switch for all keeps it.
const autoKey = () => `${overleafLinkKey()}#autosync`
export function overleafAutoSyncOn(): boolean {
  try {
    const h = host()
    if (!h.settingValue(overleafLinkKey())) return false
    const v = h.settingValue(autoKey())
    if (v !== null) return v === 'on'
    const s = appStore().get()
    return !!pref('overleaf/auto_sync') && !!(s.path || s.projectPath)
  } catch {
    return false
  }
}
function setAutoSync(on: boolean): void {
  host().setSettingValue(autoKey(), on ? 'on' : 'off')
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(PREFS_EVENT))
}

// Co-authors' edits as tracked changes under their names, to accept or
// reject one by one (who wrote what): the open document's own choice, off
// unless asked for. Off, an edit only they made comes in as plain text; a
// paragraph you both changed is tracked either way.
const reviewKey = () => `${overleafLinkKey()}#review`
export function overleafReviewTheirs(): boolean {
  try {
    return host().settingValue(reviewKey()) === 'on'
  } catch {
    return false
  }
}
export function setOverleafReviewTheirs(on: boolean): void {
  host().setSettingValue(reviewKey(), on ? 'on' : 'off')
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(PREFS_EVENT))
}

// The Git token is one per Overleaf account: remembered in the system
// keychain, so it is typed once (the Python app kept it in memory only).
const TOKEN_KEY = 'overleaf-git-token'

async function savedToken(): Promise<string> {
  if (overleafToken) return overleafToken
  try {
    overleafToken = (await platform().secretGet(TOKEN_KEY)) ?? ''
  } catch { /* no keychain: ask each session */ }
  return overleafToken
}

// Set up Overleaf: the account's Git token, once for every document. An
// empty token forgets it.
export async function overleafTokenSaved(): Promise<boolean> {
  return !!(await savedToken())
}
export async function setOverleafToken(token: string): Promise<boolean> {
  token = strip(token)
  overleafToken = token
  if (askAgain === 'token') askAgain = false
  try {
    await platform().secretSet(TOKEN_KEY, token)
    return true
  } catch (exc) {
    await warning('Overleaf', t('The token could not be saved in the keychain, so it is kept until you quit:\n{0}', exc instanceof Error ? exc.message : String(exc)))
    return false
  }
}

// The token, asked for (Set up Overleaf) when there is none yet or
// Overleaf refused it; then the project, asked for when the document has
// none, Overleaf could not find it, or `pick` (Link to an Overleaf
// project) says so.
async function askOverleafLink(action: string, pick = false): Promise<[string, string] | null> {
  const h = host()
  await loadSettings()
  let token = await savedToken()
  if (!token || askAgain === 'token') {
    const answer = await askOverleafToken(token)
    if (answer === null) return null
    await setOverleafToken(answer)
    token = answer
  }
  let link = h.settingValue(overleafLinkKey()) ?? ''
  if (!link || pick || askAgain === 'link') {
    const answer = await askOverleaf(action, link)
    if (answer === null) return null
    link = answer
    h.setSettingValue(overleafLinkKey(), link)
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(PREFS_EVENT))
  }
  askAgain = false
  return [link, token]
}

// Set after Overleaf refused the token or could not find the project: the
// next Send or Get asks for that one again instead of retrying it.
let askAgain: false | 'token' | 'link' = false

// The project this document is linked to, as Save knows the file it was
// opened from: once a document has a link and the token is in the
// keychain, Send and Get run at once; only the first time (or after
// Overleaf refused them) is it asked for, as Save As is.
async function linkedOrAsk(action: string): Promise<[string, string] | null> {
  await loadSettings()
  const link = host().settingValue(overleafLinkKey()) ?? ''
  const token = await savedToken()
  if (link && token && !askAgain) return [link, token]
  return askOverleafLink(action)
}

function refused(exc: overleaf.OverleafError): false | 'token' | 'link' {
  if (/did not accept the token/i.test(exc.message)) return 'token'
  return /could not find that project|Paste the link|sharing link|does not look like an Overleaf/i.test(exc.message) ? 'link' : false
}

async function overleafCache(link: string): Promise<string> {
  return join(join(await host().settingsDir(), 'overleaf'), await overleaf.cacheKey(link))
}

// MainWindow._resolved_source_dir() or Path.cwd(): where relative figure
// paths resolve.
function sourceDir(): string {
  const path = appStore().get().path
  return path ? dirname(path) : host().cwd()
}

// What each git step is doing, in words, shown in the status bar with a
// seconds count so a slow connection still shows the app is at work.
const STEP_TEXT: Partial<Record<keyof OverleafIo, string>> = {
  clone: N_('Downloading the project from Overleaf'),
  fetch: N_('Connecting to Overleaf and checking for changes'),
  checkoutRemoteBranch: N_('Updating the local copy to Overleaf\'s version'),
  stageAll: N_('Preparing your files'),
  commit: N_('Saving this version'),
  push: N_('Uploading to Overleaf'),
}

// "project 6af0ef74…": which Overleaf project, in the status bar.
function projectLabel(link: string): string {
  const id = /project\/([0-9a-f]+)/i.exec(link)?.[1] ?? gitUrl(link).split('/').pop() ?? ''
  return id ? t('project {0}', `${id.slice(0, 8)}…`) : t('project')
}

function reporting(gitIo: OverleafIo, title: string): [OverleafIo, () => void] {
  let step = title, started = Date.now()
  const show = () => {
    const secs = Math.round((Date.now() - started) / 1000)
    appStore().set({ status: `${title}: ${t(step)}…${secs >= 2 ? ` (${secs} s)` : ''}` })
  }
  const timer = setInterval(show, 1000)
  const wrapped = { ...gitIo } as OverleafIo
  for (const [k, text] of Object.entries(STEP_TEXT) as [keyof OverleafIo, string][]) {
    const fn = gitIo[k] as unknown as (...a: unknown[]) => Promise<unknown>
    ;(wrapped as unknown as Record<string, unknown>)[k] = (...a: unknown[]) => {
      step = text
      started = Date.now()
      show()
      return fn.apply(gitIo, a)
    }
  }
  show()
  return [wrapped, () => clearInterval(timer)]
}

// ---- the base: what this document and the Overleaf project last had in
// common (core/overleafMerge.ts). Kept per project and document, in the
// settings folder; after a get or a send that is not saved yet it waits in
// memory and is written with the document's next save, so the file on disk
// and its base always go together.

type Base = OverleafBase & { commit?: string | null; path?: string | null }
// `serial`: the open document's (another document opened since is not it).
let pending: { link: string; path: string | null; data: string; serial: number } | null = null

async function baseFile(link: string, path: string | null): Promise<string> {
  return join(join(await host().settingsDir(), 'overleaf'), `base-${await overleaf.cacheKey(`${link}\n${path ?? ''}`)}.json`)
}

async function loadBase(link: string): Promise<Base | null> {
  const path = appStore().get().path
  if (pending && pending.link === link && pending.path === path && pending.serial === appStore().get().docSerial) {
    return baseFromJson(pending.data)
  }
  try {
    return baseFromJson(await platform().readText(await baseFile(link, path)))
  } catch {
    return null
  }
}

async function writeBase(link: string, path: string | null, data: string): Promise<void> {
  const file = await baseFile(link, path)
  await platform().mkdir(dirname(file))
  await platform().writeText(file, data)
}

async function keepBase(link: string, base: OverleafBase, commit: string | null): Promise<void> {
  const s = appStore().get()
  const data = baseToJson(base, { commit, path: s.path })
  if (s.path && !s.dirty) {
    await writeBase(link, s.path, data)
    pending = null
  } else {
    pending = { link, path: s.path, data, serial: s.docSerial }
  }
}

onAfterSave(async (folder, name) => {
  if (!pending) return
  const path = join(folder, name)
  if ((pending.path !== path && pending.path !== null) || pending.serial !== appStore().get().docSerial) return
  const { link, data } = pending
  pending = null
  await writeBase(link, path, data).catch(() => {})
  // A document saved for the first time keeps its Overleaf project.
  const h = host()
  if (!h.settingValue(overleaf.linkKey(path, null))) h.setSettingValue(overleaf.linkKey(path, null), link)
})

// An Untitled document saved: its link and its AutoSync go with it to its
// file (they were its own, by its identity).
onAfterSave(async (folder, name) => {
  const s = appStore().get()
  if (s.projectPath) return
  const h = host()
  const was = overleaf.linkKey(null, null, s.docId)
  const link = h.settingValue(was)
  if (!link) return
  const path = join(folder, name)
  if (!h.settingValue(overleaf.linkKey(path, null))) h.setSettingValue(overleaf.linkKey(path, null), link)
  for (const k of ['#autosync', '#review']) {
    const v = h.settingValue(`${was}${k}`)
    if (v && h.settingValue(`${overleaf.linkKey(path, null)}${k}`) === null) h.setSettingValue(`${overleaf.linkKey(path, null)}${k}`, v)
  }
  h.setSettingValue(was, '')
})

// The pictures of the open document, read where they are.
async function readOurs(path: string): Promise<Uint8Array | null> {
  const p = platform()
  const abs = isAbsolute(path) ? path : join(sourceDir(), path)
  return (await p.exists(abs).catch(() => false)) ? p.readFile(abs) : null
}

// Pictures that came from the Overleaf project: copied beside the
// document's own (or into a folder of their own), with their siblings.
async function placePictures(files: Map<string, string>, folder: string): Promise<Map<string, string>> {
  const p = platform()
  const out = new Map(files)
  let dir: string | null = null
  for (const f of files.values()) if (isAbsolute(f) && !f.startsWith(folder)) { dir = dirname(f); break }
  for (const [canon, f] of files) {
    if (isAbsolute(f) && !f.startsWith(folder)) continue
    const src = isAbsolute(f) ? f : join(folder, f)
    if (!(await p.exists(src).catch(() => false))) continue
    dir ??= await p.makeTempDir('ktex-overleaf-')
    const stemOf = basename(src).replace(/\.[^.]*$/, '')
    let dest = join(dir, basename(src))
    if (await p.exists(dest).catch(() => false)) dest = join(dir, `${canon.slice(5, 13)}-${basename(src)}`)
    await p.copy(src, dest)
    // A drawing's .svg and .pdf, a chart's .chart.json: beside it.
    for (const e of await p.listDir(dirname(src)).catch(() => [])) {
      if (e.isFile && e.name !== basename(src) && e.name.startsWith(stemOf + '.')) {
        await p.copy(e.path, join(dirname(dest), basename(dest).replace(/\.[^.]*$/, '') + e.name.slice(stemOf.length))).catch(() => {})
      }
    }
    out.set(canon, dest)
  }
  return out
}

let busy = false

// Who changed it on Overleaf since the base (Overleaf signs each change).
// A file of the Overleaf copy, by its path in the project.
function theirReader(folder: string, gitIo: OverleafIo): (f: string) => Promise<Uint8Array | null> {
  return async f => {
    const abs = isAbsolute(f) ? f : join(folder, f)
    return (await gitIo.fs.exists(abs)) ? gitIo.fs.read(abs) : null
  }
}

async function whoChanged(gitIo: OverleafIo, folder: string, base: { commit?: unknown } | null): Promise<string[]> {
  return (await gitIo.authorsSince?.(folder, typeof base?.commit === 'string' ? base.commit : null).catch(() => [])) ?? []
}

// Their Overleaf version, brought into the open document. Returns the
// paragraphs both changed (shown as their tracked changes), or null when
// nothing came in.
async function bringIn(link: string, folder: string, main: MainFile, base: Base, gitIo: OverleafIo,
  quiet: boolean): Promise<{ clashes: number } | null> {
  if (!(await changedOnOverleaf(base, main.tex, theirReader(folder, gitIo)))) return null
  const authors = await whoChanged(gitIo, folder, base)
  const who = authors.length ? names(authors) : t('your Overleaf co-authors')
  const cloneFs = await overleaf.cloneImportFs(folder, gitIo)
  const readTheirs = async (f: string) => {
    const abs = isAbsolute(f) ? f : join(folder, f)
    return (await gitIo.fs.exists(abs)) ? gitIo.fs.read(abs) : null
  }
  const m = await mergeOverleafVersion(base, appStore().get().doc, main.tex,
    { author: authors.length ? authors.join(' & ') : 'Overleaf', time: nowIso(), asChanges: overleafReviewTheirs() },
    folder, cloneFs, readOurs, readTheirs)
  const files = await placePictures(m.files, folder)
  const doc = figuresByPath(m.doc, files)
  await keepingPlace(() => replaceDoc(doc, { dirty: true }))
  await keepBase(link, m.base, await gitIo.headCommit?.(folder).catch(() => null) ?? null)
  const what = describeMerge(m.report, who) || t('the changes of {0}', who)
  cameIn = what
  appStore().set({ status: `✔ From Overleaf: ${what}.` })
  if (m.report.clashes || m.report.bothKept) {
    const notes: string[] = []
    if (m.report.clashes) notes.push(clashNote(m.report.clashes, who))
    if (m.report.bothKept) notes.push(bothKeptNote(m.report.bothKept))
    await information('Changes from Overleaf', notes.join('\n\n'))
  } else if (!quiet) {
    showMessage(`From Overleaf: ${what}. Save to keep them.`, 8000)
  }
  return { clashes: m.report.clashes }
}

// The notes after a get: paragraphs both changed, and figures both changed.
function clashNote(n: number, who: string): string {
  return n === 1
    ? t('A paragraph you and {0} both changed: yours is kept, with {0}\'s version on it as tracked changes. Accept takes theirs, Reject keeps yours (Review ▸ Next goes from one to the next; Review ▸ Decisions lists them).', who)
    : t('{0} paragraphs you and {1} both changed: yours is kept, with {1}\'s version on it as tracked changes. Accept takes theirs, Reject keeps yours (Review ▸ Next goes from one to the next; Review ▸ Decisions lists them).', n, who)
}

function bothKeptNote(n: number): string {
  return n === 1
    ? t('A figure, table or equation you both changed: both versions are kept, one after the other. Delete the one you do not want.')
    : t('{0} figures, tables or equations you both changed: both versions are kept, one after the other. Delete the one you do not want.', n)
}

// A document with nothing in it yet (a new one): Overleaf's version simply
// becomes it.
function isEmptyDoc(doc: Document): boolean {
  return !doc.children.some(b => JSON.stringify(b).match(/"text":"[^"]*\S/))
}

// Never synced with this project: no base to tell what changed. Their
// version replaces this document's text, if wanted.
async function takeTheirs(link: string, folder: string, main: MainFile, gitIo: OverleafIo, why: string): Promise<boolean> {
  if (!isEmptyDoc(appStore().get().doc) && !(await question('Get changes from Overleaf', why))) return false
  const theirs = importTex(main.tex, folder, await overleaf.cloneImportFs(folder, gitIo), { keepRemarks: true })
  const files = new Map<string, string>()
  const canon = await figuresByContent(theirs, theirReader(folder, gitIo), files)
  const doc = figuresByPath(canon, await placePictures(files, folder))
  await keepingPlace(() => replaceDoc(doc, { dirty: true }))
  const pictures = await picturesFor({ tex: '', doc: canon }, main.tex, theirReader(folder, gitIo))
  await keepBase(link, { tex: main.tex, doc: canon, pictures }, await gitIo.headCommit?.(folder).catch(() => null) ?? null)
  appStore().set({ status: '✔ The Overleaf version is open. Save to keep it.' })
  return true
}

// ---- a whole project (a thesis) on Overleaf: main.tex, a file per
// document, each document's pictures in a folder of its own
// (core/overleafProject.ts). Send and Get save the project first, merge
// each document's file into that document on disk, and open the project
// again where you were.

const inProject = () => appStore().get().projectPath !== null && projectSession.project !== null

function storeFs(): StoreFs {
  const p = platform()
  return { exists: f => p.exists(f), read: f => p.readFile(f), write: (f, d) => p.writeFile(f, d),
    mkdir: d => p.mkdir(d), makeTempDir: x => p.makeTempDir(x) }
}

async function loadProjectBase(link: string): Promise<(ProjectBase & { commit?: string | null }) | null> {
  try {
    return projectBaseFromJson(await platform().readText(await baseFile(link, appStore().get().projectPath)))
  } catch {
    return null
  }
}

// The project's documents, saved and read from their files.
async function projectSources(): Promise<ChapterSource[]> {
  const ps = projectSession
  await ps.saveProject()
  const projDir = dirname(ps.projectPath!)
  const fs = storeFs()
  const out: ChapterSource[] = []
  for (const entry of ps.project!.chapters) {
    out.push({ entry, doc: await projectStore.readDoc(join(projDir, entry.path), fs), dir: projDir })
  }
  return out
}

// The Overleaf copy's files that differ from the base (the co-authors'
// changes): main.tex and each document's.
async function projectDiffers(folder: string, base: ProjectBase, gitIo: OverleafIo): Promise<boolean> {
  const read = async (n: string) => ((await gitIo.fs.exists(join(folder, n))) ? new TextDecoder().decode(await gitIo.fs.read(join(folder, n))).replace(/\r\n?/g, '\n') : null)
  const main = await overleaf.readMain(folder, gitIo)
  if (main && main.tex !== base.main) return true
  for (const [n, c] of Object.entries(base.chapters)) {
    const t = await read(n)
    if (t !== null && t !== c.tex) return true
    // A picture of the document replaced under the same name.
    if (t !== null && c.pictures && await changedOnOverleaf(c, t, theirReader(folder, gitIo))) return true
  }
  return false
}

// What co-authors changed in the project on Overleaf, into its documents.
async function projectBringIn(link: string, folder: string, base: ProjectBase & { commit?: unknown }, gitIo: OverleafIo,
  quiet: boolean): Promise<{ clashes: number } | null> {
  const ps = projectSession
  const proj = ps.project!
  const projDir = dirname(ps.projectPath!)
  const sources = await projectSources()
  const authors = await whoChanged(gitIo, folder, base)
  const who = authors.length ? names(authors) : t('your Overleaf co-authors')
  const opt = { author: authors.length ? authors.join(' & ') : 'Overleaf', time: nowIso(), asChanges: overleafReviewTheirs() }
  const cloneFs = await overleaf.cloneImportFs(folder, gitIo)
  const readTheirs = async (f: string) => {
    const abs = isAbsolute(f) ? f : join(folder, f)
    return (await gitIo.fs.exists(abs)) ? gitIo.fs.read(abs) : null
  }
  const report = { fromThem: 0, clashes: 0, bothKept: 0, tracked: 0 }
  const chapters: Record<string, OverleafBase> = { ...base.chapters }
  const notes: string[] = []
  let changed = false
  for (const src of sources) {
    const file = `${chapterStem(src.entry)}.tex`
    const was = base.chapters[file]
    const abs = join(folder, file)
    if (!was || !(await gitIo.fs.exists(abs))) continue
    const theirs = new TextDecoder().decode(await gitIo.fs.read(abs)).replace(/\r\n?/g, '\n')
    if (theirs === was.tex) continue
    const m = await mergeChapterFromOverleaf(was, src.doc, theirs, proj.meta.documentclass, opt, folder, cloneFs, readOurs, readTheirs)
    const doc = figuresByPath(m.doc, await placePictures(m.files, folder))
    await projectStore.writeDoc(doc, join(projDir, src.entry.path), storeFs())
    chapters[file] = m.base
    for (const k of Object.keys(report) as (keyof typeof report)[]) report[k] += m.report[k]
    changed = true
  }
  // main.tex: the settings they changed in its preamble.
  const main = await overleaf.readMain(folder, gitIo)
  let mainTex = base.main
  if (main && main.tex !== base.main) {
    const mc = masterChanges(proj.meta, base.main, main.tex)
    if (mc.meta) {
      proj.meta = mc.meta
      await ps.writeProjectManifest()
      changed = true
      report.fromThem++
    }
    if (mc.bodyChanged) {
      notes.push(t('{0} changed the list of documents in {1}.tex on Overleaf. That is not brought in: the project\'s documents are set in kTeX (the Documents panel), and the next Send writes it again.', who, main.name))
    }
    mainTex = main.tex
  }
  await writeBase(link, ps.projectPath, projectBaseToJson({ main: mainTex, chapters },
    { commit: await gitIo.headCommit?.(folder).catch(() => null) ?? null }))
  if (!changed) {
    if (notes.length) await information('Changes from Overleaf', notes.join('\n\n'))
    return null
  }
  await keepingPlace(() => ps.openProjectFromPath(ps.projectPath!))
  const what = describeMerge(report, who) || t('the changes of {0}', who)
  cameIn = what
  appStore().set({ status: `✔ From Overleaf: ${what}.` })
  if (report.clashes) notes.unshift(clashNote(report.clashes, who))
  if (report.bothKept) notes.push(bothKeptNote(report.bothKept))
  if (notes.length) await information('Changes from Overleaf', notes.join('\n\n'))
  else if (!quiet) showMessage(`From Overleaf: ${what}.`, 8000)
  return { clashes: report.clashes }
}

// A project never synced with this Overleaf project: Get cannot tell what
// changed there (kTeX keeps the project's documents; Send writes them).
async function projectGet(link: string, folder: string, gitIo: OverleafIo): Promise<void> {
  const base = await loadProjectBase(link)
  if (!base) {
    await information('Get changes from Overleaf',
      t('This project has not been sent to this Overleaf project yet, so kTeX cannot tell what changed there.\n\nSend it first (Compile ▸ Overleaf ▸ Send to Overleaf); from then on, Get changes brings your co-authors\' edits into each document.'))
    return
  }
  if (!(await projectDiffers(folder, base, gitIo)) || !(await projectBringIn(link, folder, base, gitIo, false))) {
    appStore().set({ status: '✔ Overleaf has nothing new since your last send or get.' })
  }
}

// Send a project: their changes in first, then every document.
async function projectSend(link: string, token: string, gitIo: OverleafIo, stop: () => void): Promise<void> {
  const ps = projectSession
  let overwrite = false
  for (let attempt = 0; ; attempt++) {
    const folder = await overleaf.openProject(link, token, await overleafCache(link), gitIo)
    const main = await overleaf.readMain(folder, gitIo)
    const base = await loadProjectBase(link)
    if (base && await projectDiffers(folder, base, gitIo)) {
      const r = await projectBringIn(link, folder, base, gitIo, true)
      if (r && r.clashes) {
        stop()
        appStore().set({ status: 'Not sent yet: decide on the paragraphs you both changed, then Send again.' })
        return
      }
    } else if (main && !base && !overwrite && strip(main.tex) && !isOverleafStarter(main.tex)) {
      stop()
      overwrite = await question('Send to Overleaf',
        t('The Overleaf project already has its own {0}.tex, which was not sent from this project.\n\nSend this project over it? Overleaf keeps the old files in its History.', main.name))
      if (!overwrite) return
    }
    const sources = await projectSources()
    const proj = ps.project!
    const projDir = dirname(ps.projectPath!)
    const p = platform()
    const extra = await latexPackageExtras(appStore().get().doc)
    if (proj.bibliography && await p.exists(join(projDir, proj.bibliography)).catch(() => false)) {
      extra[proj.bibliography.replaceAll('\\', '/')] = await p.readFile(join(projDir, proj.bibliography))
    }
    const pl = await projectLatex(proj, sources, platformFs(), main ? main.name : 'main', extra)
    let sent
    try {
      sent = await overleaf.pushFiles(folder, pl.files, token, 'Update from kTeX', gitIo,
        Object.values(base?.chapters ?? {}).flatMap(c => Object.keys(c.pictures ?? {})))
    } catch (exc) {
      if (attempt < 2 && exc instanceof overleaf.OverleafError && overleaf.PUSH_REFUSED.test(exc.message)) continue
      throw exc
    }
    await writeBase(link, ps.projectPath, projectBaseToJson({ main: pl.texts[pl.main], chapters: pl.bases }, { commit: sent.commit }))
    stop()
    appStore().set({ status: `${sent.status} — ${link}` })
    return
  }
}

// Send: their changes come in first (never written over), then yours go.
// Had a co-author typed in the seconds between the two, Overleaf refuses
// the upload (it was not made on its latest version): theirs comes in
// again and yours goes once more.

async function overleafSend(auto = false): Promise<void> {
  if (busy) { appStore().set({ status: 'Overleaf is busy: one moment…' }); return }
  const ask = await linkedOrAsk(N_('Send to'))
  if (ask === null) return
  const [link, token] = ask
  const h = host()
  const [gitIo, stop] = reporting(io(), t('Send to Overleaf {0}', projectLabel(link)))
  busy = true
  let overwrite = false
  try {
    if (inProject()) {
      await projectSend(link, token, gitIo, stop)
      return
    }
    for (let attempt = 0; ; attempt++) {
      const folder = await overleaf.openProject(link, token, await overleafCache(link), gitIo)
      const main = await overleaf.readMain(folder, gitIo)
      const base = await loadBase(link)
      // Another document altogether (not this one, edited): never synced
      // by itself, and only on a yes by hand.
      if (base && attempt === 0 && !overwrite && sharedWithBase(base, appStore().get().doc) < 0.25) {
        stop()
        if (auto) {
          appStore().set({ status: `Overleaf AutoSync held: the open document shares almost nothing with ${projectLabel(link)} as last synced. Sync by hand to send it anyway.` })
          return
        }
        overwrite = await question('Send to Overleaf',
          t('The open document shares almost nothing with what was last synced with {0}: it looks like another document.\n\nSend it to that project anyway? Its text would replace the project\'s (Overleaf keeps the old one in its History).', projectLabel(link)))
        if (!overwrite) return
      }
      if (main && base && !overwrite && await changedOnOverleaf(base, main.tex, theirReader(folder, gitIo))) {
        const r = await bringIn(link, folder, main, base, gitIo, true)
        if (r && r.clashes) {
          stop()
          appStore().set({ status: 'Not sent yet: decide on the paragraphs you both changed, then Send again.' })
          return
        }
      } else if (main && !base && !overwrite && strip(main.tex) && !isOverleafStarter(main.tex)) {
        stop()
        overwrite = await question('Send to Overleaf',
          t('The Overleaf project already has its own {0}.tex, which was not sent from this document.\n\nSend this document over it? Overleaf keeps the old one in its History.\n\nTo start from the Overleaf version instead, choose No, then Get changes from Overleaf.', main.name))
        if (!overwrite) return
      }
      const doc = appStore().get().doc
      const extras = await latexPackageExtras(doc)
      const text: Record<string, string> = {}
      for (const [n, d] of Object.entries(extras)) text[n] = new TextDecoder().decode(d)
      const bib = h.kherverefBib ? await h.kherverefBib(doc) : ''
      if (bib) text['kherveref.bib'] = bib
      let sent
      try {
        sent = await overleaf.pushProject(doc, sourceDir(), folder, token, Object.keys(text).length ? text : null,
          undefined, gitIo, gitIo.fs, Object.keys((await loadBase(link))?.pictures ?? {}))
      } catch (exc) {
        if (attempt < 2 && exc instanceof overleaf.OverleafError && overleaf.PUSH_REFUSED.test(exc.message)) continue
        throw exc
      }
      await keepBase(link, await sentBase(doc, sent.tex, sourceDir(), platformFs()), sent.commit)
      stop()
      appStore().set({ status: `${sent.status} — ${link}` })
      return
    }
  } catch (exc) {
    stop()
    if (!(exc instanceof overleaf.OverleafError)) throw exc
    appStore().set({ status: '' })
    askAgain = refused(exc) || askAgain
    if (!auto) await warning('Send to Overleaf', exc.message)
  } finally {
    busy = false
  }
}

// Overleaf's own new-project main.tex (nothing written in it yet).
function isOverleafStarter(tex: string): boolean {
  const body = /\\begin\{document\}([\s\S]*)\\end\{document\}/.exec(tex)?.[1] ?? tex
  return body.replace(/\\(maketitle|section\{Introduction\})|%.*$/gm, '').trim().length < 40
}

// Get changes: what co-authors changed on Overleaf comes into this
// document, in this window - edits in different places are both kept, a
// paragraph you both changed shows theirs as tracked changes.
async function overleafGet(): Promise<void> {
  if (busy) { appStore().set({ status: 'Overleaf is busy: one moment…' }); return }
  const ask = await linkedOrAsk(N_('Get from'))
  if (ask === null) return
  const [link, token] = ask
  const [gitIo, stop] = reporting(io(), t('Get from Overleaf {0}', projectLabel(link)))
  busy = true
  try {
    const folder = await overleaf.openProject(link, token, await overleafCache(link), gitIo)
    const main = await overleaf.readMain(folder, gitIo)
    stop()
    if (inProject()) {
      await projectGet(link, folder, gitIo)
      return
    }
    if (main === null) {
      await warning('Get from Overleaf', 'The Overleaf project has no main .tex file yet.')
      return
    }
    const base = await loadBase(link)
    if (base === null) {
      await takeTheirs(link, folder, main, gitIo,
        t('This document has not been sent to (or got from) this Overleaf project before, so kTeX cannot tell what changed there.\n\nReplace its text with the Overleaf version? Your file stays as it is until you save.'))
      return
    }
    if (!(await bringIn(link, folder, main, base, gitIo, false))) {
      appStore().set({ status: '✔ Overleaf has nothing new since your last send or get.' })
    }
  } catch (exc) {
    stop()
    if (!(exc instanceof overleaf.OverleafError)) throw exc
    appStore().set({ status: '' })
    askAgain = refused(exc) || askAgain
    await warning('Get from Overleaf', exc.message)
  } finally {
    busy = false
  }
}

// ---- the watch: co-authors' changes on Overleaf, seen within a minute ----
// A document linked to an Overleaf project (and the token in the keychain)
// is looked at every minute: when they changed it, it comes in at once if
// you have nothing unsaved (and is saved), else the status bar says so.

// The last AutoSync look (Preferences ▸ Save sets how often).
let lastLook = 0

async function look(force = false): Promise<void> {
  if (!overleafAutoSyncOn()) return
  if (busy || (typeof document !== 'undefined' && document.hidden)) return
  const every = Math.max(1, Number(pref('overleaf/sync_minutes')) || 1)
  if (!force && Date.now() - lastLook < every * 60_000 - 5_000) return
  lastLook = Date.now()
  try { await loadSettings() } catch { return }
  const link = host().settingValue(overleafLinkKey()) ?? ''
  const token = overleafToken || await savedToken().catch(() => '')
  if (!link || !token || askAgain) return
  if (inProject()) {
    await lookProject(link, token)
    return
  }
  const base = await loadBase(link)
  if (!base) return
  // Typing since: it waits for a save (AutoSave), then both ways go.
  if (appStore().get().dirty) {
    busy = true
    try {
      const gitIo = io()
      const folder = await overleaf.openProject(link, token, await overleafCache(link), gitIo)
      const main = await overleaf.readMain(folder, gitIo)
      if (main && await changedOnOverleaf(base, main.tex, theirReader(folder, gitIo))) {
        const who = await whoChanged(gitIo, folder, base)
        appStore().set({ status: `↻ ${who.length ? names(who) : t('A co-author')} changed it on Overleaf: it comes in at your next save.` })
      }
    } catch {
      // Offline, or Overleaf busy: next minute.
    } finally {
      busy = false
    }
    return
  }
  await overleafSync(true)
}

async function lookProject(link: string, token: string): Promise<void> {
  const base = await loadProjectBase(link)
  if (!base) return
  if (appStore().get().dirty) return
  void token
  await overleafSync(true)
}

// Sync: what changed on Overleaf comes in, what you changed goes, and the
// status bar says which. A document with unsaved changes is saved first.
let cameIn: string | null = null
// The status a send leaves (core/overleaf.ts), translated where shown.
void [N_('Sent to Overleaf ({0}.tex). — {1}'), N_('Overleaf already has this version. — {0}')]
async function overleafSync(auto = false): Promise<void> {
  if (busy) { if (!auto) appStore().set({ status: 'Overleaf is busy: one moment…' }); return }
  if (appStore().get().dirty && appStore().get().path) {
    await save()
    if (appStore().get().dirty) return
  }
  cameIn = null
  await overleafSend(auto)
  const st = appStore().get().status ?? ''
  if (!/Sent to Overleaf|already has this version/.test(st)) return
  const sent = /Sent to Overleaf/.test(st)
  const parts: string[] = []
  if (cameIn) parts.push(t('↓ from Overleaf: {0}', cameIn))
  if (sent) parts.push(t('↑ your changes sent'))
  // What came in is saved, so a reopen has it too.
  if (cameIn && appStore().get().path && appStore().get().dirty) await save()
  const time = new Date().toTimeString().slice(0, 5)
  appStore().set({ status: parts.length ? `✔ Overleaf synced ${time}: ${parts.join('; ')}.`
    : `✔ Overleaf is up to date (${time}): nothing changed on either side.` })
}

// AutoSync on: link (and send) first when the document has no project yet.
async function toggleAutoSync(): Promise<void> {
  if (overleafAutoSyncOn()) { setAutoSync(false); return }
  // Not linked yet: link this document (and sync it) first; on only once
  // it is.
  if (!(await loadBase(host().settingValue(overleafLinkKey()) ?? '').catch(() => null)) && !inProject()) {
    await overleafSync()
    if (host().settingValue(overleafLinkKey())) setAutoSync(true)
    return
  }
  setAutoSync(true)
  void look(true)
}

if (typeof window !== 'undefined') setInterval(() => { void look() }, 60_000)

// MainWindow._doc_stem
function docStem(path: string): string {
  const name = basename(path)
  for (const ext of ['.ktex.json', '.kdoc.json']) {
    if (name.endsWith(ext)) return name.slice(0, -ext.length)
  }
  const s = suffix(name)
  return s ? name.slice(0, -s.length) : name
}

// MainWindow._export_latex_zip: a zip to upload as a new Overleaf project
// (works on a free plan). It is offered beside the document, and once saved
// Overleaf can be opened at its project list to upload it.
export async function exportLatexZipAction(): Promise<void> {
  const h = host()
  const { doc, path: current } = appStore().get()
  const stem = current ? docStem(current) : 'document'
  const name = `${stem}.zip`
  let path = await h.saveFileDialog(t('Download for Overleaf'), current ? join(dirname(current), name) : name,
    { name: 'Zip archive', extensions: ['zip'] })
  if (!path) return
  if (suffix(path).toLowerCase() !== '.zip') path = withSuffix(path, '.zip')
  const zip = await exportLatexZip(overleaf.withAllMarkup(doc), sourceDir(), h.fs, stem, await latexPackageExtras(doc))
  await h.fs.write(path, zip)
  // What was sent, to tell later what co-authors changed in it (Get changes
  // from an Overleaf .zip).
  const sentTex = new TextDecoder().decode(unzipSync(zip)[`${stem}.tex`])
  await keepBase(zipLink(), await sentBase(doc, sentTex, sourceDir(), h.fs), null)
  appStore().set({ status: `Saved ${path}` })
  if (await question('Download for Overleaf',
    `Saved ${basename(path)}.\n\nOpen Overleaf to upload it? On Overleaf choose New Project › Upload Project and pick this zip.`)) {
    const p = platform()
    await p.reveal(path).catch(() => {})
    await p.openUrl(OVERLEAF_PROJECTS)
  }
}

const OVERLEAF_PROJECTS = 'https://www.overleaf.com/project'

// Without Overleaf's Git (its free plan), the project goes as a zip and
// comes back as one: on Overleaf, Menu ▸ Download ▸ Source.
const zipLink = () => `zip:${appStore().get().path ?? ''}`

// Get changes from an Overleaf .zip: what co-authors changed on Overleaf,
// from the project downloaded as a zip, brought into this document as Get
// changes does.
async function overleafZipGet(): Promise<void> {
  if (busy) { appStore().set({ status: 'Overleaf is busy: one moment…' }); return }
  const p = platform()
  const picked = await p.openFileDialog({ title: t('The project downloaded from Overleaf (Menu ▸ Download ▸ Source)'),
    filters: [{ name: 'Zip archive', extensions: ['zip'] }] })
  if (!picked?.length) return
  busy = true
  try {
    const folder = await p.makeTempDir('ktex-overleaf-zip-')
    const files = unzipSync(await p.readFile(picked[0]))
    for (const [name, data] of Object.entries(files)) {
      if (!name.endsWith('/') && !name.split('/').includes('..')) await p.writeFile(join(folder, name), data)
    }
    // The project may sit in a folder of its own inside the zip.
    let root = folder
    const top = await p.listDir(folder)
    if (top.length === 1 && top[0].isDir) root = top[0].path
    const gitIo = io()
    const stem = appStore().get().path ? docStem(appStore().get().path!) : ''
    const named = stem && await p.exists(join(root, `${stem}.tex`)) ? join(root, `${stem}.tex`) : await overleaf.mainTex(root, gitIo)
    if (!named) {
      await warning('Get changes from an Overleaf .zip', 'That zip has no main .tex file.')
      return
    }
    const main: MainFile = { path: named, name: docStem(named), tex: new TextDecoder().decode(await p.readFile(named)).replace(/\r\n?/g, '\n') }
    const link = zipLink()
    const base = await loadBase(link)
    if (base === null) {
      await takeTheirs(link, root, main, gitIo,
        t('This document was not sent with Download for Overleaf before, so kTeX cannot tell what changed in that zip.\n\nReplace its text with the version in the zip? Your file stays as it is until you save.'))
      return
    }
    if (!(await bringIn(link, root, main, base, gitIo, false))) {
      appStore().set({ status: '✔ That zip has nothing new since your last Download for Overleaf.' })
    }
  } finally {
    busy = false
  }
}

// Open the linked project on overleaf.com in the browser.
async function overleafOpen(): Promise<void> {
  await loadSettings()
  const link = host().settingValue(overleafLinkKey())
  await platform().openUrl(link || OVERLEAF_PROJECTS)
}

// The Overleaf project this document (or project) is linked to: its
// link and a short name, or null.
export function overleafLinked(): { link: string; label: string } | null {
  try {
    const link = host().settingValue(overleafLinkKey()) ?? ''
    return link ? { link, label: projectLabel(link) } : null
  } catch {
    return null
  }
}

// Link this document to another Overleaf project, as Save As picks
// another file (the token is Set up Overleaf's).
async function overleafLink(): Promise<void> {
  const ask = await askOverleafLink(N_('Link to'), true)
  if (ask) appStore().set({ status: `Linked to Overleaf ${projectLabel(ask[0])}` })
}

// The ribbon's tick follows the open document (each has its own choice).
if (typeof window !== 'undefined') {
  let last = ''
  const check = () => {
    const k = (() => { try { return reviewKey() } catch { return '' } })()
    if (k === last) return
    last = k
    setCommandChecked('overleaf_review', overleafReviewTheirs())
  }
  const start = (tries = 0) => {
    try { appStore().subscribe(check); check() } catch { if (tries < 50) setTimeout(() => start(tries + 1), 20) }
  }
  start()
  window.addEventListener(PREFS_EVENT, () => setCommandChecked('overleaf_review', overleafReviewTheirs()))
}

registerActions({
  overleaf_review: (on?: unknown) => {
    const v = typeof on === 'boolean' ? on : !overleafReviewTheirs()
    setOverleafReviewTheirs(v)
    appStore().set({ status: v ? 'Co-authors’ Overleaf edits will come in as tracked changes under their names (this document only).'
      : 'Co-authors’ Overleaf edits will come straight into the text (a paragraph you both changed is still tracked).' })
  },
  overleaf_send: () => overleafSend(),
  overleaf_sync: () => overleafSync(),
  overleaf_auto_sync: toggleAutoSync,
  overleaf_get: overleafGet,
  overleaf_zip: exportLatexZipAction,
  overleaf_zip_get: overleafZipGet,
  overleaf_open: overleafOpen,
  overleaf_link: overleafLink,
  // Set up Overleaf: Preferences ▸ Overleaf, the token and how to get it.
  overleaf_setup: () => runAction('preferences', 'overleaf'),
})
