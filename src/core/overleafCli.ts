// Overleaf's git calls over the git command line (the OverleafIo the app
// uses, and the tests with a real git): the token travels in an HTTP header
// for that one command, never in .git/config.
import type { FileAccess } from './kdocz.ts'
import type { OverleafIo } from './overleafIo.ts'
import { dirname } from './paths.ts'

// What it needs from the system: run a program, list and make folders.
export interface CliSystem {
  fs: FileAccess
  run(program: string, args: string[], opts: { timeoutSecs: number; env?: Record<string, string>; cwd?: string }):
    Promise<{ code: number | null; stdout: string; stderr: string; error: string | null }>
  listDir(dir: string): Promise<{ name: string; path: string; isDir: boolean; isFile: boolean }[]>
  mkdir(dir: string): Promise<void>
  remove(path: string): Promise<void>
}

export function cliOverleafIo(p: CliSystem): OverleafIo {
  const git = async (cwd: string | null, args: string[], token = ''): Promise<string> => {
    const auth = token ? ['-c', `http.extraHeader=Authorization: Basic ${btoa(`git:${token}`)}`] : []
    const r = await p.run('git', [...auth, ...(cwd ? ['-C', cwd] : []), ...args],
      { timeoutSecs: 300, env: { GIT_TERMINAL_PROMPT: '0' } })
    if (r.error) throw new Error(r.error)
    if (r.code !== 0) throw new Error((r.stderr || r.stdout).trim() || `git ${args[0]} failed`)
    return r.stdout.trim()
  }
  // The branch the Overleaf project is on: older projects use master,
  // newer ones main, and Overleaf refuses a push that would add a branch.
  const remoteBranch = async (dir: string, want: string, token = ''): Promise<string> => {
    const out = await git(dir, ['ls-remote', '--symref', 'origin', 'HEAD', `refs/heads/${want}`], token)
    if (new RegExp(`\\srefs/heads/${want}$`, 'm').test(out)) return want
    return /^ref: refs\/heads\/(\S+)\s+HEAD/m.exec(out)?.[1] ?? want
  }
  const walk = async (dir: string, prefix = ''): Promise<string[]> => {
    const out: string[] = []
    for (const e of await p.listDir(dir)) {
      if (e.name === '.git') continue
      if (e.isDir) out.push(...await walk(e.path, `${prefix}${e.name}/`))
      else if (e.isFile) out.push(prefix + e.name)
    }
    return out
  }
  return {
    fs: p.fs,
    listDir: async (dir) => (await p.listDir(dir)).filter(e => e.isFile).map(e => e.name),
    listTree: (dir) => walk(dir),
    removeTree: (dir) => p.remove(dir),
    remoteUrl: (dir) => git(dir, ['remote', 'get-url', 'origin']),
    fetch: async (dir, token) => { await git(dir, ['fetch', 'origin'], token) },
    checkoutRemoteBranch: async (dir, branch) => {
      let remote = branch
      try {
        await git(dir, ['rev-parse', '--verify', '--quiet', `origin/${remote}`])
      } catch {
        // No such branch on Overleaf: take the one its HEAD names, as the
        // fetch just recorded it (no network, so no token needed here).
        const head = await git(dir, ['symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD']).catch(() => '')
        const refs = (await git(dir, ['for-each-ref', '--format=%(refname:short)', 'refs/remotes/origin/'])).split('\n')
        const any = head || (refs.find(r => r.startsWith('origin/') && r !== 'origin/HEAD') ?? '')
        remote = any.replace(/^origin\//, '') || branch
      }
      await git(dir, ['checkout', '--force', '--detach', `origin/${remote}`])
      // Overleaf is the truth: a commit it rejected earlier (a push to the
      // wrong branch, a lost connection) must not stay on the local branch,
      // or the next send fails "current tip is not the first parent".
      await git(dir, ['update-ref', `refs/heads/${branch}`, `origin/${remote}`])
    },
    clone: async (url, dir, token, branch) => {
      await p.mkdir(dirname(dir))
      try {
        await git(null, ['clone', '--branch', branch, url, dir], token)
      } catch (e) {
        // A project whose git branch is not master: take its default one.
        if (!/remote branch .* not found/i.test(String(e))) throw e
        await p.remove(dir).catch(() => {})
        await git(null, ['clone', url, dir], token)
      }
    },
    stageAll: async (dir) => { await git(dir, ['add', '--all']); return git(dir, ['write-tree']) },
    headTree: async (dir) => {
      try { return await git(dir, ['rev-parse', '--verify', '--quiet', 'HEAD^{tree}']) } catch { return null }
    },
    commit: async (dir, ref, message, tree) => {
      let head = ''
      try { head = await git(dir, ['rev-parse', '--verify', '--quiet', 'HEAD']) } catch { /* unborn */ }
      const parents = head ? ['-p', head] : []
      // git_backend._signature's fallback when no identity is configured.
      let ident: string[] = []
      try { await git(dir, ['var', 'GIT_COMMITTER_IDENT']) } catch {
        ident = ['-c', 'user.name=kTeX', '-c', 'user.email=khervedoc@local']
      }
      const sha = await git(dir, [...ident, 'commit-tree', tree, ...parents, '-m', message])
      // libgit2's check: the branch must still be at the first parent.
      let tip = ''
      try { tip = await git(dir, ['rev-parse', '--verify', '--quiet', ref]) } catch { /* new branch */ }
      if (tip && tip !== head) throw new Error('failed to create commit: current tip is not the first parent')
      await git(dir, ['update-ref', ref, sha])
    },
    push: async (dir, ref, token) => {
      const branch = await remoteBranch(dir, ref.replace(/^refs\/heads\//, ''), token)
      await git(dir, ['push', 'origin', `${ref}:refs/heads/${branch}`], token)
    },
    headCommit: async (dir) => {
      try { return await git(dir, ['rev-parse', '--verify', '--quiet', 'HEAD']) } catch { return null }
    },
    authorsSince: async (dir, since) => {
      const range = since ? [`${since}..HEAD`] : ['-1', 'HEAD']
      let out = ''
      try { out = await git(dir, ['log', '--format=%an', ...range]) } catch {
        // The base's commit is not in this copy (a fresh clone): the last one.
        out = await git(dir, ['log', '--format=%an', '-1', 'HEAD']).catch(() => '')
      }
      // Overleaf signs a change made on the site with the person's name;
      // kTeX's own sends are left out.
      return [...new Set(out.split('\n').map(s => s.trim()).filter(s => s && s !== 'kTeX'))]
    },
  }
}

