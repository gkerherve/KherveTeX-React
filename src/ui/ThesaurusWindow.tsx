// The Thesaurus window (Review ▸ Thesaurus, Shift+F7): the meanings of
// the word at the caret, each with its definition, synonyms and
// opposites. It follows the caret; a word typed in its box is looked up
// instead. A click on a synonym looks it up in turn (Back returns);
// Replace, or a double-click, puts it in the text in place of the word.
import { useEffect, useRef, useState } from 'react'
import { editorApi } from '../app/editorApi'
import { setThesaurusOpen, takeAskedWord, thesaurus, useThesaurusOpen } from '../app/actions/thesaurus'
import { matchCase, POS_NAME, type Lookup, type Thesaurus } from '../spell/thesaurus'
import { ToolWindow } from './ToolWindow'
import { N_, t, useLanguage } from '../i18n'
import './ThesaurusWindow.css'

const SHOWN = 24

export function ThesaurusWindow() {
  const open = useThesaurusOpen()
  if (!open) return null
  return <ThesaurusBody />
}

function ThesaurusBody() {
  useLanguage()
  const [th, setTh] = useState<Thesaurus | null>(null)
  const [failed, setFailed] = useState(false)
  const [query, setQuery] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [chosen, setChosen] = useState<string | null>(null)
  const [more, setMore] = useState<Set<number>>(new Set())
  // The word in the text the window is about (replaced by Replace).
  const [target, setTarget] = useState<{ from: number; to: number; text: string } | null>(null)
  const lastCaret = useRef('')

  useEffect(() => { thesaurus().then(setTh, () => setFailed(true)) }, [])

  const lookUp = (w: string, keep = false) => {
    setQuery(w)
    setChosen(null)
    setMore(new Set())
    if (!keep) setHistory([])
  }

  // The word asked for, then the caret's as it moves.
  useEffect(() => {
    const first = takeAskedWord() ?? editorApi()?.wordAtCaret?.()?.text ?? ''
    if (first) lookUp(first)
    const timer = setInterval(() => {
      const w = editorApi()?.wordAtCaret?.() ?? null
      const k = w ? `${w.from}:${w.text}` : ''
      if (k === lastCaret.current) return
      lastCaret.current = k
      setTarget(w)
      if (w && document.activeElement?.closest('.thesaurus') == null) lookUp(w.text)
    }, 350)
    return () => clearInterval(timer)
  }, [])

  const found: Lookup | null = th && query.trim() ? th.lookup(query) : null
  const canReplace = !!chosen && !!target
  const replace = (word = chosen) => {
    const api = editorApi()
    const w = api?.wordAtCaret?.() ?? target
    if (!word || !w || !api?.replaceRange) return
    if (api.replaceRange(w.from, w.to, w.text, matchCase(w.text, word))) {
      lastCaret.current = ''
      api.focus()
    }
  }
  const go = (w: string) => { setHistory(h => [...h, query]); lookUp(w, true) }
  const back = () => {
    const h = [...history]
    const w = h.pop()
    if (w === undefined) return
    setHistory(h)
    lookUp(w, true)
  }

  return (
    <ToolWindow id='thesaurus' title={N_('Thesaurus')} onClose={() => setThesaurusOpen(false)} width={330} height={480}>
      <div className='thesaurus'>
        <form className='th-search' onSubmit={e => { e.preventDefault(); lookUp(query) }}>
          <button type='button' className='th-back' disabled={!history.length} title={t('Back to the word before')} onClick={back}>‹</button>
          <input type='search' value={query} placeholder={t('Look up a word')} aria-label={t('Word to look up')} spellCheck={false}
            onChange={e => lookUp(e.target.value, true)} />
        </form>
        <div className='th-results'>
          {failed && <div className='th-none'>{t('The thesaurus could not be loaded.')}</div>}
          {!failed && !th && <div className='th-none'>{t('Loading the thesaurus…')}</div>}
          {th && query.trim() && !found && <div className='th-none'>{t('No synonyms found for “{0}”.', query.trim())}</div>}
          {th && !query.trim() && <div className='th-none'>{t('Click in a word, or type one above.')}</div>}
          {found?.meanings.map((m, i) => (
            <div key={i} className='th-meaning'>
              {(i === 0 ? m.lemma !== found.word.toLowerCase() : m.lemma !== found.meanings[i - 1].lemma) && (
                <div className='th-lemma'>“{m.lemma}”</div>
              )}
              <div className='th-def'><span className='th-pos'>{t(POS_NAME[m.pos])}</span> {m.definition}</div>
              <div className='th-words'>
                {(more.has(i) ? m.synonyms : m.synonyms.slice(0, SHOWN)).map(s => (
                  <button key={s} type='button' className={'th-word' + (chosen === s ? ' chosen' : '')}
                    title={t('Click to choose it (and see its own synonyms with ›); double-click to put it in the text')}
                    onClick={() => setChosen(s)} onDoubleClick={() => replace(s)}>{s}</button>
                ))}
                {m.synonyms.length > SHOWN && !more.has(i) && (
                  <button type='button' className='th-more' onClick={() => setMore(new Set(more).add(i))}>
                    {t('+{0} more', m.synonyms.length - SHOWN)}</button>
                )}
              </div>
              {m.opposites.length > 0 && (
                <div className='th-opp'>{t('Opposite:')} {m.opposites.map(s => (
                  <button key={s} type='button' className={'th-word opp' + (chosen === s ? ' chosen' : '')}
                    onClick={() => setChosen(s)} onDoubleClick={() => replace(s)}>{s}</button>
                ))}</div>
              )}
            </div>
          ))}
        </div>
        <div className='th-buttons'>
          <button type='button' disabled={!chosen} title={t('Look up the chosen word')} onClick={() => chosen && go(chosen)}>{t('Look up')} ›</button>
          <button type='button' className='primary' disabled={!canReplace}
            title={target ? t('Put the chosen word in place of “{0}”', target.text) : t('Click in a word of the text first')}
            onClick={() => replace()}>{target ? t('Replace “{0}”', target.text) : t('Replace')}</button>
        </div>
        <div className='th-credit' title={t('WordNet 3.1, Princeton University')}>{t('Synonyms from WordNet (Princeton University)')}</div>
      </div>
    </ToolWindow>
  )
}
