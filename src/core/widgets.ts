// Insert ▸ Illustrations' drawn elements: checklist, progress bars,
// timeline, QR code and code listing. Each is an ordinary RawLatex block
// whose first line is "% kTeX <kind> {settings as JSON}", then the LaTeX
// made from those settings. The .ktex format is unchanged (the Python app
// sees raw LaTeX), the editor draws the element from the settings, and its
// contextual tab rewrites the block when an option changes.
//
// Pure: no DOM. The packages each element needs come from widgetPreamble.

import {
  chartDrawing, drawnLatex, ganttDrawing, gaugeDrawing, MORE_DEFAULTS, pullQuoteLatex, ratingDrawing, sidebarLatex, stepsLatex,
  type ChartData, type GanttData, type GaugeData, type PullQuoteData, type RatingData, type SidebarData, type StepsData,
} from './widgetsMore.ts'

import {
  algorithmLatex, bohrDrawing, circuitLatex, elementTilesDrawing, feynmanLatex, hazardLatex, moLatex, notebookLatex, notebookRefs, plotDrawing,
  schemeLatex, SCIENCE_DEFAULTS, scienceDrawn, type AlgorithmData, type BohrData, type CircuitData, type ElementTileData, type FeynmanData,
  type HazardData, type MoData, type NotebookData, type PlotData, type SchemeData,
} from './science.ts'

import {
  riskDrawing, signsDrawing, forcesDrawing, opticsDrawing, waveDrawing, levelsDrawing, functionDrawing, numberLineDrawing, vennDrawing, triangleDrawing, statsDrawing, unitCircleDrawing, SCIENCE2_DEFAULTS,
  type RiskData, type SignsData, type ForcesData, type OpticsData, type WaveData, type LevelsData, type FunctionData, type NumberLineData, type VennData, type TriangleData, type StatsData, type UnitCircleData,
} from './science2.ts'
import { geometryDrawing, GEOMETRY_DEFAULT, type GeometryData } from './geometry.ts'
import { OFFICE_DEFAULTS, OFFICE_KINDS, OFFICE_NAMES, officeDefs, officeLatex, officePackages, officeRender as officeRenderFor, type OfficeData, type OfficeKind } from './office.ts'

export type WidgetKind = 'checklist' | 'progress' | 'timeline' | 'qrcode' | 'code'
  | 'pullquote' | 'sidebar' | 'rating' | 'gauge' | 'steps' | 'gantt' | 'chart'
  | 'plot' | 'circuit' | 'feynman' | 'mo' | 'bohr' | 'element' | 'hazard' | 'scheme' | 'algorithm' | 'notebook'
  | 'risk' | 'signs' | 'forces' | 'optics' | 'wave' | 'levels' | 'function' | 'numberline' | 'venn' | 'triangle' | 'stats' | 'unitcircle' | 'geometry'
  | OfficeKind

export const WIDGET_NAMES: Record<WidgetKind, string> = {
  checklist: 'Checklist', progress: 'Progress Bars', timeline: 'Timeline', qrcode: 'QR Code', code: 'Code Listing',
  pullquote: 'Pull Quote', sidebar: 'Sidebar', rating: 'Rating', gauge: 'Gauge', steps: 'Steps', gantt: 'Gantt Chart', chart: 'Chart',
  plot: 'Data Plot', circuit: 'Circuit', feynman: 'Feynman Diagram', mo: 'MO Diagram', bohr: 'Bohr Model', element: 'Element Tiles',
  hazard: 'Hazard Labels', scheme: 'Reaction Scheme', algorithm: 'Algorithm', notebook: 'Lab Notebook',
  risk: 'Risk Matrix', signs: 'Safety Signs', forces: 'Free-body Diagram', optics: 'Ray Diagram', wave: 'Wave', levels: 'Energy Levels', function: 'Function Plot', numberline: 'Number Line', venn: 'Venn Diagram', triangle: 'Triangle', stats: 'Statistics', unitcircle: 'Unit Circle', geometry: 'Geometry',
  ...OFFICE_NAMES,
}

export interface ChecklistData { title: string; items: { text: string; done: boolean }[]; style: 'box' | 'circle'; columns: number; grey_done: boolean; color: string }
export interface ProgressData { items: { label: string; value: number }[]; style: 'rounded' | 'square' | 'thin'; length: 'short' | 'medium' | 'long'; percent: boolean; color: string }
export interface TimelineData { events: { date: string; title: string; text: string }[]; layout: 'vertical' | 'horizontal'; color: string }
export interface QrData { url: string; size: number; align: 'left' | 'center' | 'right'; caption: string; color: string }
export interface CodeData { code: string; language: string; theme: 'light' | 'dark' | 'plain'; numbers: boolean; frame: boolean; title: string }

export type WidgetData = {
  checklist: ChecklistData; progress: ProgressData; timeline: TimelineData; qrcode: QrData; code: CodeData
  pullquote: PullQuoteData; sidebar: SidebarData; rating: RatingData; gauge: GaugeData; steps: StepsData; gantt: GanttData; chart: ChartData
  plot: PlotData; circuit: CircuitData; feynman: FeynmanData; mo: MoData; bohr: BohrData; element: ElementTileData
  hazard: HazardData; scheme: SchemeData; algorithm: AlgorithmData; notebook: NotebookData
  risk: RiskData; signs: SignsData; forces: ForcesData; optics: OpticsData; wave: WaveData; levels: LevelsData; function: FunctionData; numberline: NumberLineData; venn: VennData; triangle: TriangleData; stats: StatsData; unitcircle: UnitCircleData; geometry: GeometryData
} & OfficeData

export interface Widget<K extends WidgetKind = WidgetKind> { kind: K; data: WidgetData[K] }

export const WIDGET_COLORS: [string, string][] = [
  ['1F6FB5', 'Blue'], ['2E7D32', 'Green'], ['00838F', 'Teal'], ['6A1B9A', 'Purple'],
  ['E65100', 'Orange'], ['C62828', 'Red'], ['37474F', 'Slate'], ['000000', 'Black'],
]

// Code listing languages: [shown name, listings' name ('' = none)].
export const CODE_LANGUAGES: [string, string][] = [
  ['Python', 'Python'], ['C', 'C'], ['C++', 'C++'], ['Java', 'Java'], ['JavaScript', 'JavaScript'],
  ['MATLAB', 'Matlab'], ['R', 'R'], ['Bash', 'bash'], ['SQL', 'SQL'], ['HTML', 'HTML'],
  ['LaTeX', '[LaTeX]TeX'], ['Fortran', 'Fortran'], ['Plain text', ''],
]

export const DEFAULTS: WidgetData = {
  checklist: {
    title: 'Before you submit', style: 'box', columns: 1, grey_done: true, color: '1F6FB5',
    items: [{ text: 'Title page and abstract', done: true }, { text: 'Figures numbered and captioned', done: true },
      { text: 'References checked', done: false }, { text: 'Spelling checked', done: false }],
  },
  progress: {
    style: 'rounded', length: 'medium', percent: true, color: '1F6FB5',
    items: [{ label: 'Literature review', value: 100 }, { label: 'Experiments', value: 70 },
      { label: 'Data analysis', value: 40 }, { label: 'Writing', value: 15 }],
  },
  timeline: {
    layout: 'vertical', color: '1F6FB5',
    events: [{ date: '2024', title: 'Project starts', text: 'Funding secured and team recruited.' },
      { date: '2025', title: 'First results', text: 'Prototype tested in the laboratory.' },
      { date: '2026', title: 'Publication', text: 'Results published and presented.' }],
  },
  qrcode: { url: 'https://www.latex-project.org', size: 3, align: 'center', caption: 'Scan for more', color: '000000' },
  code: {
    language: 'Python', theme: 'light', numbers: true, frame: true, title: '',
    code: 'def mean(values):\n    """The average of a list of numbers."""\n    return sum(values) / len(values)\n\nprint(mean([2, 4, 9]))  # 5.0',
  },  ...MORE_DEFAULTS,
  ...SCIENCE_DEFAULTS,
  ...SCIENCE2_DEFAULTS,
  geometry: GEOMETRY_DEFAULT,
  ...OFFICE_DEFAULTS,
}

const MARK_RE = new RegExp(String.raw`^%\s*kTeX\s+(checklist|progress|timeline|qrcode|code|pullquote|sidebar|rating|gauge|steps|gantt|chart|plot|circuit|feynman|mo|bohr|element|hazard|scheme|algorithm|notebook|risk|signs|forces|optics|wave|levels|function|numberline|venn|triangle|stats|unitcircle|geometry|${OFFICE_KINDS.join('|')})\s+(\{.*\})\s*$`)

// The element a raw block holds, or null.
export function parseWidget(text: string): Widget | null {
  const nl = text.indexOf('\n')
  const m = MARK_RE.exec(nl < 0 ? text : text.slice(0, nl))
  if (!m) return null
  try {
    const kind = m[1] as WidgetKind
    return { kind, data: { ...DEFAULTS[kind], ...JSON.parse(m[2]) } } as Widget
  } catch {
    return null
  }
}

// The block's whole text: the settings line, then the LaTeX.
export function widgetText<K extends WidgetKind>(kind: K, data: WidgetData[K]): string {
  return `% kTeX ${kind} ${JSON.stringify(data)}\n` + widgetLatex(kind, data)
}

export function defaultWidgetText(kind: WidgetKind): string {
  return widgetText(kind, structuredClone(DEFAULTS[kind]))
}

// LaTeX special characters in plain text.
export function tex(s: string): string {
  return s.replace(/[\\{}$&#^_%~]/g, c => c === '\\' ? '\\textbackslash{}' : c === '^' ? '\\^{}' : c === '~' ? '\\~{}' : '\\' + c)
}

const hex = (c: string) => (/^#?[0-9a-fA-F]{6}$/.test(c) ? c.replace('#', '') : '1F6FB5').toUpperCase()
const pct = (v: number) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)))

export function widgetLatex<K extends WidgetKind>(kind: K, data: WidgetData[K]): string {
  if ((OFFICE_KINDS as readonly string[]).includes(kind)) return officeLatex(kind as OfficeKind, data)
  switch (kind) {
    case 'checklist': return checklistLatex(data as ChecklistData)
    case 'progress': return progressLatex(data as ProgressData)
    case 'timeline': return timelineLatex(data as TimelineData)
    case 'qrcode': return qrLatex(data as QrData)
    case 'pullquote': return pullQuoteLatex(data as PullQuoteData)
    case 'sidebar': return sidebarLatex(data as SidebarData)
    case 'steps': return stepsLatex(data as StepsData)
    case 'rating': return drawnLatex(ratingDrawing(data as RatingData))
    case 'gauge': return drawnLatex(gaugeDrawing(data as GaugeData))
    case 'gantt': return drawnLatex(ganttDrawing(data as GanttData))
    case 'chart': return drawnLatex(chartDrawing(data as ChartData))
    case 'plot': return scienceDrawn(plotDrawing(data as PlotData))
    // LaTeX's own packages for these: circuitikz, tikz-feynman, modiagram.
    case 'circuit': return circuitLatex(data as CircuitData)
    case 'feynman': return feynmanLatex(data as FeynmanData)
    case 'mo': return moLatex(data as MoData)
    case 'bohr': return scienceDrawn(bohrDrawing(data as BohrData))
    case 'element': return scienceDrawn(elementTilesDrawing(data as ElementTileData))
    case 'hazard': return hazardLatex(data as HazardData)
    case 'scheme': return schemeLatex(data as SchemeData)
    case 'algorithm': return algorithmLatex(data as AlgorithmData)
    case 'notebook': return notebookLatex(data as NotebookData)
    case 'risk': return scienceDrawn(riskDrawing(data as RiskData))
    case 'signs': return scienceDrawn(signsDrawing(data as SignsData))
    case 'forces': return scienceDrawn(forcesDrawing(data as ForcesData))
    case 'optics': return scienceDrawn(opticsDrawing(data as OpticsData))
    case 'wave': return scienceDrawn(waveDrawing(data as WaveData))
    case 'levels': return scienceDrawn(levelsDrawing(data as LevelsData))
    case 'function': return scienceDrawn(functionDrawing(data as FunctionData))
    case 'numberline': return scienceDrawn(numberLineDrawing(data as NumberLineData))
    case 'venn': return scienceDrawn(vennDrawing(data as VennData))
    case 'triangle': return scienceDrawn(triangleDrawing(data as TriangleData))
    case 'stats': return scienceDrawn(statsDrawing(data as StatsData))
    case 'unitcircle': return scienceDrawn(unitCircleDrawing(data as UnitCircleData))
    case 'geometry': return scienceDrawn(geometryDrawing(data as GeometryData))
    default: return codeLatex(data as CodeData)
  }
}

function checklistLatex(d: ChecklistData): string {
  const shape = d.style === 'circle' ? '(0.8ex,0) circle (0.8ex)' : '(0,-0.8ex) rectangle (1.6ex,0.8ex)'
  const corners = d.style === 'circle' ? '' : ',rounded corners=1pt'
  const off = `\\tikz[baseline=-0.55ex]\\draw[kW,line width=0.7pt${corners}] ${shape};`
  const on = `\\tikz[baseline=-0.55ex]{\\draw[kW,line width=0.7pt${corners},fill=kW!12] ${shape};`
    + '\\draw[kW,line width=1.1pt,line cap=round,line join=round] (0.3ex,0) -- (0.7ex,-0.4ex) -- (1.35ex,0.5ex);}'
  const cols = Math.max(1, Math.min(3, Math.round(d.columns) || 1))
  const out = [`\\begingroup\\definecolor{kW}{HTML}{${hex(d.color)}}`]
  if (d.title.trim()) out.push(`\\par\\noindent{\\bfseries\\color{kW}${tex(d.title.trim())}}\\par`)
  if (cols > 1) out.push(`\\begin{multicols}{${cols}}`)
  out.push('\\begin{list}{}{\\setlength{\\leftmargin}{1.9em}\\setlength{\\labelwidth}{1.4em}\\setlength{\\labelsep}{0.5em}'
    + '\\setlength{\\itemsep}{2pt}\\setlength{\\topsep}{3pt}\\setlength{\\parsep}{0pt}}')
  for (const it of d.items.length ? d.items : [{ text: '', done: false }]) {
    const txt = tex(it.text)
    out.push(`\\item[{${it.done ? on : off}}] ${it.done && d.grey_done ? `{\\color{gray}${txt}}` : txt}`)
  }
  out.push('\\end{list}')
  if (cols > 1) out.push('\\end{multicols}')
  out.push('\\endgroup')
  return out.join('\n') + '\n'
}

export const PROGRESS_CM: Record<ProgressData['length'], number> = { short: 4, medium: 7, long: 10 }

function progressLatex(d: ProgressData): string {
  const L = PROGRESS_CM[d.length] ?? 7
  const h = d.style === 'thin' ? 0.35 : 0.9
  const rc = d.style === 'square' ? '' : `,rounded corners=${h}ex`
  const out = [`\\begingroup\\definecolor{kW}{HTML}{${hex(d.color)}}\\renewcommand{\\arraystretch}{1.5}`,
    `\\par\\noindent\\begin{tabular}{@{}l@{\\hspace{1em}}l${d.percent ? '@{\\hspace{0.6em}}r' : ''}@{}}`]
  for (const it of d.items) {
    const v = pct(it.value)
    const w = Math.round(L * v) / 100
    const bar = `\\tikz[baseline=-0.6ex]{\\fill[kW!18${rc}] (0,-${h}ex) rectangle (${L}cm,${h}ex);`
      + (v > 0 ? `\\fill[kW${rc}] (0,-${h}ex) rectangle (${w}cm,${h}ex);` : '') + '}'
    out.push(`${tex(it.label)} & ${bar}${d.percent ? ` & ${v}\\%` : ''} \\\\`)
  }
  out.push('\\end{tabular}\\par', '\\endgroup')
  return out.join('\n') + '\n'
}

function timelineLatex(d: TimelineData): string {
  const ev = d.events.length ? d.events : [{ date: '', title: '', text: '' }]
  const out = [`\\begingroup\\definecolor{kW}{HTML}{${hex(d.color)}}`, '\\begin{center}']
  const body = (e: TimelineData['events'][number], sep: string) =>
    (e.title.trim() ? `\\textbf{${tex(e.title)}}` : '') + (e.title.trim() && e.text.trim() ? sep : '')
    + (e.text.trim() ? `{\\small ${tex(e.text).replace(/\n/g, ' ')}}` : '')
  if (d.layout === 'horizontal') {
    const n = ev.length
    const unit = (0.98 / n).toFixed(4)
    out.push(`\\begin{tikzpicture}[x={${unit}\\linewidth}]`)
    out.push(`\\draw[kW!40,line width=1.2pt] (0,0) -- (${n},0);`)
    ev.forEach((e, i) => {
      const x = i + 0.5
      out.push(`\\fill[kW] (${x},0) circle (3pt);`)
      out.push(`\\node[above=5pt,font=\\bfseries\\small,text=kW] at (${x},0) {${tex(e.date)}};`)
      out.push(`\\node[below=7pt,text width=${(0.9 * 0.98 / n).toFixed(4)}\\linewidth,align=center] at (${x},0) {${body(e, '\\\\')}};`)
    })
  } else {
    out.push('\\begin{tikzpicture}[ev/.style={text width=0.6\\linewidth,anchor=north west,inner sep=0pt,align=left}]')
    ev.forEach((e, i) => {
      const at = i === 0 ? '(0,0)' : `([yshift=-5mm]e${i}.south west)`
      out.push(`\\node[ev] (e${i + 1}) at ${at} {${body(e, '\\\\[1pt]') || '~'}};`)
    })
    const dot = (i: number) => `([xshift=-4mm,yshift=-1.1ex]e${i}.north west)`
    if (ev.length > 1) out.push(`\\draw[kW!40,line width=1.2pt] ${dot(1)} -- ${dot(ev.length)};`)
    ev.forEach((e, i) => {
      out.push(`\\fill[kW] ${dot(i + 1)} circle (3pt);`)
      out.push(`\\node[anchor=north east,inner sep=0pt,font=\\bfseries,text=kW] at ([xshift=-8mm]e${i + 1}.north west) {${tex(e.date)}};`)
    })
  }
  out.push('\\end{tikzpicture}', '\\end{center}', '\\endgroup')
  return out.join('\n') + '\n'
}

// \qrcode's own escapes: a backslash before each special character.
const qrEscape = (s: string) => s.replace(/[\\{}#%&$^_~]/g, c => '\\' + c)

function qrLatex(d: QrData): string {
  const env = d.align === 'left' ? 'flushleft' : d.align === 'right' ? 'flushright' : 'center'
  const size = Math.max(1, Math.min(12, Number(d.size) || 3))
  const out = [`\\begin{${env}}`,
    `{\\color[HTML]{${hex(d.color)}}\\qrcode[height=${size}cm]{${qrEscape(d.url.trim() || ' ')}}}`
      + (d.caption.trim() ? '\\\\[3pt]' : '')]
  if (d.caption.trim()) out.push(`{\\small ${tex(d.caption.trim())}}`)
  out.push(`\\end{${env}}`)
  return out.join('\n') + '\n'
}

export const CODE_THEMES: Record<CodeData['theme'], { bg: string; text: string; kw: string; comment: string; string: string; rule: string }> = {
  light: { bg: 'F6F8FA', text: '24292E', kw: '0550AE', comment: '6A737D', string: '0A7F3F', rule: 'D0D7DE' },
  dark: { bg: '263238', text: 'ECEFF1', kw: '82AAFF', comment: '8A9BA3', string: 'C3E88D', rule: '263238' },
  plain: { bg: 'FFFFFF', text: '000000', kw: '000000', comment: '555555', string: '000000', rule: '999999' },
}

function codeLatex(d: CodeData): string {
  const th = CODE_THEMES[d.theme] ?? CODE_THEMES.light
  const lang = CODE_LANGUAGES.find(([n]) => n === d.language)?.[1] ?? ''
  const opts = [
    ...(lang ? [`language=${lang}`] : []),
    `basicstyle={\\ttfamily\\small\\color[HTML]{${th.text}}}`,
    `keywordstyle={\\color[HTML]{${th.kw}}\\bfseries}`,
    `commentstyle={\\color[HTML]{${th.comment}}}`,
    `stringstyle={\\color[HTML]{${th.string}}}`,
    ...(d.theme !== 'plain' ? [`backgroundcolor={\\color[HTML]{${th.bg}}}`] : []),
    ...(d.numbers ? ['numbers=left', 'numberstyle=\\tiny\\color{gray}', 'numbersep=8pt', 'xleftmargin=1.6em', 'framexleftmargin=1.6em'] : []),
    ...(d.frame ? ['frame=single', `rulecolor={\\color[HTML]{${th.rule}}}`, ...(d.theme === 'dark' ? ['framerule=0pt'] : [])] : ['frame=none']),
    'framesep=4pt',
    'breaklines=true', 'showstringspaces=false', 'columns=fullflexible', 'keepspaces=true', 'tabsize=4',
    'aboveskip=8pt', 'belowskip=8pt',
    ...(d.title.trim() ? [`title={${tex(d.title.trim())}}`] : []),
  ]
  const code = d.code.replace(/\\end\{lstlisting\}/g, '\\end {lstlisting}')
  return `\\begin{lstlisting}[${opts.join(',')}]\n${code}\n\\end{lstlisting}\n`
}

// --------------------------------------------------- packages and preamble

// Every piece of raw LaTeX in the document: RawLatex blocks and InlineRaw
// inlines, wherever they are (paragraphs, lists, table cells, footnotes).
export function rawTexts(node: unknown, out: string[] = []): string[] {
  if (Array.isArray(node)) { for (const n of node) rawTexts(n, out); return out }
  if (!node || typeof node !== 'object') return out
  const o = node as Record<string, unknown>
  if (o.type === 'RawLatex' && typeof o.text === 'string') out.push(o.text)
  if (o.type === 'InlineRaw' && typeof o.latex === 'string') out.push(o.latex)
  for (const k of ['children', 'items']) if (o[k]) rawTexts(o[k], out)
  return out
}

// [packages, preamble lines] for the elements, margin notes and drop caps
// the document uses.
export function widgetPreamble(texts: string[]): [string[], string] {
  const kinds = new Set<string>()
  let margin = false, drop = false, js = false, icons = false, keys = false
  for (const t of texts) {
    const w = parseWidget(t)
    if (w) {
      kinds.add(w.kind)
      if (w.kind === 'code' && (w.data as CodeData).language === 'JavaScript') js = true
    }
    if (t.includes("\\kMarginNote")) margin = true
    if (/\\lettrine\b/.test(t)) drop = true
    if (t.includes('\\kIcon')) icons = true
    // Insert ▸ Menu & Keys (menukeys).
    if (/\\(menu|keys|directory)\s*\{/.test(t)) keys = true
  }
  const pkgs: string[] = []
  const defs: string[] = []
  if (kinds.size || margin) pkgs.push('xcolor')
  const TIKZ = ['checklist', 'progress', 'timeline', 'rating', 'gauge', 'steps', 'gantt', 'chart', 'pullquote', 'sidebar',
    'plot', 'circuit', 'feynman', 'mo', 'bohr', 'element', 'notebook', 'risk', 'signs', 'forces', 'optics', 'wave', 'levels', 'function', 'numberline', 'venn', 'triangle', 'stats', 'unitcircle', 'geometry']
  if (kinds.has('signs')) pkgs.push('fontawesome5')
  if (kinds.has('notebook')) { pkgs.push('tcolorbox'); defs.push('\\tcbuselibrary{breakable,skins}') }
  if (kinds.has('hazard')) { pkgs.push('tikz', 'fontawesome5') }
  if (kinds.has('scheme')) pkgs.push('chemfig')
  if (kinds.has('algorithm')) pkgs.push('algorithm', 'algpseudocode')
  if (TIKZ.some(k => kinds.has(k))) pkgs.push('tikz')
  if (kinds.has('steps')) defs.push('\\usetikzlibrary{arrows.meta,positioning}')
  if (kinds.has('circuit')) pkgs.push('[european,cuteinductors]circuitikz')
  if (kinds.has('feynman')) pkgs.push('tikz-feynman')
  if (kinds.has('mo')) pkgs.push('modiagram')
  if (kinds.has('pullquote') || kinds.has('sidebar')) { pkgs.push('tcolorbox'); defs.push('\\tcbuselibrary{breakable,skins}') }
  if (kinds.has('sidebar')) pkgs.push('wrapfig')
  if (icons) { pkgs.push('fontawesome5'); defs.push(ICON_DEF) }
  pkgs.push(...officePackages(kinds))
  defs.push(...officeDefs(kinds))
  if (kinds.has('qrcode')) pkgs.push('qrcode')
  if (kinds.has('code')) pkgs.push('listings')
  if (margin) {
    defs.push(MARGIN_NOTE_DEF)
  }
  if (drop) pkgs.push('lettrine')
  if (keys) {
    pkgs.push('menukeys')
    // quantikz (a quantum circuit) takes \\ctrl for its controls: the key
    // comes back for \\keys{\\ctrl + S}, the circuit not needing the name.
    if (kinds.has('quantum')) defs.push('\\makeatletter\\let\\ctrl\\relax\\tw@make@key@macro*{\\ctrl}\\makeatother')
  }
  if (js) {
    defs.push('\\lstdefinelanguage{JavaScript}{morekeywords={break,case,catch,class,const,continue,default,delete,do,else,'
      + 'export,extends,false,finally,for,function,if,import,in,instanceof,let,new,null,return,switch,this,throw,true,try,'
      + 'typeof,var,void,while,yield,async,await},sensitive=true,morecomment=[l]{//},morecomment=[s]{/*}{*/},'
      + 'morestring=[b]",morestring=[b]\',morestring=[b]`}')
  }
  return [pkgs, defs.join('\n')]
}

// Layout ▸ Margin Note: \kMarginNote[<colour>]{<style>}{<text>} -
// style is "plain", "line" (a coloured rule beside it) or "box"
// (a tinted box).
export const MARGIN_NOTE_DEF = '\\AtBeginDocument{\\setlength{\\marginparsep}{4mm}\\setlength{\\marginparwidth}'
  + '{\\dimexpr\\paperwidth-\\textwidth-\\oddsidemargin-1in-\\hoffset-\\marginparsep-5mm\\relax}}'
  + '\n\\providecommand{\\kMarginNote}[3][1F6FB5]{\\marginpar{\\begingroup\\definecolor{kMN}{HTML}{#1}'
  + '\\footnotesize\\raggedright\\csname kMN@#2\\endcsname{#3}\\endgroup}}'
  + '\n\\makeatletter'
  + '\n\\providecommand{\\kMN@plain}[1]{\\color{kMN}#1}'
  + '\n\\providecommand{\\kMN@line}[1]{{\\color{kMN}\\vrule width 1.5pt}\\hspace{4pt}\\parbox[t]{\\dimexpr\\marginparwidth-6pt}{#1}}'
  + '\n\\providecommand{\\kMN@box}[1]{\\fcolorbox{kMN}{kMN!8}{\\parbox[t]{\\dimexpr\\marginparwidth-2\\fboxsep-2\\fboxrule}{#1}}}'
  + '\n\\makeatother'

// Plain text back from tex().
export function untex(s: string): string {
  return s.replace(/\\textbackslash\{\}/g, '\\').replace(/\\\^\{\}/g, '^').replace(/\\~\{\}/g, '~').replace(/\\([{}$&#_%])/g, '$1')
}

// ------------------------------------------------------------ margin notes

export type MarginNoteStyle = 'plain' | 'line' | 'box'
// The class's own notes, kept as written: \marginnote (Tufte, the
// marginnote package), \sidenote (Tufte, numbered like a footnote) and
// \marginpar. Their text is LaTeX; `opt` keeps a star and [options].
export type NativeNote = 'marginnote' | 'sidenote' | 'marginpar'
export const NATIVE_NOTES: NativeNote[] = ['sidenote', 'marginnote', 'marginpar']
export interface MarginNote { color: string; style: MarginNoteStyle; text: string; cmd?: NativeNote; opt?: string }
export const NATIVE_NOTE_COLOR = '222222'

export const marginNoteLatex = (n: MarginNote): string => n.cmd
  ? `\\${n.cmd}${n.opt ?? ''}{${n.text.trim().replace(/\n\s*\n+/g, ' ')}}`
  : `\\kMarginNote[${hex(n.color)}]{${n.style}}{${tex(n.text).replace(/\n+/g, ' ')}}`

const bracesBalanced = (s: string): boolean => {
  let d = 0
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\') { i++; continue }
    if (s[i] === '{') d++
    else if (s[i] === '}' && --d < 0) return false
  }
  return d === 0
}

export function parseMarginNote(latex: string): MarginNote | null {
  const src = latex.trim()
  const m = /^\\kMarginNote\[([0-9A-Fa-f]{6})\]\{(plain|line|box)\}\{([\s\S]*)\}$/.exec(src)
  if (m) return { color: m[1].toUpperCase(), style: m[2] as MarginNoteStyle, text: untex(m[3]) }
  const n = /^\\(marginnote|sidenote|marginpar)((?:\*?\s*)(?:\[[^\]]*\]\s*){0,2})\{([\s\S]*)\}$/.exec(src)
  if (n && bracesBalanced(n[3])) return { color: NATIVE_NOTE_COLOR, style: 'plain', text: n[3], cmd: n[1] as NativeNote, opt: n[2].replace(/\s+/g, '') }
  return null
}

// --------------------------------------------------------------- drop caps

export interface DropCap { lines: number; letter: string; rest: string; color: string; margin: boolean; smallcaps: boolean }

export function dropCapLatex(d: DropCap): string {
  const c = hex(d.color)
  const letter = c === '000000' ? tex(d.letter) : `\\textcolor[HTML]{${c}}{${tex(d.letter)}}`
  const lines = Math.max(2, Math.min(5, Math.round(d.lines) || 3))
  return `\\lettrine[lines=${lines}${d.margin ? ',lhang=1' : ''}]{${letter}}{${d.smallcaps ? '' : '\\normalfont '}${tex(d.rest)}}`
}

export function parseDropCap(latex: string): DropCap | null {
  const m = /^\\lettrine\[([^\]]*)\]\{(?:\\textcolor\[HTML\]\{([0-9A-Fa-f]{6})\}\{([^{}]+)\}|([^{}]+))\}\{(\\normalfont )?([^{}]*)\}$/.exec(latex.trim())
  if (!m) return null
  const opts = m[1]
  return {
    lines: Number(/lines=(\d)/.exec(opts)?.[1] ?? 3), margin: /lhang=1/.test(opts),
    color: (m[2] ?? '000000').toUpperCase(), letter: untex(m[3] ?? m[4]), smallcaps: !m[5], rest: untex(m[6]),
  }
}

// ------------------------------------------------------------------ icons

// Insert ▸ Icon: \kIcon[<colour>]{<size>}{<fontawesome5 name>}.
export const ICON_DEF = '\\providecommand{\\kIcon}[3][000000]{{\\color[HTML]{#1}\\csname #2\\endcsname\\faIcon{#3}}}'
export type IconSize = 'normalsize' | 'large' | 'Large' | 'huge'
export interface IconRef { color: string; size: IconSize; name: string }

// [fontawesome5 name, what it shows, the character the editor draws].
export const ICONS: [string, string, string][] = [
  ['phone', 'Phone', '☎'], ['envelope', 'E-mail', '✉'], ['map-marker-alt', 'Location', '📍'], ['globe', 'Web', '🌐'],
  ['link', 'Link', '🔗'], ['home', 'Home', '⌂'], ['user', 'Person', '👤'], ['users', 'People', '👥'],
  ['graduation-cap', 'Education', '🎓'], ['briefcase', 'Work', '💼'], ['calendar-alt', 'Calendar', '📅'], ['clock', 'Time', '🕒'],
  ['star', 'Star', '★'], ['heart', 'Heart', '♥'], ['check', 'Tick', '✓'], ['check-circle', 'Done', '✅'],
  ['times', 'Cross', '✗'], ['exclamation-triangle', 'Warning', '⚠'], ['info-circle', 'Information', 'ℹ'], ['question-circle', 'Question', '❓'],
  ['lightbulb', 'Idea', '💡'], ['cog', 'Settings', '⚙'], ['search', 'Search', '🔍'], ['book', 'Book', '📖'],
  ['flask', 'Chemistry', '⚗'], ['atom', 'Physics', '⚛'], ['microscope', 'Microscope', '🔬'], ['chart-bar', 'Chart', '📊'],
  ['chart-line', 'Trend', '📈'], ['file-alt', 'Document', '📄'], ['download', 'Download', '⬇'], ['lock', 'Secure', '🔒'],
  ['car', 'Car', '🚗'], ['plane', 'Flight', '✈'], ['train', 'Train', '🚆'], ['bicycle', 'Bicycle', '🚲'],
  ['coffee', 'Coffee', '☕'], ['music', 'Music', '♪'], ['camera', 'Camera', '📷'], ['leaf', 'Nature', '🍃'],
  ['sun', 'Sun', '☀'], ['cloud', 'Cloud', '☁'], ['bolt', 'Energy', '⚡'], ['fire', 'Fire', '🔥'],
  ['trophy', 'Award', '🏆'], ['flag', 'Flag', '⚑'], ['bell', 'Reminder', '🔔'], ['comment', 'Comment', '💬'],
  ['thumbs-up', 'Like', '👍'], ['rocket', 'Launch', '🚀'], ['laptop', 'Computer', '💻'], ['code', 'Code', '</>'],
  ['github', 'GitHub', '🐙'], ['linkedin', 'LinkedIn', 'in'],
]

export const iconLatex = (i: IconRef): string => `\\kIcon[${hex(i.color)}]{${i.size}}{${i.name}}`

export function parseIcon(latex: string): IconRef | null {
  const m = /^\\kIcon\[([0-9A-Fa-f]{6})\]\{(normalsize|large|Large|huge)\}\{([a-z0-9-]+)\}$/.exec(latex.trim())
  return m ? { color: m[1].toUpperCase(), size: m[2] as IconSize, name: m[3] } : null
}

// --------------------------------------------------------- Word export

// What the Word export writes for an element when the PDF's own picture of
// it is not known (no compile with SyncTeX yet): a table as a Word table, a
// drawing as a picture of the shapes the page draws, a list or a quote as
// lines of text - never its LaTeX.
export interface WidgetExport { title?: string; table?: import('./office.ts').TableSpec; drawing?: import('./draw.ts').Drawing; lines?: string[] }

export function widgetExport(w: Widget): WidgetExport | null {
  const d = w.data as never
  if ((OFFICE_KINDS as readonly string[]).includes(w.kind)) {
    const o = officeRenderFor(w.kind as OfficeKind, w.data)
    if (o.table) return { table: o.table }
    if (o.drawing) return { drawing: o.drawing }
    return null
  }
  switch (w.kind) {
    case 'rating': return { drawing: ratingDrawing(d) }
    case 'gauge': return { drawing: gaugeDrawing(d) }
    case 'gantt': return { drawing: ganttDrawing(d) }
    case 'chart': return { drawing: chartDrawing(d) }
    case 'plot': return { drawing: plotDrawing(d) }
    case 'bohr': return { drawing: bohrDrawing(d) }
    case 'element': return { drawing: elementTilesDrawing(d) }
    case 'risk': return { drawing: riskDrawing(d) }
    case 'signs': return { drawing: signsDrawing(d) }
    case 'forces': return { drawing: forcesDrawing(d) }
    case 'optics': return { drawing: opticsDrawing(d) }
    case 'wave': return { drawing: waveDrawing(d) }
    case 'levels': return { drawing: levelsDrawing(d) }
    case 'function': return { drawing: functionDrawing(d) }
    case 'numberline': return { drawing: numberLineDrawing(d) }
    case 'venn': return { drawing: vennDrawing(d) }
    case 'triangle': return { drawing: triangleDrawing(d) }
    case 'stats': return { drawing: statsDrawing(d) }
    case 'unitcircle': return { drawing: unitCircleDrawing(d) }
    case 'geometry': return { drawing: geometryDrawing(d) }
    case 'checklist': {
      const c = w.data as ChecklistData
      return { title: c.title || undefined, lines: c.items.map(i => `${i.done ? '☑' : '☐'} ${i.text}`) }
    }
    case 'progress': return { lines: (w.data as ProgressData).items.map(i => `${i.label}: ${pct(i.value)}%`) }
    case 'timeline': return { lines: (w.data as TimelineData).events.map(e => `${e.date} — ${e.title}${e.text ? `: ${e.text}` : ''}`) }
    case 'steps': return { lines: (w.data as StepsData).steps.map((s, i) => `${i + 1}. ${s.title}${s.text ? ` — ${s.text}` : ''}`) }
    case 'pullquote': { const q = w.data as PullQuoteData; return { lines: [`“${q.text}”`, ...(q.author ? [`— ${q.author}`] : [])] } }
    case 'sidebar': { const s = w.data as SidebarData; return { title: s.title || undefined, lines: s.text.split('\n').filter(Boolean) } }
    case 'qrcode': { const q = w.data as QrData; return { lines: [q.caption ? `${q.caption}: ${q.url}` : q.url] } }
    case 'algorithm': { const a = w.data as AlgorithmData; return { title: a.title || undefined, lines: a.code.split('\n').filter(l => l.trim()) } }
    case 'hazard': { const h = w.data as HazardData; return { title: h.signal || undefined, lines: h.statements.split('\n').filter(l => l.trim()) } }
    case 'notebook': {
      const n = w.data as NotebookData
      const r = notebookRefs(n)
      return { title: [r.right, r.left].filter(Boolean).join(' — ') || undefined, lines: [...(r.author ? [`Author: ${r.author}`] : []), ...(n.sections ?? []).flatMap(sec => [sec.heading, sec.text].filter(Boolean))] }
    }
  }
  // Drawn only by its LaTeX package (a circuit, a Feynman or MO diagram,
  // a reaction scheme): its name, not its code.
  return { lines: [] }
}
