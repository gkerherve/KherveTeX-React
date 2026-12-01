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
import './ThesaurusWindow.css'

const SHOWN = 24

export function ThesaurusWindow() {
  const open = useThesaurusOpen()
  if (!open) return null
  return <ThesaurusBody />
}

function ThesaurusBody() {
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
    const t = setInterval(() => {
      const w = editorApi()?.wordAtCaret?.() ?? null
      const k = w ? `${w.from}:${w.text}` : ''
      if (k === lastCaret.current) return
      lastCaret.current = k
      setTarget(w)
      if (w && document.activeElement?.closest('.thesaurus') == null) lookUp(w.text)
    }, 350)
    return () => clearInterval(t)
  }, [])

  const found: Lookup | null = th && query.trim() ? th.lookup(query) : null
  const canReplace = !!chosen && !!target
  const replace = (word = chosen) => {
    const api = editorApi()
    const t = api?.wordAtCaret?.() ?? target
    if (!word || !t || !api?.replaceRange) return
    if (api.replaceRange(t.from, t.to, t.text, matchCase(t.text, word))) {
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
    <ToolWindow id='thesaurus' title='Thesaurus' onClose={() => setThesaurusOpen(false)} width={330} height={480}>
      <div className='thesaurus'>
        <form className='th-search' onSubmit={e => { e.preventDefault(); lookUp(query) }}>
          <button type='button' className='th-back' disabled={!history.length} title='Back to the word before' onClick={back}>‹</button>
          <input type='search' value={query} placeholder='Look up a word' aria-label='Word to look up' spellCheck={false}
            onChange={e => lookUp(e.target.value, true)} />
        </form>
        <div className='th-results'>
          {failed && <div className='th-none'>The thesaurus could not be loaded.</div>}
          {!failed && !th && <div className='th-none'>Loading the thesaurus…</div>}
          {th && query.trim() && !found && <div className='th-none'>No synonyms found for “{query.trim()}”.</div>}
          {th && !query.trim() && <div className='th-none'>Click in a word, or type one above.</div>}
          {found?.meanings.map((m, i) => (
            <div key={i} className='th-meaning'>
              {(i === 0 ? m.lemma !== found.word.toLowerCase() : m.lemma !== found.meanings[i - 1].lemma) && (
                <div className='th-lemma'>“{m.lemma}”</div>
              )}
              <div className='th-def'><span className='th-pos'>{POS_NAME[m.pos]}</span> {m.definition}</div>
              <div className='th-words'>
                {(more.has(i) ? m.synonyms : m.synonyms.slice(0, SHOWN)).map(s => (
                  <button key={s} type='button' className={'th-word' + (chosen === s ? ' chosen' : '')}
                    title='Click to choose it (and see its own synonyms with ›); double-click to put it in the text'
                    onClick={() => setChosen(s)} onDoubleClick={() => replace(s)}>{s}</button>
                ))}
                {m.synonyms.length > SHOWN && !more.has(i) && (
                  <button type='button' className='th-more' onClick={() => setMore(new Set(more).add(i))}>
                    +{m.synonyms.length - SHOWN} more</button>
                )}
              </div>
              {m.opposites.length > 0 && (
                <div className='th-opp'>Opposite: {m.opposites.map(s => (
                  <button key={s} type='button' className={'th-word opp' + (chosen === s ? ' chosen' : '')}
                    onClick={() => setChosen(s)} onDoubleClick={() => replace(s)}>{s}</button>
                ))}</div>
              )}
            </div>
          ))}
        </div>
        <div className='th-buttons'>
          <button type='button' disabled={!chosen} title='Look up the chosen word' onClick={() => chosen && go(chosen)}>Look up ›</button>
          <button type='button' className='primary' disabled={!canReplace}
            title={target ? `Put the chosen word in place of “${target.text}”` : 'Click in a word of the text first'}
            onClick={() => replace()}>Replace{target ? ` “${target.text}”` : ''}</button>
        </div>
        <div className='th-credit' title='WordNet 3.1, Princeton University'>Synonyms from WordNet (Princeton University)</div>
      </div>
    </ToolWindow>
  )
}
