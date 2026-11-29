// Two co-authors syncing one document through a shared copy (app/collab.ts),
// over an in-memory git: commits, a remote, a copy each.
import { describe, expect, it } from 'vitest'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import * as M from '../src/core/model.ts'
import type { Block, Document } from '../src/core/model.ts'
import { CollabSession, type CollabGit } from '../src/app/collab.ts'
import type { SyncState } from '../src/core/syncState.ts'

type Files = Map<string, Uint8Array>
interface Commit { parents: string[]; files: Files; author: string }

class World {
  commits = new Map<string, Commit>()
  remote: string | null = null
  n = 0
  // Run once just before the next push lands (a co-author racing you).
  beforePush: (() => Promise<void>) | null = null
  add(c: Commit): string { const id = `c${++this.n}`; this.commits.set(id, c); return id }
  ancestors(id: string | null): string[] {
    const out: string[] = []
    const todo = id ? [id] : []
    while (todo.length) {
      const x = todo.shift()!
      if (out.includes(x)) continue
      out.push(x)
      todo.push(...this.commits.get(x)!.parents)
    }
    return out
  }
}

class Copy implements CollabGit {
  head: string | null = null
  fetched: string | null = null
  work: Files = new Map()
  readonly world: World
  readonly root: string
  readonly author: string
  constructor(world: World, root: string, author: string) { this.world = world; this.root = root; this.author = author }
  rel(abs: string) { return abs.slice(this.root.length + 1) }
  clone() { this.head = this.world.remote; this.fetched = this.head; this.work = new Map(this.world.commits.get(this.head!)!.files) }
  files(id: string | null): Files { return id ? this.world.commits.get(id)!.files : new Map() }
  async commitAll(): Promise<string | null> {
    const cur = this.files(this.head)
    const same = cur.size === this.work.size && [...this.work].every(([p, d]) => cur.get(p) && strFromU8(cur.get(p)!) === strFromU8(d))
    if (this.head && same) return null
    this.head = this.world.add({ parents: this.head ? [this.head] : [], files: new Map(this.work), author: this.author })
    return this.head
  }
  async fetch(): Promise<[boolean, string]> { this.fetched = this.world.remote; return [true, 'Fetched.'] }
  async syncState(): Promise<SyncState> {
    const mine = this.world.ancestors(this.head), theirs = this.world.ancestors(this.fetched)
    const base = theirs.find(x => mine.includes(x)) ?? null
    const incoming = theirs.filter(x => !mine.includes(x))
    const bf = this.files(base), tf = this.files(this.fetched)
    const changed = [...new Set([...bf.keys(), ...tf.keys()])].filter(p => strFromU8(bf.get(p) ?? new Uint8Array()) !== strFromU8(tf.get(p) ?? new Uint8Array()) || bf.has(p) !== tf.has(p))
    return { root: this.root, branch: 'dev', head: this.head, theirs: this.fetched, base, ahead: mine.filter(x => !theirs.includes(x)).length,
      behind: incoming.length, authors: [...new Set(incoming.map(x => this.world.commits.get(x)!.author))], changed }
  }
  async fileAt(_d: string, oid: string, p: string) { return this.files(oid).get(p) ?? null }
  async fastForward(_d: string, oid: string): Promise<[boolean, string]> { this.head = oid; this.work = new Map(this.files(oid)); return [true, 'ok'] }
  async commitMerge(_d: string, theirs: string, _m: string, paths: string[]) {
    const files = new Map(this.files(this.head))
    for (const p of paths) { const d = this.work.get(p); if (d) files.set(p, d); else files.delete(p) }
    this.head = this.world.add({ parents: [this.head!, theirs], files, author: this.author })
    return this.head
  }
  async push(): Promise<[boolean, string]> {
    if (this.world.beforePush) { const f = this.world.beforePush; this.world.beforePush = null; await f() }
    if (this.world.remote && !this.world.ancestors(this.head).includes(this.world.remote)) return [false, 'rejected: non-fast-forward']
    this.world.remote = this.head
    return [true, 'Pushed.']
  }
  session(asChanges = false) {
    return new CollabSession({
      git: this, me: () => this.author, asChanges: () => asChanges, now: () => '2026-11-30T12:00:00',
      fs: { write: async (p, d) => { this.work.set(this.rel(p), d) }, remove: async p => { this.work.delete(this.rel(p)) } },
    })
  }
  // The document in this copy, and a way to edit it.
  doc(): Document { return M.fromJson(strFromU8(unzipSync(this.work.get('thesis.ktex')!)['document.json'])) }
  edit(f: (b: Block[]) => Block[], pics: Record<string, Uint8Array> = {}) {
    const z = unzipSync(this.work.get('thesis.ktex')!)
    const d = this.doc()
    z['document.json'] = strToU8(M.toJson(M.document(f(d.children), d.meta)))
    Object.assign(z, pics)
    this.work.set('thesis.ktex', zipSync(z))
  }
}

const p = (s: string) => M.paragraph([M.text(s)])
const text = (d: Document, way: 'accept' | 'reject' | 'as is' = 'as is') => d.children.map(b => {
  if (!('children' in b)) return `[${b.type}]`
  return b.children.map(n => {
    if (n.type !== 'Text') return ''
    if (way === 'accept' && n.marks.some(m => m.startsWith('del:'))) return ''
    if (way === 'reject' && n.marks.some(m => m.startsWith('ins:'))) return ''
    return n.text
  }).join('')
})

function start() {
  const world = new World()
  const me = new Copy(world, '/me/thesis', 'Morgan')
  me.work.set('thesis.ktex', zipSync({ 'document.json': strToU8(M.toJson(M.document([M.section(1, [M.text('Intro')]), p('One.'), p('Two.'), p('Three.')]))) }))
  me.work.set('notes.txt', strToU8('notes'))
  const ann = new Copy(world, '/ann/thesis', 'Ann Lee')
  return { world, me, ann }
}

describe('two co-authors syncing', () => {
  it('first sync sends; the other takes it; edits in different places both kept', async () => {
    const { me, ann } = start()
    expect((await me.session().sync('/me/thesis', null, 'Thesis')).sent).toBe(true)
    ann.clone()
    me.edit(b => b.map(x => (text(M.document([x]))[0] === 'One.' ? p('One, by Morgan.') : x)))
    ann.edit(b => [...b.slice(0, 3), p('Two and a half, by Ann.'), ...b.slice(3)])
    // Ann first: hers goes up as it is.
    const a1 = await ann.session().sync('/ann/thesis', null, 'Thesis')
    expect([a1.ok, a1.sent, a1.received]).toEqual([true, true, false])
    // Then Morgan: both edits, merged and sent.
    const m1 = await me.session().sync('/me/thesis', null, 'Thesis')
    expect([m1.ok, m1.sent, m1.received]).toEqual([true, true, true])
    expect(m1.changed).toEqual(['/me/thesis/thesis.ktex'])
    expect(m1.authors).toEqual(['Ann Lee'])
    expect(text(me.doc())).toEqual(['Intro', 'One, by Morgan.', 'Two.', 'Two and a half, by Ann.', 'Three.'])
    // Ann syncs again: Morgan's merge comes in as it is.
    const a2 = await ann.session().sync('/ann/thesis', null, 'Thesis')
    expect([a2.ok, a2.received]).toEqual([true, true])
    expect(text(ann.doc())).toEqual(text(me.doc()))
    expect(strFromU8(ann.work.get('notes.txt')!)).toBe('notes')
  })

  it('a paragraph both changed: Ann\'s version on Morgan\'s as her tracked changes', async () => {
    const { me, ann } = start()
    await me.session().sync('/me/thesis', null, 'Thesis')
    ann.clone()
    me.edit(b => b.map(x => (text(M.document([x]))[0] === 'Two.' ? p('Two, as Morgan says.') : x)))
    ann.edit(b => b.map(x => (text(M.document([x]))[0] === 'Two.' ? p('Two, as Ann says.') : x)))
    await ann.session().sync('/ann/thesis', null, 'Thesis')
    const m = await me.session().sync('/me/thesis', null, 'Thesis')
    expect(m.report.clashes).toBe(1)
    expect(m.message).toMatch(/1 paragraph you both changed/)
    expect(text(me.doc(), 'accept')[2]).toBe('Two, as Ann says.')
    expect(text(me.doc(), 'reject')[2]).toBe('Two, as Morgan says.')
    const marks = me.doc().children.flatMap(b => ('children' in b ? b.children : [])).flatMap(n => (n.type === 'Text' ? n.marks : []))
    expect(marks.some(k => k.startsWith('ins:Ann%20Lee|'))).toBe(true)
  })

  it('a supervisor\'s edits to review: they come as tracked changes', async () => {
    const { me, ann } = start()
    await me.session().sync('/me/thesis', null, 'Thesis')
    ann.clone()
    ann.edit(b => b.map(x => (text(M.document([x]))[0] === 'Three.' ? p('Three, corrected.') : x)))
    await ann.session().sync('/ann/thesis', null, 'Thesis')
    const m = await me.session(true).sync('/me/thesis', null, 'Thesis')
    expect(m.report.tracked).toBe(1)
    expect(text(me.doc(), 'reject')[3]).toBe('Three.')
    expect(text(me.doc(), 'accept')[3]).toBe('Three, corrected.')
  })

  it('someone sends theirs while you merge: it syncs again and keeps everything', async () => {
    const { world, me, ann } = start()
    await me.session().sync('/me/thesis', null, 'Thesis')
    ann.clone()
    ann.edit(b => [...b, p('Four, by Ann.')])
    await ann.session().sync('/ann/thesis', null, 'Thesis')
    me.edit(b => [b[0], p('Zero, by Morgan.'), ...b.slice(1)])
    // Ann sends one more change just before Morgan's upload.
    world.beforePush = async () => {
      ann.edit(b => b.map(x => (text(M.document([x]))[0] === 'One.' ? p('One, by Ann.') : x)))
      await ann.session().sync('/ann/thesis', null, 'Thesis')
    }
    const m = await me.session().sync('/me/thesis', null, 'Thesis')
    expect(m.ok).toBe(true)
    expect(text(me.doc())).toEqual(['Intro', 'Zero, by Morgan.', 'One, by Ann.', 'Two.', 'Three.', 'Four, by Ann.'])
  })

  it('nothing new: up to date', async () => {
    const { me } = start()
    await me.session().sync('/me/thesis', null, 'Thesis')
    expect((await me.session().sync('/me/thesis', null, 'Thesis')).message).toMatch(/Up to date/)
  })
})
