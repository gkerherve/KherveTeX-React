// Grammar checking (spell/grammar.ts with Harper, editor/grammar.ts, the
// Spelling & Grammar panel): real Harper, run here as it runs in the app.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as M from '../src/core/model.ts'
import { GrammarChecker, issuesFrom, ruleKey, shownMessage, type GrammarIssue } from '../src/spell/grammar.ts'
import { SpellingPanelModel, summary } from '../src/app/spellingPanel.ts'
import { SpellHighlighter } from '../src/spell/spellcheck.ts'
import { SpellChecker } from '../src/spell/spellchecker.ts'
import { docToPM } from '../src/editor/convert.ts'
import { blockChars, grammarItems } from '../src/editor/spellList.ts'

const checker = () => new GrammarChecker()
async function check(gc: GrammarChecker, text: string): Promise<GrammarIssue[]> {
  gc.request([text])
  await gc.settled()
  return gc.issues(text) ?? []
}

describe('grammar checking (Harper)', () => {
  it('finds a grammar slip, with its fix', async () => {
    const found = await check(checker(), 'Their is a problem with the sample.')
    const i = found.find(x => x.problem === 'Their')
    expect(i).toBeTruthy()
    expect(i!.start).toBe(0)
    expect(i!.suggestions.map(s => s.text)).toContain('There')
  }, 30_000)

  it('a space before a comma: deleted', async () => {
    const text = 'We measured the sample , then the reference.'
    const i = (await check(checker(), text)).find(x => x.kind === 'Punctuation')!
    expect(text.slice(i.start, i.end)).toBe(' ')
    expect(i.suggestions[0].text).toBe('')
  }, 30_000)

  it('leaves spelling, repeated words and long sentences to others', async () => {
    const long = 'This sentence goes on ' + 'and on '.repeat(25) + 'until it ends.'
    const found = await check(checker(), `We used XPS and the the ${long}`)
    expect(found.map(i => i.kind)).not.toContain('Spelling')
    expect(found.map(i => i.kind)).not.toContain('Repetition')
    expect(found.map(i => i.kind)).not.toContain('Readability')
  }, 30_000)

  it('an equation or citation in the sentence (an object) raises nothing', async () => {
    expect(await check(checker(), 'The value of ￼ is large, as shown in ￼ and ￼.')).toEqual([])
    expect(await check(checker(), 'A ￼ was measured at ￼ K.')).toEqual([])
  }, 30_000)

  it('Ignore all: the same finding is not shown again', async () => {
    const gc = checker()
    const text = 'Their is a problem.'
    const [i] = await check(gc, text)
    gc.ignore(i)
    expect(gc.issues(text)!.some(x => ruleKey(x) === ruleKey(i))).toBe(false)
  }, 30_000)

  it('off: nothing is checked or shown', async () => {
    const gc = checker()
    gc.setEnabled(false)
    expect(await check(gc, 'Their is a problem.')).toEqual([])
  })

  it('its message quotes words, not code', () => {
    expect(shownMessage('Did you mean `there`?')).toBe('Did you mean “there”?')
  })

  it('a suggestion that adds after the text keeps the text', () => {
    const lint = {
      lint_kind: () => 'Punctuation', lint_kind_pretty: () => 'Punctuation', message: () => 'Add a comma.',
      span: () => ({ start: 0, end: 7 }), suggestions: () => [{ kind: () => 2, get_replacement_text: () => ',' }],
    }
    expect(issuesFrom([lint], 'However the rest')[0].suggestions).toEqual([{ label: 'Add “,”', text: 'However,' }])
  })
})

describe('the Spelling & Grammar panel', () => {
  it('lists grammar findings with the spelling mistakes, and fixes one', async () => {
    const gc = checker()
    const doc = docToPM(M.document([M.paragraph([M.text('Their is a problem.')])]))
    const para = doc.child(0)
    await check(gc, blockChars(para, 1).text)
    const items = grammarItems(doc, gc)
    expect(items.length).toBeGreaterThan(0)
    expect(items[0].word).toBe('Their')
    let changed: [number, number, string, string] | null = null
    const model = new SpellingPanelModel(() => ({
      misspellings: () => items, selectRange: () => {},
      replaceRange: (a, b, w, t) => { changed = [a, b, w, t]; return true },
    }), () => new SpellHighlighter(SpellChecker.fromGzipJson(new Uint8Array(readFileSync('public/dict/en.json.gz')))), () => gc)
    model.refresh(0)
    expect(model.isGrammar()).toBe(true)
    expect(model.suggestions[0]).toBe('There')
    model.change()
    expect(changed).toEqual([1, 6, 'Their', 'There'])
    expect(summary(2, 1)).toBe('2 spelling mistakes, 1 grammar issue')
  }, 30_000)
})
