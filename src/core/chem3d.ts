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

export type Style3D = 'ballstick' | 'spacefill' | 'sticks' | 'wireframe'
export interface MoleculeData { name: string; xyz: string; style: Style3D; theta: number; phi: number; size: number; labels: boolean; legend: boolean; color: string; mono?: boolean }
export interface CrystalData { structure: string; a: number; cif?: string; miller?: string; style: Style3D; bonds: boolean; theta: number; phi: number; size: number; labels: boolean; legend: boolean; color: string; mono?: boolean }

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

// A MOL / SDF file (V2000, as PubChem gives) to XYZ lines: the counts line
// (the fourth) gives the number of atoms, each atom line x y z element.
// Only the first record of the file is read; '' when there is none.
export function sdfToXyz(sdf: string): string {
  const lines = sdf.split(/\r?\n/)
  const counts = lines.findIndex((l, i) => i >= 3 && /V2000/.test(l))
  const at = counts >= 0 ? counts : 3
  const n = parseInt((lines[at] ?? '').slice(0, 3), 10)
  if (!(n > 0)) return ''
  const out: string[] = []
  for (const l of lines.slice(at + 1, at + 1 + n)) {
    const p = l.trim().split(/\s+/)
    if (p.length < 4 || !p.slice(0, 3).every(x => Number.isFinite(Number(x)))) return ''
    out.push(`${p[3]} ${Number(p[0])} ${Number(p[1])} ${Number(p[2])}`)
  }
  return out.join('\n')
}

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

// Symmetry operations ("x, y+1/2, -z" ...) to functions of the fractional
// coordinates; terms like 1/2, -x, +3/4 and 2x are read.
export function symop(op: string): (f: V3) => V3 {
  const parts = op.replace(/['"\s]/g, '').toLowerCase().split(',')
  const terms = parts.map(p => (p.match(/[+-]?[^+-]+/g) ?? []).map(t => {
    const m = /^([+-]?)([\d.]*(?:\/[\d.]+)?)\*?([xyz]?)$/.exec(t)
    if (!m) return { k: -1, v: 0 }
    const sign = m[1] === '-' ? -1 : 1
    let v = 1
    if (m[2]) { const [n, d] = m[2].split('/'); v = Number(n) / (d ? Number(d) : 1) }
    return { k: m[3] ? 'xyz'.indexOf(m[3]) : -1, v: sign * v }
  }))
  return f => [0, 1, 2].map(i => (terms[i] ?? []).reduce((s, t) => s + (t.k < 0 ? t.v : t.v * f[t.k]), 0)) as V3
}

// All the atoms of a cell from its unique sites and symmetry operations,
// wrapped into [0, 1) and without duplicates.
export function symGen(sites: [string, V3][], ops: string[]): [string, V3][] {
  const out: [string, V3][] = []
  const seen = new Set<string>()
  const wrap = (x: number) => { const w = x - Math.floor(x); return w > 1 - 1e-4 ? 0 : w }
  for (const op of ops.length ? ops : ['x,y,z']) {
    const g = symop(op)
    for (const [el, f] of sites) {
      const p = g(f).map(wrap) as V3
      const k = el + p.map(x => x.toFixed(3)).join(',')
      if (seen.has(k)) continue
      seen.add(k); out.push([el, p])
    }
  }
  return out
}

// Spinel (Fd-3m, origin at the centre of symmetry): Mg on 8a, Al on 16d,
// O on 32e (u = 0.2624), each with the four face-centring translations.
const FC: V3[] = [[0, 0, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0]]
const fcAll = (el: string, ps: V3[]): [string, V3][] => symGen(ps.map(p => [el, p] as [string, V3]), FC.map(t => `x+${t[0]},y+${t[1]},z+${t[2]}`))
const U = 0.2624
const SPINEL: [string, V3][] = [...fcAll('Mg', [[1 / 8, 1 / 8, 1 / 8], [7 / 8, 3 / 8, 3 / 8]]),
  ...fcAll('Al', [[0.5, 0.5, 0.5], [0.25, 0.75, 0], [0.75, 0, 0.25], [0, 0.25, 0.75]]),
  ...fcAll('O', [[U, U, U], [0.75 - U, 0.25 - U, U + 0.5], [0.25 - U, U + 0.5, 0.75 - U], [U + 0.5, 0.75 - U, 0.25 - U],
    [U + 0.75, U + 0.25, 0.5 - U], [-U, -U, -U], [U + 0.25, 0.5 - U, U + 0.75], [0.5 - U, U + 0.75, U + 0.25]])]
// Anatase: Ti in a body-centred tetragonal net, an O above and below each along c.
const ANATASE_TI: V3[] = [[0, 0, 0], [0, 0.5, 0.25], [0.5, 0.5, 0.5], [0.5, 0, 0.75]]
const ANATASE: [string, V3][] = symGen([...ANATASE_TI.map(p => ['Ti', p] as [string, V3]),
  ...ANATASE_TI.flatMap(p => [-0.2081, 0.2081].map(dz => ['O', [p[0], p[1], p[2] + dz]] as [string, V3]))], [])

// [name, lattice, atoms as element and fractional coordinates of the
// conventional cell, a (Å), bonds shown by default, c/a when it is not 1].
// 'hex' draws the hexagonal prism (three cells round the c axis); 'hexcell'
// one hexagonal cell (a = b, 120° between them), as VESTA draws it.
export type Lattice = 'cubic' | 'hex' | 'hexcell' | 'tetragonal'
export const CRYSTALS: [string, Lattice, [string, V3][], number, boolean, number?][] = [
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
  ['Wurtzite (ZnO)', 'hexcell', [['Zn', [0, 0, 0]], ['Zn', [1 / 3, 2 / 3, 0.5]], ['O', [0, 0, 0.382]], ['O', [1 / 3, 2 / 3, 0.882]]], 3.25, true, 1.602],
  ['Graphite (C)', 'hexcell', [['C', [0, 0, 0.25]], ['C', [0, 0, 0.75]], ['C', [1 / 3, 2 / 3, 0.25]], ['C', [2 / 3, 1 / 3, 0.75]]], 2.46, true, 2.725],
  ['Nickel arsenide (NiAs)', 'hexcell', [['Ni', [0, 0, 0]], ['Ni', [0, 0, 0.5]], ['As', [1 / 3, 2 / 3, 0.25]], ['As', [2 / 3, 1 / 3, 0.75]]], 3.62, true, 1.392],
  ['Rutile (TiO₂)', 'tetragonal', [['Ti', [0, 0, 0]], ['Ti', [0.5, 0.5, 0.5]], ['O', [0.305, 0.305, 0]], ['O', [0.695, 0.695, 0]],
    ['O', [0.805, 0.195, 0.5]], ['O', [0.195, 0.805, 0.5]]], 4.59, true, 0.644],
  ['Anatase (TiO₂)', 'tetragonal', ANATASE, 3.78, true, 2.514],
  ['Spinel (MgAl₂O₄)', 'cubic', SPINEL, 8.08, true],
  ['Antifluorite (Li₂O)', 'cubic', [['O', [0, 0, 0]], ['O', [0.5, 0.5, 0]], ['O', [0.5, 0, 0.5]], ['O', [0, 0.5, 0.5]],
    ...[0.25, 0.75].flatMap(x => [0.25, 0.75].flatMap(y => [0.25, 0.75].map(z => ['Li', [x, y, z]] as [string, V3])))], 4.61, true],
  ['Cristobalite (SiO₂)', 'cubic', [...['0 0 0', '0.5 0.5 0', '0.5 0 0.5', '0 0.5 0.5', '0.25 0.25 0.25', '0.75 0.75 0.25', '0.75 0.25 0.75', '0.25 0.75 0.75']
    .map(t => ['Si', t.split(' ').map(Number)] as [string, V3]),
    ...[[0.125, 0.125, 0.125], [0.375, 0.375, 0.125], [0.375, 0.125, 0.375], [0.125, 0.375, 0.375], [0.625, 0.625, 0.125], [0.875, 0.875, 0.125], [0.875, 0.625, 0.375], [0.625, 0.875, 0.375],
      [0.625, 0.125, 0.625], [0.875, 0.375, 0.625], [0.875, 0.125, 0.875], [0.625, 0.375, 0.875], [0.125, 0.625, 0.625], [0.375, 0.875, 0.625], [0.375, 0.625, 0.875], [0.125, 0.875, 0.875]]
      .map(f => ['O', f] as [string, V3])], 7.16, true],
]

const crystalOf = (name: string) => CRYSTALS.find(c => c[0] === name) ?? CRYSTALS[3]

export interface Cell { a: number; b: number; c: number; alpha: number; beta: number; gamma: number }

// Fractional to Cartesian for any cell: a along x, b in the xy plane at
// gamma from a, c at alpha from b and beta from a.
export function cellMatrix(L: Cell): (f: V3) => V3 {
  const r = Math.PI / 180
  const ca = Math.cos(L.alpha * r), cb = Math.cos(L.beta * r), cg = Math.cos(L.gamma * r), sg = Math.sin(L.gamma * r)
  const cx = cb, cy = (ca - cb * cg) / sg, cz = Math.sqrt(Math.max(0, 1 - cx * cx - cy * cy))
  const A: V3 = [L.a, 0, 0], B: V3 = [L.b * cg, L.b * sg, 0], C: V3 = [L.c * cx, L.c * cy, L.c * cz]
  const near = (x: number) => (Math.abs(x) < 1e-9 ? 0 : x)
  return f => [0, 1, 2].map(k => near(A[k] * f[0] + B[k] * f[1] + C[k] * f[2])) as V3
}

// ---- CIF

// A CIF file's cell, its atom sites (element, fractional x y z) and its
// symmetry operations. Uncertainties such as 5.640(2) are dropped.
export function parseCif(src: string): { cell: Cell; sites: [string, V3][]; ops: string[] } {
  const num = (s: string | undefined) => (s === undefined ? NaN : parseFloat(s.replace(/\(.*\)/, '')))
  const lines = src.split(/\r?\n/)
  const tokens = (l: string) => l.match(/'[^']*'|"[^"]*"|\S+/g)?.map(t => t.replace(/^['"]|['"]$/g, '')) ?? []
  const tags = new Map<string, string>()
  const loops: { heads: string[]; rows: string[][] }[] = []
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim()
    if (!l || l.startsWith('#')) continue
    if (/^loop_/i.test(l)) {
      const heads: string[] = []
      while (i + 1 < lines.length && lines[i + 1].trim().startsWith('_')) heads.push(lines[++i].trim().split(/\s+/)[0].toLowerCase())
      const vals: string[] = []
      while (i + 1 < lines.length) {
        const n = lines[i + 1].trim()
        if (/^(loop_|_|data_)/i.test(n)) break
        i++
        if (!n || n.startsWith('#') || n.startsWith(';')) continue
        vals.push(...tokens(n))
      }
      const rows: string[][] = []
      for (let k = 0; k + heads.length <= vals.length; k += heads.length) rows.push(vals.slice(k, k + heads.length))
      loops.push({ heads, rows })
    } else if (l.startsWith('_')) {
      const t = tokens(l)
      let v = t[1]
      if (v === undefined && i + 1 < lines.length && !lines[i + 1].trim().startsWith('_')) v = tokens(lines[++i])[0]
      tags.set(t[0].toLowerCase(), v ?? '')
    }
  }
  const g = (k: string, d: number) => { const v = num(tags.get(k)); return Number.isFinite(v) ? v : d }
  const a = g('_cell_length_a', 1)
  const cell: Cell = { a, b: g('_cell_length_b', a), c: g('_cell_length_c', a), alpha: g('_cell_angle_alpha', 90), beta: g('_cell_angle_beta', 90), gamma: g('_cell_angle_gamma', 90) }
  const sites: [string, V3][] = []
  const ops: string[] = []
  for (const L of loops) {
    const ix = (k: string) => L.heads.indexOf(k)
    const fx = ix('_atom_site_fract_x')
    if (fx >= 0) {
      const sym = ix('_atom_site_type_symbol'), lab = ix('_atom_site_label'), fy = ix('_atom_site_fract_y'), fz = ix('_atom_site_fract_z')
      for (const r of L.rows) {
        const m = /^([A-Z][a-z]?)/.exec(sym >= 0 ? r[sym] : r[lab] ?? '') ?? /^([a-zA-Z]{1,2})/.exec(r[lab] ?? '')
        const f: V3 = [num(r[fx]), num(r[fy]), num(r[fz])]
        if (m && f.every(Number.isFinite)) sites.push([m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase(), f])
      }
    }
    const op = [ix('_symmetry_equiv_pos_as_xyz'), ix('_space_group_symop_operation_xyz')].find(k => k >= 0)
    if (op !== undefined) for (const r of L.rows) ops.push(r[op])
  }
  return { cell, sites, ops }
}

// ---- Miller planes

// The polygon where the plane h x + k y + l z = 1 (fractional) cuts the
// cell, in fractional coordinates, or [] when it misses it or is "0 0 0".
export function millerPolygon(hkl: string): V3[] {
  const n = hkl.trim().split(/[\s,]+/).map(Number)
  if (n.length !== 3 || !n.every(Number.isFinite) || n.every(x => x === 0)) return []
  const pts: V3[] = []
  const push = (p: V3) => { if (!pts.some(q => dist(p, q) < 1e-6)) pts.push(p) }
  const f = (p: V3) => n[0] * p[0] + n[1] * p[1] + n[2] * p[2] - 1
  for (const [P, Q] of cellEdges()) {
    const fp = f(P), fq = f(Q)
    if (Math.abs(fp) < 1e-9) push(P)
    if (Math.abs(fq) < 1e-9) push(Q)
    if (fp * fq < 0) { const t = fp / (fp - fq); push([0, 1, 2].map(k => P[k] + t * (Q[k] - P[k])) as V3) }
  }
  if (pts.length < 3) return []
  // Order round the centre, in a frame of the plane.
  const c = [0, 1, 2].map(k => pts.reduce((s, p) => s + p[k], 0) / pts.length) as V3
  const u = sub(pts[0], c)
  const w = cross(n as V3, u)
  return pts.sort((p, q) => Math.atan2(dot3(sub(p, c), w), dot3(sub(p, c), u)) - Math.atan2(dot3(sub(q, c), w), dot3(sub(q, c), u)))
}
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot3 = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

// The 12 edges of the cell, in fractional coordinates.
function cellEdges(): [V3, V3][] {
  const E: [V3, V3][] = []
  const k = [0, 1]
  for (const y of k) for (const z of k) E.push([[0, y, z], [1, y, z]])
  for (const x of k) for (const z of k) E.push([[x, 0, z], [x, 1, z]])
  for (const x of k) for (const y of k) E.push([[x, y, 0], [x, y, 1]])
  return E
}

// The cell's atoms in Å, the copies on its faces, edges and corners
// included (a corner atom shows at all eight corners), its edges, and the
// Miller plane asked for (Cartesian polygon, empty when none). A CIF, when
// given, overrides the structure picked from the list.
export function crystalAtoms(d: CrystalData): { atoms: Atom[]; edges: [V3, V3][]; plane: V3[] } {
  let cell: Cell, basis: [string, V3][], lattice: Lattice
  const cif = d.cif?.trim() ? parseCif(d.cif) : null
  if (cif && cif.sites.length) {
    lattice = 'cubic'; cell = cif.cell; basis = symGen(cif.sites, cif.ops)
  } else {
    const [, lat, bs, a0, , ca] = crystalOf(d.structure)
    const a = Number(d.a) > 0 ? Number(d.a) : a0
    lattice = lat; basis = bs
    const hexa = lat === 'hex' || lat === 'hexcell'
    cell = { a, b: a, c: a * (ca ?? (lat === 'hex' ? 1.624 : 1)), alpha: 90, beta: 90, gamma: hexa ? 120 : 90 }
  }
  const cart = cellMatrix(cell)
  const atoms: Atom[] = []
  const seen = new Set<string>()
  const add = (el: string, f: V3) => {
    const k = f.map(x => x.toFixed(3)).join(',') + el
    if (seen.has(k)) return
    seen.add(k)
    atoms.push({ el, p: cart(f) })
  }
  const poly = d.miller?.trim() ? millerPolygon(d.miller).map(cart) : []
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
    return { atoms, edges, plane: poly }
  }
  for (const [el, f] of basis) {
    const opts = f.map(x => (Math.abs(x) < 1e-4 ? [0, 1] : [x]))
    for (const x of opts[0]) for (const y of opts[1]) for (const z of opts[2]) add(el, [x, y, z])
  }
  return { atoms, edges: cellEdges().map(([p, q]) => [cart(p), cart(q)] as [V3, V3]), plane: poly }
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

const lightness = (hex: string) => {
  const v = parseInt(hex, 16)
  return (0.299 * ((v >> 16) & 255) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255
}

// Each element's colour; in black and white, a grey of its own: the
// structure's elements, lightest colour first, spread evenly from white
// to dark grey so that no two look alike in print.
export function elementColours(atoms: Atom[], mono: boolean): (el: string) => string {
  if (!mono) return el => elem(el)[0]
  const els = [...new Set(atoms.map(a => a.el))].sort((a, b) => lightness(elem(b)[0]) - lightness(elem(a)[0]))
  const grey = new Map(els.map((el, i) => {
    const l = els.length === 1 ? 0.6 : 0.97 - (0.97 - 0.22) * (i / (els.length - 1))
    const h = Math.round(l * 255).toString(16).padStart(2, '0').toUpperCase()
    return [el, h + h + h]
  }))
  return el => grey.get(el) ?? '888888'
}

// Atom radius drawn (Å) for a style.
const drawnRadius = (el: string, style: Style3D) => {
  const r = elem(el)[1]
  return style === 'spacefill' ? r * 1.35 + 0.35 : style === 'sticks' ? 0.12 : style === 'wireframe' ? 0.06 : r * 0.38 + 0.12
}

function scene(atoms: Atom[], bonds: [number, number][], edges: [V3, V3][], o: { style: Style3D; theta: number; phi: number; size: number; labels: boolean; legend: boolean; color?: string; mono?: boolean }, plane: V3[] = []): Drawing {
  const colorOf = elementColours(atoms, !!o.mono)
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
  // The Miller plane: a pale tint of the element's colour, at its middle's
  // depth so the atoms in front of it are drawn over it.
  if (plane.length >= 3) {
    const col = o.mono ? '555555' : /^[0-9A-Fa-f]{6}$/.test(o.color ?? '') ? o.color!.toUpperCase() : '1F6FB5'
    const zc = plane.reduce((t, v) => t + depth(rel(v)), 0) / plane.length
    items.push({ z: zc, shapes: [{ t: 'poly', pts: plane.map(v => { const [x, y] = P(rel(v)); return [X(x), Y(y)] as [number, number] }), fill: mix(col, 0.72), stroke: col, lw: 0.6 }] })
  }
  const wire = o.style === 'wireframe'
  // Wireframe: thin lines, a little over a point whatever the size.
  const stick = wire ? 2 : (o.style === 'sticks' ? 0.12 : 0.09) * s * pt * 2
  // A bond's half as a lit cylinder: a dark rim, the colour, then paler
  // and narrower strokes shifted towards the light (top left), so it
  // looks round, smoothly, at any size.
  const tube = (ax: number, ay: number, bx: number, by: number, c: string): Shape[] => {
    const L = Math.hypot(bx - ax, by - ay) || 1
    let nx = -(by - ay) / L, ny = (bx - ax) / L
    if (nx - ny > 0) { nx = -nx; ny = -ny }   // the side facing up and left
    const w = stick / pt
    const layer = (k: number, off: number, col: string): Shape => ({ t: 'line', pts: [[ax + nx * w * off, ay + ny * w * off], [bx + nx * w * off, by + ny * w * off]], stroke: col, lw: stick * k })
    return [
      { t: 'line', pts: [[ax, ay], [bx, by]], stroke: mix(c, 0.6, '000000'), lw: stick + 0.5 },
      layer(1, 0, mix(c, 0.25, '000000')),
      layer(0.8, 0.06, c),
      layer(0.55, 0.12, mix(c, 0.25)),
      layer(0.32, 0.17, mix(c, 0.5)),
      layer(0.12, 0.2, mix(c, 0.8)),
    ]
  }
  for (const [i, j] of bonds) {
    if (o.style === 'spacefill') break
    const z = (depth(rel(atoms[i].p)) + depth(rel(atoms[j].p))) / 2
    const [ax, ay] = pts[i], [bx, by] = pts[j]
    const mx = (ax + bx) / 2, my = (ay + by) / 2
    // Each half in its atom's colour, as chemistry programs draw them.
    const half = (x: number, y: number, el: string): Shape[] => wire
      // Wireframe: one line per half, white atoms (H) a light grey so they show.
      ? [{ t: 'line', pts: [[X(x), Y(y)], [X(mx), Y(my)]], stroke: lightness(colorOf(el)) > 0.85 ? 'B4B4B4' : colorOf(el), lw: stick }]
      : tube(X(x), Y(y), X(mx), Y(my), colorOf(el) === 'FFFFFF' ? 'E8E8E8' : colorOf(el))
    items.push({ z, shapes: [...half(ax, ay, atoms[i].el), ...half(bx, by, atoms[j].el)] })
  }
  const bonded = new Set(bonds.flat())
  atoms.forEach((a, i) => {
    const c = colorOf(a.el)
    const x = X(pts[i][0]), y = Y(pts[i][1]), r = rad[i] * s
    // Wireframe: no spheres; an atom with no bond a small dot, the symbol
    // (when asked) in its colour on a white patch.
    if (wire) {
      const ink = lightness(c) > 0.85 ? '8C8C8C' : c
      const sh: Shape[] = []
      if (!bonded.has(i)) sh.push({ t: 'circle', x, y, r: Math.max(r, 0.05), fill: ink })
      if (o.labels) sh.push({ t: 'circle', x, y, r: 0.2, fill: 'FFFFFF' }, { t: 'text', x, y, s: a.el, size: 10, bold: true, color: lightness(ink) > 0.6 ? '555555' : ink })
      items.push({ z: depth(rel(a.p)) + 0.01, shapes: sh })
      return
    }
    // A sphere lit from the top left (smooth shading, page and PDF).
    const shapes: Shape[] = [{ t: 'circle', x, y, r, fill: c, stroke: mix(c, 0.6, '000000'), lw: 0.3, ball: true }]
    if (o.labels && r > 0.12) shapes.push({ t: 'text', x, y, s: a.el, size: Math.max(5, Math.min(10, r * 14)), bold: true, color: (o.mono ? lightness(c) > 0.55 : ['FFFFFF', 'FFC832', 'F0C8A0', '90E050', '1FF01F', 'D9FFFF', '8AFF00', '3DFF00', 'FFD123', 'C0C0C0', 'BFC2C7'].includes(c)) ? '222222' : 'FFFFFF' })
    items.push({ z: depth(rel(a.p)), shapes })
  })
  items.sort((p, q) => p.z - q.z)
  const shapes = items.flatMap(it => it.shapes)
  if (o.legend) {
    const els = [...new Set(atoms.map(a => a.el))]
    let x = 0.2
    for (const el of els) {
      const c = colorOf(el)
      shapes.push({ t: 'circle', x: x + 0.18, y: 0.35, r: 0.16, fill: c, stroke: mix(c, 0.6, '000000'), lw: 0.3, ball: true },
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
  const { atoms, edges, plane } = crystalAtoms(d)
  return scene(atoms, d.bonds ? crystalBonds(atoms) : [], edges, d, plane)
}

export const MOLECULE_DEFAULT: MoleculeData = { name: 'Ethanol', xyz: MOLECULES.find(m => m[0] === 'Ethanol')![1], style: 'ballstick', theta: 65, phi: 20, size: 6, labels: false, legend: true, color: '1F6FB5' }
export const CRYSTAL_DEFAULT: CrystalData = { structure: 'Rock salt (NaCl)', a: 5.64, style: 'ballstick', bonds: true, theta: 70, phi: 25, size: 6, labels: false, legend: true, color: '1F6FB5' }
