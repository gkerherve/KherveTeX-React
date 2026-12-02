// The welcome page shown at start (khervedoc/welcome.py): what to open, and
// how to work. The layout choice is asked every time (unless switched off)
// because it depends on the task: side by side with the live PDF when the
// LaTeX output matters, or the visual editor alone — like Word — with the
// PDF, console and background compiles off.
import { AppIcon } from './icons'
import { isBetaExample } from './pageBeta'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { FEEDBACK_EMAIL, SHORT_NAME, VERSION } from '../version'
import type { LayoutMode } from '../app/store'
import { basename, dirname } from '../core/paths'
import { pref, setPref } from '../app/prefs'
import { N_, systemUiLang, t, UI_LANGUAGES, uiLanguage, useLanguage } from '../i18n'

export type WelcomeChoice =
  | { kind: 'continue' } | { kind: 'new' } | { kind: 'open' } | { kind: 'project' }
  | { kind: 'tour' } | { kind: 'example'; index: number } | { kind: 'recent'; path: string }

export interface WelcomeResult {
  choice: WelcomeChoice
  layout: LayoutMode
  showAtStart: boolean
}

// The ways of working: [mode, title, what it does], in English (t() where
// they are shown).
export const MODES: [LayoutMode, string, string][] = [
  ['side', N_('Visual + PDF side by side'),
    N_('Edit on the left and watch the compiled LaTeX PDF on the right, updated as you type.')],
  ['window', N_('Visual + PDF in its own window'),
    N_('The PDF in a separate window you can put on a second screen; close it to dock it back.')],
  ['visual', N_('Visual only'),
    N_('The page with the Documents list beside it. The PDF is hidden and nothing compiles while you write.')],
  ['page', N_('Page only — like Word'),
    N_('Just the page: the Documents list is hidden too. Bring anything back from the View menu.')],
]

// [icon, label, tooltip, choice]
const START: [string, string, string, WelcomeChoice][] = [
  ['\u{1F4C4}', N_('New document'), N_('A blank page'), { kind: 'new' }],
  ['\u{1F4C2}', N_('Open…'), N_('Open or import a document (.ktex, .tex, .docx, .md, .pdf)'), { kind: 'open' }],
  ['\u{1F4DA}', N_('New project (thesis, book)…'), N_('Several documents compiled into one PDF'), { kind: 'project' }],
  ['\u{1F9ED}', N_('Take the guided tour'), N_('A multi-page document that shows what kTeX does'), { kind: 'tour' }],
]


function Welcome({ recent, recentExists, examples, layout, showAtStart, done }: {
  recent: string[]; recentExists: boolean[]; examples: string[]; layout: LayoutMode; showAtStart: boolean
  done: (r: WelcomeResult) => void
}) {
  useLanguage()
  // The way of working is chosen in the View menu; the page keeps it.
  const mode = layout
  const [again, setAgain] = useState(showAtStart)
  const [zipName, setZipName] = useState(() => pref('files/ktex_zip'))
  const [exSel, setExSel] = useState(-1)
  const [recSel, setRecSel] = useState(-1)
  const finish = (choice: WelcomeChoice) => done({ choice, layout: mode, showAtStart: again })
  const heading = (text: string) => <div style={{ fontWeight: 700, fontSize: '1.12em', marginBottom: 6 }}>{text}</div>
  const list: React.CSSProperties = {
    flex: 1, minHeight: 0, overflowY: 'auto', border: '1px solid var(--border)', background: 'var(--base)',
  }
  const item = (sel: boolean, disabled = false): React.CSSProperties => ({
    padding: '3px 6px', cursor: 'default', whiteSpace: 'pre-wrap',
    background: sel ? 'var(--accent)' : undefined, color: sel ? '#fff' : disabled ? 'var(--placeholder)' : undefined,
  })

  return (
    <div className='kmb-veil' style={{ position: 'fixed', inset: 0, zIndex: 900, display: 'flex',
      alignItems: 'center', justifyContent: 'center', background: 'transparent' }}
      onKeyDown={e => { if (e.key === 'Escape') finish({ kind: 'continue' }) }}>
      <div className='kwin' role='dialog' aria-label={t('Welcome to {0}', SHORT_NAME)} style={{
        width: 'min(960px, 94vw)', height: 'min(640px, 90vh)', minWidth: 600, display: 'flex', flexDirection: 'column',
        gap: 14, boxSizing: 'border-box', padding: '18px 22px 16px', border: '1px solid var(--border)', borderRadius: 6,
        background: 'var(--chrome)', color: 'var(--text)', boxShadow: '0 8px 28px rgba(0,0,0,0.3)',
      }}>
        <div className='kwin-title' style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <AppIcon size={64} />
          <div>
            <div style={{ fontSize: 22 * 4 / 3, fontWeight: 700 }}>{SHORT_NAME}</div>
            <div>{t('Write like in Word, publish in LaTeX — {0}', VERSION)}</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 16, flex: 1, minHeight: 0 }}>
          <div style={{ flex: 3, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {heading(t('Start'))}
            {START.map(([icon, label, tip, choice]) => (
              <button key={label} type='button' title={t(tip)} onClick={() => finish(choice)} style={{
                minHeight: 34, textAlign: 'left', paddingLeft: 12, border: '1px solid var(--border)', borderRadius: 4,
                background: 'var(--base)', color: 'var(--text)', font: 'inherit',
              }}>{`${icon}  ${t(label)}`}</button>
            ))}
          </div>
          <div style={{ flex: 3, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            {heading(t('Examples & templates'))}
            <div style={list}>
              {examples.map((label, i) => (
                <div key={label} style={item(exSel === i)} onClick={() => setExSel(i)}
                  onDoubleClick={() => finish({ kind: 'example', index: i })}>
                  {t(label)}{isBetaExample(label) && <span className='beta-tag' style={{ marginLeft: 6 }}
                    title={t('The page view of this template is in beta')}>{t('beta')}</span>}
                </div>
              ))}
            </div>
          </div>
          <div style={{ flex: 4, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            {heading(t('Recent'))}
            <div style={list}>
              {recent.length === 0 && <div style={item(false, true)}>{t('No recent documents yet')}</div>}
              {recent.map((p, i) => (
                <div key={p} title={p} style={item(recSel === i, !recentExists[i])}
                  onClick={() => recentExists[i] && setRecSel(i)}
                  onDoubleClick={() => recentExists[i] && finish({ kind: 'recent', path: p })}>
                  {`${basename(p)}\n   ${dirname(p)}`}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div style={{ borderTop: '1px solid var(--border)' }} />
        <div className='welcome-zip' style={{ display: 'flex', gap: 8, alignItems: 'baseline', padding: '6px 10px', borderRadius: 4,
          background: '#eef5ec', border: '1px solid #cfe3c9', color: '#24452a' }}>
          <b style={{ whiteSpace: 'nowrap' }}>{t('Your files are always yours.')}</b>
          <span>{t('A .ktex file is an ordinary ZIP archive: rename it to .zip and you will find your whole document as LaTeX (document.tex) and every picture, usable without {0}. File ▸ Extract Files from .ktex does it for you.', SHORT_NAME)}
            <label style={{ display: 'block', marginTop: 4 }} title={t('The same file, with a name any computer opens as a ZIP. Both names open and save alike; change it any time in Settings ▸ Save.')}>
              <input type='checkbox' checked={zipName} onChange={e => { setZipName(e.target.checked); setPref('files/ktex_zip', e.target.checked) }} />
              {' '}{t('Name my documents .ktex.zip, so the name says it is a ZIP')}</label></span>
        </div>
        <div style={{ color: 'var(--muted, #888)' }}>{t('{0} is in beta — some parts are still new. Please send feedback to {1} (Help > Send feedback).', SHORT_NAME, FEEDBACK_EMAIL)}</div>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <label><input type='checkbox' checked={again} onChange={e => setAgain(e.target.checked)} /> {t('Show this page when {0} starts', SHORT_NAME)}</label>
          <div style={{ flex: 1 }} />
          {/* The language of kTeX itself, as Preferences ▸ General sets it. */}
          <label style={{ marginRight: 12 }}>🌐 <select aria-label={t('Language of {0}', SHORT_NAME)} title={t('Language of {0}', SHORT_NAME)}
            value={pref('ui/language')} onChange={e => setPref('ui/language', e.target.value)}>
            <option value=''>{`${t('The system’s language')} (${uiLanguage(systemUiLang())!.native})`}</option>
            {UI_LANGUAGES.map(l => <option key={l.id} value={l.id}>{l.native}</option>)}
          </select></label>
          <button type='button' autoFocus onClick={() => finish({ kind: 'continue' })} style={{
            minWidth: 140, padding: '4px 12px', border: '1px solid var(--accent)', borderRadius: 4,
            boxShadow: 'inset 0 0 0 1px var(--accent)', background: 'var(--base)', color: 'var(--text)', font: 'inherit',
          }}>{t('Start writing')}</button>
        </div>
      </div>
    </div>
  )
}

// WelcomeDialog.exec(): resolves with what the user picked.
export function showWelcomeDialog(opts: {
  recent: string[]; recentExists: boolean[]; examples: string[]; layout: LayoutMode; showAtStart: boolean
}): Promise<WelcomeResult> {
  return new Promise(resolve => {
    const div = document.createElement('div')
    document.body.appendChild(div)
    const root = createRoot(div)
    root.render(<Welcome {...opts} done={r => { root.unmount(); div.remove(); resolve(r) }} />)
  })
}
