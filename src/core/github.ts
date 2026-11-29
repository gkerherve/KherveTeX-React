// GitHub: the account a document is published from, and its repositories.
// The user signs in once with a personal access token (kept by the app as
// a secret, as the Overleaf token is); the token creates and lists
// repositories through GitHub's REST API, and git (src-tauri/git.rs) gives
// it to GitHub when it uploads, downloads or clones over https. The fetch
// is injected, so this runs in Vitest.

export const API = 'https://api.github.com'
export const TOKEN_KEY = 'github_token'
// Where a token is made: a classic token with the "repo" scope, named.
export const NEW_TOKEN_URL = 'https://github.com/settings/tokens/new?scopes=repo&description=kTeX'

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>

export interface GitHubUser {
  login: string
  name: string | null
  html_url: string
}

export interface GitHubRepo {
  full_name: string
  name: string
  private: boolean
  html_url: string
  clone_url: string
  description: string | null
  pushed_at: string | null
}

export class GitHubError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function call<T>(fetch: Fetch, token: string, path: string, init: RequestInit = {}): Promise<T> {
  let r: Response
  try {
    r = await fetch(API + path, {
      ...init,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token.trim()}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
    })
  } catch {
    throw new GitHubError(0, 'GitHub could not be reached. Check the internet connection.')
  }
  if (r.ok) return (r.status === 204 ? null : await r.json()) as T
  let detail = ''
  try {
    const body = await r.json() as { message?: string; errors?: { message?: string }[] }
    detail = body.errors?.map(e => e.message).filter(Boolean).join('; ') || body.message || ''
  } catch {
    // not JSON
  }
  throw new GitHubError(r.status, explain(r.status, detail))
}

// What a GitHub error means for the user.
export function explain(status: number, detail: string): string {
  if (status === 401) return 'GitHub did not accept the token. It may be mistyped, expired or revoked: make a new one.'
  if (status === 403) return 'The token may not do this. Make one with the "repo" scope.'
    + (detail ? ` (${detail})` : '')
  if (status === 422 && /already exists/i.test(detail)) return 'You already have a repository with that name on GitHub. Choose another name, or connect to it.'
  return detail ? `GitHub: ${detail}` : `GitHub answered ${status}.`
}

// Who the token signs in as.
export function getUser(fetch: Fetch, token: string): Promise<GitHubUser> {
  return call<GitHubUser>(fetch, token, '/user')
}

// The repositories the user can push to, most recently pushed first.
export async function listRepos(fetch: Fetch, token: string): Promise<GitHubRepo[]> {
  const out: GitHubRepo[] = []
  for (let page = 1; page <= 10; page++) {
    const batch = await call<GitHubRepo[]>(fetch, token,
      `/user/repos?per_page=100&page=${page}&sort=pushed&affiliation=owner,collaborator,organization_member`)
    out.push(...batch)
    if (batch.length < 100) break
  }
  return out
}

// A new repository (private unless asked otherwise), empty: the first
// upload fills it.
export function createRepo(fetch: Fetch, token: string, name: string, priv: boolean,
  description = ''): Promise<GitHubRepo> {
  return call<GitHubRepo>(fetch, token, '/user/repos', {
    method: 'POST',
    body: JSON.stringify({ name, private: priv, description, auto_init: false }),
  })
}

// A repository name GitHub takes: letters, digits, '-', '_' and '.', from
// the document's name ("My thesis (v2)" -> "My-thesis-v2").
export function repoName(stem: string): string {
  return stem.normalize('NFKD').replace(/[^\x00-\x7f]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-').replace(/-+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 100) || 'document'
}

// owner/name of a GitHub remote URL (https or ssh), or null for another
// host.
export function repoOf(url: string): string | null {
  const m = /^(?:https?:\/\/(?:www\.)?github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i
    .exec(url.trim())
  return m ? `${m[1]}/${m[2]}` : null
}

export function webUrl(fullName: string): string {
  return `https://github.com/${fullName}`
}

export function cloneUrl(fullName: string): string {
  return `https://github.com/${fullName}.git`
}

// The search box over the user's repositories: every word in the name or
// description.
export function matchRepo(r: GitHubRepo, query: string): boolean {
  const hay = `${r.full_name} ${r.description ?? ''}`.toLowerCase()
  return query.toLowerCase().split(/\s+/).filter(Boolean).every(w => hay.includes(w))
}

// ---- co-authors: who may work on a document's repository ----

export interface Collaborator { login: string; html_url: string; avatar_url?: string; permissions?: { admin?: boolean; push?: boolean } }
export interface RepoInvitation { id: number; invitee: { login: string } | null; inviter?: { login: string }; created_at?: string }
export interface MyInvitation { id: number; repository: GitHubRepo; inviter: { login: string } | null; created_at?: string }

// The people who may change the repository (its owner among them).
export function listCollaborators(fetch: Fetch, token: string, fullName: string): Promise<Collaborator[]> {
  return call<Collaborator[]>(fetch, token, `/repos/${fullName}/collaborators?per_page=100`)
}

// The people invited who have not accepted yet.
export function listRepoInvitations(fetch: Fetch, token: string, fullName: string): Promise<RepoInvitation[]> {
  return call<RepoInvitation[]>(fetch, token, `/repos/${fullName}/invitations?per_page=100`)
}

// Invite a co-author by their GitHub username: GitHub emails them; once
// they accept they can change the repository. True when invited, false
// when they could already.
export async function inviteCollaborator(fetch: Fetch, token: string, fullName: string, login: string): Promise<boolean> {
  const who = login.trim().replace(/^@/, '')
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(who)) throw new GitHubError(422, 'A GitHub username is letters, digits and dashes (as in github.com/username).')
  try {
    const r = await call<RepoInvitation | null>(fetch, token, `/repos/${fullName}/collaborators/${encodeURIComponent(who)}`, {
      method: 'PUT', body: JSON.stringify({ permission: 'push' }),
    })
    return r !== null
  } catch (e) {
    if (e instanceof GitHubError && e.status === 404) throw new GitHubError(404, `GitHub has no user named ${who}, or you may not invite people to ${fullName}.`)
    throw e
  }
}

export function removeCollaborator(fetch: Fetch, token: string, fullName: string, login: string): Promise<null> {
  return call<null>(fetch, token, `/repos/${fullName}/collaborators/${encodeURIComponent(login)}`, { method: 'DELETE' })
}

export function cancelInvitation(fetch: Fetch, token: string, fullName: string, id: number): Promise<null> {
  return call<null>(fetch, token, `/repos/${fullName}/invitations/${id}`, { method: 'DELETE' })
}

// The invitations waiting for the signed-in user.
export function myInvitations(fetch: Fetch, token: string): Promise<MyInvitation[]> {
  return call<MyInvitation[]>(fetch, token, '/user/repository_invitations?per_page=100')
}

export function acceptInvitation(fetch: Fetch, token: string, id: number): Promise<null> {
  return call<null>(fetch, token, `/user/repository_invitations/${id}`, { method: 'PATCH' })
}
