// A whole project (a thesis: front matter, chapters, appendices) on
// Overleaf, as an Overleaf user would lay it out:
//
//   main.tex                 the master: preamble, \include of each document
//   <document>.tex           one per document of the project, its body only
//   figures/<document>/...   each document's pictures, in a folder of its own
//                            (a figure added to one chapter renames none of
//                            another's)
//   latexmkrc                when only XeLaTeX can compile it
//
// Coming back, each document's file is merged into that document as a
// single document's main.tex is (overleafMerge.ts), against the base kept
// per file; what co-authors changed in main.tex's preamble (a package, the
// margins) goes into the project's settings.

import { bundleFigures, IMAGES_DIR } from './kdocz.ts'
import type { FileAccess } from './kdocz.ts'
import { applyNotCompileRanges } from './compiler.ts'
import type { MergeOptions } from './docMerge.ts'
import { importTex, type ImportFs } from './importers.ts'
import type { ChapterEntry, DocMeta, Document, Project } from './model.ts'
import { fromJson, toJson } from './model.ts'
import { mergeOverleafVersion, sentBase, theirMeta, type OverleafBase, type OverleafFileMerge } from './overleafMerge.ts'
import { overleafEngine, XELATEX_LATEXMKRC } from './pdftexChars.ts'
import { chapterStem, serializeChapterBody, serializeProjectMaster } from './serializer.ts'
import { withAllMarkup } from './overleaf.ts'

export interface ChapterSource {
  entry: ChapterEntry
  doc: Document
  // The folder the document's file is in (relative pictures resolve there).
  dir: string
}

export interface ProjectLatex {
  // Every file of the Overleaf project, by its path in it.
  files: Record<string, Uint8Array>
  // The master's file name, and each document's (by its index).
  main: string
  chapterFiles: string[]
  // The LaTeX of the master and of each document's file, as written.
  texts: Record<string, string>
  // Each document's base once sent: its file, the document, its pictures.
  bases: Record<string, OverleafBase>
}

const enc = (s: string) => new TextEncoder().encode(s)

// The project as Overleaf files. `extra`: more files (the bibliography).
export async function projectLatex(proj: Project, chapters: ChapterSource[], fs: FileAccess, mainName = 'main',
  extra: Record<string, Uint8Array> = {}): Promise<ProjectLatex> {
  const files: Record<string, Uint8Array> = {}
  const texts: Record<string, string> = {}
  const chapterFiles: string[] = []
  const docs: Document[] = []
  const bases: Record<string, OverleafBase> = {}
  const main = `${mainName}.tex`
  for (const c of chapters) {
    const stem = chapterStem(c.entry)
    const name = `${stem}.tex`
    if (name === main) throw new Error(`A document of the project is named "${mainName}", like the master Overleaf compiles: rename it first.`)
    const [texDoc, images] = await bundleFigures(c.doc, c.dir, fs)
    // figures/figure_001.png of this document: figures/<document>/figure_001.png.
    const own = (p: string) => (p.startsWith(`${IMAGES_DIR}/`) ? `${IMAGES_DIR}/${stem}/${p.slice(IMAGES_DIR.length + 1)}` : p)
    const placed: Document = {
      ...texDoc,
      children: texDoc.children.map(b => (b.type !== 'Figure' ? b : {
        ...b, path: own(b.path), ...(b.extra ? { extra: b.extra.map(e => ({ ...e, path: own(e.path) })) } : {}),
      })),
    }
    for (const [src, arc] of images) files[own(arc)] = await fs.read(src)
    const body = applyNotCompileRanges(serializeChapterBody(withAllMarkup(placed)))
    files[name] = enc(body)
    texts[name] = body
    bases[name] = await sentBase(c.doc, body, c.dir, fs, own)
    chapterFiles.push(name)
    docs.push(c.doc)
  }
  const master = serializeProjectMaster(proj, docs)
  files[main] = enc(master)
  texts[main] = master
  for (const [n, d] of Object.entries(extra)) files[n] = d
  if (overleafEngine(master, ...chapterFiles.map(f => texts[f])) === 'xelatex') files['latexmkrc'] = enc(XELATEX_LATEXMKRC)
  return { files, main, chapterFiles, texts, bases }
}

// What both sides last had: the master's LaTeX, and each document's file
// with the document it stood for.
export interface ProjectBase {
  main: string
  chapters: Record<string, OverleafBase>
}

export function projectBaseToJson(b: ProjectBase, extra: Record<string, unknown> = {}): string {
  const chapters: Record<string, unknown> = {}
  for (const [n, c] of Object.entries(b.chapters)) {
    chapters[n] = { tex: c.tex, document: JSON.parse(toJson(c.doc)), ...(c.pictures ? { pictures: c.pictures } : {}) }
  }
  return JSON.stringify({ ...extra, kind: 'project', main: b.main, chapters })
}

export function projectBaseFromJson(text: string): (ProjectBase & Record<string, unknown>) | null {
  try {
    const o = JSON.parse(text)
    if (o?.kind !== 'project' || typeof o.main !== 'string') return null
    const chapters: Record<string, OverleafBase> = {}
    for (const [n, c] of Object.entries<{ tex: string; document: unknown; pictures?: OverleafBase['pictures'] }>(o.chapters ?? {})) {
      chapters[n] = { tex: c.tex, doc: fromJson(JSON.stringify(c.document)), ...(c.pictures ? { pictures: c.pictures } : {}) }
    }
    return { ...o, main: o.main, chapters }
  } catch {
    return null
  }
}

// A document's file is its body only: read back inside the project's class,
// so its \chapter and \section are the levels they are in the project.
const wrapped = (body: string, documentclass: string) =>
  `\\documentclass{${documentclass || 'report'}}\n\\begin{document}\n${body}\n\\end{document}\n`

// What co-authors changed in one document's file, merged into `ours`.
export async function mergeChapterFromOverleaf(base: OverleafBase, ours: Document, theirBody: string, documentclass: string,
  opt: MergeOptions, folder: string, fs: ImportFs, readOurs: (p: string) => Promise<Uint8Array | null>,
  readTheirs: (p: string) => Promise<Uint8Array | null>): Promise<OverleafFileMerge> {
  const m = await mergeOverleafVersion({ ...base, tex: wrapped(base.tex, documentclass) }, ours,
    wrapped(theirBody, documentclass), opt, folder, fs, readOurs, readTheirs)
  return { ...m, base: { ...m.base, tex: theirBody } }
}

// The body of a master (its \include lines and what is between them).
const masterBody = (tex: string) => /\\begin\{document\}([\s\S]*)\\end\{document\}/.exec(tex)?.[1].trim() ?? ''

// What co-authors changed in main.tex: the settings they changed in its
// preamble, made in `meta` (null: none), and whether they changed its body
// (the documents it includes), which kTeX does not take - the project's
// list of documents is kTeX's.
export function masterChanges(meta: DocMeta, baseMain: string, theirMain: string): { meta: DocMeta | null; bodyChanged: boolean } {
  if (baseMain === theirMain) return { meta: null, bodyChanged: false }
  const before = importTex(baseMain).meta, after = importTex(theirMain).meta
  const changed = theirMeta(meta, before, after)
  return {
    meta: JSON.stringify(changed) === JSON.stringify(meta) ? null : changed,
    bodyChanged: masterBody(baseMain) !== masterBody(theirMain),
  }
}
