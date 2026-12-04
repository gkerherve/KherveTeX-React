// 3D molecules and crystal unit cells (Insert ▸ Science ▸ Chemistry):
// atoms as shaded balls in their element's colour (CPK), joined by sticks,
// seen from any angle. One drawing (draw.ts) is both the PDF's TikZ and the
// page's SVG, so the two match. A molecule comes from the library or from
// XYZ coordinates (a line an atom: element x y z, in ångström), so any
// structure exported from a chemistry program can be shown. Pure: no DOM.
import type { Drawing, Shape } from './draw.ts'

type V3 = [number, number, number]

// [colour (CPK / Jmol), covalent radius Å]
export const ELEMENTS: Record<string, [string, number]> = {
  H: ['FFFFFF', 0.31], He: ['D9FFFF', 0.28], Li: ['CC80FF', 1.28], Be: ['C2FF00', 0.96], B: ['FFB5B5', 0.84], C: ['505050', 0.76],
  N: ['3050F8', 0.71], O: ['FF0D0D', 0.66], F: ['90E050', 0.57], Ne: ['B3E3F5', 0.58], Na: ['AB5CF2', 1.66], Mg: ['8AFF00', 1.41],
  Al: ['BFA6A6', 1.21], Si: ['F0C8A0', 1.11], P: ['FF8000', 1.07], S: ['FFC832', 1.05], Cl: ['1FF01F', 1.02], Ar: ['80D1E3', 1.06],
  K: ['8F40D4', 2.03], Ca: ['3DFF00', 1.76], Ti: ['BFC2C7', 1.6], Cr: ['8A99C7', 1.39], Mn: ['9C7AC7', 1.39], Fe: ['E06633', 1.32],
  Co: ['F090A0', 1.26], Ni: ['50D050', 1.24], Cu: ['C88033', 1.32], Zn: ['7D80B0', 1.22], Ga: ['C28F8F', 1.22], Ge: ['668F8F', 1.2],
  As: ['BD80E3', 1.19], Se: ['FFA100', 1.2], Br: ['A62929', 1.2], Sr: ['00FF00', 1.95], Zr: ['94E0E0', 1.75], Ag: ['C0C0C0', 1.45],
  Sn: ['668080', 1.39], I: ['940094', 1.39], Cs: ['57178F', 2.44], Ba: ['00C900', 2.15], Pt: ['D0D0E0', 1.36], Au: ['FFD123', 1.36],
  Pb: ['575961', 1.46], Po: ['AB5C00', 1.4], U: ['008FFF', 1.96],
}
const elem = (s: string): [string, number] => ELEMENTS[s] ?? ELEMENTS[s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()] ?? ['FF1493', 1.0]

export type Style3D = 'ballstick' | 'spacefill' | 'sticks'
export interface MoleculeData { name: string; xyz: string; style: Style3D; theta: number; phi: number; size: number; labels: boolean; legend: boolean; color: string }
export interface CrystalData { structure: string; a: number; style: Style3D; bonds: boolean; theta: number; phi: number; size: number; labels: boolean; legend: boolean; color: string }

// ------------------------------------------------------------ molecules

// Ring of n points of radius r in the xy plane.
const ring = (n: number, r: number, el: string, z = 0) => Array.from({ length: n }, (_, i) => `${el} ${(r * Math.cos(2 * Math.PI * i / n)).toFixed(3)} ${(r * Math.sin(2 * Math.PI * i / n)).toFixed(3)} ${z}`)

export const MOLECULES: [string, string][] = [
  ['Water', 'O 0 0 0\nH 0.757 0.586 0\nH -0.757 0.586 0'],
  ['Carbon dioxide', 'C 0 0 0\nO 1.16 0 0\nO -1.16 0 0'],
  ['Ammonia', 'N 0 0 0\nH 0.94 0 -0.38\nH -0.47 0.814 -0.38\nH -0.47 -0.814 -0.38'],
  ['Methane', 'C 0 0 0\nH 0.629 0.629 0.629\nH -0.629 -0.629 0.629\nH -0.629 0.629 -0.629\nH 0.629 -0.629 -0.629'],
  ['Ethylene', 'C 0.667 0 0\nC -0.667 0 0\nH 1.23 0.92 0\nH 1.23 -0.92 0\nH -1.23 0.92 0\nH -1.23 -0.92 0'],
  ['Acetylene', 'C 0.60 0 0\nC -0.60 0 0\nH 1.66 0 0\nH -1.66 0 0'],
  ['Methanol', 'C -0.75 0 0\nO 0.68 0 0\nH 1.0 0.9 0\nH -1.10 -1.03 0\nH -1.10 0.51 0.89\nH -1.10 0.51 -0.89'],
  ['Ethanol', 'C -1.17 -0.40 0\nC 0.17 0.35 0\nO 1.21 -0.60 0\nH 2.03 -0.10 0\nH -1.99 0.32 0\nH -1.25 -1.03 0.89\nH -1.25 -1.03 -0.89\nH 0.24 0.99 0.89\nH 0.24 0.99 -0.89'],
  ['Benzene', [...ring(6, 1.39, 'C'), ...ring(6, 2.47, 'H')].join('\n')],
  ['Sulfur hexafluoride', 'S 0 0 0\nF 1.56 0 0\nF -1.56 0 0\nF 0 1.56 0\nF 0 -1.56 0\nF 0 0 1.56\nF 0 0 -1.56'],
  ['Phosphorus pentachloride', ['P 0 0 0', 'Cl 0 0 2.14', 'Cl 0 0 -2.14', ...ring(3, 2.02, 'Cl')].join('\n')],
  ['Hydrogen peroxide', 'O 0.73 0 0\nO -0.73 0 0\nH 0.97 0.90 0.30\nH -0.97 -0.30 0.90'],
]

export interface Atom { el: string; p: V3 }

export function parseXyz(src: string): Atom[] {
  const out: Atom[] = []
  for (const line of src.split('\n')) {
    const m = /^\s*([A-Za-z]{1,2})\s+(-?[\d.]+(?:e-?\d+)?)\s+(-?[\d.]+(?:e-?\d+)?)\s+(-?[\d.]+(?:e-?\d+)?)/.exec(line)
    if (m) out.push({ el: m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase(), p: [Number(m[2]), Number(m[3]), Number(m[4])] })
  }
  return out
}

// Bonds: atoms closer than their covalent radii together (+20 %).
export function bondsOf(atoms: Atom[]): [number, number][] {
  const out: [number, number][] = []
  for (let i = 0; i < atoms.length; i++) for (let j = i + 1; j < atoms.length; j++) {
    const d = dist(atoms[i].p, atoms[j].p)
    if (d > 0.4 && d < (elem(atoms[i].el)[1] + elem(atoms[j].el)[1]) * 1.2) out.push([i, j])
  }
  return out
}
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

// ------------------------------------------------------------ crystals

// [name, lattice ('cubic' | 'hex'), atoms as element and fractional
// coordinates of the conventional cell, a (Å), bonds shown by default].
export const CRYSTALS: [string, 'cubic' | 'hex', [string, V3][], number, boolean][] = [
  ['Simple cubic (Po)', 'cubic', [['Po', [0, 0, 0]]], 3.35, false],
  ['Body-centred cubic (Fe)', 'cubic', [['Fe', [0, 0, 0]], ['Fe', [0.5, 0.5, 0.5]]], 2.87, false],
  ['Face-centred cubic (Cu)', 'cubic', [['Cu', [0, 0, 0]], ['Cu', [0.5, 0.5, 0]], ['Cu', [0.5, 0, 0.5]], ['Cu', [0, 0.5, 0.5]]], 3.61, false],
  ['Rock salt (NaCl)', 'cubic', [['Na', [0, 0, 0]], ['Na', [0.5, 0.5, 0]], ['Na', [0.5, 0, 0.5]], ['Na', [0, 0.5, 0.5]],
    ['Cl', [0.5, 0, 0]], ['Cl', [0, 0.5, 0]], ['Cl', [0, 0, 0.5]], ['Cl', [0.5, 0.5, 0.5]]], 5.64, true],
  ['Caesium chloride (CsCl)', 'cubic', [['Cs', [0, 0, 0]], ['Cl', [0.5, 0.5, 0.5]]], 4.12, true],
  ['Diamond (C, Si)', 'cubic', [['C', [0, 0, 0]], ['C', [0.5, 0.5, 0]], ['C', [0.5, 0, 0.5]], ['C', [0, 0.5, 0.5]],
    ['C', [0.25, 0.25, 0.25]], ['C', [0.75, 0.75, 0.25]], ['C', [0.75, 0.25, 0.75]], ['C', [0.25, 0.75, 0.75]]], 3.57, true],
  ['Zinc blende (ZnS)', 'cubic', [['Zn', [0, 0, 0]], ['Zn', [0.5, 0.5, 0]], ['Zn', [0.5, 0, 0.5]], ['Zn', [0, 0.5, 0.5]],
    ['S', [0.25, 0.25, 0.25]], ['S', [0.75, 0.75, 0.25]], ['S', [0.75, 0.25, 0.75]], ['S', [0.25, 0.75, 0.75]]], 5.41, true],
  ['Fluorite (CaF₂)', 'cubic', [['Ca', [0, 0, 0]], ['Ca', [0.5, 0.5, 0]], ['Ca', [0.5, 0, 0.5]], ['Ca', [0, 0.5, 0.5]],
    ...[0.25, 0.75].flatMap(x => [0.25, 0.75].flatMap(y => [0.25, 0.75].map(z => ['F', [x, y, z]] as [string, V3])))], 5.46, true],
  ['Perovskite (CaTiO₃)', 'cubic', [['Ca', [0, 0, 0]], ['Ti', [0.5, 0.5, 0.5]], ['O', [0.5, 0.5, 0]], ['O', [0.5, 0, 0.5]], ['O', [0, 0.5, 0.5]]], 3.84, true],
  ['Hexagonal close-packed (Mg)', 'hex', [['Mg', [0, 0, 0]], ['Mg', [1 / 3, 2 / 3, 0.5]]], 3.21, false],
]

const crystalOf = (name: string) => CRYSTALS.find(c => c[0] === name) ?? CRYSTALS[3]

// The cell's atoms in Å, the copies on its faces, edges and corners
// included (a corner atom shows at all eight corners), and its edges.
export function crystalAtoms(d: CrystalData): { atoms: Atom[]; edges: [V3, V3][] } {
  const [, lattice, basis] = crystalOf(d.structure)
  const a = Number(d.a) > 0 ? Number(d.a) : crystalOf(d.structure)[3]
  const c = lattice === 'hex' ? a * 1.624 : a
  // Fractional to Cartesian: cubic, or hexagonal (a, a at 120°, c).
  const cart = (f: V3): V3 => lattice === 'hex' ? [a * (f[0] - f[1] / 2), a * f[1] * Math.sqrt(3) / 2, c * f[2]] : [a * f[0], a * f[1], a * f[2]]
  const atoms: Atom[] = []
  const seen = new Set<string>()
  const add = (el: string, f: V3) => {
    const k = f.map(x => x.toFixed(3)).join(',') + el
    if (seen.has(k)) return
    seen.add(k)
    atoms.push({ el, p: cart(f) })
  }
  if (lattice === 'hex') {
    // The hexagonal prism: three cells round the c axis, the hexagons'
    // corners and centres top and bottom, three atoms in the middle layer.
    const H = (x: number, y: number): V3 => [x, y, 0]
    const corners = [H(1, 0), H(1, 1), H(0, 1), H(-1, 0), H(-1, -1), H(0, -1)]
    for (const z of [0, 1]) { add(basis[0][0], [0, 0, z]); for (const p of corners) add(basis[0][0], [p[0], p[1], z]) }
    for (const f of [[1 / 3, 2 / 3], [1 / 3, -1 / 3], [-2 / 3, -1 / 3]] as [number, number][]) add(basis[1][0], [f[0], f[1], 0.5])
    const edges: [V3, V3][] = []
    for (let i = 0; i < 6; i++) {
      const p = corners[i], q = corners[(i + 1) % 6]
      edges.push([cart([p[0], p[1], 0]), cart([q[0], q[1], 0])], [cart([p[0], p[1], 1]), cart([q[0], q[1], 1])], [cart([p[0], p[1], 0]), cart([p[0], p[1], 1])])
    }
    return { atoms, edges }
  }
  for (const [el, f] of basis) {
    const opts = f.map(x => (Math.abs(x) < 1e-6 ? [0, 1] : [x]))
    for (const x of opts[0]) for (const y of opts[1]) for (const z of opts[2]) add(el, [x, y, z])
  }
  const E: [V3, V3][] = []
  const k = [0, 1]
  for (const y of k) for (const z of k) E.push([cart([0, y, z]), cart([1, y, z])])
  for (const x of k) for (const z of k) E.push([cart([x, 0, z]), cart([x, 1, z])])
  for (const x of k) for (const y of k) E.push([cart([x, y, 0]), cart([x, y, 1])])
  return { atoms, edges: E }
}

// Bonds in a crystal: each atom to its nearest neighbours of another
// element (NaCl, ZnS...), or of its own when there is one element (diamond).
function crystalBonds(atoms: Atom[]): [number, number][] {
  const one = new Set(atoms.map(x => x.el)).size === 1
  let min = Infinity
  for (let i = 0; i < atoms.length; i++) for (let j = i + 1; j < atoms.length; j++) {
    if (!one && atoms[i].el === atoms[j].el) continue
    min = Math.min(min, dist(atoms[i].p, atoms[j].p))
  }
  const out: [number, number][] = []
  for (let i = 0; i < atoms.length; i++) for (let j = i + 1; j < atoms.length; j++) {
    if (!one && atoms[i].el === atoms[j].el) continue
    if (dist(atoms[i].p, atoms[j].p) < min * 1.05) out.push([i, j])
  }
  return out
}

// ------------------------------------------------------------ drawing

function project(theta: number, phi: number) {
  const t = theta * Math.PI / 180, p = phi * Math.PI / 180
  const ex: V3 = [Math.cos(p), Math.sin(p), 0], ey: V3 = [-Math.cos(t) * Math.sin(p), Math.cos(t) * Math.cos(p), Math.sin(t)]
  const view: V3 = [Math.sin(p) * Math.sin(t), -Math.cos(p) * Math.sin(t), Math.cos(t)]
  const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  return { P: (v: V3): [number, number] => [dot(v, ex), dot(v, ey)], depth: (v: V3) => dot(v, view) }
}

const mix = (hexc: string, w: number, to = 'FFFFFF') => {
  const a = parseInt(hexc, 16), b = parseInt(to, 16)
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - w) + ((b >> s) & 255) * w)
  return [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('').toUpperCase()
}

// Atom radius drawn (Å) for a style.
const drawnRadius = (el: string, style: Style3D) => {
  const r = elem(el)[1]
  return style === 'spacefill' ? r * 1.35 + 0.35 : style === 'sticks' ? 0.12 : r * 0.38 + 0.12
}

function scene(atoms: Atom[], bonds: [number, number][], edges: [V3, V3][], o: { style: Style3D; theta: number; phi: number; size: number; labels: boolean; legend: boolean }): Drawing {
  const { P, depth } = project(Number(o.theta) || 0, Number(o.phi) || 0)
  if (!atoms.length) return { w: 4, h: 1, shapes: [{ t: 'text', x: 2, y: 0.5, s: 'No atoms: element x y z, a line each', size: 8, color: '888888' }] }
  // Centre the structure on its middle.
  const mid: V3 = [0, 1, 2].map(k => atoms.reduce((s, a) => s + a.p[k], 0) / atoms.length) as V3
  const rel = (v: V3): V3 => [v[0] - mid[0], v[1] - mid[1], v[2] - mid[2]]
  const pts = atoms.map(a => P(rel(a.p)))
  const rad = atoms.map(a => drawnRadius(a.el, o.style))
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  pts.forEach(([x, y], i) => { x0 = Math.min(x0, x - rad[i]); x1 = Math.max(x1, x + rad[i]); y0 = Math.min(y0, y - rad[i]); y1 = Math.max(y1, y + rad[i]) })
  for (const [a, b] of edges) for (const v of [a, b]) { const [x, y] = P(rel(v)); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  const W = Math.max(2, Math.min(16, Number(o.size) || 7))
  const s = W / Math.max(1e-6, x1 - x0, (y1 - y0) * 0.9)
  const legendH = o.legend ? 0.8 : 0
  const X = (x: number) => (x - x0) * s, Y = (y: number) => (y - y0) * s + legendH
  // Everything back to front: cell edges, sticks (at their middle's depth), atoms.
  type Item = { z: number; shapes: Shape[] }
  const items: Item[] = []
  const pt = 28.35
  for (const [a, b] of edges) {
    const [ax, ay] = P(rel(a)), [bx, by] = P(rel(b))
    items.push({ z: Math.min(depth(rel(a)), depth(rel(b))) - 100, shapes: [{ t: 'line', pts: [[X(ax), Y(ay)], [X(bx), Y(by)]], stroke: '777777', lw: 0.6 }] })
  }
  const stick = (o.style === 'sticks' ? 0.12 : 0.09) * s * pt * 2
  for (const [i, j] of bonds) {
    if (o.style === 'spacefill') break
    const z = (depth(rel(atoms[i].p)) + depth(rel(atoms[j].p))) / 2
    const [ax, ay] = pts[i], [bx, by] = pts[j]
    const mx = (ax + bx) / 2, my = (ay + by) / 2
    // Each half in its atom's colour, as chemistry programs draw them.
    const half = (x: number, y: number, el: string): Shape[] => [
      { t: 'line', pts: [[X(x), Y(y)], [X(mx), Y(my)]], stroke: mix(elem(el)[0], 0.45, '000000'), lw: stick + 0.8 },
      { t: 'line', pts: [[X(x), Y(y)], [X(mx), Y(my)]], stroke: elem(el)[0] === 'FFFFFF' ? 'E8E8E8' : elem(el)[0], lw: stick }]
    items.push({ z, shapes: [...half(ax, ay, atoms[i].el), ...half(bx, by, atoms[j].el)] })
  }
  atoms.forEach((a, i) => {
    const [c] = elem(a.el)
    const x = X(pts[i][0]), y = Y(pts[i][1]), r = rad[i] * s
    const shapes: Shape[] = [{ t: 'circle', x, y, r, fill: c, stroke: mix(c, 0.55, '000000'), lw: 0.5 },
      // The light on it: a paler disc up and left, a white glint.
      { t: 'circle', x: x - r * 0.25, y: y + r * 0.25, r: r * 0.55, fill: mix(c, 0.35) },
      { t: 'circle', x: x - r * 0.38, y: y + r * 0.38, r: r * 0.2, fill: mix(c, 0.8) }]
    if (o.labels && r > 0.12) shapes.push({ t: 'text', x, y, s: a.el, size: Math.max(5, Math.min(10, r * 14)), bold: true, color: ['FFFFFF', 'FFC832', 'F0C8A0', '90E050', '1FF01F', 'D9FFFF', '8AFF00', '3DFF00', 'FFD123', 'C0C0C0', 'BFC2C7'].includes(c) ? '222222' : 'FFFFFF' })
    items.push({ z: depth(rel(a.p)), shapes })
  })
  items.sort((p, q) => p.z - q.z)
  const shapes = items.flatMap(it => it.shapes)
  if (o.legend) {
    const els = [...new Set(atoms.map(a => a.el))]
    let x = 0.2
    for (const el of els) {
      const c = elem(el)[0]
      shapes.push({ t: 'circle', x: x + 0.18, y: 0.35, r: 0.16, fill: c, stroke: mix(c, 0.55, '000000'), lw: 0.4 },
        { t: 'text', x: x + 0.45, y: 0.35, s: el, size: 8, color: '333333', anchor: 'west' })
      x += 0.55 + el.length * 0.18 + 0.4
    }
  }
  return { w: W, h: (y1 - y0) * s + legendH, shapes }
}

export function moleculeAtoms(d: MoleculeData): Atom[] {
  return parseXyz(d.xyz)
}

export function moleculeDrawing(d: MoleculeData): Drawing {
  const atoms = moleculeAtoms(d)
  return scene(atoms, bondsOf(atoms), [], d)
}

export function crystalDrawing(d: CrystalData): Drawing {
  const { atoms, edges } = crystalAtoms(d)
  return scene(atoms, d.bonds ? crystalBonds(atoms) : [], edges, d)
}

export const MOLECULE_DEFAULT: MoleculeData = { name: 'Ethanol', xyz: MOLECULES.find(m => m[0] === 'Ethanol')![1], style: 'ballstick', theta: 65, phi: 20, size: 6, labels: false, legend: true, color: '1F6FB5' }
export const CRYSTAL_DEFAULT: CrystalData = { structure: 'Rock salt (NaCl)', a: 5.64, style: 'ballstick', bonds: true, theta: 70, phi: 25, size: 6, labels: false, legend: true, color: '1F6FB5' }
