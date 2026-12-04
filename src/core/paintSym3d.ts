// 3D objects for the drawing editor: cube, cuboid, cylinder, cone,
// sphere, pyramid, prism, torus and more, each drawn in a three-quarter
// view with its faces shaded (the light from the top left) - flat faces
// in three tones, round ones with a gradient - so they look solid. Placed
// as a group of shapes like the other symbol libraries; Ungroup or
// Explode lets each face be recoloured.
//
// Same buildSpecs / sizeMm / REFERENCE_MM interface as the other symbol
// modules (paintSymbols.ts).

import type { SymbolBuilder, SymbolSpec } from './paintSymbols.ts'

export const NAME = 'solids3d'
export const REFERENCE_MM = 1000.0

const EDGE = '#2f3a4a'
// Light, middle and dark tones of the default blue.
const TOP = '#cfe0f5', FRONT = '#7fa8dc', SIDE = '#4a78b4'

type P = [number, number]
const poly = (points: P[], fill: string | Record<string, unknown>, extra: SymbolSpec = {}): SymbolSpec =>
  ({ shape: 'polygon', points: points as unknown as string, fill: fill as unknown as string, stroke: EDGE, width: 1.5, ...extra })
// An ellipse arc as points: centre, radii, from angle a0 to a1 (degrees,
// counter-clockwise, y down so 90 is the bottom).
function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 24): P[] {
  const out: P[] = []
  for (let i = 0; i <= n; i++) {
    const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180
    out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)])
  }
  return out
}
const lin = (c1: string, c2: string, angle = 0) => ({ kind: 'linear', c1, c2, angle })

// A box: front face, top and right side, the depth going up and right.
function box(w: number, h: number, fw: number, fh: number): SymbolSpec[] {
  const dx = w - fw, dy = h - fh
  const f: P[] = [[0, dy], [fw, dy], [fw, h], [0, h]]
  const top: P[] = [[0, dy], [dx, 0], [w, 0], [fw, dy]]
  const side: P[] = [[fw, dy], [w, 0], [w, fh], [fw, h]]
  return [poly(f, FRONT), poly(top, TOP), poly(side, SIDE)]
}

export const buildCube: SymbolBuilder = (w, h) => box(w, h, w * 0.72, h * 0.72)
export const buildCuboid: SymbolBuilder = (w, h) => box(w, h, w * 0.78, h * 0.68)

export function buildCylinder(w: number, h: number): SymbolSpec[] {
  const rx = w / 2, ry = h * 0.12, cx = w / 2, top = ry, bot = h - ry
  // The side: down the left, round the front of the base, up the right.
  const body: P[] = [[0, top], ...arc(cx, bot, rx, ry, 180, 0), [w, top]]
  return [poly(body, lin(SIDE, TOP, 0)), { shape: 'ellipse', x: 0, y: 0, w, h: ry * 2, fill: TOP, stroke: EDGE, width: 1.5 }]
}

export function buildCone(w: number, h: number): SymbolSpec[] {
  const rx = w / 2, ry = h * 0.12, cx = w / 2, bot = h - ry
  // The side: the apex and the front half of the base.
  const side: P[] = [[cx, 0], ...arc(cx, bot, rx, ry, 0, 180)]
  return [{ shape: 'ellipse', x: 0, y: bot - ry, w, h: ry * 2, fill: SIDE, stroke: EDGE, width: 1.5 },
    poly(side, lin(SIDE, TOP, 0))]
}

export function buildSphere(w: number, h: number): SymbolSpec[] {
  const d = Math.min(w, h)
  return [
    { shape: 'circle', x: (w - d) / 2, y: (h - d) / 2, w: d, h: d, fill: { kind: 'radial', c1: '#f4f8fd', c2: SIDE, angle: 0 } as unknown as string, stroke: EDGE, width: 1.5 },
    // The equator, faint, to read it as a ball.
    { shape: 'ellipse', x: (w - d) / 2, y: h / 2 - d * 0.12, w: d, h: d * 0.24, fill: 'none', stroke: '#6b86a8', width: 0.8 },
  ]
}

export function buildHemisphere(w: number, h: number): SymbolSpec[] {
  const rx = w / 2, ry = h * 0.16, cx = w / 2, base = h - ry
  const dome: P[] = [...arc(cx, base, rx, h - ry, 180, 360), ...arc(cx, base, rx, ry, 0, 180)]
  return [poly(dome, { kind: 'radial', c1: '#f4f8fd', c2: SIDE, angle: 0 }),
    { shape: 'ellipse', x: 0, y: base - ry, w, h: ry * 2, fill: TOP, stroke: EDGE, width: 1.5 }]
}

export function buildPyramid(w: number, h: number): SymbolSpec[] {
  // A square base seen from above the front edge, the apex over its middle.
  const apex: P = [w * 0.5, 0]
  const bl: P = [0, h * 0.86], br: P = [w * 0.7, h], fr: P = [w, h * 0.78], back: P = [w * 0.3, h * 0.66]
  return [poly([apex, bl, br], FRONT), poly([apex, br, fr], SIDE),
    { shape: 'line', x1: back[0], y1: back[1], x2: bl[0], y2: bl[1], stroke: '#a8b4c4', width: 1 },
    { shape: 'line', x1: back[0], y1: back[1], x2: fr[0], y2: fr[1], stroke: '#a8b4c4', width: 1 },
    { shape: 'line', x1: back[0], y1: back[1], x2: apex[0], y2: apex[1], stroke: '#a8b4c4', width: 1 }]
}

export function buildTetrahedron(w: number, h: number): SymbolSpec[] {
  const apex: P = [w * 0.48, 0], l: P = [0, h * 0.85], r: P = [w, h * 0.78], f: P = [w * 0.56, h]
  return [poly([apex, l, f], FRONT), poly([apex, f, r], SIDE),
    { shape: 'line', x1: l[0], y1: l[1], x2: r[0], y2: r[1], stroke: '#a8b4c4', width: 1 }]
}

export function buildPrism(w: number, h: number): SymbolSpec[] {
  // A triangular prism lying along its length.
  const d = w * 0.25, e = h * 0.25
  const front: P[] = [[0, h], [w * 0.38, e], [w * 0.75, h]]
  const back: P[] = [[d, h - e], [w * 0.38 + d, 0], [w * 0.75 + d, h - e]]
  return [poly([front[1], back[1], back[2], front[2]], SIDE), poly([front[1], front[0], back[0], back[1]], TOP), poly(front, FRONT)]
}

export function buildHexPrism(w: number, h: number): SymbolSpec[] {
  const cx = w / 2, rx = w / 2, ry = h * 0.16, top = ry, bot = h - ry
  const hex = (cy: number): P[] => [0, 60, 120, 180, 240, 300].map(a => [cx + rx * Math.cos(a * Math.PI / 180), cy + ry * Math.sin(a * Math.PI / 180)])
  const t = hex(top), b = hex(bot)
  const faces: SymbolSpec[] = []
  // The three front faces (between 0° and 180°), darker towards the right.
  for (const [i, tone] of [[0, SIDE], [1, FRONT], [2, '#9dbbe4']] as [number, string][]) faces.push(poly([t[i], t[i + 1], b[i + 1], b[i]], tone))
  return [...faces, poly(t, TOP)]
}

export function buildTorus(w: number, h: number): SymbolSpec[] {
  const cx = w / 2, cy = h / 2
  return [
    { shape: 'ellipse', x: 0, y: h * 0.18, w, h: h * 0.64, fill: { kind: 'radial', c1: '#f4f8fd', c2: SIDE, angle: 0 } as unknown as string, stroke: EDGE, width: 1.5 },
    // The hole: a smaller ellipse in the page colour, its top edge in shadow.
    { shape: 'ellipse', x: cx - w * 0.2, y: cy - h * 0.07, w: w * 0.4, h: h * 0.16, fill: '#ffffff', stroke: EDGE, width: 1.2 },
  ]
}

export function buildCubeGrid(w: number, h: number): SymbolSpec[] {
  // A 3 × 3 × 3 cube (a Rubik's or unit-cube model): the cube with its grid lines.
  const fw = w * 0.72, fh = h * 0.72, dx = w - fw, dy = h - fh
  const out = box(w, h, fw, fh)
  for (let i = 1; i < 3; i++) {
    const k = i / 3
    out.push({ shape: 'line', x1: fw * k, y1: dy, x2: fw * k, y2: h, stroke: EDGE, width: 1 },
      { shape: 'line', x1: 0, y1: dy + fh * k, x2: fw, y2: dy + fh * k, stroke: EDGE, width: 1 },
      { shape: 'line', x1: fw * k, y1: dy, x2: fw * k + dx, y2: 0, stroke: EDGE, width: 1 },
      { shape: 'line', x1: dx * k, y1: dy * (1 - k), x2: fw + dx * k, y2: dy * (1 - k), stroke: EDGE, width: 1 },
      { shape: 'line', x1: fw + dx * k, y1: dy * (1 - k), x2: fw + dx * k, y2: h - dy * k, stroke: EDGE, width: 1 },
      { shape: 'line', x1: fw, y1: dy + fh * k, x2: w, y2: fh * k, stroke: EDGE, width: 1 })
  }
  return out
}

export const SIZES: Record<string, [number, number]> = {
  cube: [120, 120], cuboid: [170, 120], cube_grid: [130, 130], cylinder: [100, 150], cone: [110, 150], sphere: [130, 130],
  hemisphere: [140, 90], pyramid: [140, 140], tetrahedron: [140, 130], prism: [170, 120], hex_prism: [120, 150], torus: [170, 110],
}

export const LABELS: Record<string, string> = {
  cube: 'Cube', cuboid: 'Cuboid', cube_grid: 'Cube of small cubes', cylinder: 'Cylinder', cone: 'Cone', sphere: 'Sphere',
  hemisphere: 'Hemisphere', pyramid: 'Square pyramid', tetrahedron: 'Tetrahedron', prism: 'Triangular prism', hex_prism: 'Hexagonal prism', torus: 'Torus (ring)',
}

export const CATEGORIES: [string, string[]][] = [
  ['Flat faces', ['cube', 'cuboid', 'cube_grid', 'pyramid', 'tetrahedron', 'prism', 'hex_prism']],
  ['Round', ['cylinder', 'cone', 'sphere', 'hemisphere', 'torus']],
]

const _BUILDERS: Record<string, SymbolBuilder> = {
  cube: buildCube, cuboid: buildCuboid, cube_grid: buildCubeGrid, cylinder: buildCylinder, cone: buildCone, sphere: buildSphere,
  hemisphere: buildHemisphere, pyramid: buildPyramid, tetrahedron: buildTetrahedron, prism: buildPrism, hex_prism: buildHexPrism, torus: buildTorus,
}

export function buildSpecs(name: string, w: number, h: number): SymbolSpec[] {
  if (!Object.hasOwn(_BUILDERS, name)) throw new Error(`KeyError: '${name}'`)
  return _BUILDERS[name](w, h)
}

export function sizeMm(name: string): [number, number] {
  if (!Object.hasOwn(SIZES, name)) throw new Error(`KeyError: '${name}'`)
  return SIZES[name]
}
