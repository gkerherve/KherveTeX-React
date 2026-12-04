// The pictures the page shows for Insert ▸ Ornament and Cute Animals,
// made by LaTeX itself so the page and the PDF look the same:
//   public/ornaments/<n>.svg   pgfornament's ornament n, drawn white (the
//                              page colours it through an SVG mask)
//   public/animals/<name>.svg  a tikzlings (or tikzducks) animal
//   src/core/fancyAssets.ts    each picture's size in pt
// Needs TeX Live's latex and dvisvgm:  node scripts/make_fancy_assets.mjs
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..')
const work = mkdtempSync(join(tmpdir(), 'ktex-fancy-'))

// Kept in step with src/core/fancy.ts.
// Every design src/core/fancy.ts offers (dividers, corners, motifs).
const { ORNAMENT_DIVIDERS, ORNAMENT_CORNERS, ORNAMENT_MOTIFS } = await (async () => {
  const src = readFileSync(join(ROOT, 'src/core/fancy.ts'), 'utf8')
  const nums = (name) => [...new Set([...src.slice(src.indexOf(`export const ${name}_NAMES`)).split('\n]')[0].matchAll(/\[(\d+), '/g)].map(m => Number(m[1])))]
  return { ORNAMENT_DIVIDERS: nums('ORNAMENT_DIVIDER'), ORNAMENT_CORNERS: nums('ORNAMENT_CORNER'), ORNAMENT_MOTIFS: nums('ORNAMENT_MOTIF') }
})()
const ORNAMENTS = [...new Set([...ORNAMENT_DIVIDERS, ...ORNAMENT_CORNERS, ...ORNAMENT_MOTIFS])]
const ANIMALS = ['anteater', 'bat', 'bear', 'bee', 'bug', 'cat', 'chicken', 'coati', 'duck', 'elephant', 'hippo', 'koala', 'marmot',
  'mouse', 'owl', 'panda', 'penguin', 'pig', 'rhino', 'sheep', 'sloth', 'snowman', 'squirrel']

function svgOf(name, preamble, body) {
  const tex = `\\documentclass[dvisvgm]{standalone}\n${preamble}\n\\begin{document}\n${body}\n\\end{document}\n`
  writeFileSync(join(work, `${name}.tex`), tex)
  execFileSync('latex', ['-interaction=batchmode', `${name}.tex`], { cwd: work, stdio: 'ignore' })
  execFileSync('dvisvgm', ['--no-fonts', '--exact-bbox', '-o', `${name}.svg`, `${name}.dvi`], { cwd: work, stdio: 'ignore' })
  const svg = readFileSync(join(work, `${name}.svg`), 'utf8')
  const w = Number(/width=['"]([\d.]+)pt/.exec(svg)[1]), h = Number(/height=['"]([\d.]+)pt/.exec(svg)[1])
  return { svg, w: Math.round(w * 100) / 100, h: Math.round(h * 100) / 100 }
}

const sizes = { ornaments: {}, animals: {} }
mkdirSync(join(ROOT, 'public/ornaments'), { recursive: true })
mkdirSync(join(ROOT, 'public/animals'), { recursive: true })
for (const n of ORNAMENTS) {
  const o = svgOf(`o${n}`, '\\usepackage{pgfornament}', `\\pgfornament[width=4cm,color=white]{${n}}`)
  writeFileSync(join(ROOT, `public/ornaments/${n}.svg`), o.svg)
  sizes.ornaments[n] = [o.w, o.h]
}
for (const a of ANIMALS) {
  const o = svgOf(`a${a}`, '\\usepackage{tikzlings,tikzducks}', `\\begin{tikzpicture}\\${a}\\end{tikzpicture}`)
  writeFileSync(join(ROOT, `public/animals/${a}.svg`), o.svg)
  sizes.animals[a] = [o.w, o.h]
}
writeFileSync(join(ROOT, 'src/core/fancyAssets.ts'),
  `// Made by scripts/make_fancy_assets.mjs: the size (pt, width and height)\n// of each picture in public/ornaments and public/animals.\n`
  + `export const ORNAMENT_SIZES: Record<number, [number, number]> = ${JSON.stringify(sizes.ornaments)}\n`
  + `export const ANIMAL_SIZES: Record<string, [number, number]> = ${JSON.stringify(sizes.animals)}\n`)
console.log(`${ORNAMENTS.length} ornaments, ${ANIMALS.length} animals`)
