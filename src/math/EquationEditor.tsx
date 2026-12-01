// The structured WYSIWYG equation editor — EquationEditorDialog of
// khervedoc/equation_editor.py. The equation is edited as typeset math
// (fractions, scripts, roots, matrices ...) in MathEditWidget; the LaTeX is
// generated from the tree and only shown on request.
import { useEffect, useMemo, useRef, useState } from 'react'
import * as mb from './mathbox.ts'
import { EQUATION_GROUPS } from './equations.ts'
import { SYMBOL_GROUPS, isTextModeSymbol } from './symbols.ts'
import { CATEGORY_FACES, SYMBOL_TABS, niceName, symbolInsertLatex, templateName } from './editorData.ts'
import { MathEditWidget, type MathEditHandle } from './MathEditWidget.tsx'
import { LatexEdit, type LatexEditHandle } from './LatexEdit.tsx'
import { renderPixmap, svgFit } from './icons.ts'
import { MATH_FAMILY } from './fontData.ts'
import { takeLabel } from './label'
import { N_, t } from '../i18n'
import './math.css'

export interface EquationResult {
  latex: string
  display: boolean
  numbered: boolean
  // The label to \\ref it by (numbered display equations), or null.
  label: string | null
}

export interface EquationEditorProps {
  initialLatex?: string
  // null: shown for a new equation, hidden when re-editing one (whose
  // inline/display layout is already decided).
  showLayout?: boolean | null
  display?: boolean
  numbered?: boolean
  label?: string | null
  // Re-editing a display equation: its Label box shown though the layout
  // choices are not.
  labelBox?: boolean
  close: (r: EquationResult | null) => void
}

const CANVAS_HINT = N_('Type to build the equation  ·  /  fraction  ·  ^  superscript  ·  _  subscript  ·  \\  commands (e.g. \\alpha)  ·  Tab  next slot  ·  Ctrl + / −  zoom')

const pyLen = (s: string): number => Array.from(s).length

export function EquationEditor({ initialLatex = '', showLayout = null, display = true, numbered = true, label = null, labelBox = false, close }: EquationEditorProps) {
  // A \\label inside the LaTeX goes to the Label box, not the formula.
  const [initial, labelInside] = labelBox ? takeLabel(initialLatex.trim()) : [initialLatex.trim(), null]
  const math = useRef<MathEditHandle>(null)
  const edit = useRef<LatexEditHandle>(null)
  const dirty = useRef(false)
  const syncing = useRef(false)
  const [tab, setTab] = useState(0)
  const [cat, setCat] = useState(0)
  const [symTab, setSymTab] = useState(0)
  const [showSource, setShowSource] = useState(false)
  const [isDisplay, setIsDisplay] = useState(display)
  const [isNumbered, setIsNumbered] = useState(numbered)
  const [labelText, setLabelText] = useState(label ?? labelInside ?? '')
  const [hint, setHint] = useState('')
  const layoutShown = showLayout === null ? !initial : showLayout

  const updateSlotHint = () => {
    const ed = math.current?.editor
    const n = ed ? mb.countEmpty(ed.root) : 0
    setHint(!n ? '' : n === 1 ? t('{0} empty slot — press Tab to jump between them', n)
      : t('{0} empty slots — press Tab to jump between them', n))
  }

  useEffect(() => {
    const m = math.current!
    m.setDisplay(display)
    if (initial) {
      syncing.current = true
      m.setLatex(initial)
      edit.current!.setText(m.latex(mb.PLACEHOLDER))
      syncing.current = false
      const ed = m.editor
      if (mb.countEmpty(ed.root)) {
        ed.setCursor(ed.root, 0)
        ed.nextSlot()
        m.refresh()
      }
      edit.current!.jumpPlaceholder(true)
    }
    updateSlotHint()
    m.focus()
    // Mount-only: the dialog is seeded once, like the Qt constructor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onMathChanged = () => {
    dirty.current = true
    if (!syncing.current) {
      syncing.current = true
      edit.current?.setText(math.current!.latex(mb.PLACEHOLDER))
      syncing.current = false
    }
    updateSlotHint()
  }

  const onSourceChanged = (text: string) => {
    if (syncing.current) return
    dirty.current = true
    syncing.current = true
    math.current?.setLatex(text)
    syncing.current = false
    updateSlotHint()
  }

  const insertTemplate = (latex: string) => {
    math.current?.insertLatex(mb.normalizeTemplate(latex))
    math.current?.focus()
  }

  const latex = (): string => (dirty.current ? math.current!.latex().trim() : initial)
  const accept = () => {
    const [clean, typed] = takeLabel(latex())
    const lab = labelText.trim().replace(/[\s{}]/g, '') || typed
    const numberedOut = isDisplay && isNumbered
    close({ latex: clean, display: isDisplay, numbered: numberedOut, label: numberedOut || labelBox ? lab : null })
  }

  const onKeyDown = (ev: React.KeyboardEvent) => {
    // The default button: Enter the canvas did not use inserts.
    const el = ev.target as HTMLElement
    if (ev.key === 'Enter' && !ev.defaultPrevented
      && (el.classList.contains('mathedit-input') || !['TEXTAREA', 'BUTTON'].includes(el.tagName))) {
      ev.preventDefault()
      accept()
    }
  }

  return (
    <div className="dlg eqed" role="dialog" aria-label={t('Equation editor')} onKeyDown={onKeyDown}>
      <div className="dlg-title">{t('Equation editor')}</div>
      <div className="eqed-ribbon">
        <div className="eqed-tabs">
          {[N_('Structures'), N_('Symbols')].map((name, i) => (
            <button key={name} className={'eqed-tab' + (tab === i ? ' sel' : '')} onClick={() => setTab(i)}>{t(name)}</button>
          ))}
        </div>
        {tab === 0 ? <Structures cat={cat} setCat={setCat} insert={insertTemplate} />
          : <Symbols tab={symTab} setTab={setSymTab} insert={insertTemplate} />}
      </div>
      <div className="eqed-body">
        <div className="eqed-canvas">
          <div className="eqed-scroll">
            <MathEditWidget ref={math} onChange={onMathChanged} />
          </div>
          <div className="eqed-hint">{t(CANVAS_HINT)}</div>
        </div>
        <div className="eqed-source" hidden={!showSource}>
          <div className="eqed-hint eqed-hint-left">{t('LaTeX — edit here to change the equation')}</div>
          <LatexEdit ref={edit} className="eqed-latex" placeholder={mb.PLACEHOLDER} onChange={onSourceChanged} />
        </div>
        <div className="eqed-bar">
          <button className={'eqed-toggle' + (showSource ? ' sel' : '')} aria-pressed={showSource}
            onClick={() => setShowSource(s => !s)}>{showSource ? t('Hide LaTeX') : t('Show LaTeX')}</button>
          {layoutShown && (
            <label title={t('Checked: a display equation on its own line.') + '\n' + t('Unchecked: inline math inside the current paragraph.')}>
              <input type="checkbox" checked={isDisplay}
                onChange={e => { setIsDisplay(e.target.checked); math.current?.setDisplay(e.target.checked) }} />
              {t('Display on its own line')}
            </label>
          )}
          {layoutShown && (
            <label title={t('Give the display equation a number, e.g. (1).')} className={isDisplay ? '' : 'disabled'}>
              <input type="checkbox" checked={isNumbered} disabled={!isDisplay}
                onChange={e => setIsNumbered(e.target.checked)} />
              {t('Numbered')}
            </label>
          )}
          {((layoutShown && isDisplay && isNumbered) || labelBox) && (
            <label title={t('The name to refer to this equation by (References ▸ Cross-reference).')} className="eqed-label">
              {t('Label:')}
              <input type="text" value={labelText} placeholder="eq:my-equation" spellCheck={false}
                onChange={e => setLabelText(e.target.value)} />
            </label>
          )}
          <span className="eqed-slothint">{hint}</span>
          <span className="eqed-stretch" />
          <button className="eqed-btn" onClick={() => close(null)}>{t('Cancel')}</button>
          <button className="eqed-btn primary" onClick={accept}>{t('Insert')}</button>
        </div>
      </div>
    </div>
  )
}

function Structures({ cat, setCat, insert }: { cat: number; setCat: (i: number) => void; insert: (l: string) => void }) {
  return (
    <div className="eqed-page">
      <div className="eqed-strip">
        {EQUATION_GROUPS.map(([groupName], idx) => {
          const [label, sample] = CATEGORY_FACES[idx] ?? [groupName, '']
          const icon = sample ? svgFit(renderPixmap(sample, 15), 34, 26) : null
          return (
            <button key={groupName} className={'eqed-cat' + (cat === idx ? ' sel' : '')} title={t(groupName)}
              aria-pressed={cat === idx} onClick={() => setCat(idx)}>
              {icon && <span className="eqed-icon" dangerouslySetInnerHTML={{ __html: icon.svg }} />}
              <span>{t(label)}</span>
            </button>
          )
        })}
      </div>
      <div className="eqed-stack eqed-stack-tpl">
        <div className="eqed-flow">
          {EQUATION_GROUPS[cat]![1].map(([latex, preview]) => <TemplateButton key={latex} latex={latex} preview={preview} insert={insert} />)}
        </div>
      </div>
    </div>
  )
}

function TemplateButton({ latex, preview, insert }: { latex: string; preview: string; insert: (l: string) => void }) {
  const icon = useMemo(() => {
    const img = renderPixmap(mb.normalizeTemplate(latex), 17, true)
    let w = img.width
    let h = img.height
    if (w > 150 || h > 84) {
      const s = Math.min(150 / w, 84 / h)
      w *= s
      h *= s
    }
    return { ...svgFit(img, Math.trunc(w), Math.trunc(h)), bw: Math.max(Math.trunc(w) + 18, 52), bh: Math.max(Math.trunc(h) + 12, 44) }
  }, [latex])
  return (
    <button className="eqed-tpl" title={t(templateName(latex, preview))} style={{ width: icon.bw, height: icon.bh }}
      onClick={() => insert(latex)}>
      <span className="eqed-icon" dangerouslySetInnerHTML={{ __html: icon.svg }} />
    </button>
  )
}

const SYMBOL_PALETTE = SYMBOL_GROUPS.filter(([name]) => name !== 'KherveTeX')

function Symbols({ tab, setTab, insert }: { tab: number; setTab: (i: number) => void; insert: (l: string) => void }) {
  const items = SYMBOL_PALETTE[tab]![1]
  return (
    <div className="eqed-page">
      <div className="eqed-strip">
        {SYMBOL_PALETTE.map(([gname], idx) => {
          const [label, glyph] = SYMBOL_TABS[idx] ?? [gname, '']
          return (
            <button key={gname} className={'eqed-cat eqed-symtab' + (tab === idx ? ' sel' : '')} title={t(gname)}
              aria-pressed={tab === idx} onClick={() => setTab(idx)}>{`${glyph}  ${t(label)}`}</button>
          )
        })}
      </div>
      <div className="eqed-stack eqed-stack-sym">
        <div className="eqed-symgrid">
          {items.map(([latex, glyphTxt]) => {
            if (isTextModeSymbol(latex)) return null
            const ins = symbolInsertLatex(latex)
            const asText = pyLen(glyphTxt) <= 2 && !latex.includes('{')
            const icon = asText ? null : svgFit(renderPixmap(ins, 15), 28, 24)
            return (
              <button key={latex} className="eqed-sym" title={t(niceName(latex))} style={{ fontFamily: `"${MATH_FAMILY}"` }}
                onClick={() => insert(ins)}>
                {icon ? <span className="eqed-icon" dangerouslySetInnerHTML={{ __html: icon.svg }} /> : glyphTxt}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
