// The PDF side panel (MainWindow._pdf_side_panel): the last compile's PDF
// from the store, at the status bar's zoom, or fitting the panel's width.
import { pdfToCode, pdfToVisual } from '../app/syncNav'
import { useCompileUi } from '../app/compile'
import { useApp } from '../app/store'
import { PdfView, type ShowIn } from './PdfView'

// MainWindow._nav_pdf_to_formatted / _nav_pdf_to_latex: the word under
// the pointer, at its place in the other view (app/syncNav.ts).
export const showInFromPdf: ShowIn = (target, hit) => {
  void (target === 'visual' ? pdfToVisual(hit) : pdfToCode(hit))
}

export function PdfPanel({ zoom, fit = false }: { zoom: number; pageW?: number; pageH?: number; fit?: boolean }) {
  const pdf = useApp(s => s.compile.pdf)
  const message = useCompileUi(u => u.message)
  return <PdfView pdf={pdf} message={pdf ? null : message} zoom={zoom} fit={fit} onShowIn={showInFromPdf} primary />
}
