// The Thesaurus window's words (spell/thesaurus.ts over
// public/dict/thesaurus.json.gz, made from WordNet by
// scripts/make_thesaurus.mjs).
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { matchCase, Thesaurus } from '../src/spell/thesaurus.ts'

const th = new Thesaurus(JSON.parse(gunzipSync(readFileSync('public/dict/thesaurus.json.gz')).toString('utf8')))

describe('the thesaurus', () => {
  it('gives a word\'s meanings, most used first, with synonyms and opposites', () => {
    const r = th.lookup('important')!
    expect(r.lemma).toBe('important')
    expect(r.meanings[0].pos).toBe('a')
    expect(r.meanings[0].synonyms).toEqual(expect.arrayContaining(['crucial', 'essential', 'key']))
    expect(r.meanings[0].synonyms).not.toContain('important')
    expect(r.meanings[0].opposites).toContain('unimportant')
  })

  it('finds a word as written under the word it comes from', () => {
    // "measured" is an adjective of its own, then a form of "measure".
    const m = th.lookup('measured')!
    expect(m.meanings[0].lemma).toBe('measured')
    expect(m.meanings.some(x => x.lemma === 'measure' && x.pos === 'v')).toBe(true)
    expect(th.lookup('studies')!.lemma).toBe('study')
    expect(th.lookup('bigger')!.meanings.some(x => x.lemma === 'big')).toBe(true)
    expect(th.lookup('Results')!.lemma).toBe('result')
  })

  it('nothing for a word it does not know', () => {
    expect(th.lookup('xqzt')).toBeNull()
    expect(th.lookup('  ')).toBeNull()
  })

  it('a synonym in the place of a capitalised word keeps the capital', () => {
    expect(matchCase('Big', 'large')).toBe('Large')
    expect(matchCase('big', 'large')).toBe('large')
    expect(matchCase('BIG', 'large')).toBe('LARGE')
  })

  it('keeps WordNet\'s notice', () => {
    expect(th.notice).toMatch(/Princeton University/)
  })
})
