// Working together on a document (or a project): each co-author has a copy
// connected to one GitHub repository, and a sync sends your work and brings
// theirs in, merged into yours - never one copy over the other:
//
//   1. your work is recorded (a commit), signed with your name;
//   2. GitHub's copy is fetched;
//   3. only they changed something: their version is taken;
//      only you did: yours is sent;
//      both of you: every file they changed is merged with yours against the
//      version you both started from - a document by its paragraphs, figures
//      and settings (core/docMerge.ts), so edits in different places are both
//      kept and a paragraph you both changed shows their version on yours as
//      tracked changes, to accept or reject; the merge is recorded with both
//      histories and sent;
//   4. had someone sent theirs in the meantime, it starts again once.
//
// Git and the files are injected: the app gives platform/git.ts and the
// platform's files, tests an in-memory pair of copies.
import { describeMerge, mergeKtex, type MergeReport } from '../core/docMerge.ts'
import type { SyncState } from '../core/syncState.ts'
import { t } from '../i18n/index.ts'

type GitResult = [boolean, string]

export interface CollabGit {
  commitAll(repoDir: string, message: string | null, fileStem: string | null): Promise<string | null>
  fetch(repoDir: string, remoteName?: string): Promise<GitResult>
  syncState(repoDir: string, remoteName?: string): Promise<SyncState | null>
  fileAt(repoDir: string, oid: string, path: string): Promise<Uint8Array | null>
  fastForward(repoDir: string, oid: string): Promise<GitResult>
  commitMerge(repoDir: string, theirs: string, message: string, paths: string[]): Promise<string | null>
  push(repoDir: string, remoteName?: string): Promise<GitResult>
  ensureIdentity?(repoDir: string, name: string, email: string): Promise<boolean>
}

export interface CollabFs {
  write(path: string, data: Uint8Array): Promise<void>
  remove(path: string): Promise<void>
}

export interface CollabHost {
  git: CollabGit
  fs: CollabFs
  // Your name, as your commits and comments are signed.
  me(): string
  // Every edit of theirs as tracked changes (to review), not only clashes.
  asChanges(): boolean
  now(): string
}

export interface SyncResult {
  ok: boolean
  // One line for the status bar.
  message: string
  // What came in: the merges' report, and who it came from.
  report: MergeReport
  authors: string[]
  // The files of yours that changed (absolute): the documents to reload.
  changed: string[]
  sent: boolean
  received: boolean
  // Files you both changed that cannot be merged (a picture, a PDF): yours kept.
  keptYours: string[]
}

const emptyReport = (): MergeReport => ({ fromThem: 0, clashes: 0, bothKept: 0, tracked: 0 })

const same = (a: Uint8Array | null, b: Uint8Array | null) =>
  a === b || (!!a && !!b && a.length === b.length && a.every((v, i) => v === b[i]))

const isDoc = (p: string) => /\.(ktex|ktex\.zip|ktexz|kdocz)$/i.test(p)
// Made again at each compile: never worth a clash.
const isGenerated = (p: string) => p.split('/').includes('.kherve')

// `translated` false: in English (a commit message).
export function names(authors: string[], translated = true): string {
  const tr = translated ? t : (s: string, ...a: unknown[]) => s.replace(/\{(\d)\}/g, (_, i) => String(a[Number(i)]))
  if (!authors.length) return tr('your co-author')
  if (authors.length === 1) return authors[0]
  return tr('{0} and {1}', authors.slice(0, -1).join(', '), authors[authors.length - 1])
}

export class CollabSession {
  readonly host: CollabHost
  constructor(host: CollabHost) {
    this.host = host
  }

  // Sync the copy in `folder`: `stem` the document's name for a single
  // document (only its files are recorded), null for a project's folder.
  async sync(folder: string, stem: string | null, label: string, remote = 'origin', again = true): Promise<SyncResult> {
    const g = this.host.git
    const result: SyncResult = { ok: false, message: '', report: emptyReport(), authors: [], changed: [], sent: false, received: false, keptYours: [] }
    await g.ensureIdentity?.(folder, this.host.me(), '').catch(() => false)
    await g.commitAll(folder, `Save ${label}`, stem)
    const [fetched, why] = await g.fetch(folder, remote)
    if (!fetched) return { ...result, message: t('Could not reach GitHub: {0}', why) }
    const st = await g.syncState(folder, remote)
    if (!st) return { ...result, message: t('This folder has no version history to sync.') }
    result.authors = st.authors
    const abs = (p: string) => `${st.root.replace(/\/+$/, '')}/${p}`
    // Nothing of theirs yet: yours goes up.
    if (!st.theirs || st.behind === 0) {
      if (st.ahead === 0 && st.theirs) return { ...result, ok: true, message: t('Up to date: nothing new on either side.') }
      return this.send(folder, remote, result, t('Your changes were sent.'))
    }
    // Only theirs is new, and taken as it is.
    if (st.ahead === 0 && !this.host.asChanges()) {
      const [ok, msg] = await g.fastForward(folder, st.theirs)
      if (!ok) return { ...result, message: msg }
      result.received = true
      result.changed = st.changed.filter(p => !isGenerated(p)).map(abs)
      result.report.fromThem = result.changed.length
      return { ...result, ok: true, message: t('Brought in the changes of {0}.', names(st.authors)) }
    }
    // Both changed (or theirs to review): each changed file merged.
    const who = names(st.authors)
    const opt = { author: st.authors.length ? st.authors.join(' & ') : 'Co-author', time: this.host.now(), asChanges: this.host.asChanges() }
    const head = st.head!
    for (const p of st.changed) {
      const b = st.base ? await g.fileAt(folder, st.base, p) : null
      const o = await g.fileAt(folder, head, p)
      const t = await g.fileAt(folder, st.theirs, p)
      if (same(o, t)) continue
      const take = async (data: Uint8Array | null) => {
        if (data) await this.host.fs.write(abs(p), data)
        else await this.host.fs.remove(abs(p)).catch(() => {})
        result.changed.push(abs(p))
      }
      if (same(o, b) && !(opt.asChanges && isDoc(p) && o && t)) { await take(t); result.report.fromThem++; continue }
      if (same(t, b)) continue
      // Removed by one, changed by the other: the changed version stays.
      if (!t) continue
      if (!o) { await take(t); continue }
      if (isDoc(p)) {
        try {
          const m = mergeKtex(b, o, t, opt)
          await take(m.bytes)
          for (const k of Object.keys(result.report) as (keyof MergeReport)[]) result.report[k] += m.report[k]
          continue
        } catch {
          // Not a document after all: as any other file.
        }
      }
      if (!isGenerated(p)) result.keptYours.push(abs(p))
    }
    const oid = await g.commitMerge(folder, st.theirs, `Merge the changes of ${names(st.authors, false)}`, st.changed)
    if (!oid) return { ...result, message: t('The merge could not be recorded.') }
    result.received = true
    const [pushed, pmsg] = await g.push(folder, remote)
    if (!pushed) {
      // Someone sent theirs in the meantime: once more, from the top.
      if (again) {
        const next = await this.sync(folder, stem, label, remote, false)
        next.changed = [...new Set([...result.changed, ...next.changed])]
        return next
      }
      return { ...result, ok: false, message: t('Merged here, but the upload failed: {0}', pmsg) }
    }
    result.sent = true
    const what = describeMerge(result.report, who)
    return { ...result, ok: true, message: what ? t('Synced: {0}.', what) : t('Synced with {0}.', who) }
  }

  private async send(folder: string, remote: string, result: SyncResult, done: string): Promise<SyncResult> {
    const [ok, msg] = await this.host.git.push(folder, remote)
    return ok ? { ...result, ok: true, sent: true, message: done } : { ...result, message: t('Upload failed: {0}', msg) }
  }
}
