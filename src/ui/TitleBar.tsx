// The window's blue title bar, as Word's on a Mac: the system title bar is
// hidden (tauri.conf.json titleBarStyle "Overlay") and the three window
// buttons sit over this bar. On it: AutoSave, Save, Export .pdf, Overleaf AutoSync
// and Sync with Overleaf on the left, the document's name in the middle. Any
// part of the bar that is not a control moves the window (dragBar: Tauri's
// data-tauri-drag-region only works on the very element clicked, so the gaps
// between the bar's many controls did not move it) and a double-click there
// zooms it, as the system's does. Shown in the macOS app only (or with ?titlebar in a
// browser, to try it).
import { useEffect, useRef, useState, type MouseEvent as BarMouse } from 'react'
import { overleafAutoSyncOn, overleafLinked } from '../app/actions/overleaf'
import { PREFS_EVENT, pref, setPref } from '../app/prefs'
import { runAction } from '../app/actions'
import { appStore, useApp } from '../app/store'
import { invoke } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { isTauri } from '../platform'
import { Icon } from './icons'
import { lookupTip, useTipProps } from './Tooltip'
import { WordControls } from './WordControls'
import { t, useLanguage } from '../i18n'
import './titlebar.css'

export function titleBarShown(): boolean {
  if (typeof window === 'undefined') return false
  if (new URLSearchParams(window.location.search).has('titlebar')) return true
  return isTauri() && /Mac/i.test(navigator.platform || navigator.userAgent) && !window.location.hash.includes('splash')
}

// A press on the bar outside its controls drags the window; a double-click
// there zooms it (maximize / restore).
const CONTROLS = 'button, a, input, select, textarea, [role="menu"], [role="switch"], .rb-pop, .tb-pop'

function dragBar(e: BarMouse) {
  if (e.button !== 0 || !isTauri()) return
  if ((e.target as Element).closest(CONTROLS)) return
  e.preventDefault()
  // start_window_drag (windowdrag.rs): Tauri's startDragging gives macOS
  // whatever event is current when the IPC lands, so it started the drag
  // only on some spots of the bar.
  if (e.detail === 2) void getCurrentWindow().toggleMaximize()
  else void invoke('start_window_drag').catch(() => getCurrentWindow().startDragging())
}

// AutoSave on: every minute (Preferences ▸ Save sets other intervals).
const AUTOSAVE_MINUTES = 1

export function TitleBar() {
  useLanguage()
  const [title, setTitle] = useState(document.title)
  const [, tick] = useState(0)
  useEffect(() => {
    // The title follows document.title, which updateTitle() sets.
    const el = document.querySelector('title') ?? document.head.appendChild(document.createElement('title'))
    const mo = new MutationObserver(() => setTitle(document.title))
    mo.observe(el, { childList: true, characterData: true, subtree: true })
    const on = () => tick(n => n + 1)
    window.addEventListener(PREFS_EVENT, on)
    return () => { mo.disconnect(); window.removeEventListener(PREFS_EVENT, on) }
  }, [])
  const autosave = Number(pref('save/autosave_minutes')) > 0
  // The open document's own AutoSync: another document opened shows its own.
  useApp(s => `${s.path}|${s.projectPath}|${s.docId}`)
  const autosync = overleafAutoSyncOn()
  const toggleAutosave = async () => {
    if (autosave) { setPref('save/autosave_minutes', 0); return }
    // AutoSave needs a file to save to: a new document is saved first.
    if (!appStore().get().path) {
      await runAction('save')
      if (!appStore().get().path) return
    }
    setPref('save/autosave_minutes', AUTOSAVE_MINUTES)
  }
  // The full tooltips (what a .ktex is; why Word export is beta).
  const saveTip = useTipProps({ rich: lookupTip('act_save')!, shortcut: '⌘S' })
  const pdfTip = useTipProps({ rich: lookupTip('act_export_pdf')! })
  return (
    <div className='titlebar' onMouseDown={dragBar}>
      <div className='tb-left'>
        <button type='button' className={'tb-autosave' + (autosave ? ' on' : '')} role='switch' aria-checked={autosave}
          title={autosave ? t('AutoSave is on: your document is saved every minute. Click to turn it off.')
            : t('AutoSave is off. Turn it on to save your document every minute (a new document is saved first).')}
          onClick={() => { void toggleAutosave() }}>
          <span className='tb-autosave-label'>{t('AutoSave')}</span>
          <span className='tb-switch'><i /></span>
          <span className='tb-state'>{autosave ? t('On') : t('Off')}</span>
        </button>
        <BarMenu label={t('AutoSave settings')} rows={[
          { head: autosave ? t('Saved every {0} min', Number(pref('save/autosave_minutes'))) : t('AutoSave is off') },
          ...[1, 2, 5, 10].map(m => ({ text: m > 1 ? t('Every {0} minutes', m) : t('Every {0} minute', m), on: autosave && Number(pref('save/autosave_minutes')) === m,
            run: async () => { if (!autosave) await toggleAutosave(); if (appStore().get().path) setPref('save/autosave_minutes', m) } })),
          '-',
          { text: t('Save settings…'), run: () => runAction('preferences', 'save') },
        ]} />
        <button type='button' className='tb-btn' aria-label={t('Save')} {...saveTip} onClick={() => { void runAction('save') }}>
          <Icon name='tb_save' size={16} />
        </button>
        <button type='button' className='tb-export' aria-label={t('Export the PDF')} {...pdfTip} onClick={() => { void runAction('export_pdf') }}>
          <Icon name='tb_pdf' size={16} /><span>.pdf</span>
        </button>
        <span className='tb-sep' />
        <button type='button' className={'tb-autosave' + (autosync ? ' on' : '')} role='switch' aria-checked={autosync}
          title={autosync ? t('Overleaf AutoSync is on for this document: every minute, co-authors\' changes on Overleaf come in and yours (once saved) go out. Your other documents are not touched. Click to turn it off.')
            : t('Overleaf AutoSync is off for this document. Turn it on to keep this document (only this one) and its Overleaf project the same, every minute (the first time, it asks for the project).')}
          onClick={() => { void runAction('overleaf_auto_sync') }}>
          <span className='tb-autosave-label'>Overleaf</span>
          <span className='tb-switch'><i /></span>
          <span className='tb-state'>{autosync ? t('On') : t('Off')}</span>
        </button>
        <BarMenu label={t('Overleaf settings')} rows={() => {
          const linked = overleafLinked()
          const every = Number(pref('overleaf/sync_minutes')) || 1
          return [
            { head: linked ? t('Linked to Overleaf {0}', linked.label) : t('Not linked to an Overleaf project yet') },
            ...[1, 2, 5, 10].map(m => ({ text: m > 1 ? t('Sync every {0} minutes', m) : t('Sync every {0} minute', m), on: autosync && every === m,
              run: async () => { setPref('overleaf/sync_minutes', m); if (!autosync) await runAction('overleaf_auto_sync') } })),
            '-',
            { text: t('Sync now'), run: () => runAction('overleaf_sync') },
            ...(linked ? [{ text: t('Open in Overleaf'), run: () => runAction('overleaf_open') }] : []),
            '-',
            // First the account (once), then this document's project.
            { text: t('Set up Overleaf…'), run: () => runAction('overleaf_setup') },
            { text: linked ? t('Link to another Overleaf project…') : t('Link to an Overleaf project…'), run: () => runAction('overleaf_link') },
          ]
        }} />
        <button type='button' className='tb-export' aria-label={t('Sync with Overleaf')}
          title={t('Sync with Overleaf now: saves, brings in what co-authors changed there, sends what you changed, and says which in the status bar.')}
          onClick={() => { void runAction('overleaf_sync') }}>
          <Icon name='tb_sync' size={16} /><span>{t('Sync')}</span>
        </button>
      </div>
      <div className='tb-title'>{title}</div>
      <div className='tb-right'><WordControls onBar /></div>
    </div>
  )
}

// A ▾ beside a switch: its settings, as a small menu.
type BarRow = { head: string } | { text: string; on?: boolean; run: () => unknown } | '-'

function BarMenu({ label, rows }: { label: string; rows: BarRow[] | (() => BarRow[]) }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', away)
    return () => document.removeEventListener('mousedown', away)
  }, [open])
  const list = open ? (typeof rows === 'function' ? rows() : rows) : []
  return (
    <div className='tb-drop' ref={box}>
      <button type='button' className='tb-caret' aria-label={label} title={label} aria-haspopup='menu' aria-expanded={open}
        onClick={() => setOpen(!open)}>▾</button>
      {open && (
        <div className='rb-pop tb-pop' role='menu' aria-label={label}>
          {list.map((r, k) => {
            if (r === '-') return <div key={k} className='rb-pop-sep' role='separator' />
            if ('head' in r) return <div key={k} className='tb-pop-head'>{r.head}</div>
            return (
              <button key={k} type='button' role={r.on === undefined ? 'menuitem' : 'menuitemradio'} aria-checked={r.on}
                className={r.on ? 'on' : ''} onClick={() => { setOpen(false); void r.run() }}>
                <span className='tb-pop-check'>{r.on ? '✓' : ''}</span><span><b>{r.text}</b></span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
