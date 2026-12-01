// The Spelling & Grammar window (SpellingPanel in khervedoc/spelling_panel.py,
// a window of its own over the page since v663, not docked): every spelling
// mistake of the document, the suggestions for the one selected, and the
// buttons that fix or skip it. Its logic is SpellingPanelModel in
// src/app/spellingPanel.ts; this is only the widgets.
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { setSpellingDock, spellingPanel, useSpellingDock } from '../app/actions/spell'
import { useApp } from '../app/store'
import { grammarChecker } from '../spell/shared'
import { shownMessage } from '../spell/grammar'
import { ToolWindow } from './ToolWindow'
import { N_, t, useLanguage } from '../i18n'
import './SpellingPanel.css'

export function SpellingPanel() {
  useLanguage()
  const visible = useSpellingDock()
  const m = spellingPanel
  useSyncExternalStore(m.subscribe, m.version)
  const doc = useApp(s => s.doc)
  const list = useRef<HTMLDivElement>(null)

  // The list follows the text while the panel is open: checked again a
  // moment after each edit (MainWindow._on_doc_changed).
  useEffect(() => {
    if (!visible) return
    const timer = window.setTimeout(() => m.refresh(), 400)
    return () => window.clearTimeout(timer)
  }, [doc, visible, m])
  // Grammar findings come in the background: the list takes them.
  useEffect(() => {
    if (!visible) return
    let timer = 0
    const off = grammarChecker().onChange(() => { clearTimeout(timer); timer = window.setTimeout(() => m.refresh(), 300) })
    return () => { off(); clearTimeout(timer) }
  }, [visible, m])

  // Keep the selected row in view.
  useEffect(() => {
    list.current?.querySelector('.sp-row.current')?.scrollIntoView({ block: 'nearest' })
  }, [m.current, m.items])

  if (!visible) return null

  const has = m.current >= 0 && m.current < m.items.length
  const canChange = has && m.chosen() !== null
  const grammar = has ? m.items[m.current].grammar : undefined
  const onKey = (e: React.KeyboardEvent) => {
    if (!m.items.length) return
    if (e.key === 'ArrowDown') { e.preventDefault(); m.select(Math.min(m.current + 1, m.items.length - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); m.select(Math.max(m.current - 1, 0)) }
    if (e.key === 'Enter' && canChange) { e.preventDefault(); m.change() }
  }

  return (
    <ToolWindow id='spelling' title={N_('Spelling & Grammar')} onClose={() => setSpellingDock(false)} width={330} height={520} step={1}>
      <div className='spelling-dock sp-body'>
        <div className='sp-top'>
          <span className='sp-summary'>{m.summaryText}</span>
          <button type='button' className='sp-recheck' title={t('Check the whole document again')}
            onClick={() => m.refresh()}>{t('Check again')}</button>
        </div>
        <div className='sp-head'><span>{t('Mistake')}</span><span>{t('In the text')}</span></div>
        <div ref={list} className='sp-list' role='listbox' tabIndex={0} aria-label={t('Spelling mistakes')}
          title={t('Click a mistake to go to it in the document')} onKeyDown={onKey}>
          {m.items.map((it, i) => (
            <div key={`${it.start}-${i}`} role='option' aria-selected={m.current === i}
              className={'sp-row' + (m.current === i ? ' current' : '') + (it.grammar ? ' grammar' : '')}
              title={it.grammar ? `${it.grammar.title}: ${shownMessage(it.grammar.message)}` : it.before + it.word + it.after}
              onClick={() => m.select(i)}>
              <span className='sp-word'>{it.grammar ? it.word.trim() || '␣' : it.word}</span>
              <span className='sp-context'>
                {/* The spaces beside the word as margins: a flex row drops
                    them at the edges of its items. */}
                <span className={'sp-before' + (/\s$/.test(it.before) ? ' gap' : '')}>
                  <bdi dir='ltr'>{it.before.trimEnd()}</bdi>
                </span>
                <b className='sp-mistake'>{it.word}</b>
                <span className={'sp-after' + (/^\s/.test(it.after) ? ' gap' : '')}>{it.after.trimStart()}</span>
              </span>
            </div>
          ))}
        </div>
        {grammar && <div className='sp-message'><b>{grammar.title}:</b> {shownMessage(grammar.message)}</div>}
        <div className='sp-label'>{t('Suggestions:')}</div>
        <div className='sp-suggestions' role='listbox' aria-label={t('Suggestions')}
          title={t('Double-click a suggestion to change the word to it')}>
          {has && !m.suggestions.length && <div className='sp-sugg none'>{t('(no suggestions)')}</div>}
          {m.suggestions.map((s, i) => (
            <div key={s} role='option' aria-selected={m.chosenIndex === i}
              className={'sp-sugg' + (m.chosenIndex === i ? ' current' : '')}
              onClick={() => m.choose(i)} onDoubleClick={() => { m.choose(i); m.change() }}>{s}</div>
          ))}
        </div>
        <div className='sp-buttons'>
          <button type='button' disabled={!canChange} title={t('Change this mistake to the selected suggestion')}
            onClick={() => m.change()}>{t('Change')}</button>
          <button type='button' disabled={!canChange || !!grammar}
            title={t('Change every place this word is spelled so to the selected suggestion')}
            onClick={() => m.changeAll()}>{t('Change all')}</button>
          <button type='button' disabled={!has} title={t('Leave this one as it is')}
            onClick={() => m.ignore()}>{t('Ignore')}</button>
          <button type='button' disabled={!has}
            title={grammar ? t('Never flag this again where the text reads the same') : t('Leave this word everywhere, until kTeX closes')}
            onClick={() => m.ignoreAll()}>{t('Ignore all')}</button>
          <button type='button' className='sp-wide' disabled={!has || !!grammar} title={t('Never flag this word again')}
            onClick={() => m.addToDictionary()}>{t('Add to dictionary')}</button>
        </div>
      </div>
    </ToolWindow>
  )
}
