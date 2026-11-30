// Send and Get with Overleaf, end to end with a real git: a bare repository
// stands for the Overleaf project, a clone of it for a co-author typing on
// overleaf.com, and kTeX's own code (core/overleafCli.ts, overleaf.ts,
// overleafMerge.ts) does what the app's Send does: their changes in first,
// then yours, and once more if they typed in between.
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as M from '../src/core/model.ts'
import type { Block, Document, Inline } from '../src/core/model.ts'
import * as overleaf from '../src/core/overleaf.ts'
import { cliOverleafIo } from '../src/core/overleafCli.ts'
import { figuresByContent, figuresByPath, mergeOverleafVersion, type OverleafBase } from '../src/core/overleafMerge.ts'
import { masterChanges, mergeChapterFromOverleaf, projectLatex, type ProjectBase } from '../src/core/overleafProject.ts'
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

const png = (n: number) => new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, n, n, n, n])
const plain = (inl: Inline[]): string => inl.map(n => (n.type === 'Text' ? n.text : 'children' in n ? plain(n.children as Inline[]) : '')).join('')
const texts = (d: Document) => d.children.map(b => ('children' in b ? plain(b.children as Inline[]) : `[${b.type}]`))
const git = (cwd: string, ...args: string[]) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8' })

// A co-author on overleaf.com: a change to main.tex, signed with their name.
function coAuthorEdits(server: string, work: string, edit: (tex: string) => string, files: Record<string, Uint8Array> = {}) {
  rmSync(work, { recursive: true, force: true })
  execFileSync('git', ['clone', '-q', server, work])
  writeFileSync(join(work, 'main.tex'), edit(readFileSync(join(work, 'main.tex'), 'utf8')))
  for (const [n, d] of Object.entries(files)) writeFileSync(join(work, n), d)
  git(work, 'add', '-A')
  git(work, '-c', 'user.name=Ann Lee', '-c', 'user.email=ann@example.org', 'commit', '-q', '-m', 'Update on Overleaf.')
  git(work, 'push', '-q', 'origin', 'HEAD:master')
}

describe.skipIf(!hasGit)('Overleaf, both ways, with a real git', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'overleaf-sync-'))
  const server = join(tmp, 'server.git')
  execFileSync('git', ['init', '-q', '--bare', '-b', 'master', server])
  const pics = join(tmp, 'mine')
  mkdirSync(pics)
  writeFileSync(join(pics, 'photo.png'), png(1))
  const cache = join(tmp, 'cache')
  const opt = { author: 'Ann Lee', time: '2026-11-30T10:00:00' }
  const readOurs = async (p: string) => (await nodeFs.exists(p) ? nodeFs.read(p) : null)

  let ours: Document = M.document([
    M.section(1, [M.text('Introduction')]),
    M.paragraph([M.text('The first paragraph, written in kTeX, long enough to be found again.')]),
    M.figure({ path: join(pics, 'photo.png'), caption: 'A photograph', label: 'fig:photo', width: '0.6\\linewidth' }),
    M.paragraph([M.text('The second paragraph, also written in kTeX before anyone else saw it.')]),
    M.paragraph([M.text('The third paragraph, the last one of this short document.')]),
  ] as Block[])
  let base: (OverleafBase & { commit: string | null }) | null = null

  // The app's Send: theirs in (merged), then yours up; again if refused.
  async function send(between?: () => void): Promise<{ clashes: number; authors: string[]; tries: number }> {
    let clashes = 0, authors: string[] = [], tries = 0
    for (let attempt = 0; ; attempt++) {
      tries++
      const folder = await overleaf.openProject(server, '', cache, io)
      const main = await overleaf.readMain(folder, io)
      if (main && base && main.tex !== base.tex) {
        authors = await io.authorsSince!(folder, base.commit)
        const readTheirs = async (p: string) => readOurs(p.startsWith('/') ? p : join(folder, p))
        const m = await mergeOverleafVersion(base, ours, main.tex, opt, folder,
          await overleaf.cloneImportFs(folder, io), readOurs, readTheirs)
        // Pictures of theirs: where the project has them.
        for (const [k, f] of m.files) if (!f.startsWith('/')) m.files.set(k, join(folder, f))
        ours = figuresByPath(m.doc, m.files)
        clashes = m.report.clashes
        if (clashes) return { clashes, authors, tries }
      }
      if (attempt === 0) between?.()
      try {
        const sent = await overleaf.pushProject(ours, pics, folder, '', null, 'Update from kTeX', io)
        base = { tex: sent.tex, doc: await figuresByContent(ours, readOurs, new Map()), commit: sent.commit }
        return { clashes, authors, tries }
      } catch (exc) {
        if (attempt < 2 && exc instanceof overleaf.OverleafError && overleaf.PUSH_REFUSED.test(exc.message)) continue
        throw exc
      }
    }
  }
  const onServer = () => {
    const w = join(tmp, 'look')
    rmSync(w, { recursive: true, force: true })
    execFileSync('git', ['clone', '-q', server, w])
    return readFileSync(join(w, 'main.tex'), 'utf8')
  }

  it('the first send makes the project', async () => {
    await send()
    expect(onServer()).toContain('The first paragraph, written in kTeX')
    expect(onServer()).toContain('figures/figure_001.png')
  })

  it('their edit and yours in different paragraphs: both on Overleaf, both in kTeX', async () => {
    coAuthorEdits(server, join(tmp, 'ann'), t => t.replace('before anyone else saw it.', 'before anyone else saw it. Ann added this sentence.'))
    ours = { ...ours, children: ours.children.map(b => (b.type === 'Paragraph' && plain(b.children).startsWith('The third')
      ? M.paragraph([M.text('The third paragraph, rewritten in kTeX meanwhile.')]) : b)) }
    const r = await send()
    expect(r.clashes).toBe(0)
    expect(r.authors).toEqual(['Ann Lee'])
    const tex = onServer()
    expect(tex).toContain('Ann added this sentence.')
    expect(tex).toContain('rewritten in kTeX meanwhile.')
    expect(texts(ours)).toContain('The second paragraph, also written in kTeX before anyone else saw it. Ann added this sentence.')
    // The figure is still yours, picture and all.
    expect((ours.children.find(b => b.type === 'Figure') as M.Figure).path).toBe(join(pics, 'photo.png'))
  })

  it('they type while you send: Overleaf refuses, theirs comes in, yours goes again', async () => {
    ours = { ...ours, children: [...ours.children, M.paragraph([M.text('A closing paragraph added in kTeX.')])] }
    const r = await send(() => coAuthorEdits(server, join(tmp, 'ann'), t => t.replace('The first paragraph,', 'The very first paragraph,')))
    expect(r.tries).toBe(2)
    const tex = onServer()
    expect(tex).toContain('The very first paragraph,')
    expect(tex).toContain('A closing paragraph added in kTeX.')
    expect(tex).toContain('Ann added this sentence.')
  })

  it('a figure they add on Overleaf comes in with its picture', async () => {
    coAuthorEdits(server, join(tmp, 'ann'), t => t.replace('\\end{document}',
      '\\begin{figure}[H]\n\\centering\n\\includegraphics[width=0.5\\linewidth]{plot.png}\n\\caption{Ann\'s plot}\n\\end{figure}\n\n\\end{document}'),
    { 'plot.png': png(7) })
    await send()
    const figs = ours.children.filter(b => b.type === 'Figure') as M.Figure[]
    expect(figs.map(f => f.caption)).toEqual(['A photograph', 'Ann\'s plot'])
    expect(readFileSync(figs[1].path)[8]).toBe(7)
    expect(onServer()).toContain('Ann\'s plot')
  })

  it('the same paragraph changed on both sides: nothing sent until you decide', async () => {
    const before = onServer()
    coAuthorEdits(server, join(tmp, 'ann'), t => t.replace('A closing paragraph added in kTeX.', 'A closing paragraph, as Ann would put it.'))
    ours = { ...ours, children: ours.children.map(b => (b.type === 'Paragraph' && plain(b.children).startsWith('A closing')
      ? M.paragraph([M.text('A closing paragraph, as I would put it.')]) : b)) }
    const r = await send()
    expect(r.clashes).toBe(1)
    expect(onServer()).not.toBe(before)
    expect(onServer()).toContain('as Ann would put it.')
    expect(onServer()).not.toContain('as I would put it.')
  })
})

describe.skipIf(!hasGit)('a whole project on Overleaf, with a real git', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'overleaf-project-'))
  const server = join(tmp, 'server.git')
  execFileSync('git', ['init', '-q', '--bare', '-b', 'master', server])
  const cache = join(tmp, 'cache')
  const opt = { author: 'Ann Lee', time: '2026-11-30T10:00:00' }
  const read = async (p: string) => (await nodeFs.exists(p) ? nodeFs.read(p) : null)
  const meta = M.docMeta({ documentclass: 'report', packages: ['amsmath', 'graphicx'] })
  const proj = M.project({ meta, chapters: [
    M.chapterEntry({ path: 'Introduction.ktex', label: 'Introduction' }),
    M.chapterEntry({ path: 'Results.ktex', label: 'Results' }),
  ] })
  let docs: Document[] = [
    M.document([M.section(0, [M.text('Introduction')]), M.paragraph([M.text('Why this work matters, said at some length here.')]),
      M.paragraph([M.text('What the chapters after this one go on to show.')])], meta),
    M.document([M.section(0, [M.text('Results')]), M.paragraph([M.text('The rate doubled at forty degrees, as expected.')]),
      M.paragraph([M.text('The chloride slowed it down in every sample.')])], meta),
  ]
  let base: ProjectBase | null = null
  let commit: string | null = null

  async function sendProject(): Promise<number> {
    const folder = await overleaf.openProject(server, '', cache, io)
    const main = await overleaf.readMain(folder, io)
    let clashes = 0
    if (base) {
      // Their changes into each document.
      const cloneFs = await overleaf.cloneImportFs(folder, io)
      for (const [i, entry] of proj.chapters.entries()) {
        const file = `${chapterStem(entry)}.tex`
        const theirs = readFileSync(join(folder, file), 'utf8')
        if (theirs === base.chapters[file].tex) continue
        const m = await mergeChapterFromOverleaf(base.chapters[file], docs[i], theirs, 'report', opt, folder, cloneFs, read, read)
        docs[i] = figuresByPath(m.doc, m.files)
        clashes += m.report.clashes
      }
      const mc = masterChanges(proj.meta, base.main, main!.tex)
      if (mc.meta) proj.meta = mc.meta
    }
    if (clashes) return clashes
    const pl = await projectLatex(proj, proj.chapters.map((entry, i) => ({ entry, doc: docs[i], dir: tmp })), nodeFs, main?.name ?? 'main')
    const sent = await overleaf.pushFiles(folder, pl.files, '', 'Update from kTeX', io)
    commit = sent.commit
    const chapters: Record<string, OverleafBase> = {}
    pl.chapterFiles.forEach((f, i) => { chapters[f] = { tex: pl.texts[f], doc: docs[i] } })
    base = { main: pl.texts[pl.main], chapters }
    return 0
  }
  const onServer = (file: string) => {
    const w = join(tmp, 'look')
    rmSync(w, { recursive: true, force: true })
    execFileSync('git', ['clone', '-q', server, w])
    return readFileSync(join(w, file), 'utf8')
  }

  it('goes as main.tex and a file per document', async () => {
    await sendProject()
    expect(onServer('main.tex')).toMatch(/\\include\{Introduction\}[\s\S]*\\include\{Results\}/)
    expect(onServer('Results.tex')).toContain('The rate doubled at forty degrees')
    expect(commit).toMatch(/^[0-9a-f]{40}$/)
  })

  it('a chapter edited on Overleaf, another in kTeX, a package added to main.tex: all kept', async () => {
    const work = join(tmp, 'ann')
    rmSync(work, { recursive: true, force: true })
    execFileSync('git', ['clone', '-q', server, work])
    writeFileSync(join(work, 'Results.tex'), readFileSync(join(work, 'Results.tex'), 'utf8').replace('in every sample.', 'in every sample, by a third.'))
    writeFileSync(join(work, 'main.tex'), readFileSync(join(work, 'main.tex'), 'utf8').replace('\\begin{document}', '\\usepackage{siunitx}\n\\begin{document}'))
    git(work, 'add', '-A')
    git(work, '-c', 'user.name=Ann Lee', '-c', 'user.email=ann@example.org', 'commit', '-q', '-m', 'Update on Overleaf.')
    git(work, 'push', '-q', 'origin', 'HEAD:master')
    docs[0] = { ...docs[0], children: docs[0].children.map((b, k) => (k === 2 ? M.paragraph([M.text('What the later chapters show, rewritten in kTeX.')]) : b)) }
    expect(await sendProject()).toBe(0)
    expect(texts(docs[1])).toContain('The chloride slowed it down in every sample, by a third.')
    expect(proj.meta.packages).toContain('siunitx')
    expect(onServer('Results.tex')).toContain('by a third.')
    expect(onServer('Introduction.tex')).toContain('rewritten in kTeX.')
    expect(onServer('main.tex')).toContain('\\usepackage{siunitx}')
  })
})
