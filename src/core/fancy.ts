// Insert's fancier elements: text effects, ornaments, folder trees,
// spreadsheet tables, barcodes, mind maps, tree diagrams, annotated
// equations, compass constructions, 3D solids, UML class and sequence
// diagrams, chess boards and cute animals. Like the office ones
// (office.ts) each is an ordinary kTeX element - a "% kTeX <kind> {json}"
// line, then its LaTeX - and the editor draws the same drawing (draw.ts
// shapes, as SVG) the PDF prints. Where CTAN has a package made for the
// job and kTeX's LaTeX (tectonic) has it, the PDF uses it:
//   contour and shadowtext (text effects), pgfornament (ornaments),
//   dirtree (folder trees), spreadtab (formulas worked out by LaTeX),
//   GS1 (EAN-13 barcodes), tkz-euclide (constructions), tikzlings and
//   tikzducks (animals), TikZ for the rest.
// Pure: no DOM.
import { drawingTikz, texText, type Drawing, type PathSeg, type Shape } from './draw.ts'
import { ANIMAL_SIZES, ORNAMENT_SIZES } from './fancyAssets.ts'
import { CRYSTAL_DEFAULT, crystalDrawing, MOLECULE_DEFAULT, moleculeDrawing, type CrystalData, type MoleculeData } from './chem3d.ts'

export const FANCY_KINDS = ['wordart', 'ornament', 'dirtree', 'sheet', 'barcode', 'mindmap', 'tree', 'annoteq', 'construct', 'solid3d',
  'umlclass', 'sequence', 'chess', 'animals', 'molecule3d', 'crystal'] as const
export type FancyKind = typeof FANCY_KINDS[number]

export const FANCY_NAMES: Record<FancyKind, string> = {
  wordart: 'Text Effects', ornament: 'Ornament', dirtree: 'Folder Tree', sheet: 'Spreadsheet Table', barcode: 'Barcode',
  mindmap: 'Mind Map', tree: 'Tree Diagram', annoteq: 'Annotated Equation', construct: 'Compass Construction', solid3d: '3D Shapes',
  umlclass: 'UML Class Diagram', sequence: 'Sequence Diagram', chess: 'Chess Board', animals: 'Cute Animals',
  molecule3d: '3D Molecule', crystal: 'Unit Cell',
}

export type WordArtStyle = 'outline' | 'shadow' | 'gradient' | 'glow' | 'arc' | 'plain'
export interface WordArtData { text: string; style: WordArtStyle; font: 'serif' | 'sans'; bold: boolean; italic: boolean; size: number; color: string; color2: string; align: 'center' | 'left' | 'right' }
export interface OrnamentData { style: 'divider' | 'frame' | 'motif'; design: number; width: number; corner: number; motif?: number; text: string; color: string }
export interface DirTreeData { tree: string; color: string }                       // two spaces a level; "name -- comment"
export interface SheetData { title: string; rows: string[][]; header: boolean; decimals: number; color: string }
export interface BarcodeData { kind: 'ean13' | 'isbn'; code: string; height: number; caption: string; align: 'center' | 'left' | 'right' }
export interface MindMapData { text: string; color: string }                        // first line the centre, then "-" branches, "--" ideas
export interface TreeData { text: string; style: 'top' | 'left' | 'plain' | 'family'; color: string } // two spaces a level; "[yes] node"
export interface AnnotEqData { rows: string[][]; id: string; color: string }       // [part (LaTeX), label, above|below]
export type ConstructKind = 'perpbisector' | 'anglebisector' | 'circumcircle' | 'incircle' | 'equilateral' | 'perpendicular' | 'hexagon'
export interface ConstructData { kind: ConstructKind; arcs: boolean; labels: boolean; color: string }
export type SolidKind = 'cube' | 'cuboid' | 'pyramid' | 'prism' | 'cylinder' | 'cone' | 'sphere'
export interface Solid3dData { shape: SolidKind; a: number; b: number; c: number; theta: number; phi: number; labels: boolean; hidden: boolean; axes: boolean; color: string }
export interface UmlClassData { rows: string[][]; links: string[][]; color: string } // [class, attributes, methods] · [from, to, kind, label]
export interface SequenceData { participants: string; rows: string[][]; color: string } // [from, to, message, kind]
export interface ChessData { fen: string; moves: string; flip: boolean; coords: boolean; highlight: boolean; size: number; caption: string }
export interface AnimalsData { animals: string; size: number; caption: string }

export interface FancyData {
  wordart: WordArtData; ornament: OrnamentData; dirtree: DirTreeData; sheet: SheetData; barcode: BarcodeData
  mindmap: MindMapData; tree: TreeData; annoteq: AnnotEqData; construct: ConstructData; solid3d: Solid3dData
  molecule3d: MoleculeData; crystal: CrystalData
  umlclass: UmlClassData; sequence: SequenceData; chess: ChessData; animals: AnimalsData
}

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

export const FANCY_DEFAULTS: FancyData = {
  wordart: { text: 'Summer Festival', style: 'shadow', font: 'sans', bold: true, italic: false, size: 36, color: '1F6FB5', color2: 'C62828', align: 'center' },
  ornament: { style: 'divider', design: 88, width: 8, corner: 63, text: 'You are invited\nto our garden party\nSaturday 14 June, 3 pm', color: '1F6FB5' },
  dirtree: { color: '1F6FB5', tree: 'thesis/\n  main.tex -- the whole thesis\n  chapters/\n    introduction.tex\n    results.tex\n  figures/\n    plot.pdf\n  references.bib' },
  sheet: { title: 'Lab supplies', header: true, decimals: 2, color: '1F6FB5', rows: [
    ['Item', 'Qty', 'Unit price', 'Cost'], ['Beakers', '12', '2.40', '=B2*C2'], ['Pipettes', '30', '0.85', '=B3*C3'],
    ['Gloves (box)', '4', '7.99', '=B4*C4'], ['Total', '=SUM(B2:B4)', '', '=SUM(D2:D4)']] },
  barcode: { kind: 'isbn', code: '978-3-16-148410-0', height: 15, caption: '', align: 'center' },
  mindmap: { color: '1F6FB5', text: 'Thesis\n- Literature\n-- Reviews\n-- Key papers\n- Methods\n-- Synthesis\n-- XPS\n-- Modelling\n- Results\n-- Figures\n-- Tables\n- Writing\n-- Draft\n-- Proofread' },
  tree: { style: 'top', color: '1F6FB5', text: 'Sentence\n  Noun phrase\n    The\n    cat\n  Verb phrase\n    sat\n    on the mat' },
  annoteq: { id: '', color: '1F6FB5', rows: [['E', 'energy', 'above'], ['=', '', ''], ['m', 'mass', 'below'], ['c^2', 'speed of light, squared', 'above']] },
  construct: { kind: 'perpbisector', arcs: true, labels: true, color: '1F6FB5' },
  molecule3d: { ...MOLECULE_DEFAULT },
  crystal: { ...CRYSTAL_DEFAULT },
  solid3d: { shape: 'cuboid', a: 4, b: 3, c: 2, theta: 70, phi: 120, labels: true, hidden: true, axes: false, color: '1F6FB5' },
  umlclass: { color: '1F6FB5', rows: [['Shape', 'name: String', 'area(): float; draw()'], ['Circle', 'radius: float', 'area(): float'],
    ['Rectangle', 'width: float; height: float', 'area(): float'], ['Canvas', 'shapes: List', 'add(s: Shape)']],
  links: [['Circle', 'Shape', 'inherits', ''], ['Rectangle', 'Shape', 'inherits', ''], ['Canvas', 'Shape', 'aggregation', 'holds']] },
  sequence: { participants: 'User, Browser, Server', color: '1F6FB5', rows: [['User', 'Browser', 'click Save', 'call'], ['Browser', 'Server', 'POST /save', 'call'],
    ['Server', 'Server', 'write file', 'self'], ['Server', 'Browser', '200 OK', 'return'], ['Browser', 'User', 'Saved', 'return']] },
  chess: { fen: '', moves: '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6', flip: false, coords: true, highlight: true, size: 6, caption: 'The Ruy Lopez, after 3...a6' },
  animals: { animals: 'bear, duck, penguin, owl', size: 2.5, caption: '' },
}

// ---------------------------------------------------------------- helpers

const hex = (c: string) => (/^#?[0-9a-fA-F]{6}$/.test(c ?? '') ? c.replace('#', '') : '1F6FB5').toUpperCase()
const INK = '333333', GREY = '888888', LIGHT = 'E8E8E8'
const PT = 1 / 28.4528                       // one TeX point in cm
const f = (n: number) => String(Math.round(n * 1000) / 1000)
const text = (x: number, y: number, s: string, o: Partial<Extract<Shape, { t: 'text' }>> = {}): Shape => ({ t: 'text', x, y, s, size: 9.5, color: INK, ...o })
// About how wide a line of text is (cm) at pt points: Latin Modern's
// letters average a little over half an em.
export const textWidth = (s: string, pt = 10, bold = false) => [...s].length * pt * PT * (bold ? 0.56 : 0.5)
const lines = (s: string) => (s ?? '').split('\n').map(l => l.replace(/\s+$/, '')).filter(l => l.trim())
// Words in lines of at most n characters.
function wrap(s: string, n: number): string[] {
  const out: string[] = []
  let cur = ''
  for (const w of s.split(/\s+/).filter(Boolean)) {
    if (cur && (cur + ' ' + w).length > n) { out.push(cur); cur = w } else cur = cur ? cur + ' ' + w : w
  }
  if (cur) out.push(cur)
  return out.length ? out : ['']
}
// A colour mixed with white (t = 0 white, 1 the colour).
export function tint(c: string, t: number): string {
  const h = hex(c)
  return [0, 2, 4].map(i => Math.round(255 - (255 - parseInt(h.slice(i, i + 2), 16)) * t).toString(16).padStart(2, '0')).join('').toUpperCase()
}
// Between two colours (t = 0 the first, 1 the second).
function mix(a: string, b: string, t: number): string {
  const A = hex(a), B = hex(b)
  return [0, 2, 4].map(i => Math.round(parseInt(A.slice(i, i + 2), 16) * (1 - t) + parseInt(B.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('').toUpperCase()
}
const PALETTE = ['1F6FB5', '2E7D32', 'E65100', '6A1B9A', 'C62828', '00838F', 'AD1457', '558B2F']
const centred = (tikz: string) => `\\par\\medskip\\noindent\\begin{center}\n${tikz}\n\\end{center}`
const ALIGN = { center: ['\\begin{center}', '\\end{center}'], left: ['\\par\\noindent', '\\par'], right: ['\\begin{flushright}', '\\end{flushright}'] } as const
// Indented lines as [level, text]: two spaces (or a tab) a level.
function outline(s: string): [number, string][] {
  return lines(s).map(l => {
    const m = /^([ \t]*)(.*)$/.exec(l)!
    return [Math.floor(m[1].replace(/\t/g, '  ').length / 2), m[2].trim()]
  })
}

// ------------------------------------------------------------ text effects
// contour (outline, glow), shadowtext (shadow), a colour per letter
// (gradient: TikZ fadings print nothing under XeTeX), TikZ's text along
// path (arc).

function wordArtFont(d: WordArtData): string {
  const s = Math.max(8, Math.min(96, Number(d.size) || 36))
  return `\\fontsize{${f(s)}}{${f(s * 1.2)}}\\selectfont${d.font === 'sans' ? '\\sffamily' : '\\rmfamily'}${d.bold ? '\\bfseries' : ''}${d.italic ? '\\itshape' : ''}`
}
const wordArtText = (d: WordArtData) => (d.text ?? '').replace(/\s+/g, ' ').trim() || ' '
export const gradientColors = (d: WordArtData) => { const cs = [...wordArtText(d)]; return cs.map((_, i) => mix(d.color, d.color2, cs.length > 1 ? i / (cs.length - 1) : 0)) }
const arcRadius = (d: WordArtData) => Math.max(2, textWidth(wordArtText(d), d.size, d.bold) / (Math.PI * 0.7))

function wordArtLatex(d: WordArtData): string {
  const C = hex(d.color), T = wordArtText(d), F = wordArtFont(d)
  const defs = `\\definecolor{kWA}{HTML}{${C}}\\definecolor{kWAb}{HTML}{${hex(d.color2)}}`
  let body: string
  switch (d.style) {
    case 'outline': body = `{${F}\\contourlength{1.3pt}\\contour{kWA}{\\textcolor{white}{${texText(T)}}}}`; break
    case 'glow': body = `{${F}\\definecolor{kWAg}{HTML}{${tint(C, 0.3)}}\\contourlength{3pt}\\contour{kWAg}{\\textcolor{kWA}{${texText(T)}}}}`; break
    case 'shadow': body = `{${F}\\definecolor{kWAs}{HTML}{${tint(INK, 0.45)}}\\shadowcolor{kWAs}\\shadowoffset{2pt}\\color{kWA}\\shadowtext{${texText(T)}}}`; break
    case 'gradient': {
      const cs = gradientColors(d)
      body = `{${F}${[...T].map((ch, i) => (ch === ' ' ? ' ' : `\\textcolor[HTML]{${cs[i]}}{${texText(ch)}}`)).join('')}}`
      break
    }
    case 'arc': {
      const R = arcRadius(d)
      // The decoration's text: no braces, bars or dollars of its own.
      const safe = texText(T.replace(/[{}|$\\]/g, ''))
      body = `\\begin{tikzpicture}\\path[decorate,decoration={text along path,text={|${F}\\color{kWA}|${safe}},text align=center}] (${f(-R)},0) arc (180:0:${f(R)});\\end{tikzpicture}`
      break
    }
    default: body = `{${F}\\color{kWA}${texText(T)}}`
  }
  const [a, b] = ALIGN[d.align] ?? ALIGN.center
  return `\\begingroup${defs}${a}\n${body}\n${b}\\endgroup`
}

function wordArtDrawing(d: WordArtData): Drawing {
  const T = wordArtText(d), size = Math.max(8, Math.min(96, Number(d.size) || 36))
  const w = textWidth(T, size, d.bold) * 1.08, h = size * 1.25 * PT
  const base = { pt: size, font: d.font, bold: d.bold, italic: d.italic } as const
  if (d.style === 'arc') {
    const R = arcRadius(d)
    return { w: 2 * R + h, h: R + h, shapes: [text(R + h / 2, h * 0.3, T, { ...base, color: hex(d.color), fx: { arc: R } })] }
  }
  const W = Math.max(w, 1)
  const x = d.align === 'left' ? 0 : d.align === 'right' ? W : W / 2
  const anchor = d.align === 'left' ? 'west' : d.align === 'right' ? 'east' : 'center'
  const t = (o: Partial<Extract<Shape, { t: 'text' }>>) => text(x, h / 2, T, { ...base, anchor, ...o })
  switch (d.style) {
    case 'outline': return { w: W, h, shapes: [t({ color: 'FFFFFF', fx: { outline: hex(d.color) } })] }
    case 'glow': return { w: W, h, shapes: [t({ color: hex(d.color), fx: { outline: tint(d.color, 0.3), outlineW: 6 } })] }
    case 'shadow': return { w: W, h, shapes: [t({ color: hex(d.color), fx: { shadow: tint(INK, 0.45) } })] }
    case 'gradient': return { w: W, h, shapes: [t({ color: hex(d.color), fx: { colors: gradientColors(d) } })] }
    default: return { w: W, h, shapes: [t({ color: hex(d.color) })] }
  }
}

// --------------------------------------------------------------- ornaments
// pgfornament's designs: a divider across the page, or a frame of four
// corners (mirrored) around a few centred lines.

// [pgfornament number, a name saying what it looks like]
export const ORNAMENT_DIVIDER_NAMES: [number, string][] = [
  [88, 'Fine line, swelling in the middle'], [84, 'Thin line, a dot in the middle'], [87, 'Line with a leafy centre'], [89, 'Long hairline'],
  [82, 'Line with a small knot'], [81, 'Line with a lozenge'], [85, 'Plain hairline'], [86, 'Line with a twist'], [83, 'Line with a jewel'],
  [80, 'Pointed spindle'], [73, 'Long swash'], [74, 'Swash lines'], [75, 'Swirling waves'], [76, 'Flowing double waves'], [72, 'Curls joined'], [71, 'Chain of curls'],
  [50, 'Knot with dotted ends'], [51, 'Knot with dotted ends, mirrored'], [46, 'Fleur-de-lis on a long scroll'], [45, 'Crown on a long scroll'],
  [49, 'Small looped scroll'], [47, 'Arched scroll'], [48, 'Arched scroll, mirrored'], [43, 'Curled leaf'], [44, 'Curled leaf, mirrored'],
  [70, 'Garland of flowers'], [64, 'Band of flowers'], [60, 'Spray of leaves'], [58, 'Leaf rosette'], [59, 'Scroll with a flower'], [57, 'Feathered branch'], [69, 'Swags and dots'],
  [15, 'Scrolled arch'], [16, 'Scrolled arch, mirrored'], [77, 'Holly sprig'], [78, 'Holly branch'], [79, 'Holly and berries'],
  [3, 'Leaf scroll'], [2, 'Bold paisley'], [11, 'Arrow flourish'], [14, 'Arrow flourish, to the left'], [6, 'Fleur-de-lis'],
  [97, 'Swash to the right'], [98, 'Swash with curls'], [99, 'Calligraphic loops'], [101, 'Wings'], [196, 'Winged face'], [137, 'Eagle with spread wings'],
  [165, 'Cushion of curls'], [168, 'Scrolled shelf'], [169, 'Scrolled bracket'], [93, 'Feather strokes'], [94, 'Single feather'], [96, 'Double curl'],
]
export const ORNAMENT_DIVIDERS = ORNAMENT_DIVIDER_NAMES.map(x => x[0])
export const ORNAMENT_CORNER_NAMES: [number, string][] = [
  [63, 'Leafy corner'], [41, 'Scroll corner'], [39, 'Knotwork corner'], [61, 'Flourished corner'], [131, 'Cherub corner'], [37, 'Calligraphic corner'],
  [33, 'Interlaced loops corner'], [35, 'Star and swirl corner'], [55, 'Curling vine corner'], [194, 'Winged corner'],
]
export const ORNAMENT_CORNERS = ORNAMENT_CORNER_NAMES.map(x => x[0])
// One ornament on its own, centred: a fleuron, a flower, an animal, an emblem.
export const ORNAMENT_MOTIF_NAMES: [number, string][] = [
  [6, 'Fleur-de-lis'], [21, 'Fleur-de-lis on its side'], [22, 'Small dark fleuron'], [1, 'Bold leaf'], [5, 'Bold heart leaf'], [24, 'Triskelion'],
  [25, 'Heart fleuron'], [17, 'Spade with fleurons'], [18, 'Heart with fleurons'], [20, 'Lily in a heart'], [19, 'Flowering branch'], [8, 'Rose'],
  [4, 'Wheel'], [7, 'Tile in a frame'], [12, 'Snowflake'], [13, 'Four-pointed star'], [23, 'Ivy leaf'], [26, 'Pendant'], [65, 'Hanging lantern'],
  [117, 'Rosette'], [118, 'Daisy'], [130, 'Looped heart'], [139, 'Winged cherub'], [163, 'Scales of justice'], [134, 'Shield with stars'],
  [122, 'Butterfly'], [123, 'Owl'], [124, 'Eagle'], [90, 'Rooster'], [91, 'Cow'], [107, 'Elephant'], [104, 'Leaping goat'], [190, 'Songbird'],
  [127, 'Sailing ship'], [173, 'Harp'], [119, 'Hand with a quill'], [183, 'Swirl of feathers'],
]
export const ORNAMENT_MOTIFS = ORNAMENT_MOTIF_NAMES.map(x => x[0])
const ornH = (n: number, w: number) => { const s = ORNAMENT_SIZES[n] ?? [113.4, 30]; return w * s[1] / s[0] }

function frameLayout(d: OrnamentData) {
  const W = Math.max(6, Math.min(16, Number(d.width) || 12)), C = Math.min(3, W / 4)
  const ls = lines(d.text)
  const sizes = ls.map((_, i) => (i === 0 ? 17 : 11))
  const lh = sizes.map(s => s * 1.6 * PT)
  const textH = lh.reduce((a, b) => a + b, 0)
  const H = Math.max(2 * C * 0.9, textH + 2 * C * 0.75)
  let y = H / 2 + textH / 2
  const rows = ls.map((l, i) => { y -= lh[i]; return { s: l, pt: sizes[i], y: y + lh[i] / 2 } })
  return { W, H, C, rows }
}

function ornamentLatex(d: OrnamentData): string {
  const col = `\\definecolor{kOR}{HTML}{${hex(d.color)}}`
  if (d.style === 'motif') {
    const n = ORNAMENT_MOTIFS.includes(d.motif ?? 0) ? d.motif! : 21
    return `\\begingroup${col}\\begin{center}\\pgfornament[width=${f(Math.max(0.5, Math.min(16, Number(d.width) || 3)))}cm,color=kOR]{${n}}\\end{center}\\endgroup`
  }
  if (d.style === 'divider') {
    const n = ORNAMENT_DIVIDERS.includes(d.design) ? d.design : 88
    return `\\begingroup${col}\\begin{center}\\pgfornament[width=${f(Math.max(1, Math.min(16, Number(d.width) || 8)))}cm,color=kOR]{${n}}\\end{center}\\endgroup`
  }
  const n = ORNAMENT_CORNERS.includes(d.corner) ? d.corner : 63
  const { W, H, C, rows } = frameLayout(d)
  const orn = (sym: string) => `\\pgfornament[width=${f(C)}cm,color=kOR${sym ? `,symmetry=${sym}` : ''}]{${n}}`
  return `\\begingroup${col}\\begin{center}\\begin{tikzpicture}\n\\useasboundingbox (0,0) rectangle (${f(W)},${f(H)});\n`
    + `\\node[anchor=north west,inner sep=0pt] at (0,${f(H)}) {${orn('')}};\n\\node[anchor=north east,inner sep=0pt] at (${f(W)},${f(H)}) {${orn('v')}};\n`
    + `\\node[anchor=south west,inner sep=0pt] at (0,0) {${orn('h')}};\n\\node[anchor=south east,inner sep=0pt] at (${f(W)},0) {${orn('c')}};\n`
    + rows.map((r, i) => `\\node[inner sep=0pt,font=\\fontsize{${r.pt}}{${f(r.pt * 1.2)}}\\selectfont${i === 0 ? '\\bfseries\\color{kOR}' : ''}] at (${f(W / 2)},${f(r.y)}) {${texText(r.s)}};`).join('\n')
    + '\n\\end{tikzpicture}\\end{center}\\endgroup'
}

function ornamentDrawing(d: OrnamentData): Drawing {
  const C = hex(d.color)
  if (d.style === 'motif') {
    const n = ORNAMENT_MOTIFS.includes(d.motif ?? 0) ? d.motif! : 21
    const w = Math.max(0.5, Math.min(16, Number(d.width) || 3)), h = ornH(n, w)
    return { w, h, shapes: [{ t: 'image', x: 0, y: 0, w, h, href: `ornaments/${n}.svg`, tint: C }] }
  }
  if (d.style === 'divider') {
    const n = ORNAMENT_DIVIDERS.includes(d.design) ? d.design : 88
    const w = Math.max(1, Math.min(16, Number(d.width) || 8)), h = ornH(n, w)
    return { w, h, shapes: [{ t: 'image', x: 0, y: 0, w, h, href: `ornaments/${n}.svg`, tint: C }] }
  }
  const n = ORNAMENT_CORNERS.includes(d.corner) ? d.corner : 63
  const { W, H, C: c, rows } = frameLayout(d)
  const h = ornH(n, c)
  const img = (x: number, y: number, flipX: boolean, flipY: boolean): Shape => ({ t: 'image', x, y, w: c, h, href: `ornaments/${n}.svg`, tint: C, flipX, flipY })
  return { w: W, h: H, shapes: [img(0, H - h, false, false), img(W - c, H - h, true, false), img(0, 0, false, true), img(W - c, 0, true, true),
    ...rows.map((r, i) => text(W / 2, r.y, r.s, { pt: r.pt, bold: i === 0, color: i === 0 ? C : '000000' }))] }
}

// ------------------------------------------------------------ folder tree
// dirtree, its names in the sans-serif font at 10 pt on 13 pt lines; a
// name ending in / (a folder) bold, "name -- comment" a grey comment.

const DT = { em: 10 * PT, skip: 13 * PT, offset: 0.2, width: 1, sep: 0.2 }
function dirItems(d: DirTreeData) {
  const items = outline(d.tree)
  const min = Math.min(...items.map(i => i[0]), 0)
  return items.map(([lv, s]) => {
    const [name, comment] = s.split(/\s+--\s+/)
    return { level: lv - min + 1, name: name.trim(), comment: (comment ?? '').trim() }
  })
}
function dirTreeLatex(d: DirTreeData): string {
  const items = dirItems(d)
  // A level may only go one deeper than the line above it.
  let prev = 0
  const body = items.map(it => {
    const lv = Math.min(it.level, prev + 1)
    prev = lv
    const name = it.name.endsWith('/') ? `\\textbf{${texText(it.name)}}` : texText(it.name)
    return `.${lv} ${name}${it.comment ? `\\quad{\\color{kDTc}\\itshape ${texText(it.comment)}}` : ''}.`
  })
  return `\\begingroup\\definecolor{kDTc}{HTML}{${GREY}}\\fontsize{10}{13}\\selectfont\\renewcommand*\\DTstyle{\\sffamily}\\setlength{\\DTbaselineskip}{13pt}\n\\par\\medskip\\dirtree{%\n${body.join('\n')}\n}\\par\\medskip\\endgroup`
}
function dirTreeDrawing(d: DirTreeData): Drawing {
  const items = dirItems(d)
  const all = (DT.offset + DT.width + DT.sep) * DT.em
  const H = items.length * DT.skip + 0.15
  const shapes: Shape[] = []
  let prev = 0
  const levels = items.map(it => (prev = Math.min(it.level, prev + 1)))
  const yOf = (i: number) => H - (i + 0.5) * DT.skip - 0.05
  let W = 1
  items.forEach((it, i) => {
    const lv = levels[i], y = yOf(i)
    const x = (lv - 1) * all
    if (lv > 1) {
      const x0 = (lv - 2) * all + DT.offset * DT.em
      shapes.push({ t: 'line', pts: [[x0, y], [x0 + DT.width * DT.em, y]], stroke: '000000', lw: 0.4 })
      // Up to the parent's row.
      let p = i - 1
      while (p >= 0 && levels[p] >= lv) p--
      if (p >= 0) shapes.push({ t: 'line', pts: [[x0, yOf(p) - 0.25 * DT.skip], [x0, y]], stroke: '000000', lw: 0.4 })
    }
    const nameX = lv > 1 ? x : 0
    const bold = it.name.endsWith('/')
    shapes.push(text(nameX, y, it.name, { anchor: 'west', pt: 10, font: 'sans', bold, color: '000000' }))
    let end = nameX + textWidth(it.name, 10, bold)
    if (it.comment) { shapes.push(text(end + 0.35, y, it.comment, { anchor: 'west', pt: 10, italic: true, color: GREY })); end += 0.35 + textWidth(it.comment) }
    W = Math.max(W, end + 0.2)
  })
  return { w: W, h: H, shapes }
}

// ------------------------------------------------------- spreadsheet table
// spreadtab works the formulas out in LaTeX (with l3fp: min, max, round,
// abs, sqrt); the editor works out the same, rounded the same.

export type Cell = { kind: 'empty' } | { kind: 'text'; s: string } | { kind: 'num'; v: number } | { kind: 'formula'; f: string }
export function cellKind(raw: string): Cell {
  const s = (raw ?? '').trim()
  if (!s) return { kind: 'empty' }
  if (s.startsWith('=')) return { kind: 'formula', f: s.slice(1) }
  if (/^-?\d+(\.\d+)?$/.test(s)) return { kind: 'num', v: Number(s) }
  return { kind: 'text', s }
}
const colIndex = (c: string) => c.toUpperCase().charCodeAt(0) - 65
const REF = /\b([A-Za-z])(\d{1,3})\b/g
function rangeCells(a: string, b: string): string[] {
  const [c0, r0] = [colIndex(a[0]), Number(a.slice(1))], [c1, r1] = [colIndex(b[0]), Number(b.slice(1))]
  const out: string[] = []
  for (let r = Math.min(r0, r1); r <= Math.max(r0, r1); r++) for (let c = Math.min(c0, c1); c <= Math.max(c0, c1); c++) out.push(String.fromCharCode(65 + c) + r)
  return out
}
// Excel's ranges spelt out for spreadtab and for the evaluator.
function expandRanges(fm: string): string {
  return fm.replace(/\b(SUM|AVERAGE|MIN|MAX)\s*\(\s*([A-Za-z]\d{1,3})\s*:\s*([A-Za-z]\d{1,3})\s*\)/gi, (_m, fn: string, a: string, b: string) => {
    const cells = rangeCells(a.toUpperCase(), b.toUpperCase())
    const F = fn.toUpperCase()
    if (F === 'SUM') return `(${cells.join('+')})`
    if (F === 'AVERAGE') return `((${cells.join('+')})/${cells.length})`
    return `${F.toLowerCase()}(${cells.join(',')})`
  })
}
// A formula as spreadtab (l3fp) reads it: cells in lower case.
export function sheetFormula(fm: string): string {
  return expandRanges(fm).replace(/;/g, ',').replace(/\bROUND\b|\bABS\b|\bSQRT\b|\bMIN\b|\bMAX\b/gi, m => m.toLowerCase()).replace(REF, (_m, c: string, r: string) => c.toLowerCase() + r)
}
// The formula's value: + - * / ^, brackets, min, max, round, abs, sqrt.
export function evalFormula(fm: string, value: (ref: string) => number): number {
  const src = sheetFormula(fm)
  let i = 0
  const peek = () => { while (src[i] === ' ') i++; return src[i] }
  const num = (): number => {
    const c = peek()
    if (c === '(') { i++; const v = expr(); peek(); i++; return v }
    if (c === '-') { i++; return -factor() }
    if (c === '+') { i++; return factor() }
    const m = /^(\d+(?:\.\d+)?)/.exec(src.slice(i))
    if (m) { i += m[1].length; return Number(m[1]) }
    const w = /^([a-z]+)(\d*)/.exec(src.slice(i))
    if (!w) throw new Error('bad formula')
    i += w[0].length
    if (w[2]) return value(w[1].toUpperCase() + w[2])
    // A function and its arguments.
    peek(); i++
    const args: number[] = []
    if (peek() !== ')') { args.push(expr()); while (peek() === ',') { i++; args.push(expr()) } }
    peek(); i++
    switch (w[1]) {
      case 'min': return Math.min(...args)
      case 'max': return Math.max(...args)
      case 'abs': return Math.abs(args[0])
      case 'sqrt': return Math.sqrt(args[0])
      case 'round': { const k = 10 ** (args[1] ?? 0); return Math.round(args[0] * k) / k }
      default: throw new Error(`unknown function ${w[1]}`)
    }
  }
  const factor = (): number => { const b = num(); if (peek() === '^') { i++; return b ** factor() } return b }
  const term = (): number => { let v = factor(); for (;;) { const c = peek(); if (c === '*') { i++; v *= factor() } else if (c === '/') { i++; v /= factor() } else return v } }
  const expr = (): number => { let v = term(); for (;;) { const c = peek(); if (c === '+') { i++; v += term() } else if (c === '-') { i++; v -= term() } else return v } }
  const v = expr()
  if (i < src.length && peek() !== undefined) throw new Error('bad formula')
  return v
}
// Every cell as it prints: text as typed, numbers as LaTeX prints them,
// formulas worked out and rounded to the decimals; '#' for an error.
export function sheetValues(d: SheetData): string[][] {
  const rows = d.rows.filter(r => r.some(c => (c ?? '').trim()))
  const ncol = Math.min(6, Math.max(1, ...rows.map(r => r.length)))
  const dp = Math.max(0, Math.min(6, Math.round(Number(d.decimals) || 0)))
  const cache = new Map<string, number>(), busy = new Set<string>()
  const value = (ref: string): number => {
    if (cache.has(ref)) return cache.get(ref)!
    const c = colIndex(ref[0]), r = Number(ref.slice(1)) - 1
    const k = cellKind(rows[r]?.[c] ?? '')
    if (busy.has(ref)) throw new Error('circular')
    busy.add(ref)
    let v = 0
    if (k.kind === 'num') v = k.v
    else if (k.kind === 'formula') { const x = evalFormula(k.f, value); v = Math.round(x * 10 ** dp) / 10 ** dp }
    busy.delete(ref)
    cache.set(ref, v)
    return v
  }
  return rows.map((r, ri) => Array.from({ length: ncol }, (_, ci) => {
    const k = cellKind(r[ci] ?? '')
    if (k.kind === 'text') return k.s
    if (k.kind === 'empty') return ''
    try { return String(value(String.fromCharCode(65 + ci) + (ri + 1))) } catch { return '#' }
  }))
}
function sheetCols(d: SheetData): ('l' | 'r')[] {
  const rows = d.rows.filter(r => r.some(c => (c ?? '').trim())).slice(d.header ? 1 : 0)
  const ncol = Math.min(6, Math.max(1, ...d.rows.map(r => r.length)))
  return Array.from({ length: ncol }, (_, c) => {
    const ks = rows.map(r => cellKind(r[c] ?? '').kind).filter(k => k !== 'empty')
    return ks.length && ks.filter(k => k === 'num' || k === 'formula').length * 2 >= ks.length ? 'r' : 'l'
  })
}
export function sheetTable(d: SheetData) {
  const vals = sheetValues(d)
  const cols = sheetCols(d)
  return { title: d.title || undefined, cols: cols.map(a => ({ align: a })), header: d.header ? vals[0] : undefined,
    rows: (d.header ? vals.slice(1) : vals).map(cells => ({ cells })), color: hex(d.color) }
}
function sheetLatex(d: SheetData): string {
  const rows = d.rows.filter(r => r.some(c => (c ?? '').trim()))
  const cols = sheetCols(d)
  const dp = Math.max(0, Math.min(6, Math.round(Number(d.decimals) || 0)))
  const cell = (raw: string, head: boolean) => {
    const k = cellKind(raw)
    if (head || k.kind === 'text') return `@${head ? `\\textbf{${texText(k.kind === 'text' ? k.s : (raw ?? '').trim())}}` : texText((k as { s: string }).s)}`
    if (k.kind === 'empty') return '@'
    if (k.kind === 'num') return String(k.v)
    return `round(${sheetFormula(k.f)},${dp})`
  }
  const out = [`\\begingroup\\definecolor{kO}{HTML}{${hex(d.color)}}\\STmessage{false}\\par\\medskip\\noindent\\begin{minipage}{\\linewidth}`]
  if (d.title) out.push(`{\\large\\bfseries\\color{kO}${texText(d.title)}}\\par\\smallskip\\noindent`)
  out.push(`{\\small\\setlength{\\tabcolsep}{5pt}\\renewcommand{\\arraystretch}{1.15}\\begin{spreadtab}{{tabular}{${cols.join('')}}}`, '\\toprule')
  rows.forEach((r, i) => {
    const head = d.header && i === 0
    out.push(`${head ? '\\rowcolor{kO!12}' : ''}${cols.map((_, c) => cell(r[c] ?? '', head)).join(' & ')} \\\\${head ? ' \\midrule' : ''}`)
  })
  out.push('\\bottomrule', '\\end{spreadtab}}\\par', '\\end{minipage}\\par\\medskip\\endgroup')
  return out.join('\n')
}

// ---------------------------------------------------------------- barcode
// GS1's \EANBarcode: EAN-13 (an ISBN is the EAN 978...), its digits below.

export function eanDigits(d: BarcodeData): string {
  let s = (d.code ?? '').replace(/[^0-9Xx]/g, '')
  // A 10-digit ISBN becomes 978 + its first nine digits.
  if (d.kind === 'isbn' && s.length === 10) s = '978' + s.slice(0, 9)
  s = s.replace(/[Xx]/g, '').slice(0, 12).padEnd(12, '0')
  const sum = [...s].reduce((a, ch, i) => a + Number(ch) * (i % 2 ? 3 : 1), 0)
  return s + ((10 - sum % 10) % 10)
}
const L_CODE = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
const G_CODE = L_CODE.map(c => [...c].reverse().map(b => (b === '1' ? '0' : '1')).join(''))
const R_CODE = L_CODE.map(c => [...c].map(b => (b === '1' ? '0' : '1')).join(''))
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']
// The 95 modules: 1 a bar; guard modules marked 2 (they reach lower).
export function eanModules(digits: string): string {
  const p = PARITY[Number(digits[0])]
  let m = '202'
  for (let i = 1; i <= 6; i++) m += (p[i - 1] === 'L' ? L_CODE : G_CODE)[Number(digits[i])]
  m += '02020'
  for (let i = 7; i <= 12; i++) m += R_CODE[Number(digits[i])]
  return m + '202'
}
const MOD = 0.033 // cm: GS1's 0.33 mm module
function barcodeLatex(d: BarcodeData): string {
  const ds = eanDigits(d)
  const h = Math.max(5, Math.min(40, Number(d.height) || 15))
  const cap = d.caption.trim() || (d.kind === 'isbn' ? `ISBN ${(d.code ?? '').trim()}` : '')
  const [a, b] = ALIGN[d.align] ?? ALIGN.center
  const inner = `\\begin{tabular}{@{}c@{}}${cap ? `{\\sffamily\\footnotesize ${texText(cap)}}\\\\[1pt]` : ''}\\EANBarcode[module_width=0.33mm,module_height=${h}mm]{${ds}}\\end{tabular}`
  return `${a}\n${inner}\n${b}`
}
function barcodeDrawing(d: BarcodeData): Drawing {
  const ds = eanDigits(d)
  const h = Math.max(5, Math.min(40, Number(d.height) || 15)) / 10
  const cap = d.caption.trim() || (d.kind === 'isbn' ? `ISBN ${(d.code ?? '').trim()}` : '')
  const x0 = 7 * MOD, digitH = 0.32, capH = cap ? 0.42 : 0
  const W = x0 + 95 * MOD + 0.1, H = h + digitH + capH
  const shapes: Shape[] = []
  const m = eanModules(ds)
  for (let i = 0; i < m.length; i++) {
    if (m[i] === '0') continue
    const long = m[i] === '2'
    shapes.push({ t: 'rect', x: x0 + i * MOD, y: long ? digitH - 0.16 : digitH, w: MOD, h: long ? h + 0.16 : h, fill: '000000' })
  }
  const dt = (x: number, s: string) => text(x, digitH / 2 - 0.02, s, { pt: 8.5, font: 'sans', color: '000000' })
  shapes.push(dt(x0 - 0.12, ds[0]), dt(x0 + (3 + 21) * MOD, ds.slice(1, 7).split('').join(' ')), dt(x0 + (50 + 21) * MOD, ds.slice(7).split('').join(' ')))
  if (cap) shapes.push(text(W / 2, H - capH / 2, cap, { pt: 8, font: 'sans', color: '000000' }))
  return { w: W, h: H, shapes }
}

// --------------------------------------------------------------- mind map
// The centre in a circle, its branches round it, each branch's ideas round
// the branch; tapered bars join them. A TikZ drawing.

type Bubble = { x: number; y: number; r: number; s: string; pt: number; fill: string; color: string; bold: boolean }
function mindLayout(d: MindMapData) {
  const ls = lines(d.text)
  const centre = (ls[0] ?? 'Topic').replace(/^-+\s*/, '')
  const branches: { s: string; ideas: string[] }[] = []
  for (const l of ls.slice(1)) {
    const m = /^\s*(-+)\s*(.*)$/.exec(l)
    const depth = m ? m[1].length : (/^\s{2,}/.test(l) ? 2 : 1)
    const s = (m ? m[2] : l).trim()
    if (depth <= 1 || !branches.length) branches.push({ s, ideas: [] })
    else branches[branches.length - 1].ideas.push(s)
  }
  const bubbles: Bubble[] = [{ x: 0, y: 0, r: 1.55, s: centre, pt: 12, fill: hex(d.color), color: 'FFFFFF', bold: true }]
  const bars: { a: Bubble; b: Bubble; color: string; w0: number; w1: number }[] = []
  const n = Math.max(1, branches.length)
  branches.forEach((br, i) => {
    const C = i === 0 && hex(d.color) !== PALETTE[0] ? PALETTE[0] : PALETTE[(i + 1) % PALETTE.length]
    const a = (90 - i * 360 / n) * Math.PI / 180
    const b: Bubble = { x: 4.1 * Math.cos(a), y: 4.1 * Math.sin(a), r: 1.05, s: br.s, pt: 10, fill: C, color: 'FFFFFF', bold: true }
    bars.push({ a: bubbles[0], b, color: tint(C, 0.75), w0: 0.55, w1: 0.3 })
    bubbles.push(b)
    const m = br.ideas.length
    const spread = Math.min(150, m * 42) * Math.PI / 180
    br.ideas.forEach((s, k) => {
      const t = m > 1 ? a - spread / 2 + spread * k / (m - 1) : a
      const leaf: Bubble = { x: b.x + 2.55 * Math.cos(t), y: b.y + 2.55 * Math.sin(t), r: 0.78, s, pt: 8, fill: tint(C, 0.22), color: INK, bold: false }
      bars.push({ a: b, b: leaf, color: tint(C, 0.45), w0: 0.25, w1: 0.14 })
      bubbles.push(leaf)
    })
  })
  return { bubbles, bars }
}
function mindMapDrawing(d: MindMapData): Drawing {
  const { bubbles, bars } = mindLayout(d)
  const minX = Math.min(...bubbles.map(b => b.x - b.r)) - 0.1, minY = Math.min(...bubbles.map(b => b.y - b.r)) - 0.1
  const maxX = Math.max(...bubbles.map(b => b.x + b.r)) + 0.1, maxY = Math.max(...bubbles.map(b => b.y + b.r)) + 0.1
  const X = (x: number) => x - minX, Y = (y: number) => y - minY
  const shapes: Shape[] = []
  for (const bar of bars) {
    const dx = bar.b.x - bar.a.x, dy = bar.b.y - bar.a.y, L = Math.hypot(dx, dy) || 1
    const nx = -dy / L, ny = dx / L
    const p = (b: Bubble, w: number, s: number): [number, number] => [X(b.x + nx * w * s / 2), Y(b.y + ny * w * s / 2)]
    shapes.push({ t: 'poly', pts: [p(bar.a, bar.w0, 1), p(bar.b, bar.w1, 1), p(bar.b, bar.w1, -1), p(bar.a, bar.w0, -1)], fill: bar.color })
  }
  for (const b of bubbles) {
    shapes.push({ t: 'circle', x: X(b.x), y: Y(b.y), r: b.r, fill: b.fill })
    const ls = wrap(b.s, Math.max(4, Math.floor(b.r * 1.7 / (b.pt * PT * (b.bold ? 0.56 : 0.5)))))
    const lh = b.pt * 1.2 * PT
    ls.forEach((l, i) => shapes.push(text(X(b.x), Y(b.y) + (ls.length - 1) * lh / 2 - i * lh, l, { pt: b.pt, bold: b.bold, color: b.color })))
  }
  return { w: maxX - minX, h: maxY - minY, shapes }
}

// ------------------------------------------------------------ tree diagram
// A tree from indented lines: top-down boxes, left-right (a decision tree:
// "[yes] node" labels the branch), plain (a sentence's grammar) or family
// ("Name (1920-1990)": the years under the name). A TikZ drawing.

type TNode = { s: string; sub: string; edge: string; kids: TNode[]; w: number; h: number; x: number; y: number; span: number }
function treeOf(d: TreeData): TNode | null {
  const items = outline(d.text)
  if (!items.length) return null
  const mk = (raw: string): TNode => {
    let s = raw, edge = ''
    const m = /^\[([^\]]*)\]\s*(.*)$/.exec(s)
    if (m) { edge = m[1]; s = m[2] }
    let sub = ''
    const y = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(s)
    if (d.style === 'family' && y) { s = y[1]; sub = y[2] }
    return { s, sub, edge, kids: [], w: 0, h: 0, x: 0, y: 0, span: 0 }
  }
  const root = mk(items[0][1])
  const stack: [number, TNode][] = [[items[0][0], root]]
  for (const [lv, s] of items.slice(1)) {
    const node = mk(s)
    while (stack.length > 1 && stack[stack.length - 1][0] >= lv) stack.pop()
    stack[stack.length - 1][1].kids.push(node)
    stack.push([lv, node])
  }
  return root
}
function treeDrawing(d: TreeData): Drawing {
  const root = treeOf(d)
  if (!root) return { w: 1, h: 1, shapes: [] }
  const C = hex(d.color), plain = d.style === 'plain', left = d.style === 'left'
  const PTS = 9.5
  const size = (n: TNode) => {
    n.w = Math.max(textWidth(n.s, PTS, !plain), n.sub ? textWidth(n.sub, 8) : 0) + (plain ? 0.2 : 0.5)
    n.h = plain ? 0.5 : n.sub ? 1.0 : 0.7
    n.kids.forEach(size)
  }
  size(root)
  const gap = plain ? 0.5 : 0.45, step = left ? 0 : 1.6
  // The room each subtree takes across (top-down) or down (left-right).
  const along = (n: TNode) => (left ? n.h : n.w)
  const measure = (n: TNode): number => {
    const k = n.kids.map(measure)
    n.span = Math.max(along(n), k.reduce((a, b) => a + b, 0) + gap * Math.max(0, k.length - 1))
    return n.span
  }
  measure(root)
  // Columns of a left-right tree as wide as their widest box.
  const colW: number[] = []
  const widths = (n: TNode, lv: number) => { colW[lv] = Math.max(colW[lv] ?? 0, n.w); n.kids.forEach(k => widths(k, lv + 1)) }
  widths(root, 0)
  const colX = colW.map((_, i) => colW.slice(0, i).reduce((a, b) => a + b, 0) + i * 1.5)
  const place = (n: TNode, start: number, lv: number) => {
    const mid = start + n.span / 2
    if (left) { n.x = colX[lv] + n.w / 2; n.y = -mid } else { n.x = mid; n.y = -lv * step }
    let s = start + (n.span - (n.kids.reduce((a, k) => a + k.span, 0) + gap * Math.max(0, n.kids.length - 1))) / 2
    for (const k of n.kids) { place(k, s, lv + 1); s += k.span + gap }
  }
  place(root, 0, 0)
  const all: TNode[] = []
  const walk = (n: TNode) => { all.push(n); n.kids.forEach(walk) }
  walk(root)
  const minX = Math.min(...all.map(n => n.x - n.w / 2)) - 0.1, maxX = Math.max(...all.map(n => n.x + n.w / 2)) + 0.1
  const minY = Math.min(...all.map(n => n.y - n.h / 2)) - 0.1, maxY = Math.max(...all.map(n => n.y + n.h / 2)) + 0.1
  const X = (x: number) => x - minX, Y = (y: number) => y - minY
  const shapes: Shape[] = []
  for (const n of all) for (const k of n.kids) {
    if (d.style === 'family') {
      const yMid = (n.y - n.h / 2 + k.y + k.h / 2) / 2
      shapes.push({ t: 'line', pts: [[X(n.x), Y(n.y - n.h / 2)], [X(n.x), Y(yMid)], [X(k.x), Y(yMid)], [X(k.x), Y(k.y + k.h / 2)]], stroke: GREY, lw: 0.7 })
    } else {
      const a: [number, number] = left ? [X(n.x + n.w / 2), Y(n.y)] : [X(n.x), Y(n.y - n.h / 2)]
      const b: [number, number] = left ? [X(k.x - k.w / 2), Y(k.y)] : [X(k.x), Y(k.y + k.h / 2)]
      shapes.push({ t: 'line', pts: [a, b], stroke: plain ? INK : GREY, lw: 0.7 })
      if (k.edge) shapes.push(text((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.2, k.edge, { pt: 8, italic: true, color: C }))
    }
  }
  for (const n of all) {
    const isRoot = n === root
    if (!plain) shapes.push({ t: 'rect', x: X(n.x - n.w / 2), y: Y(n.y - n.h / 2), w: n.w, h: n.h, r: 0.12,
      fill: isRoot ? C : n.kids.length ? tint(C, 0.18) : 'FFFFFF', stroke: C, lw: 0.8 })
    const col = !plain && isRoot ? 'FFFFFF' : INK
    if (n.sub) {
      shapes.push(text(X(n.x), Y(n.y) + 0.17, n.s, { pt: PTS, bold: true, color: col }), text(X(n.x), Y(n.y) - 0.22, n.sub, { pt: 8, color: isRoot ? 'FFFFFF' : GREY }))
    } else shapes.push(text(X(n.x), Y(n.y), n.s, { pt: PTS, bold: !plain || isRoot, italic: plain && !n.kids.length, color: col }))
  }
  return { w: maxX - minX, h: maxY - minY, shapes }
}

// ------------------------------------------------------ annotated equation
// Parts of an equation boxed in colour, each with its label above or
// below joined by an arrow - what annotate-equations does, written with
// TikZ, as annotate-equations draws them (kTeX's LaTeX has no
// annotate-equations).

type EqPart = { tex: string; label: string; above: boolean; color: string; x: number; w: number; level: number }
function eqParts(d: AnnotEqData): { parts: EqPart[]; W: number; up: number; down: number } {
  let x = 0, colorIx = 0, upN = 0, downN = 0
  const parts: EqPart[] = d.rows.filter(r => (r[0] ?? '').trim()).map(r => {
    const tx = (r[0] ?? '').trim(), label = (r[1] ?? '').trim()
    const shown = plainTex(tx)
    const w = textWidth(shown, 13) + (label ? 0.3 : 0.15)
    const above = (r[2] ?? 'above').trim() !== 'below'
    const color = label ? (colorIx++ === 0 ? hex(d.color) : PALETTE[colorIx % PALETTE.length]) : INK
    const level = label ? (above ? upN++ : downN++) : 0
    const p = { tex: tx, label, above, color, x, w, level }
    x += w + 0.12
    return p
  })
  const W = Math.max(1, x)
  return { parts, W, up: upN, down: downN }
}
// LaTeX maths as plain text: \alpha → α, x^2 → x², \frac{a}{b} → a/b.
const GREEK: Record<string, string> = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', theta: 'θ', lambda: 'λ', mu: 'μ', nu: 'ν', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', psi: 'ψ', omega: 'ω', Delta: 'Δ', Sigma: 'Σ', Omega: 'Ω', hbar: 'ħ', cdot: '·', times: '×', partial: '∂', nabla: '∇', infty: '∞', sum: 'Σ', int: '∫', le: '≤', ge: '≥', ne: '≠', approx: '≈', to: '→' }
const SUP: Record<string, string> = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', n: 'ⁿ', '-': '⁻', '+': '⁺' }
export function plainTex(s: string): string {
  return s.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '$1/$2').replace(/\^\{?([0-9n+-]+)\}?/g, (_m, e: string) => [...e].map(c => SUP[c] ?? c).join(''))
    .replace(/\\([A-Za-z]+)\s*/g, (_m, w: string) => GREEK[w] ?? '').replace(/[{}]/g, '').replace(/_/g, '').replace(/\s+/g, ' ').trim()
}
const LEVEL = 0.55
// One tikzpicture: the parts side by side on one baseline, each label
// placed from its part - no remember picture, so one LaTeX pass (Fast
// LaTeX, kTeX online) puts everything in place.
function annotEqLatex(d: AnnotEqData): string {
  const { parts } = eqParts(d)
  const defs = parts.map((p, i) => (p.label ? `\\definecolor{kAEc${i}}{HTML}{${p.color}}` : '')).join('')
  const nodes = parts.map((p, i) => {
    const style = p.label ? `fill=kAEc${i}!15,draw=kAEc${i},rounded corners=2pt,inner sep=2pt` : 'inner sep=2pt'
    const at = i ? `([xshift=2pt]n${i - 1}.base east)` : '(0,0)'
    return `\\node[${style},anchor=base west] (n${i}) at ${at} {$\\displaystyle ${p.tex}$};`
  })
  const notes = parts.map((p, i) => {
    if (!p.label) return ''
    const sgn = p.above ? 1 : -1, side = p.above ? 'north' : 'south'
    const y = sgn * (0.45 + p.level * LEVEL)
    return `\\node[anchor=${p.above ? 'south' : 'north'} west,inner sep=1pt,text=kAEc${i},font=\\footnotesize] (l${i}) at ([shift={(0.25,${f(y)})}]n${i}.${side}) {${texText(p.label)}};\n`
      + `\\draw[kAEc${i},line width=0.6pt,-{Latex[length=1.6mm]}] (l${i}.${p.above ? 'south' : 'north'} west) -| (n${i}.${side});`
  }).filter(Boolean)
  return `\\begingroup${defs}\\par\\medskip\\begin{center}\\begin{tikzpicture}[baseline=(n0.base)]\n${nodes.join('\n')}\n${notes.join('\n')}\n\\end{tikzpicture}\\end{center}\\par\\medskip\\endgroup`
}
function annotEqDrawing(d: AnnotEqData): Drawing {
  const { parts, W, up, down } = eqParts(d)
  const top = up * LEVEL + (up ? 0.6 : 0.1), bottom = down * LEVEL + (down ? 0.6 : 0.1)
  const maxLabel = Math.max(0, ...parts.filter(p => p.label).map(p => p.x + 0.25 + textWidth(p.label, 8)))
  const H = top + bottom + 0.6, y0 = bottom + 0.3
  const shapes: Shape[] = []
  for (const p of parts) {
    const s = plainTex(p.tex)
    if (p.label) {
      shapes.push({ t: 'rect', x: p.x, y: y0 - 0.28, w: p.w, h: 0.56, r: 0.07, fill: tint(p.color, 0.15), stroke: p.color, lw: 0.4 })
      const sgn = p.above ? 1 : -1
      const edge = p.above ? y0 + 0.28 : y0 - 0.28
      const ly = edge + sgn * (0.45 + p.level * LEVEL)
      const lx = p.x + p.w / 2 + 0.25
      shapes.push(text(lx, ly + sgn * 0.17, p.label, { anchor: 'west', pt: 8, color: p.color }),
        { t: 'line', pts: [[lx, ly], [p.x + p.w / 2, ly], [p.x + p.w / 2, edge]], stroke: p.color, lw: 0.6, arrow: true })
    }
    shapes.push(text(p.x + p.w / 2, y0, s, { pt: 13, italic: /^[A-Za-z]+$/.test(s), color: '000000' }))
  }
  return { w: Math.max(W, maxLabel) + 0.2, h: H, shapes }
}
// A new annotated equation's own id, so two in a document never share
// their TikZ names.
export const newEqId = () => Math.random().toString(36).slice(2, 8)

// --------------------------------------------------- compass construction
// The classic ruler-and-compass constructions, worked out here; the PDF
// draws them with tkz-euclide (its points, segments, circles and arcs).

type P2 = [number, number]
type Geo = { pts: Record<string, P2>; segs: [string, string, boolean?][]; circles: [string, number][]; arcs: [P2, number, number, number][]; right: [string, string, string][]; labels: Record<string, string> }
const dist = (a: P2, b: P2) => Math.hypot(b[0] - a[0], b[1] - a[1])
const ang = (c: P2, p: P2) => Math.atan2(p[1] - c[1], p[0] - c[0]) * 180 / Math.PI
const pol = (c: P2, r: number, deg: number): P2 => [c[0] + r * Math.cos(deg * Math.PI / 180), c[1] + r * Math.sin(deg * Math.PI / 180)]
// The two points where circles (c1, r1) and (c2, r2) meet.
function meet(c1: P2, r1: number, c2: P2, r2: number): [P2, P2] {
  const d = dist(c1, c2), a = (r1 * r1 - r2 * r2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, r1 * r1 - a * a))
  const mx = c1[0] + a * (c2[0] - c1[0]) / d, my = c1[1] + a * (c2[1] - c1[1]) / d
  return [[mx - h * (c2[1] - c1[1]) / d, my + h * (c2[0] - c1[0]) / d], [mx + h * (c2[1] - c1[1]) / d, my - h * (c2[0] - c1[0]) / d]]
}
// A short compass arc round centre c through point p (±spread degrees).
const arcAt = (c: P2, p: P2, spread = 14): [P2, number, number, number] => { const a = ang(c, p); return [c, dist(c, p), a - spread, a + spread] }
export const CONSTRUCTIONS: [ConstructKind, string][] = [
  ['perpbisector', 'Perpendicular bisector of a segment'], ['anglebisector', 'Bisector of an angle'], ['perpendicular', 'Perpendicular from a point to a line'],
  ['equilateral', 'Equilateral triangle on a segment'], ['circumcircle', 'Circumscribed circle of a triangle'], ['incircle', 'Inscribed circle of a triangle'],
  ['hexagon', 'Regular hexagon in a circle'],
]
function construction(kind: ConstructKind): Geo {
  const g: Geo = { pts: {}, segs: [], circles: [], arcs: [], right: [], labels: {} }
  const tri = () => { g.pts.A = [0, 0]; g.pts.B = [6, 0]; g.pts.C = [1.8, 3.6]; g.segs.push(['A', 'B'], ['B', 'C'], ['C', 'A']) }
  switch (kind) {
    case 'perpbisector': {
      const A: P2 = [0, 0], B: P2 = [5, 0], r = 3.4
      const [P, Q] = meet(A, r, B, r)
      Object.assign(g.pts, { A, B, P, Q, M: [2.5, 0] })
      g.segs.push(['A', 'B'], ['P', 'Q'])
      g.arcs.push(arcAt(A, P), arcAt(A, Q), arcAt(B, P), arcAt(B, Q))
      g.right.push(['B', 'M', 'P'])
      break
    }
    case 'anglebisector': {
      const O: P2 = [0, 0], A = pol(O, 5.5, 0), B = pol(O, 5.5, 64), r = 2.2
      const P = pol(O, r, 0), Q = pol(O, r, 64)
      const R = meet(P, 2, Q, 2)[0][0] > 0 && meet(P, 2, Q, 2)[0][1] > 0 ? meet(P, 2, Q, 2)[0] : meet(P, 2, Q, 2)[1]
      const S = pol(O, 5.8, 32)
      Object.assign(g.pts, { O, A, B, P, Q, R, S })
      g.segs.push(['O', 'A'], ['O', 'B'], ['O', 'S'])
      g.arcs.push([O, r, -6, 70], arcAt(P, R), arcAt(Q, R))
      g.labels.S = ''
      break
    }
    case 'perpendicular': {
      const A: P2 = [-0.5, 0], B: P2 = [6, 0], P: P2 = [2.6, 3]
      const r = 3.7, h = Math.sqrt(r * r - 9)
      const Q1: P2 = [2.6 - h, 0], Q2: P2 = [2.6 + h, 0]
      const R: P2 = [2.6, -3], F: P2 = [2.6, 0]
      Object.assign(g.pts, { A, B, P, Q1, Q2, R, F })
      g.segs.push(['A', 'B'], ['P', 'R', true])
      g.arcs.push([P, r, ang(P, Q1) - 8, ang(P, Q2) + 8], arcAt(Q1, R), arcAt(Q2, R))
      g.right.push(['B', 'F', 'P'])
      g.labels = { Q1: 'Q', Q2: 'Q′', R: '' }
      break
    }
    case 'equilateral': {
      const A: P2 = [0, 0], B: P2 = [4.5, 0], C = meet(A, 4.5, B, 4.5)[0]
      Object.assign(g.pts, { A, B, C })
      g.segs.push(['A', 'B'], ['B', 'C'], ['C', 'A'])
      g.arcs.push([A, 4.5, 40, 75], [B, 4.5, 105, 140])
      break
    }
    case 'circumcircle': {
      tri()
      const [A, B, C] = [g.pts.A, g.pts.B, g.pts.C]
      const D = 2 * (A[0] * (B[1] - C[1]) + B[0] * (C[1] - A[1]) + C[0] * (A[1] - B[1]))
      const sq = (p: P2) => p[0] * p[0] + p[1] * p[1]
      const O: P2 = [(sq(A) * (B[1] - C[1]) + sq(B) * (C[1] - A[1]) + sq(C) * (A[1] - B[1])) / D, (sq(A) * (C[0] - B[0]) + sq(B) * (A[0] - C[0]) + sq(C) * (B[0] - A[0])) / D]
      const M: P2 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], N: P2 = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2]
      g.pts.O = O; g.pts.M = M; g.pts.N = N
      g.segs.push(['M', 'O', true], ['N', 'O', true])
      g.circles.push(['O', dist(O, A)])
      g.right.push(['B', 'M', 'O'], ['C', 'N', 'O'])
      g.labels = { M: '', N: '' }
      break
    }
    case 'incircle': {
      tri()
      const [A, B, C] = [g.pts.A, g.pts.B, g.pts.C]
      const a = dist(B, C), b = dist(C, A), c = dist(A, B), s = a + b + c
      const I: P2 = [(a * A[0] + b * B[0] + c * C[0]) / s, (a * A[1] + b * B[1] + c * C[1]) / s]
      g.pts.I = I; g.pts.T = [I[0], 0]
      g.segs.push(['A', 'I', true], ['B', 'I', true], ['C', 'I', true], ['I', 'T', true])
      g.circles.push(['I', I[1]])
      g.right.push(['B', 'T', 'I'])
      g.labels = { T: '' }
      break
    }
    case 'hexagon': {
      const O: P2 = [0, 0], r = 2.6
      g.pts.O = O
      const names = ['A', 'B', 'C', 'D', 'E', 'F']
      names.forEach((n, i) => { g.pts[n] = pol(O, r, i * 60) })
      g.circles.push(['O', r])
      names.forEach((n, i) => { g.segs.push([n, names[(i + 1) % 6]]); g.arcs.push(arcAt(g.pts[n], g.pts[names[(i + 1) % 6]], 10)) })
      break
    }
  }
  return g
}
function constructParts(d: ConstructData) {
  const g = construction(d.kind)
  const ps = Object.values(g.pts)
  const minX = Math.min(...ps.map(p => p[0]), ...g.circles.map(([o, r]) => g.pts[o][0] - r)) - 0.6
  const maxX = Math.max(...ps.map(p => p[0]), ...g.circles.map(([o, r]) => g.pts[o][0] + r)) + 0.6
  const minY = Math.min(...ps.map(p => p[1]), ...g.circles.map(([o, r]) => g.pts[o][1] - r)) - 0.6
  const maxY = Math.max(...ps.map(p => p[1]), ...g.circles.map(([o, r]) => g.pts[o][1] + r)) + 0.6
  const sh = (p: P2): P2 => [p[0] - minX, p[1] - minY]
  const centre: P2 = [(minX + maxX) / 2, (minY + maxY) / 2]
  // Each label away from the figure's middle.
  const labelAt = (p: P2): P2 => { const a = Math.atan2(p[1] - centre[1], p[0] - centre[0]); return [p[0] + 0.32 * Math.cos(a), p[1] + 0.32 * Math.sin(a)] }
  return { g, W: maxX - minX, H: maxY - minY, sh, labelAt }
}
function rightMark(a: P2, v: P2, b: P2, s = 0.25): P2[] {
  const u1 = [(a[0] - v[0]) / dist(a, v), (a[1] - v[1]) / dist(a, v)], u2 = [(b[0] - v[0]) / dist(b, v), (b[1] - v[1]) / dist(b, v)]
  return [[v[0] + u1[0] * s, v[1] + u1[1] * s], [v[0] + (u1[0] + u2[0]) * s, v[1] + (u1[1] + u2[1]) * s], [v[0] + u2[0] * s, v[1] + u2[1] * s]]
}
function constructDrawing(d: ConstructData): Drawing {
  const { g, W, H, sh, labelAt } = constructParts(d)
  const C = hex(d.color)
  const shapes: Shape[] = []
  if (d.arcs) for (const [c, r, a0, a1] of g.arcs) { const p = sh(c); shapes.push({ t: 'arc', x: p[0], y: p[1], r, a0, a1, stroke: GREY, lw: 0.5 }) }
  for (const [o, r] of g.circles) { const p = sh(g.pts[o]); shapes.push({ t: 'circle', x: p[0], y: p[1], r, stroke: C, lw: 0.8 }) }
  for (const [a, b, dash] of g.segs) shapes.push({ t: 'line', pts: [sh(g.pts[a]), sh(g.pts[b])], stroke: dash ? C : INK, lw: dash ? 0.8 : 0.9 })
  for (const [a, v, b] of g.right) shapes.push({ t: 'line', pts: rightMark(sh(g.pts[a]), sh(g.pts[v]), sh(g.pts[b])), stroke: INK, lw: 0.5 })
  for (const [n, p] of Object.entries(g.pts)) {
    const q = sh(p)
    shapes.push({ t: 'circle', x: q[0], y: q[1], r: 0.05, fill: INK })
    const name = g.labels[n] ?? n
    if (d.labels && name) { const l = sh(labelAt(p)); shapes.push(text(l[0], l[1], name, { pt: 10, italic: true, color: '000000' })) }
  }
  return { w: W, h: H, shapes }
}
function constructLatex(d: ConstructData): string {
  const { g, W, H, sh, labelAt } = constructParts(d)
  const name = (n: string) => n.replace(/[^A-Za-z0-9]/g, '')
  const out = [`\\definecolor{kGC}{HTML}{${hex(d.color)}}\\definecolor{kGg}{HTML}{${GREY}}\\definecolor{kGi}{HTML}{${INK}}`, '\\begin{tikzpicture}',
    `\\useasboundingbox (0,0) rectangle (${f(W)},${f(H)});`,
    `\\tkzDefPoints{${Object.entries(g.pts).map(([n, p]) => `${f(sh(p)[0])}/${f(sh(p)[1])}/${name(n)}`).join(',')}}`]
  if (d.arcs) for (const [c, r, a0, a1] of g.arcs) { const p = sh(c); out.push(`\\draw[kGg,line width=0.5pt] (${f(p[0])},${f(p[1])}) ++(${f(a0)}:${f(r)}) arc[start angle=${f(a0)},end angle=${f(a1)},radius=${f(r)}];`) }
  for (const [o, r] of g.circles) out.push(`\\tkzDefPoint(${f(sh(g.pts[o])[0] + r)},${f(sh(g.pts[o])[1])}){kGr}\\tkzDrawCircle[kGC,line width=0.8pt](${name(o)},kGr)`)
  const solid = g.segs.filter(s => !s[2]).map(([a, b]) => `${name(a)},${name(b)}`), dashed = g.segs.filter(s => s[2]).map(([a, b]) => `${name(a)},${name(b)}`)
  if (solid.length) out.push(`\\tkzDrawSegments[kGi,line width=0.9pt](${solid.join(' ')})`)
  if (dashed.length) out.push(`\\tkzDrawSegments[kGC,line width=0.8pt](${dashed.join(' ')})`)
  for (const [a, v, b] of g.right) out.push(`\\draw[kGi,line width=0.5pt] ${rightMark(sh(g.pts[a]), sh(g.pts[v]), sh(g.pts[b])).map(p => `(${f(p[0])},${f(p[1])})`).join(' -- ')};`)
  for (const [n, p] of Object.entries(g.pts)) {
    const q = sh(p)
    out.push(`\\fill[kGi] (${f(q[0])},${f(q[1])}) circle (0.05);`)
    const nm = g.labels[n] ?? n
    if (d.labels && nm) { const l = sh(labelAt(p)); out.push(`\\node[inner sep=1pt,font=\\normalsize\\itshape] at (${f(l[0])},${f(l[1])}) {${texText(nm)}};`) }
  }
  out.push('\\end{tikzpicture}')
  return centred(`{${out.join('\n')}}`)
}

// --------------------------------------------------------------- 3D solids
// Seen from the angles of tikz-3dplot's \tdplotsetmaincoords{θ}{φ}: the
// same projection, the faces turned away dashed. A TikZ drawing.

type V3 = [number, number, number]
export function project(theta: number, phi: number) {
  const t = theta * Math.PI / 180, p = phi * Math.PI / 180
  const ex: V3 = [Math.cos(p), Math.sin(p), 0], ey: V3 = [-Math.cos(t) * Math.sin(p), Math.cos(t) * Math.cos(p), Math.sin(t)]
  const view: V3 = [Math.sin(p) * Math.sin(t), -Math.cos(p) * Math.sin(t), Math.cos(t)]
  const P = (v: V3): P2 => [v[0] * ex[0] + v[1] * ex[1] + v[2] * ex[2], v[0] * ey[0] + v[1] * ey[1] + v[2] * ey[2]]
  return { P, view }
}
const dot3 = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross3 = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const SOLIDS: [SolidKind, string][] = [['cube', 'Cube'], ['cuboid', 'Cuboid'], ['pyramid', 'Square pyramid'], ['prism', 'Triangular prism'],
  ['cylinder', 'Cylinder'], ['cone', 'Cone'], ['sphere', 'Sphere']]
function solidDrawing(d: Solid3dData): Drawing {
  const C = hex(d.color)
  const { P, view } = project(Number(d.theta) || 70, Number(d.phi) || 120)
  const a = Math.max(0.5, Number(d.a) || 3), b = Math.max(0.5, Number(d.b) || 3), c = Math.max(0.5, Number(d.c) || 3)
  const shapes: Shape[] = [], hiddenL: Shape[] = [], visibleL: Shape[] = []
  const line = (pts: P2[], hidden: boolean) => (hidden ? hiddenL : visibleL).push({ t: 'line', pts, stroke: hidden ? GREY : INK, lw: hidden ? 0.6 : 0.9, dash: hidden })
  const labels: Shape[] = []
  // A size, beside its edge and away from the shape's middle.
  let mid: P2 = [0, 0]
  const label = (p: V3, s: string, off: P2 = [0, 0]) => {
    const q = P(p), dx = q[0] - mid[0], dy = q[1] - mid[1], L = Math.hypot(dx, dy) || 1
    labels.push(text(q[0] + off[0] + dx / L * 0.38, q[1] + off[1] + dy / L * 0.32, s, { pt: 9, color: C }))
  }
  // Of parallel edges, the one furthest out (on the outline, so seen).
  const outer = (edges: [V3, V3][], s: string) => {
    const m = edges.map(([p, q]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2] as V3)
    const dOut = (v: V3) => { const q = P(v); return Math.hypot(q[0] - mid[0], q[1] - mid[1]) }
    label(m.reduce((b, v) => (dOut(v) > dOut(b) ? v : b)), s)
  }
  const centre = (V: V3[]) => { const ps = V.map(P); mid = [ps.reduce((a, q) => a + q[0], 0) / ps.length, ps.reduce((a, q) => a + q[1], 0) / ps.length] }
  const fmt = (v: number) => String(Math.round(v * 100) / 100)
  const poly = (V: V3[], faces: number[][]) => {
    centre(V)
    const seen = faces.map(fc => {
      const nrm = cross3(sub3(V[fc[1]], V[fc[0]]), sub3(V[fc[2]], V[fc[0]]))
      return dot3(nrm, view) > 1e-9
    })
    faces.forEach((fc, i) => {
      if (!seen[i]) return
      const nrm = cross3(sub3(V[fc[1]], V[fc[0]]), sub3(V[fc[2]], V[fc[0]]))
      const lit = Math.abs(dot3(nrm, view)) / Math.hypot(...nrm)
      shapes.push({ t: 'poly', pts: fc.map(k => P(V[k])), fill: tint(C, 0.1 + 0.25 * (1 - lit)) })
    })
    const edges = new Map<string, number[]>()
    faces.forEach((fc, i) => fc.forEach((k, j) => { const m = fc[(j + 1) % fc.length]; const key = k < m ? `${k}-${m}` : `${m}-${k}`; edges.set(key, [...(edges.get(key) ?? []), i]) }))
    for (const [key, fs] of edges) {
      const [k, m] = key.split('-').map(Number)
      const hidden = !fs.some(i => seen[i])
      if (hidden && !d.hidden) continue
      line([P(V[k]), P(V[m])], hidden)
    }
  }
  // Round shapes: the half of a circle turned to the viewer runs from
  // alpha - 90° to alpha + 90°, alpha the view's direction on the ground.
  const alpha = Math.atan2(view[1], view[0])
  const arc3 = (r: number, z: number, a0: number, a1: number, n = 48): V3[] => Array.from({ length: n + 1 }, (_, i) => { const t = a0 + (a1 - a0) * i / n; return [r * Math.cos(t), r * Math.sin(t), z] })
  const near = (r: number, z: number) => arc3(r, z, alpha - Math.PI / 2, alpha + Math.PI / 2)
  const far = (r: number, z: number) => arc3(r, z, alpha + Math.PI / 2, alpha + 3 * Math.PI / 2)
  // A radius drawn to the side (to the right on the page), not at the viewer.
  const side = P([Math.cos(alpha + Math.PI / 2), Math.sin(alpha + Math.PI / 2), 0])[0] > 0 ? alpha + Math.PI / 2 : alpha - Math.PI / 2
  const rim = (r: number, z: number, k = 1): V3 => [k * r * Math.cos(side), k * r * Math.sin(side), z]
  switch (d.shape) {
    case 'cube': case 'cuboid': {
      const [x, y, z] = d.shape === 'cube' ? [a, a, a] : [a, b, c]
      const V: V3[] = [[0, 0, 0], [x, 0, 0], [x, y, 0], [0, y, 0], [0, 0, z], [x, 0, z], [x, y, z], [0, y, z]]
      poly(V, [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])
      if (d.labels) {
        const E = (i: number, j: number): [V3, V3] => [V[i], V[j]]
        outer([E(0, 1), E(3, 2), E(4, 5), E(7, 6)], fmt(x)); outer([E(1, 2), E(0, 3), E(5, 6), E(4, 7)], fmt(y)); outer([E(0, 4), E(1, 5), E(2, 6), E(3, 7)], fmt(z))
      }
      break
    }
    case 'pyramid': {
      const V: V3[] = [[0, 0, 0], [a, 0, 0], [a, a, 0], [0, a, 0], [a / 2, a / 2, c]]
      poly(V, [[0, 3, 2, 1], [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]])
      if (d.labels) { outer([[V[0], V[1]], [V[1], V[2]], [V[2], V[3]], [V[3], V[0]]], fmt(a)); line([P([a / 2, a / 2, 0]), P([a / 2, a / 2, c])], true); labels.push(text(P([a / 2, a / 2, c / 2])[0] + 0.5, P([a / 2, a / 2, c / 2])[1], `h = ${fmt(c)}`, { pt: 9, color: C })) }
      break
    }
    case 'prism': {
      const h3 = a * Math.sqrt(3) / 2
      const V: V3[] = [[0, 0, 0], [a, 0, 0], [a / 2, h3, 0], [0, 0, b], [a, 0, b], [a / 2, h3, b]].map(([x, y, z]) => [x, z, y] as V3)
      poly(V, [[0, 1, 2], [3, 5, 4], [0, 3, 4, 1], [1, 4, 5, 2], [2, 5, 3, 0]])
      if (d.labels) { outer([[V[0], V[1]], [V[3], V[4]]], fmt(a)); outer([[V[0], V[3]], [V[1], V[4]], [V[2], V[5]]], fmt(b)) }
      break
    }
    case 'cylinder': {
      const r = a, h = c
      mid = P([0, 0, h / 2])
      shapes.push({ t: 'poly', pts: [...near(r, 0).map(P), ...near(r, h).map(P).reverse()], fill: tint(C, 0.25) })
      const top = arc3(r, h, 0, 2 * Math.PI, 96).map(P)
      shapes.push({ t: 'poly', pts: top, fill: tint(C, 0.12) })
      line(near(r, 0).map(P), false)
      if (d.hidden) line(far(r, 0).map(P), true)
      visibleL.push({ t: 'line', pts: top, stroke: INK, lw: 0.9 })
      for (const t of [alpha - Math.PI / 2, alpha + Math.PI / 2]) line([P([r * Math.cos(t), r * Math.sin(t), 0]), P([r * Math.cos(t), r * Math.sin(t), h])], false)
      if (d.labels) {
        line([P([0, 0, h]), P(rim(r, h))], false); const q = P(rim(r, h, 0.5)); labels.push(text(q[0], q[1] + 0.22, `r = ${fmt(r)}`, { pt: 9, color: C }))
        const sx = P(rim(r, h / 2)); labels.push(text(sx[0] + 0.6, sx[1], `h = ${fmt(h)}`, { pt: 9, color: C }))
      }
      break
    }
    case 'cone': {
      const r = a, h = c
      mid = P([0, 0, h / 2])
      const apex = P([0, 0, h])
      const ring = arc3(r, 0, 0, 2 * Math.PI, 144)
      const ringP = ring.map(P)
      // Is the apex over the base (seen from high above)? Then all the
      // base's rim is seen.
      let inside = false
      for (let i = 0, j = ringP.length - 1; i < ringP.length; j = i++) {
        const [xi, yi] = ringP[i], [xj, yj] = ringP[j]
        if ((yi > apex[1]) !== (yj > apex[1]) && apex[0] < (xj - xi) * (apex[1] - yi) / (yj - yi) + xi) inside = !inside
      }
      if (inside) {
        shapes.push({ t: 'poly', pts: ringP, fill: tint(C, 0.2) })
        visibleL.push({ t: 'line', pts: ringP, stroke: INK, lw: 0.9 })
        for (const k of [0, 36, 72, 108]) line([apex, ringP[k]], false)
      } else {
        // The outline's two lines touch the rim where, seen from the
        // apex, it turns back.
        const ang2 = (q: P2) => Math.atan2(q[1] - apex[1], q[0] - apex[0])
        const ref = ang2(P([0, 0, 0]))
        const rel = (q: P2) => { let d2 = ang2(q) - ref; while (d2 > Math.PI) d2 -= 2 * Math.PI; while (d2 < -Math.PI) d2 += 2 * Math.PI; return d2 }
        let iMin = 0, iMax = 0
        ringP.forEach((q, i) => { if (rel(q) < rel(ringP[iMin])) iMin = i; if (rel(q) > rel(ringP[iMax])) iMax = i })
        // The rim between them that passes nearest the viewer is seen.
        const n = ringP.length - 1
        const walk = (i0: number, i1: number) => { const out: P2[] = []; for (let i = i0; ; i = (i + 1) % n) { out.push(ringP[i]); if (i === i1) break } return out }
        const A1 = walk(iMin, iMax), A2 = walk(iMax, iMin)
        const depth = (pts: P2[]) => { const k = Math.floor(pts.length / 2); const q = ring[(ringP.indexOf(pts[k]) + n) % n]; return dot3(q, view) }
        const [front, back] = depth(A1) >= depth(A2) ? [A1, A2] : [A2, A1]
        shapes.push({ t: 'poly', pts: [apex, ...front], fill: tint(C, 0.25) })
        line(front, false)
        if (d.hidden) line(back, true)
        line([apex, ringP[iMin]], false)
        line([apex, ringP[iMax]], false)
      }
      if (d.labels) {
        line([P([0, 0, 0]), P(rim(r, 0))], true); const q = P(rim(r, 0, 0.5)); labels.push(text(q[0], q[1] - 0.22, `r = ${fmt(r)}`, { pt: 9, color: C }))
        line([P([0, 0, 0]), apex], true); labels.push(text(apex[0] - 0.55, (apex[1] + P([0, 0, 0])[1]) / 2, `h = ${fmt(h)}`, { pt: 9, color: C }))
      }
      break
    }
    case 'sphere': {
      const r = a
      mid = [0, 0]
      shapes.push({ t: 'circle', x: 0, y: 0, r, fill: tint(C, 0.15), stroke: INK, lw: 0.9 })
      line(near(r, 0).map(P), false)
      if (d.hidden) line(far(r, 0).map(P), true)
      if (d.labels) { line([P([0, 0, 0]), P(rim(r, 0))], false); const q = P(rim(r, 0, 0.5)); labels.push(text(q[0], q[1] + 0.22, `r = ${fmt(r)}`, { pt: 9, color: C })) }
      break
    }
  }
  if (d.axes) {
    const L = Math.max(a, b, c) * 1.3
    for (const [v, s] of [[[L, 0, 0], 'x'], [[0, L, 0], 'y'], [[0, 0, L], 'z']] as [V3, string][]) {
      visibleL.push({ t: 'line', pts: [P([0, 0, 0]), P(v)], stroke: GREY, lw: 0.6, arrow: true })
      const q = P(v); labels.push(text(q[0] + 0.2, q[1] + 0.15, s, { pt: 9, italic: true, color: GREY }))
    }
  }
  const all = [...shapes, ...hiddenL, ...visibleL, ...labels]
  const xs: number[] = [], ys: number[] = []
  for (const s of all) {
    if (s.t === 'line' || s.t === 'poly') s.pts.forEach(([x, y]) => { xs.push(x); ys.push(y) })
    else if (s.t === 'circle') { xs.push(s.x - s.r, s.x + s.r); ys.push(s.y - s.r, s.y + s.r) }
    else if (s.t === 'text') { xs.push(s.x - textWidth(s.s, 9) / 2, s.x + textWidth(s.s, 9) / 2); ys.push(s.y - 0.2, s.y + 0.2) }
  }
  const mx = Math.min(...xs) - 0.2, my = Math.min(...ys) - 0.2
  const move = (s: Shape): Shape => (s.t === 'line' || s.t === 'poly' ? { ...s, pts: s.pts.map(([x, y]) => [x - mx, y - my] as P2) } : s.t === 'path' ? s : { ...s, x: (s as { x: number }).x - mx, y: (s as { y: number }).y - my } as Shape)
  return { w: Math.max(...xs) - mx + 0.2, h: Math.max(...ys) - my + 0.2, shapes: all.map(move) }
}

// ------------------------------------------------------- UML class diagram
// A box per class (name, attributes, methods), parents above their
// children; inheritance (hollow triangle), implements (dashed), association
// (open arrow), aggregation (hollow diamond), composition (filled), and
// dependency (dashed, open arrow). A TikZ drawing.

export const UML_LINKS = ['inherits', 'implements', 'association', 'aggregation', 'composition', 'dependency']
type UBox = { name: string; attrs: string[]; meths: string[]; x: number; y: number; w: number; h: number }
const items = (s: string) => (s ?? '').split(/[;\n]/).map(x => x.trim()).filter(Boolean)
function umlLayout(d: UmlClassData): UBox[] {
  const rows = d.rows.filter(r => (r[0] ?? '').trim())
  const boxes: UBox[] = rows.map(r => {
    const attrs = items(r[1]), meths = items(r[2]), name = r[0].trim()
    const w = Math.max(textWidth(name, 10, true), ...attrs.map(a => textWidth(a, 8.5)), ...meths.map(m => textWidth(m, 8.5))) + 0.5
    return { name, attrs, meths, x: 0, y: 0, w: Math.max(2.4, w), h: 0.6 + 0.16 + Math.max(1, attrs.length) * 0.4 + 0.16 + Math.max(1, meths.length) * 0.4 + 0.1 }
  })
  const lv = new Map(boxes.map(b => [b.name, 0]))
  for (let pass = 0; pass < boxes.length; pass++) {
    for (const l of d.links) if (/inherits|implements/.test(l[2] ?? '') && lv.has(l[0]) && lv.has(l[1])) lv.set(l[0], Math.max(lv.get(l[0])!, lv.get(l[1])! + 1))
  }
  const levels: UBox[][] = []
  for (const b of boxes) (levels[lv.get(b.name)!] ??= []).push(b)
  let y = 0
  for (const row of levels.filter(Boolean)) {
    const total = row.reduce((a, b) => a + b.w, 0) + 1.2 * (row.length - 1)
    let x = -total / 2
    const h = Math.max(...row.map(b => b.h))
    for (const b of row) { b.x = x + b.w / 2; b.y = y - b.h / 2; x += b.w + 1.2 }
    y -= h + 1.6
  }
  return boxes
}
// Where the line from b's centre towards p leaves b's box.
function boxEdge(b: UBox, p: P2): P2 {
  const dx = p[0] - b.x, dy = p[1] - b.y
  const s = Math.min(Math.abs(dx) > 1e-9 ? (b.w / 2) / Math.abs(dx) : Infinity, Math.abs(dy) > 1e-9 ? (b.h / 2) / Math.abs(dy) : Infinity)
  return [b.x + dx * s, b.y + dy * s]
}
function umlClassDrawing(d: UmlClassData): Drawing {
  const C = hex(d.color)
  const boxes = umlLayout(d)
  if (!boxes.length) return { w: 1, h: 1, shapes: [] }
  const minX = Math.min(...boxes.map(b => b.x - b.w / 2)) - 0.3, maxX = Math.max(...boxes.map(b => b.x + b.w / 2)) + 0.3
  const minY = Math.min(...boxes.map(b => b.y - b.h / 2)) - 0.3, maxY = Math.max(...boxes.map(b => b.y + b.h / 2)) + 0.3
  const S = (p: P2): P2 => [p[0] - minX, p[1] - minY]
  const shapes: Shape[] = []
  const by = new Map(boxes.map(b => [b.name, b]))
  for (const [from, to, kind, lab] of d.links) {
    const A = by.get((from ?? '').trim()), B = by.get((to ?? '').trim())
    if (!A || !B) continue
    const p = S(boxEdge(A, [B.x, B.y])), q = S(boxEdge(B, [A.x, A.y]))
    const L = dist(p, q) || 1, ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L
    const k = (kind ?? '').trim()
    const dashed = k === 'implements' || k === 'dependency'
    const head = k === 'inherits' || k === 'implements' ? 0.32 : k === 'aggregation' || k === 'composition' ? 0.44 : 0
    shapes.push({ t: 'line', pts: [p, [q[0] - ux * head, q[1] - uy * head]], stroke: INK, lw: 0.7, dash: dashed })
    const back = (t: number, side: number): P2 => [q[0] - ux * t - uy * side, q[1] - uy * t + ux * side]
    if (head === 0.32) shapes.push({ t: 'poly', pts: [q, back(0.32, 0.17), back(0.32, -0.17)], fill: 'FFFFFF', stroke: INK, lw: 0.7 })
    else if (head) shapes.push({ t: 'poly', pts: [q, back(0.22, 0.12), back(0.44, 0), back(0.22, -0.12)], fill: k === 'composition' ? INK : 'FFFFFF', stroke: INK, lw: 0.7 })
    else shapes.push({ t: 'line', pts: [back(0.25, 0.12), q, back(0.25, -0.12)], stroke: INK, lw: 0.7 })
    if ((lab ?? '').trim()) shapes.push(text((p[0] + q[0]) / 2 - uy * 0.25, (p[1] + q[1]) / 2 + ux * 0.25, lab.trim(), { pt: 8, italic: true, color: GREY }))
  }
  for (const b of boxes) {
    const [x0, y0] = S([b.x - b.w / 2, b.y - b.h / 2]), top = y0 + b.h
    shapes.push({ t: 'rect', x: x0, y: y0, w: b.w, h: b.h, fill: 'FFFFFF', stroke: C, lw: 0.9 },
      { t: 'rect', x: x0, y: top - 0.6, w: b.w, h: 0.6, fill: tint(C, 0.18), stroke: C, lw: 0.9 },
      text(x0 + b.w / 2, top - 0.3, b.name, { pt: 10, bold: true, color: '000000' }))
    let y = top - 0.6 - 0.16 - 0.2
    for (const a of b.attrs) { shapes.push(text(x0 + 0.2, y, a, { anchor: 'west', pt: 8.5, color: INK })); y -= 0.4 }
    if (!b.attrs.length) y -= 0.4
    const ySep = y + 0.2 - 0.08
    shapes.push({ t: 'line', pts: [[x0, ySep], [x0 + b.w, ySep]], stroke: C, lw: 0.6 })
    y = ySep - 0.16 - 0.2
    for (const m of b.meths) { shapes.push(text(x0 + 0.2, y, m, { anchor: 'west', pt: 8.5, color: INK })); y -= 0.4 }
  }
  return { w: maxX - minX, h: maxY - minY, shapes }
}

// -------------------------------------------------------- sequence diagram

export const SEQ_KINDS = ['call', 'return', 'async', 'self']
function sequenceDrawing(d: SequenceData): Drawing {
  const C = hex(d.color)
  const names = d.participants.split(',').map(s => s.trim()).filter(Boolean)
  const msgs = d.rows.filter(r => (r[0] ?? '').trim() && (r[1] ?? '').trim())
  for (const r of msgs) for (const n of [r[0].trim(), r[1].trim()]) if (!names.includes(n)) names.push(n)
  const colW = Math.max(3.2, ...names.map(n => textWidth(n, 10, true) + 0.8), ...msgs.map(r => textWidth(r[2] ?? '', 8.5) + 0.6))
  const step = 0.85, headH = 0.7
  const H = headH + 0.5 + msgs.length * step + 0.3
  const W = names.length * colW
  const xOf = (n: string) => (names.indexOf(n) + 0.5) * colW
  const shapes: Shape[] = []
  names.forEach(n => {
    const x = xOf(n), bw = Math.max(1.6, textWidth(n, 10, true) + 0.5)
    shapes.push({ t: 'line', pts: [[x, H - headH], [x, 0.1]], stroke: GREY, lw: 0.6, dash: true },
      { t: 'rect', x: x - bw / 2, y: H - headH, w: bw, h: headH - 0.05, r: 0.08, fill: tint(C, 0.18), stroke: C, lw: 0.9 },
      text(x, H - headH / 2, n, { pt: 10, bold: true, color: '000000' }))
  })
  msgs.forEach((r, i) => {
    const y = H - headH - 0.5 - i * step, a = xOf(r[0].trim()), b = xOf(r[1].trim()), k = (r[3] ?? 'call').trim()
    const label = (r[2] ?? '').trim()
    if (k === 'self' || a === b) {
      shapes.push({ t: 'line', pts: [[a, y + 0.15], [a + 0.7, y + 0.15], [a + 0.7, y - 0.3], [a + 0.04, y - 0.3]], stroke: INK, lw: 0.7, arrow: true })
      if (label) shapes.push(text(a + 0.85, y - 0.07, label, { anchor: 'west', pt: 8.5, color: INK }))
      return
    }
    const dir = Math.sign(b - a)
    if (k === 'call') shapes.push({ t: 'line', pts: [[a, y], [b - dir * 0.04, y]], stroke: INK, lw: 0.7, arrow: true })
    else {
      shapes.push({ t: 'line', pts: [[a, y], [b, y]], stroke: INK, lw: 0.7, dash: k === 'return' })
      shapes.push({ t: 'line', pts: [[b - dir * 0.22, y + 0.1], [b, y], [b - dir * 0.22, y - 0.1]], stroke: INK, lw: 0.7 })
    }
    if (label) shapes.push(text((a + b) / 2, y + 0.2, label, { pt: 8.5, color: INK }))
  })
  return { w: W, h: H, shapes }
}

// ------------------------------------------------------------------ chess
// The board after the moves (standard notation, from the start or a FEN);
// the pieces drawn as simple silhouettes, so the page and the PDF match
// (kTeX's LaTeX has no chess fonts). A TikZ drawing.

type Board = (string | null)[][]           // [rank 0 = 8th][file 0 = a], 'P' white, 'p' black
interface ChessPos { b: Board; white: boolean; castle: string; ep: string | null; from?: [number, number]; to?: [number, number] }
export function parseFen(fen: string): ChessPos {
  const [rows, side, castle, ep] = (fen.trim() || START_FEN).split(/\s+/)
  const b: Board = (rows ?? '').split('/').slice(0, 8).map(r => {
    const out: (string | null)[] = []
    for (const ch of r) { if (/\d/.test(ch)) for (let i = 0; i < Number(ch); i++) out.push(null); else out.push(ch) }
    while (out.length < 8) out.push(null)
    return out.slice(0, 8)
  })
  while (b.length < 8) b.push(Array(8).fill(null))
  return { b, white: side !== 'b', castle: castle ?? '-', ep: ep && ep !== '-' ? ep : null }
}
const sq = (s: string): [number, number] => [8 - Number(s[1]), s.charCodeAt(0) - 97]
const isWhite = (p: string) => p === p.toUpperCase()
function attacks(b: Board, r: number, c: number, byWhite: boolean): boolean {
  const at = (rr: number, cc: number) => (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 ? b[rr][cc] : undefined)
  const own = (p: string | null | undefined, t: string) => !!p && isWhite(p) === byWhite && p.toLowerCase() === t
  const pr = byWhite ? r + 1 : r - 1
  if (own(at(pr, c - 1), 'p') || own(at(pr, c + 1), 'p')) return true
  for (const [dr, dc] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) if (own(at(r + dr, c + dc), 'n')) return true
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if ((dr || dc) && own(at(r + dr, c + dc), 'k')) return true
  for (const [dr, dc, t] of [[1, 0, 'r'], [-1, 0, 'r'], [0, 1, 'r'], [0, -1, 'r'], [1, 1, 'b'], [1, -1, 'b'], [-1, 1, 'b'], [-1, -1, 'b']] as [number, number, string][]) {
    let rr = r + dr, cc = c + dc
    while (at(rr, cc) === null) { rr += dr; cc += dc }
    const p = at(rr, cc)
    if (own(p, t) || own(p, 'q')) return true
  }
  return false
}
function inCheck(b: Board, white: boolean): boolean {
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (b[r][c] === (white ? 'K' : 'k')) return attacks(b, r, c, !white)
  return false
}
// Can the piece on (r, c) reach (tr, tc), the way it moves?
function reaches(b: Board, r: number, c: number, tr: number, tc: number, ep: string | null): boolean {
  const p = b[r][c]!
  const t = p.toLowerCase(), dr = tr - r, dc = tc - c, white = isWhite(p)
  const target = b[tr][tc]
  if (target && isWhite(target) === white) return false
  const clear = () => { const sr = Math.sign(dr), sc = Math.sign(dc); let rr = r + sr, cc = c + sc; while (rr !== tr || cc !== tc) { if (b[rr][cc]) return false; rr += sr; cc += sc } return true }
  switch (t) {
    case 'n': return (Math.abs(dr) === 1 && Math.abs(dc) === 2) || (Math.abs(dr) === 2 && Math.abs(dc) === 1)
    case 'b': return Math.abs(dr) === Math.abs(dc) && dr !== 0 && clear()
    case 'r': return (dr === 0) !== (dc === 0) && clear()
    case 'q': return ((dr === 0) !== (dc === 0) || (Math.abs(dr) === Math.abs(dc) && dr !== 0)) && clear()
    case 'k': return Math.max(Math.abs(dr), Math.abs(dc)) === 1
    case 'p': {
      const fwd = white ? -1 : 1
      if (dc === 0 && !target) return dr === fwd || (dr === 2 * fwd && r === (white ? 6 : 1) && !b[r + fwd][c])
      const epSq = ep ? sq(ep) : null
      return Math.abs(dc) === 1 && dr === fwd && (!!target || (!!epSq && epSq[0] === tr && epSq[1] === tc))
    }
  }
  return false
}
// The position after one move in standard notation (e4, Nxf3, O-O, exd8=Q+).
export function playMove(pos: ChessPos, san: string): ChessPos {
  const m = san.replace(/[+#!?]+$/, '').replace(/0/g, 'O')
  const b = pos.b.map(r => [...r]), w = pos.white
  const home = w ? 7 : 0
  let castle = pos.castle, ep: string | null = null, from: [number, number], to: [number, number]
  if (m === 'O-O' || m === 'O-O-O') {
    const long = m === 'O-O-O'
    b[home][4] = null; b[home][long ? 0 : 7] = null
    b[home][long ? 2 : 6] = w ? 'K' : 'k'; b[home][long ? 3 : 5] = w ? 'R' : 'r'
    castle = castle.replace(w ? /[KQ]/g : /[kq]/g, '') || '-'
    from = [home, 4]; to = [home, long ? 2 : 6]
    return { b, white: !w, castle, ep: null, from, to }
  }
  const x = /^([KQRBN])?([a-h])?([1-8])?x?([a-h][1-8])(?:=?([QRBN]))?$/.exec(m)
  if (!x) throw new Error(`Cannot read the move "${san}"`)
  const piece = x[1] ?? 'P', want = w ? piece : piece.toLowerCase()
  to = sq(x[4])
  const cands: [number, number][] = []
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    if (b[r][c] !== want) continue
    if (x[2] && c !== x[2].charCodeAt(0) - 97) continue
    if (x[3] && r !== 8 - Number(x[3])) continue
    if (!reaches(b, r, c, to[0], to[1], pos.ep)) continue
    // Not into check.
    const t = b.map(row => [...row]); t[to[0]][to[1]] = t[r][c]; t[r][c] = null
    if (inCheck(t, w)) continue
    cands.push([r, c])
  }
  if (cands.length !== 1) throw new Error(cands.length ? `The move "${san}" could be made by two pieces` : `The move "${san}" is not possible here`)
  from = cands[0]
  const [fr, fc] = from
  // En passant: the pawn beside goes.
  if (piece === 'P' && fc !== to[1] && !b[to[0]][to[1]]) b[fr][to[1]] = null
  if (piece === 'P' && Math.abs(to[0] - fr) === 2) ep = String.fromCharCode(97 + fc) + (8 - (fr + to[0]) / 2)
  b[to[0]][to[1]] = x[5] ? (w ? x[5] : x[5].toLowerCase()) : b[fr][fc]
  b[fr][fc] = null
  if (piece === 'K') castle = castle.replace(w ? /[KQ]/g : /[kq]/g, '')
  const lost = (r: number, c: number, k: string) => { if ((fr === r && fc === c) || (to[0] === r && to[1] === c)) castle = castle.replace(k, '') }
  lost(7, 7, 'K'); lost(7, 0, 'Q'); lost(0, 7, 'k'); lost(0, 0, 'q')
  return { b, white: !w, castle: castle || '-', ep, from, to }
}
export function chessPosition(d: ChessData): { pos: ChessPos; error: string } {
  let pos = parseFen(d.fen)
  const moves = (d.moves ?? '').replace(/\{[^}]*\}/g, ' ').replace(/\d+\.(\.\.)?/g, ' ').split(/\s+/).filter(t => t && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t))
  try { for (const mv of moves) pos = playMove(pos, mv) } catch (e) { return { pos, error: (e as Error).message } }
  return { pos, error: '' }
}
// A piece in the unit square (0,0)-(1,1), y up.
function pieceShapes(p: string, x: number, y: number, s: number): Shape[] {
  const white = isWhite(p), t = p.toLowerCase()
  const F = white ? 'FFFFFF' : '262626', S = '1A1A1A', D = white ? '1A1A1A' : 'FFFFFF'
  const P = (u: number, v: number): [number, number] => [x + u * s, y + v * s]
  const seg = (pts: [number, number][]): PathSeg[] => pts.map(([u, v], i) => [i ? 'L' : 'M', x + u * s, y + v * s] as PathSeg)
  const lw = 0.7
  const base: Shape = { t: 'path', segs: [['M', ...P(0.2, 0.1)], ['L', ...P(0.8, 0.1)], ['C', ...P(0.82, 0.17), ...P(0.78, 0.2), ...P(0.72, 0.2)], ['L', ...P(0.28, 0.2)], ['C', ...P(0.22, 0.2), ...P(0.18, 0.17), ...P(0.2, 0.1)], ['Z']] as PathSeg[], fill: F, stroke: S, lw }
  switch (t) {
    case 'p': return [base,
      { t: 'path', segs: [['M', ...P(0.3, 0.2)], ['C', ...P(0.32, 0.38), ...P(0.4, 0.46), ...P(0.42, 0.52)], ['L', ...P(0.58, 0.52)], ['C', ...P(0.6, 0.46), ...P(0.68, 0.38), ...P(0.7, 0.2)], ['Z']] as PathSeg[], fill: F, stroke: S, lw },
      { t: 'rect', ...{ x: x + 0.36 * s, y: y + 0.5 * s, w: 0.28 * s, h: 0.06 * s }, r: 0.02 * s, fill: F, stroke: S, lw },
      { t: 'circle', x: x + 0.5 * s, y: y + 0.66 * s, r: 0.12 * s, fill: F, stroke: S, lw }]
    case 'r': return [base,
      { t: 'path', segs: seg([[0.3, 0.2], [0.34, 0.62], [0.66, 0.62], [0.7, 0.2]]).concat([['Z']]), fill: F, stroke: S, lw },
      { t: 'path', segs: seg([[0.27, 0.62], [0.27, 0.82], [0.37, 0.82], [0.37, 0.74], [0.45, 0.74], [0.45, 0.82], [0.55, 0.82], [0.55, 0.74], [0.63, 0.74], [0.63, 0.82], [0.73, 0.82], [0.73, 0.62]]).concat([['Z']]), fill: F, stroke: S, lw },
      { t: 'line', pts: [P(0.33, 0.3), P(0.67, 0.3)], stroke: D, lw: 0.5 }]
    case 'b': return [base,
      { t: 'path', segs: [['M', ...P(0.32, 0.2)], ['C', ...P(0.36, 0.3), ...P(0.4, 0.34), ...P(0.4, 0.38)], ['C', ...P(0.3, 0.48), ...P(0.36, 0.7), ...P(0.5, 0.8)], ['C', ...P(0.64, 0.7), ...P(0.7, 0.48), ...P(0.6, 0.38)], ['C', ...P(0.6, 0.34), ...P(0.64, 0.3), ...P(0.68, 0.2)], ['Z']] as PathSeg[], fill: F, stroke: S, lw },
      { t: 'circle', x: x + 0.5 * s, y: y + 0.86 * s, r: 0.05 * s, fill: F, stroke: S, lw },
      { t: 'line', pts: [P(0.46, 0.54), P(0.58, 0.66)], stroke: D, lw: 0.8 },
      { t: 'line', pts: [P(0.4, 0.38), P(0.6, 0.38)], stroke: D, lw: 0.5 }]
    case 'n': return [base,
      { t: 'path', segs: [['M', ...P(0.3, 0.2)], ['C', ...P(0.3, 0.38), ...P(0.46, 0.44), ...P(0.42, 0.52)], ['L', ...P(0.24, 0.48)], ['L', ...P(0.2, 0.56)],
        ['C', ...P(0.3, 0.7), ...P(0.42, 0.78), ...P(0.48, 0.84)], ['L', ...P(0.52, 0.9)], ['L', ...P(0.56, 0.82)],
        ['C', ...P(0.74, 0.76), ...P(0.8, 0.5), ...P(0.72, 0.2)], ['Z']] as PathSeg[], fill: F, stroke: S, lw },
      { t: 'circle', x: x + 0.43 * s, y: y + 0.68 * s, r: 0.025 * s, fill: D }]
    case 'q': return [base,
      { t: 'path', segs: seg([[0.28, 0.2], [0.2, 0.68], [0.36, 0.42], [0.42, 0.74], [0.5, 0.44], [0.58, 0.74], [0.64, 0.42], [0.8, 0.68], [0.72, 0.2]]).concat([['Z']]), fill: F, stroke: S, lw },
      ...([[0.2, 0.7], [0.42, 0.77], [0.58, 0.77], [0.8, 0.7]] as [number, number][]).map(([u, v]): Shape => ({ t: 'circle', x: x + u * s, y: y + v * s, r: 0.045 * s, fill: F, stroke: S, lw })),
      { t: 'line', pts: [P(0.3, 0.3), P(0.7, 0.3)], stroke: D, lw: 0.5 }]
    case 'k': return [base,
      { t: 'path', segs: [['M', ...P(0.28, 0.2)], ['C', ...P(0.2, 0.4), ...P(0.22, 0.62), ...P(0.34, 0.64)], ['C', ...P(0.42, 0.66), ...P(0.46, 0.6), ...P(0.5, 0.56)],
        ['C', ...P(0.54, 0.6), ...P(0.58, 0.66), ...P(0.66, 0.64)], ['C', ...P(0.78, 0.62), ...P(0.8, 0.4), ...P(0.72, 0.2)], ['Z']] as PathSeg[], fill: F, stroke: S, lw },
      { t: 'line', pts: [P(0.5, 0.58), P(0.5, 0.9)], stroke: S, lw: 1.2 }, { t: 'line', pts: [P(0.42, 0.8), P(0.58, 0.8)], stroke: S, lw: 1.2 },
      { t: 'line', pts: [P(0.32, 0.3), P(0.68, 0.3)], stroke: D, lw: 0.5 }]
  }
  return []
}
function chessDrawing(d: ChessData): Drawing {
  const { pos, error } = chessPosition(d)
  const size = Math.max(3, Math.min(14, Number(d.size) || 6)), s = size / 8
  // From the bottom: the caption, the files' letters, the board.
  const cap = error || d.caption.trim()
  const capH = cap ? 0.5 : 0, fileH = d.coords ? 0.35 : 0, m = d.coords ? 0.35 : 0
  const y0 = capH + fileH
  const shapes: Shape[] = []
  const at = (r: number, c: number): [number, number] => {
    const rr = d.flip ? 7 - r : r, cc = d.flip ? 7 - c : c
    return [m + cc * s, y0 + (7 - rr) * s]
  }
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const [x, y] = at(r, c)
    const moved = d.highlight && ((pos.from && pos.from[0] === r && pos.from[1] === c) || (pos.to && pos.to[0] === r && pos.to[1] === c))
    shapes.push({ t: 'rect', x, y, w: s, h: s, fill: moved ? ((r + c) % 2 ? 'BACA44' : 'F6F669') : (r + c) % 2 ? 'B58863' : 'F0D9B5' })
  }
  shapes.push({ t: 'rect', x: m, y: y0, w: 8 * s, h: 8 * s, stroke: '5A4632', lw: 0.8 })
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const p = pos.b[r][c]; if (p) { const [x, y] = at(r, c); shapes.push(...pieceShapes(p, x, y, s)) } }
  if (d.coords) for (let i = 0; i < 8; i++) {
    shapes.push(text(m + (i + 0.5) * s, capH + fileH / 2, String.fromCharCode(97 + (d.flip ? 7 - i : i)), { pt: 8, color: GREY }))
    shapes.push(text(m / 2, y0 + (7.5 - i) * s, String(d.flip ? i + 1 : 8 - i), { pt: 8, color: GREY }))
  }
  if (cap) shapes.push(text(m + 4 * s, capH / 2, cap, { pt: 9, italic: !error, color: error ? 'C62828' : INK }))
  return { w: m + 8 * s + 0.05, h: y0 + 8 * s + 0.05, shapes }
}
// The FEN of the position shown (the editor's Edit… says it).
export function chessFen(d: ChessData): string {
  const { pos } = chessPosition(d)
  const rows = pos.b.map(r => { let o = '', n = 0; for (const p of r) { if (!p) { n++; continue } if (n) { o += n; n = 0 } o += p } return o + (n || '') })
  return `${rows.join('/')} ${pos.white ? 'w' : 'b'} ${pos.castle || '-'} ${pos.ep ?? '-'} 0 1`
}

// ----------------------------------------------------------------- animals
// tikzlings' (and tikzducks') animals in a row, each scaled to the height
// asked; the page shows LaTeX's own pictures of them.

export const ANIMALS = Object.keys(ANIMAL_SIZES)
const animalList = (d: AnimalsData) => d.animals.split(/[,;\s]+/).map(a => a.trim().toLowerCase()).filter(a => ANIMALS.includes(a)).slice(0, 8)
const ANIMAL_GAP = 0.4
function animalsLatex(d: AnimalsData): string {
  const h = Math.max(1, Math.min(8, Number(d.size) || 2.5))
  const list = animalList(d)
  const pics = (list.length ? list : ['bear']).map(a => `\\scalebox{${f(h / (ANIMAL_SIZES[a][1] * PT))}}{\\begin{tikzpicture}\\${a}\\end{tikzpicture}}`)
  return `\\begin{center}\n${pics.join(`\\hspace{${ANIMAL_GAP}cm}`)}${d.caption.trim() ? `\\\\[4pt]{\\small\\itshape ${texText(d.caption.trim())}}` : ''}\n\\end{center}`
}
function animalsDrawing(d: AnimalsData): Drawing {
  const h = Math.max(1, Math.min(8, Number(d.size) || 2.5))
  const list = animalList(d)
  const shapes: Shape[] = []
  let x = 0
  const capH = d.caption.trim() ? 0.55 : 0
  for (const a of list.length ? list : ['bear']) {
    const [w0, h0] = ANIMAL_SIZES[a]
    const w = h * w0 / h0
    shapes.push({ t: 'image', x, y: capH, w, h, href: `animals/${a}.svg` })
    x += w + ANIMAL_GAP
  }
  const W = Math.max(1, x - ANIMAL_GAP)
  if (capH) shapes.push(text(W / 2, 0.22, d.caption.trim(), { pt: 9.5, italic: true, color: '000000' }))
  return { w: W, h: h + capH, shapes }
}

// ------------------------------------------------------------- dispatcher

export interface FancyOut { table?: ReturnType<typeof sheetTable>; drawing?: Drawing; latex?: string }

export function fancyRender(kind: FancyKind, data: unknown): FancyOut {
  const d = data as never
  switch (kind) {
    case 'wordart': return { drawing: wordArtDrawing(d), latex: wordArtLatex(d) }
    case 'ornament': return { drawing: ornamentDrawing(d), latex: ornamentLatex(d) }
    case 'dirtree': return { drawing: dirTreeDrawing(d), latex: dirTreeLatex(d) }
    case 'sheet': return { table: sheetTable(d), latex: sheetLatex(d) }
    case 'barcode': return { drawing: barcodeDrawing(d), latex: barcodeLatex(d) }
    case 'mindmap': return { drawing: mindMapDrawing(d) }
    case 'tree': return { drawing: treeDrawing(d) }
    case 'annoteq': return { drawing: annotEqDrawing(d), latex: annotEqLatex(d) }
    case 'construct': return { drawing: constructDrawing(d), latex: constructLatex(d) }
    case 'solid3d': return { drawing: solidDrawing(d) }
    case 'molecule3d': return { drawing: moleculeDrawing(d) }
    case 'crystal': return { drawing: crystalDrawing(d) }
    case 'umlclass': return { drawing: umlClassDrawing(d) }
    case 'sequence': return { drawing: sequenceDrawing(d) }
    case 'chess': return { drawing: chessDrawing(d) }
    case 'animals': return { drawing: animalsDrawing(d), latex: animalsLatex(d) }
  }
}

// The packages (and \usetikzlibrary lines) the elements in the document need.
export function fancyPackages(kinds: Set<string>): { pkgs: string[]; defs: string[] } {
  const pkgs: string[] = [], defs: string[] = []
  const has = (k: FancyKind) => kinds.has(k)
  if (FANCY_KINDS.some(has)) pkgs.push('xcolor', 'tikz', 'graphicx')
  if (has('wordart')) { pkgs.push('contour', 'shadowtext'); defs.push('\\usetikzlibrary{decorations.text}') }
  if (has('ornament')) pkgs.push('pgfornament')
  if (has('dirtree')) pkgs.push('dirtree')
  if (has('sheet')) pkgs.push('booktabs', 'colortbl', '[xfp]spreadtab')
  if (has('barcode')) pkgs.push('GS1')
  if (has('annoteq')) { pkgs.push('amsmath'); defs.push('\\usetikzlibrary{arrows.meta}') }
  if (has('construct')) pkgs.push('tkz-euclide')
  if (has('animals')) pkgs.push('tikzlings', 'tikzducks')
  return { pkgs, defs }
}

// Exported for the tests.
export const _drawingTikz = drawingTikz
export const _testing = { wordArtLatex, ornamentLatex, dirTreeLatex, sheetLatex, barcodeLatex, annotEqLatex, constructLatex, animalsLatex, LIGHT }
