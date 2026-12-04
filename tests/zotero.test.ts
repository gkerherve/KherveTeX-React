// Zotero's local API as the Bring references window reads it: status,
// collections, references and their BibTeX (answers shaped as Zotero 10's).
import { describe, expect, it } from 'vitest'
import { zoteroBibtex, zoteroCollections, zoteroItems, zoteroStatus, type LocalGet } from '../src/core/zotero.ts'
import { bibItemsFromBibtex } from '../src/core/bibliography.ts'
import { parseEntry } from '../src/core/docReferences.ts'

const item = (key: string, data: Record<string, unknown>) => ({ key, data: { key, ...data } })

function fakeZotero(opts: { api?: boolean; bbt?: boolean; running?: boolean } = {}) {
  const { api = true, bbt = false, running = true } = opts
  const asked: string[] = []
  const get: LocalGet = async (url) => {
    asked.push(url)
    if (!running) throw new Error('connection refused')
    const u = new URL(url)
    if (u.pathname === '/connector/ping') return { status: 200, body: 'Zotero is running' }
    if (u.pathname === '/better-bibtex/cayw') return bbt ? { status: 200, body: 'ready' } : { status: 404, body: 'No endpoint found' }
    if (!api) return { status: 403, body: 'Local API is not enabled' }
    if (u.pathname === '/api/users/0/collections') {
      return { status: 200, body: JSON.stringify([
        { key: 'C2', data: { name: 'Thesis', parentCollection: false } },
        { key: 'C3', data: { name: 'Chapter 1', parentCollection: 'C2' } },
      ]) }
    }
    if (u.pathname === '/api/users/0/items/top' && u.searchParams.get('format') === 'keys') return { status: 200, body: 'A1' }
    if (u.pathname === '/api/users/0/items/top' || u.pathname === '/api/users/0/collections/C2/items/top') {
      const all = [
        item('A1', { itemType: 'journalArticle', title: 'Boron nitride fillers', date: '2021-03-04',
          creators: [{ creatorType: 'author', lastName: 'Okafor', firstName: 'N.' }, { creatorType: 'author', lastName: 'Silva', firstName: 'P.' }] }),
        item('A2', { itemType: 'book', title: 'Heat', date: 'March 2019', creators: [{ creatorType: 'editor', name: 'ACME Press' }] }),
        item('N1', { itemType: 'note', note: 'a note' }),
      ]
      const start = Number(u.searchParams.get('start') ?? 0)
      return { status: 200, body: JSON.stringify(u.pathname.includes('C2') ? all.slice(0, 1) : all.slice(start, start + 100)) }
    }
    if (u.pathname === '/api/users/0/items' && u.searchParams.get('format') === 'bibtex') {
      return { status: 200, body: u.searchParams.get('itemKey')!.split(',').map(k => `@article{${k.toLowerCase()},\n\ttitle = {T ${k}},\n}`).join('\n\n') }
    }
    return { status: 404, body: 'No endpoint found' }
  }
  return { get, asked }
}

describe('Zotero', () => {
  it('ticks each step: open, local API, Better BibTeX', async () => {
    expect(await zoteroStatus(fakeZotero().get)).toEqual({ running: true, api: true, bbt: false })
    expect(await zoteroStatus(fakeZotero({ api: false }).get)).toEqual({ running: true, api: false, bbt: false })
    expect(await zoteroStatus(fakeZotero({ api: false, bbt: true }).get)).toEqual({ running: true, api: false, bbt: true })
    expect(await zoteroStatus(fakeZotero({ running: false }).get)).toEqual({ running: false, api: false, bbt: false })
  })

  it('lists the collections, nested ones with their parent', async () => {
    expect(await zoteroCollections(fakeZotero().get)).toEqual([
      { key: 'C3', name: 'Chapter 1', parent: 'C2' },
      { key: 'C2', name: 'Thesis', parent: '' },
    ])
  })

  it('lists the references (not notes) with authors and year', async () => {
    const items = await zoteroItems(fakeZotero().get)
    expect(items.map(i => [i.key, i.title, i.authors, i.year])).toEqual([
      ['A1', 'Boron nitride fillers', 'Okafor, Silva', '2021'],
      ['A2', 'Heat', 'ACME Press', '2019'],
    ])
    expect((await zoteroItems(fakeZotero().get, 'C2')).map(i => i.key)).toEqual(['A1'])
  })

  it('takes the chosen ones as Zotero\'s BibTeX, 50 at a time', async () => {
    const z = fakeZotero()
    const keys = Array.from({ length: 60 }, (_, i) => `K${i}`)
    const bib = await zoteroBibtex(z.get, keys)
    expect(bib.match(/@article/g)).toHaveLength(60)
    expect(z.asked.filter(u => u.includes('format=bibtex'))).toHaveLength(2)
  })
})

describe('bibItemsFromBibtex', () => {
  it('writes BibTeX entries as \\bibitem text, keys kept unique', () => {
    const bib = '@article{okafor2021,\n  author = {Okafor, Nnamdi and Silva, Pedro},\n  title = {Ceramic fillers},\n  journal = {Example Polym. Rev.},\n  volume = {8},\n  pages = {101-128},\n  year = {2021},\n  doi = {10.1/x}\n}\n\n@book{heat,\n  editor = {Haas, R.},\n  title = {Heat},\n  publisher = {ACME},\n  date = {2019-01-02}\n}\n'
    const items = bibItemsFromBibtex(bib, ['heat'], parseEntry)
    expect(items).toEqual([
      { key: 'okafor2021', label: '', text: 'N.~Okafor and P.~Silva, \\emph{Ceramic fillers}, Example Polym. Rev. \\textbf{8}, 101--128 (2021). \\url{https://doi.org/10.1/x}' },
      { key: 'heat_2', label: '', text: 'R.~Haas, \\emph{Heat}, ACME (2019).' },
    ])
  })
})
