// Comments and tracked changes with Overleaf, with a real git: a bare
// repository stands for the Overleaf project, a clone of it for a co-author
// on overleaf.com. Overleaf's own Review panel never reaches git, so what
// travels is the LaTeX: the changes package's \highlight (comments), \added
// and \deleted, a co-author's \todo, and their % lines (never wiped out).
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { importTex, keepRemarks } from '../src/core/importers.ts'
import * as M from '../src/core/model.ts'
import type { Block, Document, Inline } from '../src/core/model.ts'
import * as overleaf from '../src/core/overleaf.ts'
import { cliOverleafIo } from '../src/core/overleafCli.ts'
import { figuresByPath, mergeOverleafVersion, sentBase, type OverleafBase } from '../src/core/overleafMerge.ts'
import { nodeFs } from './nodeFs.ts'

const hasGit = spawnSync('git', ['--version']).status === 0

const io = cliOverleafIo({
  fs: nodeFs,
  run: async (prog, args, o) => {
    const r = spawnSync(prog, args, { cwd: o.cwd, env: { ...process.env, ...(o.env ?? {}) }, encoding: 'utf8' })
    return { code: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '', error: r.error ? String(r.error) : null }
  },
  listDir: async d => readdirSync(d, { withFileTypes: true }).map(e => ({ name: e.name, path: join(d, e.name), isDir: e.isDirectory(), isFile: e.isFile() })),
  mkdir: async d => { mkdirSync(d, { recursive: true }) },
  remove: async f => { rmSync(f, { recursive: true, force: true }) },
})

const plain = (inl: Inline[]): string => inl.map(n => (n.type === 'Text' ? n.text : 'children' in n ? plain(n.children as Inline[]) : '')).join('')
const git = (cwd: string, ...args: string[]) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8' })

const opt = { author: 'Ann Lee', time: '2026-11-30T10:00:00' }
const readOurs = async (p: string) => (await nodeFs.exists(p) ? nodeFs.read(p) : null)

// One kTeX user and one Overleaf co-author on a project of their own.
function setup(name: string) {
  const tmp = mkdtempSync(join(tmpdir(), `overleaf-pics-${name}-`))
  const server = join(tmp, 'server.git')
  execFileSync('git', ['init', '-q', '--bare', '-b', 'master', server])
  const pics = join(tmp, 'mine')
  mkdirSync(pics)
  const cache = join(tmp, 'cache')
  const s = {
    tmp, pics,
    ours: M.document([]) as Document,
    base: null as (OverleafBase & { commit: string | null }) | null,
    lastStatus: '',
    // Where the app puts pictures that came from Overleaf.
    incoming: join(tmp, 'incoming'),
    write(file: string, data: Uint8Array) { writeFileSync(join(pics, file), data); return join(pics, file) },
    // The app's Send: theirs in (merged), then yours up.
    async send(): Promise<{ clashes: number; bothKept: number; fromThem: number }> {
      const folder = await overleaf.openProject(server, '', cache, io)
      const main = await overleaf.readMain(folder, io)
      let clashes = 0, bothKept = 0, fromThem = 0
      if (main && s.base) {
        const readTheirs = async (p: string) => readOurs(p.startsWith('/') ? p : join(folder, p))
        const m = await mergeOverleafVersion(s.base, s.ours, main.tex, opt, folder,
          await overleaf.cloneImportFs(folder, io), readOurs, readTheirs)
        // Pictures of theirs: copied out of the clone, siblings and all.
        mkdirSync(s.incoming, { recursive: true })
        for (const [k, f] of m.files) {
          if (f.startsWith('/')) continue
          const src = join(folder, f), stem = f.replace(/^.*\//, '').replace(/\.[^.]*$/, '')
          const dest = join(s.incoming, `${k.slice(5, 13)}-${f.replace(/^.*\//, '')}`)
          writeFileSync(dest, readFileSync(src))
          const dir = src.replace(/\/[^/]*$/, '')
          for (const e of readdirSync(dir)) {
            if (e !== f.replace(/^.*\//, '') && e.startsWith(stem + '.')) {
              writeFileSync(dest.replace(/\.[^.]*$/, '') + e.slice(stem.length), readFileSync(join(dir, e)))
            }
          }
          m.files.set(k, dest)
        }
        s.ours = figuresByPath(m.doc, m.files)
        ;({ clashes, bothKept, fromThem } = m.report)
        if (clashes) return { clashes, bothKept, fromThem }
      }
      const sent = await overleaf.pushProject(s.ours, pics, folder, '', null, 'Update from kTeX', io, nodeFs,
        Object.keys(s.base?.pictures ?? {}))
      s.lastStatus = sent.status
      s.base = { ...await sentBase(s.ours, sent.tex, pics, nodeFs), commit: sent.commit }
      return { clashes, bothKept, fromThem }
    },
    // A co-author's commit on overleaf.com: `edit` gets their clone.
    coAuthor(edit: (work: string) => void) {
      const work = join(tmp, 'ann')
      rmSync(work, { recursive: true, force: true })
      execFileSync('git', ['clone', '-q', server, work])
      edit(work)
      git(work, 'add', '-A')
      git(work, '-c', 'user.name=Ann Lee', '-c', 'user.email=ann@example.org', 'commit', '-q', '--allow-empty', '-m', 'Update on Overleaf.')
      git(work, 'push', '-q', 'origin', 'HEAD:master')
    },
    // A file of the project as Overleaf has it now.
    onServer(file: string): Uint8Array {
      const w = join(tmp, 'look')
      rmSync(w, { recursive: true, force: true })
      execFileSync('git', ['clone', '-q', server, w])
      return readFileSync(join(w, file))
    },
    serverHas(file: string): boolean {
      const w = join(tmp, 'look')
      rmSync(w, { recursive: true, force: true })
      execFileSync('git', ['clone', '-q', server, w])
      return existsSync(join(w, file))
    },
    commits(): number { return Number(git(server, 'rev-list', '--count', 'master').trim()) },
  }
  return s
}

const para = (t: string) => M.paragraph([M.text(t)])
const texOf = (s: ReturnType<typeof setup>) => new TextDecoder().decode(s.onServer('main.tex'))


const edit = (work: string, f: (t: string) => string) => {
  const p = join(work, 'main.tex')
  const was = readFileSync(p, 'utf8'), now = f(was)
  if (now === was) throw new Error('the co-author edit did not apply')
  writeFileSync(p, now)
}
const T0 = '2026-11-30T09:00:00'
const start = (name: string, markup?: 'simple' | 'none' | 'original') => {
  const s = setup(name)
  s.ours = M.document([
    M.paragraph([M.text('The first paragraph says '), M.comment([M.text('the yield')], { author: 'Gwil Kerherve', note: 'Check this number', timestamp: T0 }), M.text(' was high this year.')]),
    M.paragraph([M.text('The second paragraph is about '), M.text('something', [`ins:Gwil%20Kerherve|${T0}`]), M.text('old', [`del:Gwil%20Kerherve|${T0}`]), M.text(' else entirely.')]),
    para('A third paragraph nobody comments on, long enough to be found.'),
  ] as Block[])
  if (markup) s.ours = { ...s.ours, meta: { ...s.ours.meta, markup } }
  return s
}
const inlinesOf = (d: Document): Inline[] => d.children.flatMap(b => ('children' in b ? (b.children as Inline[]) : []))
const comments = (d: Document) => inlinesOf(d).filter(n => n.type === 'Comment') as M.Comment[]
const tracked = (d: Document) => inlinesOf(d).filter(n => n.type === 'Text' && n.marks.some(m => /^(ins|del):/.test(m)))
  .map(n => [(n as M.Text).text, (n as M.Text).marks.find(m => /^(ins|del):/.test(m))])
const raws = (d: Document) => inlinesOf(d).filter(n => n.type === 'InlineRaw').map(n => (n as M.InlineRaw).latex)
const bodyOf = (s: ReturnType<typeof setup>) => texOf(s).split('\\begin{document}')[1]
const theirTracked = [['something', `ins:Gwil%20Kerherve|${T0}`], ['old', `del:Gwil%20Kerherve|${T0}`]]

// Real git, many processes: slow when the other suites run beside it.
vi.setConfig({ testTimeout: 30_000 })

describe.skipIf(!hasGit)('comments and tracked changes with Overleaf, with a real git', () => {
  it('your comments and tracked changes reach Overleaf as LaTeX; a second send sends nothing', async () => {
    const s = start('sent')
    await s.send()
    const tex = texOf(s)
    expect(tex).toContain('\\highlight[id=GwilKerherve, comment={Check this number}]{the yield}')
    expect(tex).toContain('\\added[id=GwilKerherve]{something}\\deleted[id=GwilKerherve]{old}')
    expect(tex).toContain('\\definechangesauthor[name={Gwil Kerherve}')
    const n = s.commits()
    await s.send()
    expect(s.commits()).toBe(n)
  })

  it('a co-author edits the paragraph with your tracked changes: they stay tracked changes, times and all', async () => {
    const s = start('tracked')
    await s.send()
    s.coAuthor(w => edit(w, t => t.replace('second paragraph', 'second short paragraph')))
    const r = await s.send()
    expect(r.fromThem).toBe(1)
    expect(plain(s.ours.children[1].type === 'Paragraph' ? s.ours.children[1].children : [])).toContain('second short paragraph')
    expect(tracked(s.ours)).toEqual(theirTracked)
    expect(raws(s.ours)).toEqual([])
    expect(bodyOf(s)).toContain('\\added[id=GwilKerherve]{something}')
  })

  it('Simple Markup on: Overleaf still gets the tracked changes, and they come back', async () => {
    for (const mode of ['simple', 'none', 'original'] as const) {
      const s = start(`markup-${mode}`, mode)
      await s.send()
      expect(bodyOf(s)).toContain('\\added[id=GwilKerherve]{something}\\deleted[id=GwilKerherve]{old}')
      s.coAuthor(w => edit(w, t => t.replace('second paragraph', 'second short paragraph')))
      await s.send()
      expect(tracked(s.ours)).toEqual(theirTracked)
      expect(s.ours.meta.markup).toBe(mode)
    }
  }, 30_000)

  it('a co-author edits your note, or the text around the comment', async () => {
    const s = start('note')
    await s.send()
    s.coAuthor(w => edit(w, t => t.replace('{Check this number}', '{Checked: it is 42\\%}').replace('this year', 'last year')))
    await s.send()
    expect(comments(s.ours).map(c => [c.author, c.note, c.timestamp, plain(c.children)]))
      .toEqual([['Gwil Kerherve', 'Checked: it is 42%', T0, 'the yield']])
    expect(plain(inlinesOf(s.ours))).toContain('was high last year.')
  })

  it('a co-author takes your comment out: the text stays, the comment goes', async () => {
    const s = start('resolve')
    await s.send()
    s.coAuthor(w => edit(w, t => t.replace('\\highlight[id=GwilKerherve, comment={Check this number}]{the yield}', 'the yield')))
    await s.send()
    expect(comments(s.ours)).toEqual([])
    expect(plain(inlinesOf(s.ours))).toContain('The first paragraph says the yield was high this year.')
  })

  it('a co-author writes a \\highlight comment (or a \\kcomment), even inside your tracked insertion', async () => {
    const s = start('theirs')
    await s.send()
    s.coAuthor(w => edit(w, t => t.replace('{something}', '{\\kcomment{Ann Lee}{}{Too vague?}{something}}')
      .replace('nobody comments on', '\\highlight[id=GwilKerherve, comment={Really?}]{nobody} comments on')))
    await s.send()
    expect(comments(s.ours).map(c => [c.author, c.note, plain(c.children)])).toEqual([
      ['Gwil Kerherve', 'Check this number', 'the yield'],
      ['Ann Lee', 'Too vague?', 'something'],
      ['Gwil Kerherve', 'Really?', 'nobody'],
    ])
    const inside = comments(s.ours)[1].children[0] as M.Text
    expect(inside.marks).toEqual([`ins:Gwil%20Kerherve|${T0}`])
    expect(raws(s.ours)).toEqual([])
  })

  it("a co-author's \\todo and the changes package's \\comment become comments on the word before them", async () => {
    const s = start('todo')
    await s.send()
    s.coAuthor(w => edit(w, t => t.replace('was high this year', 'was high\\todo[author=Ann Lee]{source?} this year')
      .replace('long enough', 'long\\todo{why?} enough').replace('A third', '\\comment[id=GwilKerherve]{Mine} A third')))
    await s.send()
    expect(comments(s.ours).map(c => [c.author, c.note, plain(c.children)])).toEqual([
      ['Gwil Kerherve', 'Check this number', 'the yield'],
      ['Ann Lee', 'source?', 'high'],
      ['Gwil Kerherve', 'Mine', 'A'],
      ['Overleaf', 'why?', 'long'],
    ])
    expect(plain(inlinesOf(s.ours))).toContain('was high this year.')
    expect(raws(s.ours)).toEqual([])
  })

  it("a co-author's \\replaced and \\added come in as tracked changes under their name", async () => {
    const s = start('replaced')
    await s.send()
    s.coAuthor(w => edit(w, t => t
      .replace('\\begin{document}', '\\definechangesauthor[name={Ann Lee}, color=blue]{AnnLee}\n\\begin{document}')
      .replace('nobody comments on', '\\replaced[id=AnnLee]{no one}{nobody} comments\\added[id=AnnLee]{ yet} on')))
    await s.send()
    expect(tracked(s.ours).slice(2)).toEqual([['no one', 'ins:Ann%20Lee|'], ['nobody', 'del:Ann%20Lee|'], [' yet', 'ins:Ann%20Lee|']])
  })

  it("a co-author's % lines stay on Overleaf, send after send", async () => {
    const s = start('remark')
    await s.send()
    s.coAuthor(w => edit(w, t => t.replace('The second paragraph', '% Ann: should we cut this?\nThe second paragraph')
      .replace('was high this year.', 'was high this year. % trailing note')
      .replace('\\end{document}', '% the end\n\\end{document}')))
    const r = await s.send()
    expect(r.fromThem).toBeGreaterThan(0)
    expect(raws(s.ours)).toEqual(['% trailing note\n', '% Ann: should we cut this?\n', '% the end\n'])
    let tex = bodyOf(s)
    expect(tex).toContain('% Ann: should we cut this?\nThe second paragraph')
    expect(tex).toContain('was high this year. % trailing note\n')
    expect(tex).toContain('% the end\n')
    // Nothing more to send: the same LaTeX both ways.
    const n = s.commits()
    await s.send()
    expect(s.commits()).toBe(n)
    // You edit the paragraph: the line is still there.
    const p = s.ours.children[1] as M.Paragraph
    s.ours = { ...s.ours, children: [s.ours.children[0], { ...p, children: [...p.children, M.text(' More.')] }, ...s.ours.children.slice(2)] }
    await s.send()
    tex = bodyOf(s)
    expect(tex).toContain('% Ann: should we cut this?\nThe second paragraph')
    expect(tex).toContain('else entirely. More.')
  })
})

describe('reading LaTeX notes', () => {
  it('keepRemarks: % comments of the body, not in environments nor the preamble', () => {
    const tex = '\\documentclass{article}\n% preamble note\n\\begin{document}\nText. % a\nMore.\n\n% b\n\n\\begin{itemize}\n\\item One % c\n\\end{itemize}\nEnd.%\n\\end{document}\n'
    const out = keepRemarks(tex)
    expect(out).toContain('% preamble note')
    expect(out).toContain('% c')
    expect(out).not.toContain('% a')
    expect(out).not.toContain('% b')
    expect(out).toContain('End.%')
    const d = importTex(tex, null, undefined, { keepRemarks: true })
    expect(raws(d)).toEqual(['% a\n', '% b\n'])
  })

  it('without keepRemarks, comments are dropped as before', () => {
    const d = importTex('\\documentclass{article}\n\\begin{document}\nText. % a\nMore.\n\\end{document}\n')
    expect(raws(d)).toEqual([])
    expect(plain(inlinesOf(d)).replace(/\s+/g, ' ')).toBe('Text. More.')
  })

  it('a \\todo with nothing before it sits on the word after it', () => {
    const d = importTex('\\documentclass{article}\n\\begin{document}\n\\todo{first} Words here.\n\\end{document}\n')
    expect(comments(d).map(c => [c.author, c.note, plain(c.children)])).toEqual([['Overleaf', 'first', 'Words']])
    expect(plain(inlinesOf(d))).toBe('Words here.')
  })
})
