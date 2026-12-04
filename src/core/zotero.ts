// References straight from a running Zotero (port 23119 on this computer).
//
// 1. Better BibTeX's "Cite as you write" (CAYW): Zotero shows its own
//    picker; the references chosen come back as BibTeX.
// 2. Zotero 7's local API (Settings ▸ Advanced ▸ "Allow other
//    applications on this computer to communicate with Zotero"): the
//    collections and references listed in kTeX, the chosen ones as
//    BibTeX. No add-on needed. (Zotero answers programs only, not web
//    pages: the online kTeX cannot use either.)
// The HTTP GET is injected (platform localhostGet), so this has no DOM.

export const ZOTERO = 'http://127.0.0.1:23119'

export type LocalGet = (url: string, timeoutSecs: number) => Promise<{ status: number; body: string }>

async function tryGet(get: LocalGet, path: string, secs: number) {
  try {
    return await get(ZOTERO + path, secs)
  } catch {
    return null
  }
}

// Each thing the Bring references window ticks: Zotero is open, its local
// API is on (the library can be read), Better BibTeX is installed.
export interface ZoteroStatus { running: boolean; api: boolean; bbt: boolean }
export async function zoteroStatus(get: LocalGet): Promise<ZoteroStatus> {
  const [ping, api, probe] = await Promise.all([
    tryGet(get, '/connector/ping', 3),
    tryGet(get, '/api/users/0/items/top?limit=1&format=keys', 5),
    tryGet(get, '/better-bibtex/cayw?probe=true', 3),
  ])
  return {
    running: !!(ping || api || probe),
    api: !!api && api.status === 200,
    bbt: !!probe && probe.status === 200 && /ready/i.test(probe.body),
  }
}

// The references picked in Zotero's CAYW window, as BibTeX ('' when the
// picker was closed without a choice). Waits for the person to pick.
export async function zoteroPick(get: LocalGet): Promise<string> {
  for (const translator of ['betterbibtex', 'Better%20BibTeX', 'ca65189f-8815-4afe-8c8b-8c7c15f0edca']) {
    const r = await get(`${ZOTERO}/better-bibtex/cayw?format=translate&translator=${translator}`, 600)
    if (r.status === 200) return r.body.trim()
  }
  throw new Error('Better BibTeX did not export the references.')
}

// ---- the library, read through Zotero's local API -----------------------
// (Zotero 7 and later: Settings ▸ Advanced ▸ "Allow other applications on
// this computer to communicate with Zotero"). Only reads; nothing is
// written to Zotero.

export interface ZoteroCollection { key: string; name: string; parent: string }
export interface ZoteroItem { key: string; type: string; title: string; authors: string; year: string; collections: string[] }

async function pages(get: LocalGet, path: string, pageSize = 100, max = 20000): Promise<unknown[]> {
  const out: unknown[] = []
  for (let start = 0; start < max; start += pageSize) {
    const sep = path.includes('?') ? '&' : '?'
    const r = await get(`${ZOTERO}${path}${sep}format=json&limit=${pageSize}&start=${start}`, 60)
    if (r.status !== 200) throw new Error(`Zotero answered ${r.status}: ${r.body.slice(0, 200)}`)
    const list = JSON.parse(r.body || '[]') as unknown[]
    out.push(...list)
    if (list.length < pageSize) break
  }
  return out
}

// Every collection of My Library (nested ones name their parent).
export async function zoteroCollections(get: LocalGet): Promise<ZoteroCollection[]> {
  const raw = await pages(get, '/api/users/0/collections') as { key: string; data?: { name?: string; parentCollection?: string | false } }[]
  return raw.map(c => ({ key: c.key, name: c.data?.name ?? c.key, parent: c.data?.parentCollection || '' }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

const NOT_REFS = new Set(['attachment', 'note', 'annotation'])

// "Smith, J. and Doe" as a list shows it: surnames, "et al." after three.
function creatorsText(cs: { lastName?: string; firstName?: string; name?: string; creatorType?: string }[]): string {
  const people = cs.filter(c => !c.creatorType || c.creatorType === 'author' || c.creatorType === 'editor')
  const names = (people.length ? people : cs).map(c => c.lastName || c.name || c.firstName || '').filter(Boolean)
  return names.length > 3 ? `${names.slice(0, 3).join(', ')} et al.` : names.join(', ')
}

// The references of My Library, or of one collection: title, authors, year.
export async function zoteroItems(get: LocalGet, collection = ''): Promise<ZoteroItem[]> {
  const path = collection ? `/api/users/0/collections/${collection}/items/top` : '/api/users/0/items/top'
  const raw = await pages(get, path) as { key: string; data?: Record<string, unknown> }[]
  return raw.filter(r => !NOT_REFS.has(String(r.data?.itemType ?? ''))).map(r => {
    const d = r.data ?? {}
    return {
      key: r.key,
      type: String(d.itemType ?? ''),
      title: String(d.title ?? '') || String(d.caseName ?? d.nameOfAct ?? d.subject ?? ''),
      authors: creatorsText((d.creators as never[]) ?? []),
      year: /\d{4}/.exec(String(d.date ?? ''))?.[0] ?? '',
      collections: (d.collections as string[]) ?? [],
    }
  })
}

// The chosen items as BibTeX (Zotero's own BibTeX export), 50 at a time.
export async function zoteroBibtex(get: LocalGet, keys: string[]): Promise<string> {
  const parts: string[] = []
  for (let i = 0; i < keys.length; i += 50) {
    const r = await get(`${ZOTERO}/api/users/0/items?itemKey=${keys.slice(i, i + 50).join(',')}&format=bibtex`, 60)
    if (r.status !== 200) throw new Error(`Zotero answered ${r.status}: ${r.body.slice(0, 200)}`)
    if (r.body.trim()) parts.push(r.body.trim())
  }
  return parts.join('\n\n')
}
