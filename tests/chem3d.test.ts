// 3D molecules and unit cells (core/chem3d.ts).
import { describe, expect, it } from 'vitest'
import { bondsOf, CRYSTAL_DEFAULT, crystalAtoms, CRYSTALS, crystalDrawing, MOLECULES, moleculeDrawing, MOLECULE_DEFAULT, parseXyz } from '../src/core/chem3d.ts'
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
