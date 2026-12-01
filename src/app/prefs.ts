// kTeX ▸ Preferences (Word's Preferences window): the stored choices and
// how the open window follows a change at once, as Word's do. Values live
// in the app settings file (platform/settings); a change fires
// PREFS_EVENT so the ribbon, the editor and the window pick it up.
import { setSetting, setting } from '../platform/settings'
import { spellOptions } from '../spell/spellcheck.ts'
import type { GrammarDialect } from '../spell/grammar.ts'
import { grammarChecker, setPreferredDialect } from '../spell/shared.ts'
import { setUiLang, systemUiLang, uiLang, uiLanguage, type UiLang } from '../i18n/index.ts'

export const PREFS_EVENT = 'kt-prefs-changed'

export interface TrackLook {
  insert: 'underline' | 'double' | 'bold' | 'italic' | 'colour'
  delete: 'strike' | 'double' | 'hidden'
  colour: string   // 'author' or #RRGGBB
}

export const PREF_DEFAULTS = {
  // General ▸ Language of kTeX: '' follows the system's language.
  'ui/language': '',
  // View
  'ribbon/group_titles': true,
  'ribbon/hidden_tabs': [] as string[],
  // The optional tabs (Admin & Office, Accountants, Architect) switched on.
  'ribbon/shown_tabs': [] as string[],
  'ribbon/hidden_quick': [] as string[],
  // The main tabs' order, dragged in Settings ▸ Ribbon & Toolbar ([] = the default).
  'ribbon/order': [] as string[],
  // Save: name new documents .ktex.zip (the same file, a name that says
  // it is a ZIP) instead of .ktex.
  'files/ktex_zip': false,
  // Edit
  'edit/picture_width': 'natural',
  // Spelling & Grammar
  'spell/ignore_upper': true,
  'spell/flag_repeated': true,
  // Grammar (Harper, on this computer) and the English it checks.
  'grammar/check': true,
  'grammar/dialect': 'british' as GrammarDialect,
  // AutoCorrect
  'autocorrect/replace': true,
  'autocorrect/capitalise': false,
  // Save
  'save/autosave_minutes': 0,
  // Overleaf ▸ AutoSync: every minute, their changes in and yours out.
  'overleaf/auto_sync': false,
  'overleaf/sync_minutes': 1,
  // Track Changes (editor look)
  'track/look': { insert: 'underline', delete: 'strike', colour: 'author' } as TrackLook,
  // User Information
  'user/initials': '',
  'user/email': '',
  'user/affiliation': '',
  'user/author_new_docs': false,
  // Accessibility
  'access/larger_controls': false,
}
export type PrefKey = keyof typeof PREF_DEFAULTS

export function pref<K extends PrefKey>(k: K): (typeof PREF_DEFAULTS)[K] {
  return setting(k, PREF_DEFAULTS[k])
}

export function setPref<K extends PrefKey>(k: K, v: (typeof PREF_DEFAULTS)[K]): void {
  setSetting(k, v)
  prefsChanged()
}

export function prefsChanged(): void {
  applyPrefs()
  window.dispatchEvent(new CustomEvent(PREFS_EVENT))
}

// What is read from module state rather than at each use; at start-up
// (after the settings load) and after each change.
export function applyPrefs(): void {
  spellOptions.ignoreUpper = pref('spell/ignore_upper')
  spellOptions.flagRepeated = pref('spell/flag_repeated')
  grammarChecker().setEnabled(pref('grammar/check'))
  setPreferredDialect(pref('grammar/dialect'))
  document.body.classList.toggle('kt-larger-controls', pref('access/larger_controls'))
  applyUiLanguage()
  startAutosave()
}

// The interface's language: the one chosen, else the system's (English
// when kTeX does not have it). Remembered in localStorage too, so the next
// start draws its first frame (and the splash) in it.
const UI_LANG_CACHE = 'kt-ui-lang'
export function chosenUiLang(): UiLang {
  const id = pref('ui/language')
  return uiLanguage(id)?.id ?? systemUiLang()
}
function applyUiLanguage(): void {
  const id = chosenUiLang()
  try { localStorage.setItem(UI_LANG_CACHE, id) } catch { /* private mode */ }
  if (id !== uiLang()) void setUiLang(id)
}
// At start-up, before the settings are read.
export function startUiLanguage(): Promise<void> {
  let id: string | null = null
  try { id = localStorage.getItem(UI_LANG_CACHE) } catch { /* private mode */ }
  return setUiLang(id ?? systemUiLang())
}

// Save ▸ AutoSave every N minutes: a saved document with unsaved changes
// is saved (and so snapshotted) in the background.
let autosaveTimer: ReturnType<typeof setInterval> | null = null
function startAutosave(): void {
  if (autosaveTimer) clearInterval(autosaveTimer)
  autosaveTimer = null
  const min = Number(pref('save/autosave_minutes')) || 0
  if (min <= 0) return
  autosaveTimer = setInterval(() => {
    void import('./store.ts').then(({ appStore }) => {
      const s = appStore().get()
      if (s.path && s.dirty) void import('./actions.ts').then(a => a.runAction('save'))
    })
  }, min * 60_000)
}

// AutoCorrect ▸ Replace text as you type: Word's list, for what LaTeX
// prints the same (arrows, symbols, dashes, ellipsis).
export const AUTOCORRECT_LIST: [string, string][] = [
  ['-->', '→'], ['<--', '←'], ['==>', '⇒'], ['<==', '⇐'], ['<=>', '⇔'],
  ['(c)', '©'], ['(r)', '®'], ['(tm)', '™'], ['...', '…'], ['+-', '±'],
  ['--', '–'], ['---', '—'], ['!=', '≠'], ['<=', '≤'], ['>=', '≥'],
]
