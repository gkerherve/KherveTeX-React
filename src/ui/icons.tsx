// Every icon is drawn here, in code, as inline SVG: a port of
// khervedoc/icons.py, call for call. The Word-style icons use the same
// 24-unit canvas as the Qt `_W` painter, so a 32 px ribbon button scales
// it exactly as QPainter did. Colours are CSS variables so a dark theme
// only has to redefine them.
import type { ReactElement, ReactNode } from 'react'

export interface IconProps {
  size?: number
  width?: number
  height?: number
  // The one parameter of icons drawn from data: a table style, a class...
  arg?: string
}

const INK = 'var(--icon-ink)'
const BLUE = 'var(--icon-blue)'
const PAPER = 'var(--icon-paper)'
const TINT = 'var(--icon-tint)'
// The older, pre-Fluent palette (equation builder and paint tools).
const FG = 'var(--icon-fg)'
const ACCENT = 'var(--icon-accent)'
const ACCENT2 = 'var(--icon-accent2)'
const GREEN = '#107c10'
const RED = '#c42b1c'
const OVERLEAF_GREEN = '#138a36'
const SANS = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif"
const SERIF = 'Georgia, serif'

type Pt = [number, number]

function Svg({ size = 24, width, height, view = 24, viewH, children }: {
  size?: number, width?: number, height?: number, view?: number,
  viewH?: number, children: ReactNode
}) {
  const w = width ?? size
  const h = height ?? size
  return (
    <svg className='kicon' width={w} height={h}
      viewBox={`0 0 ${view} ${viewH ?? view}`} aria-hidden='true'
      strokeLinecap='round' strokeLinejoin='round'>
      {children}
    </svg>
  )
}

function L(x1: number, y1: number, x2: number, y2: number, color = INK,
  w = 1.5, dash?: string): ReactElement {
  return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color}
    strokeWidth={w} strokeDasharray={dash}
    strokeLinecap={dash ? 'butt' : 'round'} />
}

function R(x: number, y: number, w: number, h: number, o: {
  color?: string, fill?: string, r?: number, lw?: number, dash?: string
} = {}): ReactElement {
  const r = o.r ?? 1.5
  return <rect x={x} y={y} width={w} height={h} rx={r} ry={r}
    stroke={o.color ?? INK} strokeWidth={o.lw ?? 1.5}
    fill={o.fill ?? 'none'} strokeDasharray={o.dash} />
}

function F(x: number, y: number, w: number, h: number, color: string) {
  return <rect x={x} y={y} width={w} height={h} fill={color} />
}

function P(pts: Pt[], o: {
  color?: string, fill?: string, lw?: number, closed?: boolean
} = {}): ReactElement {
  const d = pts.map(([x, y]) => `${x},${y}`).join(' ')
  const stroke = o.color ?? INK
  const sw = o.lw ?? 1.5
  return o.closed === false
    ? <polyline points={d} stroke={stroke} strokeWidth={sw} fill='none' />
    : <polygon points={d} stroke={stroke} strokeWidth={sw}
      fill={o.fill ?? 'none'} />
}

function D(x: number, y: number, r = 1.4, color = INK) {
  return <circle cx={x} cy={y} r={r} fill={color} />
}

function C(x: number, y: number, r: number, color = INK, w = 1.5,
  fill = 'none') {
  return <circle cx={x} cy={y} r={r} stroke={color} strokeWidth={w}
    fill={fill} />
}

// QPainter.drawText(rect, AlignCenter, s): the line box centred in rect.
function T(rect: [number, number, number, number], s: string, o: {
  size?: number, bold?: boolean, italic?: boolean, color?: string,
  family?: string, align?: 'center' | 'left'
} = {}): ReactElement {
  const [x, y, w, h] = rect
  const left = o.align === 'left'
  return (
    <text x={left ? x : x + w / 2} y={y + h / 2}
      textAnchor={left ? 'start' : 'middle'} dominantBaseline='central'
      fontFamily={o.family ?? SANS} fontSize={o.size ?? 15}
      fontWeight={o.bold ? 700 : 400}
      fontStyle={o.italic ? 'italic' : 'normal'} fill={o.color ?? INK}
      stroke='none'>{s}</text>
  )
}

// _W.page: a document sheet with a folded corner.
function Page(x = 5, y = 2.5, w = 14, h = 19, fold = 4): ReactElement {
  return (
    <g>
      {P([[x, y], [x + w - fold, y], [x + w, y + fold], [x + w, y + h],
        [x, y + h]], { fill: PAPER })}
      {P([[x + w - fold, y], [x + w - fold, y + fold], [x + w, y + fold]],
        { closed: false })}
    </g>
  )
}

// QPainter.drawArc: angles in degrees, counter-clockwise from 3 o'clock.
function arcPath(cx: number, cy: number, rx: number, ry: number,
  start: number, span: number): string {
  const rad = (a: number) => a * Math.PI / 180
  const x1 = cx + rx * Math.cos(rad(start))
  const y1 = cy - ry * Math.sin(rad(start))
  const x2 = cx + rx * Math.cos(rad(start + span))
  const y2 = cy - ry * Math.sin(rad(start + span))
  const large = Math.abs(span) > 180 ? 1 : 0
  const sweep = span > 0 ? 0 : 1
  return `M${x1},${y1} A${rx},${ry} 0 ${large} ${sweep} ${x2},${y2}`
}

function Arc(cx: number, cy: number, r: number, start: number, span: number,
  color: string, w: number) {
  return <path d={arcPath(cx, cy, r, r, start, span)} stroke={color}
    strokeWidth={w} fill='none' />
}

// ----- file -----

export function FileNew(p: IconProps) {
  return <Svg {...p}>{Page()}{L(16, 15, 16, 21, BLUE, 1.8)}
    {L(13, 18, 19, 18, BLUE, 1.8)}</Svg>
}

export function FileOpen(p: IconProps) {
  return <Svg {...p}>
    {P([[2.5, 6], [8.5, 6], [10.5, 8], [20, 8], [20, 19.5], [2.5, 19.5]],
      { fill: 'var(--icon-folder)' })}
    {P([[2.5, 19.5], [5.5, 11.5], [22, 11.5], [19.5, 19.5]],
      { fill: 'var(--icon-folder-front)' })}
  </Svg>
}

export function FileSave(p: IconProps) {
  return <Svg {...p}>
    {P([[3.5, 3.5], [17, 3.5], [20.5, 7], [20.5, 20.5], [3.5, 20.5]],
      { fill: BLUE, color: BLUE })}
    {F(7, 4.5, 9, 5.5, PAPER)}
    {F(13, 5.3, 1.8, 3.6, BLUE)}
    {R(6.5, 13, 11, 7, { color: PAPER, fill: PAPER, r: 0.6, lw: 0.8 })}
  </Svg>
}

export function ExportPdf(p: IconProps) {
  return <Svg {...p}>{Page(4, 2.5, 14, 19)}
    {R(9, 11, 13, 8, { color: '#c43e1c', fill: '#c43e1c', r: 1.2, lw: 1 })}
    {T([9, 11, 13, 8], 'PDF', { size: 6.5, bold: true, color: 'white' })}
  </Svg>
}

// A page with Word's blue "W" tab: export to .docx.
export function ExportDocx(p: IconProps) {
  return <Svg {...p}>{Page(4, 2.5, 14, 19)}
    {R(9, 11, 13, 8, { color: '#2b579a', fill: '#2b579a', r: 1.2, lw: 1 })}
    {T([9, 11, 13, 8], 'W', { size: 7, bold: true, color: 'white' })}
  </Svg>
}

function printerParts() {
  return <g>
    {R(6.5, 3, 11, 6, { fill: PAPER })}
    {R(2.5, 8.5, 19, 9, { fill: TINT })}
    {R(6.5, 14, 11, 7, { fill: PAPER })}
    {L(8.5, 17, 15.5, 17, INK, 1)}{L(8.5, 19, 13.5, 19, INK, 1)}
    {D(18.3, 11.3, 0.9, BLUE)}
  </g>
}

export function Printer(p: IconProps) {
  return <Svg {...p}>{printerParts()}</Svg>
}

export function PrintPreview(p: IconProps) {
  return <Svg {...p}>{Page(3, 2.5, 13, 18)}{C(15, 15, 4, BLUE, 1.6, PAPER)}
    {L(18, 18, 21.5, 21.5, BLUE, 2)}</Svg>
}

export function ProjectOpen(p: IconProps) {
  return <Svg {...p}>{Page(8, 2.5, 12, 15, 3)}{Page(4, 6, 12, 15.5, 3)}
    {[12, 14.5, 17].map(y => <g key={y}>{L(6.5, y, 13, y, BLUE, 1)}</g>)}
  </Svg>
}

function UndoArrow({ mirror, ...p }: IconProps & { mirror: boolean }) {
  const x = (v: number) => mirror ? 24 - v : v
  return <Svg {...p}>
    <path d={`M${x(9)},9.5 L${x(13)},9.5 C${x(21.5)},9.5 ${x(21.5)},20 `
      + `${x(13)},20 L${x(10)},20`} stroke={BLUE} strokeWidth={2}
      fill='none' />
    {P([[x(9.5), 4], [x(3.5), 9.5], [x(9.5), 15]],
      { color: BLUE, fill: BLUE, lw: 1 })}
  </Svg>
}

// The title bar's icons: white outlines (currentColor) on the blue bar.
function TbUndoArrow({ mirror, ...p }: IconProps & { mirror: boolean }) {
  const x = (v: number) => mirror ? 24 - v : v
  return <Svg {...p}>
    <path d={`M${x(5)},10 L${x(14)},10 C${x(20)},10 ${x(20)},19 ${x(14)},19 L${x(10)},19`} stroke='currentColor' strokeWidth={1.8} fill='none' strokeLinecap='round' />
    <path d={`M${x(9)},5.5 L${x(4.5)},10 L${x(9)},14.5`} stroke='currentColor' strokeWidth={1.8} fill='none' strokeLinecap='round' strokeLinejoin='round' />
  </Svg>
}
function TbSave(p: IconProps) {
  return <Svg {...p}>
    <path d='M4.5,4.5 H16.5 L19.5,7.5 V19.5 H4.5 Z' stroke='currentColor' strokeWidth={1.6} fill='none' strokeLinejoin='round' />
    <path d='M8,4.5 V9 H15 V4.5' stroke='currentColor' strokeWidth={1.6} fill='none' />
    <rect x='7.5' y='13' width='9' height='6.5' stroke='currentColor' strokeWidth={1.6} fill='none' />
  </Svg>
}
// The mode menu (Editing, Reviewing, Viewing) and Share, as Word's.
function ModeEditing(p: IconProps) {
  return <Svg {...p}>
    <path d='M5,19 L6,15 L15.5,5.5 L18.5,8.5 L9,18 Z' stroke='currentColor' strokeWidth={1.6} fill='none' strokeLinejoin='round' />
    <path d='M13.5,7.5 L16.5,10.5' stroke='currentColor' strokeWidth={1.6} />
  </Svg>
}
function ModeReviewing(p: IconProps) {
  return <Svg {...p}>
    <path d='M4,17 L5,13.5 L13,5.5 L15.5,8 L7.5,16 Z' stroke='currentColor' strokeWidth={1.5} fill='none' strokeLinejoin='round' />
    <path d='M12,19.5 H20 M16,15.5 V19.5' stroke='#c43e1c' strokeWidth={1.8} strokeLinecap='round' />
  </Svg>
}
function ModeViewing(p: IconProps) {
  return <Svg {...p}>
    <path d='M2.5,12 C6,6 18,6 21.5,12 C18,18 6,18 2.5,12 Z' stroke='currentColor' strokeWidth={1.6} fill='none' strokeLinejoin='round' />
    <circle cx='12' cy='12' r='3.2' stroke='currentColor' strokeWidth={1.6} fill='none' />
  </Svg>
}
function Repaginate(p: IconProps) {
  return <Svg {...p}>
    {Page(4, 3, 10, 13, 2)}{Page(10, 8, 10, 13, 2)}
    <path d='M19.5,5.5 A6,6 0 0 0 14,2.5' stroke='#107c41' strokeWidth={1.6} fill='none' />
    <path d='M19.8,2.8 L19.6,5.8 L16.6,5.4' stroke='#107c41' strokeWidth={1.6} fill='none' strokeLinejoin='round' />
  </Svg>
}
function ShareIcon(p: IconProps) {
  return <Svg {...p}>
    <path d='M8,9 H6 V20 H18 V9 H16' stroke='currentColor' strokeWidth={1.6} fill='none' strokeLinejoin='round' />
    <path d='M12,14 V3.5 M8.5,7 L12,3.5 L15.5,7' stroke='currentColor' strokeWidth={1.6} fill='none' strokeLinecap='round' strokeLinejoin='round' />
  </Svg>
}
// Export on the title bar: a page with a W / PDF tag, in white.
function TbDocx(p: IconProps) {
  return <Svg {...p}>
    <path d='M7,3.5 H15 L19,7.5 V20.5 H7 Z' stroke='currentColor' strokeWidth={1.5} fill='none' strokeLinejoin='round' />
    <rect x='2.5' y='9' width='10' height='8' rx='1.5' fill='#fff' />
    <path d='M4.2,10.8 L5.4,15.3 L7.5,11.6 L9.6,15.3 L10.8,10.8' stroke='#2b579a' strokeWidth={1.3} fill='none' strokeLinejoin='round' />
  </Svg>
}
function TbPdf(p: IconProps) {
  return <Svg {...p}>
    <path d='M7,3.5 H15 L19,7.5 V20.5 H7 Z' stroke='currentColor' strokeWidth={1.5} fill='none' strokeLinejoin='round' />
    <rect x='2' y='9' width='12' height='8' rx='1.5' fill='#fff' />
    <text x='8' y='15.4' textAnchor='middle' fontSize='5.6' fontWeight='700' fill='#c43e1c' fontFamily='Arial, sans-serif'>PDF</text>
  </Svg>
}
function TbNew(p: IconProps) {
  return <Svg {...p}>
    <path d='M6,3.5 H14 L18.5,8 V20.5 H6 Z' stroke='currentColor' strokeWidth={1.6} fill='none' strokeLinejoin='round' />
    <path d='M13.5,3.5 V8.5 H18.5' stroke='currentColor' strokeWidth={1.6} fill='none' strokeLinejoin='round' />
  </Svg>
}
function TbOpen(p: IconProps) {
  return <Svg {...p}>
    <path d='M3.5,18.5 V6 H9 L11,8 H17.5 V10.5' stroke='currentColor' strokeWidth={1.6} fill='none' strokeLinejoin='round' />
    <path d='M3.5,18.5 L6.5,10.5 H21 L18,18.5 Z' stroke='currentColor' strokeWidth={1.6} fill='none' strokeLinejoin='round' />
  </Svg>
}
function TbPrint(p: IconProps) {
  return <Svg {...p}>
    <path d='M7,9 V4.5 H17 V9' stroke='currentColor' strokeWidth={1.6} fill='none' strokeLinejoin='round' />
    <rect x='3.5' y='9' width='17' height='7.5' rx='1.5' stroke='currentColor' strokeWidth={1.6} fill='none' />
    <rect x='7' y='14' width='10' height='6' stroke='currentColor' strokeWidth={1.6} fill='#2b579a' />
  </Svg>
}

export function Undo(p: IconProps) { return <UndoArrow {...p} mirror={false} /> }
export function Redo(p: IconProps) { return <UndoArrow {...p} mirror /> }

// ----- font group: Office draws letters in a plain sans -----

function Letter({ s, fs = 19, bold, italic, family, ...p }: IconProps & {
  s: string, fs?: number, bold?: boolean, italic?: boolean, family?: string
}) {
  return <Svg {...p}>{T([0, 0, 24, 23], s, { size: fs, bold, italic, family })}
  </Svg>
}

export function Bold(p: IconProps) { return <Letter {...p} s='B' bold /> }
export function Italic(p: IconProps) { return <Letter {...p} s='I' italic /> }

export function Underline(p: IconProps) {
  return <Svg {...p}>{T([0, 0, 24, 20], 'U', { size: 18 })}
    {L(5.5, 21, 18.5, 21, INK, 1.6)}</Svg>
}

export function Strike(p: IconProps) {
  return <Svg {...p}>{T([0, 0, 24, 24], 'ab', { size: 17 })}
    {L(2.5, 13, 21.5, 13, INK, 1.4)}</Svg>
}

export function Subscript(p: IconProps) {
  return <Svg {...p}>{T([0, 0, 17, 22], 'x', { size: 19 })}
    {T([13, 11, 10, 13], '2', { size: 11, bold: true, color: BLUE })}</Svg>
}

export function Superscript(p: IconProps) {
  return <Svg {...p}>{T([0, 2, 17, 22], 'x', { size: 19 })}
    {T([13, 0, 10, 13], '2', { size: 11, bold: true, color: BLUE })}</Svg>
}

export function Smallcaps(p: IconProps) {
  return <Svg {...p}>{T([0, 0, 15, 23], 'A', { size: 18 })}
    {T([12, 4, 12, 19], 'A', { size: 12 })}</Svg>
}

export function Code(p: IconProps) {
  return <Svg {...p}>
    {P([[8.5, 6], [3.5, 12], [8.5, 18]], { closed: false, lw: 1.6 })}
    {P([[15.5, 6], [20.5, 12], [15.5, 18]], { closed: false, lw: 1.6 })}
    {L(13.3, 5, 10.7, 19, BLUE, 1.6)}
  </Svg>
}

// Insert ▸ Illustrations: Shapes (a square over a circle), Chart (bars),
// Screenshot (a camera in a dashed frame).
export function Shapes(p: IconProps) {
  return <Svg {...p}><circle cx={14.5} cy={14.5} r={7} fill={PAPER} stroke={INK} strokeWidth={1.4} />
    {F(3, 3, 10, 10, '#4a86d4')}</Svg>
}
// SmartArt: Word's green chevron with a list beside it.
export function SmartArt(p: IconProps) {
  return <Svg {...p}>{P([[2, 6], [11, 6], [15, 11], [11, 16], [2, 16], [6, 11]], { fill: '#8fd19e', color: '#2e7d32', lw: 1 })}
    {R(12, 9, 10, 11, { fill: PAPER, lw: 1.1, r: 1 })}{L(14, 12.5, 20, 12.5, INK, 1)}{L(14, 15, 20, 15, INK, 1)}{L(14, 17.5, 18, 17.5, INK, 1)}</Svg>
}
export function Chart(p: IconProps) {
  return <Svg {...p}>{F(4, 11, 4, 10, '#9aa0a6')}{F(10, 4, 4, 17, INK)}{F(16, 8, 4, 13, '#4a86d4')}{L(2.5, 21.5, 21.5, 21.5, INK, 1)}</Svg>
}
export function Screenshot(p: IconProps) {
  return <Svg {...p}>{R(2, 2, 16, 14, { dash: '2 1.6', lw: 1.1 })}
    {R(5, 9, 12, 9, { fill: PAPER, lw: 1.3, r: 1.5 })}<circle cx={11} cy={13.5} r={2.4} fill='none' stroke={INK} strokeWidth={1.2} />
    {L(19.5, 17, 19.5, 23, '#2e9e4a', 1.6)}{L(16.5, 20, 22.5, 20, '#2e9e4a', 1.6)}</Svg>
}

// Review ▸ Tracking: a page with red and black lines and a pencil;
// the markup views as a small page.
export function TrackChanges(p: IconProps) {
  return <Svg {...p}>{Page(3, 2, 14, 19, 3)}
    {L(6, 8, 13, 8, '#d32f2f', 1.2)}{L(6, 11, 11, 11, '#d32f2f', 1.2)}{L(6, 14, 12, 14, INK, 1.2)}
    {P([[20.5, 9], [22.5, 11], [13, 20.5], [10.5, 21], [11, 18.5]], { fill: '#9ec5f8', color: BLUE, lw: 1 })}</Svg>
}
export function MarkupView(p: IconProps) {
  return <Svg {...p}>{Page(4, 3, 10, 13, 2.5)}{L(6, 8, 11, 8, '#d32f2f', 1.1)}{L(6, 11, 10, 11, INK, 1.1)}
    {Page(11, 9, 10, 13, 2.5)}{P([[13, 15], [16, 18], [19, 15]], { closed: false, lw: 1.2, color: BLUE })}</Svg>
}
export function MarkupOptions(p: IconProps) {
  return <Svg {...p}>{Page(5, 3, 13, 18, 3)}{L(8, 9, 14, 9, '#d32f2f', 1.2)}{L(8, 12, 12, 12, '#d32f2f', 1.2)}{L(8, 15, 14, 15, INK, 1.2)}</Svg>
}

// Word's Font group: grow / shrink font, change case, clear formatting,
// font colour (the bar takes the chosen colour).
export function GrowFont(p: IconProps) {
  return <Svg {...p}>{T([0, 3, 17, 21], 'A', { size: 19 })}
    {P([[16, 7], [19, 3.5], [22, 7]], { closed: false, lw: 1.3, color: BLUE })}</Svg>
}
export function ShrinkFont(p: IconProps) {
  return <Svg {...p}>{T([0, 5, 16, 19], 'A', { size: 15 })}
    {P([[16, 4], [19, 7.5], [22, 4]], { closed: false, lw: 1.3, color: BLUE })}</Svg>
}
export function ChangeCase(p: IconProps) {
  return <Svg {...p}>{T([0, 2, 13, 20], 'A', { size: 16 })}{T([11, 5, 13, 18], 'a', { size: 14 })}</Svg>
}
export function ClearFormat(p: IconProps) {
  return <Svg {...p}>{T([0, 0, 18, 20], 'A', { size: 18 })}
    {P([[13, 15], [18, 10.5], [22, 14.5], [17, 19]], { fill: '#c879d6', color: '#8e3fa0', lw: 1 })}</Svg>
}
export function FontColor({ arg = '#c00000', ...p }: IconProps) {
  const c = arg.startsWith('#') ? arg : `#${arg}`
  return <Svg {...p}>{T([0, 0, 24, 19], 'A', { size: 17 })}{F(3, 19.5, 18, 3.5, c)}</Svg>
}
export function UnderlineStyle({ arg = 'double', ...p }: IconProps) {
  const y = 12
  return <Svg {...p}>
    {arg === 'double' && <>{L(2, y - 1.5, 22, y - 1.5, INK, 1.2)}{L(2, y + 1.5, 22, y + 1.5, INK, 1.2)}</>}
    {arg === 'single' && L(2, y, 22, y, INK, 1.4)}
    {arg === 'dotted' && L(2, y, 22, y, INK, 1.6, '0.1 2.6')}
    {arg === 'dashed' && L(2, y, 22, y, INK, 1.4, '3.5 2.2')}
    {arg === 'wave' && <path d='M2 12 q2.5 -3 5 0 t5 0 t5 0 t5 0' fill='none' stroke={INK} strokeWidth={1.3} />}
  </Svg>
}

export function Highlight(p: IconProps) {
  const yellow = '#ffe600'
  return <Svg {...p}>
    {P([[15, 2.5], [20, 7.5], [11.5, 16], [6.5, 11]], { fill: PAPER, lw: 1.3 })}
    {P([[6.5, 11], [11.5, 16], [9, 17.5], [5, 13.5]], { fill: INK, lw: 1 })}
    {P([[5, 13.5], [9, 17.5], [3.5, 17.5]],
      { color: yellow, fill: yellow, lw: 0.5 })}
    {F(2.5, 19.5, 19, 3, yellow)}
  </Svg>
}

// ----- paragraph group -----

export function BulletList(p: IconProps) {
  return <Svg {...p}>{[6, 12, 18].map(y => <g key={y}>
    {D(4.5, y, 1.8, BLUE)}{L(9, y, 21, y, INK, 1.4)}</g>)}</Svg>
}

export function NumberedList(p: IconProps) {
  return <Svg {...p}>{[5.5, 12, 18.5].map((y, k) => <g key={y}>
    {T([0, y - 5, 8, 10], String(k + 1), { size: 8, bold: true, color: BLUE })}
    {L(9, y, 21, y, INK, 1.4)}</g>)}</Svg>
}

export function MultilevelList(p: IconProps) {
  return <Svg {...p}>
    {T([0, 0.5, 7, 10], '1', { size: 7.5, bold: true, color: BLUE })}{L(8, 5, 21, 5, INK, 1.4)}
    {T([3, 7, 10, 10], 'a', { size: 7.5, bold: true, color: BLUE })}{L(11, 12, 21, 12, INK, 1.4)}
    {T([6, 13.5, 13, 10], 'i', { size: 7.5, bold: true, color: BLUE })}{L(14, 19, 21, 19, INK, 1.4)}
  </Svg>
}

function IndentIcon({ inc, ...p }: IconProps & { inc: boolean }) {
  return <Svg {...p}>
    {L(3, 4, 21, 4, INK, 1.4)}{L(11, 9.5, 21, 9.5, INK, 1.4)}{L(11, 14.5, 21, 14.5, INK, 1.4)}{L(3, 20, 21, 20, INK, 1.4)}
    {inc ? <>{L(2.5, 12, 8.5, 12, BLUE, 1.5)}{P([[6, 9.5], [8.8, 12], [6, 14.5]], { closed: false, lw: 1.5, color: BLUE })}</>
      : <>{L(3, 12, 9, 12, BLUE, 1.5)}{P([[5.5, 9.5], [2.7, 12], [5.5, 14.5]], { closed: false, lw: 1.5, color: BLUE })}</>}
  </Svg>
}
export const IndentDec = (p: IconProps) => <IndentIcon {...p} inc={false} />
export const IndentInc = (p: IconProps) => <IndentIcon {...p} inc />

export function LineSpacing(p: IconProps) {
  return <Svg {...p}>
    {L(10, 5, 21, 5, INK, 1.4)}{L(10, 10, 21, 10, INK, 1.4)}{L(10, 15, 21, 15, INK, 1.4)}{L(10, 20, 21, 20, INK, 1.4)}
    {L(5, 4, 5, 21, BLUE, 1.3)}{P([[2.5, 6.5], [5, 3.5], [7.5, 6.5]], { closed: false, lw: 1.3, color: BLUE })}
    {P([[2.5, 18.5], [5, 21.5], [7.5, 18.5]], { closed: false, lw: 1.3, color: BLUE })}
  </Svg>
}

// Borders: the dotted grid of a box with the chosen sides drawn solid.
export function ParaBorders({ arg, ...p }: IconProps) {
  const a = arg || 'bottom'
  const dot = (x1: number, y1: number, x2: number, y2: number) => L(x1, y1, x2, y2, '#9aa0a6', 0.9, '1 1.6')
  const solid = (x1: number, y1: number, x2: number, y2: number) => L(x1, y1, x2, y2, INK, 1.6)
  const top = a === 'top' || a === 'topbottom' || a === 'box'
  const bot = a === 'bottom' || a === 'topbottom' || a === 'box'
  const side = a === 'box'
  return <Svg {...p}>
    {dot(12, 4, 12, 20)}{dot(4, 12, 20, 12)}
    {top ? solid(4, 4, 20, 4) : dot(4, 4, 20, 4)}
    {bot ? solid(4, 20, 20, 20) : dot(4, 20, 20, 20)}
    {side ? solid(4, 4, 4, 20) : dot(4, 4, 4, 20)}
    {side ? solid(20, 4, 20, 20) : dot(20, 4, 20, 20)}
  </Svg>
}

function Align({ widths, ...p }: IconProps & { widths: Pt[] }) {
  return <Svg {...p}>{widths.map(([x1, x2], k) => <g key={k}>
    {L(x1, 5 + k * 4.6, x2, 5 + k * 4.6, INK, 1.4)}</g>)}</Svg>
}

export function AlignLeft(p: IconProps) {
  return <Align {...p} widths={[[3, 21], [3, 14], [3, 21], [3, 12]]} />
}
export function AlignCenter(p: IconProps) {
  return <Align {...p} widths={[[3, 21], [7, 17], [3, 21], [8, 16]]} />
}
export function AlignRight(p: IconProps) {
  return <Align {...p} widths={[[3, 21], [10, 21], [3, 21], [12, 21]]} />
}
export function AlignJustify(p: IconProps) {
  return <Align {...p} widths={[[3, 21], [3, 21], [3, 21], [3, 21]]} />
}

export function FormattingMarks(p: IconProps) {
  return <Letter {...p} s='¶' />
}

export function GalleryMore(p: IconProps) {
  return <Svg {...p}>{P([[5, 9], [12, 16], [19, 9]], { closed: false, lw: 2 })}
  </Svg>
}

export function SpellCheck(p: IconProps) {
  return <Svg {...p}>{T([0, 0, 24, 15], 'ABC', { size: 8.5, bold: true })}
    {P([[5, 16.5], [9.5, 20.5], [19, 11.5]],
      { color: BLUE, closed: false, lw: 2 })}</Svg>
}

// Abbreviation: "XPS" over a short line, as it stands for something longer.
export function AbbreviationIcon(p: IconProps) {
  return <Svg {...p}>{T([0, 3, 24, 11], 'XPS', { size: 9, bold: true, color: BLUE })}{L(3, 17, 21, 17, INK, 1)}{L(3, 20.5, 15, 20.5, INK, 1)}</Svg>
}
// List of abbreviations: rows of short forms and what they stand for.
export function AbbreviationListIcon(p: IconProps) {
  return <Svg {...p}>{[5, 11, 17].map(y => <g key={y}>{L(3, y, 8, y, BLUE, 2)}{L(10, y, 21, y, INK, 1)}</g>)}</Svg>
}

// The document's language: "A" and "文" side by side.
export function DocLanguageIcon(p: IconProps) {
  return <Svg {...p}>{T([1, 3, 12, 13], 'A', { size: 11, bold: true })}{T([11, 8, 12, 14], '文', { size: 10, color: BLUE })}</Svg>
}

// Thesaurus: an open book.
export function ThesaurusIcon(p: IconProps) {
  return <Svg {...p}>{P([[12, 6], [7, 4], [2.5, 4.5], [2.5, 19], [7, 18.5], [12, 20.5], [17, 18.5], [21.5, 19], [21.5, 4.5], [17, 4], [12, 6]], { fill: PAPER })}
    {L(12, 6, 12, 20.5, INK, 1.1)}
    {[8.5, 11.5, 14.5].map(y => <g key={y}>{L(4.5, y, 10, y + 0.6, BLUE, 1)}{L(14, y + 0.6, 19.5, y, BLUE, 1)}</g>)}</Svg>
}

// Grammar: a word with Word's blue double underline.
export function GrammarCheck(p: IconProps) {
  return <Svg {...p}>{T([0, 2, 24, 13], 'Abc', { size: 9, bold: true })}
    {L(4, 17, 20, 17, BLUE, 1.3)}{L(4, 20, 20, 20, BLUE, 1.3)}</Svg>
}

// The Spelling panel: a word underlined in red, then the list of the
// others.
export function SpellingList(p: IconProps) {
  return <Svg {...p}>{T([0, 0, 24, 12], 'abc', { size: 8, bold: true })}
    {P([[4, 13.5], [6, 12], [8, 13.5], [10, 12], [12, 13.5], [14, 12], [16, 13.5], [18, 12], [20, 13.5]],
      { color: '#d8000c', closed: false, lw: 1.2 })}
    {L(4, 17, 20, 17, BLUE, 1.4)}{L(4, 20.5, 15, 20.5, BLUE, 1.4)}</Svg>
}

// ----- review -----

export function Comment(p: IconProps) {
  return <Svg {...p}>
    {P([[3, 4], [21, 4], [21, 16], [11, 16], [6.5, 20.5], [6.5, 16], [3, 16]],
      { fill: PAPER })}
    {L(6.5, 8.5, 17.5, 8.5, BLUE, 1.2)}{L(6.5, 11.8, 14, 11.8, BLUE, 1.2)}
  </Svg>
}

export function AcceptChange(p: IconProps) {
  return <Svg {...p}>{P([[4.5, 12.5], [9.5, 17.5], [19.5, 6.5]],
    { closed: false, color: GREEN, lw: 2.4 })}</Svg>
}

export function RejectChange(p: IconProps) {
  return <Svg {...p}>{L(6, 6, 18, 18, RED, 2.4)}{L(18, 6, 6, 18, RED, 2.4)}
  </Svg>
}

export function PrevComment(p: IconProps) {
  return <Svg {...p}>
    {P([[5, 4], [19, 4], [19, 13], [5, 13]], { fill: PAPER, lw: 1.2 })}
    {P([[7, 21], [12, 16], [17, 21]], { color: BLUE, closed: false, lw: 1.8 })}
  </Svg>
}

export function NextComment(p: IconProps) {
  return <Svg {...p}>
    {P([[5, 11], [19, 11], [19, 20], [5, 20]], { fill: PAPER, lw: 1.2 })}
    {P([[7, 3], [12, 8], [17, 3]], { color: BLUE, closed: false, lw: 1.8 })}
  </Svg>
}

export function History(p: IconProps) {
  return <Svg {...p}>{C(12.5, 12.5, 8.5, INK, 1.5, PAPER)}
    {L(12.5, 7.5, 12.5, 12.5, BLUE, 1.7)}{L(12.5, 12.5, 16, 14.5, BLUE, 1.7)}
  </Svg>
}

function Cloud({ up, arrow, ...p }: IconProps & { up: boolean, arrow: string }) {
  const [tip, back] = up ? [11.5, 14.5] : [20.5, 17.5]
  return <Svg {...p}>
    <path d='M6.5,18.5 C1.5,18.5 1.5,11 6.5,11 C7.5,5 16.5,5 17.5,10
      C22.5,10 22.5,18.5 17.5,18.5 Z' stroke={INK} strokeWidth={1.5}
      fill={PAPER} />
    {L(12, 20.5, 12, 11.5, arrow, 1.8)}
    {P([[9, back], [12, tip], [15, back]],
      { color: arrow, closed: false, lw: 1.8 })}
  </Svg>
}

export function Commit(p: IconProps) { return <Cloud {...p} up arrow={BLUE} /> }
export function OverleafSend(p: IconProps) {
  return <Cloud {...p} up arrow={OVERLEAF_GREEN} />
}
export function OverleafGet(p: IconProps) {
  return <Cloud {...p} up={false} arrow={OVERLEAF_GREEN} />
}

export function OverleafZip(p: IconProps) {
  return <Svg {...p}>{Page(4, 2.5, 14, 19)}
    {[5, 8, 11, 14].map(y => <g key={y}>{L(11, y, 13, y, INK, 1.4)}</g>)}
    {L(19, 9, 19, 20, OVERLEAF_GREEN, 1.8)}
    {P([[16, 17], [19, 20], [22, 17]],
      { color: OVERLEAF_GREEN, closed: false, lw: 1.8 })}
  </Svg>
}

export function Branch(p: IconProps) {
  return <Svg {...p}>{L(7, 5, 7, 19)}
    <path d='M17,8 C17,14 7,12 7,17' stroke={INK} strokeWidth={1.5}
      fill='none' />
    {([[7, 5], [7, 19], [17, 7]] as Pt[]).map(([x, y]) =>
      <g key={`${x}-${y}`}>{C(x, y, 2.2, BLUE, 1.5, PAPER)}</g>)}
  </Svg>
}

// References ▸ Style: how references print — "[1]" and an author–year line.
export function ReferenceStyle(p: IconProps) {
  return <Svg {...p}>
    {R(3, 3, 18, 18, { fill: PAPER, color: BLUE, r: 1.5, lw: 1.2 })}
    {T([4, 4, 9, 7], '[1]', { size: 6.5, bold: true, color: BLUE })}
    {L(13, 7.5, 19, 7.5, INK, 1.1)}
    {T([4, 11, 9, 7], 'Aa', { size: 6.5, bold: true, color: INK })}
    {L(13, 14.5, 19, 14.5, INK, 1.1)}{L(6, 18.5, 19, 18.5, INK, 1.1)}
  </Svg>
}

// References ▸ Captions & labels: numbered items with a caption line each.
export function Captions(p: IconProps) {
  return <Svg {...p}>
    {R(3, 3, 7, 5, { fill: TINT, color: BLUE, r: 0.8, lw: 1.1 })}{L(12, 4.5, 21, 4.5, INK, 1.1)}{L(12, 7, 18, 7, BLUE, 1)}
    {R(3, 10, 7, 5, { fill: TINT, color: BLUE, r: 0.8, lw: 1.1 })}{L(12, 11.5, 21, 11.5, INK, 1.1)}{L(12, 14, 18, 14, BLUE, 1)}
    {R(3, 17, 7, 5, { fill: TINT, color: BLUE, r: 0.8, lw: 1.1 })}{L(12, 18.5, 21, 18.5, INK, 1.1)}{L(12, 21, 18, 21, BLUE, 1)}
  </Svg>
}

// Review ▸ Co-authors: two people, side by side.
export function CoAuthors(p: IconProps) {
  return <Svg {...p}>
    {C(15.5, 7.5, 3, GREEN, 1.5, PAPER)}
    <path d='M9.5,20 C9.5,15.5 12,13 15.5,13 C19,13 21.5,15.5 21.5,20 Z' stroke={GREEN} strokeWidth={1.5} fill={PAPER} />
    {C(8.5, 8.5, 3.2, BLUE, 1.5, PAPER)}
    <path d='M2,21 C2,16.2 4.8,13.8 8.5,13.8 C12.2,13.8 15,16.2 15,21 Z' stroke={BLUE} strokeWidth={1.5} fill={PAPER} />
  </Svg>
}

// Share ▸ Edit together: one page, two carets.
export function LiveTogether(p: IconProps) {
  return <Svg {...p}>
    <path d='M4.5,2.5 H19.5 V21.5 H4.5 Z' stroke={BLUE} strokeWidth={1.5} fill={PAPER} />
    <path d='M7.5,8 H11 M7.5,16 H14' stroke={BLUE} strokeWidth={1.5} fill='none' />
    <path d='M12.8,5 V11' stroke={BLUE} strokeWidth={2} fill='none' />
    <path d='M16,13 V19' stroke={GREEN} strokeWidth={2} fill='none' />
  </Svg>
}

// Review ▸ Sync: your copy and theirs, each going to the other.
export function Sync(p: IconProps) {
  return <Svg {...p}>
    <path d='M4.5,11 A7.5,7.5 0 0 1 17.8,6.2' stroke={BLUE} strokeWidth={1.8} fill='none' />
    {P([[18.6, 2.6], [18.4, 6.8], [14.3, 6.2]], { color: BLUE, closed: false, lw: 1.8 })}
    <path d='M19.5,13 A7.5,7.5 0 0 1 6.2,17.8' stroke={GREEN} strokeWidth={1.8} fill='none' />
    {P([[5.4, 21.4], [5.6, 17.2], [9.7, 17.8]], { color: GREEN, closed: false, lw: 1.8 })}
  </Svg>
}

// The blue title bar's Sync with Overleaf: the same arrows, in white.
export function TbSync(p: IconProps) {
  return <Svg {...p}>
    <path d='M4.5,11 A7.5,7.5 0 0 1 17.8,6.2' stroke='#fff' strokeWidth={1.8} fill='none' />
    {P([[18.6, 2.6], [18.4, 6.8], [14.3, 6.2]], { color: '#fff', closed: false, lw: 1.8 })}
    <path d='M19.5,13 A7.5,7.5 0 0 1 6.2,17.8' stroke='#fff' strokeWidth={1.8} fill='none' />
    {P([[5.4, 21.4], [5.6, 17.2], [9.7, 17.8]], { color: '#fff', closed: false, lw: 1.8 })}
  </Svg>
}

// File ▸ Share ▸ GitHub: a cloud with a branch in it.
export function GitHub(p: IconProps) {
  return <Svg {...p}>
    <path d='M6.5,18.5 C3.5,18.5 2,16.6 2,14.6 C2,12.4 3.8,10.8 5.9,10.9 C6.4,7.9 8.9,5.5 12,5.5 C15.3,5.5 17.8,8 18,11 C20.3,11.1 22,12.8 22,14.8 C22,16.9 20.4,18.5 18.2,18.5 Z'
      stroke={BLUE} strokeWidth={1.4} fill={TINT} />
    {L(10, 10, 10, 16, INK, 1.2)}
    <path d='M14.5,11 C14.5,13.5 10,12.8 10,15' stroke={INK} strokeWidth={1.2} fill='none' />
    {C(10, 10, 1.3, INK, 1, PAPER)}{C(10, 16, 1.3, INK, 1, PAPER)}{C(14.5, 10.6, 1.3, INK, 1, PAPER)}
  </Svg>
}

// ----- compile -----

export function CompilePdf(p: IconProps) {
  return <Svg {...p}>{Page(3, 2.5, 13, 18)}
    {P([[13, 11], [21.5, 16], [13, 21]], { color: GREEN, fill: GREEN, lw: 1 })}
  </Svg>
}

export function AutoCompileOn(p: IconProps) {
  return <Svg {...p}>{Arc(12, 12, 8, 60, 290, GREEN, 1.8)}
    {P([[16, 2.5], [19.5, 6], [15, 8]], { color: GREEN, fill: GREEN, lw: 1 })}
    {D(12, 12, 2, GREEN)}</Svg>
}

// Fast LaTeX: a lightning bolt.
export function FastLatex(p: IconProps) {
  return <Svg {...p}>{P([[13.5, 2], [5.5, 13.5], [11, 13.5], [9.5, 22], [18.5, 9.5], [12.8, 9.5], [13.5, 2]], { color: '#C77700', fill: '#F5B400', lw: 1 })}</Svg>
}

export function AutoCompileOff(p: IconProps) {
  return <Svg {...p}>{Arc(12, 12, 8, 60, 290, INK, 1.8)}
    {L(4, 20, 20, 4, RED, 1.8)}</Svg>
}

function pictureParts() {
  return <g>
    {R(3, 4.5, 18, 15, { fill: PAPER })}
    {P([[4.5, 18], [10, 11], [14, 15.5], [16.5, 13], [19.5, 18]],
      { color: BLUE, fill: TINT, lw: 1.2 })}
    {D(16, 8.5, 1.8, '#f2b01e')}
  </g>
}

export function CompileNoImages(p: IconProps) {
  return <Svg {...p}>{pictureParts()}{L(3, 21, 21, 3, RED, 1.8)}</Svg>
}

// Review ▸ Decisions: a list with a tick and a cross.
export function ReviewLog(p: IconProps) {
  return <Svg {...p}>{Page(4, 2.5, 16, 19)}
    {P([[6.5, 8], [8, 9.5], [10.5, 6.5]], { color: GREEN, lw: 1.5 })}{L(12, 8, 17.5, 8, '#9aa8bd', 1.2)}
    {L(6.8, 12.3, 9.8, 15.3, RED, 1.5)}{L(9.8, 12.3, 6.8, 15.3, RED, 1.5)}{L(12, 14, 17.5, 14, '#9aa8bd', 1.2)}
    {P([[6.5, 18], [8, 19.5], [10.5, 16.5]], { color: GREEN, lw: 1.5 })}</Svg>
}

// Chapters: three stacked pages, the front one ticked.
export function Chapters(p: IconProps) {
  return <Svg {...p}>{Page(8, 2, 12, 15)}{Page(5.5, 4.5, 12, 15)}{Page(3, 7, 12, 15)}
    {L(5, 11, 12, 11, '#9aa8bd', 1.2)}{L(5, 14, 12, 14, '#9aa8bd', 1.2)}
    {P([[5, 18], [7, 20], [11, 16.5]], { color: GREEN, lw: 1.8 })}</Svg>
}

// Do not compile: a page of greyed lines and a red no-entry sign.
export function NoCompile(p: IconProps) {
  return <Svg {...p}>{Page(3, 2.5, 13, 18)}
    {L(5.5, 7, 13.5, 7, '#b5b5b5', 1.4)}{L(5.5, 10, 13.5, 10, '#b5b5b5', 1.4)}{L(5.5, 13, 11, 13, '#b5b5b5', 1.4)}
    <circle cx={16.5} cy={16.5} r={5} stroke={RED} strokeWidth={1.8} fill={PAPER} />
    {L(13, 20, 20, 13, RED, 1.8)}</Svg>
}

export function CompileRange(p: IconProps) {
  return <Svg {...p}>{Page(5, 2.5, 14, 19)}{F(6, 8, 12, 7, TINT)}
    {L(3, 8, 21, 8, BLUE, 1.4)}{L(3, 15, 21, 15, BLUE, 1.4)}</Svg>
}

// ----- insert -----

export function Figure(p: IconProps) {
  return <Svg {...p}>{pictureParts()}</Svg>
}

export function Table(p: IconProps) {
  return <Svg {...p}>
    {R(3, 4, 18, 16, { fill: PAPER, r: 1 })}
    {F(3.8, 4.8, 16.4, 4, TINT)}
    {L(3, 9, 21, 9, INK, 1)}{L(3, 14.5, 21, 14.5, INK, 1)}
    {L(9, 4, 9, 20, INK, 1)}{L(15, 4, 15, 20, INK, 1)}
  </Svg>
}

export function Drawing(p: IconProps) {
  return <Svg {...p}>
    <ellipse cx={7.5} cy={7.5} rx={4.5} ry={4.5} stroke={BLUE}
      strokeWidth={1.5} fill={TINT} />
    {R(11, 11, 10, 9, { color: INK, fill: PAPER, r: 0.8 })}
    {P([[5, 21], [9, 14], [13, 21]], { color: INK, fill: PAPER })}
  </Svg>
}

export function FlowchartBuilder(p: IconProps) {
  return <Svg {...p}>
    {R(7, 2.5, 10, 5, { fill: TINT, color: BLUE, r: 1 })}
    {L(12, 7.5, 12, 10.5, INK, 1.2)}
    {P([[12, 10.5], [16.5, 13.5], [12, 16.5], [7.5, 13.5]], { fill: PAPER })}
    {L(12, 16.5, 12, 18.5, INK, 1.2)}
    {R(7, 18.5, 10, 3.5, { fill: TINT, color: BLUE, r: 1 })}
  </Svg>
}

export function Link(p: IconProps) {
  return <Svg {...p}>
    {R(2.5, 8.5, 11, 7, { color: BLUE, r: 3.5, lw: 1.8 })}
    {R(10.5, 8.5, 11, 7, { color: INK, r: 3.5, lw: 1.8 })}
  </Svg>
}

export function Footnote(p: IconProps) {
  return <Svg {...p}>{T([0, 0, 17, 15], 'ab', { size: 11 })}
    {T([14, 0, 9, 9], '1', { size: 7.5, bold: true, color: BLUE })}
    {L(3, 17, 11, 17, INK, 1)}{L(3, 20.5, 20, 20.5, BLUE, 1.2)}</Svg>
}

// Review ▸ Your name: a person with a name tag.
export function YourName(p: IconProps) {
  return <Svg {...p}>
    {C(9, 7, 3.5, INK, 1.4, TINT)}
    <path d='M2.5,20 C2.5,14.5 15.5,14.5 15.5,20 Z' stroke={INK} strokeWidth={1.4} fill={TINT} />
    {R(13, 11, 9, 6, { fill: PAPER, color: BLUE, r: 1, lw: 1.3 })}
    {L(15, 14, 20, 14, BLUE, 1.2)}
  </Svg>
}

// Help ▸ Buy me a coffee: a take-away cup with steam.
export function Coffee(p: IconProps) {
  return <Svg {...p}>
    <path d='M6,9 L18,9 L16.5,21 L7.5,21 Z' stroke={INK} strokeWidth={1.4} fill='#ffdd00' />
    {R(5, 6.5, 14, 2.5, { fill: PAPER, color: INK, r: 1, lw: 1.3 })}
    <path d='M9.5,5 C8.5,3.8 10.5,3 9.5,1.5 M13.5,5 C12.5,3.8 14.5,3 13.5,1.5' stroke={INK} strokeWidth={1} fill='none' />
    {L(7.8, 13, 16.2, 13, INK, 1)}{L(7.5, 16.5, 16.5, 16.5, INK, 1)}
  </Svg>
}

// References ▸ Insert citation: a line of text with a blue citation
// mark "[1]" being put in at the caret, and a green plus.
export function Citation(p: IconProps) {
  return <Svg {...p}>
    {L(2.5, 6, 13, 6, INK, 1.3)}{L(2.5, 10, 9, 10, INK, 1.3)}
    {L(2.5, 18.5, 21, 18.5, INK, 1.3)}
    {L(10.5, 7.5, 10.5, 13, BLUE, 1.4)}
    {R(11.5, 8.5, 10, 7, { fill: TINT, color: BLUE, r: 1.5, lw: 1.3 })}
    {T([11.5, 8.5, 10, 7], '[1]', { size: 5.8, bold: true, color: BLUE })}
    {L(18.5, 1.5, 18.5, 6.5, GREEN, 1.8)}{L(16, 4, 21, 4, GREEN, 1.8)}
  </Svg>
}

// References ▸ Reference library: the document's references as books on
// a shelf, the books a reference manager keeps.
export function ManageReferences(p: IconProps) {
  return <Svg {...p}>
    {R(3, 5, 4, 15, { fill: BLUE, color: BLUE, r: 0.6, lw: 1 })}
    {L(3.8, 8, 6.2, 8, PAPER, 1)}{L(3.8, 16.5, 6.2, 16.5, PAPER, 1)}
    {R(8, 3, 4.5, 17, { fill: TINT, color: BLUE, r: 0.6, lw: 1.2 })}
    {L(9, 6.5, 11.5, 6.5, BLUE, 1)}
    {R(13.5, 7, 3.5, 13, { fill: '#c97b1a', color: '#9a5c12', r: 0.6, lw: 1 })}
    <g transform='rotate(-16 19.5 20)'>
      {R(17.6, 6.5, 3.8, 13.5, { fill: GREEN, color: '#0b5a0b', r: 0.6, lw: 1 })}
    </g>
    {L(1.5, 21, 22.5, 21, INK, 1.6)}
  </Svg>
}

// References ▸ From Zotero: a red tile with a Z.
export function RefsZotero(p: IconProps) {
  return <Svg {...p}>
    {R(3, 3, 18, 18, { fill: '#cc2936', color: '#a01f2a', r: 3, lw: 1 })}
    {P([[7.5, 7.5], [16.5, 7.5], [7.5, 16.5], [16.5, 16.5]], { color: '#ffffff', closed: false, lw: 2.2 })}
  </Svg>
}

// References ▸ From Mendeley: a red tile with an M.
export function RefsMendeley(p: IconProps) {
  return <Svg {...p}>
    {R(3, 3, 18, 18, { fill: '#9d1620', color: '#7a1018', r: 9, lw: 1 })}
    {P([[7, 16.5], [7, 8], [12, 13], [17, 8], [17, 16.5]], { color: '#ffffff', closed: false, lw: 2 })}
  </Svg>
}

// References ▸ From EndNote: a page marked EN, with an arrow in.
export function RefsEndNote(p: IconProps) {
  return <Svg {...p}>
    {R(5, 2.5, 14, 19, { fill: PAPER, color: INK, r: 1, lw: 1.3 })}
    {R(5, 2.5, 14, 7.5, { fill: '#1f3864', color: '#1f3864', r: 1, lw: 1 })}
    {T([5, 2.5, 14, 7.5], 'EN', { size: 6, bold: true, color: '#ffffff' })}
    {L(8, 13.5, 16, 13.5, INK, 1)}{L(8, 16.5, 16, 16.5, INK, 1)}{L(8, 19, 13, 19, INK, 1)}
  </Svg>
}

// References ▸ Import file: a page with a green arrow coming in.
// References ▸ Import ▸ KherveRef: a library book marked k.
export function RefsKherveRef(p: IconProps) {
  return <Svg {...p}>{R(4, 3, 15, 18, { fill: '#2b5797', color: '#1d3d6b', lw: 1.2, r: 1.5 })}{F(6, 3.6, 1.2, 16.8, '#9ec5f8')}
    {T([7, 5, 12, 13], 'k', { size: 13, bold: true, color: '#fff', family: 'Georgia, serif' })}</Svg>
}
export function RefsImport(p: IconProps) {
  return <Svg {...p}>{Page(3, 2.5, 13, 19)}
    {L(6, 10, 12, 10, INK, 1)}{L(6, 13, 12, 13, INK, 1)}{L(6, 16, 10, 16, INK, 1)}
    {L(21.5, 8, 21.5, 17, GREEN, 1.8)}
    {P([[18.5, 14], [21.5, 17], [24, 14]], { color: GREEN, closed: false, lw: 1.8 })}
  </Svg>
}

// References ▸ Import ▸ BibTeX: a page marked ".bib", a green arrow in.
export function RefsBib(p: IconProps) {
  return <Svg {...p}>{Page(3, 2.5, 13, 19)}
    {T([3.5, 9, 12, 7], 'bib', { size: 6, bold: true, color: BLUE })}
    {L(6, 17, 12, 17, INK, 1)}
    {L(21.5, 8, 21.5, 17, GREEN, 1.8)}
    {P([[18.5, 14], [21.5, 17], [24, 14]], { color: GREEN, closed: false, lw: 1.8 })}
  </Svg>
}

// References ▸ Bibliography: a page of numbered entries.
export function Bibliography(p: IconProps) {
  return <Svg {...p}>
    {R(4, 2.5, 16, 19, { fill: PAPER, r: 1 })}
    {T([5, 4, 5, 5], '[1]', { size: 4.5, bold: true, color: BLUE })}
    {L(10.5, 6.5, 18, 6.5, INK, 1)}
    {L(10.5, 8.8, 16, 8.8, INK, 1)}
    {T([5, 11, 5, 5], '[2]', { size: 4.5, bold: true, color: BLUE })}
    {L(10.5, 13.5, 18, 13.5, INK, 1)}
    {L(10.5, 15.8, 15, 15.8, INK, 1)}
  </Svg>
}

export function CrossRef(p: IconProps) {
  return <Svg {...p}>
    {P([[6, 3], [18, 3], [18, 21], [12, 16.5], [6, 21]],
      { fill: TINT, color: BLUE })}
    {L(9, 8, 15, 8, INK, 1)}
  </Svg>
}

export function MathInline(p: IconProps) {
  return <Svg {...p}>{T([0, 0, 24, 22], 'π',
    { size: 17, color: BLUE, family: SERIF })}</Svg>
}

export function MathBlock(p: IconProps) {
  return <Svg {...p}>{R(2.5, 4.5, 19, 15, { fill: PAPER })}
    {T([2.5, 4.5, 19, 14], 'π', { size: 13, color: BLUE, family: SERIF })}</Svg>
}

export function Symbol(p: IconProps) {
  return <Letter {...p} s='Ω' fs={17} family={SERIF} />
}

export function EquationBuilder(p: IconProps) {
  return <Svg {...p}>
    {T([1, 0, 22, 13], 'x', { size: 10, italic: true, family: SERIF, color: BLUE })}
    {L(5, 12, 19, 12, INK, 1.3)}
    {T([1, 12, 22, 12], 'y', { size: 10, italic: true, family: SERIF, color: BLUE })}
    {R(2, 2, 20, 20, { color: INK, r: 2, lw: 1 })}
  </Svg>
}

export function Chemistry(p: IconProps) {
  return <Svg {...p}>
    {P([[9, 3], [15, 3]], { closed: false })}
    {P([[10, 3], [10, 9], [4.5, 19.5], [5.5, 21], [18.5, 21], [19.5, 19.5],
      [14, 9], [14, 3]], { closed: false })}
    {P([[7, 15], [17, 15], [19, 19.5], [5, 19.5]],
      { color: BLUE, fill: TINT, lw: 0.8 })}
  </Svg>
}

function hexagon(r: number): Pt[] {
  return [0, 1, 2, 3, 4, 5].map(k => {
    const a = (90 + 60 * k) * Math.PI / 180
    return [12 + r * Math.cos(a), 12 + r * Math.sin(a)] as Pt
  })
}

export function ChemfigStructure(p: IconProps) {
  const inner = hexagon(5)
  return <Svg {...p}>{P(hexagon(8), { fill: PAPER })}
    {[0, 2, 4].map(k => <g key={k}>
      {L(inner[k][0], inner[k][1], inner[k + 1][0], inner[k + 1][1], BLUE, 1.3)}
    </g>)}
  </Svg>
}

function Columns({ n, ...p }: IconProps & { n: number }) {
  const gap = 1.8
  const w = (14 - gap * (n - 1)) / n
  const cols = Array.from({ length: n }, (_, k) => 5 + k * (w + gap))
  return <Svg {...p}>{R(3, 3, 18, 18, { fill: PAPER, r: 1, lw: 1.2 })}
    {cols.map(x => [6.5, 9.5, 12.5, 15.5, 18.5].map(y =>
      <g key={`${x}-${y}`}>{L(x, y, x + w, y, BLUE, 1)}</g>))}
  </Svg>
}

export function OneColumn(p: IconProps) { return <Columns {...p} n={1} /> }
export function TwoColumns(p: IconProps) { return <Columns {...p} n={2} /> }
export function ThreeColumns(p: IconProps) { return <Columns {...p} n={3} /> }

export function PageBreak(p: IconProps) {
  return <Svg {...p}>
    {P([[5, 2.5], [19, 2.5], [19, 9], [5, 9]], { closed: false })}
    {P([[5, 21.5], [5, 15], [19, 15], [19, 21.5]], { closed: false })}
    {L(2, 12, 22, 12, BLUE, 1.3, '5.2 2.6')}
  </Svg>
}

// Layout ▸ Breaks: the foot of one page and the head of the next, the
// gap between them marked, text lines on each.
export function Breaks(p: IconProps) {
  return <Svg {...p}>
    {P([[4, 2], [4, 9.5], [20, 9.5], [20, 2]], { closed: false, fill: PAPER })}
    {L(7, 5, 17, 5, BLUE, 1.1)}
    {P([[4, 22], [4, 14.5], [20, 14.5], [20, 22]], { closed: false, fill: PAPER })}
    {L(7, 18, 17, 18, BLUE, 1.1)}
    {L(1.5, 12, 22.5, 12, INK, 1, '2 1.6')}
  </Svg>
}

// A column break: two columns, the left one ending early, an arrow on.
export function ColumnBreak(p: IconProps) {
  return <Svg {...p}>{R(3, 3, 18, 18, { fill: PAPER, r: 1, lw: 1.2 })}
    {[6.5, 9.5].map(y => <g key={y}>{L(5.5, y, 11, y, BLUE, 1)}</g>)}
    {[6.5, 9.5, 12.5, 15.5, 18.5].map(y => <g key={y}>{L(13, y, 18.5, y, BLUE, 1)}</g>)}
    {L(5.5, 13, 9.5, 13, INK, 1, '1.5 1')}
    {P([[9, 11.5], [11, 13], [9, 14.5]], { closed: false, lw: 1, color: INK })}
  </Svg>
}

// A section break to the next page or the next odd page: a page with a
// number at its foot.
function SectionPage({ label, ...p }: IconProps & { label: string }) {
  return <Svg {...p}>{Page(5, 2.5, 14, 19)}
    {[7, 10, 13].map(y => <g key={y}>{L(7.5, y, 16.5, y, BLUE, 1)}</g>)}
    {T([5, 15, 14, 6], label, { size: 6.5, bold: true, color: INK })}</Svg>
}
export const SectionNext = (p: IconProps) => <SectionPage {...p} label="→" />
export const SectionOdd = (p: IconProps) => <SectionPage {...p} label="1 3" />

// Line Numbers: lines of text with their numbers in the margin.
export function LineNumbers(p: IconProps) {
  return <Svg {...p}>
    {T([1, 2.5, 6, 8], '1', { size: 7, color: BLUE })}
    {T([1, 9.5, 6, 8], '2', { size: 7, color: BLUE })}
    {T([1, 16, 6, 8], '3', { size: 7, color: BLUE })}
    {[6.5, 13.5, 20].map(y => <g key={y}>{L(9, y, 22, y, INK, 1.3)}</g>)}
  </Svg>
}

// Hyphenation: "a-" over "bc", a word broken at a line end.
export function Hyphenation(p: IconProps) {
  return <Svg {...p}>
    {T([7, 1, 14, 11], 'a-', { size: 9, color: INK, align: 'left' })}
    {T([2, 12, 14, 11], 'bc', { size: 9, color: INK, align: 'left' })}
    {L(13.5, 6.5, 16.5, 6.5, BLUE, 1.6)}
  </Svg>
}

// ----- Header & Footer (Word's tab) -----

// A page with its header (or footer) band shaded orange, as Word's.
function BandPage({ foot, ...p }: IconProps & { foot: boolean }) {
  return <Svg {...p}>{Page(4, 2, 16, 20, 3)}
    {foot ? F(5, 16.5, 14, 4.5, '#f4b183') : F(5, 3, 11.5, 4.5, '#f4b183')}
    {foot ? L(4.5, 16, 19.5, 16, '#c55a11', 1) : L(4.5, 8, 19.5, 8, '#c55a11', 1)}
    {[10.5, 13].map(y => <g key={y}>{L(7, foot ? y - 1 : y, 17, foot ? y - 1 : y, INK, 1)}</g>)}
  </Svg>
}
export const HfHeader = (p: IconProps) => <BandPage {...p} foot={false} />
export const HfFooter = (p: IconProps) => <BandPage {...p} foot />
export function HfPageNum(p: IconProps) {
  return <Svg {...p}>{Page(4, 2, 16, 20, 3)}
    {T([4, 6, 16, 12], '#', { size: 11, bold: true, color: BLUE })}</Svg>
}
export function HfDateTime(p: IconProps) {
  return <Svg {...p}>{R(3, 4, 15, 14, { fill: PAPER })}{L(3, 8, 18, 8, INK, 1.2)}
    {L(7, 2.5, 7, 6, INK, 1.4)}{L(14, 2.5, 14, 6, INK, 1.4)}
    <circle cx={17} cy={17} r={5} fill={PAPER} stroke={BLUE} strokeWidth={1.3} />
    {L(17, 17, 17, 14, BLUE, 1.2)}{L(17, 17, 19, 18, BLUE, 1.2)}</Svg>
}
export function HfField(p: IconProps) {
  return <Svg {...p}>{R(2.5, 7, 19, 10, { fill: PAPER, r: 1 })}{F(5, 10, 14, 4, '#c8c8c8')}</Svg>
}
export function HfPicture(p: IconProps) {
  return <Svg {...p}>{R(2.5, 4, 15, 12, { fill: PAPER })}
    {P([[4, 14], [8, 9], [11, 12], [13, 10], [16, 14]], { color: GREEN, closed: false, lw: 1.2 })}
    {R(10, 11, 12, 9, { fill: '#cfe3f7', color: BLUE })}{L(13, 22, 19, 22, INK, 1.2)}</Svg>
}
export const HfGotoHeader = (p: IconProps) => <Svg {...p}>{Page(5, 2, 14, 20, 3)}
  {F(6, 3, 9, 4, '#f4b183')}{L(12, 18, 12, 9.5, BLUE, 1.4)}{P([[9.5, 12], [12, 9.5], [14.5, 12]], { closed: false, color: BLUE, lw: 1.4 })}</Svg>
export const HfGotoFooter = (p: IconProps) => <Svg {...p}>{Page(5, 2, 14, 20, 3)}
  {F(6, 16.5, 12, 4.5, '#f4b183')}{L(12, 5, 12, 13.5, BLUE, 1.4)}{P([[9.5, 11], [12, 13.5], [14.5, 11]], { closed: false, color: BLUE, lw: 1.4 })}</Svg>
const HfStep = ({ up, ...p }: IconProps & { up: boolean }) => <Svg {...p}>{R(4, 3, 16, 18, { fill: PAPER })}
  {F(5, up ? 4 : 15, 14, 5, '#f4b183')}
  {up ? P([[9, 14], [12, 11], [15, 14]], { closed: false, color: BLUE, lw: 1.6 }) : P([[9, 9], [12, 12], [15, 9]], { closed: false, color: BLUE, lw: 1.6 })}</Svg>
export const HfPrev = (p: IconProps) => <HfStep {...p} up />
export const HfNext = (p: IconProps) => <HfStep {...p} up={false} />
export function HfLink(p: IconProps) {
  return <Svg {...p}>{R(3, 3, 12, 8, { fill: PAPER })}{R(9, 13, 12, 8, { fill: PAPER })}
    {L(7, 11, 7, 17, INK, 1.2)}{L(7, 17, 9, 17, INK, 1.2)}</Svg>
}
export function HfClose(p: IconProps) {
  return <Svg {...p}>{R(3, 3, 18, 18, { fill: '#c42b1c', color: '#c42b1c', r: 2 })}
    {L(8, 8, 16, 16, '#fff', 2)}{L(16, 8, 8, 16, '#fff', 2)}</Svg>
}
const HfPos = ({ foot, ...p }: IconProps & { foot: boolean }) => <Svg {...p}>
  {F(3, foot ? 14 : 4, 18, 6, '#9dc3e6')}{L(3, foot ? 21 : 3, 21, foot ? 21 : 3, INK, 1.2)}
  {L(12, foot ? 13 : 11, 12, foot ? 20 : 4, INK, 1)}
  {P(foot ? [[10, 18], [12, 20], [14, 18]] : [[10, 6], [12, 4], [14, 6]], { closed: false, lw: 1 })}</Svg>
export const HfTop = (p: IconProps) => <HfPos {...p} foot={false} />
export const HfBottom = (p: IconProps) => <HfPos {...p} foot />

export function HorizontalRule(p: IconProps) {
  return <Svg {...p}>{L(4, 6, 20, 6, INK, 1)}{L(4, 18, 20, 18, INK, 1)}
    {L(2.5, 12, 21.5, 12, BLUE, 2)}</Svg>
}

// A calendar page: the \\maketitle date.
export function TitleDate(p: IconProps) {
  return <Svg {...p}>{R(4, 5, 16, 15, { fill: PAPER })}{L(4, 9.5, 20, 9.5, BLUE, 2)}
    {L(8, 3, 8, 7, INK, 1.6)}{L(16, 3, 16, 7, INK, 1.6)}
    {L(7.5, 13.5, 16.5, 13.5, INK, 1)}{L(7.5, 16.5, 13, 16.5, INK, 1)}</Svg>
}

// ----- view -----

export function ZoomIn(p: IconProps) {
  return <Svg {...p}>{C(10, 10, 6.5, INK, 1.6, PAPER)}
    {L(15, 15, 21, 21, INK, 2)}{L(7, 10, 13, 10, BLUE, 1.6)}
    {L(10, 7, 10, 13, BLUE, 1.6)}</Svg>
}

export function ZoomOut(p: IconProps) {
  return <Svg {...p}>{C(10, 10, 6.5, INK, 1.6, PAPER)}
    {L(15, 15, 21, 21, INK, 2)}{L(7, 10, 13, 10, BLUE, 1.6)}</Svg>
}

export function FitWidth(p: IconProps) {
  return <Svg {...p}>{R(6, 3, 12, 18, { fill: PAPER, r: 1, lw: 1.2 })}
    {L(2, 12, 22, 12, BLUE, 1.5)}
    {P([[5, 9.5], [2, 12], [5, 14.5]], { color: BLUE, closed: false })}
    {P([[19, 9.5], [22, 12], [19, 14.5]], { color: BLUE, closed: false })}
  </Svg>
}

// One long document split into several: a page, an arrow, three small
// pages (icons.split_documents).
export function SplitDocuments(p: IconProps) {
  return <Svg {...p}>{P([[2, 3], [8.5, 3], [11, 5.5], [11, 21], [2, 21]], { fill: PAPER, lw: 1.2 })}
    {L(4, 8, 9, 8, BLUE, 1)}{L(4, 10.5, 9, 10.5, BLUE, 1)}{L(4, 13, 9, 13, BLUE, 1)}{L(4, 15.5, 9, 15.5, BLUE, 1)}
    {L(12, 12, 15, 12, BLUE, 1.4)}
    {P([[14, 10], [16.5, 12], [14, 14]], { color: BLUE, fill: BLUE })}
    {[2.5, 9.5, 16.5].map(y => <g key={y}>{P([[17, y], [21, y], [22.5, y + 1.5], [22.5, y + 5.5], [17, y + 5.5]], { fill: PAPER, lw: 1.1 })}</g>)}
  </Svg>
}

// The Documents panel: a list of documents beside the page.
export function DocumentsPanel(p: IconProps) {
  return <Svg {...p}>{R(2.5, 4, 19, 16, { fill: PAPER, r: 1.5, lw: 1.2 })}
    {L(9, 4, 9, 20, INK, 1.2)}
    {L(4, 8, 7.5, 8, BLUE, 1.4)}{L(4, 11, 7.5, 11, BLUE, 1.4)}{L(4, 14, 7.5, 14, BLUE, 1.4)}
    {L(11, 8, 19.5, 8, INK, 1)}{L(11, 10.5, 19.5, 10.5, INK, 1)}{L(11, 13, 17, 13, INK, 1)}
  </Svg>
}

// The PDF follows the text: a page and the PDF beside it, linked.
export function PdfFollow(p: IconProps) {
  return <Svg {...p}>{R(2, 4, 8.5, 12, { fill: PAPER, r: 1, lw: 1.2 })}
    {L(4, 7.5, 8.5, 7.5, INK, 1)}{L(4, 10, 8.5, 10, INK, 1)}{L(4, 12.5, 7, 12.5, INK, 1)}
    {R(13.5, 8, 8.5, 12, { fill: PAPER, r: 1, lw: 1.2 })}
    {R(13.5, 8, 8.5, 3.5, { fill: '#d32f2f', r: 1, lw: 0 })}
    {L(9, 18.5, 13, 18.5, BLUE, 1.5)}{L(6, 16, 6, 18.5, BLUE, 1.5)}{L(6, 18.5, 9, 18.5, BLUE, 1.5)}
    {P([[11, 16.8], [13.3, 18.5], [11, 20.2]], { color: BLUE, closed: false })}
  </Svg>
}

export function Heading({ arg = '1', ...p }: IconProps) {
  const level = Number(arg)
  const size = ({ 1: 14, 2: 13, 3: 12 } as Record<number, number>)[level] ?? 11
  return <Svg {...p}>{T([0, 0, 24, 23], `H${level}`,
    { size, bold: true, color: BLUE })}</Svg>
}

// ----- clipboard -----

export function Paste(p: IconProps) {
  return <Svg {...p}>
    {R(4, 4.5, 14, 17, { fill: 'var(--icon-clipboard)', r: 1.5 })}
    {R(8, 2.5, 6, 4, { fill: PAPER, r: 1 })}
    {Page(10, 9, 11, 13, 3)}
    {L(12, 15, 18, 15, BLUE, 1)}{L(12, 17.5, 16.5, 17.5, BLUE, 1)}
  </Svg>
}

export function Cut(p: IconProps) {
  return <Svg {...p}>{L(8, 3, 15.5, 15, INK, 1.6)}{L(16, 3, 8.5, 15, INK, 1.6)}
    {C(7, 18, 3, BLUE, 1.6, PAPER)}{C(17, 18, 3, BLUE, 1.6, PAPER)}</Svg>
}

export function Copy(p: IconProps) {
  return <Svg {...p}>{Page(8, 2.5, 12, 15, 3)}{Page(4, 6.5, 12, 15, 3)}</Svg>
}

// ----- contextual tabs: table, picture, equation, page setup -----

function grid(x = 3, y = 7, w = 14, h = 14) {
  return <g>
    {R(x, y, w, h, { fill: PAPER, r: 0.8, lw: 1.2 })}
    {L(x, y + h / 2, x + w, y + h / 2, INK, 0.9)}
    {L(x + w / 2, y, x + w / 2, y + h, INK, 0.9)}
  </g>
}

function plus(x: number, y: number) {
  return <g>{L(x - 3, y, x + 3, y, BLUE, 1.8)}{L(x, y - 3, x, y + 3, BLUE, 1.8)}</g>
}

function cross(x: number, y: number) {
  return <g>{L(x - 2.8, y - 2.8, x + 2.8, y + 2.8, RED, 1.8)}
    {L(x + 2.8, y - 2.8, x - 2.8, y + 2.8, RED, 1.8)}</g>
}

export function TableRowAbove(p: IconProps) {
  return <Svg {...p}>{grid(3, 9, 18, 12)}{F(3.8, 9.8, 16.4, 5, TINT)}
    {plus(12, 4.5)}</Svg>
}

export function TableRowBelow(p: IconProps) {
  return <Svg {...p}>{grid(3, 3, 18, 12)}{F(3.8, 9.5, 16.4, 4.8, TINT)}
    {plus(12, 19.5)}</Svg>
}

export function TableColLeft(p: IconProps) {
  return <Svg {...p}>{grid(9, 3, 12, 18)}{F(9.8, 3.8, 5, 16.4, TINT)}
    {plus(4.5, 12)}</Svg>
}

export function TableColRight(p: IconProps) {
  return <Svg {...p}>{grid(3, 3, 12, 18)}{F(9.5, 3.8, 4.8, 16.4, TINT)}
    {plus(19.5, 12)}</Svg>
}

export function TableDeleteRow(p: IconProps) {
  return <Svg {...p}>{grid(3, 3, 14, 14)}{F(3.8, 3.8, 12.4, 6.4, '#f6d5d1')}
    {cross(19, 19)}</Svg>
}

export function TableDeleteCol(p: IconProps) {
  return <Svg {...p}>{grid(3, 3, 14, 14)}{F(3.8, 3.8, 6.4, 12.4, '#f6d5d1')}
    {cross(19, 19)}</Svg>
}

export function TableDelete(p: IconProps) {
  return <Svg {...p}>{grid(3, 3, 14, 14)}{cross(19, 19)}</Svg>
}

export function TableStylePlain(p: IconProps) {
  return <Svg {...p}>{R(3, 4, 18, 16, { fill: PAPER, r: 0.5, lw: 1.2 })}
    {L(3, 9, 21, 9, INK, 1)}{L(3, 14.5, 21, 14.5, INK, 1)}
    {L(9, 4, 9, 20, INK, 1)}{L(15, 4, 15, 20, INK, 1)}</Svg>
}

export function TableStyleBooktabs(p: IconProps) {
  return <Svg {...p}>{L(3, 4.5, 21, 4.5, INK, 2)}{L(3, 9, 21, 9, INK, 1)}
    {L(3, 19.5, 21, 19.5, INK, 2)}
    {[12, 15.5].map(y => <g key={y}>{L(5, y, 10, y, BLUE, 1)}
      {L(14, y, 19, y, BLUE, 1)}</g>)}</Svg>
}

export function PictureDelete(p: IconProps) {
  return <Svg {...p}>{R(2.5, 3.5, 15, 12.5, { fill: PAPER })}
    {P([[4, 14.5], [8.5, 9], [12, 12.5], [16, 14.5]],
      { color: BLUE, fill: TINT, lw: 1 })}
    {cross(19, 19)}</Svg>
}

export function PictureEdit(p: IconProps) {
  return <Svg {...p}>{R(2.5, 3.5, 15, 12.5, { fill: PAPER })}
    {P([[19.5, 9.5], [22, 12], [13, 21], [10, 21.5], [10.5, 18.5]],
      { color: BLUE, fill: TINT, lw: 1.3 })}</Svg>
}

export function PictureWidth({ arg = '0.5', ...p }: IconProps) {
  const w = 18 * Number(arg)
  return <Svg {...p}>{R(2, 5, 20, 14, { color: '#999', r: 0.5, lw: 0.8 })}
    {R(12 - w / 2, 8, w, 8, { color: BLUE, fill: TINT, r: 0.5, lw: 1 })}</Svg>
}

export function EquationNumbered(p: IconProps) {
  return <Svg {...p}>{T([0, 0, 15, 24], 'π', { size: 13, color: BLUE, family: SERIF })}
    {T([12, 0, 12, 24], '(1)', { size: 7.5 })}</Svg>
}

export function EquationDelete(p: IconProps) {
  return <Svg {...p}>{T([0, 0, 17, 22], 'π', { size: 15, color: BLUE, family: SERIF })}
    {cross(19, 19)}</Svg>
}

export function PageSize(p: IconProps) {
  return <Svg {...p}>{Page(6, 2.5, 12, 18, 3.5)}
    {L(3.5, 3, 3.5, 20.5, BLUE, 1)}{L(8, 22.5, 16, 22.5, BLUE, 1)}</Svg>
}

// Layout ▸ Margins (Word's): a page, its margins' lines across it and the
// text area in blue.
export function PageMargins(p: IconProps) {
  return <Svg {...p}>{R(3.5, 2, 17, 20, { fill: PAPER, r: 0.5, lw: 1.1 })}
    {L(7, 2, 7, 22, INK, 0.7)}{L(17, 2, 17, 22, INK, 0.7)}{L(3.5, 5.5, 20.5, 5.5, INK, 0.7)}{L(3.5, 18.5, 20.5, 18.5, INK, 0.7)}
    <rect x={7} y={5.5} width={10} height={13} stroke={BLUE} strokeWidth={1.3} fill='none' />
  </Svg>
}

// Layout ▸ Margins: an A4 page with its margins' lines across it and the
// text area outlined, as Word's list draws them. arg is "t,b,l,r" in cm,
// "m..." for Mirrored (two facing pages, left = inside).
export function MarginThumb({ arg = '2.54,2.54,2.54,2.54', ...p }: IconProps) {
  const mirror = arg.startsWith('m')
  const [t, b, l, r] = arg.replace(/^m/, '').split(',').map(Number)
  const LINE = '#9db8d9'
  const page = (x: number, y: number, w: number, h: number, left: number, right: number, key: string) => {
    const s = w / 21
    const xl = x + left * s, xr = x + w - right * s, yt = y + t * s, yb = y + h - b * s
    return <g key={key}>
      {R(x, y, w, h, { fill: PAPER, r: 0.3, lw: 0.8 })}
      {L(xl, y, xl, y + h, LINE, 0.6)}{L(xr, y, xr, y + h, LINE, 0.6)}
      {L(x, yt, x + w, yt, LINE, 0.6)}{L(x, yb, x + w, yb, LINE, 0.6)}
      <rect x={xl} y={yt} width={xr - xl} height={yb - yt} fill='none' stroke={BLUE} strokeWidth={0.9} />
    </g>
  }
  return <Svg {...p}>{mirror
    ? [page(0.8, 4.5, 10.8, 15.2, r, l, 'l'), page(12.4, 4.5, 10.8, 15.2, l, r, 'r')]
    : page(4.5, 2, 15, 21, l, r, 'p')}</Svg>
}

// arg is "<width_in>x<height_in>".
export function PaperThumb({ arg = '8.27x11.69', ...p }: IconProps) {
  const [wi, hi] = arg.split('x').map(Number)
  const s = 19 / Math.max(wi, hi)
  const w = wi * s
  const h = hi * s
  return <Svg {...p}>{Page(12 - w / 2, 12 - h / 2, w, h, 3)}</Svg>
}

// Orientation: a portrait page with a landscape one over it.
export function Orientation(p: IconProps) {
  return <Svg {...p}>{Page(3, 2, 12, 16, 2.5)}{F(8, 11, 14, 10, '#fff')}{Page(8, 11, 14, 10, 2.5)}</Svg>
}

// Space before / after: lines with a blue double arrow above or below.
function SpaceIcon({ after, ...p }: IconProps & { after: boolean }) {
  const lines = after ? [4, 8.5, 13] : [11, 15.5, 20]
  const [a, b] = after ? [15, 21] : [3, 9]
  return <Svg {...p}>
    {lines.map(v => <g key={v}>{L(10, v, 21, v, INK, 1.3)}</g>)}
    {L(5, a, 5, b, BLUE, 1.3)}
    {P([[3, a + 2], [5, a], [7, a + 2]], { closed: false, lw: 1.3, color: BLUE })}
    {P([[3, b - 2], [5, b], [7, b - 2]], { closed: false, lw: 1.3, color: BLUE })}
  </Svg>
}
export const SpaceBefore = (p: IconProps) => <SpaceIcon {...p} after={false} />
export const SpaceAfter = (p: IconProps) => <SpaceIcon {...p} after />

// ----- view tab -----

export function PageView(p: IconProps) {
  return <Svg {...p}>{Page(5, 2.5, 14, 19)}
    {T([5, 5, 14, 9], 'Aa', { size: 7.5, bold: true, color: BLUE })}
    {[15, 17.5].map(y => <g key={y}>{L(7.5, y, 16.5, y, INK, 1)}</g>)}</Svg>
}

// Continuous: a sheet with no top or bottom, its lines running on.
export function ContinuousView(p: IconProps) {
  return <Svg {...p}>{R(5, 0.5, 14, 23, { fill: PAPER, color: PAPER })}
    {L(5, 0.5, 5, 23.5, INK, 1.2)}{L(19, 0.5, 19, 23.5, INK, 1.2)}
    {[3.5, 7, 10.5, 14, 17.5, 21].map((y, i) => <g key={y}>{L(7.5, y, i === 2 ? 13 : 16.5, y, i < 3 ? BLUE : INK, 1.1)}</g>)}</Svg>
}

export function ConsoleView(p: IconProps) {
  return <Svg {...p}>{R(2.5, 4, 19, 16, { fill: '#1e1e1e', r: 1.5 })}
    {P([[6, 9], [9, 12], [6, 15]], { color: '#7ec27e', closed: false })}
    {L(11, 15, 17, 15, '#d4d4d4', 1.4)}</Svg>
}

export function PdfDetach(p: IconProps) {
  return <Svg {...p}>{R(2.5, 6, 13, 15, { fill: PAPER, r: 1 })}
    {R(9, 3, 12.5, 10, { color: BLUE, fill: TINT, r: 1 })}
    {L(13, 11, 19, 5, BLUE, 1.5)}
    {P([[15.5, 5], [19, 5], [19, 8.5]], { color: BLUE, closed: false })}</Svg>
}

export function Theorem(p: IconProps) {
  return <Svg {...p}>{R(3, 3.5, 18, 17, { fill: PAPER, r: 1.2 })}
    {T([5, 4.5, 15, 8], 'Thm', { size: 6.5, bold: true, color: BLUE, align: 'left' })}
    {[14, 17].map(y => <g key={y}>{L(5.5, y, 18.5, y, INK, 1)}</g>)}</Svg>
}

// Move a box or table up / down a block: the block and an arrow.
function MoveBlock(p: IconProps & { down?: boolean }) {
  const d = !!p.down
  return <Svg {...p}>{R(9, d ? 3 : 12, 12, 9, { fill: TINT, color: BLUE, r: 1 })}
    {L(5, d ? 4 : 20, 5, d ? 19 : 5, INK, 1.6)}
    {P(d ? [[2, 15.5], [5, 19.5], [8, 15.5]] : [[2, 8.5], [5, 4.5], [8, 8.5]], { color: INK, lw: 1.6 })}</Svg>
}
export const MoveUp = (p: IconProps) => <MoveBlock {...p} />
export const MoveDown = (p: IconProps) => <MoveBlock {...p} down />

// A coloured box with a title bar (Insert > Box).
export function Callout(p: IconProps) {
  return <Svg {...p}>{R(3, 4, 18, 16, { fill: TINT, color: BLUE, r: 1.5 })}
    {R(3, 4, 18, 4.5, { fill: BLUE, color: BLUE, r: 1.5 })}
    {[13, 16.5].map(y => <g key={y}>{L(5.5, y, 18.5, y, INK, 1)}</g>)}</Svg>
}

export function Caption(p: IconProps) {
  return <Svg {...p}>{R(4, 3, 16, 11, { fill: PAPER, r: 0.8 })}
    {P([[5.5, 12.5], [10, 7.5], [13, 10.5], [18.5, 12.5]],
      { color: BLUE, fill: TINT, lw: 1 })}
    {L(4, 17.5, 20, 17.5, BLUE, 1.6)}{L(6.5, 20.5, 17.5, 20.5, INK, 1.1)}</Svg>
}

// ----- Table Design / Table Layout -----

function miniTable({ rows = 4, cols = 3, x = 2.5, y = 3.5, w = 19, h = 17,
  lines = 'h', header = true, stripes = false }: {
  rows?: number, cols?: number, x?: number, y?: number, w?: number,
  h?: number, lines?: string, header?: boolean, stripes?: boolean
}) {
  const rh = h / rows
  const cw = w / cols
  const out: ReactElement[] = []
  if (header) out.push(F(x, y, w, rh, TINT))
  if (stripes) {
    for (let r = 2; r < rows; r += 2) out.push(F(x, y + r * rh, w, rh, '#e9eef7'))
  }
  if (lines === 'h' || lines === 'grid' || lines === 'book') {
    for (let r = 0; r <= rows; r++) {
      const heavy = lines === 'book' && (r === 0 || r === rows)
      if (lines === 'book' && r > 1 && r < rows) continue
      out.push(L(x, y + r * rh, x + w, y + r * rh, INK, heavy ? 1.6 : 0.9))
    }
  }
  if (lines === 'grid') {
    for (let k = 0; k <= cols; k++) out.push(L(x + k * cw, y, x + k * cw, y + h, INK, 0.9))
  }
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      out.push(L(x + k * cw + 1.5, y + r * rh + rh / 2, x + (k + 1) * cw - 1.5,
        y + r * rh + rh / 2, header && r === 0 ? BLUE : '#9a9a9a', 0.8))
    }
  }
  return <g>{out.map((e, i) => <g key={i}>{e}</g>)}</g>
}

const TABLE_LINES: Record<string, string> = {
  '': 'h', grid: 'grid', plain: 'none', booktabs: 'book', striped: 'book',
}

// Table Design ▸ Fancy styles: arg "banded", "header" or "accent".
export function FancyTableIcon({ arg = 'banded', ...p }: IconProps) {
  const C = '#1F6FB5', x = 2.5, y = 3.5, w = 19, rows = 4, rh = 17 / 4, cols = 3, cw = w / cols
  const out: ReactElement[] = []
  if (arg !== 'accent') out.push(F(x, y, w, rh, C))
  if (arg === 'banded') for (let r = 2; r < rows; r += 2) out.push(F(x, y + r * rh, w, rh, '#d6e4f3'))
  if (arg === 'header') for (let r = 2; r < rows; r++) out.push(L(x, y + r * rh, x + w, y + r * rh, '#bbbbbb', 0.7))
  if (arg === 'accent') { out.push(L(x, y, x + w, y, C, 1.8)); out.push(L(x, y + rh, x + w, y + rh, C, 0.9)) }
  out.push(L(x, y + rows * rh, x + w, y + rows * rh, C, 1.6))
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    out.push(L(x + k * cw + 1.5, y + r * rh + rh / 2, x + (k + 1) * cw - 1.5, y + r * rh + rh / 2,
      r === 0 ? (arg === 'accent' ? C : '#ffffff') : '#9a9a9a', 0.9))
  }
  return <Svg {...p}><g>{out.map((e, i) => <g key={i}>{e}</g>)}</g></Svg>
}

export function TableStyleIcon({ arg = '', ...p }: IconProps) {
  return <Svg {...p}>{miniTable({ lines: TABLE_LINES[arg] ?? 'h',
    stripes: arg === 'striped' })}</Svg>
}

export function TableMerge(p: IconProps) {
  return <Svg {...p}>{R(2.5, 5, 19, 14, { fill: PAPER, r: 0.6, lw: 1.2 })}
    {P([[5, 12], [8, 9.5], [8, 14.5]], { color: BLUE, fill: BLUE, lw: 1 })}
    {P([[19, 12], [16, 9.5], [16, 14.5]], { color: BLUE, fill: BLUE, lw: 1 })}
    {L(8, 12, 16, 12, BLUE, 1.4)}</Svg>
}

export function TableSplit(p: IconProps) {
  return <Svg {...p}>{R(2.5, 5, 19, 14, { fill: PAPER, r: 0.6, lw: 1.2 })}
    {L(12, 5, 12, 19, INK, 1.2)}
    {P([[4.5, 12], [8, 9.5], [8, 14.5]], { color: BLUE, fill: BLUE, lw: 1 })}
    {P([[19.5, 12], [16, 9.5], [16, 14.5]], { color: BLUE, fill: BLUE, lw: 1 })}
  </Svg>
}

// arg "desc" sorts Z to A.
export function SortIcon({ arg = '', ...p }: IconProps) {
  const [top, bottom] = arg === 'desc' ? ['Z', 'A'] : ['A', 'Z']
  return <Svg {...p}>
    {T([2, 1, 10, 11], top, { size: 9, bold: true, color: BLUE })}
    {T([2, 12, 10, 11], bottom, { size: 9, bold: true })}
    {L(16, 4, 16, 20)}
    {P([[12.5, 16.5], [16, 20.5], [19.5, 16.5]], { closed: false })}
  </Svg>
}

export function ShadingIcon({ arg = '#ffeb3b', ...p }: IconProps) {
  return <Svg {...p}>
    {P([[9, 3], [19, 13], [12, 20], [2, 10]], { fill: PAPER, lw: 1.3 })}
    <ellipse cx={20} cy={17} rx={2} ry={2.5} fill='#3aa0ff' />
    {F(2, 21, 20, 2.5, arg)}
  </Svg>
}

export function HeaderRow(p: IconProps) {
  return <Svg {...p}>{miniTable({ rows: 4, cols: 3 })}</Svg>
}

export function RepeatHeader(p: IconProps) {
  return <Svg {...p}>
    {miniTable({ rows: 2, cols: 3, x: 2.5, y: 2, w: 19, h: 8 })}
    {miniTable({ rows: 2, cols: 3, x: 2.5, y: 13.5, w: 19, h: 8 })}
  </Svg>
}

// ----- help tab -----

export function HelpIcon(p: IconProps) {
  return <Svg {...p}>{C(12, 12, 9, BLUE, 1.6, PAPER)}
    {T([3, 3, 18, 18], '?', { size: 13, bold: true, color: BLUE })}</Svg>
}

// The Settings button: a gear.
export function SettingsIcon(p: IconProps) {
  const teeth: string[] = []
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const [c, s] = [Math.cos(a), Math.sin(a)]
    teeth.push(`M${12 + 6.2 * c - 1.4 * s} ${12 + 6.2 * s + 1.4 * c}L${12 + 9 * c - 1.2 * s} ${12 + 9 * s + 1.2 * c}`
      + `L${12 + 9 * c + 1.2 * s} ${12 + 9 * s - 1.2 * c}L${12 + 6.2 * c + 1.4 * s} ${12 + 6.2 * s - 1.4 * c}Z`)
  }
  return <Svg {...p}>
    <path d={teeth.join('')} fill={BLUE} />
    {C(12, 12, 6.6, BLUE, 1.6, PAPER)}
    {C(12, 12, 2.4, BLUE, 1.4, PAPER)}
  </Svg>
}

export function KeyboardIcon(p: IconProps) {
  const keys: Pt[] = []
  for (const y of [9.5, 12.5]) for (let x = 5; x < 20; x += 3) keys.push([x, y])
  return <Svg {...p}>{R(2, 6, 20, 12, { fill: PAPER, r: 2 })}
    {keys.map(([x, y]) => <g key={`${x}-${y}`}>{F(x - 0.9, y - 0.9, 1.8, 1.8, INK)}</g>)}
    {L(8, 15.5, 16, 15.5, BLUE, 1.6)}</Svg>
}

export function WelcomeIcon(p: IconProps) {
  return <Svg {...p}>
    {P([[3, 11.5], [12, 3.5], [21, 11.5]], { closed: false, lw: 1.6 })}
    {P([[5.5, 10], [5.5, 20.5], [18.5, 20.5], [18.5, 10]], { closed: false })}
    {R(10, 14, 4, 6.5, { color: BLUE, fill: TINT, r: 0.5, lw: 1.2 })}
  </Svg>
}

export function UpdateIcon(p: IconProps) {
  return <Svg {...p}>{Arc(12, 12, 8, 100, 300, BLUE, 1.8)}
    {L(12, 7.5, 12, 15.5, INK, 1.6)}
    {P([[9, 12.5], [12, 15.5], [15, 12.5]], { closed: false, lw: 1.6 })}</Svg>
}

export function AboutIcon(p: IconProps) {
  return <Svg {...p}>{C(12, 12, 9, INK, 1.5, PAPER)}{D(12, 7.5, 1.3, BLUE)}
    {L(12, 11, 12, 17, BLUE, 2)}</Svg>
}

// ----- galleries: style tiles, class thumbnails -----

let measureCtx: CanvasRenderingContext2D | null = null

function textWidth(font: string, s: string): number {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d')
  if (!measureCtx) return s.length * 7
  measureCtx.font = font
  return measureCtx.measureText(s).width
}

// Word's Styles gallery: a sample in the style's own look over its name.
const STYLE_LOOK: Record<number, [string, number, boolean, boolean, string]> = {
  0: [SERIF, 11, false, false, 'fg'],
  [-1]: [SERIF, 14, false, false, 'fg'],
  [-2]: [SERIF, 10, false, true, 'fg'],
  [-7]: [SERIF, 9, false, true, 'muted'],
  [-8]: [SERIF, 9, false, false, 'muted'],
  [-3]: [SERIF, 10, true, false, 'fg'],
  [-4]: [SERIF, 9, false, true, 'fg'],
  [-6]: ['Helvetica, Arial, sans-serif', 12, true, false, 'accent'],
  [-5]: [SERIF, 16, true, false, 'accent'],
  1: [SERIF, 15, true, false, 'accent'],
  2: [SERIF, 13, true, false, 'accent'],
  3: [SERIF, 12, true, false, 'accent'],
  4: [SERIF, 11, true, true, 'accent'],
  5: [SERIF, 10, false, true, 'accent'],
}

const UI_FONT = "system-ui, -apple-system, 'Segoe UI', sans-serif"

function elide(s: string, font: string, max: number): string {
  if (textWidth(font, s) <= max) return s
  let t = s
  while (t.length > 1 && textWidth(font, t + '…') > max) t = t.slice(0, -1)
  return t + '…'
}

// arg is "<level>|<name>".
// A menu asks for a square `size`; the tile keeps its 70 x 40 shape in it.
export function StyleTile({ arg = '0|Normal', size, width = size ?? 70,
  height = size ? Math.round(size * 4 / 7) : 40 }: IconProps) {
  const [lv, name] = arg.split('|')
  const level = Number(lv)
  const [family, pt, bold, italic, tone] = STYLE_LOOK[level] ?? STYLE_LOOK[0]
  const color = { fg: FG, accent: BLUE, muted: 'var(--icon-muted)' }[tone]
  const w = width
  const h = height
  let px = pt + 2
  const font = (n: number) =>
    `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}${n}px ${family}`
  // Word shrinks the sample rather than cut it off.
  while (textWidth(font(px), 'AaBbCc') > w - 6 && px > 8) px -= 1
  const label = elide(name, `10px ${UI_FONT}`, w - 2)
  return (
    <svg className='kicon' width={w} height={h} viewBox={`0 0 ${w} ${h}`}
      aria-hidden='true'>
      <text x={w / 2} y={(h - 15) / 2} textAnchor='middle'
        dominantBaseline='central' fontFamily={family} fontSize={px}
        fontWeight={bold ? 700 : 400} fontStyle={italic ? 'italic' : 'normal'}
        fill={color}>AaBbCc</text>
      {(level === 1 || level === -5) &&
        <line x1={8} y1={h - 17.5} x2={w - 8} y2={h - 17.5} stroke={color}
          strokeWidth={1} />}
      <text x={w / 2} y={h - 7} textAnchor='middle' dominantBaseline='central'
        fontFamily={UI_FONT} fontSize={10} fill={FG}>{label}</text>
    </svg>
  )
}

export function NumberedHeadingTile({ width = 70, height = 40 }: IconProps) {
  const w = width
  const h = height
  return (
    <svg className='kicon' width={w} height={h} viewBox={`0 0 ${w} ${h}`}
      aria-hidden='true'>
      <text x={w / 2} y={(h - 15) / 2} textAnchor='middle'
        dominantBaseline='central' fontFamily={SERIF} fontSize={13}
        fontWeight={700} fill={ACCENT}>1.2 Aa</text>
      <text x={w / 2} y={h - 7} textAnchor='middle' dominantBaseline='central'
        fontFamily={UI_FONT} fontSize={10} fill={FG}>Numbered</text>
    </svg>
  )
}

const TWO_COL = new Set(['ieeetran', 'ieeeconf', 'revtex4-2', 'acmart', 'mnras', 'sn-jnl',
  'elsarticle', 'achemso'])
const BOOKISH = new Set(['book', 'report', 'memoir', 'scrbook', 'scrreprt',
  'amsbook', 'elegantbook', 'mimosis', 'hepthesis', 'suftesi', 'toptesi',
  'disser', 'extreport', 'octavo'])

// A miniature first page showing the class's layout, like the page
// previews in Word's template picker. Drawn on a 52 x 66 canvas.
// Examples tab: one picture per gallery category (arg: its slug), on the
// class thumbnails' 52 x 66 canvas, so each button says what it holds.
export function GalleryIcon({ arg = 'articles', size,
  width = size ? Math.round(size * 52 / 66) : 52, height = size ?? 66 }: IconProps) {
  const ink = 'var(--thumb-ink)'
  const t = (x1: number, y1: number, x2: number, y2: number, c = ink, w = 1.2) =>
    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeWidth={w} strokeLinecap='round' />
  const page = (x = 6, y = 3, w = 40, h = 60) =>
    <rect x={x} y={y} width={w} height={h} rx={1.5} fill={PAPER} stroke={INK} strokeWidth={1.6} />
  const text = (x: number, y: number, w: number, n: number, step = 4) =>
    Array.from({ length: n }, (_, k) => t(x, y + k * step, x + (k === n - 1 ? w * 0.6 : w), y + k * step))
  let body: ReactNode
  switch (arg) {
    case 'boxes_elements':
      body = <>{page()}
        <rect x={11} y={9} width={30} height={14} rx={1.5} fill={TINT} stroke={BLUE} strokeWidth={1.4} />
        <rect x={11} y={9} width={30} height={4} fill={BLUE} />
        {text(14, 17, 24, 2)}
        <rect x={11} y={28} width={30} height={12} rx={1.5} fill='#fdecea' stroke={RED} strokeWidth={1.4} />
        {text(14, 32, 24, 2)}
        <rect x={11} y={45} width={30} height={4} rx={2} fill='none' stroke={GREEN} strokeWidth={1.2} />
        <rect x={11} y={45} width={19} height={4} rx={2} fill={GREEN} />
        {text(11, 55, 30, 2)}</>
      break
    case 'articles':
      body = <>{page()}
        {t(16, 10, 36, 10, INK, 2.2)}{t(20, 14, 32, 14)}
        {text(11, 21, 13, 9)}{text(28, 21, 13, 9)}</>
      break
    case 'journals':
      body = <>{page()}
        <rect x={6} y={3} width={40} height={9} fill={BLUE} />
        <text x={26} y={10} textAnchor='middle' fontFamily={SERIF} fontStyle='italic' fontWeight={700} fontSize={7} fill='#fff'>Journal</text>
        {t(13, 17, 39, 17, INK, 1.8)}
        <rect x={11} y={21} width={30} height={8} fill={TINT} stroke='none' />
        {text(13, 23.5, 26, 2, 3)}
        {text(11, 34, 13, 7)}{text(28, 34, 13, 7)}</>
      break
    case 'theses_books':
      body = <>
        <path d='M10 8 h30 a2 2 0 0 1 2 2 v46 a2 2 0 0 1 -2 2 h-30 z' fill={BLUE} stroke={INK} strokeWidth={1.6} />
        <rect x={7} y={8} width={6} height={50} rx={1.5} fill={INK} />
        <rect x={13} y={58} width={29} height={4} fill={PAPER} stroke={INK} strokeWidth={1.2} />
        <rect x={17} y={18} width={21} height={13} fill={PAPER} stroke='none' />
        {t(20, 22, 35, 22, INK, 1.6)}{t(22, 27, 33, 27)}
        {t(18, 44, 37, 44, '#fff', 1.2)}{t(21, 48, 34, 48, '#fff', 1.2)}</>
      break
    case 'lecturers':
      body = <>{page()}
        <path d='M10 22 L25 14 L40 22 L25 30 Z' fill={INK} />
        <path d='M16 25 L16 33 C21 37 29 37 34 33 L34 25 L25 30 Z' fill={INK} />
        {t(38, 22, 38, 33, BLUE, 1.6)}<circle cx={38} cy={34} r={1.6} fill={BLUE} />
        {t(12, 44, 38, 44)}{t(12, 49, 32, 49)}</>
      break
    case 'teachers':
    case 'teaching':
      body = <>{page()}
        {t(14, 10, 38, 10, INK, 2)}
        {[0, 1, 2].map(k => <g key={k}>
          <text x={10} y={23 + k * 14} fontFamily={SANS} fontWeight={700} fontSize={6} fill={INK}>{k + 1}.</text>
          {t(16, 21 + k * 14, 40, 21 + k * 14)}{t(16, 25 + k * 14, 32, 25 + k * 14)}
        </g>)}
        <path d='M30 50 l4 5 l9 -12' fill='none' stroke={RED} strokeWidth={2.6} strokeLinecap='round' strokeLinejoin='round' /></>
      break
    case 'science':
      body = <>
        <path d='M20 6 h12 M22 6 v18 l-12 26 a4 4 0 0 0 3.6 6 h24.8 a4 4 0 0 0 3.6 -6 l-12 -26 v-18' fill={PAPER} stroke={INK} strokeWidth={1.8} strokeLinejoin='round' />
        <path d='M14.5 40 h23 l5.6 12 a2.4 2.4 0 0 1 -2.2 3.4 h-29.8 a2.4 2.4 0 0 1 -2.2 -3.4 z' fill={GREEN} opacity={0.85} />
        <circle cx={22} cy={47} r={1.8} fill='#fff' /><circle cx={29} cy={51} r={1.3} fill='#fff' /><circle cx={33} cy={45} r={1.1} fill='#fff' />
        {t(24, 15, 28, 15)}{t(24, 20, 28, 20)}</>
      break
    case 'letters_cv':
      body = <>
        <rect x={4} y={18} width={44} height={30} rx={2} fill={PAPER} stroke={INK} strokeWidth={1.8} />
        <path d='M5 19.5 L26 36 L47 19.5' fill='none' stroke={INK} strokeWidth={1.6} strokeLinejoin='round' />
        <path d='M5 46.5 L20 32 M47 46.5 L32 32' stroke={INK} strokeWidth={1.2} />
        <rect x={37} y={22} width={7} height={8} fill={RED} /></>
      break
    case 'slides_posters':
      body = <>
        {t(26, 10, 26, 14, INK, 1.6)}
        <rect x={3} y={14} width={46} height={30} rx={1.5} fill={PAPER} stroke={INK} strokeWidth={1.8} />
        <rect x={3} y={14} width={46} height={6} fill={BLUE} />
        <rect x={9} y={26} width={14} height={12} fill={TINT} stroke={BLUE} strokeWidth={1} />
        {text(27, 27, 17, 3, 4)}
        {t(26, 44, 18, 60, INK, 1.8)}{t(26, 44, 34, 60, INK, 1.8)}</>
      break
    case 'planning':
      body = <>
        <rect x={4} y={10} width={44} height={46} rx={2} fill={PAPER} stroke={INK} strokeWidth={1.8} />
        <rect x={4} y={10} width={44} height={10} fill={RED} />
        {t(14, 6, 14, 14, INK, 2.4)}{t(38, 6, 38, 14, INK, 2.4)}
        {[0, 1, 2, 3].map(r => [0, 1, 2, 3, 4].map(c =>
          <rect key={`${r}${c}`} x={8 + c * 8} y={24 + r * 7.5} width={5} height={4.5} fill={r === 1 && c === 2 ? BLUE : TINT} />))}</>
      break
    case 'mine':
      body = <>{page()}
        {text(11, 12, 30, 4)}
        <path d='M26 31 l3.5 7.2 7.9 1.1 -5.7 5.6 1.4 7.9 -7.1 -3.8 -7.1 3.8 1.4 -7.9 -5.7 -5.6 7.9 -1.1 z' fill='#f2b01e' stroke={INK} strokeWidth={1.2} strokeLinejoin='round' /></>
      break
    default:
      body = <>{page()}{text(11, 10, 30, 12)}</>
  }
  return <svg className='kicon' width={width} height={height} viewBox='0 0 52 66' aria-hidden='true'>{body}</svg>
}

// Examples ▸ Save as Template: the page kept, a star on it.
function SaveTemplateIcon(p: IconProps) {
  return <Svg {...p}>
    <path d='M5 2.5 h10 l4 4 v15 h-14 z' fill={PAPER} stroke={INK} strokeWidth={1.5} strokeLinejoin='round' />
    {L(8, 7, 13, 7, INK, 1)}{L(8, 9.5, 15, 9.5, INK, 1)}
    <path d='M12 11.5 l1.6 3.3 3.6 .5 -2.6 2.5 .6 3.6 -3.2 -1.7 -3.2 1.7 .6 -3.6 -2.6 -2.5 3.6 -.5 z' fill='#f2b01e' stroke={INK} strokeWidth={0.9} strokeLinejoin='round' />
  </Svg>
}

// Examples ▸ Take the guided tour: a compass.
function TourIcon(p: IconProps) {
  return <Svg {...p}>
    <circle cx={12} cy={12} r={9.5} fill={PAPER} stroke={INK} strokeWidth={1.5} />
    <polygon points='12,4.5 14.6,12 12,19.5 9.4,12' fill='none' stroke='none' />
    <polygon points='15.8,8.2 13.2,13.2 8.2,15.8 10.8,10.8' fill={TINT} stroke={INK} strokeWidth={1} strokeLinejoin='round' />
    <polygon points='15.8,8.2 13.2,13.2 10.8,10.8' fill={RED} />
    <circle cx={12} cy={12} r={1.1} fill={INK} />
    {L(12, 2.5, 12, 4.2, INK, 1.2)}{L(12, 19.8, 12, 21.5, INK, 1.2)}{L(2.5, 12, 4.2, 12, INK, 1.2)}{L(19.8, 12, 21.5, 12, INK, 1.2)}
  </Svg>
}

export function ClassThumbnail({ arg = 'article', size,
  width = size ? Math.round(size * 52 / 66) : 52, height = size ?? 66 }: IconProps) {
  const c = arg.toLowerCase()
  const w = 52
  const h = 66
  const ink = 'var(--thumb-ink)'
  const acc = ACCENT
  let page = { x: 4, y: 2, w: w - 8, h: h - 4 }
  if (c === 'beamer') page = { x: 2, y: h / 2 - (w - 4) * 0.375, w: w - 4, h: (w - 4) * 0.75 }
  else if (c === 'standalone') page = { x: 10, y: h / 2 - 12, w: w - 20, h: 24 }
  const x0 = page.x + 4
  const y0 = page.y + 4
  const pw = page.w - 8
  const out: ReactElement[] = []
  const lines = (x: number, y: number, width: number, n: number, step = 3.2,
    last = 0.6) => {
    for (let k = 0; k < n; k++) {
      const ww = width * (k === n - 1 ? last : 1)
      out.push(<line x1={x} y1={y + k * step} x2={x + ww} y2={y + k * step}
        stroke={ink} strokeWidth={1} />)
    }
  }
  const bar = (x: number, y: number, width: number, height: number,
    color: string) => out.push(<rect x={x} y={y} width={width} height={height}
      fill={color} />)
  if (c === 'beamer') {
    bar(page.x, page.y, page.w, 7, acc)
    for (let k = 0; k < 3; k++) {
      const yy = page.y + 12 + k * 5
      out.push(<circle cx={x0 + 1} cy={yy} r={0.8} stroke={ink} fill='none' />)
      out.push(<line x1={x0 + 4} y1={yy} x2={x0 + pw * 0.8} y2={yy}
        stroke={ink} strokeWidth={1} />)
    }
  } else if (c === 'letter' || c === 'scrlttr2' || c === 'akletter') {
    lines(x0 + pw * 0.55, y0, pw * 0.45, 3, 3.2, 1)
    lines(x0, y0 + 13, pw * 0.4, 3, 3.2, 1)
    lines(x0, y0 + 26, pw, 8)
  } else if (c === 'moderncv' || c === 'europasscv' || c === 'curve') {
    bar(x0, y0, pw * 0.6, 4, acc)
    for (let k = 0; k < 4; k++) {
      const yy = y0 + 10 + k * 12
      bar(x0, yy, pw * 0.25, 2, acc)
      lines(x0 + pw * 0.32, yy + 1, pw * 0.68, 3, 3.2, 0.8)
    }
  } else if (c === 'tikzposter' || c === 'a0poster') {
    bar(page.x, page.y, page.w, 9, acc)
    const half = (pw - 2) / 2
    for (let col = 0; col < 2; col++) {
      for (let row = 0; row < 2; row++) {
        out.push(<rect x={x0 + col * (half + 2)} y={y0 + 9 + row * 24}
          width={half} height={21} stroke={acc} strokeWidth={0.8} fill='none' />)
      }
    }
  } else if (c === 'standalone') {
    const cx = page.x + page.w / 2
    const cy = page.y + page.h / 2
    out.push(<circle cx={cx - 4} cy={cy} r={5} stroke={acc} strokeWidth={1.2}
      fill='none' />)
    out.push(<rect x={cx + 1} y={cy - 4} width={8} height={8} stroke={acc}
      strokeWidth={1.2} fill='none' />)
  } else if (c.startsWith('tufte')) {
    bar(x0, y0, pw * 0.6, 3, ink)
    lines(x0, y0 + 9, pw * 0.65, 12)
    for (const k of [0, 1, 3]) {
      const yy = y0 + 10 + k * 8
      out.push(<line x1={x0 + pw * 0.75} y1={yy} x2={x0 + pw} y2={yy}
        stroke={ink} strokeWidth={0.6} />)
      out.push(<line x1={x0 + pw * 0.75} y1={yy + 2} x2={x0 + pw * 0.92}
        y2={yy + 2} stroke={ink} strokeWidth={0.6} />)
    }
  } else if (BOOKISH.has(c)) {
    out.push(<text x={x0} y={y0 + 10} fontFamily={SERIF} fontSize={7}
      fontWeight={700} fill={acc}>Chapter 1</text>)
    bar(x0, y0 + 14, pw, 0.8, acc)
    lines(x0, y0 + 21, pw, 10)
  } else if (c === 'exam') {
    for (let k = 0; k < 4; k++) {
      const yy = y0 + 4 + k * 13
      out.push(<text x={x0} y={yy + 2} fontFamily={UI_FONT} fontSize={5}
        fontWeight={700} fill={acc}>{`${k + 1}.`}</text>)
      lines(x0 + 6, yy, pw - 6, 3, 3.2, 0.5)
    }
  } else {
    bar(x0 + pw * 0.15, y0, pw * 0.7, 3, ink)
    lines(x0 + pw * 0.3, y0 + 6, pw * 0.4, 1, 3.2, 1)
    if (TWO_COL.has(c)) {
      const col = (pw - 3) / 2
      lines(x0, y0 + 13, col, 12)
      lines(x0 + col + 3, y0 + 13, col, 12)
    } else {
      lines(x0 + pw * 0.1, y0 + 12, pw * 0.8, 2, 3.2, 1)
      bar(x0, y0 + 21, pw * 0.4, 1.8, acc)
      lines(x0, y0 + 26, pw, 9)
    }
  }
  return (
    <svg className='kicon' width={width} height={height}
      viewBox={`0 0 ${w} ${h}`} aria-hidden='true'>
      <rect x={page.x} y={page.y} width={page.w} height={page.h}
        stroke='#999' strokeWidth={0.8} fill='var(--thumb-paper)' />
      {out.map((e, i) => <g key={i}>{e}</g>)}
    </svg>
  )
}

// arg is a colour, or "none" for the red "no colour" slash.
export function ColorSwatch({ arg = '#ffeb3b', size = 16 }: IconProps) {
  const none = arg === 'none'
  const s = size
  return (
    <svg className='kicon' width={s} height={s} viewBox={`0 0 ${s} ${s}`}
      aria-hidden='true'>
      <rect x={1} y={1} width={s - 2} height={s - 2} rx={3} ry={3}
        stroke='#777' strokeWidth={1} fill={none ? '#ffffff' : arg} />
      {none && <line x1={3} y1={s - 3} x2={s - 3} y2={3} stroke='#d8000c'
        strokeWidth={1.6} />}
    </svg>
  )
}

// ----- app icon: the Kherve family icon kCAD set — a steel-grey blackboard
// with a chalk integral on kTeX's blue, "kTeX" in bold white beneath
// (public/icon.png, the same picture as src-tauri/icons) -----

export function AppIcon({ size = 24 }: IconProps) {
  return (
    <img className='kicon' width={size} height={size} alt='' aria-hidden='true'
      src={`${import.meta.env.BASE_URL}icon.png`} style={{ display: 'block' }} />
  )
}

// ----- equation builder category icons (the older palette) -----

function Eq({ children, ...p }: IconProps & { children: ReactNode }) {
  return <Svg {...p}>{children}</Svg>
}

// Qt point sizes on a 96 dpi screen.
const pt = (n: number) => n * 4 / 3
const MATH = "'Cambria Math', 'STIX Two Math', 'Latin Modern Math', serif"

export function EqFractions(p: IconProps) {
  return <Eq {...p}>
    {T([4, 2, 16, 10], 'a+b', { size: pt(7), italic: true, family: MATH, color: FG })}
    {L(5, 12, 19, 12, FG, 1.4)}
    {T([4, 12, 16, 10], 'c', { size: pt(7), italic: true, family: MATH, color: FG })}
  </Eq>
}

export function EqSums(p: IconProps) {
  return <Eq {...p}>{T([0, 0, 24, 24], 'Σ', { size: pt(16), family: MATH, color: ACCENT })}</Eq>
}

export function EqIntegrals(p: IconProps) {
  return <Eq {...p}>{T([0, -1, 24, 24], '∫', { size: pt(18), family: MATH, color: ACCENT })}</Eq>
}

export function EqScripts(p: IconProps) {
  return <Eq {...p}>
    {T([2, 4, 14, 16], 'x', { size: pt(12), italic: true, family: MATH, color: FG })}
    {T([13, 2, 10, 10], '2', { size: pt(7), italic: true, family: MATH, color: ACCENT, align: 'left' })}
    {T([13, 12, 10, 10], 'i', { size: pt(7), italic: true, family: MATH, color: ACCENT, align: 'left' })}
  </Eq>
}

export function EqDerivatives(p: IconProps) {
  return <Eq {...p}>
    {T([2, 2, 20, 10], 'dy', { size: pt(8), italic: true, family: MATH, color: FG })}
    {L(5, 12, 19, 12, FG, 1.2)}
    {T([2, 12, 20, 10], 'dx', { size: pt(8), italic: true, family: MATH, color: FG })}
  </Eq>
}

export function EqGreek(p: IconProps) {
  return <Eq {...p}>{T([-2, 0, 24, 24], 'αβ', { size: pt(11), italic: true, family: MATH, color: ACCENT })}</Eq>
}

export function EqVectors(p: IconProps) {
  return <Eq {...p}>
    {L(6, 7, 18, 7, ACCENT, 1.4)}{L(15, 4, 18, 7, ACCENT, 1.4)}
    {L(15, 10, 18, 7, ACCENT, 1.4)}
    {T([0, 6, 24, 16], 'x', { size: pt(11), italic: true, family: MATH, color: FG })}
  </Eq>
}

export function EqBrackets(p: IconProps) {
  return <Eq {...p}>
    <path d={arcPath(8, 12, 4, 9, 110, 140)} stroke={ACCENT} strokeWidth={1.6} fill='none' />
    <path d={arcPath(16, 12, 4, 9, -70, 140)} stroke={ACCENT} strokeWidth={1.6} fill='none' />
  </Eq>
}

export function EqRelations(p: IconProps) {
  return <Eq {...p}>{T([0, 0, 24, 24], '≤≥', { size: pt(12), family: MATH, color: FG })}</Eq>
}

export function EqFunctions(p: IconProps) {
  return <Eq {...p}>{T([0, 0, 24, 24], 'sin', { size: pt(10), family: MATH, color: ACCENT })}</Eq>
}

export function EqEnvironments(p: IconProps) {
  return <Eq {...p}>
    {P([[8, 4], [6, 4], [6, 10], [4, 12], [6, 14], [6, 20], [8, 20]],
      { color: ACCENT, closed: false, lw: 1.6 })}
    {L(10, 8, 20, 8, FG, 1.2)}{L(10, 12, 18, 12, FG, 1.2)}{L(10, 16, 20, 16, FG, 1.2)}
  </Eq>
}

// ----- drawing dialog (paint tools) -----

const SOFT = 'var(--icon-soft)'

function pen(color: string, w = 1.6) {
  return { stroke: color, strokeWidth: w, strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const }
}

function poly(pts: Pt[], color: string, w: number, fill = 'none') {
  return <polygon points={pts.map(q => q.join(',')).join(' ')} {...pen(color, w)}
    fill={fill} />
}

const PAINT: Record<string, () => ReactNode> = {
  pointer: () => poly([[6, 3], [6, 19], [10, 15], [13, 21], [15.5, 20],
    [12.5, 14], [18, 14]], FG, 1.4, FG),
  pencil: () => <>{poly([[16, 3], [21, 8], [9, 20], [4, 15]], FG, 1.3, ACCENT2)}
    {poly([[4, 15], [9, 20], [3, 21]], FG, 1.3, FG)}
    {L(14, 5, 19, 10, FG, 1.1)}</>,
  eraser: () => <>{poly([[13, 3], [21, 11], [14, 18], [6, 10]], FG, 1.3, '#f28b9b')}
    {poly([[6, 10], [14, 18], [11, 21], [7, 21], [3, 17], [3, 13]], FG, 1.3, PAPER)}
    {L(11, 21, 21, 21, FG, 1.3)}</>,
  bucket: () => <>{poly([[10, 3], [18, 11], [11, 18], [3, 10]], FG, 1.4, SOFT)}
    {L(10, 3, 8, 1.5, FG, 1.4)}
    <path d='M19.5,13 C22,17 22.5,20 19.5,20.5 C16.5,20 17,17 19.5,13' fill={ACCENT} /></>,
  picker: () => <><circle cx={18} cy={6} r={3.2} {...pen(FG, 1.4)} fill={FG} />
    {L(15, 7, 17, 9, FG, 1.4)}{L(15.5, 8.5, 6, 18, FG, 2.2)}
    {L(6, 18, 4, 20, ACCENT, 2.2)}</>,
  line: () => <>{L(4, 20, 20, 4, FG, 2)}{D(4, 20, 2, ACCENT)}{D(20, 4, 2, ACCENT)}</>,
  arrow: () => <>{L(4, 20, 17, 7, FG, 2)}
    {poly([[21, 3], [19.5, 12], [12, 4.5]], FG, 2, FG)}</>,
  dimension: () => <>{L(3, 7, 3, 19, FG, 1.3)}{L(21, 7, 21, 19, FG, 1.3)}
    {L(4, 13, 20, 13, FG, 1.3)}
    {poly([[4, 13], [8, 11], [8, 15]], FG, 1.3, FG)}
    {poly([[20, 13], [16, 11], [16, 15]], FG, 1.3, FG)}
    {T([4, 3, 16, 9], 'mm', { size: 7, bold: true, color: ACCENT })}</>,
  protractor: () => <><path d='M3,19 A9,14 0 0 1 21,19 Z' {...pen(FG, 1.5)} fill={SOFT} />
    {L(12, 19, 17, 9, ACCENT, 1.5)}</>,
  rect: () => <rect x={3.5} y={5.5} width={17} height={13} {...pen(FG, 1.7)} fill={SOFT} />,
  roundrect: () => <rect x={3.5} y={5.5} width={17} height={13} rx={4} {...pen(FG, 1.7)} fill={SOFT} />,
  circle: () => <circle cx={12} cy={12} r={8} {...pen(FG, 1.7)} fill={SOFT} />,
  ellipse: () => <ellipse cx={12} cy={12} rx={9.5} ry={5.5} {...pen(FG, 1.7)} fill={SOFT} />,
  text: () => <>{T([0, 0, 24, 24], 'T', { size: 19, bold: true, color: FG, family: SERIF })}
    {L(19, 5, 19, 19, ACCENT, 1.2)}</>,
  image: () => <><rect x={3} y={4} width={18} height={16} rx={2} {...pen(FG, 1.4)} fill='none' />
    <polygon points='4.5,18.5 10,11 14,15.5 16,13.5 19.5,18.5' fill={ACCENT} />
    {D(16, 8.5, 2, ACCENT2)}</>,
  group: () => <><rect x={2.5} y={2.5} width={19} height={19} stroke={ACCENT}
    strokeWidth={1.2} strokeDasharray='4.8 2.4' fill='none' />
    <rect x={5} y={5} width={8} height={8} {...pen(FG, 1.5)} fill={SOFT} />
    <circle cx={15} cy={15} r={4} {...pen(FG, 1.5)} fill={SOFT} /></>,
  ungroup: () => <><rect x={3.5} y={3.5} width={8} height={8} {...pen(FG, 1.5)} fill={SOFT} />
    <circle cx={16.5} cy={16.5} r={4} {...pen(FG, 1.5)} fill={SOFT} /></>,
  copy: () => <><rect x={4} y={3} width={11} height={13} rx={1.5} {...pen(FG, 1.4)} fill='none' />
    <rect x={9} y={8} width={11} height={13} rx={1.5} {...pen(FG, 1.4)} fill={PAPER} /></>,
  paste: () => <><rect x={4} y={4} width={16} height={18} rx={2} {...pen(FG, 1.4)} fill={SOFT} />
    <rect x={8.5} y={2} width={7} height={4} rx={1} {...pen(FG, 1.4)} fill={FG} /></>,
  delete: () => <>{L(4, 6, 20, 6, FG, 1.4)}
    <rect x={9.5} y={3} width={5} height={3} {...pen(FG, 1.4)} fill='none' />
    {poly([[6, 6], [18, 6], [17, 21], [7, 21]], FG, 1.4)}
    {L(10, 9.5, 10, 18, FG, 1.4)}{L(14, 9.5, 14, 18, FG, 1.4)}</>,
  grid: () => <>{[4, 10, 16, 22].map(v => <g key={v}>{L(v - 1, 3, v - 1, 21, FG, 1)}
    {L(3, v - 1, 21, v - 1, FG, 1)}</g>)}</>,
  rotate: () => <><path d={arcPath(12, 12, 7, 7, 0, 270)} {...pen(FG, 1.8)} fill='none' />
    <polygon points='15.5,2 15.5,10 9.5,5.5' fill={FG} /></>,
  flowchart: () => <><rect x={7} y={1.5} width={10} height={5} rx={2.5} {...pen(FG, 1.3)} fill={SOFT} />
    {poly([[12, 9], [17, 12.5], [12, 16], [7, 12.5]], FG, 1.3, SOFT)}
    <rect x={7} y={18.5} width={10} height={4.5} {...pen(FG, 1.3)} fill={SOFT} />
    {L(12, 6.5, 12, 9, FG, 1.3)}{L(12, 16, 12, 18.5, FG, 1.3)}</>,
  electrical: () => <>{L(2, 12, 6, 12, FG, 1.5)}
    <polyline points='6,12 7.5,8 10,16 12.5,8 15,16 17.5,8 18.5,12' {...pen(FG, 1.5)} fill='none' />
    {L(18.5, 12, 22, 12, FG, 1.5)}</>,
  maths: () => <>{L(3, 21, 21, 21, FG, 1.3)}{L(3, 21, 3, 3, FG, 1.3)}
    <path d='M4,19 C9,19 10,4 13,4 C16,4 17,17 21,17' {...pen(ACCENT, 1.6)} fill='none' /></>,
  chemistry: () => <>{poly(hexagon(8.5), FG, 1.4)}
    <circle cx={12} cy={12} r={4.8} {...pen(ACCENT, 1.3)} fill='none' /></>,
  canvas: () => <><rect x={5} y={5} width={14} height={14} {...pen(FG, 1.4)} fill='#ffffff' />
    {L(2, 5, 2, 19, ACCENT, 1.4)}{L(5, 22, 19, 22, ACCENT, 1.4)}</>,
}

export const PAINT_TOOLS = Object.keys(PAINT)

export function PaintTool({ arg = 'pointer', ...p }: IconProps) {
  const draw = PAINT[arg]
  return <Svg {...p}>{draw ? draw() : null}</Svg>
}

// Keyed by the icons.py function name, so the ribbon table can name icons
// exactly as mainwindow.py does.
export const ICONS: Record<string, (p: IconProps) => ReactElement> = {
  file_new: FileNew, file_open: FileOpen, file_save: FileSave,
  export_pdf: ExportPdf, export_docx_icon: ExportDocx, printer: Printer, print_preview: PrintPreview,
  project_open: ProjectOpen, undo: Undo, redo: Redo,
  tb_save: TbSave, tb_print: TbPrint, tb_new: TbNew, tb_open: TbOpen, tb_docx: TbDocx, tb_pdf: TbPdf,
  repaginate: Repaginate, mode_editing: ModeEditing, mode_reviewing: ModeReviewing, mode_viewing: ModeViewing, share: ShareIcon, tb_undo: (p: IconProps) => <TbUndoArrow {...p} mirror={false} />,
  tb_redo: (p: IconProps) => <TbUndoArrow {...p} mirror />,
  bold: Bold, italic: Italic, underline: Underline, strike: Strike,
  subscript: Subscript, superscript: Superscript, smallcaps: Smallcaps,
  code: Code, highlight: Highlight, bullet_list: BulletList,
  shapes: Shapes, chart: Chart, smartart: SmartArt, screenshot: Screenshot,
  toc: Toc, table_of_figures: TableOfFigures, update_toc: UpdateToc, remove_toc: RemoveToc,
  themes: Themes, design_colors: DesignColors, design_fonts: DesignFonts, para_spacing: ParaSpacing,
  set_default: SetDefault, watermark: Watermark, page_color: PageColor, page_borders: PageBorders,
  style_set_tile: StyleSetTile,
  draw_tool: DrawTool, eraser_tool: EraserTool, add_pen: AddPen, ink_pen: InkPen,
  pref_general: PrefGeneral, pref_ribbon: PrefRibbon, pref_edit: PrefEdit, pref_autocorrect: PrefAutoCorrect,
  pref_access: PrefAccess, pref_user: PrefUser, pref_files: PrefFiles,
  track_changes: TrackChanges, markup_view: MarkupView, markup_options: MarkupOptions,
  grow_font: GrowFont, shrink_font: ShrinkFont, change_case: ChangeCase, clear_format: ClearFormat,
  font_color: FontColor, underline_style: UnderlineStyle,
  multilevel_list: MultilevelList, indent_dec: IndentDec, indent_inc: IndentInc, line_spacing: LineSpacing,
  para_borders: ParaBorders,
  numbered_list: NumberedList, align_left: AlignLeft,
  align_center: AlignCenter, align_right: AlignRight,
  align_justify: AlignJustify, formatting_marks: FormattingMarks,
  gallery_more: GalleryMore, spell_check: SpellCheck, grammar_check: GrammarCheck, thesaurus: ThesaurusIcon, doc_language: DocLanguageIcon, abbreviation: AbbreviationIcon, abbreviation_list: AbbreviationListIcon, spelling_list: SpellingList, comment: Comment,
  accept_change: AcceptChange, reject_change: RejectChange,
  prev_comment: PrevComment, next_comment: NextComment, history: History,
  commit: Commit, overleaf_send: OverleafSend, overleaf_get: OverleafGet,
  overleaf_zip: OverleafZip, branch: Branch, github: GitHub, coauthors: CoAuthors, live_together: LiveTogether, sync: Sync, tb_sync: TbSync, captions: Captions, reference_style: ReferenceStyle, compile_pdf: CompilePdf,
  auto_compile_on: AutoCompileOn, auto_compile_off: AutoCompileOff, fast_latex: FastLatex,
  compile_no_images: CompileNoImages, compile_range: CompileRange, no_compile: NoCompile, chapters: Chapters, review_log: ReviewLog,
  figure: Figure, table: Table, drawing: Drawing,
  flowchart_builder: FlowchartBuilder, link: Link, footnote: Footnote,
  citation: Citation, manage_references: ManageReferences, refs_zotero: RefsZotero, refs_mendeley: RefsMendeley, coffee: Coffee, your_name: YourName, refs_endnote: RefsEndNote, refs_import: RefsImport, refs_bib: RefsBib, refs_kherveref: RefsKherveRef, bibliography: Bibliography, cross_ref: CrossRef, math_inline: MathInline,
  math_block: MathBlock, symbol: Symbol, equation_builder: EquationBuilder,
  chemistry: Chemistry, chemfig_structure: ChemfigStructure,
  one_column: OneColumn, two_columns: TwoColumns,
  three_columns: ThreeColumns, page_break: PageBreak,
  breaks: Breaks, column_break: ColumnBreak, section_next: SectionNext, section_odd: SectionOdd,
  line_numbers: LineNumbers, hyphenation: Hyphenation,
  hf_header: HfHeader, hf_footer: HfFooter, hf_pagenum: HfPageNum, hf_datetime: HfDateTime, hf_field: HfField,
  hf_picture: HfPicture, hf_goto_header: HfGotoHeader, hf_goto_footer: HfGotoFooter, hf_prev: HfPrev, hf_next: HfNext,
  hf_link: HfLink, hf_close: HfClose, hf_top: HfTop, hf_bottom: HfBottom,
  horizontal_rule: HorizontalRule, title_date: TitleDate, zoom_in: ZoomIn, zoom_out: ZoomOut,
  fit_width: FitWidth, pdf_follow: PdfFollow, documents_panel: DocumentsPanel, split_documents: SplitDocuments, heading: Heading, paste: Paste, cut: Cut, copy: Copy,
  table_row_above: TableRowAbove, table_row_below: TableRowBelow,
  table_col_left: TableColLeft, table_col_right: TableColRight,
  table_delete_row: TableDeleteRow, table_delete_col: TableDeleteCol,
  table_delete: TableDelete, table_style_plain: TableStylePlain,
  table_style_booktabs: TableStyleBooktabs, picture_delete: PictureDelete,
  picture_edit: PictureEdit, picture_width: PictureWidth,
  equation_numbered: EquationNumbered, equation_delete: EquationDelete,
  page_size: PageSize, page_margins: PageMargins, paper_thumb: PaperThumb, margin_thumb: MarginThumb,
  orientation: Orientation, space_before: SpaceBefore, space_after: SpaceAfter,
  page_view: PageView, continuous_view: ContinuousView, console_view: ConsoleView, pdf_detach: PdfDetach,
  theorem: Theorem, callout: Callout, move_up: MoveUp, move_down: MoveDown, caption: Caption, table_style_icon: TableStyleIcon, fancy_table: FancyTableIcon, element: ElementIcon, design_preview: DesignPreview, office: OfficeIcon,
  table_merge: TableMerge, table_split: TableSplit, sort_icon: SortIcon,
  shading_icon: ShadingIcon, header_row: HeaderRow,
  repeat_header: RepeatHeader, help_icon: HelpIcon, settings: SettingsIcon,
  keyboard_icon: KeyboardIcon, welcome_icon: WelcomeIcon,
  update_icon: UpdateIcon, about_icon: AboutIcon, style_tile: StyleTile,
  numbered_heading_tile: NumberedHeadingTile,
  class_thumbnail: ClassThumbnail, gallery_icon: GalleryIcon, tour_icon: TourIcon, save_template_icon: SaveTemplateIcon, color_swatch: ColorSwatch,
  app_icon: AppIcon, paint_tool: PaintTool,
  eq_fractions: EqFractions, eq_sums: EqSums, eq_integrals: EqIntegrals,
  eq_scripts: EqScripts, eq_derivatives: EqDerivatives, eq_greek: EqGreek,
  eq_vectors: EqVectors, eq_brackets: EqBrackets,
  eq_relations: EqRelations, eq_functions: EqFunctions,
  eq_environments: EqEnvironments,
}


// Insert ▸ Elements, Layout ▸ Margin Note, Design ▸ Chapter Titles and
// their tabs' options. arg picks the picture.
const starPath = (cx: number, cy: number, r: number) => Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r
  return `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`
}).join(' ')

export function ElementIcon({ arg = 'checklist', ...p }: IconProps) {
  const box = (x: number, y: number, on: boolean, round = false) => round
    ? <g><circle cx={x + 2.5} cy={y + 2.5} r={2.5} stroke={BLUE} strokeWidth={1.1} fill={on ? '#d6e4f3' : 'none'} />
      {on && <polyline points={`${x + 1},${y + 2.6} ${x + 2.2},${y + 3.8} ${x + 4.2},${y + 1.4}`} stroke={BLUE} strokeWidth={1.2} fill='none' />}</g>
    : <g>{R(x, y, 5, 5, { color: BLUE, lw: 1.1, r: 0.8, fill: on ? '#d6e4f3' : 'none' })}
      {on && <polyline points={`${x + 1},${y + 2.6} ${x + 2.2},${y + 3.8} ${x + 4.2},${y + 1.4}`} stroke={BLUE} strokeWidth={1.2} fill='none' />}</g>
  const bar = (y: number, w: number, h = 3, r = 1.5) => <g><rect x={3} y={y} width={18} height={h} rx={r} fill='#d6e4f3' /><rect x={3} y={y} width={w} height={h} rx={r} fill={BLUE} /></g>
  switch (arg) {
    // The Poster tab: a block is a box with a coloured title bar.
    case 'poster_add': return <Svg {...p}>{R(2, 4, 15, 13, { color: BLUE, lw: 1.2, r: 1, fill: PAPER })}{F(2.6, 4.6, 13.8, 3.4, BLUE)}{L(5, 11, 14, 11, INK, 1)}{L(5, 14, 12, 14, INK, 1)}{C(18.5, 17.5, 4.3, GREEN, 1.2, '#fff')}{L(18.5, 15.2, 18.5, 19.8, GREEN, 1.5)}{L(16.2, 17.5, 20.8, 17.5, GREEN, 1.5)}</Svg>
    case 'poster_all': return <Svg {...p}>{R(2, 2, 20, 20, { lw: 1.1, r: 1, fill: PAPER })}{F(4, 5, 7, 2.2, BLUE)}{R(4, 5, 7, 7, { color: BLUE, lw: 0.9, r: 0.4 })}{F(13, 5, 7, 2.2, '#00838F')}{R(13, 5, 7, 10, { color: '#00838F', lw: 0.9, r: 0.4 })}{F(4, 14, 7, 2.2, '#E65100')}{R(4, 14, 7, 6, { color: '#E65100', lw: 0.9, r: 0.4 })}</Svg>
    case 'poster_dup': return <Svg {...p}>{R(2, 3, 13, 11, { color: BLUE, lw: 1.1, r: 1, fill: PAPER })}{F(2.5, 3.5, 12, 2.8, BLUE)}{R(8, 9, 13, 11, { color: BLUE, lw: 1.1, r: 1, fill: PAPER })}{F(8.5, 9.5, 12, 2.8, BLUE)}{L(10.5, 15.5, 18, 15.5, INK, 0.9)}{L(10.5, 18, 16, 18, INK, 0.9)}</Svg>
    case 'poster_free': return <Svg {...p}>{R(1.5, 1.5, 21, 21, { lw: 1.1, r: 1, fill: PAPER })}{F(3.5, 4, 8, 2, BLUE)}{R(3.5, 4, 8, 6, { color: BLUE, lw: 0.9, r: 0.3 })}{F(12, 8.5, 8.5, 2, '#C62828')}{R(12, 8.5, 8.5, 7, { color: '#C62828', lw: 0.9, r: 0.3 })}{F(5, 14, 9, 2, '#2E7D32')}{R(5, 14, 9, 6, { color: '#2E7D32', lw: 0.9, r: 0.3 })}{P([[8, 10.5], [8, 13], [6.8, 12], [8, 13], [9.2, 12]], { color: INK, lw: 0.9, closed: false })}</Svg>
    case 'poster_front': return <Svg {...p}>{R(2, 2, 12, 11, { color: INK, lw: 1, r: 1, fill: '#e8e8e8' })}{R(9, 9, 13, 12, { color: BLUE, lw: 1.3, r: 1, fill: '#d6e4f3' })}{F(9.6, 9.6, 11.8, 2.6, BLUE)}</Svg>
    case 'poster_back': return <Svg {...p}>{R(9, 9, 13, 12, { color: BLUE, lw: 1.3, r: 1, fill: '#d6e4f3' })}{F(9.6, 9.6, 11.8, 2.6, BLUE)}{R(2, 2, 12, 11, { color: INK, lw: 1, r: 1, fill: '#e8e8e8' })}</Svg>
    case 'poster_full': return <Svg {...p}>{L(2, 3, 2, 21, INK, 1.2)}{L(22, 3, 22, 21, INK, 1.2)}{R(4, 7, 16, 10, { color: BLUE, lw: 1.1, r: 0.8, fill: '#d6e4f3' })}{F(4.5, 7.5, 15, 2.6, BLUE)}</Svg>
    case 'poster_color': return <Svg {...p}>{R(2, 5, 20, 15, { color: '#C62828', lw: 1.2, r: 1, fill: PAPER })}{F(2.6, 5.6, 18.8, 4.2, '#C62828')}{L(5, 13.5, 19, 13.5, INK, 1)}{L(5, 16.5, 15, 16.5, INK, 1)}</Svg>
    case 'poster_scheme': return <Svg {...p}>{R(2, 2, 20, 20, { lw: 1.1, r: 1, fill: '#eef2fb' })}{F(4, 4, 16, 4, '#1F3F7A')}{F(4, 10, 7, 2.2, '#8FA8DC')}{R(4, 10, 7, 9, { color: '#8FA8DC', lw: 0.9, r: 0.3, fill: '#fff' })}{F(13, 10, 7, 2.2, '#8FA8DC')}{R(13, 10, 7, 9, { color: '#8FA8DC', lw: 0.9, r: 0.3, fill: '#fff' })}{D(16.5, 16, 1.6, '#D46A00')}</Svg>
    case 'poster_bg': return <Svg {...p}>{R(3, 2, 18, 20, { lw: 1.1, r: 1, fill: '#dbe7f7' })}{R(6, 6, 12, 6, { color: '#9aa', lw: 0.8, r: 0.3, fill: '#fff' })}{R(6, 14, 12, 5, { color: '#9aa', lw: 0.8, r: 0.3, fill: '#fff' })}</Svg>
    case 'poster_paper': return <Svg {...p}>{R(4, 2, 16, 20, { lw: 1.2, r: 1, fill: PAPER })}{T([4, 7, 16, 10], 'A0', { size: 9, bold: true, color: BLUE })}</Svg>
    case 'poster_orient': return <Svg {...p}>{R(2, 3, 11, 15, { lw: 1.1, r: 0.8, fill: PAPER })}{R(8, 11, 14, 10, { color: BLUE, lw: 1.1, r: 0.8, fill: '#d6e4f3' })}</Svg>
    case 'poster_textsize': return <Svg {...p}>{T([1, 4, 13, 16], 'A', { size: 17, bold: true, color: INK, family: 'Georgia, serif' })}{T([12, 9, 10, 11], 'a', { size: 11, color: BLUE, family: 'Georgia, serif' })}</Svg>
    case 'poster_institute': return <Svg {...p}>{P([[3, 9], [12, 4], [21, 9]], { color: INK, lw: 1.2, fill: '#d6e4f3' })}{L(5, 10, 5, 17, INK, 1.4)}{L(9.7, 10, 9.7, 17, INK, 1.4)}{L(14.3, 10, 14.3, 17, INK, 1.4)}{L(19, 10, 19, 17, INK, 1.4)}{L(3, 19, 21, 19, INK, 1.6)}</Svg>
    case 'checklist': case 'ck_box': case 'ck_circle': {
      const round = arg === 'ck_circle'
      return <Svg {...p}>{box(3, 3, true, round)}{L(10, 5.5, 21, 5.5, INK, 1.2)}{box(3, 10, true, round)}{L(10, 12.5, 19, 12.5, INK, 1.2)}
        {box(3, 17, false, round)}{L(10, 19.5, 20, 19.5, INK, 1.2)}</Svg>
    }
    case 'ck_cols': return <Svg {...p}>{box(2, 4, true)}{L(8, 6.5, 11, 6.5)}{box(2, 13, false)}{L(8, 15.5, 11, 15.5)}{box(13, 4, true)}{L(19, 6.5, 22, 6.5)}{box(13, 13, false)}{L(19, 15.5, 22, 15.5)}</Svg>
    case 'ck_grey': return <Svg {...p}>{box(3, 6, true)}{L(10, 8.5, 21, 8.5, '#aaaaaa', 1.6)}{box(3, 14, false)}{L(10, 16.5, 19, 16.5, INK, 1.6)}</Svg>
    case 'ck_tick': return <Svg {...p}>{box(3, 4, true)}{box(3, 11, true)}{box(3, 18, true)}{L(10, 6.5, 20, 6.5)}{L(10, 13.5, 20, 13.5)}{L(10, 20.5, 20, 20.5)}</Svg>
    case 'ck_untick': return <Svg {...p}>{box(3, 4, false)}{box(3, 11, false)}{box(3, 18, false)}{L(10, 6.5, 20, 6.5)}{L(10, 13.5, 20, 13.5)}{L(10, 20.5, 20, 20.5)}</Svg>
    case 'progress': case 'pg_rounded': return <Svg {...p}>{bar(4, 16)}{bar(10.5, 11)}{bar(17, 6)}</Svg>
    case 'pg_square': return <Svg {...p}>{bar(4, 16, 3, 0)}{bar(10.5, 11, 3, 0)}{bar(17, 6, 3, 0)}</Svg>
    case 'pg_thin': return <Svg {...p}>{bar(5, 16, 1.4, 0.7)}{bar(11.5, 11, 1.4, 0.7)}{bar(18, 6, 1.4, 0.7)}</Svg>
    case 'pg_short': return <Svg {...p}><rect x={3} y={10.5} width={8} height={3} rx={1.5} fill={BLUE} /></Svg>
    case 'pg_medium': return <Svg {...p}><rect x={3} y={10.5} width={13} height={3} rx={1.5} fill={BLUE} /></Svg>
    case 'pg_long': return <Svg {...p}><rect x={3} y={10.5} width={18} height={3} rx={1.5} fill={BLUE} /></Svg>
    case 'pg_percent': return <Svg {...p}>{T([2, 4, 20, 16], '%', { size: 15, bold: true, color: BLUE })}</Svg>
    case 'timeline': case 'tl_vertical': return <Svg {...p}>{L(8, 4, 8, 20, '#9fb6d8', 1.6)}{D(8, 5, 2, BLUE)}{D(8, 12, 2, BLUE)}{D(8, 19, 2, BLUE)}
      {L(12, 5, 21, 5, INK, 1.2)}{L(12, 12, 19, 12, INK, 1.2)}{L(12, 19, 20, 19, INK, 1.2)}{L(2, 5, 5, 5, BLUE, 1.2)}{L(2, 12, 5, 12, BLUE, 1.2)}{L(2, 19, 5, 19, BLUE, 1.2)}</Svg>
    case 'tl_horizontal': return <Svg {...p}>{L(2, 12, 22, 12, '#9fb6d8', 1.6)}{D(5, 12, 2, BLUE)}{D(12, 12, 2, BLUE)}{D(19, 12, 2, BLUE)}
      {L(3.5, 7, 6.5, 7, BLUE, 1.2)}{L(10.5, 7, 13.5, 7, BLUE, 1.2)}{L(17.5, 7, 20.5, 7, BLUE, 1.2)}{L(3, 17, 7, 17)}{L(10, 17, 14, 17)}{L(17, 17, 21, 17)}</Svg>
    case 'tl_add': return <Svg {...p}>{L(8, 4, 8, 20, '#9fb6d8', 1.6)}{D(8, 6, 2, BLUE)}{D(8, 13, 2, BLUE)}{L(12, 6, 20, 6)}{L(12, 13, 18, 13)}
      {L(16, 19, 22, 19, GREEN, 1.8)}{L(19, 16, 19, 22, GREEN, 1.8)}</Svg>
    case 'qrcode': case 'qr_medium': case 'qr_small': case 'qr_large': {
      const k = arg === 'qr_small' ? 0.7 : arg === 'qr_large' ? 1.15 : 1
      const o = 12 - 9 * k, u = 18 * k / 9
      const cells = [[0, 0], [0, 1], [1, 0], [0, 2], [2, 0], [1, 2], [2, 1], [2, 2], [4, 4], [5, 3], [3, 5], [6, 6], [4, 6], [6, 4], [8, 8], [7, 5], [5, 7]]
      const finder = (x: number, y: number) => <g>{R(o + x * u, o + y * u, 3 * u, 3 * u, { color: INK, lw: 1, r: 0 })}{F(o + (x + 1) * u, o + (y + 1) * u, u, u, INK)}</g>
      return <Svg {...p}>{finder(0, 0)}{finder(6, 0)}{finder(0, 6)}{cells.filter(([a, b]) => a > 3 || b > 3).map(([a, b], i) => <g key={i}>{F(o + a * u, o + b * u, u, u, INK)}</g>)}</Svg>
    }
    case 'align_left': return <Svg {...p}>{R(3, 6, 9, 9, { color: BLUE, lw: 1.2, r: 0 })}{L(3, 19, 21, 19, '#aaaaaa', 1)}</Svg>
    case 'align_center': return <Svg {...p}>{R(7.5, 6, 9, 9, { color: BLUE, lw: 1.2, r: 0 })}{L(3, 19, 21, 19, '#aaaaaa', 1)}</Svg>
    case 'align_right': return <Svg {...p}>{R(12, 6, 9, 9, { color: BLUE, lw: 1.2, r: 0 })}{L(3, 19, 21, 19, '#aaaaaa', 1)}</Svg>
    case 'caption': return <Svg {...p}>{R(6, 3, 12, 12, { color: BLUE, lw: 1.2, r: 0 })}{L(5, 19, 19, 19, INK, 1.4)}</Svg>
    case 'code': case 'cd_light': case 'cd_dark': case 'cd_plain': {
      const bg = arg === 'cd_dark' ? '#263238' : arg === 'cd_plain' ? 'none' : '#eef2f6'
      const fg = arg === 'cd_dark' ? '#82aaff' : BLUE
      return <Svg {...p}>{R(2.5, 4, 19, 16, { color: arg === 'cd_plain' ? '#aaaaaa' : '#8a9bb0', fill: bg, lw: 1, r: 1.5 })}
        <polyline points='9,8.5 5.5,12 9,15.5' stroke={fg} strokeWidth={1.6} fill='none' /><polyline points='15,8.5 18.5,12 15,15.5' stroke={fg} strokeWidth={1.6} fill='none' />
        {L(13, 8, 11, 16, arg === 'cd_dark' ? '#eceff1' : INK, 1.3)}</Svg>
    }
    case 'cd_numbers': return <Svg {...p}>{T([1, 2, 6, 6], '1', { size: 6, color: '#888' })}{T([1, 9, 6, 6], '2', { size: 6, color: '#888' })}{T([1, 16, 6, 6], '3', { size: 6, color: '#888' })}
      {L(8, 5, 20, 5, BLUE, 1.3)}{L(8, 12, 17, 12, INK, 1.3)}{L(8, 19, 19, 19, INK, 1.3)}</Svg>
    case 'cd_frame': return <Svg {...p}>{R(3, 4, 18, 16, { color: INK, lw: 1.2, r: 0 })}{L(6, 9, 16, 9, BLUE, 1.3)}{L(6, 14, 18, 14, INK, 1.3)}</Svg>
    case 'cd_title': return <Svg {...p}>{L(7, 3.5, 17, 3.5, INK, 1.6)}{R(3, 7, 18, 13, { color: '#8a9bb0', fill: '#eef2f6', lw: 1, r: 1 })}{L(6, 11, 15, 11, BLUE, 1.2)}{L(6, 15, 17, 15, INK, 1.2)}</Svg>
    case 'cd_lang': return <Svg {...p}>{T([1, 3, 22, 18], 'Py', { size: 11, bold: true, color: BLUE })}</Svg>
    case 'dropcap': case 'dc_dropped': case 'dc_margin': {
      const x = arg === 'dc_margin' ? 0 : 2
      return <Svg {...p}>{T([x, 2, 10, 13], 'A', { size: 15, bold: true, color: BLUE, family: 'Georgia, serif' })}
        {L(13, 5, 22, 5)}{L(13, 9.5, 22, 9.5)}{L(arg === 'dc_margin' ? 10 : 13, 14, 22, 14)}{L(2, 18.5, 22, 18.5)}</Svg>
    }
    case 'dc_lines': return <Svg {...p}>{T([1, 1, 11, 15], 'A', { size: 17, bold: true, color: BLUE, family: 'Georgia, serif' })}{L(13, 4, 22, 4)}{L(13, 8.5, 22, 8.5)}{L(13, 13, 22, 13)}{L(2, 18, 22, 18)}</Svg>
    case 'dc_smallcaps': return <Svg {...p}>{T([1, 4, 22, 16], 'Aᴀ', { size: 12, color: INK, family: 'Georgia, serif' })}</Svg>
    case 'marginnote': case 'mn_box': case 'mn_line': case 'mn_plain': {
      const note = arg === 'mn_line' ? <g>{L(15, 5, 15, 13, BLUE, 1.6)}{L(17, 6, 22, 6)}{L(17, 9, 21, 9)}{L(17, 12, 22, 12)}</g>
        : arg === 'mn_plain' ? <g>{L(15, 6, 22, 6, BLUE, 1.2)}{L(15, 9, 21, 9, BLUE, 1.2)}{L(15, 12, 22, 12, BLUE, 1.2)}</g>
          : <g>{R(14.5, 4, 8, 10, { color: BLUE, fill: '#d6e4f3', lw: 1, r: 0.8 })}{L(16, 7, 21, 7, INK, 0.9)}{L(16, 10, 20, 10, INK, 0.9)}</g>
      return <Svg {...p}>{R(1.5, 2, 21, 20, { color: '#aaaaaa', lw: 0.9, r: 0.5 })}{L(4, 6, 12, 6)}{L(4, 9.5, 12, 9.5)}{L(4, 13, 12, 13)}{L(4, 16.5, 12, 16.5)}
        {D(12.6, 9.2, 1, BLUE)}{note}</Svg>
    }
    case 'mn_room': return <Svg {...p}>{R(2, 3, 20, 18, { color: '#aaaaaa', lw: 0.9, r: 0.5 })}{L(13, 3, 13, 21, BLUE, 1, '1.5 1.5')}{L(4, 7, 11, 7)}{L(4, 11, 11, 11)}{L(4, 15, 11, 15)}
      <polyline points='15,12 20,12' stroke={GREEN} strokeWidth={1.4} fill='none' /><polyline points='18,10 20,12 18,14' stroke={GREEN} strokeWidth={1.4} fill='none' /></Svg>
    case 'chapter': return <Svg {...p}>{Page(3, 2, 18, 20, 3.5)}{T([5, 4, 7, 10], '1', { size: 11, bold: true, color: BLUE })}{L(6, 15, 17, 15, INK, 1.8)}{L(6, 18.5, 15, 18.5, '#aaaaaa', 1)}</Svg>
    case 'edit': return <Svg {...p}>{R(3, 5, 13, 15, { color: '#8a9bb0', lw: 1, r: 1 })}{L(6, 9, 13, 9)}{L(6, 12.5, 12, 12.5)}
      <polygon points='19,4 22,7 14,15 11,16 12,13' stroke={BLUE} strokeWidth={1.2} fill='#d6e4f3' /></Svg>
    case 'close': return <Svg {...p}>{R(3, 3, 18, 18, { color: '#8a9bb0', lw: 1, r: 2 })}{L(8, 8, 16, 16, RED, 1.8)}{L(16, 8, 8, 16, RED, 1.8)}</Svg>
    case 'delete': return <Svg {...p}>{R(6, 7, 12, 14, { color: INK, lw: 1.3, r: 1 })}{L(4, 6, 20, 6, INK, 1.4)}{L(10, 3.5, 14, 3.5, INK, 1.4)}{L(10, 10, 10, 18, RED, 1.2)}{L(14, 10, 14, 18, RED, 1.2)}</Svg>
    case 'after': return <Svg {...p}>{R(3, 3, 18, 8, { color: BLUE, fill: '#d6e4f3', lw: 1, r: 1 })}{L(4, 16, 20, 16)}{L(4, 20, 14, 20)}<polyline points='12,12 12,14' stroke={GREEN} strokeWidth={1.4} /></Svg>
    case 'color': return <Svg {...p}><circle cx={12} cy={12} r={8} fill='none' stroke={INK} strokeWidth={1} />
      <path d='M12 4 A8 8 0 0 1 19.4 15 L12 12 Z' fill='#1F6FB5' /><path d='M19.4 15 A8 8 0 0 1 4.6 15 L12 12 Z' fill='#2E7D32' /><path d='M4.6 15 A8 8 0 0 1 12 4 L12 12 Z' fill='#E65100' /></Svg>
    case 'sci_units': return <Svg {...p}>{T([0, 3, 24, 9], '9.81', { size: 9, bold: true, color: INK })}{T([0, 12, 24, 9], 'm s⁻²', { size: 8.5, color: BLUE })}</Svg>
    case 'sci_sigfig': return <Svg {...p}>{T([0, 3, 24, 9], '1.2±0.1', { size: 7.5, bold: true, color: INK })}{L(4, 15, 20, 15, BLUE, 1.2)}{T([0, 15, 24, 8], '≈', { size: 9, color: BLUE })}</Svg>
    case 'sci_const': return <Svg {...p}>{T([0, 2, 24, 20], 'ℏ', { size: 17, color: BLUE, family: 'Georgia, serif' })}</Svg>
    case 'sci_phys': return <Svg {...p}>{T([0, 2, 24, 20], '|ψ⟩', { size: 13, color: BLUE, family: 'Georgia, serif' })}</Svg>
    case 'sci_nmr': return <Svg {...p}>{L(2, 20, 22, 20, '#888', 1)}<polyline points='2,20 6,19.5 7,8 8,19.5 11,19.5 12,4 12.6,19.5 13.2,4 14,19.5 18,19.5 19,13 20,19.5 22,20' fill='none' stroke={BLUE} strokeWidth={1.2} /></Svg>
    case 'ins_datetime': return <Svg {...p}><rect x={3} y={5} width={18} height={16} rx={1.5} fill='#fff' stroke={INK} strokeWidth={1.2} /><rect x={3} y={5} width={18} height={4} fill={BLUE} />{L(7, 3, 7, 7, INK, 1.4)}{L(17, 3, 17, 7, INK, 1.4)}{T([3, 11, 18, 8], 'ISO', { size: 7, bold: true, color: INK })}</Svg>
    case 'plot_import': return <Svg {...p}><path d='M5 2 h9 l5 5 v15 h-14 z' fill='#fff' stroke={INK} strokeWidth={1.1} />{L(14, 2, 14, 7, INK, 1)}{L(14, 7, 19, 7, INK, 1)}{T([5, 9, 14, 6], 'x,y', { size: 6, color: INK })}{L(12, 14, 12, 21, BLUE, 1.6)}<polyline points='9,18 12,21.5 15,18' fill='none' stroke={BLUE} strokeWidth={1.6} /></Svg>
    case 'sci_nuclear': return <Svg {...p}>{T([1, 1, 9, 8], '238', { size: 6, color: INK })}{T([1, 13, 9, 8], '92', { size: 6, color: INK })}{T([8, 4, 15, 16], 'U', { size: 15, bold: true, color: BLUE, family: 'Georgia, serif' })}</Svg>
    case 'sci_matrix': return <Svg {...p}><path d='M6 3 Q2 12 6 21' fill='none' stroke={INK} strokeWidth={1.3} /><path d='M18 3 Q22 12 18 21' fill='none' stroke={INK} strokeWidth={1.3} />{[0, 1, 2].map(r => [0, 1, 2].map(c => <circle key={`${r}${c}`} cx={8.5 + c * 3.5} cy={7 + r * 5} r={1} fill={BLUE} />))}</Svg>
    case 'sci_plot': return <Svg {...p}>{L(3, 3, 3, 21, '#888', 1)}{L(3, 21, 21, 21, '#888', 1)}<polyline points='4,19 7,18 9,16 10.5,8 12,17 14,18 15.5,12 17,18 20,19' fill='none' stroke={BLUE} strokeWidth={1.4} /></Svg>
    case 'sci_circuit': return <Svg {...p}><rect x={3} y={5} width={18} height={14} fill='none' stroke={INK} strokeWidth={1.2} />{F(1.5, 10, 3, 4, '#fff')}{L(1.5, 10, 4.5, 10, INK, 1.6)}{L(2.3, 13.5, 3.7, 13.5, INK, 2)}{F(9, 3.5, 6, 3, '#fff')}<rect x={9} y={3.6} width={6} height={2.8} fill='#fff' stroke={BLUE} strokeWidth={1.2} /><circle cx={12} cy={19} r={2.6} fill='#fff' stroke={INK} strokeWidth={1.1} />{L(10.2, 17.2, 13.8, 20.8, INK, 0.9)}{L(13.8, 17.2, 10.2, 20.8, INK, 0.9)}</Svg>
    case 'circ_parallel': return <Svg {...p}>{L(3, 4, 21, 4)}{L(3, 20, 21, 20)}{L(3, 4, 3, 20)}{[10, 17].map(x => <g key={x}>{L(x, 4, x, 9)}{L(x, 15, x, 20)}<rect x={x - 1.5} y={9} width={3} height={6} fill='#fff' stroke={BLUE} strokeWidth={1.1} /></g>)}</Svg>
    case 'sci_feynman': return <Svg {...p}>{L(2, 3, 8, 12, INK, 1.2)}{L(2, 21, 8, 12, INK, 1.2)}{L(16, 12, 22, 3, INK, 1.2)}{L(16, 12, 22, 21, INK, 1.2)}<path d='M8 12 q1 -2.5 2 0 t2 0 t2 0 t2 0' fill='none' stroke={BLUE} strokeWidth={1.3} /></Svg>
    case 'sci_mo': return <Svg {...p}>{L(2, 14, 6, 14)}{L(18, 14, 22, 14)}{L(10, 19, 14, 19, BLUE, 1.6)}{L(10, 6, 14, 6, BLUE, 1.6)}{L(6, 14, 10, 19, '#999', 0.7, '1 1')}{L(6, 14, 10, 6, '#999', 0.7, '1 1')}{L(18, 14, 14, 19, '#999', 0.7, '1 1')}{L(18, 14, 14, 6, '#999', 0.7, '1 1')}{L(11.3, 21, 11.3, 17, INK, 0.9)}{L(12.7, 17, 12.7, 21, INK, 0.9)}</Svg>
    case 'sci_bohr': return <Svg {...p}><circle cx={12} cy={12} r={3} fill={BLUE} /><circle cx={12} cy={12} r={6} fill='none' stroke='#999' strokeWidth={0.8} /><circle cx={12} cy={12} r={9.5} fill='none' stroke='#999' strokeWidth={0.8} />{D(12, 6, 1.1, BLUE)}{D(12, 18, 1.1, BLUE)}{D(21.5, 12, 1.1, BLUE)}{D(2.5, 12, 1.1, BLUE)}{D(12, 2.5, 1.1, BLUE)}</Svg>
    case 'sci_element': return <Svg {...p}><rect x={3} y={3} width={18} height={18} rx={1.5} fill='#d6e4f3' stroke={BLUE} strokeWidth={1.2} />{T([4, 3.5, 6, 5], '26', { size: 5, color: INK, align: 'left' })}{T([3, 6, 18, 11], 'Fe', { size: 11, bold: true, color: BLUE })}{T([3, 16, 18, 4], 'Iron', { size: 4.5, color: INK })}</Svg>
    case 'sci_hazard': return <Svg {...p}><polygon points='12,1.5 22.5,12 12,22.5 1.5,12' fill='#fff' stroke='#D50000' strokeWidth={2} />{T([2, 3, 20, 18], '!', { size: 13, bold: true, color: INK })}</Svg>
    case 'sci_scheme': return <Svg {...p}><polygon points='4,9 7,7 10,9 10,13 7,15 4,13' fill='none' stroke={INK} strokeWidth={1.1} />{L(11.5, 11, 16, 11, BLUE, 1.3)}<polygon points='16.5,11 14.5,9.6 14.5,12.4' fill={BLUE} />{T([16, 6, 8, 10], 'B', { size: 10, bold: true, color: INK })}</Svg>
    case 'sci_algorithm': return <Svg {...p}>{L(3, 3, 21, 3, INK, 1.3)}{L(3, 21, 21, 21, INK, 1.3)}{T([3, 5, 10, 5], 'if', { size: 6, bold: true, color: BLUE, align: 'left' })}{L(10, 7.5, 20, 7.5, INK, 1)}{L(7, 12, 18, 12, INK, 1)}{T([3, 14, 14, 5], 'return', { size: 5.5, bold: true, color: BLUE, align: 'left' })}</Svg>
    case 'sci_notebook': return <Svg {...p}><rect x={4} y={2.5} width={16} height={19} rx={1} fill='#fff' stroke={INK} strokeWidth={1.2} />{F(4.6, 3.1, 14.8, 3.5, '#37474F')}{L(7, 10, 17, 10)}{L(7, 13.5, 17, 13.5)}{L(7, 17, 14, 17)}{[6, 10, 14, 18].map(y => <circle key={y} cx={4} cy={y} r={0.9} fill='#fff' stroke={INK} strokeWidth={0.8} />)}</Svg>
    case 'nb_add': return <Svg {...p}><rect x={4} y={2.5} width={16} height={19} rx={1} fill='#fff' stroke={INK} strokeWidth={1.2} />{F(4.6, 3.1, 14.8, 3.5, '#37474F')}{L(7, 10, 15, 10)}{L(7, 13.5, 13, 13.5)}{L(16, 17, 22, 17, GREEN, 1.8)}{L(19, 14, 19, 20, GREEN, 1.8)}</Svg>
    case 'sci_geometry': return <Svg {...p}><polygon points='3,20 13,20 3,8' fill='#d6e4f3' stroke={BLUE} strokeWidth={1.2} /><rect x={13} y={4} width={8} height={8} fill='none' stroke='#E65100' strokeWidth={1.2} /><circle cx={18} cy={17} r={4} fill='none' stroke={GREEN} strokeWidth={1.2} /></Svg>
    case 'geo_points': return <Svg {...p}><polyline points='4,19 12,5 20,15' fill='none' stroke={BLUE} strokeWidth={1.2} />{D(4, 19, 1.8, INK)}{D(12, 5, 1.8, INK)}{D(20, 15, 1.8, INK)}</Svg>
    case 'sci_risk': return <Svg {...p}>{[0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => { const v = (r + 1) * (c + 1); return <rect key={`${r}${c}`} x={3 + c * 4.5} y={16.5 - r * 4.5} width={4.3} height={4.3} fill={v >= 12 ? '#E53935' : v >= 6 ? '#FB8C00' : v >= 3 ? '#FDD835' : '#43A047'} /> }))}</Svg>
    case 'sci_signs': return <Svg {...p}><circle cx={7} cy={8} r={5} fill='#005EB8' /><polygon points='17,3 22.5,12.5 11.5,12.5' fill='#FFD600' stroke={INK} strokeWidth={0.8} /><rect x={4} y={14} width={7} height={7} fill='#00843D' /><circle cx={17} cy={17.5} r={3.8} fill='#fff' stroke='#D50000' strokeWidth={1.4} />{L(14.5, 20, 19.5, 15, '#D50000', 1.4)}</Svg>
    case 'sci_forces': return <Svg {...p}><rect x={8} y={8} width={8} height={8} fill='#d6e4f3' stroke={INK} strokeWidth={1} /><line x1={12} y1={12} x2={12} y2={22} stroke={RED} strokeWidth={1.4} /><line x1={12} y1={12} x2={12} y2={2} stroke={RED} strokeWidth={1.4} /><line x1={12} y1={12} x2={22} y2={12} stroke={RED} strokeWidth={1.4} />
      <polygon points='12,23 10.5,20 13.5,20' fill={RED} /><polygon points='12,1 10.5,4 13.5,4' fill={RED} /><polygon points='23,12 20,10.5 20,13.5' fill={RED} /></Svg>
    case 'sci_optics': return <Svg {...p}>{L(1, 13, 23, 13, '#999', 0.8)}<ellipse cx={12} cy={12} rx={1.8} ry={9} fill='#d6e4f3' stroke={BLUE} strokeWidth={1} />{L(3, 7, 12, 7, '#E65100', 1)}{L(12, 7, 22, 19, '#E65100', 1)}{L(3, 7, 22, 17.5, '#E65100', 0.8)}</Svg>
    case 'sci_wave': return <Svg {...p}><path d='M2 12 Q5 3 8 12 T14 12 T20 12 T26 12' fill='none' stroke={BLUE} strokeWidth={1.6} />{L(2, 12, 22, 12, '#999', 0.6)}</Svg>
    case 'sci_levels': return <Svg {...p}>{L(4, 21, 20, 21, INK, 1.2)}{L(4, 12, 20, 12, INK, 1.2)}{L(4, 7, 20, 7, INK, 1.2)}{L(4, 4.5, 20, 4.5, INK, 1)}{L(4, 3, 20, 3, INK, 0.8)}{L(10, 7, 10, 11, BLUE, 1.3)}<polygon points='10,12 8.6,9.5 11.4,9.5' fill={BLUE} />{L(15, 12, 15, 19.5, RED, 1.3)}<polygon points='15,21 13.6,18.5 16.4,18.5' fill={RED} /></Svg>
    case 'sci_function': return <Svg {...p}>{L(2, 12, 22, 12, '#888', 0.8)}{L(12, 2, 12, 22, '#888', 0.8)}<path d='M3 3 Q12 30 21 3' fill='none' stroke={BLUE} strokeWidth={1.5} /><path d='M2 12 Q5.5 5 9 12 T16 12 T23 12' fill='none' stroke='#E65100' strokeWidth={1.2} /></Svg>
    case 'sci_numberline': return <Svg {...p}>{L(1, 13, 23, 13, INK, 1)}{[4, 8, 12, 16, 20].map(x => <line key={x} x1={x} y1={11.5} x2={x} y2={14.5} stroke={INK} strokeWidth={0.8} />)}{L(8, 9, 16, 9, BLUE, 2.5)}<circle cx={8} cy={9} r={1.6} fill={BLUE} /><circle cx={16} cy={9} r={1.6} fill='#fff' stroke={BLUE} strokeWidth={1.2} /></Svg>
    case 'sci_venn': return <Svg {...p}><circle cx={9} cy={10} r={6} fill='none' stroke={BLUE} strokeWidth={1.3} /><circle cx={15} cy={10} r={6} fill='none' stroke='#E65100' strokeWidth={1.3} /><circle cx={12} cy={15} r={6} fill='none' stroke={GREEN} strokeWidth={1.3} /></Svg>
    case 'sci_triangle': return <Svg {...p}><polygon points='3,20 21,20 3,4' fill='#d6e4f3' stroke={BLUE} strokeWidth={1.4} /><polyline points='3,17 6,17 6,20' fill='none' stroke={INK} strokeWidth={0.8} /></Svg>
    case 'sci_stats': return <Svg {...p}>{L(2, 21, 22, 21, '#888', 1)}{[[3, 17], [6.5, 11], [10, 5], [13.5, 8], [17, 14], [20.5, 18]].map(([x, y]) => <rect key={x} x={x - 0.2} y={y} width={3.2} height={21 - y} fill={BLUE} />)}{L(11.6, 3, 11.6, 21, '#E65100', 1, '1.5 1')}</Svg>
    case 'sci_unitcircle': return <Svg {...p}><circle cx={12} cy={12} r={9} fill='none' stroke={INK} strokeWidth={1} />{L(1, 12, 23, 12, '#888', 0.7)}{L(12, 1, 12, 23, '#888', 0.7)}{L(12, 12, 19.8, 7.5, BLUE, 1.4)}{L(19.8, 7.5, 19.8, 12, BLUE, 0.8, '1 1')}<circle cx={19.8} cy={7.5} r={1.1} fill={BLUE} /></Svg>
    case 'titlepage': return <Svg {...p}>{Page(3, 2, 18, 20, 3.5)}{F(3.7, 2.7, 16.6, 7, BLUE)}{L(6, 6, 15, 6, '#ffffff', 1.8)}{L(6, 13, 12, 13, INK, 1)}{L(6, 18, 10, 18, '#aaaaaa', 1)}</Svg>
    case 'pageedge': return <Svg {...p}>{Page(3, 2, 18, 20, 3.5)}{F(3.7, 2.7, 16.6, 3, BLUE)}{F(18, 9, 2.3, 4, BLUE)}{L(6, 10, 15, 10)}{L(6, 13.5, 15, 13.5)}{L(6, 17, 13, 17)}</Svg>
    case 'pullquote': case 'pq_rules': return <Svg {...p}>{L(3, 5, 21, 5, BLUE, 1.2)}{T([3, 6, 18, 12], '“ ”', { size: 13, bold: true, color: BLUE, family: 'Georgia, serif' })}{L(3, 19, 21, 19, BLUE, 1.2)}</Svg>
    case 'pq_bar': return <Svg {...p}>{L(5, 4, 5, 20, BLUE, 2.6)}{L(9, 8, 20, 8, BLUE, 1.4)}{L(9, 12, 18, 12, BLUE, 1.4)}{L(9, 16, 14, 16, INK, 1)}</Svg>
    case 'pq_marks': return <Svg {...p}>{R(2.5, 5, 19, 14, { color: 'none', fill: '#e4edf7', r: 1.5 })}{T([2, 2, 9, 12], '“', { size: 16, bold: true, color: BLUE, family: 'Georgia, serif' })}{L(10, 11, 19, 11, BLUE, 1.3)}{L(8, 15, 17, 15, BLUE, 1.3)}</Svg>
    case 'sidebar': case 'sb_right': return <Svg {...p}>{L(2, 5, 12, 5)}{L(2, 9, 12, 9)}{L(2, 13, 12, 13)}{L(2, 17, 22, 17)}{L(2, 21, 20, 21)}{R(14, 3, 8, 12, { color: 'none', fill: '#d6e4f3', r: 0 })}{L(14, 3, 22, 3, BLUE, 1.6)}</Svg>
    case 'sb_left': return <Svg {...p}>{R(2, 3, 8, 12, { color: 'none', fill: '#d6e4f3', r: 0 })}{L(2, 3, 10, 3, BLUE, 1.6)}{L(12, 5, 22, 5)}{L(12, 9, 22, 9)}{L(12, 13, 22, 13)}{L(2, 17, 22, 17)}{L(2, 21, 20, 21)}</Svg>
    case 'sb_full': return <Svg {...p}>{R(2, 5, 20, 14, { color: 'none', fill: '#d6e4f3', r: 0 })}{L(2, 5, 22, 5, BLUE, 1.6)}{L(5, 10, 19, 10)}{L(5, 14, 17, 14)}</Svg>
    case 'rating': return <Svg {...p}>{[0, 1, 2].map(i => <polygon key={i} points={starPath(4.5 + i * 7.5, 12, 3.6)} fill={i < 2 ? '#F9A825' : 'none'} stroke='#F9A825' strokeWidth={1} />)}</Svg>
    case 'rt_dots': return <Svg {...p}>{[0, 1, 2, 3].map(i => <circle key={i} cx={4 + i * 5.4} cy={12} r={2.2} fill={i < 3 ? GREEN : 'none'} stroke={GREEN} strokeWidth={1} />)}</Svg>
    case 'gauge': return <Svg {...p}><path d='M3 17 A9 9 0 0 1 21 17' fill='none' stroke='#d6e4f3' strokeWidth={3.5} /><path d='M3 17 A9 9 0 0 1 16.5 9.2' fill='none' stroke={BLUE} strokeWidth={3.5} />{T([7, 11, 10, 8], '%', { size: 8, bold: true, color: BLUE })}</Svg>
    case 'gg_ring': return <Svg {...p}><circle cx={12} cy={12} r={8} fill='none' stroke='#d6e4f3' strokeWidth={3.5} /><path d='M12 4 A8 8 0 1 1 4.4 14.5' fill='none' stroke={BLUE} strokeWidth={3.5} /></Svg>
    case 'steps': return <Svg {...p}>{[0, 1, 2].map(i => <g key={i}><circle cx={4 + i * 8} cy={12} r={3.2} fill={BLUE} />{T([1 + i * 8, 8, 6, 8], String(i + 1), { size: 6, bold: true, color: '#fff' })}</g>)}{L(7.5, 12, 8.6, 12, BLUE, 1.2)}{L(15.5, 12, 16.6, 12, BLUE, 1.2)}</Svg>
    case 'st_vertical': return <Svg {...p}>{[0, 1, 2].map(i => <g key={i}><circle cx={5} cy={4.5 + i * 7.5} r={2.8} fill={BLUE} />{L(10, 4.5 + i * 7.5, 21, 4.5 + i * 7.5)}</g>)}</Svg>
    case 'gantt': return <Svg {...p}>{L(2, 3, 2, 21, '#aaaaaa', 1)}{R(4, 4, 8, 3, { color: 'none', fill: BLUE, r: 1 })}{R(8, 10, 9, 3, { color: 'none', fill: BLUE, r: 1 })}{R(13, 16, 7, 3, { color: 'none', fill: BLUE, r: 1 })}<polygon points='21,20.5 22.5,22 21,23.5 19.5,22' fill={RED} /></Svg>
    case 'chart': return <Svg {...p}>{L(3, 3, 3, 21, '#888', 1)}{L(3, 21, 21, 21, '#888', 1)}{F(5, 12, 3.2, 9, BLUE)}{F(9.5, 7, 3.2, 14, '#E65100')}{F(14, 10, 3.2, 11, BLUE)}{F(18.5, 5, 2.5, 16, '#E65100')}</Svg>
    case 'ch_hbar': return <Svg {...p}>{L(3, 3, 3, 21, '#888', 1)}{F(3, 5, 14, 3.2, BLUE)}{F(3, 10.4, 18, 3.2, '#E65100')}{F(3, 15.8, 10, 3.2, BLUE)}</Svg>
    case 'ch_line': return <Svg {...p}>{L(3, 3, 3, 21, '#888', 1)}{L(3, 21, 21, 21, '#888', 1)}<polyline points='5,17 9,11 13,13 17,6 20,8' fill='none' stroke={BLUE} strokeWidth={1.6} /><polyline points='5,19 9,16 13,17 17,12 20,13' fill='none' stroke='#E65100' strokeWidth={1.6} /></Svg>
    case 'ch_pie': return <Svg {...p}><circle cx={12} cy={12} r={9} fill={BLUE} /><path d='M12 12 L12 3 A9 9 0 0 1 20.6 14.6 Z' fill='#E65100' /><path d='M12 12 L20.6 14.6 A9 9 0 0 1 9 20.5 Z' fill={GREEN} /></Svg>
    case 'icon': return <Svg {...p}>{T([1, 1, 11, 11], '☎', { size: 10, color: BLUE })}{T([12, 1, 11, 11], '✉', { size: 10, color: '#E65100' })}{T([1, 12, 11, 11], '★', { size: 10, color: '#F9A825' })}{T([12, 12, 11, 11], '⚠', { size: 10, color: RED })}</Svg>
    default: return <Svg {...p}>{R(4, 4, 16, 16, { color: BLUE })}</Svg>
  }
}

// Design ▸ Title Page, Chapter Titles and Header Style: a little page that
// shows the look. arg "title:band", "chapter:bignumber", "edge:thumb"...
export function DesignPreview({ arg = 'title:default', size = 40 }: IconProps) {
  const [what, style] = arg.split(':')
  const W = 30, H = 38
  const acc = '#2F5496', ink = '#555', lite = '#c9c9c9'
  const page = <rect x={0.75} y={0.75} width={W - 1.5} height={H - 1.5} rx={1} fill='#fff' stroke='#9a9a9a' strokeWidth={0.8} />
  const ln = (x1: number, y: number, x2: number, color = lite, lw = 1) => <line x1={x1} y1={y} x2={x2} y2={y} stroke={color} strokeWidth={lw} strokeLinecap='round' />
  const body = (y0: number, n = 5, gap = 2.6) => Array.from({ length: n }, (_, i) => <g key={`b${i}`}>{ln(4, y0 + i * gap, i === n - 1 ? 18 : W - 4)}</g>)
  const out: ReactElement[] = [page]
  const push = (...e: ReactElement[]) => e.forEach((x, i) => out.push(<g key={`${out.length}-${i}`}>{x}</g>))
  if (what === 'title') {
    switch (style) {
      case 'band':
        push(<rect x={0.75} y={0.75} width={W - 1.5} height={13} fill={acc} />, ln(4, 6, 22, '#fff', 2.2), ln(4, 10, 15, '#fff', 1.1), ln(4, 33, 11, ink, 0.8))
        break
      case 'centered':
        push(ln(4, 13, W - 4, acc, 0.9), ln(7, 17, W - 7, ink, 2.2), ln(4, 21, W - 4, acc, 0.9), ln(10, 25, W - 10, ink, 0.9), ln(12, 28, W - 12, lite, 0.9))
        break
      case 'leftbar':
        push(<rect x={0.75} y={0.75} width={5} height={H - 1.5} fill={acc} />, ln(9, 12, 25, acc, 2.2), ln(9, 16, 20, acc, 2.2), ln(9, 21, 17, ink, 0.9), ln(9, 33, 15, ink, 0.8))
        break
      case 'minimal':
        push(ln(4, 22, 24, ink, 2.6), <rect x={4} y={25} width={7} height={1.3} fill={acc} />, ln(4, 29, 14, ink, 0.9), ln(4, 31.5, 11, lite, 0.8))
        break
      case 'framed':
        push(<rect x={3} y={3} width={W - 6} height={H - 6} fill='none' stroke={acc} strokeWidth={1.4} />, <rect x={4.6} y={4.6} width={W - 9.2} height={H - 9.2} fill='none' stroke={acc} strokeWidth={0.5} />,
          ln(8, 16, W - 8, acc, 2.2), ln(10, 21, W - 10, ink, 0.9), ln(12, 24, W - 12, lite, 0.9))
        break
      default:
        push(ln(7, 8, W - 7, ink, 1.8), ln(10, 11.5, W - 10, ink, 0.9), ln(11, 14, W - 11, lite, 0.8), ...body(19, 6))
    }
  } else if (what === 'chapter') {
    switch (style) {
      case 'bignumber':
        push(<text x={W - 4} y={13} textAnchor='end' fontFamily='Georgia, serif' fontWeight={700} fontSize={12} fill={acc}>1</text>, ln(10, 17, W - 4, ink, 2), ...body(23, 5))
        break
      case 'band':
        push(<rect x={3} y={4} width={W - 6} height={7} fill={acc} />, <text x={5} y={9.4} fontFamily='Arial, sans-serif' fontWeight={700} fontSize={4.4} fill='#fff'>1</text>, ln(9, 7.5, 22, '#fff', 1.6), ...body(16, 6))
        break
      case 'ruled':
        push(ln(4, 5, 13, acc, 0.9), ln(4, 9.5, 22, ink, 2), ln(4, 12.5, W - 4, acc, 0.9), ...body(17, 6))
        break
      case 'boxed':
        push(<rect x={4} y={4} width={6} height={6} fill={acc} />, <text x={7} y={8.9} textAnchor='middle' fontFamily='Arial, sans-serif' fontWeight={700} fontSize={4.4} fill='#fff'>1</text>, ln(12, 7, 24, ink, 2), ...body(15, 7))
        break
      case 'bar':
        push(<rect x={4} y={3.6} width={1.6} height={7} fill={acc} />, <text x={7.5} y={9} fontFamily='Arial, sans-serif' fontWeight={700} fontSize={4.6} fill={ink}>1</text>, ln(12, 7, 24, ink, 2), ...body(15, 7))
        break
      case 'centered':
        push(ln(10, 5, W - 10, acc, 0.9), ln(6, 9.5, W - 6, ink, 2), ln(11, 13, W - 11, acc, 0.6), ...body(18, 6))
        break
      default:
        push(ln(4, 5, 12, ink, 0.9), ln(4, 9.5, 22, ink, 2), ...body(15, 7))
    }
  } else {
    switch (style) {
      case 'band':
        push(<rect x={0.75} y={0.75} width={W - 1.5} height={4.5} fill={acc} />, ln(3, 3, 11, '#fff', 0.8), <circle cx={W - 3.5} cy={3} r={0.8} fill='#fff' />, ...body(9, 9))
        break
      case 'rule':
        push(ln(3, 3.4, 11, acc, 0.7), <circle cx={W - 3.5} cy={3.2} r={0.7} fill={acc} />, ln(3, 5, W - 3, acc, 0.6), ...body(9, 9))
        break
      case 'thumb':
        push(<rect x={W - 4} y={9} width={3.3} height={6} rx={0.8} fill={acc} />, ...Array.from({ length: 9 }, (_, i) => <g key={`t${i}`}>{ln(4, 6 + i * 3, i === 8 ? 16 : W - 7)}</g>))
        break
      default:
        push(...body(6, 10))
    }
  }
  return <svg className='kicon' width={Math.round(size * W / H)} height={size} viewBox={`0 0 ${W} ${H}`} aria-hidden='true'>{out}</svg>
}

// Insert ▸ Contents: a page of entries with dotted leaders and page numbers.
export function Toc(p: IconProps) {
  return <Svg {...p}>{Page(3, 2, 17, 20, 3.5)}
    {L(6, 7, 12, 7, BLUE, 1.6)}{L(12.5, 7, 15.5, 7, INK, 0.9, '0.8 1.2')}{L(16.5, 7, 17, 7, INK, 1.4)}
    {L(8, 11, 13, 11, INK, 1.2)}{L(13.5, 11, 15.5, 11, INK, 0.9, '0.8 1.2')}{L(16.5, 11, 17, 11, INK, 1.4)}
    {L(8, 14, 12, 14, INK, 1.2)}{L(12.5, 14, 15.5, 14, INK, 0.9, '0.8 1.2')}{L(16.5, 14, 17, 14, INK, 1.4)}
    {L(6, 18, 11, 18, BLUE, 1.6)}{L(11.5, 18, 15.5, 18, INK, 0.9, '0.8 1.2')}{L(16.5, 18, 17, 18, INK, 1.4)}</Svg>
}
export function TableOfFigures(p: IconProps) {
  return <Svg {...p}>{Page(3, 2, 17, 20, 3.5)}
    {R(6, 5.5, 6, 4.5, { fill: '#cfe3f8', color: BLUE, lw: 1, r: 0.5 })}{P([[6.5, 9.5], [8.5, 7.3], [10, 8.6], [11.5, 9.5]], { closed: false, color: GREEN, lw: 0.9 })}
    {L(6, 13, 13, 13, INK, 1.2)}{L(13.5, 13, 15.5, 13, INK, 0.9, '0.8 1.2')}{L(16.5, 13, 17, 13, INK, 1.4)}
    {L(6, 16.5, 12, 16.5, INK, 1.2)}{L(12.5, 16.5, 15.5, 16.5, INK, 0.9, '0.8 1.2')}{L(16.5, 16.5, 17, 16.5, INK, 1.4)}</Svg>
}
export function UpdateToc(p: IconProps) {
  return <Svg {...p}>{Page(3, 2, 14, 18, 3)}{L(6, 7, 13, 7, INK, 1.1)}{L(6, 10, 12, 10, INK, 1.1)}{L(6, 13, 11, 13, INK, 1.1)}
    <path d='M21 15.5a4.5 4.5 0 1 1-1.3-3.2' fill='none' stroke={GREEN} strokeWidth={1.6} />
    {P([[20.2, 10], [20.4, 13], [17.4, 12.6]], { fill: GREEN, color: GREEN, lw: 1 })}</Svg>
}
export function RemoveToc(p: IconProps) {
  return <Svg {...p}>{Page(3, 2, 14, 18, 3)}{L(6, 7, 13, 7, INK, 1.1)}{L(6, 10, 12, 10, INK, 1.1)}
    {L(14, 14, 21, 21, RED, 2)}{L(21, 14, 14, 21, RED, 2)}</Svg>
}
// Design tab.
export function Themes(p: IconProps) {
  return <Svg {...p}>{R(2.5, 2.5, 19, 19, { fill: PAPER, lw: 1.2, r: 1 })}
    {T([3, 2, 12, 11], 'Aa', { size: 10, color: INK })}
    {F(4, 15, 4, 4, '#4472C4')}{F(8.5, 15, 4, 4, '#ED7D31')}{F(13, 15, 4, 4, '#A5A5A5')}{F(17.5, 15, 3, 4, '#FFC000')}</Svg>
}
export function DesignColors(p: IconProps) {
  const [a, b] = (p.arg ?? '#4472C4|#ED7D31').split('|')
  return <Svg {...p}>{F(3, 3, 9, 9, a)}{F(12, 3, 9, 9, b)}{F(3, 12, 9, 9, '#FFC000')}{F(12, 12, 9, 9, '#A5A5A5')}
    {R(3, 3, 18, 18, { lw: 0.6, r: 0 })}</Svg>
}
export function DesignFonts(p: IconProps) {
  return <Svg {...p}>{T([0, 1, 24, 22], 'Aa', { size: 17, family: SERIF })}</Svg>
}
export function ParaSpacing(p: IconProps) {
  return <Svg {...p}>{L(9, 5, 21, 5)}{L(9, 9, 21, 9)}{L(9, 15, 21, 15)}{L(9, 19, 17, 19)}
    {L(5, 4, 5, 20, BLUE, 1.2)}{P([[3, 6.5], [5, 3.5], [7, 6.5]], { closed: false, color: BLUE, lw: 1.2 })}
    {P([[3, 17.5], [5, 20.5], [7, 17.5]], { closed: false, color: BLUE, lw: 1.2 })}</Svg>
}
export function SetDefault(p: IconProps) {
  return <Svg {...p}>{C(12, 12, 8.5, GREEN, 1.6)}{P([[7.5, 12.5], [10.8, 15.6], [16.8, 8.8]], { closed: false, color: GREEN, lw: 1.8 })}</Svg>
}
export function Watermark(p: IconProps) {
  return <Svg {...p}>{Page(4, 2, 16, 20, 3.5)}
    <text x={12} y={13.5} textAnchor='middle' dominantBaseline='central' fontFamily={SANS} fontSize={9} fontWeight={700}
      fill='none' stroke={RED} strokeWidth={0.7} transform='rotate(-45 12 13)'>A</text></Svg>
}
export function PageColor(p: IconProps) {
  return <Svg {...p}>{Page(3, 2, 14, 18, 3)}
    {P([[13, 9], [19, 9], [20, 16], [12, 16]], { fill: p.arg ?? '#FFF2CC', color: INK, lw: 1.1 })}
    <path d='M21 17.5c0 1.5 1.6 1.5 1.6 0l-0.8-1.6z' fill={BLUE} stroke='none' />
    {F(3, 21, 18, 2.5, p.arg ?? '#FFC000')}</Svg>
}
export function PageBorders(p: IconProps) {
  return <Svg {...p}>{R(5, 2, 14, 20, { fill: PAPER, lw: 1.4, r: 0 })}{R(7, 4, 10, 16, { color: '#d9822b', lw: 1.6, r: 0 })}</Svg>
}
// Design ▸ Document Formatting: a page in a style set (arg "set|accent|second").
export function StyleSetTile({ arg = 'default|#2F5496|#ED7D31', width = 64, height = 52 }: IconProps) {
  const [set, accent, second] = arg.split('|')
  const w = width, h = height
  const col = set === 'default' ? '#222' : accent
  const sans = set === 'basic' || set === 'shaded' || set === 'lines_accent'
  const fam = sans ? SANS : SERIF
  const title = set === 'elegant' ? 'TITLE' : 'Title'
  const anchor = set === 'centered' ? 'middle' : 'start'
  const x = set === 'centered' ? w / 2 : 5
  const lines = [0, 1, 2, 3].map(i => <line key={i} x1={5} x2={w - 5 - (i === 3 ? 14 : 0)} y1={33 + i * 4.5} y2={33 + i * 4.5} stroke='#9aa0a6' strokeWidth={1} />)
  return (
    <svg className='kicon' width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden='true'>
      <rect x={0.5} y={0.5} width={w - 1} height={h - 1} fill='#fff' stroke='#d0d0d0' />
      <text x={x} y={10} textAnchor={anchor} dominantBaseline='central' fontFamily={fam} fontSize={10}
        fontWeight={set === 'elegant' || set === 'lines_accent' ? 400 : 700} fill={set === 'shaded' ? '#222' : col}>{title}</text>
      {set === 'shaded' && <rect x={4} y={17} width={w - 8} height={9} fill={accent} />}
      <text x={set === 'centered' ? w / 2 : set === 'shaded' ? 7 : 5} y={21.5} textAnchor={anchor} dominantBaseline='central'
        fontFamily={fam} fontSize={7} fontWeight={set === 'elegant' ? 400 : 700}
        fill={set === 'shaded' ? '#fff' : col}>{set === 'elegant' ? 'HEADING 1' : set === 'casual' ? <><tspan fill={second}>1 </tspan>Heading 1</> : 'Heading 1'}</text>
      {(set === 'lines' || set === 'lines_accent') && <line x1={5} x2={w - 5} y1={27} y2={27} stroke={set === 'lines' ? '#222' : second} strokeWidth={set === 'lines' ? 0.7 : 1.3} />}
      {lines}
    </svg>
  )
}


// Preferences window panes.
export function PrefGeneral(p: IconProps) {
  return <Svg {...p}>{R(6, 3, 12, 18, { fill: PAPER, lw: 1.3, r: 2 })}{R(9, 6, 6, 12, { lw: 1.1, r: 1 })}{R(9.5, 6.5, 5, 5.5, { fill: '#9aa0a6', lw: 0, r: 0.8 })}</Svg>
}
export function PrefRibbon(p: IconProps) {
  return <Svg {...p}>{R(2.5, 4, 19, 16, { fill: PAPER, lw: 1.3, r: 1.5 })}{F(3.2, 4.7, 17.6, 3.3, '#9ec5f8')}
    {L(5, 11, 9, 11, INK, 1.1)}{L(11, 11, 14, 11, INK, 1.1)}{L(16, 11, 19, 11, INK, 1.1)}{L(5, 14, 8, 14, INK, 1.1)}{L(11, 14, 15, 14, INK, 1.1)}</Svg>
}
export function PrefEdit(p: IconProps) {
  return <Svg {...p}>{Page(3, 2, 14, 19, 3)}{L(6, 8, 13, 8, INK, 1.1)}{L(6, 11, 12, 11, INK, 1.1)}{L(6, 14, 10, 14, INK, 1.1)}
    {P([[20.5, 8], [22.5, 10], [14, 18.5], [11.5, 19], [12, 16.5]], { fill: '#9ec5f8', color: BLUE, lw: 1 })}</Svg>
}
export function PrefAutoCorrect(p: IconProps) {
  return <Svg {...p}>{T([0, 6, 16, 12], 'ABC', { size: 7.5, bold: true })}{L(1.5, 17, 14.5, 17, RED, 1.4, '1.5 1')}
    {P([[19, 3], [15.5, 11], [18.5, 11], [16.5, 20], [21.5, 9.5], [18.5, 9.5], [20.5, 3]], { fill: '#f39c12', color: '#d35400', lw: 0.8 })}</Svg>
}
export function PrefAccess(p: IconProps) {
  return <Svg {...p}>{Page(4, 2, 15, 20, 3.5)}{C(11.5, 8, 1.7, BLUE, 1.2, BLUE)}{L(7.5, 11, 15.5, 11, BLUE, 1.4)}
    {L(11.5, 11, 11.5, 15, BLUE, 1.4)}{L(11.5, 15, 9, 19, BLUE, 1.4)}{L(11.5, 15, 14, 19, BLUE, 1.4)}</Svg>
}
export function PrefUser(p: IconProps) {
  return <Svg {...p}>{R(2.5, 5, 19, 14, { fill: PAPER, lw: 1.3, r: 1.5 })}{F(3.2, 5.7, 17.6, 2.6, BLUE)}
    {C(8, 12.5, 2, INK, 1.1)}<path d='M4.8 17.5c0.6-2.2 5.8-2.2 6.4 0' fill='none' stroke={INK} strokeWidth={1.1} />
    {L(13, 12, 19, 12, INK, 1.1)}{L(13, 15, 18, 15, INK, 1.1)}</Svg>
}
export function PrefFiles(p: IconProps) {
  return <Svg {...p}><path d='M2.5 7.5V18.5H18V9.5H10L8.5 7.5Z' fill='#c3d6ea' stroke={INK} strokeWidth={1.2} strokeLinejoin='round' />
    {C(17, 15, 3.2, INK, 1.4, '#fff')}{L(19.3, 17.3, 22, 20, INK, 1.8)}</Svg>
}


// Draw tab.
export function DrawTool(p: IconProps) {
  return <Svg {...p}>{P([[19, 2.5], [21.5, 5], [10, 16.5], [6.5, 17.5], [7.5, 14]], { fill: PAPER, lw: 1.1 })}{L(16.5, 5, 19, 7.5, INK, 1)}
    <path d='M3 21c2-3 4 0 6-1.5s1-3 3-2.5 2 2 4 1' fill='none' stroke={RED} strokeWidth={1.3} /></Svg>
}
export function EraserTool(p: IconProps) {
  return <Svg {...p}>{P([[13, 3], [21, 11], [14, 18], [6, 10]], { fill: '#e8b8f0', color: '#8e44ad', lw: 1.1 })}
    {P([[6, 10], [14, 18], [11, 21], [3, 13]], { fill: '#fff', color: '#8e44ad', lw: 1.1 })}
    <path d='M13 21.5c2-1.5 3 0 5-1s2-1 3 0' fill='none' stroke={INK} strokeWidth={1} /></Svg>
}
export function AddPen(p: IconProps) {
  return <Svg {...p}>{L(12, 4, 12, 20, GREEN, 1.6)}{L(4, 12, 20, 12, GREEN, 1.6)}</Svg>
}
// A pen of the gallery (arg "kind|#colour"), drawn as Word's: body, collar, tip.
export function InkPen({ arg = 'pen|#000000', width = 26, height = 52 }: IconProps) {
  const [kind, color] = arg.split('|')
  const hl = kind === 'highlighter', pencil = kind === 'pencil'
  const light = /^#?f{6}$/i.test(color.replace('#', '')) || color.toUpperCase() === '#FFFFFF'
  return (
    <svg className='kicon' width={width} height={height} viewBox='0 0 26 52' aria-hidden='true'>
      <rect x={4} y={2} width={18} height={hl ? 30 : 32} rx={hl ? 1 : 2} fill={pencil ? '#8a8a8a' : color} stroke='#222' strokeWidth={1.2} />
      {pencil && <><line x1={10} y1={2} x2={10} y2={34} stroke='#555' /><line x1={16} y1={2} x2={16} y2={34} stroke='#555' /></>}
      {hl
        ? <><path d='M4 32 L22 32 L20 42 L6 42 Z' fill='#fff' stroke='#222' strokeWidth={1.2} /><path d='M7 42 L19 42 L19 47 L7 49 Z' fill={color} stroke='#222' strokeWidth={1} /></>
        : <><path d={`M4 34 L22 34 L14.5 47 L11.5 47 Z`} fill={pencil ? '#f5deb3' : '#fff'} stroke='#222' strokeWidth={1.2} />
          <path d='M11.5 47 L14.5 47 L13 50.5 Z' fill={pencil ? '#555' : light ? '#ddd' : color} stroke='#222' strokeWidth={0.8} /></>}
    </svg>
  )
}

export function Icon({ name, ...p }: IconProps & { name: string }) {
  const Draw = ICONS[name]
  return Draw ? <Draw {...p} /> : null
}

// Admin & Office, Accountants and Architect: one picture per element.
// References ▸ Style: how a citation looks in the text (author-year or
// [1]) and how the list is ordered (A-Z by author, or 1 2 3 as cited),
// and J. for first names as initials.
function bibStyleIcon(s: string, p: Omit<IconProps, 'arg'>) {
  const ay = s.endsWith('nat'), cited = ['unsrt', 'unsrtnat', 'ieeetr'].includes(s), init = ['abbrv', 'abbrvnat', 'ieeetr'].includes(s)
  return <Svg {...p}><rect x={1.5} y={2.5} width={21} height={8} rx={1.5} fill='#EEF4FC' stroke={BLUE} strokeWidth={0.6} />
    <text x={12} y={8.9} fontSize={6} fontWeight={700} fill={BLUE} textAnchor='middle' fontFamily='Georgia'>{ay ? '(A 23)' : '[1]'}</text>
    <text x={2} y={19.5} fontSize={5.6} fontWeight={700} fill={cited ? '#E65100' : '#2E7D32'} fontFamily='Helvetica'>{cited ? '1 2 3' : 'A→Z'}</text>
    {init ? <text x={22} y={19.5} fontSize={5.6} fill={INK} textAnchor='end' fontFamily='Georgia'>J.</text> : null}
    <line x1={2} y1={22} x2={22} y2={22} stroke='#bbb' strokeWidth={0.8} /></Svg>
}

export function OfficeIcon({ arg = 'fintable', ...p }: IconProps) {
  const l = (x1: number, y1: number, x2: number, y2: number, c: string = INK, w = 1.2) => <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeWidth={w} strokeLinecap='round' />
  const page = <rect x={4} y={2} width={16} height={20} rx={1} fill='#fff' stroke={INK} strokeWidth={1} />
  const rows = (y0: number, n: number, gap = 3) => Array.from({ length: n }, (_, i) => <g key={i}>{l(7, y0 + i * gap, 17, y0 + i * gap, '#999', 1)}</g>)
  if (arg.startsWith('bibstyle_')) return bibStyleIcon(arg.slice('bibstyle_'.length), p)
  switch (arg) {
    case 'letterhead': return <Svg {...p}>{page}<rect x={4} y={2} width={16} height={5} fill={BLUE} />{l(6, 4.5, 13, 4.5, '#fff', 1.5)}{rows(11, 4)}</Svg>
    case 'signature': return <Svg {...p}><path d='M3 15 C6 6, 8 18, 11 11 S 15 15, 21 9' fill='none' stroke={BLUE} strokeWidth={1.4} />{l(3, 19, 21, 19)}</Svg>
    case 'formfields': return <Svg {...p}>{l(3, 6, 8, 6, '#999')}<rect x={10} y={3.5} width={11} height={5} fill='#eef4fb' stroke={BLUE} />{l(3, 14, 8, 14, '#999')}<rect x={10} y={11.5} width={11} height={5} fill='#eef4fb' stroke={BLUE} /><rect x={10} y={18.5} width={3.5} height={3.5} fill='#fff' stroke={BLUE} />{l(10.8, 20.2, 11.8, 21.2, GREEN, 1)}{l(11.8, 21.2, 13, 19.2, GREEN, 1)}</Svg>
    case 'agenda': return <Svg {...p}>{page}{[7, 11, 15, 19].map(y => <g key={y}><circle cx={7.5} cy={y} r={1} fill={BLUE} />{l(10, y, 17, y, '#999', 1)}</g>)}</Svg>
    case 'actions': return <Svg {...p}>{[5, 12, 19].map((y, i) => <g key={y}><rect x={3} y={y - 2.5} width={5} height={5} rx={1} fill={i === 0 ? '#e5f3e5' : '#fff'} stroke={i === 0 ? GREEN : INK} />{i === 0 && l(4, y, 5.5, y + 1.3, GREEN)}{i === 0 && l(5.5, y + 1.3, 7.2, y - 1.3, GREEN)}{l(10.5, y, 21, y, '#999')}</g>)}</Svg>
    case 'certificate': return <Svg {...p}><rect x={2} y={4} width={20} height={14} fill='#fff' stroke={BLUE} strokeWidth={1.6} /><rect x={3.5} y={5.5} width={17} height={11} fill='none' stroke={BLUE} strokeWidth={0.5} />{l(7, 9, 17, 9, BLUE, 1.6)}{l(8, 12.5, 16, 12.5, '#999', 1)}<circle cx={12} cy={18} r={2.6} fill='#E65100' /><path d='M10.6 20 L10 23 L12 22 L14 23 L13.4 20' fill='#E65100' /></Svg>
    case 'stamp': return <Svg {...p}><g transform='rotate(-14 12 12)'><rect x={2.5} y={7} width={19} height={10} rx={1.5} fill='none' stroke={RED} strokeWidth={1.8} /><text x={12} y={14.3} textAnchor='middle' fontSize={6} fontWeight={800} fill={RED} fontFamily='Arial'>OK</text></g></Svg>
    case 'calendar': return <Svg {...p}><rect x={3} y={4} width={18} height={17} rx={1.5} fill='#fff' stroke={INK} /><rect x={3} y={4} width={18} height={4.5} fill={BLUE} />{l(7.5, 2.5, 7.5, 6, INK, 1.4)}{l(16.5, 2.5, 16.5, 6, INK, 1.4)}{[0, 1, 2].map(r => [0, 1, 2, 3].map(c => <rect key={`${r}${c}`} x={5 + c * 3.8} y={10.5 + r * 3.4} width={2.6} height={2.2} fill={r === 1 && c === 2 ? '#E65100' : '#c9d6e6'} />))}</Svg>
    case 'fintable': return <Svg {...p}>{page}{l(6, 6, 18, 6, INK, 1.4)}{[9, 12].map(y => <g key={y}>{l(7, y, 11, y, '#999', 1)}{l(14, y, 18, y, BLUE, 1)}</g>)}{l(13, 14.5, 18, 14.5, INK, 0.8)}{l(7, 17, 11, 17, INK, 1.4)}{l(14, 17, 18, 17, INK, 1.4)}{l(13, 19, 18, 19, INK, 0.7)}{l(13, 20, 18, 20, INK, 0.7)}</Svg>
    case 'invoice': return <Svg {...p}>{page}<text x={7} y={8} fontSize={5} fontWeight={800} fill={BLUE} fontFamily='Arial'>£</text>{l(12, 6, 17, 6, '#999', 1)}{rows(11, 3)}{l(12, 19.5, 17, 19.5, INK, 1.6)}</Svg>
    case 'budget': return <Svg {...p}>{[[4, 12, 9], [10, 8, 12], [16, 14, 11]].map(([x, b, a]) => <g key={x}><rect x={x} y={21 - b} width={2.6} height={b} fill='#c9d6e6' /><rect x={x + 2.6} y={21 - a} width={2.6} height={a} fill={a > b ? RED : GREEN} /></g>)}{l(2, 21, 22, 21)}</Svg>
    case 'loan': return <Svg {...p}><path d='M3 5 Q 12 7, 21 20' fill='none' stroke={BLUE} strokeWidth={1.6} /><path d='M3 20 Q 12 18, 21 5' fill='none' stroke='#E65100' strokeWidth={1.2} strokeDasharray='2 1.5' />{l(3, 21, 21, 21)}{l(3, 3, 3, 21)}</Svg>
    case 'kpi': return <Svg {...p}><rect x={2} y={5} width={9} height={14} rx={1.5} fill='#fff' stroke={INK} /><rect x={13} y={5} width={9} height={14} rx={1.5} fill='#fff' stroke={INK} />{l(4, 9, 9, 9, '#999', 1)}{l(4, 13, 9, 13, INK, 2.2)}{l(15, 9, 20, 9, '#999', 1)}{l(15, 13, 20, 13, INK, 2.2)}<polygon points='4,17.5 6,17.5 5,15.8' fill={GREEN} /><polygon points='15,15.8 17,15.8 16,17.5' fill={RED} /></Svg>
    case 'waterfall': return <Svg {...p}><rect x={2} y={8} width={3.5} height={13} fill={BLUE} /><rect x={6.5} y={4} width={3.5} height={4} fill={GREEN} /><rect x={11} y={4} width={3.5} height={7} fill={RED} /><rect x={15.5} y={11} width={3.5} height={3} fill={RED} /><rect x={20} y={14} width={2.5} height={7} fill={BLUE} />{l(1.5, 21, 22.5, 21, INK, 0.8)}</Svg>
    case 'floorplan': return <Svg {...p}><rect x={3} y={3} width={18} height={18} fill='#fff' stroke={INK} strokeWidth={2} />{l(12, 3, 12, 13, INK, 2)}{l(3, 13, 8, 13, INK, 2)}{l(11, 13, 21, 13, INK, 2)}<path d='M8 13 A3 3 0 0 1 11 16' fill='none' stroke={BLUE} strokeWidth={0.8} />{l(14, 21, 19, 21, '#fff', 2)}{l(14, 21, 19, 21, BLUE, 0.7)}</Svg>
    case 'titleblock': return <Svg {...p}><rect x={2} y={6} width={20} height={12} fill='#fff' stroke={INK} strokeWidth={1.2} /><rect x={2} y={6} width={6} height={12} fill={BLUE} />{l(8, 10, 22, 10, INK, 0.6)}{l(8, 14, 22, 14, INK, 0.6)}{l(12.7, 14, 12.7, 18, INK, 0.6)}{l(17.3, 14, 17.3, 18, INK, 0.6)}{l(9.5, 8, 15, 8, INK, 1.4)}</Svg>
    case 'scalebar': return <Svg {...p}>{[0, 1, 2, 3].map(i => <rect key={i} x={2 + i * 3.5} y={17} width={3.5} height={2.2} fill={i % 2 ? '#fff' : INK} stroke={INK} strokeWidth={0.6} />)}<polygon points='18.5,3 16,12 18.5,10.5' fill={INK} /><polygon points='18.5,3 21,12 18.5,10.5' fill='#fff' stroke={INK} strokeWidth={0.6} /><text x={18.5} y={16} textAnchor='middle' fontSize={4.5} fontWeight={700} fill={INK} fontFamily='Arial'>N</text></Svg>
    case 'rooms': return <Svg {...p}>{page}{l(6, 6, 18, 6, INK, 1.2)}{[9, 12, 15].map(y => <g key={y}>{l(7, y, 12, y, '#999', 1)}{l(14.5, y, 17, y, BLUE, 1)}</g>)}<text x={15.5} y={20.5} textAnchor='middle' fontSize={4} fontWeight={700} fill={BLUE} fontFamily='Arial'>m²</text></Svg>
    case 'revisions': return <Svg {...p}>{page}{[7, 11, 15, 19].map((y, i) => <g key={y}><circle cx={8} cy={y} r={1.6} fill='#fff' stroke={i === 3 ? '#E65100' : BLUE} /><text x={8} y={y + 1} textAnchor='middle' fontSize={2.6} fontWeight={700} fill={INK} fontFamily='Arial'>{'ABCD'[i]}</text>{l(11, y, 17, y, '#999', 1)}</g>)}</Svg>
    case 'pfd': return <Svg {...p}><rect x={1.5} y={6} width={5} height={10} rx={2} fill='#fff' stroke={INK} /><circle cx={12} cy={15} r={3} fill='#fff' stroke={INK} /><polygon points='10.8,13.3 14,15 10.8,16.7' fill={INK} /><rect x={17.5} y={4} width={5} height={14} rx={2} fill='#fff' stroke={INK} />{l(6.5, 15, 9, 15, BLUE, 1.4)}{l(15, 15, 17.5, 15, BLUE, 1.4)}</Svg>
    case 'streamtable': return <Svg {...p}>{page}{l(6, 6, 18, 6, INK, 1.2)}{[9, 12, 15, 18].map(y => <g key={y}>{l(7, y, 10, y, '#999', 1)}{l(12, y, 14, y, BLUE, 1)}{l(15.5, y, 17.5, y, BLUE, 1)}</g>)}</Svg>
    case 'massbalance': return <Svg {...p}><rect x={8} y={7} width={8} height={10} rx={1} fill='#fff' stroke={INK} />{l(2, 9, 8, 9, BLUE, 1.6)}{l(2, 15, 8, 15, BLUE, 1.6)}{l(16, 12, 22, 12, GREEN, 1.6)}<text x={12} y={13.8} textAnchor='middle' fontSize={5} fontWeight={800} fill={INK} fontFamily='Arial'>Σ</text></Svg>
    case 'quantum': return <Svg {...p}>{l(2, 8, 22, 8)}{l(2, 16, 22, 16)}<rect x={4} y={5} width={6} height={6} fill='#fff' stroke={BLUE} strokeWidth={1.2} /><text x={7} y={10} fontSize={5.5} textAnchor='middle' fill={INK} fontWeight={700}>H</text>{l(14, 8, 14, 18.5)}<circle cx={14} cy={8} r={1.4} fill={INK} /><circle cx={14} cy={16} r={2.6} fill='#fff' stroke={INK} strokeWidth={1} />{l(11.4, 16, 16.6, 16, INK, 1)}<rect x={17.5} y={5} width={4.5} height={6} fill='#fff' stroke={BLUE} strokeWidth={1.1} /><path d='M18.3 9.8 A 2.2 2.2 0 0 1 21.2 9.8' fill='none' stroke={INK} strokeWidth={0.8} /></Svg>
    case 'commdiag': return <Svg {...p}><text x={4} y={8} fontSize={6.5} fontStyle='italic' fill={INK} fontFamily='Georgia'>A</text><text x={17} y={8} fontSize={6.5} fontStyle='italic' fill={INK} fontFamily='Georgia'>B</text><text x={4} y={21} fontSize={6.5} fontStyle='italic' fill={INK} fontFamily='Georgia'>C</text><text x={17} y={21} fontSize={6.5} fontStyle='italic' fill={INK} fontFamily='Georgia'>D</text><path d='M9 6 H15 M13.5 4.6 L15 6 L13.5 7.4 M9 19 H15 M13.5 17.6 L15 19 L13.5 20.4 M6 9.5 V15 M4.6 13.5 L6 15 L7.4 13.5 M19 9.5 V15 M17.6 13.5 L19 15 L20.4 13.5' fill='none' stroke={BLUE} strokeWidth={1.1} /></Svg>
    case 'kmap': return <Svg {...p}><rect x={4} y={4} width={17} height={17} fill='#fff' stroke={INK} strokeWidth={1} />{l(8.25, 4, 8.25, 21, '#999', 0.6)}{l(12.5, 4, 12.5, 21, '#999', 0.6)}{l(16.75, 4, 16.75, 21, '#999', 0.6)}{l(4, 8.25, 21, 8.25, '#999', 0.6)}{l(4, 12.5, 21, 12.5, '#999', 0.6)}{l(4, 16.75, 21, 16.75, '#999', 0.6)}<rect x={8.6} y={8.6} width={7.8} height={3.6} rx={1.8} fill='none' stroke={BLUE} strokeWidth={1.3} /><rect x={4.4} y={12.9} width={3.6} height={7.8} rx={1.8} fill='none' stroke='#C62828' strokeWidth={1.3} /></Svg>
    case 'timing': return <Svg {...p}><path d='M2 9 H5 V4 H8 V9 H11 V4 H14 V9 H17 V4 H20 V9 H22' fill='none' stroke={INK} strokeWidth={1.2} /><path d='M2 19 L4 15 H11 L13 19 L11 23 H4 Z M13 19 L15 15 H20 L22 19 L20 23 H15 Z' fill='#fff' stroke={BLUE} strokeWidth={1.1} transform='translate(0 -2)' /></Svg>
    case 'mccabe': return <Svg {...p}>{l(3, 21, 21, 21)}{l(3, 21, 3, 3)}{l(3, 21, 21, 3, '#999', 0.7)}<path d='M3 21 Q 5 6, 21 3' fill='none' stroke={BLUE} strokeWidth={1.4} /><path d='M19 19 H 12 V 13 H 7.5 V 9 H 5 V 6.5' fill='none' stroke={RED} strokeWidth={1} /></Svg>
    case 'ternary': return <Svg {...p}><polygon points='12,3 22,20 2,20' fill='#fff' stroke={INK} strokeWidth={1.2} />{l(7, 11.5, 17, 11.5, '#ccc', 0.6)}{l(9.5, 20, 14.5, 11.5, '#ccc', 0.6)}<circle cx={11} cy={14} r={1.3} fill={RED} /><circle cx={15} cy={17} r={1.3} fill={RED} /><circle cx={8} cy={17.5} r={1.3} fill={RED} /></Svg>
    case 'rose': return <Svg {...p}><circle cx={12} cy={12} r={9.5} fill='#fff' stroke={INK} /><path d='M12 12 L14.5 3 A9.3 9.3 0 0 1 18.5 5.5 Z' fill={BLUE} /><path d='M12 12 L19 8 A8 8 0 0 1 20 12 Z' fill={BLUE} opacity={0.7} /><path d='M12 12 L6 17 A7 7 0 0 1 5 13 Z' fill={BLUE} opacity={0.6} /><text x={12} y={2.6} textAnchor='middle' fontSize={3.5} fontWeight={700} fill={INK} fontFamily='Arial'>N</text></Svg>
    case 'stratcol': return <Svg {...p}><rect x={6} y={2} width={11} height={5} fill='#F3E2A0' stroke={INK} strokeWidth={0.7} /><rect x={6} y={7} width={8} height={4} fill='#B6BCC4' stroke={INK} strokeWidth={0.7} /><rect x={6} y={11} width={13} height={6} fill='#AFCDE3' stroke={INK} strokeWidth={0.7} />{l(6, 14, 19, 14, INK, 0.5)}{l(10, 11, 10, 14, INK, 0.5)}{l(14, 14, 14, 17, INK, 0.5)}<rect x={6} y={17} width={14} height={5} fill='#E9AFAF' stroke={INK} strokeWidth={0.7} /></Svg>
    case 'quote': return <Svg {...p}>{page}<text x={6.5} y={8.5} fontSize={5.5} fontWeight={800} fill={BLUE} fontFamily='Arial'>Q</text>{l(12, 6, 17, 6, '#999', 1)}{rows(12, 2)}{l(7, 19, 12, 19, INK, 1)}<path d='M13 19.5 l1.5 -2 1.3 1.5 1.6 -2.4' fill='none' stroke={BLUE} strokeWidth={1} /></Svg>
    case 'expenses': return <Svg {...p}><path d='M5 2 h14 v20 l-2.3 -1.6 -2.3 1.6 -2.4 -1.6 -2.3 1.6 -2.4 -1.6 -2.3 1.6 z' fill='#fff' stroke={INK} strokeWidth={1} strokeLinejoin='round' />{l(8, 7, 16, 7, '#999', 1)}{l(8, 10, 14, 10, '#999', 1)}{l(8, 13, 15, 13, '#999', 1)}{l(8, 16.5, 16, 16.5, BLUE, 1.6)}</Svg>
    case 'timesheet': return <Svg {...p}>{page}{rows(7, 3)}<circle cx={15.5} cy={16.5} r={4.5} fill='#fff' stroke={BLUE} strokeWidth={1.3} />{l(15.5, 16.5, 15.5, 13.8, BLUE, 1.2)}{l(15.5, 16.5, 17.5, 17.5, BLUE, 1.2)}</Svg>
    case 'orgchart': return <Svg {...p}><rect x={8.5} y={2} width={7} height={5} rx={1} fill={BLUE} />{l(12, 7, 12, 10, INK, 1)}{l(5, 10, 19, 10, INK, 1)}{l(5, 10, 5, 13, INK, 1)}{l(12, 10, 12, 13, INK, 1)}{l(19, 10, 19, 13, INK, 1)}{[1.5, 8.5, 15.5].map(x => <rect key={x} x={x} y={13} width={7} height={5} rx={1} fill='#fff' stroke={BLUE} strokeWidth={1.1} />)}</Svg>
    case 'swot': return <Svg {...p}><rect x={2.5} y={2.5} width={9} height={9} rx={1} fill='#2E7D32' /><rect x={12.5} y={2.5} width={9} height={9} rx={1} fill='#E65100' /><rect x={2.5} y={12.5} width={9} height={9} rx={1} fill={BLUE} /><rect x={12.5} y={12.5} width={9} height={9} rx={1} fill='#C62828' />{[['S', 7, 9.5], ['W', 17, 9.5], ['O', 7, 19.5], ['T', 17, 19.5]].map(([t, x, y]) => <text key={t as string} x={x as number} y={y as number} textAnchor='middle' fontSize={6.5} fontWeight={800} fill='#fff' fontFamily='Arial'>{t}</text>)}</Svg>
    case 'compare': return <Svg {...p}>{page}{l(6, 6, 18, 6, INK, 1.2)}{[10, 14, 18].map((y, i) => <g key={y}>{l(7, y, 10, y, '#999', 1)}<path d={`M12 ${y} l1 1 l2 -2`} fill='none' stroke={GREEN} strokeWidth={1.2} />{i === 1 ? <path d={`M16 ${y - 1} l2 2 M18 ${y - 1} l-2 2`} stroke={RED} strokeWidth={1.2} /> : <path d={`M16 ${y} l1 1 l2 -2`} fill='none' stroke={GREEN} strokeWidth={1.2} />}</g>)}</Svg>
    case 'labels': return <Svg {...p}><rect x={3} y={2} width={18} height={20} rx={1} fill='#fff' stroke={INK} />{[0, 1, 2, 3].map(r => [0, 1].map(c => <rect key={`${r}${c}`} x={4.5 + c * 8} y={3.5 + r * 4.6} width={7} height={3.8} rx={0.8} fill={r === 0 && c === 0 ? '#eef4fb' : '#fff'} stroke={r === 0 && c === 0 ? BLUE : '#bbb'} strokeWidth={0.8} />))}{l(5.5, 5, 9.5, 5, BLUE, 0.8)}{l(5.5, 6.3, 8.5, 6.3, BLUE, 0.8)}</Svg>
    case 'envelope': return <Svg {...p}><rect x={2} y={5} width={20} height={14} rx={1.2} fill='#fff' stroke={INK} strokeWidth={1.2} /><path d='M2.5 5.8 L12 12.5 L21.5 5.8' fill='none' stroke={INK} strokeWidth={1} />{l(10, 14.5, 18, 14.5, BLUE, 1)}{l(10, 16.5, 16, 16.5, BLUE, 1)}<rect x={17} y={7} width={3} height={3.4} fill={RED} /></Svg>
    case 'teaching': return <Svg {...p}><rect x={3} y={4} width={18} height={11} rx={0.8} fill='#2E5E3E' stroke='#5a3a1a' strokeWidth={1} /><text x={5} y={11} fontSize={5} fill='#fff' fontFamily='Georgia'>a+b</text>{l(13, 9, 19, 9, '#fff', 0.8)}{l(13, 12, 17, 12, '#fff', 0.8)}{l(8, 15, 6, 21, '#5a3a1a', 1.2)}{l(16, 15, 18, 21, '#5a3a1a', 1.2)}</Svg>
    case 'lecturing': return <Svg {...p}><path d='M2 9 L12 4 L22 9 L12 14 Z' fill={INK} /><path d='M6 11 L6 16 C9 18.5 15 18.5 18 16 L18 11 L12 14 Z' fill={INK} opacity={0.85} />{l(21, 9, 21, 15, BLUE, 1)}<circle cx={21} cy={16} r={1} fill={BLUE} /></Svg>
    case 'lessonplan': return <Svg {...p}>{page}{l(6, 6, 14, 6, BLUE, 1.6)}{[10, 13, 16, 19].map(y => <g key={y}><text x={5.6} y={y + 1.3} fontSize={3.4} fill='#999'>{y - 1}'</text>{l(10, y, 18, y, INK, 1)}</g>)}</Svg>
    case 'worksheet': return <Svg {...p}>{page}{[7, 13].map((y, i) => <g key={y}><text x={5.5} y={y + 1.4} fontSize={4} fontWeight={700} fill={BLUE}>{i + 1}.</text>{l(9, y, 18, y, INK, 1.1)}{l(6, y + 2.6, 18, y + 2.6, '#bbb', 0.7)}{l(6, y + 4.6, 18, y + 4.6, '#bbb', 0.7)}</g>)}</Svg>
    case 'rubric': return <Svg {...p}>{[0, 1, 2].map(r => [0, 1, 2, 3].map(c => <rect key={`${r}${c}`} x={3 + c * 4.6} y={5 + r * 5} width={4.2} height={4.4} fill={c === 0 ? '#E8E0F0' : ['#C8E6C9', '#FFF9C4', '#FFE0B2'][r]} stroke='#999' strokeWidth={0.4} />))}{l(3, 4, 21, 4, '#6A1B9A', 1.4)}</Svg>
    case 'gradebook': return <Svg {...p}>{page}{[8, 11, 14, 17].map(y => <g key={y}>{l(6, y, 10, y, INK, 1)}<text x={11.5} y={y + 1.3} fontSize={3.4} fill={y === 14 ? '#C62828' : '#2E7D32'}>{y === 14 ? '48%' : '82%'}</text></g>)}</Svg>
    case 'seating': return <Svg {...p}><rect x={7} y={2.5} width={10} height={2} fill={BLUE} />{[0, 1, 2].map(r => [0, 1].map(c => <rect key={`${r}${c}`} x={3.5 + c * 9} y={7 + r * 5} width={8} height={3.2} rx={0.5} fill='#F7F9FC' stroke={INK} strokeWidth={0.7} />))}</Svg>
    case 'classtimetable': return <Svg {...p}>{[0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => <rect key={`${r}${c}`} x={3 + c * 4.6} y={4 + r * 4.4} width={4.2} height={3.8} fill={c === 0 || r === 0 ? '#E0F2F1' : ['#BBDEFB', '#FFCDD2', '#C8E6C9', '#FFF9C4'][(r + c) % 4]} stroke='#aaa' strokeWidth={0.4} />))}</Svg>
    case 'reportcomments': return <Svg {...p}>{page}{[8, 14].map(y => <g key={y}>{l(6, y, 11, y, INK, 1.1)}<text x={14} y={y + 1.4} fontSize={4} fontWeight={700} fill={BLUE}>A</text>{l(6, y + 2.5, 18, y + 2.5, '#999', 0.7)}</g>)}</Svg>
    case 'moduleoutline': return <Svg {...p}>{page}{l(6, 6, 15, 6, BLUE, 1.6)}{[10, 13, 16, 19].map((y, i) => <g key={y}><text x={5.5} y={y + 1.3} fontSize={3.4} fill={BLUE} fontWeight={700}>{i + 1}</text>{l(8.5, y, 18, y, INK, 1)}</g>)}</Svg>
    case 'assessbrief': return <Svg {...p}>{page}{l(6, 6, 15, 6, BLUE, 1.6)}<circle cx={15} cy={12} r={3.2} fill='none' stroke='#C62828' strokeWidth={1} />{l(15, 12, 15, 10, '#C62828', 0.9)}{l(15, 12, 16.6, 12.8, '#C62828', 0.9)}{[17, 19.5].map(y => l(6, y, 18, y, '#999', 0.8))}{l(6, 10, 11, 10, INK, 1)}{l(6, 13, 10, 13, INK, 1)}</Svg>
    case 'markscheme': return <Svg {...p}>{page}{[8, 11, 14].map(y => <g key={y}>{l(6, y, 13, y, INK, 1)}<text x={14.5} y={y + 1.3} fontSize={3.6} fill={BLUE}>10</text></g>)}{l(6, 17, 18, 17, INK, 0.6)}<text x={13.5} y={20.5} fontSize={3.8} fontWeight={700} fill={INK}>/30</text></Svg>
    case 'readinglist': return <Svg {...p}>{[[3, '#1F6FB5'], [6.5, '#C62828'], [10, '#2E7D32'], [13.5, '#E65100']].map(([x, c]) => <rect key={x as number} x={x as number} y={5} width={3} height={15} fill={c as string} stroke='#333' strokeWidth={0.3} />)}<rect x={17} y={7} width={3} height={13} fill='#6A1B9A' transform='rotate(12 18.5 13.5)' /></Svg>
    case 'exampaper': return <Svg {...p}>{page}{l(7, 5.5, 17, 5.5, BLUE, 1.6)}<rect x={7} y={8} width={10} height={3} fill='none' stroke='#999' strokeWidth={0.6} />{[14, 17].map((y, i) => <g key={y}><text x={6} y={y + 1.3} fontSize={3.4} fontWeight={700} fill={BLUE}>{i + 1}</text>{l(9, y, 15, y, INK, 0.9)}<text x={15.6} y={y + 1.2} fontSize={2.8} fill='#999'>[2]</text></g>)}</Svg>
    case 'quiz': return <Svg {...p}>{[5, 10.5, 16].map((y, i) => <g key={y}><circle cx={5} cy={y} r={2} fill={i === 1 ? GREEN : '#fff'} stroke={i === 1 ? GREEN : INK} strokeWidth={0.8} />{i === 1 && <path d={`M3.9 ${y} l0.8 0.9 l1.4 -1.8`} fill='none' stroke='#fff' strokeWidth={0.8} />}<text x={8.5} y={y + 1.3} fontSize={3.6} fontWeight={700} fill={INK}>{'ABC'[i]}</text>{l(12, y, 21, y, '#999', 1)}</g>)}</Svg>
    case 'reportcards': return <Svg {...p}><rect x={6} y={4} width={15} height={18} rx={1} fill='#eef2f7' stroke='#999' strokeWidth={0.6} /><rect x={3} y={2} width={15} height={18} rx={1} fill='#fff' stroke={INK} />{l(5, 5, 16, 5, BLUE, 1.6)}{[9, 12, 15].map(y => <g key={y}>{l(5, y, 11, y, '#999', 1)}<text x={13} y={y + 1.2} fontSize={3.2} fontWeight={700} fill={GREEN}>A</text></g>)}{l(5, 18, 10, 18, INK, 0.6)}</Svg>
    case 'autotimetable': return <Svg {...p}>{[0, 1, 2].map(r => [0, 1, 2, 3].map(c => <rect key={`${r}${c}`} x={3 + c * 4.6} y={8 + r * 4.3} width={4.2} height={3.9} fill={(r * 4 + c) % 3 === 0 ? '#80CBC4' : (r * 4 + c) % 3 === 1 ? '#FFE0B2' : '#fff'} stroke='#999' strokeWidth={0.4} />))}<path d='M4 4 h10' stroke='#00838F' strokeWidth={1.6} /><path d='M16 2.5 l2.5 2 l-2.5 2' fill='none' stroke='#00838F' strokeWidth={1.2} /></Svg>
    case 'infographic': return <Svg {...p}>{[[2, 3], [12.5, 3], [2, 13], [12.5, 13]].map(([x, y], i) => <g key={i}><rect x={x} y={y} width={9.5} height={8.5} rx={1.2} fill='#F5F7FA' stroke='#C9D3DE' strokeWidth={0.5} /><circle cx={x + 4.75} cy={y + 2.6} r={1.6} fill={BLUE} /><rect x={x + 2.2} y={y + 5} width={5.1} height={1.5} fill={INK} /><rect x={x + 2.8} y={y + 7} width={3.9} height={0.6} fill='#999' /></g>)}</Svg>
    case 'attendance': return <Svg {...p}>{[7, 11.5, 16].map(y => <g key={y}>{l(3, y, 8, y, INK, 1)}{[10, 14, 18].map((x, i) => <g key={x}><rect x={x - 1.5} y={y - 1.5} width={3} height={3} fill='none' stroke={INK} strokeWidth={0.6} />{(i + y) % 3 ? <path d={`M${x - 1} ${y} l0.8 0.9 l1.4 -1.8`} fill='none' stroke='#2E7D32' strokeWidth={0.8} /> : null}</g>)}</g>)}</Svg>
    case 'memo': return <Svg {...p}>{page}{l(6, 6, 12, 6, BLUE, 1.6)}{[9, 11.5, 14].map(y => <g key={y}>{l(6, y, 9, y, INK, 1)}{l(10.5, y, 18, y, '#999', 1)}</g>)}{l(6, 16.5, 18, 16.5, INK, 0.6)}{l(6, 19, 16, 19, '#bbb', 0.8)}</Svg>
    case 'purchase': return <Svg {...p}>{page}{l(6, 6, 13, 6, BLUE, 1.6)}{[10, 13, 16].map(y => <g key={y}>{l(6, y, 14, y, '#999', 1)}{l(15.5, y, 18, y, INK, 1)}</g>)}{l(12, 18.5, 18, 18.5, INK, 1.4)}</Svg>
    case 'pricelist': return <Svg {...p}>{page}{l(6, 6, 12, 6, BLUE, 1.6)}{[9.5, 12, 16, 18.5].map(y => <g key={y}>{l(6, y, 13, y, '#999', 1)}<text x={14.5} y={y + 1.3} fontSize={4} fill={INK}>£</text>{l(16.5, y, 18, y, INK, 1)}</g>)}{l(6, 14, 10, 14, BLUE, 1.2)}</Svg>
    case 'tickets': return <Svg {...p}><rect x={2.5} y={6} width={19} height={12} rx={1} fill='#fff' stroke={INK} /><rect x={2.5} y={6} width={19} height={1.5} fill={BLUE} />{l(8.5, 8, 8.5, 18, '#888', 0.8)}<text x={3.6} y={12.5} fontSize={3.6} fill={BLUE} fontWeight={700}>001</text>{l(10, 11, 19.5, 11, INK, 1.4)}{l(10, 14, 17, 14, '#999', 1)}</Svg>
    case 'rota': return <Svg {...p}>{[0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => <rect key={`${r}${c}`} x={7 + c * 3.8} y={5 + r * 3.8} width={3.2} height={3.2} rx={0.5} fill={['#1F6FB5', '#E65100', '#6A1B9A', '#ddd'][(r + c * 3) % 4]} />))}{[0, 1, 2, 3].map(r => l(2.5, 6.6 + r * 3.8, 5.5, 6.6 + r * 3.8, INK, 1))}</Svg>
    case 'dayjournal': return <Svg {...p}>{page}{l(6, 6, 14, 6, BLUE, 1.6)}{[9.5, 12].map(y => <g key={y}><rect x={6} y={y - 1} width={2} height={2} fill='none' stroke={INK} strokeWidth={0.7} />{l(9.5, y, 18, y, '#999', 1)}</g>)}{[15, 17, 19].map(y => <g key={y}>{l(6, y, 8, y, BLUE, 1)}{l(9.5, y, 18, y, '#bbb', 0.8)}</g>)}</Svg>
    case 'weekjournal': return <Svg {...p}>{page}{l(6, 6, 14, 6, BLUE, 1.6)}{[9, 11.3, 13.6, 15.9, 18.2].map(y => <g key={y}>{l(6, y, 13, y, '#999', 1)}<rect x={14.5} y={y - 0.8} width={1.6} height={1.6} fill='none' stroke={INK} strokeWidth={0.6} /><rect x={16.8} y={y - 0.8} width={1.6} height={1.6} fill='none' stroke={INK} strokeWidth={0.6} /></g>)}</Svg>
    case 'cards': return <Svg {...p}><rect x={2} y={4} width={16} height={10} rx={1} fill='#fff' stroke='#bbb' /><rect x={5} y={9} width={17} height={11} rx={1} fill='#fff' stroke={INK} /><rect x={5} y={9} width={17} height={1.6} fill={BLUE} />{l(7, 13.5, 15, 13.5, INK, 1.4)}{l(7, 15.8, 13, 15.8, '#999', 1)}{l(7, 18, 18, 18, '#999', 0.8)}</Svg>
    case 'mailmerge': return <Svg {...p}><rect x={7} y={2} width={13} height={16} rx={1} fill='#fff' stroke='#bbb' /><rect x={4} y={5} width={13} height={16} rx={1} fill='#fff' stroke={INK} /><rect x={6} y={8} width={7} height={2.6} rx={0.6} fill='#eef4fb' stroke={BLUE} strokeWidth={0.8} />{l(6.5, 13.5, 14.5, 13.5, '#999', 1)}{l(6.5, 16, 13, 16, '#999', 1)}{l(6.5, 18.5, 14, 18.5, '#999', 1)}</Svg>
    case 'contactline': return <Svg {...p}><circle cx={4.5} cy={12} r={2.2} fill={BLUE} />{l(8, 12, 11, 12, '#999', 1)}<circle cx={14} cy={12} r={2.2} fill={BLUE} />{l(17.5, 12, 21, 12, '#999', 1)}</Svg>
    case 'clauses': return <Svg {...p}><text x={2} y={8} fontSize={6} fontWeight={800} fill={BLUE} fontFamily='Arial'>1.</text>{l(9, 6, 21, 6, INK, 1.2)}<text x={5} y={14} fontSize={5} fill={BLUE} fontFamily='Arial'>1.1</text>{l(12, 12, 21, 12, '#999', 1)}<text x={5} y={20} fontSize={5} fill={BLUE} fontFamily='Arial'>1.2</text>{l(12, 18, 21, 18, '#999', 1)}</Svg>
    case 'cvsection': return <Svg {...p}>{l(8, 5, 16, 5, INK, 1.6)}{l(3, 10, 6, 10, BLUE, 1)}<circle cx={9} cy={10} r={0.9} fill={INK} />{l(11, 10, 21, 10, '#999', 1)}{l(11, 13, 19, 13, '#999', 1)}{l(3, 17, 6, 17, BLUE, 1)}<circle cx={9} cy={17} r={0.9} fill={INK} />{l(11, 17, 21, 17, '#999', 1)}</Svg>
    case 'epigraph': return <Svg {...p}>{l(9, 6, 21, 6, '#999', 1)}{l(9, 9, 21, 9, '#999', 1)}{l(12, 12, 21, 12, '#999', 1)}{l(9, 15, 21, 15, INK, 0.7)}{l(14, 18, 21, 18, BLUE, 1.2)}<text x={2} y={11} fontSize={9} fontFamily='Georgia' fill={BLUE}>“</text></Svg>
    case 'poem': return <Svg {...p}>{l(6, 4, 18, 4, INK, 1.4)}{l(4, 8, 17, 8, '#999', 1)}{l(4, 11, 15, 11, '#999', 1)}{l(4, 16, 18, 16, '#999', 1)}{l(4, 19, 14, 19, '#999', 1)}</Svg>
    case 'chaptoc': return <Svg {...p}>{l(3, 5, 15, 5, INK, 1.4)}{[9, 13, 17].map(y => <g key={y}>{l(5, y, 13, y, '#999', 1)}{l(14, y, 18, y, '#ccc', 0.8)}<text x={19} y={y + 1.5} fontSize={4.5} fill={BLUE} fontFamily='Arial'>{(y - 5) / 4}</text></g>)}</Svg>
    case 'endnotes': return <Svg {...p}>{page}<text x={6} y={9} fontSize={5} fontWeight={700} fill={INK} fontFamily='Arial'>Notes</text>{[13, 16, 19].map((y, i) => <g key={y}><text x={6} y={y + 1.5} fontSize={4} fill={BLUE} fontFamily='Arial'>{i + 1}</text>{l(9, y, 18, y, '#999', 1)}</g>)}</Svg>
    // Each fncychap chapter opening as it prints: where the word, the
    // number and the title go, and its rules and boxes.
    case 'chap_none': return <Svg {...p}><text x={3} y={9} fontSize={6} fontWeight={700} fill={INK} fontFamily='Georgia'>Chapter 1</text>{l(3, 15, 20, 15, INK, 2)}{l(3, 20, 14, 20, '#bbb', 0.8)}</Svg>
    case 'chap_Sonny': return <Svg {...p}><rect x={9} y={2.5} width={12} height={7} fill='none' stroke={INK} strokeWidth={0.8} /><text x={10.2} y={8} fontSize={4.6} fill={INK} fontFamily='Georgia'>Chap. 1</text>{l(3, 13, 21, 13, INK, 0.6)}{l(9, 16.5, 21, 16.5, INK, 1.8)}{l(3, 19.5, 21, 19.5, INK, 0.6)}</Svg>
    case 'chap_Lenny': return <Svg {...p}><text x={2} y={9} fontSize={5.5} fill={INK} fontFamily='Helvetica' fontWeight={700}>CHAPTER</text><rect x={15} y={2} width={7} height={9} fill='none' stroke={INK} strokeWidth={0.8} /><text x={16.5} y={9.5} fontSize={8} fontWeight={700} fill={BLUE}>1</text>{l(2, 13, 22, 13, INK, 0.6)}{l(10, 17, 22, 17, INK, 1.8)}{l(2, 20.5, 22, 20.5, INK, 0.6)}</Svg>
    case 'chap_Glenn': return <Svg {...p}>{l(2, 7, 22, 7, INK, 0.6)}<rect x={9} y={3} width={6} height={8} fill='#fff' stroke={INK} strokeWidth={0.8} /><text x={10.4} y={9.6} fontSize={7} fontWeight={700} fill={BLUE}>1</text>{l(2, 15, 22, 15, INK, 0.6)}{l(5, 18.5, 19, 18.5, INK, 1.8)}{l(2, 21.5, 22, 21.5, INK, 0.6)}</Svg>
    case 'chap_Conny': return <Svg {...p}>{l(2, 3, 22, 3, INK, 1.4)}<text x={5} y={9.5} fontSize={5} fill={INK} fontFamily='Georgia'>Chapter 1</text>{l(2, 12, 22, 12, INK, 1.4)}{l(6, 17, 18, 17, INK, 1.8)}{l(8, 20.5, 16, 20.5, '#bbb', 0.8)}</Svg>
    case 'chap_Rejne': return <Svg {...p}>{l(2, 8, 22, 8, INK, 0.6)}<path d='M12 3 L16 8 L12 13 L8 8 Z' fill='#fff' stroke={INK} strokeWidth={0.8} /><text x={10.6} y={10} fontSize={5} fontWeight={700} fill={BLUE}>1</text>{l(5, 17, 19, 17, INK, 1.8)}{l(2, 21, 22, 21, INK, 0.6)}</Svg>
    case 'chap_Bjarne': return <Svg {...p}><text x={4.5} y={6.5} fontSize={4.2} fill={INK} fontFamily='Georgia' letterSpacing={0.6}>CHAPTER</text><text x={9} y={14} fontSize={8} fill={BLUE} fontFamily='Georgia'>I</text>{l(2, 16.5, 22, 16.5, INK, 0.6)}{l(5, 20, 19, 20, INK, 1.8)}</Svg>
    case 'chap_Bjornstrup': return <Svg {...p}><rect x={2} y={4} width={20} height={7} fill='#ccc' /><text x={16} y={10.2} fontSize={7} fontWeight={700} fill={BLUE}>1</text><text x={3} y={9.5} fontSize={4.2} fill={INK} fontFamily='Georgia' fontStyle='italic'>Chapter</text>{l(8, 16, 22, 16, INK, 1.8)}{l(12, 20, 22, 20, '#bbb', 0.8)}</Svg>
    case 'chapstyle': return <Svg {...p}><text x={3} y={9} fontSize={6} fill={'#999'} fontFamily='Georgia' fontStyle='italic'>Chapter</text><text x={4} y={19} fontSize={10} fontWeight={700} fill={BLUE} fontFamily='Georgia'>1</text>{l(11, 15, 21, 15, INK, 1.4)}{l(11, 19, 19, 19, '#999', 1)}</Svg>
    case 'finance': return <Svg {...p}><rect x={3} y={13} width={3.5} height={8} fill={BLUE} /><rect x={8.5} y={9} width={3.5} height={12} fill={BLUE} /><rect x={14} y={5} width={3.5} height={16} fill={BLUE} />{l(2, 21.5, 22, 21.5)}<path d='M3 11 L9 6.5 L13 8.5 L21 3' fill='none' stroke={GREEN} strokeWidth={1.5} /></Svg>
    // The Picture tab (app/actions/pictureFormat.ts).
    case 'pic_change': return <Svg {...p}><rect x={2.5} y={4} width={14} height={11} rx={1} fill='#e3eefa' stroke={BLUE} /><path d='M4 13 L8 9 L11 12 L13 10 L15 13 Z' fill={BLUE} /><path d='M14 20 A5 5 0 1 0 21 15' fill='none' stroke={GREEN} strokeWidth={1.5} /><path d='M21 12 L21.5 15.5 L18 15.5' fill='none' stroke={GREEN} strokeWidth={1.5} /></Svg>
    case 'pic_reset': return <Svg {...p}><rect x={5} y={5} width={15} height={12} rx={1} fill='#e3eefa' stroke={BLUE} /><path d='M7 15 L11 10 L14 13 L16 11 L18 15 Z' fill={BLUE} /><path d='M3 9 A7 7 0 0 1 10 3' fill='none' stroke={RED} strokeWidth={1.5} /><path d='M2 6 L3 9.5 L6 8' fill='none' stroke={RED} strokeWidth={1.5} /></Svg>
    case 'pic_corrections': return <Svg {...p}><circle cx={12} cy={12} r={5} fill='#F9A825' />{[0, 45, 90, 135, 180, 225, 270, 315].map(a => <line key={a} x1={12 + 7 * Math.cos(a * Math.PI / 180)} y1={12 + 7 * Math.sin(a * Math.PI / 180)} x2={12 + 9.5 * Math.cos(a * Math.PI / 180)} y2={12 + 9.5 * Math.sin(a * Math.PI / 180)} stroke='#F9A825' strokeWidth={1.6} strokeLinecap='round' />)}<path d='M12 7 A5 5 0 0 1 12 17 Z' fill='#8a5a00' /></Svg>
    case 'pic_color': return <Svg {...p}><circle cx={9} cy={9} r={5.5} fill='#e53935' opacity={0.8} /><circle cx={15} cy={9} r={5.5} fill='#43a047' opacity={0.8} /><circle cx={12} cy={14.5} r={5.5} fill='#1e88e5' opacity={0.8} /></Svg>
    case 'pic_border': return <Svg {...p}><rect x={3} y={4} width={18} height={14} fill='none' stroke={BLUE} strokeWidth={2.2} /><path d='M6 15 L10 10 L13 13 L15 11 L18 15 Z' fill='#9bbbe0' /></Svg>
    case 'pic_rotate': return <Svg {...p}><rect x={7} y={9} width={11} height={9} rx={1} fill='#e3eefa' stroke={BLUE} /><path d='M5 13 A7 7 0 0 1 14 4' fill='none' stroke={INK} strokeWidth={1.5} /><path d='M11 2 L14.5 4 L11.5 6.5' fill='none' stroke={INK} strokeWidth={1.5} /></Svg>
    case 'pic_crop': return <Svg {...p}><path d='M6 2 V18 H22' fill='none' stroke={INK} strokeWidth={2} /><path d='M2 6 H18 V22' fill='none' stroke={INK} strokeWidth={2} /><rect x={8} y={8} width={8} height={8} fill='#9bbbe0' /></Svg>
    // Insert's fancier elements (core/fancy.ts).
    case 'wordart': return <Svg {...p}><text x={12.8} y={18.6} textAnchor='middle' fontSize={17} fontWeight={800} fill='#bbb' fontFamily='Georgia, serif'>A</text><text x={12} y={18} textAnchor='middle' fontSize={17} fontWeight={800} fill='#fff' stroke={BLUE} strokeWidth={1.3} fontFamily='Georgia, serif'>A</text></Svg>
    case 'ornament': return <Svg {...p}>{l(2, 12, 8, 12, BLUE, 1)}{l(16, 12, 22, 12, BLUE, 1)}<path d='M8 12 C9 8, 11 8, 12 12 C13 16, 15 16, 16 12 C15 8, 13 8, 12 12 C11 16, 9 16, 8 12 Z' fill='none' stroke={BLUE} strokeWidth={1.2} /></Svg>
    case 'dirtree': return <Svg {...p}><rect x={3} y={3} width={7} height={4.5} rx={0.8} fill='#F9A825' />{l(5, 8, 5, 19, INK, 1)}{l(5, 13, 9, 13, INK, 1)}{l(5, 19, 9, 19, INK, 1)}<rect x={10} y={11} width={9} height={4} rx={0.6} fill='#fff' stroke={INK} strokeWidth={0.8} /><rect x={10} y={17} width={9} height={4} rx={0.6} fill='#fff' stroke={INK} strokeWidth={0.8} /></Svg>
    case 'sheet': return <Svg {...p}><rect x={2.5} y={3.5} width={19} height={17} fill='#fff' stroke={GREEN} strokeWidth={1} /><rect x={2.5} y={3.5} width={19} height={4} fill='#d9efd9' stroke={GREEN} strokeWidth={1} />{[8, 15].map(x => <g key={x}>{l(x, 3.5, x, 20.5, GREEN, 0.8)}</g>)}{[11.5, 16].map(y => <g key={y}>{l(2.5, y, 21.5, y, GREEN, 0.8)}</g>)}<text x={18} y={19.3} textAnchor='middle' fontSize={5.5} fontWeight={700} fill={GREEN} fontFamily='Arial'>Σ</text></Svg>
    case 'barcode': return <Svg {...p}>{[3, 4.6, 6, 8.4, 9.4, 11.6, 13.2, 14.2, 16.5, 18, 19.4, 21].map((x, i) => <rect key={x} x={x} y={3} width={i % 3 === 0 ? 1.2 : 0.6} height={i === 0 || i === 11 ? 16 : 14} fill={INK} />)}<text x={12} y={22.5} textAnchor='middle' fontSize={4} fill={INK} fontFamily='Arial'>978 316</text></Svg>
    case 'mindmap': return <Svg {...p}>{([[5, 5, '#2E7D32'], [19, 5, '#E65100'], [5, 19, '#6A1B9A'], [19, 19, '#C62828']] as [number, number, string][]).map(([x, y, c]) => <g key={x * 31 + y}>{l(12, 12, x, y, c, 1.8)}<circle cx={x} cy={y} r={2.8} fill={c} /></g>)}<circle cx={12} cy={12} r={4.3} fill={BLUE} /></Svg>
    case 'tree': return <Svg {...p}>{l(12, 7, 6, 15, INK, 1)}{l(12, 7, 18, 15, INK, 1)}<rect x={8} y={2.5} width={8} height={4.5} rx={1} fill={BLUE} /><rect x={2} y={15} width={8} height={4.5} rx={1} fill='#fff' stroke={BLUE} /><rect x={14} y={15} width={8} height={4.5} rx={1} fill='#fff' stroke={BLUE} /></Svg>
    case 'familytree': return <Svg {...p}>{l(12, 7.5, 12, 11, INK, 1)}{l(6, 11, 18, 11, INK, 1)}{l(6, 11, 6, 14, INK, 1)}{l(18, 11, 18, 14, INK, 1)}<circle cx={12} cy={4.5} r={3} fill={BLUE} /><circle cx={6} cy={17} r={3} fill='#fff' stroke={BLUE} strokeWidth={1.2} /><circle cx={18} cy={17} r={3} fill='#fff' stroke={BLUE} strokeWidth={1.2} /></Svg>
    case 'annoteq': return <Svg {...p}><rect x={2} y={10} width={7} height={7} rx={1.2} fill='#e3eefa' stroke={BLUE} /><text x={5.5} y={15.6} textAnchor='middle' fontSize={6} fontStyle='italic' fill={INK} fontFamily='Georgia, serif'>E</text><text x={11.5} y={15.6} textAnchor='middle' fontSize={6} fill={INK} fontFamily='Georgia, serif'>=</text><rect x={14} y={10} width={8} height={7} rx={1.2} fill='#fbe3e1' stroke={RED} /><text x={18} y={15.6} textAnchor='middle' fontSize={5.5} fontStyle='italic' fill={INK} fontFamily='Georgia, serif'>mc²</text><path d='M8 3 H5.5 V9' fill='none' stroke={BLUE} strokeWidth={1} />{l(18, 18, 18, 22, RED, 1)}</Svg>
    case 'construct': return <Svg {...p}>{l(3, 17, 21, 17, INK, 1.2)}{l(12, 3, 12, 21, BLUE, 1.2)}<path d='M8 8 A7 7 0 0 1 8 22' fill='none' stroke='#999' strokeWidth={0.8} transform='translate(-2 -3)' /><path d='M18 5 A7 7 0 0 0 18 19' fill='none' stroke='#999' strokeWidth={0.8} transform='translate(-2 0)' /><circle cx={3} cy={17} r={1.2} fill={INK} /><circle cx={21} cy={17} r={1.2} fill={INK} /></Svg>
    case 'molecule3d': return <Svg {...p}>{l(7, 15, 12, 10, '#888', 1.6)}{l(12, 10, 18, 13, '#888', 1.6)}{l(12, 10, 12, 4.5, '#888', 1.6)}<circle cx={7} cy={15} r={3} fill='#FF0D0D' stroke='#900' strokeWidth={0.5} /><circle cx={6} cy={14} r={1} fill='#fff' opacity={0.7} /><circle cx={12} cy={10} r={3.4} fill='#505050' stroke='#222' strokeWidth={0.5} /><circle cx={11} cy={9} r={1.1} fill='#fff' opacity={0.5} /><circle cx={18} cy={13} r={2} fill='#fff' stroke='#888' strokeWidth={0.6} /><circle cx={12} cy={4.5} r={2} fill='#fff' stroke='#888' strokeWidth={0.6} /><circle cx={7.5} cy={19.5} r={1.8} fill='#fff' stroke='#888' strokeWidth={0.6} />{l(7, 15, 7.5, 19.5, '#888', 1.2)}</Svg>
    case 'crystal': return <Svg {...p}><path d='M4 8 L14 8 L14 18 L4 18 Z M4 8 L9 4 L19 4 L14 8 M19 4 L19 14 L14 18' fill='none' stroke='#777' strokeWidth={0.8} />{[[4, 8], [14, 8], [14, 18], [4, 18], [9, 4], [19, 4], [19, 14]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2} fill='#AB5CF2' stroke='#5a2a8a' strokeWidth={0.4} />)}<circle cx={11.5} cy={11} r={2.3} fill='#1FF01F' stroke='#0a7a0a' strokeWidth={0.4} /></Svg>
    case 'solid3d': return <Svg {...p}><path d='M4 8 L12 4 L20 8 L20 18 L12 22 L4 18 Z' fill='#e3eefa' stroke={BLUE} strokeWidth={1} /><path d='M4 8 L12 12 L20 8 M12 12 L12 22' fill='none' stroke={BLUE} strokeWidth={1} /></Svg>
    case 'umlclass': return <Svg {...p}><rect x={6} y={2} width={12} height={9} fill='#fff' stroke={BLUE} />{l(6, 5.5, 18, 5.5, BLUE, 0.8)}{l(12, 11, 12, 15, INK, 1)}<path d='M12 11 L10 14 L14 14 Z' fill='#fff' stroke={INK} strokeWidth={0.8} />{l(5, 15, 19, 15, INK, 1)}{l(5, 15, 5, 17, INK, 1)}{l(19, 15, 19, 17, INK, 1)}<rect x={1.5} y={17} width={7} height={5} fill='#fff' stroke={BLUE} /><rect x={15.5} y={17} width={7} height={5} fill='#fff' stroke={BLUE} /></Svg>
    case 'sequence': return <Svg {...p}><rect x={2} y={2} width={7} height={4} rx={0.8} fill='#e3eefa' stroke={BLUE} /><rect x={15} y={2} width={7} height={4} rx={0.8} fill='#e3eefa' stroke={BLUE} /><path d='M5.5 6 V22 M18.5 6 V22' stroke='#999' strokeWidth={0.9} strokeDasharray='1.5 1.2' />{l(5.5, 10.5, 17.5, 10.5, INK, 1)}<path d='M18.5 10.5 L16 9 L16 12 Z' fill={INK} /><path d='M18.5 16.5 H5.5' stroke={INK} strokeWidth={1} strokeDasharray='1.5 1' />{l(5.5, 16.5, 7.8, 15.2, INK, 1)}{l(5.5, 16.5, 7.8, 17.8, INK, 1)}</Svg>
    case 'chess': return <Svg {...p}>{Array.from({ length: 16 }, (_, i) => <rect key={i} x={2 + (i % 4) * 5} y={2 + Math.floor(i / 4) * 5} width={5} height={5} fill={(i + Math.floor(i / 4)) % 2 ? '#B58863' : '#F0D9B5'} />)}<path d='M9 19 H15 L14 16 C16 13, 15 8, 12 7 L11 5 L10 8 C8 10, 10 12, 11.5 12 L9.5 16 Z' fill='#fff' stroke='#1a1a1a' strokeWidth={0.9} /></Svg>
    case 'animals': return <Svg {...p}><circle cx={7} cy={6} r={2.2} fill='#8B5A2B' /><circle cx={17} cy={6} r={2.2} fill='#8B5A2B' /><circle cx={12} cy={12} r={7.5} fill='#8B5A2B' /><ellipse cx={12} cy={15} rx={3.6} ry={2.8} fill='#E0B98E' /><circle cx={9.3} cy={10.5} r={0.9} fill='#222' /><circle cx={14.7} cy={10.5} r={0.9} fill='#222' /><ellipse cx={12} cy={13.6} rx={1.3} ry={0.9} fill='#222' /></Svg>
    case 'menukeys': return <Svg {...p}><rect x={2} y={7} width={9} height={9} rx={1.5} fill='#f4f4f4' stroke={INK} /><text x={6.5} y={13.8} textAnchor='middle' fontSize={5} fill={INK} fontFamily='Arial'>⌘</text><text x={12.5} y={13.8} textAnchor='middle' fontSize={5} fill={INK} fontFamily='Arial'>+</text><rect x={14} y={7} width={8} height={9} rx={1.5} fill='#f4f4f4' stroke={INK} /><text x={18} y={13.8} textAnchor='middle' fontSize={5.5} fill={INK} fontFamily='Arial'>S</text></Svg>
    default: return <Svg {...p}>{page}{rows(7, 5)}</Svg>
  }
}
