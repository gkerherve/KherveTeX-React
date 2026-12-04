// References ▸ From Zotero / Mendeley / EndNote / .bib / KherveRef: one
// window that says, step by step, how to bring references from each
// program, and does it. Zotero is read live (its local API, desktop app
// only): the steps tick themselves as they are done, then the library is
// listed here to pick from. Mendeley and EndNote have no link other
// programs can use, so they export a file that is chosen here.
import { useEffect, useMemo, useRef, useState } from 'react'
import { zoteroBibtex, zoteroCollections, zoteroItems, zoteroPick, zoteroStatus,
  type LocalGet, type ZoteroCollection, type ZoteroItem, type ZoteroStatus } from '../../core/zotero'
import { openDialog, type Close } from './dialogHost'
import { t } from '../../i18n'
import './refSources.css'

export type RefSource = 'zotero' | 'mendeley' | 'endnote' | 'bib' | 'kherveref'

// What came in: the text (BibTeX, RIS, EndNote XML...), a file name that
// says its format, and where it came from (for the report).
export interface RefImport { text: string; name: string; from: string }

export interface RefSourcesEnv {
  desktop: boolean
  mac: boolean
  get: LocalGet
  openZotero: () => Promise<boolean>
  openUrl: (url: string) => void
  chooseFile: (source: RefSource) => Promise<{ name: string; text: string } | null>
  fromKherveRef: () => Promise<string | null>
}

const TABS: [RefSource, string][] = [
  ['zotero', 'Zotero'], ['mendeley', 'Mendeley'], ['endnote', 'EndNote'], ['bib', 'BibTeX file (.bib)'], ['kherveref', 'KherveRef (kRef)'],
]

function Step({ n, done, title, children }: { n: number; done?: boolean | null; title: string; children?: React.ReactNode }) {
  return (
    <div className={'rs-step' + (done ? ' done' : done === false ? ' todo' : '')}>
      <div className='rs-num'>{done ? '✓' : n}</div>
      <div className='rs-step-body'>
        <div className='rs-step-title'>{title}</div>
        {children}
      </div>
    </div>
  )
}

const Keys = ({ k }: { k: string }) => <span className='rs-menu'>{k}</span>

// A translated sentence with {0}, {1}... standing for menu names drawn
// as keys: whole sentences, so each language orders its own words.
function Say({ text, parts }: { text: string; parts: React.ReactNode[] }) {
  return <>{text.split(/\{(\d)\}/).map((x, i) => (i % 2 ? <span key={i}>{parts[Number(x)]}</span> : x))}</>
}
const k = (name: string) => <Keys k={name} />

// ---- Zotero -------------------------------------------------------------

function ZoteroLibrary({ env, done }: { env: RefSourcesEnv; done: (r: RefImport) => void }) {
  const [cols, setCols] = useState<ZoteroCollection[]>([])
  const [col, setCol] = useState('')
  const [items, setItems] = useState<ZoteroItem[] | null>(null)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [q, setQ] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { void zoteroCollections(env.get).then(setCols).catch(e => setErr(String(e?.message ?? e))) }, [])
  useEffect(() => {
    let live = true
    setItems(null)
    void zoteroItems(env.get, col).then(i => { if (live) setItems(i) }).catch(e => setErr(String(e?.message ?? e)))
    return () => { live = false }
  }, [col])
  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return (items ?? []).filter(i => words.every(w => `${i.title} ${i.authors} ${i.year}`.toLowerCase().includes(w)))
  }, [items, q])
  // Nested collections indented under their parent.
  const tree: { c: ZoteroCollection; depth: number }[] = []
  const walk = (parent: string, depth: number) => cols.filter(c => c.parent === parent).forEach(c => { tree.push({ c, depth }); walk(c.key, depth + 1) })
  walk('', 0)
  const toggle = (k: string) => setPicked(p => { const s = new Set(p); if (s.has(k)) s.delete(k); else s.add(k); return s })
  const allShown = shown.length > 0 && shown.every(i => picked.has(i.key))
  const add = async () => {
    setBusy(true)
    try {
      const text = await zoteroBibtex(env.get, [...picked])
      done({ text, name: 'zotero.bib', from: 'Zotero' })
    } catch (e) {
      setErr(String((e as Error)?.message ?? e))
    } finally { setBusy(false) }
  }
  return (
    <div className='rs-lib'>
      <div className='rs-lib-main'>
        <div className='rs-cols' role='listbox' aria-label={t('Collections')}>
          <div className={'rs-col' + (col === '' ? ' on' : '')} onClick={() => setCol('')}>📚 {t('My Library')}</div>
          {tree.map(({ c, depth }) => (
            <div key={c.key} className={'rs-col' + (col === c.key ? ' on' : '')} style={{ paddingLeft: 8 + depth * 14 }}
              onClick={() => setCol(c.key)}>📁 {c.name}</div>
          ))}
        </div>
        <div className='rs-items'>
          <div className='rs-items-top'>
            <input type='search' placeholder={t('Search title, author, year')} value={q} onChange={e => setQ(e.target.value)} autoFocus />
            <label><input type='checkbox' checked={allShown} disabled={!shown.length}
              onChange={() => setPicked(p => { const s = new Set(p); shown.forEach(i => (allShown ? s.delete(i.key) : s.add(i.key))); return s })} /> {t('All')}</label>
          </div>
          <div className='rs-item-list'>
            {items === null && !err && <div className='rs-note'>{t('Reading your Zotero library…')}</div>}
            {items !== null && !items.length && <div className='rs-note'>{t('No references here. In Zotero, add some to this collection, then choose it again.')}</div>}
            {shown.map(i => (
              <label key={i.key} className={'rs-item' + (picked.has(i.key) ? ' on' : '')}>
                <input type='checkbox' checked={picked.has(i.key)} onChange={() => toggle(i.key)} />
                <span className='rs-item-title'>{i.title || t('(no title)')}</span>
                <span className='rs-item-meta'>{[i.authors, i.year].filter(Boolean).join(' · ')}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
      {err && <div className='rs-err'>{err}</div>}
      <div className='rs-actions'>
        <button type='button' className='rs-go' disabled={!picked.size || busy} onClick={() => void add()}>
          {busy ? t('Adding…') : !picked.size ? t('Tick the references to add') : picked.size === 1 ? t('Add 1 reference') : t('Add {0} references', picked.size)}
        </button>
      </div>
    </div>
  )
}

function ZoteroTab({ env, done }: { env: RefSourcesEnv; done: (r: RefImport) => void }) {
  const [st, setSt] = useState<ZoteroStatus | null>(null)
  const [opening, setOpening] = useState(false)
  const [picking, setPicking] = useState(false)
  const [err, setErr] = useState('')
  const timer = useRef(0)
  useEffect(() => {
    if (!env.desktop) return
    let live = true
    const check = async () => {
      const s = await zoteroStatus(env.get)
      if (!live) return
      setSt(s)
      // Until the library can be read, look again every 2 seconds: the
      // steps tick themselves as they are done in Zotero.
      if (!s.api) timer.current = window.setTimeout(() => void check(), 2000)
    }
    void check()
    return () => { live = false; clearTimeout(timer.current) }
  }, [])
  if (!env.desktop) return <ZoteroOnline env={env} done={done} />
  const settings = env.mac
    ? <Say text={t('In Zotero, open {0} (the Zotero menu at the top left of the screen, or ⌘ and comma).')} parts={[k(t('Zotero ▸ Settings…'))]} />
    : <Say text={t('In Zotero, open {0}.')} parts={[k(t('Edit ▸ Settings'))]} />
  const pickInZotero = async () => {
    setPicking(true); setErr('')
    try {
      void env.openZotero()
      const text = await zoteroPick(env.get)
      if (text) done({ text, name: 'zotero.bib', from: 'Zotero' })
    } catch (e) { setErr(String((e as Error)?.message ?? e)) } finally { setPicking(false) }
  }
  return (
    <div className='rs-tab'>
      <p className='rs-intro'>{t('kTeX reads your Zotero library directly: nothing to export. Do these steps once; each one turns green by itself when it is done.')}</p>
      <Step n={1} done={st ? st.running : null} title={t('Open Zotero')}>
        {st?.running ? <div className='rs-ok'>{t('Zotero is open.')}</div> : <>
          <div>{t('Zotero must be open while kTeX reads it.')}</div>
          <div className='rs-row'>
            <button type='button' disabled={opening} onClick={async () => { setOpening(true); const ok = await env.openZotero(); setOpening(false); if (!ok) setErr(t('kTeX could not open Zotero. Open it yourself (from Applications or the Start menu).')) }}>{t('Open Zotero')}</button>
            <span className='rs-small'>{t('No Zotero yet?')} <a href='#' onClick={e => { e.preventDefault(); env.openUrl('https://www.zotero.org/download/') }}>{t('Download it free from zotero.org')}</a></span>
          </div>
        </>}
      </Step>
      <Step n={2} done={st ? st.api : null} title={t('Let kTeX read your library (once)')}>
        {st?.api ? <div className='rs-ok'>{t('Zotero lets kTeX read your library.')}</div> : <ol className='rs-list'>
          <li>{settings}</li>
          <li><Say text={t('Click {0} in the list on the left of the Settings window.')} parts={[k(t('Advanced'))]} /></li>
          <li><Say text={t('Under {0}, tick “{1}”.')} parts={[k(t('Miscellaneous')), <b>{t('Allow other applications on this computer to communicate with Zotero')}</b>]} /></li>
          <li>{t('Come back here: this step turns green by itself within two seconds.')}</li>
          <li className='rs-small'>{t('Is that box greyed out, with “The Zotero HTTP server is disabled” under it? Click Enable and Restart, wait for Zotero to come back, then tick the box.')}</li>
          <li className='rs-small'>{t('No such box? Your Zotero is older than version 7: update it with Help ▸ Check for Updates, or use “Another way” at the bottom.')}</li>
        </ol>}
      </Step>
      <Step n={3} done={null} title={t('Pick the references')}>
        {st?.api ? <ZoteroLibrary env={env} done={done} />
          : <div className='rs-small'>{t('Your Zotero library appears here as soon as steps 1 and 2 are green: tick the references and click Add.')}</div>}
      </Step>
      {st?.bbt && <div className='rs-alt'>
        <b>{t('Better BibTeX is installed.')}</b> {t('You can also search in Zotero\'s own window, with Better BibTeX\'s citation keys:')}{' '}
        <button type='button' disabled={picking} onClick={() => void pickInZotero()}>{picking ? t('Waiting for Zotero…') : t('Pick in Zotero…')}</button>
        {picking && <div className='rs-small'>{t('A search bar opens in Zotero (it may be behind this window): type an author or title, press Enter to choose, Enter again on an empty bar to finish.')}</div>}
      </div>}
      {err && <div className='rs-err'>{err}</div>}
      <details className='rs-more'>
        <summary>{t('Another way: export a file from Zotero')}</summary>
        <ZoteroExportSteps />
        <FileButton env={env} source='zotero' from='Zotero' done={done} />
      </details>
    </div>
  )
}

function ZoteroExportSteps() {
  return <ol className='rs-list'>
    <li>{t('In Zotero, select the references (click one, then ⌘A or Ctrl+A for all of them), or right-click a collection.')}</li>
    <li><Say text={t('Right-click the selection and choose {0} (for a collection: {1}).')} parts={[k(t('Export Items…')), k(t('Export Collection…'))]} /></li>
    <li><Say text={t('Set Format to {0}, click OK and save the file (on the Desktop, say).')} parts={[k('BibTeX')]} /></li>
    <li>{t('Click the button below and choose that file.')}</li>
  </ol>
}

// The online kTeX: Zotero only answers programs on the computer, not web
// pages, so the references come as a file or as copied text.
function ZoteroOnline({ env, done }: { env: RefSourcesEnv; done: (r: RefImport) => void }) {
  return (
    <div className='rs-tab'>
      <p className='rs-intro'>{t('kTeX online cannot read Zotero directly: Zotero only answers programs installed on your computer, not web pages. The desktop kTeX reads your library with no export. Here, bring the references as a file:')}</p>
      <Step n={1} title={t('Export them from Zotero')}><ZoteroExportSteps /></Step>
      <Step n={2} title={t('Choose the file')}><FileButton env={env} source='zotero' from='Zotero' done={done} /></Step>
      <details className='rs-more' open>
        <summary>{t('Quicker next time: copy and paste')}</summary>
        <ol className='rs-list'>
          <li>{t('In Zotero, Settings ▸ Export: set Item Format to BibTeX (once).')}</li>
          <li>{t('Select references in Zotero and press ⌘⇧C (Ctrl+Shift+C on Windows and Linux): they are copied as BibTeX.')}</li>
          <li>{t('Paste them here and click Add.')}</li>
        </ol>
        <PasteBox from='Zotero' done={done} />
      </details>
    </div>
  )
}

// ---- the file-based ones ------------------------------------------------

function FileButton({ env, source, from, done, label }: { env: RefSourcesEnv; source: RefSource; from: string; done: (r: RefImport) => void; label?: string }) {
  return <div className='rs-row'>
    <button type='button' className='rs-go' onClick={async () => {
      const f = await env.chooseFile(source)
      if (f) done({ ...f, from })
    }}>{label ?? t('Choose the exported file…')}</button>
  </div>
}

function PasteBox({ from, done }: { from: string; done: (r: RefImport) => void }) {
  const [text, setText] = useState('')
  return <div className='rs-paste'>
    <textarea value={text} rows={4} spellCheck={false} placeholder={'@article{smith2020,\n  author = {Smith, Jane},\n  title = {A title},\n  year = {2020}\n}'}
      onChange={e => setText(e.target.value)} />
    <button type='button' disabled={!text.trim()} onClick={() => done({ text, name: /^TY {2}- /m.test(text) ? 'pasted.ris' : 'pasted.bib', from })}>{t('Add')}</button>
  </div>
}

function MendeleyTab({ env, done }: { env: RefSourcesEnv; done: (r: RefImport) => void }) {
  return <div className='rs-tab'>
    <p className='rs-intro'>{t('Mendeley has no link other programs can use, so its references come in as a file it exports. It takes a minute:')}</p>
    <Step n={1} title={t('Open Mendeley Reference Manager')}>
      <div>{t('Choose the references: click one, then ⌘A or Ctrl+A for all of them, or open a collection first.')}</div>
    </Step>
    <Step n={2} title={t('Export them as BibTeX')}>
      <ol className='rs-list'>
        <li><Say text={t('Choose {0} (the selected references) or {1}.')} parts={[k(t('File ▸ Export…')), k(t('File ▸ Export All'))]} /></li>
        <li><Say text={t('Pick {0}, name the file and save it (on the Desktop, say).')} parts={[k('BibTeX (*.bib)')]} /></li>
        <li className='rs-small'>{t('The older Mendeley Desktop: File ▸ Export… works the same way. RIS (.ris) and EndNote XML (.xml) exports are read too.')}</li>
      </ol>
    </Step>
    <Step n={3} title={t('Choose that file here')}><FileButton env={env} source='mendeley' from='Mendeley' done={done} /></Step>
  </div>
}

function EndNoteTab({ env, done }: { env: RefSourcesEnv; done: (r: RefImport) => void }) {
  return <div className='rs-tab'>
    <p className='rs-intro'>{t('EndNote has no link other programs can use, so its references come in as a file it exports:')}</p>
    <Step n={1} title={t('Select the references in EndNote')}>
      <div>{t('Open your library and select the references (Edit ▸ Select All for every one of them).')}</div>
    </Step>
    <Step n={2} title={t('Export them as XML')}>
      <ol className='rs-list'>
        <li><Say text={t('Choose {0}.')} parts={[k(t('File ▸ Export…'))]} /></li>
        <li><Say text={env.mac ? t('Set Format to {0}, name the file and save it (on the Desktop, say).') : t('Set “Save as type” to {0}, name the file and save it (on the Desktop, say).')} parts={[k('XML')]} /></li>
        <li className='rs-small'>{t('A RIS export (output style RefMan (RIS) Export, saved as a text file) or EndNote tagged (.enw) works too.')}</li>
      </ol>
    </Step>
    <Step n={3} title={t('Choose that file here')}><FileButton env={env} source='endnote' from='EndNote' done={done} /></Step>
  </div>
}

function BibTab({ env, done }: { env: RefSourcesEnv; done: (r: RefImport) => void }) {
  return <div className='rs-tab'>
    <p className='rs-intro'>{t('A BibTeX file (.bib) from anywhere: JabRef, BibDesk, Overleaf, Papers, a co-author. RIS files (.ris) from journals are read too.')}</p>
    <Step n={1} title={t('Choose the file')}><FileButton env={env} source='bib' from='BibTeX' done={done} label={t('Choose a .bib file…')} /></Step>
    <Step n={2} title={t('Or paste BibTeX entries')}>
      <div className='rs-small'>{t('From Google Scholar (Cite ▸ BibTeX), a journal\'s “Export citation”, or another .bib:')}</div>
      <PasteBox from='BibTeX' done={done} />
    </Step>
  </div>
}

function KrefTab({ env, done }: { env: RefSourcesEnv; done: (r: RefImport) => void }) {
  return <div className='rs-tab'>
    <p className='rs-intro'>{t('KherveRef (kRef) keeps its library in a folder on your computer; kTeX reads it directly.')}</p>
    <Step n={1} title={t('Open the library')}>
      <div>{t('Click the button: your recent KherveRef libraries are listed; “Other library folder…” finds another one.')}</div>
      <div className='rs-row'><button type='button' className='rs-go' onClick={async () => {
        const text = await env.fromKherveRef()
        if (text) done({ text, name: 'kherveref.bib', from: 'KherveRef' })
      }}>{t('Choose from a KherveRef library…')}</button></div>
    </Step>
    <Step n={2} title={t('Tick the references and click OK')}>
      <div className='rs-small'>{t('They join this document\'s list; the document keeps them, so it opens anywhere.')}</div>
    </Step>
  </div>
}

function Sources({ start, env, close }: { start: RefSource; env: RefSourcesEnv; close: Close<RefImport> }) {
  const [tab, setTab] = useState<RefSource>(start)
  const done = (r: RefImport) => close(r)
  return (
    <div className='dlg dlg-refsrc' role='dialog' aria-modal='true' aria-label={t('Bring references')}
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(null) } }}>
      <div className='dlg-title'>{t('Bring references into this document')}</div>
      <div className='rs-body'>
        <div className='rs-tabs' role='tablist'>
          {TABS.map(([k, label]) => <button key={k} type='button' role='tab' aria-selected={tab === k}
            className={'rs-tabbtn' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{t(label)}</button>)}
        </div>
        <div className='rs-pane'>
          {tab === 'zotero' && <ZoteroTab env={env} done={done} />}
          {tab === 'mendeley' && <MendeleyTab env={env} done={done} />}
          {tab === 'endnote' && <EndNoteTab env={env} done={done} />}
          {tab === 'bib' && <BibTab env={env} done={done} />}
          {tab === 'kherveref' && <KrefTab env={env} done={done} />}
        </div>
      </div>
      <div className='dlg-buttons'><button type='button' onClick={() => close(null)}>{t('Close')}</button></div>
    </div>
  )
}

export function getReferences(start: RefSource, env: RefSourcesEnv): Promise<RefImport | null> {
  return openDialog<RefImport>(close => <Sources start={start} env={env} close={close} />)
}
