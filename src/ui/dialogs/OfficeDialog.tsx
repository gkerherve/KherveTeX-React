// Edit… for the Admin & Office, Accountants and Architect elements: their
// settings as fields, and their rows (lines of a statement, invoice items,
// rooms...) as a grid - add, remove and move rows with buttons, a menu
// where a column has fixed choices. No markup to learn.
import { useEffect, useState } from 'react'
import { platform } from '../../platform'
import { setTextDropTarget } from '../../app/pictureDrop'
import { openDialog } from './dialogHost'
import { t } from '../../i18n'
import './notebookDialog.css'

// files: a text box that also takes a file of these extensions ('cif'):
// dropped on the window, or chosen with its button; the file's text fills it.
export interface OfficeField { key: string; label: string; value: string; type?: 'text' | 'textarea' | 'number' | 'select' | 'check'; options?: string[]; help?: string; files?: string[] }
export interface GridCol { name: string; width?: number; options?: string[]; number?: boolean; placeholder?: string }
export interface GridSpec { label: string; cols: GridCol[]; rows: string[][]; help?: string }
export interface OfficeResult { values: Record<string, string>; grids: string[][][] }

export function officeDialog(title: string, fields: OfficeField[], grids: GridSpec[] = []): Promise<OfficeResult | null> {
  return openDialog<OfficeResult>(close => {
    function Dlg() {
      const [v, setV] = useState<Record<string, string>>(Object.fromEntries(fields.map(f => [f.key, f.value])))
      const [gs, setGs] = useState<string[][][]>(grids.map(g => g.rows.map(r => g.cols.map((_, i) => r[i] ?? ''))))
      // A row being dragged by its grip: its grid, where it was, where it would go.
      const [drag, setDrag] = useState<{ g: number; from: number; over: number } | null>(null)
      // A box taking a file: a file dropped on the window (the desktop app
      // hands it over by its path), or chosen with the box's button.
      const fileField = fields.find(f => f.files?.length)
      const takes = (name: string) => !!fileField?.files!.some(x => name.toLowerCase().endsWith('.' + x))
      const readInto = async (path: string) => {
        try { const text = new TextDecoder().decode(await platform().readFile(path)); setV(o => ({ ...o, [fileField!.key]: text })) } catch { /* unreadable: left as it was */ }
      }
      useEffect(() => {
        if (!fileField) return
        setTextDropTarget(paths => { const p = paths.find(takes); if (!p) return false; void readInto(p); return true })
        return () => setTextDropTarget(null)
      }, [])
      const choose = async () => {
        const ps = await platform().openFileDialog({ title: t(fileField!.label), filters: [{ name: fileField!.files!.map(x => '.' + x).join(', '), extensions: fileField!.files! }, { name: t('All files'), extensions: [] }] })
        if (ps?.length) await readInto(ps[0])
      }
      // The browser: a file dropped on the box itself.
      const dropOn = (key: string) => (e: React.DragEvent) => {
        const file = [...e.dataTransfer.files][0]
        if (!file) return
        e.preventDefault()
        void file.text().then(text => setV(o => ({ ...o, [key]: text })))
      }
      const setRow = (g: number, f: (rows: string[][]) => string[][]) => setGs(a => a.map((rows, i) => (i === g ? f(rows) : rows)))
      const mini = (label: string, on: () => void, tip: string, danger = false) =>
        <button type='button' className={'nb-mini' + (danger ? ' nb-danger' : '')} title={tip} onClick={on}>{label}</button>
      return (
        <form className='dlg nb-dlg' role='dialog' aria-label={t(title)}
          onSubmit={e => { e.preventDefault(); close({ values: v, grids: gs }) }}
          onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(null) } }}>
          <div className='dlg-title'>{t(title)}</div>
          <div className='dlg-body nb-body'>
            {fields.length > 0 && <div className='of-fields'>
              {fields.map(f => (
                <label key={f.key} className={'of-field' + (f.type === 'textarea' ? ' of-wide' : '')} title={f.help && t(f.help)}>
                  {f.type === 'check'
                    ? <span><input type='checkbox' checked={v[f.key] === 'true'} onChange={e => setV(o => ({ ...o, [f.key]: String(e.target.checked) }))} /> {t(f.label)}</span>
                    : <>
                      <span>{t(f.label)}</span>
                      {f.type === 'textarea' ? <>
                        <textarea rows={3} value={v[f.key]} onChange={e => setV(o => ({ ...o, [f.key]: e.target.value }))}
                          placeholder={f.files ? t('Paste it, or drop a {0} file here', f.files.map(x => '.' + x).join(' / ')) : undefined}
                          onDragOver={f.files ? e => e.preventDefault() : undefined} onDrop={f.files ? dropOn(f.key) : undefined} />
                        {f.files && <span className='of-file'><button type='button' onClick={e => { e.preventDefault(); void choose() }}>{t('Choose a {0} file…', f.files.map(x => '.' + x).join(' / '))}</button>
                          {v[f.key] && <button type='button' onClick={e => { e.preventDefault(); setV(o => ({ ...o, [f.key]: '' })) }}>{t('Clear')}</button>}</span>}
                      </>
                        : f.type === 'select' ? <select value={v[f.key]} onChange={e => setV(o => ({ ...o, [f.key]: e.target.value }))}>{f.options!.map(o => <option key={o} value={o}>{t(o)}</option>)}</select>
                          : <input type={f.type === 'number' ? 'number' : 'text'} step='any' value={v[f.key]} onChange={e => setV(o => ({ ...o, [f.key]: e.target.value }))} />}
                    </>}
                  {f.help && f.type !== 'check' && <small>{t(f.help)}</small>}
                </label>
              ))}
            </div>}
            {grids.map((g, gi) => (
              <section key={gi} className='nb-sec'>
                <div className='nb-kind'>{t(g.label)}</div>
                {g.help && <small className='of-help'>{t(g.help)}</small>}
                <table className='of-grid'>
                  <thead><tr><th />{g.cols.map(c => <th key={c.name}>{t(c.name)}</th>)}<th /></tr></thead>
                  <tbody>
                    {gs[gi].map((r, ri) => (
                      <tr key={ri} className={drag && drag.g === gi && drag.over === ri && drag.from !== ri ? (drag.from < ri ? 'of-drop-after' : 'of-drop-before') : ''}
                        onDragOver={e => { if (drag?.g !== gi) return; e.preventDefault(); if (drag.over !== ri) setDrag({ ...drag, over: ri }) }}
                        onDrop={e => {
                          e.preventDefault()
                          if (drag?.g === gi && drag.from !== ri) setRow(gi, rows => { const n = [...rows]; const [x] = n.splice(drag.from, 1); n.splice(ri, 0, x); return n })
                          setDrag(null)
                        }}>
                        {/* Drag a row by its grip to any place (a part of an equation, a line of a table). */}
                        <td className='of-grip' draggable title={t('Drag to move this row')}
                          onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(ri)); setDrag({ g: gi, from: ri, over: ri }) }}
                          onDragEnd={() => setDrag(null)}>⋮⋮</td>
                        {g.cols.map((c, ci) => (
                          <td key={ci}>
                            {c.options
                              ? <select value={r[ci]} onChange={e => setRow(gi, rows => rows.map((x, a) => (a === ri ? x.map((y, b) => (b === ci ? e.target.value : y)) : x)))}>
                                {[...(c.options.includes(r[ci]) || !r[ci] ? [] : [r[ci]]), ...c.options].map(o => <option key={o} value={o}>{c.options!.includes(o) ? t(o) : o}</option>)}</select>
                              : <input value={r[ci]} placeholder={c.placeholder && t(c.placeholder)} style={{ width: `${(c.width ?? 8) * 0.62}em`, textAlign: c.number ? 'right' : 'left' }}
                                onChange={e => setRow(gi, rows => rows.map((x, a) => (a === ri ? x.map((y, b) => (b === ci ? e.target.value : y)) : x)))} />}
                          </td>
                        ))}
                        <td className='of-rowbtns'>
                          {mini('↑', () => setRow(gi, rows => { if (!ri) return rows; const n = [...rows]; [n[ri - 1], n[ri]] = [n[ri], n[ri - 1]]; return n }), t('Move up'))}
                          {mini('↓', () => setRow(gi, rows => { if (ri >= rows.length - 1) return rows; const n = [...rows]; [n[ri + 1], n[ri]] = [n[ri], n[ri + 1]]; return n }), t('Move down'))}
                          {mini('×', () => setRow(gi, rows => rows.filter((_, a) => a !== ri)), t('Remove this row'), true)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div>{mini(`+ ${t('Add row')}`, () => setRow(gi, rows => [...rows, g.cols.map(c => (c.options ? c.options[0] : ''))]), t('Add a row at the end'))}</div>
              </section>
            ))}
          </div>
          <div className='dlg-buttons'>
            <button type='submit'>{t('OK')}</button>
            <button type='button' onClick={() => close(null)}>{t('Cancel')}</button>
          </div>
        </form>
      )
    }
    return <Dlg />
  })
}
