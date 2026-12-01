// The Thesaurus window's words: Princeton WordNet 3.1, made compact by
// scripts/make_thesaurus.mjs (public/dict/thesaurus.json.gz, loaded the
// first time the window opens). A word's meanings come in WordNet's order,
// the most used first, each with its definition, its synonyms and its
// opposites. A word as written ("measured", "studies", "larger") is found
// under the word it comes from, as WordNet's own morphy does.

export type PartOfSpeech = 'n' | 'v' | 'a' | 'r'
export const POS_NAME: Record<PartOfSpeech, string> = { n: 'noun', v: 'verb', a: 'adjective', r: 'adverb' }

export interface Meaning {
  // The word it is a meaning of ("measure" for "measured").
  lemma: string
  pos: PartOfSpeech
  definition: string
  synonyms: string[]
  opposites: string[]
}

export interface Lookup {
  // The word looked up, the first word it was found under, and the
  // meanings of each (the word itself first: "measured" is an adjective
  // of its own, then a form of "measure").
  word: string
  lemma: string
  meanings: Meaning[]
}

interface Data {
  notice: string
  senses: [PartOfSpeech, string, string[], string[]][]
  index: Record<string, number[]>
}

// WordNet's detachment rules: the endings a word may have, and what its
// base form ends with instead.
const RULES: [string, string][] = [
  ['ies', 'y'], ['ses', 's'], ['xes', 'x'], ['zes', 'z'], ['ches', 'ch'], ['shes', 'sh'], ['men', 'man'],
  ['es', 'e'], ['es', ''], ['s', ''], ['ied', 'y'], ['ed', 'e'], ['ed', ''], ['ying', 'ie'], ['ing', 'e'], ['ing', ''],
  ['ier', 'y'], ['iest', 'y'], ['er', ''], ['est', ''], ['er', 'e'], ['est', 'e'], ['ly', ''], ['ily', 'y'],
]

export class Thesaurus {
  readonly notice: string
  private senses: Data['senses']
  private index: Map<string, number[]>

  constructor(data: Data) {
    this.notice = data.notice
    this.senses = data.senses
    this.index = new Map(Object.entries(data.index).map(([k, v]) => [k.toLowerCase(), v]))
  }

  // The forms a written word may be found under, the word itself first.
  private forms(word: string): string[] {
    const w = word.toLowerCase()
    const out = [w]
    for (const [end, base] of RULES) {
      if (!w.endsWith(end) || w.length <= end.length + 1) continue
      const stem = w.slice(0, w.length - end.length) + base
      out.push(stem)
      // "stopped", "running", "bigger": the doubled consonant once.
      if (!base && /([bdgklmnprt])\1$/.test(stem)) out.push(stem.slice(0, -1))
    }
    return [...new Set(out)]
  }

  lookup(word: string): Lookup | null {
    const w = word.trim().replace(/[’']s$/, '')
    if (!w) return null
    const meanings: Meaning[] = []
    const seen = new Set<number>()
    for (const form of this.forms(w)) {
      for (const i of this.index.get(form) ?? []) {
        if (seen.has(i)) continue
        seen.add(i)
        const [pos, definition, syn, opp] = this.senses[i]
        const synonyms = syn.filter(s => s.toLowerCase() !== form && s.toLowerCase() !== w.toLowerCase())
        if (synonyms.length || opp.length) meanings.push({ lemma: form, pos, definition, synonyms, opposites: opp })
      }
    }
    return meanings.length ? { word: w, lemma: meanings[0].lemma, meanings } : null
  }
}

// A synonym in the place of a word: its capital kept ("Large" for "Big").
export function matchCase(original: string, replacement: string): string {
  if (/^\p{Lu}\p{Ll}/u.test(original) && /^\p{Ll}/u.test(replacement)) return replacement[0].toUpperCase() + replacement.slice(1)
  if (/^\p{Lu}+$/u.test(original) && original.length > 1) return replacement.toUpperCase()
  return replacement
}
