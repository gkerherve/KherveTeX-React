// Pictures both ways with Overleaf, with a real git: a bare repository
// stands for the Overleaf project, a clone of it for a co-author on
// overleaf.com. Every case checks the picture itself (its bytes), not only
// the LaTeX: a picture replaced on one side must reach the other, a picture
// nobody touched must stay as it is, and a picture made of several files
// (a drawing's .png, .svg and .pdf; a chart's .png, .pdf and .chart.json;
// a figure with several panels) must travel whole.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import * as M from '../src/core/model.ts'
import type { Block, Document, Inline } from '../src/core/model.ts'
import * as overleaf from '../src/core/overleaf.ts'
import { cliOverleafIo } from '../src/core/overleafCli.ts'
import { figuresByPath, mergeOverleafVersion, sentBase, type OverleafBase } from '../src/core/overleafMerge.ts'
import { mergeChapterFromOverleaf, projectLatex, type ProjectBase } from '../src/core/overleafProject.ts'
import { chapterStem } from '../src/core/serializer.ts'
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

// Distinct little files: a PNG, a PDF, an SVG, a chart's spec.
const png = (n: number) => new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, n, n, n, n])
const pdf = (n: number) => new TextEncoder().encode(`%PDF-1.4\n% picture ${n}\n%%EOF\n`)
const svg = (n: number) => new TextEncoder().encode(`<svg xmlns="http://www.w3.org/2000/svg"><!-- ${n} --></svg>`)
const spec = (n: number) => new TextEncoder().encode(`{"kind":"bar","data":[${n}]}`)
const plain = (inl: Inline[]): string => inl.map(n => (n.type === 'Text' ? n.text : 'children' in n ? plain(n.children as Inline[]) : '')).join('')
const texts = (d: Document) => d.children.map(b => ('children' in b ? plain(b.children as Inline[]) : `[${b.type}]`))
const git = (cwd: string, ...args: string[]) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8' })
const same = (a: Uint8Array, b: Uint8Array) => Buffer.from(a).equals(Buffer.from(b))
const figs = (d: Document) => d.children.filter(b => b.type === 'Figure') as M.Figure[]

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

// Real git, many processes: slow when the other suites run beside it.
vi.setConfig({ testTimeout: 30_000 })

describe.skipIf(!hasGit)('pictures with Overleaf, with a real git', () => {
  it('several pictures, nothing changed: a second send sends nothing, every picture stays yours', async () => {
    const s = setup('same')
    s.ours = M.document([
      para('A paragraph before the pictures, long enough to be found.'),
      M.figure({ path: s.write('a.png', png(1)), caption: 'First', label: 'fig:a', width: '0.5\\linewidth' }),
      M.figure({ path: s.write('b.jpg', png(2)), caption: 'Second', label: 'fig:b', width: '0.5\\linewidth' }),
      M.figure({ path: s.write('c.pdf', pdf(3)), caption: 'Third', label: 'fig:c', width: '0.5\\linewidth' }),
      para('A paragraph after the pictures, long enough to be found.'),
    ] as Block[])
    const was = s.ours
    await s.send()
    const n = s.commits()
    await s.send()
    expect(s.lastStatus).toMatch(/already has this version/)
    expect(s.commits()).toBe(n)
    expect(s.ours).toEqual(was)
    expect(same(s.onServer('figures/figure_002.jpg'), png(2))).toBe(true)
  })

  it('a co-author replaces a picture (same name, new picture): it comes into kTeX', async () => {
    const s = setup('replace-theirs')
    s.ours = M.document([
      para('A paragraph before the pictures, long enough to be found.'),
      M.figure({ path: s.write('a.png', png(1)), caption: 'First', label: 'fig:a', width: '0.5\\linewidth' }),
      M.figure({ path: s.write('b.png', png(2)), caption: 'Second', label: 'fig:b', width: '0.5\\linewidth' }),
    ] as Block[])
    await s.send()
    s.coAuthor(w => writeFileSync(join(w, 'figures/figure_002.png'), png(9)))
    const r = await s.send()
    expect(r.clashes).toBe(0)
    const [a, b] = figs(s.ours)
    expect(same(readFileSync(a.path), png(1))).toBe(true)
    expect(same(readFileSync(b.path), png(9))).toBe(true)
    expect(b.caption).toBe('Second')
    // And it stays theirs on Overleaf.
    expect(same(s.onServer('figures/figure_002.png'), png(9))).toBe(true)
  })

  it('you replace a picture in kTeX: Overleaf gets the new one', async () => {
    const s = setup('replace-ours')
    s.ours = M.document([
      para('A paragraph before the picture, long enough to be found.'),
      M.figure({ path: s.write('a.png', png(1)), caption: 'First', label: 'fig:a', width: '0.5\\linewidth' }),
    ] as Block[])
    await s.send()
    s.write('a.png', png(5))
    await s.send()
    expect(same(s.onServer('figures/figure_001.png'), png(5))).toBe(true)
  })

  it('both replace the same picture: nothing is lost', async () => {
    const s = setup('replace-both')
    s.ours = M.document([
      para('A paragraph before the picture, long enough to be found.'),
      M.figure({ path: s.write('a.png', png(1)), caption: 'First', label: 'fig:a', width: '0.5\\linewidth' }),
    ] as Block[])
    await s.send()
    s.coAuthor(w => writeFileSync(join(w, 'figures/figure_001.png'), png(8)))
    s.write('a.png', png(6))
    const r = await s.send()
    const bytes = figs(s.ours).map(f => readFileSync(f.path))
    expect(bytes.some(b => same(b, png(8)))).toBe(true)
    expect(bytes.some(b => same(b, png(6)))).toBe(true)
    expect(r.bothKept + r.clashes).toBeGreaterThan(0)
  })

  it('a figure of several panels: one panel replaced on Overleaf, the others stay', async () => {
    const s = setup('panels')
    s.ours = M.document([
      para('A paragraph before the figure, long enough to be found.'),
      M.figure({ path: s.write('p1.png', png(1)), caption: 'Three panels', label: 'fig:p', width: '0.3\\linewidth',
        extra: [{ path: s.write('p2.png', png(2)), width: '0.3\\linewidth' }, { path: s.write('p3.png', png(3)), width: '0.3\\linewidth' }] }),
    ] as Block[])
    await s.send()
    s.coAuthor(w => writeFileSync(join(w, 'figures/figure_002.png'), png(7)))
    await s.send()
    const f = figs(s.ours)[0]
    expect(f.extra).toHaveLength(2)
    expect(same(readFileSync(f.path), png(1))).toBe(true)
    expect(same(readFileSync(f.extra![0].path), png(7))).toBe(true)
    expect(same(readFileSync(f.extra![1].path), png(3))).toBe(true)
  })

  it('a figure of several panels: its caption changed on Overleaf, every panel stays yours', async () => {
    const s = setup('panels-caption')
    s.ours = M.document([
      para('A paragraph before the figure, long enough to be found.'),
      M.figure({ path: s.write('p1.png', png(1)), caption: 'Two panels', label: 'fig:p', width: '0.4\\linewidth',
        extra: [{ path: s.write('p2.png', png(2)), width: '0.4\\linewidth' }] }),
    ] as Block[])
    await s.send()
    s.coAuthor(w => writeFileSync(join(w, 'main.tex'), readFileSync(join(w, 'main.tex'), 'utf8').replace('{Two panels}', '{Two panels, left and right}')))
    await s.send()
    const f = figs(s.ours)[0]
    expect(f.caption).toBe('Two panels, left and right')
    expect(f.path).toBe(join(s.pics, 'p1.png'))
    expect(f.extra![0].path).toBe(join(s.pics, 'p2.png'))
  })

  for (const [kind, sibs] of [['drawing', ['.svg', '.pdf']], ['flowchart', ['.pdf', '.flow.json', '.tikz']], ['chart', ['.pdf', '.chart.json']]] as const) {
    it(`a ${kind} goes with all its files, and its caption edited on Overleaf keeps it a ${kind}`, async () => {
      const s = setup(kind)
      const main = s.write('d.png', png(1))
      for (const e of sibs) s.write(`d${e}`, e === '.pdf' ? pdf(1) : e === '.svg' ? svg(1) : spec(1))
      s.ours = M.document([
        para('A paragraph before the figure, long enough to be found.'),
        M.figure({ path: main, caption: `My ${kind}`, label: 'fig:d', width: '0.5\\linewidth', source: kind }),
      ] as Block[])
      await s.send()
      for (const e of ['.png', ...sibs]) expect(s.serverHas(`figures/figure_001${e}`), e).toBe(true)
      s.coAuthor(w => writeFileSync(join(w, 'main.tex'), readFileSync(join(w, 'main.tex'), 'utf8').replace(`{My ${kind}}`, `{My ${kind}, improved}`)))
      await s.send()
      const f = figs(s.ours)[0]
      expect(f.caption).toBe(`My ${kind}, improved`)
      expect(f.source).toBe(kind)
      expect(f.path).toBe(main)
    })
  }

  it('a drawing redrawn in kTeX: all its files go again', async () => {
    const s = setup('redraw')
    const main = s.write('d.png', png(1))
    s.write('d.svg', svg(1)); s.write('d.pdf', pdf(1))
    s.ours = M.document([
      para('A paragraph before the figure, long enough to be found.'),
      M.figure({ path: main, caption: 'Sketch', label: 'fig:d', width: '0.5\\linewidth', source: 'drawing' }),
    ] as Block[])
    await s.send()
    s.write('d.png', png(2)); s.write('d.svg', svg(2)); s.write('d.pdf', pdf(2))
    await s.send()
    expect(same(s.onServer('figures/figure_001.pdf'), pdf(2))).toBe(true)
    expect(same(s.onServer('figures/figure_001.svg'), svg(2))).toBe(true)
  })

  it('a drawing\'s PDF replaced on Overleaf (the file LaTeX prints): it comes into kTeX', async () => {
    const s = setup('drawing-pdf')
    const main = s.write('d.png', png(1))
    s.write('d.svg', svg(1)); s.write('d.pdf', pdf(1))
    s.ours = M.document([
      para('A paragraph before the figure, long enough to be found.'),
      M.figure({ path: main, caption: 'Sketch', label: 'fig:d', width: '0.5\\linewidth', source: 'drawing' }),
    ] as Block[])
    await s.send()
    s.coAuthor(w => writeFileSync(join(w, 'figures/figure_001.pdf'), pdf(4)))
    await s.send()
    const f = figs(s.ours)[0]
    // Their PDF is what LaTeX prints now, in kTeX as on Overleaf.
    const printed = f.source === 'drawing' ? f.path.replace(/\.png$/, '.pdf') : f.path
    expect(same(readFileSync(printed), pdf(4))).toBe(true)
    expect(same(s.onServer('figures/figure_001.pdf'), pdf(4))).toBe(true)
  })

  it('the same picture twice, a new figure inserted first in kTeX, a text edit on Overleaf: all pictures right', async () => {
    const s = setup('reorder')
    const a = s.write('a.png', png(1))
    s.ours = M.document([
      para('A paragraph before the pictures, long enough to be found.'),
      M.figure({ path: a, caption: 'Once', label: 'fig:a1', width: '0.5\\linewidth' }),
      para('A paragraph between the pictures, long enough to be found.'),
      M.figure({ path: a, caption: 'Twice', label: 'fig:a2', width: '0.5\\linewidth' }),
    ] as Block[])
    await s.send()
    s.coAuthor(w => writeFileSync(join(w, 'main.tex'), readFileSync(join(w, 'main.tex'), 'utf8').replace('between the pictures,', 'between the two pictures,')))
    s.ours = { ...s.ours, children: [M.figure({ path: s.write('n.png', png(4)), caption: 'New', label: 'fig:n', width: '0.5\\linewidth' }), ...s.ours.children] }
    await s.send()
    expect(figs(s.ours).map(f => f.caption)).toEqual(['New', 'Once', 'Twice'])
    expect(figs(s.ours).map(f => readFileSync(f.path)[8])).toEqual([4, 1, 1])
    expect(texts(s.ours)).toContain('A paragraph between the two pictures, long enough to be found.')
    const tex = texOf(s)
    const order = [...tex.matchAll(/\\includegraphics\[[^\]]*\]\{([^}]*)\}/g)].map(m => m[1])
    expect(order.map(p => s.onServer(p)[8])).toEqual([4, 1, 1])
  })

  it('a picture they add in a folder of their own, with a space in its name: comes in', async () => {
    const s = setup('their-folder')
    s.ours = M.document([para('A paragraph before the pictures, long enough to be found.')] as Block[])
    await s.send()
    s.coAuthor(w => {
      mkdirSync(join(w, 'images'), { recursive: true })
      writeFileSync(join(w, 'images', 'lab result.jpg'), png(6))
      writeFileSync(join(w, 'main.tex'), readFileSync(join(w, 'main.tex'), 'utf8').replace('\\end{document}',
        '\\begin{figure}[H]\n\\centering\n\\includegraphics[width=0.5\\linewidth]{images/lab result.jpg}\n\\caption{Lab}\n\\end{figure}\n\n\\end{document}'))
    })
    await s.send()
    const f = figs(s.ours)[0]
    expect(f.caption).toBe('Lab')
    expect(same(readFileSync(f.path), png(6))).toBe(true)
  })

  it('a figure removed on Overleaf goes in kTeX; a figure removed in kTeX goes on Overleaf, its files too', async () => {
    const s = setup('remove')
    s.ours = M.document([
      para('A paragraph before the pictures, long enough to be found.'),
      M.figure({ path: s.write('a.png', png(1)), caption: 'First', label: 'fig:a', width: '0.5\\linewidth' }),
      para('A paragraph between the pictures, long enough to be found.'),
      M.figure({ path: s.write('b.png', png(2)), caption: 'Second', label: 'fig:b', width: '0.5\\linewidth' }),
    ] as Block[])
    await s.send()
    s.coAuthor(w => writeFileSync(join(w, 'main.tex'), readFileSync(join(w, 'main.tex'), 'utf8')
      .replace(/\\begin\{figure\}[\s\S]*?\{First\}[\s\S]*?\\end\{figure\}\n*/, '')))
    await s.send()
    expect(figs(s.ours).map(f => f.caption)).toEqual(['Second'])
    s.ours = { ...s.ours, children: s.ours.children.filter(b => b.type !== 'Figure') }
    await s.send()
    expect(texOf(s)).not.toContain('includegraphics')
    expect(s.serverHas('figures/figure_001.png')).toBe(false)
    expect(s.serverHas('figures/figure_002.png')).toBe(false)
  })

  it('a thesis: a chapter\'s picture replaced on Overleaf comes into that chapter only; a removed one leaves the project', async () => {
    const s = setup('project')
    const meta = M.docMeta({ documentclass: 'report', packages: ['graphicx'] })
    const proj = M.project({ meta, chapters: [
      M.chapterEntry({ path: 'Intro.ktex', label: 'Intro' }), M.chapterEntry({ path: 'Results.ktex', label: 'Results' })] })
    let docs: Document[] = [
      M.document([M.section(0, [M.text('Intro')]), para('Why this work matters, said at some length here.'),
        M.figure({ path: s.write('i.png', png(1)), caption: 'Setup', label: 'fig:i', width: '0.5\\linewidth' })] as Block[], meta),
      M.document([M.section(0, [M.text('Results')]), para('The rate doubled at forty degrees, as expected.'),
        M.figure({ path: s.write('r.png', png(2)), caption: 'Rate', label: 'fig:r', width: '0.5\\linewidth' }),
        M.figure({ path: s.write('r2.png', png(3)), caption: 'Rate again', label: 'fig:r2', width: '0.5\\linewidth' })] as Block[], meta),
    ]
    const server = join(s.tmp, 'server.git'), cache = join(s.tmp, 'pcache')
    let base: ProjectBase | null = null
    const sendProject = async () => {
      const folder = await overleaf.openProject(server, '', cache, io)
      const read = async (p: string) => readOurs(p.startsWith('/') ? p : join(folder, p))
      if (base) {
        for (const [i, entry] of proj.chapters.entries()) {
          const file = `${chapterStem(entry)}.tex`
          const m = await mergeChapterFromOverleaf(base.chapters[file], docs[i], readFileSync(join(folder, file), 'utf8'), 'report',
            opt, folder, await overleaf.cloneImportFs(folder, io), readOurs, read)
          for (const [k, f] of m.files) if (!f.startsWith('/')) m.files.set(k, join(folder, f))
          // The app copies their pictures out of the clone; here, kept by value.
          for (const [k, f] of m.files) if (f.startsWith(folder)) { const d = join(s.tmp, k.slice(5)); writeFileSync(d, readFileSync(f)); m.files.set(k, d) }
          docs[i] = figuresByPath(m.doc, m.files)
        }
      }
      const pl = await projectLatex(proj, proj.chapters.map((entry, i) => ({ entry, doc: docs[i], dir: s.pics })), nodeFs)
      await overleaf.pushFiles(folder, pl.files, '', 'Update from kTeX', io,
        Object.values(base?.chapters ?? {}).flatMap(c => Object.keys(c.pictures ?? {})))
      base = { main: pl.texts[pl.main], chapters: pl.bases }
    }
    await sendProject()
    expect(s.serverHas('figures/Results/figure_002.png')).toBe(true)
    s.coAuthor(w => writeFileSync(join(w, 'figures/Results/figure_001.png'), png(9)))
    await sendProject()
    expect(figs(docs[1]).map(f => readFileSync(f.path)[8])).toEqual([9, 3])
    expect(figs(docs[0]).map(f => readFileSync(f.path)[8])).toEqual([1])
    expect(same(s.onServer('figures/Results/figure_001.png'), png(9))).toBe(true)
    docs = [docs[0], { ...docs[1], children: docs[1].children.filter(b => !(b.type === 'Figure' && b.caption === 'Rate again')) }]
    await sendProject()
    expect(s.serverHas('figures/Results/figure_002.png')).toBe(false)
    expect(s.serverHas('figures/Intro/figure_001.png')).toBe(true)
  })
})
