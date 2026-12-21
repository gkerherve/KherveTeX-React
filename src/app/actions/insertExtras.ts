// Insert ▸ Date & Time (ISO 8601 dates and timestamps at the caret),
// Science ▸ NMR Nuclei (a table of spins, abundances, magnetogyric ratios
// and receptivities) and Data Plot ▸ Import from File.
import { inlineRaw, table, text } from '../../core/model.ts'
import { ALL_COLUMNS, COMMON_NUCLEI, nmrCaption, nmrTableRows, pickNuclei, type NmrColumns } from '../../core/nmr.ts'
import { importPlotText } from '../../core/plotImport.ts'
import { ISO_DATE_FIELD, isoDate, isoDateTime, isoTimestamp } from '../../core/dateFormat.ts'
import type { PlotData } from '../../core/science.ts'
import { editor } from '../../editor/controller.ts'
import * as W from '../../editor/widgetCommands.ts'
import { platform } from '../../platform/index.ts'
import { formDialog } from '../../ui/dialogs/EditorDialogs.tsx'
import { registerActions, type Handler } from '../actions.ts'
import { editorApi } from '../editorApi.ts'
import { appStore } from '../store.ts'
import { t } from '../../i18n/index.ts'

const status = (s: string) => appStore().set({ status: s })
const put = (s: string) => { editorApi()?.insertInline(text(s)); editorApi()?.focus() }

const COLUMN_SETS: Record<string, NmrColumns> = {
  'All columns': ALL_COLUMNS,
  'Spin, abundance, γ, frequency': { spin: true, abundance: true, gamma: true, freq: true, rH: false, rC: false },
  'Spin, abundance, γ': { spin: true, abundance: true, gamma: true, freq: false, rH: false, rC: false },
  'Spin, abundance, receptivity': { spin: true, abundance: true, gamma: false, freq: false, rH: true, rC: true },
}

async function insertNmrTable(): Promise<void> {
  const r = await formDialog(t('NMR nuclei'), [
    { key: 'nuclei', label: t('Nuclei:'), value: COMMON_NUCLEI,
      help: t('e.g. 1H, 13C, 15N, 31P; an element alone (Pt) gives all its isotopes; "all" gives the 65 nuclei.') },
    { key: 'field', label: t('Spectrometer ¹H frequency (MHz):'), value: '400', type: 'number',
      help: t('For the Larmor frequency column: 400 MHz is 9.4 T, 500 MHz 11.7 T, 600 MHz 14.1 T.') },
    { key: 'cols', label: t('Columns:'), value: 'All columns', type: 'select', options: Object.keys(COLUMN_SETS) },
  ], t('Insert'))
  if (!r) return
  const { nuclei, unknown } = pickNuclei(r.nuclei)
  if (!nuclei.length) { status(t('No NMR nucleus in "{0}".', r.nuclei)); return }
  const field = parseFloat(r.field.replace(',', '.'))
  const cols = COLUMN_SETS[r.cols] ?? ALL_COLUMNS
  const mhz = Number.isFinite(field) && field > 0 ? field : 400
  const rows = nmrTableRows(nuclei, mhz, cols)
  editorApi()?.insertBlock(table({
    rows, caption: nmrCaption(cols, mhz), header: true, repeat_header: true, style: 'booktabs',
    alignment: 'l' + 'c'.repeat(rows[0].length - 1), 
  }))
  status(unknown.length ? t('Not in the table: {0}.', unknown.join(', '))
    : t('NMR data from the IUPAC recommendations (Harris et al., Pure Appl. Chem. 73, 1795, 2001).'))
}

async function importPlotFile(): Promise<void> {
  const ed = editor()
  const s = ed?.view.state
  const w = s && W.currentWidget(s)
  if (!ed || !w || w.widget.kind !== 'plot') { status(t('Click a data plot first.')); return }
  const picked = await platform().openFileDialog({ title: t('Import data'),
    filters: [{ name: t('Data files'), extensions: ['csv', 'txt', 'dat', 'tsv', 'xy', 'prn', 'asc'] }, { name: t('All files'), extensions: [] }] })
  if (!picked?.length) return
  let raw: string
  try { raw = await platform().readText(picked[0]) } catch (e) { status(t('Could not read the file: {0}', e instanceof Error ? e.message : String(e))); return }
  const imp = importPlotText(raw)
  if (!imp.points) { status(t('No columns of numbers in that file (x, y on each line, separated by commas, tabs, semicolons or spaces).')); return }
  ed.run(W.updateWidget<'plot'>((x: PlotData) => {
    x.data = imp.data
    if (imp.names.length >= 2) {
      x.xlabel = imp.names[0]
      if (imp.names.length === 2) x.ylabel = imp.names[1]
    }
  }))
  ed.syncToolbar()
  const curves = imp.data.split('\n').slice(imp.names.length ? 1 : 0, 2)[0]?.split(',').length - 1
  status(t('Imported {0} points, {1} curve(s).', String(imp.points), String(curves))
    + (imp.thinned > 1 ? ' ' + t('The file was long: every {0}th row kept.', String(imp.thinned)) : ''))
}

const actions: Record<string, Handler> = {
  ins_datetime: () => put(isoDate(new Date())),
  ins_date_iso: () => put(isoDate(new Date())),
  ins_datetime_iso: () => put(isoDateTime(new Date())),
  ins_timestamp_iso: () => put(isoTimestamp(new Date())),
  ins_date_long: () => put(new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })),
  ins_date_field: () => { editorApi()?.insertInline(inlineRaw(ISO_DATE_FIELD)); editorApi()?.focus() },
  sci_nmr: insertNmrTable,
  plot_import: importPlotFile,
}

registerActions(actions)
