// The app's one highlighter; the dictionary loads on first use.
import { loadSettings, setSetting, setting } from '../platform/settings.ts'
import { SpellChecker } from './spellchecker.ts'
import { SpellHighlighter } from './spellcheck.ts'
import { GrammarChecker, type GrammarDialect } from './grammar.ts'
import { gunzipSync, strFromU8 } from 'fflate'

let shared: SpellHighlighter | null = null

export function spellHighlighter(): SpellHighlighter {
  if (!shared) {
    shared = new SpellHighlighter(null)
    const h = shared
    void fetch(`${import.meta.env.BASE_URL}dict/en.json.gz`)
      .then(r => r.arrayBuffer())
      .then(b => h.setChecker(SpellChecker.fromGzipJson(new Uint8Array(b))))
      .catch(e => console.warn('spell check dictionary unavailable', e))
    // The words the user added to the dictionary stay known
    // (QSettings "spell_words", as MainWindow keeps them).
    void loadSettings().then(() => {
      const words = setting<unknown>('spell_words', [])
      h.loadDictionary(Array.isArray(words) ? words.filter((w): w is string => typeof w === 'string') : [])
      h.onWordAdded = () => setSetting('spell_words', h.addedWords())
    })
  }
  return shared
}

// Spelling in the English chosen (Preferences ▸ Spelling & Grammar, the
// same choice as grammar): its forms from en-variants.json.gz, loaded with
// the dictionary.
export interface SpellingVariants {
  accept: Record<string, string[]>
  flag: Record<string, Record<string, string>>
}
let variants: Promise<SpellingVariants | null> | null = null
let spellDialect: GrammarDialect = 'british'

export function variantsFor(table: SpellingVariants | null, d: GrammarDialect): { accept: string[]; flag: Record<string, string> } | null {
  return table ? { accept: table.accept[d] ?? [], flag: table.flag[d] ?? {} } : null
}

export function setSpellingDialect(d: GrammarDialect): void {
  spellDialect = d
  if (!variants) {
    variants = fetch(`${import.meta.env.BASE_URL}dict/en-variants.json.gz`)
      .then(r => r.arrayBuffer())
      .then(b => {
        const u = new Uint8Array(b)
        return JSON.parse(strFromU8(u[0] === 0x1f && u[1] === 0x8b ? gunzipSync(u) : u)) as SpellingVariants
      })
      .catch(e => { console.warn('spelling variants unavailable', e); return null })
  }
  void variants.then(t => { if (d === spellDialect) spellHighlighter().setVariants(variantsFor(t, d)) })
}

// The app's one grammar checker (grammar.ts). On or off and the English
// it checks are preferences (applyPrefs sets them); the findings ignored
// with Ignore all are kept in the settings.
let grammar: GrammarChecker | null = null

export function grammarChecker(): GrammarChecker {
  if (!grammar) {
    grammar = new GrammarChecker()
    const g = grammar
    void loadSettings().then(() => {
      const keys = setting<unknown>('grammar_ignored', [])
      g.loadIgnored(Array.isArray(keys) ? keys.filter((k): k is string => typeof k === 'string') : [])
      g.onIgnored = all => setSetting('grammar_ignored', all)
    })
  }
  return grammar
}

// Which English the page is checked in: the document's own (Review ▸
// Language) when it is an English, else Preferences ▸ Spelling & Grammar.
// A document in another language is not checked: the dictionary and the
// grammar checker are English.
let preferred: GrammarDialect = 'british'
let ofDocument: GrammarDialect | 'other' | null = null
function applyDialect(): void {
  const off = ofDocument === 'other'
  spellHighlighter().setSuspended(off)
  grammarChecker().setSuspended(off)
  const d = ofDocument && ofDocument !== 'other' ? ofDocument : preferred
  grammarChecker().setDialect(d)
  setSpellingDialect(d)
}
export function setPreferredDialect(d: GrammarDialect): void {
  preferred = d
  applyDialect()
}
export function setDocumentDialect(d: GrammarDialect | 'other' | null): void {
  if (d === ofDocument) return
  ofDocument = d
  applyDialect()
}
