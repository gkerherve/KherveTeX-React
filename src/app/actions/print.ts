// File ▸ Print and Print preview: MainWindow._pdf_for_printing, _print and
// _print_preview over printing.py. What prints is the typeset PDF, never
// the Visual tab, compiled afresh in full (the live preview may skip
// images or cover only the compile range); a project prints its last
// whole-project compile.
//
// On macOS and Linux the desktop app prints itself: kTeX's Print window
// (ui/dialogs/PrintDialog.tsx) lists the printers CUPS knows and what each
// can do (two-sided, colour, paper, trays...) and sends the PDF with `lp`
// (core/printing.ts). On Windows the web view's own print window does it
// (it offers the printer, two-sided, colour, copies and pages); in a
// browser the browser prints. No printer found: the PDF opens in the PDF
// viewer, to print from there.
import { basename, join } from '../../core/paths'
import { isTauri, platform } from '../../platform'
import { critical, information } from '../../platform/MessageBox'
import { showPrintPreview } from '../../ui/dialogs/PrintPreview'
import { registerActions } from '../actions'
import { buildDir, compileUi, fullCompile } from '../compile'
import { appStore } from '../store'
import { editor } from '../../editor/controller'
import { setSetting, setting } from '../../platform/settings'
import { jobId, lpArgs, paperFor, parseOptions, parsePrinters, printerLabel, type Printer, type PrinterOption, type PrintSettings } from '../../core/printing'
import { printDialog } from '../../ui/dialogs/PrintDialog'
import { t } from '../../i18n/index.ts'

let statusTimer: ReturnType<typeof setTimeout> | null = null
function showMessage(msg: string, ms = 0): void {
  appStore().set({ status: msg })
  if (statusTimer) clearTimeout(statusTimer)
  statusTimer = ms ? setTimeout(() => { if (appStore().get().status === msg) appStore().set({ status: '' }) }, ms) : null
}

// "<name>.pdf" — the preview's title and the print job carry it.
export function printName(path: string | null): string {
  return path ? basename(path).split('.')[0] : 'document'
}

export async function pdfForPrinting(): Promise<string | null> {
  const s = appStore().get()
  if (s.project !== null) {
    const last = compileUi().pdfPath
    if (last && s.compile.ok && await platform().exists(last)) return last
    await information('Print', 'Compile the project first (Compiler > Compile PDF), then print.')
    return null
  }
  showMessage('Preparing the pages to print…')
  let result
  try {
    result = await fullCompile(t('print'))
  } finally {
    showMessage('')
  }
  if (result === null) return null
  if (!result.ok || result.pdfPath === null) {
    await critical('Compile failed', result.error || 'Unknown error')
    return null
  }
  const named = join(join(await buildDir(), 'print'), `${printName(s.path)}.pdf`)
  if (named !== result.pdfPath) {
    await platform().writeFile(named, await platform().readFile(result.pdfPath))
  }
  return named
}

// The browser's own print of the PDF, from a hidden frame.
function printInFrame(bytes: Uint8Array): void {
  const url = URL.createObjectURL(new Blob([bytes.slice().buffer], { type: 'application/pdf' }))
  const frame = document.createElement('iframe')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  frame.src = url
  frame.onload = () => {
    try { frame.contentWindow?.print() } catch { window.open(url, '_blank') }
    setTimeout(() => { frame.remove(); URL.revokeObjectURL(url) }, 60_000)
  }
  document.body.appendChild(frame)
}

const isWindows = () => /Windows/i.test(navigator.userAgent)

// The printers CUPS knows, or null when there is no CUPS (Windows, or a
// system without lpstat).
async function cupsPrinters(): Promise<Printer[] | null> {
  try {
    const r = await platform().run('lpstat', ['-p', '-d'], { timeoutSecs: 10 })
    if (r.error || r.code === null) return null
    return parsePrinters(r.stdout)
  } catch { return null }
}

async function cupsOptions(printer: string): Promise<Record<string, PrinterOption>> {
  try {
    const r = await platform().run('lpoptions', ['-p', printer, '-l'], { timeoutSecs: 10 })
    return r.code === 0 ? parseOptions(r.stdout) : {}
  } catch { return {} }
}

// kTeX's Print window, then lp. True when it handled the printing (sent,
// or cancelled); false when there is no printer to talk to.
async function printWithCups(pdf: string): Promise<boolean> {
  const printers = await cupsPrinters()
  if (!printers?.length) return false
  const bytes = await platform().readFile(pdf)
  const { loadPdf } = await import('../../preview/pdfjs')
  const { doc, destroy } = await loadPdf(bytes)
  try {
    const meta = appStore().get().doc?.meta
    const saved = setting('print_settings', null as Partial<PrintSettings> | null) ?? {}
    const printer = printers.some(p => p.name === saved.printer) ? saved.printer! : printers[0].name
    const initial: PrintSettings = {
      printer, copies: 1, collate: true, pages: '', sides: 'one', color: true, paper: paperFor(meta?.page_size), tray: '', quality: '',
      landscape: null, perSheet: 1, fit: false, reverse: false, ...saved, title: printName(appStore().get().path),
    }
    initial.printer = printer
    const at = editor()?.pageInfo()?.at ?? 1
    const s = await printDialog({ doc, printers, options: cupsOptions, initial, currentPage: Math.min(at, doc.numPages) })
    if (!s) return true
    // Remembered for next time (not the pages, nor the copies).
    setSetting('print_settings', { ...s, pages: '', copies: 1, title: '' })
    const r = await platform().run('lp', lpArgs(pdf, s, doc.numPages, await cupsOptions(s.printer)), { timeoutSecs: 60 })
    if (r.code === 0) showMessage(t('Sent to {0}{1}', printerLabel(s.printer), jobId(r.stdout) ? ` (${jobId(r.stdout)})` : ''), 6000)
    else await critical(t('Print'), t('The printer did not take the job: {0}', (r.stderr || r.error || '').trim() || String(r.code)))
    return true
  } finally {
    destroy()
  }
}

export async function printPdf(pdf: string): Promise<void> {
  if (isTauri() && !isWindows() && await printWithCups(pdf)) return
  if (isTauri() && isWindows()) {
    // WebView2's print window: printer, two-sided, colour, copies, pages.
    printInFrame(await platform().readFile(pdf))
    return
  }
  if (isTauri()) {
    await platform().openPath(pdf)
    showMessage(`Opened ${basename(pdf)} in the PDF viewer — print it from there`, 6000)
    return
  }
  printInFrame(await platform().readFile(pdf))
  showMessage(`Sent ${basename(pdf)} to the printer`, 4000)
}

async function print(): Promise<void> {
  const pdf = await pdfForPrinting()
  if (pdf !== null) await printPdf(pdf)
}

async function printPreview(): Promise<void> {
  const pdf = await pdfForPrinting()
  if (pdf === null) return
  const stem = basename(pdf).replace(/\.pdf$/i, '')
  await showPrintPreview(await platform().readFile(pdf), t('Print Preview — {0}', stem), () => { void printPdf(pdf) })
}

registerActions({
  print: () => print(),
  print_preview: () => printPreview(),
})
