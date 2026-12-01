// References ▸ Table of Contents as Word shows it: a raw \tableofcontents
// (\listoffigures, \listoftables) block is drawn in the editor as the list
// LaTeX prints — its title, then each numbered heading (figure, table)
// with its number, a dotted leader and its page in the last compiled PDF.
// A click on an entry goes to that heading.
import { rawFloats } from '../core/references.ts'
import type { Node as PMNode } from 'prosemirror-model'
import { captionText } from './convert.ts'
import { hasChapterClass } from './chapters.ts'
import { t } from '../i18n/index.ts'

export type TocKind = 'tableofcontents' | 'listoffigures' | 'listoftables'

// The block's LaTeX: an optional \setcounter{tocdepth}{N} line (the
// Automatic Table's levels), then the command.
export const TOC_BLOCK_RE = /^\s*(?:\\setcounter\{tocdepth\}\{(-?\d)\}\s*)?\\(tableofcontents|listoffigures|listoftables)\s*$/

export function tocBlock(text: string): { kind: TocKind; depth: number | null } | null {
  const m = TOC_BLOCK_RE.exec(text)
  return m ? { kind: m[2] as TocKind, depth: m[1] !== undefined ? Number(m[1]) : null } : null
}

export function tocLatex(kind: TocKind, depth: number | null = null): string {
  return (depth !== null && kind === 'tableofcontents' ? `\\setcounter{tocdepth}{${depth}}\n` : '') + `\\${kind}`
}

export interface TocEntry { level: number; number: string; text: string; pos: number
  // A list of figures or tables: the first entry of a chapter (LaTeX adds
  // a little room above it, as above a chapter's entry in the contents).
  chapterStart?: boolean }

export const TOC_TITLES: Record<TocKind, string> = {
  tableofcontents: 'Contents', listoffigures: 'List of Figures', listoftables: 'List of Tables',
}

// The entries of a list, in document order. `numbers` maps a heading's
// position to the number the editor paints before it (layout).
export function tocEntries(doc: PMNode, kind: TocKind, depth: number | null,
  numbers: Map<number, string>): TocEntry[] {
  const out: TocEntry[] = []
  // In a class with chapters (report, book, a thesis) Heading 1 is the
  // chapter and each level below counts one up (Heading 2 a \section):
  // LaTeX's own level of each heading, 0 = chapter.
  const classCh = hasChapterClass()
  const hasChapters = classCh || (() => { let c = false; doc.forEach(n => { if (n.type.name === 'section' && n.attrs.level === 0) c = true }); return c })()
  const texLevel = (lv: number) => (classCh ? Math.max(0, lv - 1) : lv)
  // LaTeX's default tocdepth: 3 (article), 2 with chapters (report, book):
  // down to \subsection there (1.2.1), \subsubsection in an article.
  const maxLevel = depth ?? (hasChapters ? 2 : 3)
  // A whole project in the page view: its documents are written without
  // \addcontentsline for their unnumbered headings, so the PDF's contents
  // leaves them out (Declaration, Acknowledgements...); so does this one.
  let project = false
  doc.forEach(n => { if (n.type.name === 'raw_latex' && n.textContent.includes('KHERVETEX DOCUMENT: ')) project = true })
  let figs = 0, tabs = 0, chapter = 0
  // After \appendix the chapters are lettered.
  let appendix = false
  doc.forEach((node, pos) => {
    const name = node.type.name
    if (name === 'raw_latex' && /^\s*\\appendix\b/.test(node.textContent)) { appendix = true; chapter = 0 }
    // A figure or table written by hand counts too (its own entry comes
    // from the PDF; the ones after it are numbered after it).
    if (name === 'raw_latex') for (const f of rawFloats(node.textContent)) { if (f.kind === 'figure') figs += 1; else if (f.kind === 'table') tabs += 1 }
    if (name === 'section') {
      const level = texLevel(node.attrs.level as number)
      if (level === 0 && hasChapters && node.attrs.numbered) { chapter += 1; figs = 0; tabs = 0 }
      // Unnumbered headings are listed too, without a number, as in Word
      // (the serializer adds \addcontentsline for them) - not in a project.
      if (kind !== 'tableofcontents' || !node.textContent.trim()) return
      if (!node.attrs.numbered && project) return
      if (level > maxLevel) return
      // A chapter's number is painted as its "Chapter N" line, not before it.
      const own = level === 0 && hasChapters ? (appendix ? String.fromCharCode(64 + chapter) : String(chapter)) : ''
      out.push({ level: hasChapters ? level : level - 1, number: node.attrs.numbered ? (numbers.get(pos) || own) : '', text: node.textContent, pos })
    } else if (name === 'figure' && node.attrs.caption) {
      figs += 1
      const ch = appendix ? String.fromCharCode(64 + chapter) : String(chapter)
      if (kind === 'listoffigures') out.push({ level: 0, number: hasChapters ? `${ch}.${figs}` : String(figs), text: captionText(node.attrs.caption), pos, chapterStart: hasChapters && figs === 1 })
    } else if (name === 'table' && node.attrs.caption) {
      tabs += 1
      const ch = appendix ? String.fromCharCode(64 + chapter) : String(chapter)
      if (kind === 'listoftables') out.push({ level: 0, number: hasChapters ? `${ch}.${tabs}` : String(tabs), text: captionText(node.attrs.caption), pos, chapterStart: hasChapters && tabs === 1 })
    }
  })
  return out
}

// The page each entry is on: the last PDF page starting at or before it.
export function pageOf(pos: number, starts: { page: number; pos: number }[]): number | null {
  if (!starts.length) return null
  let page = 1
  for (const s of starts) if (s.pos <= pos) page = s.page; else break
  return page
}

// How LaTeX sets the list (layout's TocLook): the title's font and room,
// the entries' line height, the room before a chapter's entry.
export interface TocStyle {
  titleChar: { family: string; sizePx: number; bold: boolean; italic: boolean; color: string }
  titleTop: number; titleBelow: number; rowPx: number; rowGap: number; chapterGap: number
  // Its title in the document's language ("Table des matières").
  titles?: Partial<Record<TocKind, string>>
}

export function tocWidget(kind: TocKind, entries: TocEntry[], pages: (number | string | null)[],
  go: (pos: number) => void, remove?: () => void, look?: TocStyle): HTMLElement {
  const box = document.createElement('div')
  box.className = 'kt-toc'
  box.contentEditable = 'false'
  const h = document.createElement('div')
  h.className = 'kt-toc-title'
  h.textContent = look?.titles?.[kind] ?? TOC_TITLES[kind]
  if (look) {
    const c = look.titleChar
    Object.assign(h.style, {
      fontFamily: c.family, fontSize: `${c.sizePx}px`, fontWeight: c.bold ? '700' : '400', fontStyle: c.italic ? 'italic' : 'normal',
      color: c.color || '', lineHeight: '1.2', marginTop: `${look.titleTop}px`, marginBottom: `${look.titleBelow}px`,
    })
  }
  box.appendChild(h)
  // A click on the title selects the table, as in Word; its × removes it.
  if (remove) {
    h.title = t('Click to select; × removes the table')
    h.style.cursor = 'pointer'
    const x = document.createElement('button')
    x.type = 'button'
    x.className = 'kt-toc-close'
    x.textContent = '×'
    x.title = kind === 'tableofcontents' ? t('Remove Table of Contents')
      : kind === 'listoffigures' ? t('Remove List of Figures') : t('Remove List of Tables')
    x.addEventListener('mousedown', ev => { ev.preventDefault(); ev.stopPropagation(); remove() })
    box.appendChild(x)
    h.addEventListener('mousedown', ev => {
      ev.preventDefault()
      box.classList.add('sel')
      const off = (e: MouseEvent) => {
        if (!box.contains(e.target as Node)) { box.classList.remove('sel'); document.removeEventListener('mousedown', off, true) }
      }
      document.addEventListener('mousedown', off, true)
    })
  }
  if (!entries.length) {
    const p = document.createElement('div')
    p.className = 'kt-toc-empty'
    p.textContent = kind === 'tableofcontents' ? 'No headings yet: apply Heading 1–3 to build the table.'
      : kind === 'listoffigures' ? 'No captioned figures yet.' : 'No captioned tables yet.'
    box.appendChild(p)
  }
  entries.forEach((e, i) => {
    const row = document.createElement('div')
    row.className = `kt-toc-row kt-toc-l${Math.min(4, e.level)}`
    row.style.paddingLeft = `${e.level * 1.5}em`
    if (look) {
      row.style.lineHeight = `${look.rowPx}px`
      // Each entry a paragraph: \\parskip above it, and 1em more above a
      // chapter's.
      // In a list of figures or tables only a chapter's first entry has it
      // (every entry had it: the lists ran a page longer than the PDF's).
      const opens = kind === 'tableofcontents' ? e.level === 0 : !!e.chapterStart
      row.style.marginTop = `${(i > 0 ? look.rowGap : 0) + (opens && i > 0 ? look.chapterGap : 0)}px`
    }
    const num = document.createElement('span')
    num.className = 'kt-toc-num'
    num.textContent = e.number
    const txt = document.createElement('span')
    txt.className = 'kt-toc-text'
    txt.textContent = e.text
    const dots = document.createElement('span')
    dots.className = 'kt-toc-dots'
    const pg = document.createElement('span')
    pg.className = 'kt-toc-page'
    pg.textContent = pages[i] !== null ? String(pages[i]) : ''
    if (e.number) row.appendChild(num)
    row.append(txt, dots, pg)
    row.title = t('Go to this heading')
    row.addEventListener('mousedown', ev => { ev.preventDefault(); go(e.pos) })
    box.appendChild(row)
  })
  return box
}
