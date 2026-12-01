// References ▸ Abbreviation: the document's abbreviations (acro's
// \DeclareAcronym, core/abbreviations.ts). Pick one to put it in the text
// (written in full the first time, "X-ray photoelectron spectroscopy
// (XPS)", then "XPS"), or add a new one, change one, remove one.
import { useMemo, useState } from 'react'
import { acronymKey, type Acronym } from '../../core/abbreviations'
import { openDialog } from './dialogHost'
import { t } from '../../i18n'

export interface AbbreviationResult {
  // The list after the changes made here.
  list: Acronym[]
  // The one to put in the text, if any.
  insert: string | null
}

function AbbreviationDialog({ initial, selected, close }: {
  initial: Acronym[]; selected: string; close: (r: AbbreviationResult | null) => void
}) {
  const [list, setList] = useState(initial)
  // The selection becomes the short form of a new one ("XPS").
  const [short, setShort] = useState(/^[\p{Lu}\d-]{2,12}$/u.test(selected.trim()) ? selected.trim() : '')
  const [long, setLong] = useState(/^[\p{Lu}\d-]{2,12}$/u.test(selected.trim()) ? '' : selected.trim())
  const [chosen, setChosen] = useState<string | null>(initial[0]?.key ?? null)
  const [editing, setEditing] = useState<string | null>(null)
  const sorted = useMemo(() => [...list].sort((a, b) => a.short.localeCompare(b.short, undefined, { sensitivity: 'base' })), [list])
  const canAdd = short.trim() !== '' && long.trim() !== ''

  const save = (): string | null => {
    if (!canAdd) return null
    if (editing) {
      setList(l => l.map(a => (a.key === editing ? { ...a, short: short.trim(), long: long.trim() } : a)))
      setChosen(editing)
      const k = editing
      setEditing(null); setShort(''); setLong('')
      return k
    }
    const same = list.find(a => a.short === short.trim())
    if (same) { setChosen(same.key); return same.key }
    const a = { key: acronymKey(short, list.map(x => x.key)), short: short.trim(), long: long.trim() }
    setList(l => [...l, a])
    setChosen(a.key)
    setShort(''); setLong('')
    return a.key
  }

  const insertKey = (k: string | null) => {
    if (!k) return
    // The list as it will be once the new one is in.
    const next = list.some(a => a.key === k) ? list
      : [...list, { key: k, short: short.trim(), long: long.trim() }]
    close({ list: next, insert: k })
  }

  return (
    <div className='dlg dlg-abbrev' role='dialog' aria-label={t('Abbreviations')} style={{ width: 520 }}>
      <div className='dlg-title'>{t('Abbreviations')}</div>
      <div className='dlg-body'>
        <p className='dlg-note' style={{ marginTop: 0 }}>{t('LaTeX writes an abbreviation in full the first time it is used, “X-ray photoelectron spectroscopy (XPS)”, and “XPS” after. References ▸ List of abbreviations lists the ones used.')}</p>
        <div className='ab-list' role='listbox' aria-label={t('Abbreviations of this document')}
          style={{ height: 180, overflow: 'auto', border: '1px solid var(--border)', borderRadius: 4, background: 'var(--surface)' }}>
          {!sorted.length && <div style={{ padding: 8, color: 'var(--text-muted)' }}>{t('None yet: add one below.')}</div>}
          {sorted.map(a => (
            <div key={a.key} role='option' aria-selected={chosen === a.key}
              style={{ display: 'grid', gridTemplateColumns: '7em 1fr', gap: 8, padding: '3px 8px', cursor: 'default',
                background: chosen === a.key ? 'var(--hover-blue)' : undefined }}
              onClick={() => setChosen(a.key)} onDoubleClick={() => insertKey(a.key)}>
              <b>{a.short}</b><span>{a.long}</span>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 6, margin: '6px 0 12px' }}>
          <button type='button' disabled={!chosen} onClick={() => {
            const a = list.find(x => x.key === chosen)
            if (a) { setEditing(a.key); setShort(a.short); setLong(a.long) }
          }}>{t('Change…')}</button>
          <button type='button' disabled={!chosen} title={t('Remove it from the document’s list (its uses in the text stay, shown with a ?)')}
            onClick={() => { setList(l => l.filter(a => a.key !== chosen)); setChosen(null) }}>{t('Remove')}</button>
        </div>
        <fieldset style={{ border: '1px solid var(--border)', borderRadius: 4, padding: '6px 10px 10px' }}>
          <legend>{editing ? t('Change the abbreviation') : t('New abbreviation')}</legend>
          <label style={{ display: 'grid', gridTemplateColumns: '7em 1fr', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            {t('Short form')} <input value={short} placeholder='XPS' onChange={e => setShort(e.target.value)} autoFocus={!initial.length} />
          </label>
          <label style={{ display: 'grid', gridTemplateColumns: '7em 1fr', alignItems: 'center', gap: 8 }}>
            {t('In full')} <input value={long} placeholder={t('X-ray photoelectron spectroscopy')} onChange={e => setLong(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && canAdd) { e.preventDefault(); save() } }} />
          </label>
          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', marginTop: 8 }}>
            {editing && <button type='button' onClick={() => { setEditing(null); setShort(''); setLong('') }}>{t('Cancel')}</button>}
            <button type='button' disabled={!canAdd} onClick={() => { save() }}>{editing ? t('Change') : t('Add to the list')}</button>
          </div>
        </fieldset>
      </div>
      <div className='dlg-buttons'>
        <button type='button' onClick={() => close({ list, insert: null })}>{t('Done')}</button>
        <button type='button' className='primary' disabled={!chosen && !canAdd}
          onClick={() => insertKey(canAdd && !editing ? save() : chosen)}>{t('Insert in the text')}</button>
      </div>
    </div>
  )
}

export function askAbbreviation(initial: Acronym[], selected: string): Promise<AbbreviationResult | null> {
  return openDialog<AbbreviationResult>(close => <AbbreviationDialog initial={initial} selected={selected} close={close} />)
}
