// kTeX ▸ Preferences, as Word's Preferences window: a grid of panes in
// three sections (Authoring and Proofing Tools, Output and Sharing,
// Personal Settings), each opening in place with Back / Forward, Show All
// and a search box. Every choice applies at once, as in Word.
import { OPTIONAL_TABS } from '../officeRibbon.ts'
import { useEffect, useState, type ReactNode } from 'react'
import type { LayoutMode } from '../../app/store'
import { runAction } from '../../app/actions'
import { DIALECTS } from '../../spell/grammar'
import { overleafLinked, overleafReviewTheirs, overleafTokenSaved, setOverleafReviewTheirs, setOverleafToken } from '../../app/actions/overleaf'
import { TokenSteps } from './OverleafDialog'
import { AUTOCORRECT_LIST, pref, prefsChanged, setPref, type TrackLook } from '../../app/prefs'
import { platform } from '../../platform/index'
import { setSetting, setting } from '../../platform/settings'
import { SHORT_NAME } from '../../version'
import { isCommandChecked, setCommandChecked } from '../commands'
import { Icon } from '../icons'
import { COMMANDS, CORNER_LEFT, orderedNames, RIBBON_TABS, shortText } from '../ribbonModel'
import { MODES } from '../WelcomeDialog'
import { openDialog } from './dialogHost'
import { N_, systemUiLang, t, UI_LANGUAGES, uiLanguage, useLanguage } from '../../i18n'
import './prefs.css'

const USER_NAME_KEY = 'user/name'

interface Pane { key: string; title: string; icon: string; section: string; words: string }

const SECTIONS = [N_('Authoring and Proofing Tools'), N_('Output and Sharing'), N_('Personal Settings')]
const PANES: Pane[] = [
  { key: 'general', title: N_('General'), icon: 'pref_general', section: SECTIONS[0],
    words: 'welcome page start compile automatically pdf follows text how you work side window visual page only language interface' },
  { key: 'view', title: N_('View'), icon: 'page_view', section: SECTIONS[0],
    words: 'formatting marks paragraph latex source spelling underline fit page width ribbon group titles collapse' },
  { key: 'ribbon', title: N_('Ribbon & Toolbar'), icon: 'pref_ribbon', section: SECTIONS[0],
    words: 'customise ribbon tabs quick access toolbar buttons' },
  { key: 'edit', title: N_('Edit'), icon: 'pref_edit', section: SECTIONS[0],
    words: 'pictures insert paste width size' },
  { key: 'spelling', title: N_('Spelling & Grammar'), icon: 'spell_check', section: SECTIONS[0],
    words: 'check spelling as you type uppercase repeated words dictionary ignored' },
  { key: 'autocorrect', title: N_('AutoCorrect'), icon: 'pref_autocorrect', section: SECTIONS[0],
    words: 'replace text as you type arrows symbols dashes capitalise first letter sentences' },
  { key: 'access', title: N_('Accessibility'), icon: 'pref_access', section: SECTIONS[0],
    words: 'larger controls ribbon' },
  { key: 'save', title: N_('Save'), icon: 'file_save', section: SECTIONS[1],
    words: 'autosave automatically minutes version history snapshot zip file name' },
  { key: 'overleaf', title: N_('Overleaf'), icon: 'sync', section: SECTIONS[1],
    words: 'overleaf set up token git integration account project link co-authors tracked changes sync share' },
  { key: 'track', title: N_('Track Changes'), icon: 'track_changes', section: SECTIONS[1],
    words: 'mark-up insertions deletions underline strikethrough colour author' },
  { key: 'user', title: N_('User Information'), icon: 'pref_user', section: SECTIONS[2],
    words: 'name initials email affiliation author comments' },
  { key: 'files', title: N_('File Locations'), icon: 'pref_files', section: SECTIONS[2],
    words: 'styles folder templates cls sty bst' },
]

// ---------- controls ----------

function Group({ title, children }: { title: string; children: ReactNode }) {
  return <div className='pf-group'><div className='pf-group-title'>{t(title)}</div>{children}</div>
}
function Check({ label, value, onChange, note }: { label: string; value: boolean; onChange: (v: boolean) => void; note?: string }) {
  return (
    <label className='pf-check'><input type='checkbox' checked={value} onChange={e => onChange(e.target.checked)} />
      <span>{t(label)}{note && <span className='pf-note'>{t(note)}</span>}</span></label>
  )
}
// `raw`: the options are shown as they are (languages in their own words).
function Choice<T extends string>({ label, value, options, onChange, raw }: {
  label: string; value: T; options: [T, string][]; onChange: (v: T) => void; raw?: boolean
}) {
  return (
    <label className='pf-row'><span className='pf-row-label'>{t(label)}</span>
      <select value={value} onChange={e => onChange(e.target.value as T)}>
        {options.map(([v, text]) => <option key={v} value={v}>{raw ? text : t(text)}</option>)}
      </select></label>
  )
}
function Text({ label, value, onChange, wide }: { label: string; value: string; onChange: (v: string) => void; wide?: boolean }) {
  return (
    <label className={'pf-field' + (wide ? ' wide' : '')}><span>{t(label)}</span>
      <input value={value} onChange={e => onChange(e.target.value)} /></label>
  )
}

// A command toggle (formatting marks, spelling...): the ribbon's state.
function useCommandToggle(id: string): [boolean, (v: boolean) => void] {
  const [on, setOn] = useState(() => isCommandChecked(id))
  return [on, v => { setOn(v); setCommandChecked(id, v); void runAction(id, v) }]
}
// A stored preference, applied at once.
function usePref<K extends Parameters<typeof pref>[0]>(k: K): [ReturnType<typeof pref<K>>, (v: ReturnType<typeof pref<K>>) => void] {
  const [v, setV] = useState(() => pref(k))
  return [v, nv => { setV(nv); setPref(k, nv) }]
}
function useSetting<T>(k: string, d: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => setting(k, d))
  return [v, nv => { setV(nv); setSetting(k, nv); prefsChanged() }]
}

// ---------- panes ----------

function General() {
  const [welcome, setWelcome] = useSetting('show_welcome', true)
  const [follow, setFollow] = useSetting('pdf_follows_text', true)
  const [auto, setAuto] = useCommandToggle('auto_compile')
  const [fast, setFast] = useCommandToggle('fast_latex')
  const [layout, setLayout] = useState<LayoutMode>(() => setting<LayoutMode>('layout_mode', 'side'))
  const [lang, setLang] = usePref('ui/language')
  const system = uiLanguage(systemUiLang())!
  return (<>
    <Group title={t('Language of {0}', SHORT_NAME)}>
      <Choice label={t('Menus, ribbon and dialogs in')} value={lang}
        options={[['', `${t('The system’s language')} (${system.native})`],
          ...UI_LANGUAGES.map((l): [string, string] => [l.id, l.native])]}
        onChange={setLang} raw />
      <div className='pf-note'>{t('The language of the document itself (what LaTeX prints: Figure, Chapter, the date) is set in Review ▸ Language.')}</div>
    </Group>
    <Group title={N_('Settings')}>
      <Check label={t('Show the Welcome page when {0} starts', SHORT_NAME)} value={welcome} onChange={setWelcome} />
      <Check label={N_('Compile the PDF automatically as you type')} value={auto} onChange={setAuto} />
      <Check label={N_('Fast LaTeX: one quick pass and a saved package setup (Export and Print stay full)')} value={fast} onChange={setFast} />
      <Check label={N_('The PDF follows the text as you scroll')} value={follow} onChange={setFollow} />
    </Group>
    <Group title={N_('How you work')}>
      {MODES.map(([m, title, text]) => (
        <label key={m} className='pf-radio'>
          <input type='radio' name='pf-layout' checked={layout === m}
            onChange={() => { setLayout(m); void import('../../app/actions/file').then(f => f.applyLayoutMode(m)) }} />
          <span><b>{t(title)}</b><span className='pf-note'>{t(text)}</span></span>
        </label>
      ))}
    </Group>
  </>)
}

function View() {
  const [marks, setMarks] = useCommandToggle('show_marks')
  const [source, setSource] = useCommandToggle('show_latex_source')
  const [spell, setSpell] = useCommandToggle('spell_check')
  const [fit, setFitState] = useState(() => isCommandChecked('fit_page_width'))
  const setFit = (v: boolean) => { setFitState(v); setCommandChecked('fit_page_width', v); setSetting('fit_page_width', v) }
  const [titles, setTitles] = usePref('ribbon/group_titles')
  const [folded, setFolded] = useSetting('ribbon_folded', false)
  return (<>
    <Group title={N_('Show in Document')}>
      <Check label={N_('Formatting marks (¶, spaces, page breaks)')} value={marks} onChange={setMarks} />
      <Check label={N_('LaTeX source of LaTeX written in the text')} value={source} onChange={setSource} />
      <Check label={N_('Spelling mistakes (red wavy underline)')} value={spell} onChange={setSpell} />
    </Group>
    <Group title={N_('Show Window Elements')}>
      <Check label={N_('Fit the page to the window width')} value={fit} onChange={setFit} />
    </Group>
    <Group title={N_('Ribbon')}>
      <Check label={N_('Show group titles')} value={titles} onChange={setTitles} />
      <Check label={N_('Collapse the ribbon (only the tab names; double-click a tab to toggle)')} value={folded} onChange={setFolded} />
    </Group>
  </>)
}

function RibbonPane() {
  const [tab, setTab] = useState<'ribbon' | 'quick'>('ribbon')
  const [hidden, setHidden] = usePref('ribbon/hidden_tabs')
  const [shown, setShown] = usePref('ribbon/shown_tabs')
  const [quick, setQuick] = usePref('ribbon/hidden_quick')
  const [order, setOrder] = usePref('ribbon/order')
  const [drag, setDrag] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const byName = new Map(RIBBON_TABS.filter(r => !r.context).map(r => [r.name, r]))
  const names = orderedNames([...byName.keys()], order)
  // Drop the dragged tab before the row it is dropped on.
  const dropOn = (moved: string | null, target: string) => {
    if (!moved || moved === target || !byName.has(moved)) return
    const rest = names.filter(n => n !== moved)
    rest.splice(rest.indexOf(target), 0, moved)
    setOrder(rest)
  }
  return (<>
    <div className='pf-tabs'>
      <button type='button' className={tab === 'ribbon' ? 'on' : ''} onClick={() => setTab('ribbon')}>{t('Ribbon')}</button>
      <button type='button' className={tab === 'quick' ? 'on' : ''} onClick={() => setTab('quick')}>{t('Quick Access Toolbar')}</button>
    </div>
    {tab === 'ribbon' ? (
      <Group title={N_('Customise the Ribbon: Main Tabs')}>
        <div className='pf-list'>
          {names.map(n => {
            const tab = byName.get(n)!
            const extra = OPTIONAL_TABS.includes(n)
            const on = extra ? shown.includes(n) : !hidden.includes(n)
            return (
              <label key={n} className={`pf-list-row pf-drag${drag === n ? ' dragging' : ''}${over === n && drag && drag !== n ? ' drop-before' : ''}`}
                draggable onDragStart={e => { setDrag(n); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', n) }}
                onDragOver={e => { e.preventDefault(); setOver(n) }} onDragLeave={() => setOver(o => (o === n ? null : o))}
                onDrop={e => { e.preventDefault(); dropOn(e.dataTransfer.getData('text/plain') || drag, n); setDrag(null); setOver(null) }}
                onDragEnd={() => { setDrag(null); setOver(null) }}>
                <span className='pf-grip' title={t('Drag to move this tab')}>⋮⋮</span>
                <input type='checkbox' checked={on} disabled={n === 'Home'}
                  onChange={e => extra
                    ? setShown(e.target.checked ? [...shown, n] : shown.filter(x => x !== n))
                    : setHidden(e.target.checked ? hidden.filter(x => x !== n) : [...hidden, n])} />
                <span>{t(n)}{extra ? <span className='pf-note'> {t('(extra)')}</span> : null}</span><span className='pf-note'>{tab.groups.map(g => t(g.label)).join(', ')}</span>
              </label>
            )
          })}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
          <span className='pf-note'>{t('Drag a tab by its ⋮⋮ to put it where you want.')}</span>
          <button type='button' disabled={!order.length} onClick={() => setOrder([])}>{t('Reset order')}</button>
        </div>
        <div className='pf-note'>{t('Home always stays. Tables, pictures, equations and theorems keep their own tabs when you are in one.')}</div>
      </Group>
    ) : (
      <Group title={N_('Customise the Quick Access Toolbar')}>
        <div className='pf-list'>
          {CORNER_LEFT.filter((id): id is string => !!id).map(id => (
            <label key={id} className='pf-list-row'>
              <input type='checkbox' checked={!quick.includes(id)}
                onChange={e => setQuick(e.target.checked ? quick.filter(x => x !== id) : [...quick, id])} />
              {COMMANDS[id]?.icon && <Icon name={COMMANDS[id].icon!} size={16} />}
              <span>{t(shortText(COMMANDS[id]?.text ?? id))}</span>
            </label>
          ))}
        </div>
      </Group>
    )}
  </>)
}

function Edit() {
  const [w, setW] = usePref('edit/picture_width')
  return (
    <Group title={N_('Pictures')}>
      <Choice label={N_('Insert and paste pictures at:')} value={w} onChange={setW}
        options={[['natural', N_('Their own size')], ['1', N_('Full text width')], ['0.8', N_('80% of the text width')], ['0.5', N_('Half the text width')]]} />
      <div className='pf-note'>{t('A picture\'s size can still be changed afterwards (Picture tab ▸ Size).')}</div>
    </Group>
  )
}

function Spelling() {
  const [spell, setSpell] = useCommandToggle('spell_check')
  const [upper, setUpper] = usePref('spell/ignore_upper')
  const [rep, setRep] = usePref('spell/flag_repeated')
  const [grammar, setGrammar] = usePref('grammar/check')
  const [dialect, setDialect] = usePref('grammar/dialect')
  return (<>
    <Group title={N_('Spelling')}>
      <Choice label={N_('English:')} value={dialect} options={DIALECTS} onChange={setDialect} />
      <div className='pf-note'>{t('For spelling and grammar: British English takes colour, centre, analyse and organise (and organize) and flags color; American English the other way round.')}</div>
      <Check label={N_('Check spelling as you type')} value={spell} onChange={setSpell} />
      <Check label={N_('Ignore words in UPPERCASE')} value={upper} onChange={setUpper} />
      <Check label={N_('Flag repeated words ("the the")')} value={rep} onChange={setRep} />
      <div className='pf-buttons'>
        <button type='button' onClick={() => { void runAction('spelling_list') }}>{t('Spelling list…')}</button>
      </div>
    </Group>
    <Group title={N_('Grammar')}>
      <Check label={N_('Check grammar as you type')} value={grammar} onChange={setGrammar}
        note={N_('Grammar and punctuation slips get a blue double underline; right-click one for its fixes. Checked on this computer by Harper: your text never leaves it. English only; long sentences are not flagged.')} />
    </Group>
  </>)
}

function AutoCorrect() {
  const [rep, setRep] = usePref('autocorrect/replace')
  const [cap, setCap] = usePref('autocorrect/capitalise')
  return (<>
    <Group title={N_('AutoCorrect')}>
      <Check label={N_('Capitalise first letter of sentences')} value={cap} onChange={setCap} />
      <Check label={N_('Replace text as you type')} value={rep} onChange={setRep} />
      <table className='pf-table'><thead><tr><th>{t('Replace')}</th><th>{t('With')}</th></tr></thead>
        <tbody>{AUTOCORRECT_LIST.map(([a, b]) => <tr key={a}><td><code>{a}</code></td><td>{b}</td></tr>)}</tbody></table>
      <div className='pf-note'>{t('Never in raw LaTeX or code. Undo (Cmd+Z) right after takes the correction back.')}</div>
    </Group>
  </>)
}

function Access() {
  const [big, setBig] = usePref('access/larger_controls')
  return (
    <Group title={N_('Larger Control Surfaces')}>
      <div className='pf-note'>{t('Makes the ribbon\'s buttons and text larger, for easier use.')}</div>
      <Check label={N_('Use larger controls')} value={big} onChange={setBig} />
    </Group>
  )
}

function Save() {
  const [min, setMin] = usePref('save/autosave_minutes')
  const [zipName, setZipName] = usePref('files/ktex_zip')
  return (<>
    <Group title={N_('File name')}>
      <Check label={N_('Name new documents .ktex.zip')} value={zipName} onChange={setZipName}
        note={N_('A .ktex is an ordinary ZIP archive holding your LaTeX (document.tex), pictures and references. Named thesis.ktex.zip it says so: any computer opens it as a ZIP. kTeX opens and saves both names alike; documents you already have keep their names.')} />
    </Group>
    <Group title={N_('Save Options')}>
      <Check label={N_('AutoSave a saved document')} value={min > 0} onChange={v => setMin(v ? 10 : 0)}
        note={N_('Each save also keeps a version in the document’s history (History ▸ Versions).')} />
      <label className='pf-row'><span className='pf-row-label'>{t('Save every:')}</span>
        <input type='number' min={1} max={120} value={min || 10} disabled={min <= 0} style={{ width: 60 }}
          onChange={e => setMin(Math.max(1, Math.min(120, Number(e.target.value) || 10)))} /> {t('minutes')}</label>
    </Group>
  </>)
}

// Overleaf, in the order it is set up: the account's token (once, for
// every document), then this document's project, then how co-authors'
// edits come in. AutoSync is the switch on the title bar, not here.
function OverleafPrefs() {
  const [hasToken, setHasToken] = useState<boolean | null>(null)
  const [token, setToken] = useState('')
  const [linked, setLinked] = useState(overleafLinked())
  const [review, setReview] = useState(overleafReviewTheirs())
  useEffect(() => { void overleafTokenSaved().then(setHasToken) }, [])
  const keep = async (v: string) => { await setOverleafToken(v); setToken(''); setHasToken(await overleafTokenSaved()) }
  const link = async () => { await runAction('overleaf_link'); setLinked(overleafLinked()); setReview(overleafReviewTheirs()) }
  return (<>
    <Group title={N_('1. Set up Overleaf (once)')}>
      <div className='pf-ol-state'>{hasToken === null ? '' : hasToken
        ? '✔ ' + t('Your Overleaf token is saved. To change it, paste a new one.') : t('No token yet: follow the steps below.')}</div>
      <TokenSteps />
      <form className='pf-row' onSubmit={e => { e.preventDefault(); if (token.trim()) void keep(token) }}>
        <span className='pf-row-label'>{t('Git token:')}</span>
        <input type='password' value={token} onChange={e => setToken(e.target.value)} placeholder='olp_…' autoComplete='off'
          style={{ width: 220 }} aria-label={t('Git token:')} />
        <button type='submit' disabled={!token.trim()}>{t('Save token')}</button>
        {hasToken && <button type='button' onClick={() => { void keep('') }}>{t('Forget token')}</button>}
      </form>
      <div className='pf-note'>{t('The token is kept in your system’s keychain, for all your documents.')}</div>
    </Group>
    <Group title={N_('2. This document’s Overleaf project')}>
      <div className='pf-row'><span className='pf-row-label'>{t('Project:')}</span>
        <span>{linked ? linked.label : t('not linked yet')}</span>
        <button type='button' onClick={() => { void link() }}>{linked ? t('Change…') : t('Link…')}</button>
        {linked && <button type='button' onClick={() => { void runAction('overleaf_open') }}>{t('Open in Overleaf')}</button>}
      </div>
      <div className='pf-note'>{t('Each document has its own project, used by Sync, Send and Get. Open the project on Overleaf and copy the address from the browser. The Overleaf switch on the title bar turns AutoSync on for this document.')}</div>
    </Group>
    <Group title={N_('Co-authors’ edits')}>
      <Check label={N_('Bring co-authors’ edits in as tracked changes')} value={review}
        onChange={v => { setOverleafReviewTheirs(v); setReview(v) }}
        note={N_('For the open document only. Each edit made on Overleaf comes in under the name of whoever made it, to accept or reject one by one (Review ▸ Next), so you see who wrote what. Off, their edits come straight into the text; a paragraph you both changed shows theirs as tracked changes either way.')} />
    </Group>
  </>)
}

function Track() {
  const [look, setLook] = usePref('track/look')
  const set = (p: Partial<TrackLook>) => setLook({ ...look, ...p })
  const colours: [string, string][] = [['author', N_('By author')], ['#1a5fd0', N_('Blue')], ['#c62828', N_('Red')], ['#2e7d32', N_('Green')],
    ['#6a1b9a', N_('Violet')], ['#e65100', N_('Orange')], ['#000000', N_('Black')]]
  const insStyle = { underline: { textDecoration: 'underline' }, double: { textDecoration: 'underline double' }, bold: { fontWeight: 700 },
    italic: { fontStyle: 'italic' }, colour: {} }[look.insert]
  const delStyle = look.delete === 'hidden' ? { display: 'none' } : { textDecoration: look.delete === 'double' ? 'line-through double' : 'line-through' }
  const col = look.colour === 'author' ? undefined : look.colour
  return (
    <Group title={N_('Mark-up (on the page)')}>
      <Choice label={N_('Insertions:')} value={look.insert} onChange={v => set({ insert: v })}
        options={[['underline', N_('Underline')], ['double', N_('Double underline')], ['bold', N_('Bold')], ['italic', N_('Italic')], ['colour', N_('Colour only')]]} />
      <Choice label={N_('Deletions:')} value={look.delete} onChange={v => set({ delete: v })}
        options={[['strike', N_('Strikethrough')], ['double', N_('Double strikethrough')], ['hidden', N_('Hidden')]]} />
      <Choice label={N_('Colour:')} value={look.colour} onChange={v => set({ colour: v })} options={colours} />
      <div className='pf-sample'>
        <span style={{ ...insStyle, color: col ?? '#1a5fd0' }}>{t('New text')}</span>{' '}
        <span style={{ ...delStyle, color: col ?? '#c62828' }}>{t('Old text')}</span>
      </div>
      <div className='pf-note'>{t('The PDF keeps the changes package\'s mark-up (Review ▸ Markup Options).')}</div>
    </Group>
  )
}

function User() {
  const [name, setName] = useSetting(USER_NAME_KEY, '')
  const [ini, setIni] = usePref('user/initials')
  const [mail, setMail] = usePref('user/email')
  const [aff, setAff] = usePref('user/affiliation')
  const [auth, setAuth] = usePref('user/author_new_docs')
  return (
    <Group title={N_('User Information')}>
      <div className='pf-fields'>
        <Text label={N_('Name')} value={name} onChange={setName} wide />
        <Text label={N_('Initials')} value={ini} onChange={setIni} />
      </div>
      <div className='pf-note'>{t('Your comments, reviews and tracked changes are signed with your name.')}</div>
      <div className='pf-fields'><Text label={N_('Email')} value={mail} onChange={setMail} wide /></div>
      <div className='pf-fields'><Text label={N_('Affiliation (institution, department)')} value={aff} onChange={setAff} wide /></div>
      <Check label={N_('Use my name and affiliation as the author of new documents')} value={auth} onChange={setAuth} />
    </Group>
  )
}

function Files() {
  const [dirs, setDirs] = useState<string[]>([])
  useEffect(() => { void platform().styleDirs().then(setDirs).catch(() => setDirs([])) }, [])
  const rows: [string, string][] = dirs.map((d, i): [string, string] => [i === 0 && dirs.length > 1 ? N_('Your styles (.cls, .sty, .bst)') : N_('Bundled styles'), d])
  return (
    <Group title={N_('File Locations')}>
      <table className='pf-table pf-files'><thead><tr><th>{t('File types')}</th><th>{t('Locations')}</th><th /></tr></thead>
        <tbody>
          {rows.length ? rows.map(([kind, d]) => (
            <tr key={d}><td>{t(kind)}</td><td title={d}>{d}</td>
              <td><button type='button' onClick={() => { void platform().openPath(d).catch(() => {}) }}>{t('Open')}</button></td></tr>
          )) : <tr><td colSpan={3} className='pf-note'>{t('The folders are shown in the desktop app.')}</td></tr>}
        </tbody></table>
      <div className='pf-buttons'><button type='button' onClick={() => { void runAction('manage_styles') }}>{t('Manage styles…')}</button></div>
    </Group>
  )
}

const RENDER: Record<string, () => ReactNode> = {
  general: () => <General />, view: () => <View />, ribbon: () => <RibbonPane />, edit: () => <Edit />,
  spelling: () => <Spelling />, autocorrect: () => <AutoCorrect />, access: () => <Access />, save: () => <Save />, overleaf: () => <OverleafPrefs />,
  track: () => <Track />, user: () => <User />, files: () => <Files />,
}

// ---------- the window ----------

function Preferences({ close, start }: { close: () => void; start: string | null }) {
  useLanguage()
  const [hist, setHist] = useState<(string | null)[]>([start])
  const [at, setAt] = useState(0)
  const [q, setQ] = useState('')
  const cur = hist[at]
  const go = (k: string | null) => { const h = [...hist.slice(0, at + 1), k]; setHist(h); setAt(h.length - 1); setQ('') }
  const pane = PANES.find(p => p.key === cur)
  const ql = q.trim().toLowerCase()
  const match = (p: Pane) => !ql || (p.title + ' ' + t(p.title) + ' ' + p.words).toLowerCase().includes(ql)
  return (
    <div className='dlg pf-window' role='dialog' aria-label={t('{0} Preferences', SHORT_NAME)}
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close() } }}>
      <div className='pf-bar'>
        <div className='pf-nav'>
          <button type='button' aria-label={t('Back')} disabled={at === 0} onClick={() => setAt(at - 1)}>‹</button>
          <button type='button' aria-label={t('Forward')} disabled={at >= hist.length - 1} onClick={() => setAt(at + 1)}>›</button>
        </div>
        <button type='button' className='pf-all' aria-label={t('Show All')} title={t('Show All')} onClick={() => go(null)}>
          <svg width='16' height='16' viewBox='0 0 16 16' aria-hidden='true'>{[0, 1, 2].flatMap(r => [0, 1, 2].map(c =>
            <rect key={`${r}${c}`} x={1 + c * 5} y={1 + r * 5} width='3.4' height='3.4' rx='0.8' fill='currentColor' />))}</svg>
        </button>
        <div className='pf-title'>{pane ? t(pane.title) : t('{0} Preferences', SHORT_NAME)}</div>
        <input className='pf-search' type='search' placeholder={t('Search')} value={q} onChange={e => setQ(e.target.value)} aria-label={t('Search preferences')} />
        <button type='button' className='pf-close' aria-label={t('Close')} onClick={close}>×</button>
      </div>
      {pane && !ql ? (
        <div className='pf-pane'>{RENDER[pane.key]()}</div>
      ) : (
        <div className='pf-grid'>
          {SECTIONS.map(s => {
            const ps = PANES.filter(p => p.section === s)
            return (
              <div key={s} className='pf-section'>
                <div className='pf-section-title'>{t(s)}</div>
                <div className='pf-icons'>
                  {ps.map(p => (
                    <button key={p.key} type='button' className={'pf-icon' + (ql && !match(p) ? ' dim' : ql ? ' hit' : '')}
                      onClick={() => go(p.key)}>
                      <Icon name={p.icon} size={32} /><span>{t(p.title)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function preferencesDialog(start: string | null = null): Promise<void> {
  return openDialog<void>(close => <Preferences start={start} close={() => close(null)} />).then(() => undefined)
}
