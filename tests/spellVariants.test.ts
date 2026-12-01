// Spelling in the English chosen (Preferences ▸ Spelling & Grammar):
// public/dict/en-variants.json.gz (scripts/make_spelling_variants.mjs) on
// the American dictionary.
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { SpellChecker } from '../src/spell/spellchecker.ts'
import { SpellHighlighter } from '../src/spell/spellcheck.ts'

const checker = SpellChecker.fromGzipJson(new Uint8Array(readFileSync('public/dict/en.json.gz')))
const table = JSON.parse(gunzipSync(readFileSync('public/dict/en-variants.json.gz')).toString('utf8')) as {
  accept: Record<string, string[]>; flag: Record<string, Record<string, string>>
}
function speller(d: string | null): SpellHighlighter {
  const h = new SpellHighlighter(checker)
  if (d) h.setVariants({ accept: table.accept[d], flag: table.flag[d] })
  return h
}
const wrong = (h: SpellHighlighter, text: string) => h.misspelledRanges(text).map(([a, b]) => text.slice(a, b))

describe('spelling in each English', () => {
  const text = 'The colour of the analysed samples was grey; we organised the centre and its behaviour.'

  it('British English takes colour, analysed, organised, centre, behaviour', () => {
    expect(wrong(speller('british'), text)).toEqual([])
  })

  it('British English flags color, with colour first', () => {
    const h = speller('british')
    expect(wrong(h, 'The color of the center.')).toEqual(['color', 'center'])
    expect(h.suggestions('color')[0]).toBe('colour')
    expect(h.suggestions('Color')[0]).toBe('Colour')
    // A slip offers the British form, not the American one.
    expect(h.suggestions('colur')).toContain('colour')
    expect(h.suggestions('colur')).not.toContain('color')
  })

  it('British English keeps -ize too (Oxford spelling)', () => {
    expect(wrong(speller('british'), 'We organized and analysed it.')).toEqual([])
  })

  it('American English flags the British forms', () => {
    const h = speller('american')
    expect(wrong(h, text)).toEqual(expect.arrayContaining(['colour', 'analysed', 'organised', 'centre', 'behaviour']))
    expect(wrong(h, 'The color of the analyzed center.')).toEqual([])
  })

  it('Canadian English: colour and centre, but organize', () => {
    const h = speller('canadian')
    expect(wrong(h, 'The colour of the centre was organized.')).toEqual([])
    expect(wrong(h, 'The color of the center.')).toEqual(['color', 'center'])
  })

  it('no table: the dictionary as it was', () => {
    expect(wrong(speller(null), 'The color was grey.')).toEqual([])
  })
})
