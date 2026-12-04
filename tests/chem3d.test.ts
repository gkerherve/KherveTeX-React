// 3D molecules and unit cells (core/chem3d.ts).
import { describe, expect, it } from 'vitest'
import { bondsOf, cellMatrix, CRYSTAL_DEFAULT, crystalAtoms, CRYSTALS, crystalDrawing, elementColours, millerPolygon, MOLECULES, moleculeDrawing, MOLECULE_DEFAULT, parseCif, parseXyz, sdfToXyz, symop } from '../src/core/chem3d.ts'
import { drawingTikz } from '../src/core/draw.ts'

describe('molecules', () => {
  it('reads XYZ (a count and comment line are skipped) and finds the bonds', () => {
    const atoms = parseXyz('3\nwater\nO 0 0 0\nH 0.757 0.586 0\nh -0.757 0.586 0')
    expect(atoms.map(a => a.el)).toEqual(['O', 'H', 'H'])
    expect(bondsOf(atoms)).toEqual([[0, 1], [0, 2]])
  })
  it('every library molecule is drawn, its bonds as expected', () => {
    const count = (name: string) => bondsOf(parseXyz(MOLECULES.find(m => m[0] === name)![1])).length
    expect(count('Methane')).toBe(4)
    expect(count('Benzene')).toBe(12)
    expect(count('Ethanol')).toBe(8)
    for (const [name, xyz] of MOLECULES) expect(moleculeDrawing({ ...MOLECULE_DEFAULT, name, xyz }).shapes.length).toBeGreaterThan(3)
  })
})

describe('unit cells', () => {
  it('puts a corner atom on all eight corners and a face atom on both faces', () => {
    const atoms = (s: string) => crystalAtoms({ ...CRYSTAL_DEFAULT, structure: s, a: 0 }).atoms
    expect(atoms('Simple cubic (Po)').length).toBe(8)
    expect(atoms('Body-centred cubic (Fe)').length).toBe(9)
    expect(atoms('Face-centred cubic (Cu)').length).toBe(14)
    expect(atoms('Rock salt (NaCl)').length).toBe(27)
    expect(crystalAtoms({ ...CRYSTAL_DEFAULT, structure: 'Simple cubic (Po)', a: 0 }).edges.length).toBe(12)
  })
  it('every structure draws, and its TikZ is written', () => {
    for (const c of CRYSTALS) {
      const d = crystalDrawing({ ...CRYSTAL_DEFAULT, structure: c[0], a: c[3], bonds: c[4] })
      expect(d.w).toBeGreaterThan(0)
      expect(drawingTikz(d)).toContain('circle (')
    }
  })
})

const WATER_SDF = `962
  -OEChem-12042607213D

  3  2  0     0  0  0  0  0  0999 V2000
    0.0000    0.0000    0.0000 O   0  0  0  0  0  0  0  0  0  0  0  0
    0.2774    0.8929    0.2544 H   0  0  0  0  0  0  0  0  0  0  0  0
    0.6068   -0.2383   -0.7169 H   0  0  0  0  0  0  0  0  0  0  0  0
  1  2  1  0  0  0  0
  1  3  1  0  0  0  0
M  END
$$$$
`

describe('PubChem SDF', () => {
  it('reads the atom block of a V2000 record into XYZ', () => {
    const xyz = sdfToXyz(WATER_SDF)
    expect(xyz).toBe('O 0 0 0\nH 0.2774 0.8929 0.2544\nH 0.6068 -0.2383 -0.7169')
    expect(bondsOf(parseXyz(xyz)).length).toBe(2)
  })
  it('gives nothing for text that is not a MOL file', () => {
    expect(sdfToXyz('Status: 404\nPUGREST.NotFound')).toBe('')
  })
})

const RUTILE_CIF = `data_rutile
_cell_length_a 4.5937(2)
_cell_length_b 4.5937
_cell_length_c 2.9587
_cell_angle_alpha 90
_cell_angle_beta 90
_cell_angle_gamma 90
_symmetry_space_group_name_H-M 'P 42/m n m'
loop_
_symmetry_equiv_pos_as_xyz
'x, y, z'
'-x, -y, z'
'-y+1/2, x+1/2, z+1/2'
'y+1/2, -x+1/2, z+1/2'
'-x+1/2, y+1/2, -z+1/2'
'x+1/2, -y+1/2, -z+1/2'
'y, x, -z'
'-y, -x, -z'
'-x, -y, -z'
'x, y, -z'
'y+1/2, -x+1/2, -z+1/2'
'-y+1/2, x+1/2, -z+1/2'
'x+1/2, -y+1/2, z+1/2'
'-x+1/2, y+1/2, z+1/2'
'-y, -x, z'
'y, x, z'
loop_
_atom_site_label
_atom_site_type_symbol
_atom_site_fract_x
_atom_site_fract_y
_atom_site_fract_z
Ti1 Ti4+ 0 0 0
O1 O2- 0.3048(3) 0.3048 0
`

describe('CIF', () => {
  it('reads the cell, the sites and the symmetry operations', () => {
    const c = parseCif(RUTILE_CIF)
    expect(c.cell).toEqual({ a: 4.5937, b: 4.5937, c: 2.9587, alpha: 90, beta: 90, gamma: 90 })
    expect(c.sites).toEqual([['Ti', [0, 0, 0]], ['O', [0.3048, 0.3048, 0]]])
    expect(c.ops.length).toBe(16)
    expect(symop('-y+1/2, x+1/2, z+1/2')([0.1, 0.2, 0.3]).map(x => +x.toFixed(6))).toEqual([0.3, 0.6, 0.8])
  })
  it('fills the cell from the symmetry: 2 Ti and 4 O, with the boundary copies', () => {
    const { atoms, edges } = crystalAtoms({ ...CRYSTAL_DEFAULT, cif: RUTILE_CIF })
    // Ti: 8 corners + body centre; O: 4 in the cell, two of them on the z faces (twice each).
    expect(atoms.filter(a => a.el === 'Ti').length).toBe(9)
    expect(atoms.filter(a => a.el === 'O').length).toBe(6)
    expect(edges.length).toBe(12)
  })
  it('turns a triclinic cell into Cartesian coordinates', () => {
    const m = cellMatrix({ a: 2, b: 3, c: 4, alpha: 80, beta: 70, gamma: 60 })
    const len = (v: number[]) => Math.hypot(...v)
    expect(len(m([1, 0, 0]))).toBeCloseTo(2); expect(len(m([0, 1, 0]))).toBeCloseTo(3); expect(len(m([0, 0, 1]))).toBeCloseTo(4)
    const ang = (u: number[], v: number[]) => Math.acos((u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / len(u) / len(v)) * 180 / Math.PI
    expect(ang(m([0, 1, 0]), m([0, 0, 1]))).toBeCloseTo(80)
    expect(ang(m([1, 0, 0]), m([0, 0, 1]))).toBeCloseTo(70)
    expect(ang(m([1, 0, 0]), m([0, 1, 0]))).toBeCloseTo(60)
  })
})

describe('new structures and Miller planes', () => {
  it('the new structures have their bond lengths', () => {
    const nearest = (s: string, a: string, b: string) => {
      const at = crystalAtoms({ ...CRYSTAL_DEFAULT, structure: s, a: 0 }).atoms
      let m = Infinity
      for (const p of at) for (const q of at) if (p.el === a && q.el === b && p !== q) m = Math.min(m, Math.hypot(p.p[0] - q.p[0], p.p[1] - q.p[1], p.p[2] - q.p[2]))
      return m
    }
    expect(nearest('Rutile (TiO₂)', 'Ti', 'O')).toBeCloseTo(1.95, 1)
    expect(nearest('Wurtzite (ZnO)', 'Zn', 'O')).toBeCloseTo(1.97, 1)
    expect(nearest('Spinel (MgAl₂O₄)', 'Mg', 'O')).toBeCloseTo(1.92, 1)
    expect(nearest('Spinel (MgAl₂O₄)', 'Al', 'O')).toBeCloseTo(1.93, 1)
    expect(nearest('Graphite (C)', 'C', 'C')).toBeCloseTo(1.42, 1)
  })
  it('cuts the cell with (1 1 1) in a triangle, (1 0 0) in a square, (1 1 0) in a rectangle', () => {
    expect(millerPolygon('1 1 1').length).toBe(3)
    expect(millerPolygon('1 0 0').length).toBe(4)
    expect(millerPolygon('2 2 0').length).toBe(4)
    expect(millerPolygon('0 0 0')).toEqual([])
    expect(millerPolygon('abc')).toEqual([])
    const d = crystalDrawing({ ...CRYSTAL_DEFAULT, miller: '1 1 1' })
    expect(d.shapes.some(s => s.t === 'poly')).toBe(true)
  })
})

describe('black and white, wireframe', () => {
  it('gives each element of the structure a grey of its own, white to dark', () => {
    const atoms = parseXyz(MOLECULE_DEFAULT.xyz)
    const grey = elementColours(atoms, true)
    const g = ['H', 'C', 'O'].map(grey)
    expect(new Set(g).size).toBe(3)
    for (const c of g) expect(c.slice(0, 2)).toBe(c.slice(2, 4))
    expect(grey('H')).toBe('F7F7F7')
    // In colour, the usual element colours.
    expect(elementColours(atoms, false)('O')).not.toBe(grey('O'))
  })

  it('draws a black-and-white molecule with no colour', () => {
    const d = moleculeDrawing({ ...MOLECULE_DEFAULT, mono: true })
    const cols = d.shapes.flatMap(s => [(s as { fill?: string }).fill, (s as { stroke?: string }).stroke]).filter(Boolean) as string[]
    for (const c of cols) expect(c.slice(0, 2) === c.slice(2, 4) && c.slice(2, 4) === c.slice(4, 6), c).toBe(true)
  })

  it('draws a wireframe as lines, no balls (but an atom with no bond)', () => {
    const d = moleculeDrawing({ ...MOLECULE_DEFAULT, style: 'wireframe', legend: false })
    expect(d.shapes.some(s => s.t === 'circle')).toBe(false)
    expect(d.shapes.filter(s => s.t === 'line').length).toBeGreaterThan(0)
    const lone = moleculeDrawing({ ...MOLECULE_DEFAULT, style: 'wireframe', xyz: 'Na 0 0 0\nCl 5 0 0' })
    expect(lone.shapes.filter(s => s.t === 'circle').length).toBe(2 + 2)
  })
})
