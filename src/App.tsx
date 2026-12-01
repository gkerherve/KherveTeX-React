// The main window: menu bar, ribbon, the grey desk with the A4 page card,
// the PDF side panel and the status bar, laid out as KherveTeX's
// MainWindow in its default "PDF side panel" mode.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react'
import { OnlineStrip } from './ui/OnlineStrip'
import { t, useLanguage } from './i18n'
import { useCommandState } from './ui/commands'
import { MenuBar } from './ui/MenuBar'
import { TitleBar, titleBarShown } from './ui/TitleBar'
import { useCompileUi } from './app/compile'
import { appStore, isWritingTab, useApp } from './app/store'
import { CodeView } from './codeview/CodeView'
import { EditorPane } from './editor/EditorPane'
import { editor } from './editor/controller'

// The status bar's page counter: the sheet in view, of how many.
const pageInfo = () => editor()?.pageInfo() ?? null
import { pagePx } from './editor/layout'
import { PdfPanel } from './preview/PdfPanel'
import { Ribbon } from './ui/Ribbon'
import type { ContextKind } from './ui/ribbonModel'
import { StatusBar } from './ui/StatusBar'
import { isBetaPage } from './ui/pageBeta'
import { ProjectSidebar } from './ui/ProjectSidebar'
import { SpellingPanel } from './ui/SpellingPanel'
import { ThesaurusWindow } from './ui/ThesaurusWindow'
import { session } from './app/actions/project'
import { TooltipProvider } from './ui/Tooltip'
import { useGlobalShortcuts } from './ui/globalShortcuts'
import { applyNamedTheme, useThemeName } from './app/actions/theme'
import { currentBranch, recentSnapshot, subscribeBranch, subscribeRecent } from './app/actions/file'
import { runAction } from './app/actions'
import { useDocumentsDock } from './app/actions/project'
import { editorApi } from './app/editorApi'
import { PDF_SCROLLED, pdfApi } from './preview/PdfView'
import { REVIEW_COLUMN_PX, REVIEW_EVENT, hasReviewColumn } from './editor/reviewMargin'
import { loadSettings, setting, setSetting } from './platform/settings'
import { PREFS_EVENT } from './app/prefs'
import './App.css'

// A4 at 96 dpi: the PDF panel's page.
const PAGE_W = 794
const subscribeReview = (fn: () => void) => {
  window.addEventListener(REVIEW_EVENT, fn)
  return () => window.removeEventListener(REVIEW_EVENT, fn)
}
// The desk's margin around the page card.
const DESK_PAD = 23
const PDF_PAD = 7


// The page card's own size, before the view's scale: the outer box takes
// the scaled size so the desk scrolls over the page as it is seen.
function useBoxSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => setSize(s => s.w === el.offsetWidth && s.h === el.offsetHeight
      ? s : { w: el.offsetWidth, h: el.offsetHeight })
    const ro = new ResizeObserver(read)
    ro.observe(el)
    read()
    return () => ro.disconnect()
  }, [])
  return [ref, size] as const
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    setWidth(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

export default function App() {
  useLanguage()
  const cmd = useCommandState()
  const [context, setContext] = useState<ContextKind | null>(null)
  const dark = useThemeName() === 'Dark'
  useGlobalShortcuts(cmd)
  const branch = useSyncExternalStore(subscribeBranch, currentBranch)
  const recent = useSyncExternalStore(subscribeRecent, recentSnapshot)
  const [manualZoom, setManualZoom] = useState<number | null>(null)
  const [pdfManualZoom, setPdfManualZoom] = useState<number | null>(null)
  const [pdfWidth, setPdfWidth] = useState(269)
  const [deskRef, deskWidth] = useWidth<HTMLDivElement>()
  const [pdfRef, pdfInner] = useWidth<HTMLDivElement>()
  const [cardRef, card] = useBoxSize<HTMLDivElement>()
  const path = useApp(s => s.path)
  const tab = useApp(s => s.tab)
  // A .tex open as it is: no visual page, its LaTeX in the Code tab.
  const asIs = useApp(s => s.doc.meta.source_tex !== undefined)
  const layout = useApp(s => s.layout)
  const log = useApp(s => s.compile.log)
  const status = useApp(s => s.status)
  const compiling = useApp(s => s.compile.running)
  const compilerText = useCompileUi(u => u.statusText)
  // A project names itself and the open document (_update_title).
  const project = useApp(s => s.project)
  const docsPanel = useDocumentsDock()
  useApp(s => s.projectPath)
  useApp(s => s.chapterIndex)
  const fileName = session.titleText() ?? (path ? path.split(/[\\/]/).pop()! : null)
  // The arrow on the divider folds the PDF away (kept loaded) and opens
  // it again at the width it had. Remembered.
  const [pdfFolded, setPdfFolded] = useState(() => Boolean(setting('pdf_folded', false)))
  useEffect(() => { void loadSettings().then(() => setPdfFolded(Boolean(setting('pdf_folded', false)))) }, [])
  const foldPdf = (on: boolean) => { setPdfFolded(on); setSetting('pdf_folded', on) }
  const showPdf = layout === 'side' && !pdfFolded
  // The visual page is as wide as the document's paper (or its class's).
  const pageW = pagePx(useApp(s => s.doc.meta)).width
  const docClass = useApp(s => s.doc.meta.documentclass)
  const beta = useApp(s => isBetaPage(s.doc.meta.documentclass, s.example))
  const example = useApp(s => s.example)


  const fitWidth = cmd.isChecked('fit_page_width')
  // With comments the page has its comment column beside it, as Word's:
  // the width fitted and scrolled is the page's and the column's.
  const review = useSyncExternalStore(subscribeReview, hasReviewColumn)
  const reviewW = review ? REVIEW_COLUMN_PX : 0
  const fitZoom = deskWidth > 0
    ? Math.max(25, (deskWidth - 2 * DESK_PAD) / (pageW + reviewW) * 100) : 100
  // Fitting until a zoom of its own is set (fit turned off keeps the
  // width it fitted, below).
  const zoom = manualZoom ?? fitZoom
  const pdfFitZoom = pdfInner > 0
    ? Math.max(25, (pdfInner - 2 * PDF_PAD) / PAGE_W * 100) : 100
  const pdfZoom = pdfManualZoom ?? pdfFitZoom

  // _toggle_fit_page_width: one command fits the page and the PDF. Turned
  // on, both follow the width; turned off, both keep the zoom they show.
  const shown = useRef({ zoom, pdfZoom })
  shown.current = { zoom, pdfZoom }
  useEffect(() => {
    if (fitWidth) {
      setManualZoom(null)
      setPdfManualZoom(null)
    } else {
      setManualZoom(z => z ?? Math.round(shown.current.zoom))
      setPdfManualZoom(z => z ?? Math.round(shown.current.pdfZoom))
    }
  }, [fitWidth])
  // The PDF follows the text: scrolling the page view scrolls the PDF to
  // the page (and the height on it) the middle of the view shows.
  const [follow, setFollow] = useState(() => setting('pdf_follows_text', true))
  // The window renders before the settings are read.
  useEffect(() => { void loadSettings().then(() => setFollow(setting('pdf_follows_text', true))) }, [])
  // Preferences ▸ General changes it too.
  useEffect(() => {
    const on = () => setFollow(setting('pdf_follows_text', true))
    window.addEventListener(PREFS_EVENT, on)
    return () => window.removeEventListener(PREFS_EVENT, on)
  }, [])
  // Scroll events come once a frame; the work is two reads and a write.
  // Each side follows the other: the one moved for the other ignores its
  // own scroll events for a moment, so they do not chase each other.
  const quietUntil = useRef({ desk: 0, pdf: 0 })
  const syncPdf = () => {
    const desk = deskRef.current
    if (!follow || !showPdf || !desk || performance.now() < quietUntil.current.desk) return
    const r = desk.getBoundingClientRect()
    const spot = editorApi()?.pdfSpotAt?.(r.top + r.height / 2)
    if (spot) {
      quietUntil.current.pdf = performance.now() + 200
      pdfApi()?.showSpot(spot.page, spot.frac)
    }
  }
  // Scrolling the PDF scrolls the page view to the same place.
  useEffect(() => {
    const on = () => {
      const desk = deskRef.current
      if (!follow || !showPdf || !desk || performance.now() < quietUntil.current.pdf) return
      const spot = pdfApi()?.spotAtMiddle()
      if (!spot) return
      const y = editorApi()?.spotClientY?.(spot.page, spot.frac)
      if (y === null || y === undefined) return
      const r = desk.getBoundingClientRect()
      quietUntil.current.desk = performance.now() + 200
      desk.scrollTop += y - (r.top + r.height / 2)
    }
    window.addEventListener(PDF_SCROLLED, on)
    return () => window.removeEventListener(PDF_SCROLLED, on)
  }, [follow, showPdf])
  const toggleFollow = () => {
    const on = !follow
    setFollow(on)
    setSetting('pdf_follows_text', on)
  }
  // Turned on, it catches up at once.
  useEffect(() => { if (follow) syncPdf() }, [follow])
  // _on_zoom_slider_changed / _nudge_zoom: zooming by hand ends fitting.
  const endFit = () => {
    if (!fitWidth) return
    cmd.setChecked('fit_page_width', false)
    setSetting('fit_page_width', false)
  }
  const zoomBy = (z: number) => { endFit(); setManualZoom(z) }
  const pdfZoomBy = (z: number) => { endFit(); setPdfManualZoom(z) }

  // Ctrl or Cmd with the mouse wheel (or a trackpad's pinch) zooms what is
  // under the mouse: the page, or the PDF. The spot under the mouse stays
  // where it is, as in a browser.
  const zoomers = useRef({ zoomBy, pdfZoomBy })
  zoomers.current = { zoomBy, pdfZoomBy }
  useEffect(() => {
    const scrollerIn = (from: HTMLElement | null, top: HTMLElement): HTMLElement => {
      for (let el = from; el && el !== top.parentElement; el = el.parentElement) {
        const o = getComputedStyle(el).overflowY
        if ((o === 'auto' || o === 'scroll') && el.scrollHeight > el.clientHeight) return el
      }
      return top
    }
    const bind = (el: HTMLElement | null, pdf: boolean) => {
      if (!el) return () => {}
      const on = (e: WheelEvent) => {
        if (!e.ctrlKey && !e.metaKey) return
        e.preventDefault()
        const was = pdf ? shown.current.pdfZoom : shown.current.zoom
        const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY
        const next = Math.min(pdf ? 400 : 300, Math.max(25, was * Math.exp(-dy * 0.0015)))
        if (Math.abs(next - was) < 0.01) return
        const sc = pdf ? scrollerIn(e.target as HTMLElement, el) : el
        const r = sc.getBoundingClientRect()
        const x = e.clientX - r.left, y = e.clientY - r.top, k = next / was
        const sx = sc.scrollLeft, sy = sc.scrollTop
        if (pdf) zoomers.current.pdfZoomBy(next)
        else zoomers.current.zoomBy(next)
        requestAnimationFrame(() => requestAnimationFrame(() => {
          sc.scrollTop = (sy + y) * k - y
          sc.scrollLeft = (sx + x) * k - x
        }))
      }
      el.addEventListener('wheel', on, { passive: false })
      return () => el.removeEventListener('wheel', on)
    }
    const offDesk = bind(deskRef.current, false)
    const offPdf = bind(pdfRef.current, true)
    return () => { offDesk(); offPdf() }
  }, [layout, pdfFolded, tab])

  const dragSplitter = (e: PointerEvent<HTMLDivElement>) => {
    const startX = e.clientX
    const start = pdfWidth
    const move = (ev: globalThis.PointerEvent) =>
      setPdfWidth(Math.min(900, Math.max(120, start - (ev.clientX - startX))))
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  return (
    <TooltipProvider>
      <div className='window'>
        {titleBarShown() && <TitleBar />}
        <MenuBar cmd={cmd} />
        <Ribbon cmd={cmd} context={context} />
        <OnlineStrip />
        <div className='workspace' dir='ltr'>
          <ProjectSidebar />
          <div ref={deskRef} dir='ltr' className={'desk' + (tab === 'continuous' ? ' desk-continuous' : '')} hidden={!isWritingTab(tab) || asIs} onClick={() => setContext(null)}
            onScroll={syncPdf}>
            {beta && tab === 'visual' && (
              <div className='beta-strip' role='note'>
                <span className='beta-tag'>beta</span>
                <span>
                  {t('Page view in beta for {0}: page breaks, headers and footers may differ from the PDF. The PDF is the reference.',
                    example && !isBetaPage(docClass, null) ? `"${t(example)}"` : docClass)}
                </span>
              </div>
            )}
            <div className='desk-inner' style={{ padding: DESK_PAD }}>
              {/* The zoom scales the laid-out page; it never lays the text out
                  again, so every zoom and window width shows the same lines
                  and the same page breaks (CSS zoom re-flowed the text at
                  each size, and rounding moved line and page breaks). */}
              <div className='page-scale' style={{ width: (card.w + reviewW) * zoom / 100, height: card.h * zoom / 100, '--kt-zoom': zoom / 100 } as React.CSSProperties}>
                <div ref={cardRef} className='page-card' style={{ transform: `scale(${zoom / 100})` }}>
                  <EditorPane onContext={setContext} />
                </div>
              </div>
            </div>
          </div>
          {tab === 'code' && <div className='code-pane' dir='ltr'><CodeView /></div>}
          {isWritingTab(tab) && asIs && (
            <div className='code-pane asis-pane'>
              <div className='asis-card'>
                <h3>{t('This .tex is open as LaTeX, exactly as written')}</h3>
                <p>{t('Edit it in the Code tab: the PDF compiles it unchanged, with the class, styles, bibliography and pictures in its folder, and Save writes it back to the .tex.')}</p>
                <p>{t('To edit it on the page instead, kTeX can import it into the visual editor (a new, untitled document; the .tex itself stays as it is).')}</p>
                <div className='asis-buttons'>
                  <button type='button' className='primary' onClick={() => appStore().set({ tab: 'code' })}>{t('Go to the Code tab')}</button>
                  <button type='button' onClick={() => { void import('./app/actions/file').then(m => m.editAsIsVisually()) }}>{t('Edit it visually instead')}</button>
                </div>
              </div>
            </div>
          )}
          {tab === 'console' && <pre className='console-pane'>{log}</pre>}
          {layout === 'side' && <>
            <div className={'splitter' + (pdfFolded ? ' folded' : '')} onPointerDown={e => { if (!pdfFolded) dragSplitter(e) }}>
              <button type='button' className='splitter-fold' onPointerDown={e => e.stopPropagation()}
                onClick={() => foldPdf(!pdfFolded)}
                title={pdfFolded ? t('Show the PDF') : t('Hide the PDF')} aria-label={pdfFolded ? t('Show the PDF') : t('Hide the PDF')}>
                <svg width='8' height='12' viewBox='0 0 8 12' aria-hidden='true'>
                  <path d={pdfFolded ? 'M6 1 L1.5 6 L6 11' : 'M2 1 L6.5 6 L2 11'} fill='none' stroke='currentColor' strokeWidth='1.6' />
                </svg>
              </button>
            </div>
            <div ref={pdfRef} dir='ltr' className='pdf-panel' style={{ width: pdfWidth }} hidden={pdfFolded}>
              <PdfPanel zoom={pdfZoom} fit={fitWidth && pdfManualZoom === null} />
            </div>
          </>}
          <SpellingPanel />
          <ThesaurusWindow />
        </div>
        <StatusBar fileName={fileName} dark={dark} onToggleTheme={() => applyNamedTheme(dark ? 'Light' : 'Dark')}
          dir={session.titleText() === null && path ? path.replace(/[\\/][^\\/]*$/, '') : null}
          branch={session.titleText() === null ? branch : ''} compiling={compiling}
          zoom={Math.round(zoom)} onZoom={zoomBy}
          pdfZoom={Math.round(pdfZoom)} onPdfZoom={pdfZoomBy}
          // _pdf_fit_width_btn: the same Fit page width as View > Zoom.
          pdfFitWidth={fitWidth} onPdfFitWidth={() => cmd.trigger('fit_page_width')}
          pdfFollow={follow} onPdfFollow={toggleFollow}
          showPdfZoom compiler={compilerText} message={status}
          recent={recent} onOpenRecent={p => { void runAction('open_recent', p) }}
          pages={pageInfo}
          docsPanel={docsPanel} onDocsPanel={project ? () => cmd.trigger('documents_dock') : undefined} />
      </div>
    </TooltipProvider>
  )
}
