import { describe, expect, it } from 'vitest'
import { LiveFiles, safeName } from '../src/app/liveFiles.ts'

const bytes = (s: string) => new TextEncoder().encode(s)
const text = (b?: Uint8Array) => (b ? new TextDecoder().decode(b) : null)

function session() {
  const stored = new Map<string, Uint8Array>(), shared = new Map<string, string>()
  let n = 0
  const window = (folder: string, disk: Record<string, string>) => {
    const fs = new Map<string, Uint8Array>(Object.entries(disk).map(([k, v]) => [k, bytes(v)]))
    const arrived: string[] = []
    let puts = 0
    const files = new LiveFiles({
      fs: { exists: async p => fs.has(p), read: async p => fs.get(p)!, write: async (p, d) => { fs.set(p, d) } },
      folder: () => folder, shared,
      put: async d => { puts++; const id = `f${n++}`; stored.set(id, d); return id },
      get: async id => stored.get(id)!, arrived: p => arrived.push(...p), trouble: (name, why) => { throw new Error(name + why) },
    })
    return { files, fs, arrived, puts: () => puts }
  }
  return { shared, window }
}

describe('the pictures of a live session', () => {
  it('two people\'s drawing1.png are two pictures, and nobody\'s own file is written over', async () => {
    const s = session()
    const a = s.window('/a', { '/a/.kherve/figures/drawing1.png': 'A', '/a/.kherve/figures/drawing1.tikz': 'ta' })
    const b = s.window('/b', { '/b/.kherve/figures/drawing1.png': 'B' })
    const na = a.files.name('.kherve/figures/drawing1.png'), nb = b.files.name('/b/.kherve/figures/drawing1.png')
    expect(na).not.toBe(nb)
    expect(a.files.name(na)).toBe(na)
    await Promise.all([a.files.send([na]), b.files.send([nb])])
    await Promise.all([a.files.fetch(), b.files.fetch()])
    expect(text(b.fs.get(`/b/${na}`))).toBe('A')
    expect(text(b.fs.get(`/b/${na.replace('.png', '.tikz')}`))).toBe('ta')
    expect(text(a.fs.get(`/a/${nb}`))).toBe('B')
    expect(text(a.fs.get('/a/.kherve/figures/drawing1.png'))).toBe('A')
    expect(text(b.fs.get('/b/.kherve/figures/drawing1.png'))).toBe('B')
  })

  it('a picture drawn again goes to the others with its source', async () => {
    const s = session()
    const a = s.window('/a', { '/x/c.png': '1', '/x/c.chart.json': 'j1' }), b = s.window('/b', {})
    const n = a.files.name('/x/c.png')
    await a.files.send([n])
    await b.files.fetch()
    b.fs.set(`/b/${n}`, bytes('2'))
    b.fs.set(`/b/${n.replace('.png', '.chart.json')}`, bytes('j2'))
    b.files.changed(`/b/${n}`)
    await b.files.idle()
    await a.files.fetch()
    expect([text(a.fs.get(`/a/${n}`)), text(a.fs.get(`/a/${n.replace('.png', '.chart.json')}`))]).toEqual(['2', 'j2'])
    expect(a.puts()).toBe(2)
  })

  it('a name that is not one of the session\'s is never written', async () => {
    for (const bad of ['../x-l0123456789.png', '.kherve/figures/../../x-l0123456789.png', '/etc/x-l0123456789.png',
      '.kherve/figures/a/b-l0123456789.png', '.kherve/figures/drawing1.png', '.kherve/figures/x-l0123456789.sh', '.kherve/figures/.x-l0123456789.png']) expect(safeName(bad), bad).toBe(false)
    const s = session(), a = s.window('/a', {})
    s.shared.set('../evil-l0123456789.png', 'f0')
    await a.files.fetch()
    expect(a.fs.size).toBe(0)
  })

  it('a document saved elsewhere takes its pictures along', async () => {
    const s = session(), a = s.window('/tmp', { '/x/c.png': '1' })
    const n = a.files.name('/x/c.png')
    await a.files.send([n])
    await a.files.moveTo('/home/me', '/tmp')
    expect(text(a.fs.get(`/home/me/${n}`))).toBe('1')
  })
})
