// File ▸ Print (desktop, macOS and Linux): Word's print page - the
// printer and its state, copies, pages, one- or two-sided, colour, paper,
// tray, pages per sheet, orientation and quality, with a live preview of
// what will print. The printer's own choices come from CUPS
// (core/printing.ts); Print sends the PDF with `lp`.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { PDFDocumentProxy } from '../../preview/pdfjs'
import { pageRanges, printerLabel, sheetCount, type Printer, type PrinterOption, type PrintSettings } from '../../core/printing'
import { openDialog } from './dialogHost'
import { t } from '../../i18n'
import './printDialog.css'

function Thumb({ doc, index, width, grey }: { doc: PDFDocumentProxy, index: number, width: number, grey: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let cancelled = false
    let task: { cancel(): void } | null = null
    void doc.getPage(index + 1).then(page => {
      if (cancelled || !ref.current) return
      const v1 = page.getViewport({ scale: 1 })
      const vp = page.getViewport({ scale: (width / v1.width) * devicePixelRatio })
      const c = ref.current
      c.width = Math.round(vp.width); c.height = Math.round(vp.height)
      c.style.width = `${vp.width / devicePixelRatio}px`; c.style.height = `${vp.height / devicePixelRatio}px`
      task = page.render({ canvas: c, viewport: vp })
      ;(task as unknown as { promise: Promise<void> }).promise.catch(() => {})
    })
    return () => { cancelled = true; task?.cancel() }
  }, [doc, index, width])
  return <canvas ref={ref} className='pd-page' style={grey ? { filter: 'grayscale(1)' } : undefined} />
}

// The pages a range picks (1-based numbers, in order), all when empty.
function picked(text: string, last: number): number[] {
  const r = pageRanges(text, last)
  if (r === null || r === '') return Array.from({ length: last }, (_, i) => i + 1)
  return r.split(',').flatMap(p => { const [a, b] = p.split('-').map(Number); return Array.from({ length: (b || a) - a + 1 }, (_, i) => a + i) })
}

export interface PrintRequest {
  doc: PDFDocumentProxy
  printers: Printer[]
  options: (printer: string) => Promise<Record<string, PrinterOption>>
  initial: PrintSettings
  currentPage: number
}

function Dialog({ req, close }: { req: PrintRequest, close: (s: PrintSettings | null) => void }) {
  const { doc, printers } = req
  const [s, setS] = useState<PrintSettings>(req.initial)
  const set = <K extends keyof PrintSettings>(k: K, v: PrintSettings[K]) => setS(o => ({ ...o, [k]: v }))
  const [opts, setOpts] = useState<Record<string, PrinterOption>>({})
  const [which, setWhich] = useState<'all' | 'current' | 'range'>(req.initial.pages ? 'range' : 'all')
  useEffect(() => { let live = true; void req.options(s.printer).then(o => { if (live) setOpts(o) }); return () => { live = false } }, [s.printer])
  const last = doc.numPages
  const pagesText = which === 'all' ? '' : which === 'current' ? String(req.currentPage) : s.pages
  const rangeOk = pageRanges(pagesText, last) !== null
  const list = useMemo(() => picked(pagesText, last), [pagesText, last])
  const duplex = !opts.Duplex || opts.Duplex.choices.length > 1
  const colour = !opts.ColorModel || opts.ColorModel.choices.some(c => /rgb|color|cmyk/i.test(c))
  const printer = printers.find(p => p.name === s.printer)
  const sheets = sheetCount(list.length, s)
  // Sheets in the preview: the pages grouped N to a sheet.
  const per = s.perSheet, sheetsShown: number[][] = []
  for (let i = 0; i < list.length && sheetsShown.length < 40; i += per) sheetsShown.push(list.slice(i, i + per))
  const cols = per === 2 ? 2 : per === 4 ? 2 : per === 6 ? 3 : per === 9 ? 3 : per === 16 ? 4 : 1
  const send = () => close({ ...s, pages: pagesText })
  return (
    <div className='dlg dlg-print' role='dialog' aria-modal='true' aria-label={t('Print')}>
      <div className='dlg-title'>{t('Print')}</div>
      <div className='pd-body'>
        <div className='pd-side'>
          <div className='pd-go'>
            <button type='button' className='pd-print' disabled={!rangeOk || !s.printer} onClick={send}>🖨 {t('Print')}</button>
            <label className='pd-copies'>{t('Copies')}<input type='number' min={1} max={999} value={s.copies} onChange={e => set('copies', Math.max(1, Number(e.target.value) || 1))} /></label>
          </div>
          <div className='pd-sec'>{t('Printer')}</div>
          <select value={s.printer} onChange={e => set('printer', e.target.value)}>
            {printers.map(p => <option key={p.name} value={p.name}>{printerLabel(p.name)}{p.isDefault ? ` (${t('default')})` : ''}</option>)}
          </select>
          {printer && <div className={'pd-state' + (printer.state === 'Ready' ? ' ok' : '')}>● {t(printer.state)}</div>}
          <div className='pd-sec'>{t('Settings')}</div>
          <select value={which} onChange={e => setWhich(e.target.value as typeof which)}>
            <option value='all'>{t('Print all pages')} ({last})</option>
            <option value='current'>{t('Print current page')} ({req.currentPage})</option>
            <option value='range'>{t('Custom print (pages…)')}</option>
          </select>
          {which === 'range' && <input className={'pd-range' + (rangeOk ? '' : ' bad')} placeholder={t('e.g. 1-3, 5, 8-')} value={s.pages} onChange={e => set('pages', e.target.value)} />}
          <select value={s.sides} disabled={!duplex} onChange={e => set('sides', e.target.value as PrintSettings['sides'])}>
            <option value='one'>{t('Print one sided')}</option>
            {duplex && <option value='long'>{t('Print on both sides (flip on long edge)')}</option>}
            {duplex && <option value='short'>{t('Print on both sides (flip on short edge)')}</option>}
          </select>
          {s.copies > 1 && <select value={s.collate ? 'c' : 'u'} onChange={e => set('collate', e.target.value === 'c')}>
            <option value='c'>{t('Collated (1,2,3 1,2,3)')}</option><option value='u'>{t('Uncollated (1,1 2,2 3,3)')}</option></select>}
          <select value={s.color ? 'c' : 'g'} disabled={!colour} onChange={e => set('color', e.target.value === 'c')}>
            {colour && <option value='c'>{t('Colour')}</option>}<option value='g'>{t('Black and white')}</option>
          </select>
          <select value={s.landscape === null ? 'doc' : s.landscape ? 'l' : 'p'} onChange={e => set('landscape', e.target.value === 'doc' ? null : e.target.value === 'l')}>
            <option value='doc'>{t('Orientation as the document')}</option><option value='p'>{t('Portrait')}</option><option value='l'>{t('Landscape')}</option>
          </select>
          <select value={s.paper} onChange={e => set('paper', e.target.value)}>
            {(opts.PageSize?.choices.filter(c => !/^Custom/.test(c)) ?? ['A4', 'Letter', 'A5', 'Legal']).map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          {opts.InputSlot && <select value={s.tray} onChange={e => set('tray', e.target.value)}>
            <option value=''>{t('Paper source: automatic')}</option>
            {opts.InputSlot.choices.filter(c => c !== 'auto').map(c => <option key={c} value={c}>{c.replace(/-/g, ' ')}</option>)}
          </select>}
          <select value={s.perSheet} onChange={e => set('perSheet', Number(e.target.value))}>
            {[1, 2, 4, 6, 9, 16].map(n => <option key={n} value={n}>{n === 1 ? t('1 page per sheet') : t('{0} pages per sheet', n)}</option>)}
          </select>
          {opts.cupsPrintQuality && <select value={s.quality} onChange={e => set('quality', e.target.value)}>
            <option value=''>{t('Quality: as the printer')}</option>
            {opts.cupsPrintQuality.choices.map(c => <option key={c} value={c}>{t(c)}</option>)}
          </select>}
          <label className='pd-check'><input type='checkbox' checked={s.fit} onChange={e => set('fit', e.target.checked)} /> {t('Scale to fit the paper')}</label>
          <label className='pd-check'><input type='checkbox' checked={s.reverse} onChange={e => set('reverse', e.target.checked)} /> {t('Last page first')}</label>
          <div className='pd-sum'>{list.length * s.copies === 1 ? t('1 page') : t('{0} pages', list.length * s.copies)}, {sheets === 1 ? t('1 sheet of paper') : t('{0} sheets of paper', sheets)}</div>
        </div>
        <div className='pd-preview'>
          {sheetsShown.map((sheet, i) => (
            <div key={i} className={'pd-sheet' + (s.landscape ? ' land' : '')} style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
              {sheet.map(n => <Thumb key={n} doc={doc} index={n - 1} width={(s.landscape ? 300 : 210) / cols - 6} grey={!s.color} />)}
              {s.sides !== 'one' && <span className='pd-side-tag'>{i % 2 ? t('back') : t('front')}</span>}
            </div>
          ))}
          {list.length > sheetsShown.length * per && <div className='pd-more'>{t('… and {0} more pages', list.length - sheetsShown.length * per)}</div>}
        </div>
      </div>
      <div className='dlg-buttons'>
        <button type='button' disabled={!rangeOk || !s.printer} onClick={send}>{t('Print')}</button>
        <button type='button' onClick={() => close(null)}>{t('Cancel')}</button>
      </div>
    </div>
  )
}

export function printDialog(req: PrintRequest): Promise<PrintSettings | null> {
  return openDialog<PrintSettings>(close => <Dialog req={req} close={close} />)
}
