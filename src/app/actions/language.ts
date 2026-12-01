// Review ▸ Language: the document's language, kept in its package list
// ("[french]babel", core/languages.ts); the serializer writes babel (ctex
// for Chinese) and csquotes for it, and the page prints its words.
import { documentLanguage, LANGUAGES, languageById, withLanguage } from '../../core/languages'
import { editor } from '../../editor/controller'
import { setCommandChecked } from '../../ui/commands'
import { registerActions } from '../actions'
import { appStore } from '../store'

function setLanguage(id: string | null): void {
  const e = editor()
  if (!e) return
  e.setMeta({ ...e.meta, packages: withLanguage(e.meta.packages ?? [], id) })
  syncLanguageChecks()
  const lang = id ? languageById(id) : null
  appStore().set({ status: !lang ? 'Language not set: the class\'s English.'
    : lang.script === 'latin' ? `The document is in ${lang.label}: its words, date, hyphenation and quotation marks follow.`
      : `The document is in ${lang.label}. It needs XeLaTeX (the desktop app has it; on Overleaf, Menu ▸ Compiler ▸ XeLaTeX).` })
}

export function syncLanguageChecks(): void {
  const cur = documentLanguage(appStore().get().doc.meta)?.id ?? null
  setCommandChecked('lang:none', cur === null)
  for (const l of LANGUAGES) setCommandChecked(`lang:${l.id}`, cur === l.id)
}

// The ticks follow the open document (once the store exists).
let last: unknown = null
function watch(): void {
  try {
    appStore().subscribe(() => {
      const pk = appStore().get().doc.meta.packages
      if (pk !== last) { last = pk; syncLanguageChecks() }
    })
  } catch {
    if (typeof window !== 'undefined') window.setTimeout(watch, 300)
  }
}
watch()

registerActions({
  'lang:none': () => setLanguage(null),
  ...Object.fromEntries(LANGUAGES.map(l => [`lang:${l.id}`, () => setLanguage(l.id)])),
})
