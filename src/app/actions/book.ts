// Layout ▸ Book: established packages a book is set with, switched on and
// off in the document's package list (meta.packages; "[opts]name" carries
// options): microtype (finer justification, fewer hyphens), emptypage
// (blank pages left blank) and fncychap's chapter openings.
import { classSupportsChapter } from '../../core/model.ts'
import { editor } from '../../editor/controller.ts'
import { information } from '../../platform/MessageBox'
import { setCommandChecked } from '../../ui/commands'
import { registerActions } from '../actions.ts'
import { appStore } from '../store.ts'

export const FNCYCHAP_STYLES = ['Sonny', 'Lenny', 'Glenn', 'Conny', 'Rejne', 'Bjarne', 'Bjornstrup'] as const

const pkgName = (p: string) => p.replace(/^\[[^\]]*\]/, '')

function setPackages(change: (pkgs: string[]) => string[], extra: (m: Record<string, unknown>) => Record<string, unknown> = m => m): void {
  const e = editor()
  if (!e) return
  const m = e.meta
  e.setMeta(extra({ ...m, packages: change([...m.packages]) }) as unknown as typeof m)
  syncBookChecks()
}

function toggle(name: string): void {
  setPackages(pk => (pk.some(p => pkgName(p) === name) ? pk.filter(p => pkgName(p) !== name) : [...pk, name]))
}

function chapterStyle(style: string | null): void {
  const e = editor()
  if (!e) return
  if (style && !classSupportsChapter(e.meta.documentclass || '')) {
    void information('Chapter style', 'Chapter styles change how chapters open: choose a class with chapters first (Layout ▸ Document type: book, report, a thesis class).')
    return
  }
  setPackages(pk => [...pk.filter(p => pkgName(p) !== 'fncychap'), ...(style ? [`[${style}]fncychap`] : [])],
    // fncychap draws the chapter titles itself: Design ▸ Chapter Titles goes back to the class's.
    m => (style && (m.design as { chapter_style?: string } | undefined)?.chapter_style
      ? { ...m, design: { ...(m.design as object), chapter_style: undefined } } : m))
}

export function syncBookChecks(): void {
  const pk = appStore().get().doc.meta.packages ?? []
  setCommandChecked('book_microtype', pk.includes('microtype'))
  setCommandChecked('book_emptypage', pk.includes('emptypage'))
  const fc = pk.find(p => pkgName(p) === 'fncychap')
  const cur = fc ? /^\[([^\]]*)\]/.exec(fc)?.[1] ?? '' : ''
  setCommandChecked('bookchap:none', !fc)
  for (const s of FNCYCHAP_STYLES) setCommandChecked(`bookchap:${s}`, cur === s)
}

// The ticks follow the open document (once the app's store exists: this
// module loads before it).
let last: unknown = null
function watch(): void {
  try {
    appStore().subscribe(() => {
      const pk = appStore().get().doc.meta.packages
      if (pk !== last) { last = pk; syncBookChecks() }
    })
  } catch {
    if (typeof window !== 'undefined') window.setTimeout(watch, 300)
  }
}
watch()

registerActions({
  book_microtype: () => toggle('microtype'),
  book_emptypage: () => toggle('emptypage'),
  'bookchap:none': () => chapterStyle(null),
  ...Object.fromEntries(FNCYCHAP_STYLES.map(s => [`bookchap:${s}`, () => chapterStyle(s)])),
})
