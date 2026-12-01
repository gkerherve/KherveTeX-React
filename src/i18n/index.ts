// kTeX's own words in eight languages (Preferences ▸ General ▸ Language of
// kTeX). English is the source text: t('Save') looks the English up in the
// chosen language's dictionary and falls back to the English, so a string
// not yet translated still shows. The document's language (Review ▸
// Language, core/languages.ts) is a different thing: what LaTeX prints.
//
// Dictionaries (locales/<id>.json) map an English key to its translation
// and load on demand, so English costs nothing. A key is the English
// without Qt's & mnemonic and without a trailing ellipsis (keyOf); a key
// may hold {0}, {1}... for the parts that vary ("Importing… {0}/{1}"),
// matched against the finished English when there is no exact entry.
import { useSyncExternalStore } from 'react'

export type UiLang = 'en' | 'fr' | 'zh' | 'es' | 'hi' | 'ur' | 'de' | 'it'

export interface UiLanguage {
  id: UiLang
  // In its own words, as the choice lists it.
  native: string
  english: string
  // BCP 47, for <html lang>.
  locale: string
  rtl?: boolean
  // Latin letters: a menu's mnemonic is underlined in it.
  latin?: boolean
}

export const UI_LANGUAGES: UiLanguage[] = [
  { id: 'en', native: 'English', english: 'English', locale: 'en', latin: true },
  { id: 'fr', native: 'Français', english: 'French', locale: 'fr', latin: true },
  { id: 'zh', native: '简体中文', english: 'Chinese (Simplified)', locale: 'zh-CN' },
  { id: 'es', native: 'Español', english: 'Spanish', locale: 'es', latin: true },
  { id: 'hi', native: 'हिन्दी', english: 'Hindi', locale: 'hi-IN' },
  { id: 'ur', native: 'اردو', english: 'Urdu', locale: 'ur-PK', rtl: true },
  { id: 'de', native: 'Deutsch', english: 'German', locale: 'de', latin: true },
  { id: 'it', native: 'Italiano', english: 'Italian', locale: 'it', latin: true },
]

const BY_ID = new Map(UI_LANGUAGES.map(l => [l.id, l]))

export function uiLanguage(id: string): UiLanguage | undefined {
  return BY_ID.get(id as UiLang)
}

// The system's language when kTeX has it, else English.
export function systemUiLang(langs: readonly string[] = typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language]): UiLang {
  for (const l of langs) {
    const base = l.toLowerCase().split(/[-_]/)[0]
    if (BY_ID.has(base as UiLang)) return base as UiLang
  }
  return 'en'
}

// ---- keys ----------------------------------------------------------------

const ELLIPSIS = /\s*(\.\.\.|…)$/

// The dictionary key of an English text: no & mnemonic ("&&" is a literal
// &), no trailing ellipsis, trimmed.
export function keyOf(text: string): string {
  return text.split('&&').map(p => p.replace(/&/g, '')).join('&').replace(ELLIPSIS, '').trim()
}

// ---- state ---------------------------------------------------------------

let lang: UiLang = 'en'
let dict: Record<string, string> = {}
let patterns: { re: RegExp, out: string }[] | null = null
const listeners = new Set<() => void>()

// How a language's words are fetched (locales.ts registers the app's; the
// module itself stays free of Vite so plain TypeScript and tests load it).
type Loader = (id: UiLang) => Promise<Record<string, string> | undefined>
let loader: Loader = async () => undefined
export function setLoader(l: Loader): void {
  loader = l
}

export function uiLang(): UiLang {
  return lang
}

export function isRtl(): boolean {
  return Boolean(BY_ID.get(lang)?.rtl)
}

// Switch the interface's language: loads its dictionary, then everything
// that reads the language (useLanguage) draws again.
export async function setUiLang(id: string): Promise<void> {
  const next: UiLang = BY_ID.has(id as UiLang) ? id as UiLang : 'en'
  let words: Record<string, string> = {}
  if (next !== 'en') {
    try { words = (await loader(next)) ?? {} } catch { words = {} }
  }
  setDictionary(next, words)
}

// Sets the language and its words at once (tests, and setUiLang).
export function setDictionary(id: UiLang, words: Record<string, string>): void {
  lang = id
  dict = words
  patterns = null
  if (typeof document !== 'undefined') {
    const l = BY_ID.get(id)!
    document.documentElement.lang = l.locale
    document.documentElement.dir = l.rtl ? 'rtl' : 'ltr'
  }
  listeners.forEach(f => f())
}

function subscribe(f: () => void): () => void {
  listeners.add(f)
  return () => { listeners.delete(f) }
}

// The current language; a component that calls it draws again when the
// language changes.
export function useLanguage(): UiLang {
  return useSyncExternalStore(subscribe, uiLang, uiLang)
}

export function onLanguageChange(f: () => void): () => void {
  return subscribe(f)
}

// ---- lookup --------------------------------------------------------------

function fill(s: string, args: readonly unknown[]): string {
  return args.length ? s.replace(/\{(\d)\}/g, (m, i) => i < args.length ? String(args[Number(i)]) : m) : s
}

function compiled() {
  if (!patterns) {
    patterns = []
    for (const [k, v] of Object.entries(dict)) {
      if (!/\{\d\}/.test(k)) continue
      const order: number[] = []
      const src = k.split(/(\{\d\})/).map(part => {
        const m = /^\{(\d)\}$/.exec(part)
        if (m) { order.push(Number(m[1])); return '([\\s\\S]+?)' }
        return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      }).join('')
      const re = new RegExp(`^${src}$`)
      patterns.push({ re, out: v.replace(/\{(\d)\}/g, (_, i) => `\u0000${order.indexOf(Number(i))}\u0000`) })
    }
  }
  return patterns
}

function lookup(key: string): string | undefined {
  const hit = dict[key]
  if (hit !== undefined) return hit
  if (key.length > 400 || !/\d|\S\s\S/.test(key)) return undefined
  for (const p of compiled()) {
    const m = p.re.exec(key)
    if (m) return p.out.replace(/\u0000(-?\d)\u0000/g, (_, i) => Number(i) < 0 ? '' : m[Number(i) + 1] ?? '')
  }
  return undefined
}

// The text in the chosen language, or the English. Args fill {0}, {1}...
// in either: t('{0} pictures inserted', n).
export function t(text: string, ...args: unknown[]): string {
  if (lang === 'en' || !text) return fill(text, args)
  const key = keyOf(text)
  const tr = lookup(key)
  if (tr === undefined) return fill(text, args)
  const ell = ELLIPSIS.exec(text)?.[1] ?? ''
  return fill(tr + ell, args)
}

// Marks English kept as data and translated where it is shown
// ({t(f.label)}): returns it unchanged; the extractor gathers what it marks.
export function N_<T extends string>(text: T): T {
  return text
}

// Menu text: as t(), keeping the & mnemonic (Mnemonic underlines it) on
// the same letter where the translation has it, else on its first letter;
// none in a script without letters to underline.
export function tm(text: string): string {
  if (lang === 'en' || !text) return text
  const key = keyOf(text)
  const tr = lookup(key)
  if (tr === undefined) return text
  const ell = ELLIPSIS.exec(text)?.[1] ?? ''
  const out = (tr + ell).replace(/&/g, '&&')
  const m = /(?:^|[^&])&([^&])/.exec(text)?.[1]
  if (!m || !BY_ID.get(lang)?.latin) return out
  let at = out.toLowerCase().indexOf(m.toLowerCase())
  if (at < 0 || out[at] === '&') at = out.search(/\p{L}/u)
  return at < 0 ? out : out.slice(0, at) + '&' + out.slice(at)
}

// Whether a text has a translation (the extractor's tests).
export function hasTranslation(text: string): boolean {
  return lookup(keyOf(text)) !== undefined
}
