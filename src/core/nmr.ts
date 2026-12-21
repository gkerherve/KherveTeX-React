// NMR-active nuclei for Science ▸ NMR Nuclei: spin, natural abundance,
// magnetogyric ratio, frequency ratio and receptivity, from the IUPAC
// recommendations (R. K. Harris et al., Pure Appl. Chem. 73, 1795 (2001)),
// and the table the Science tab inserts from them. Pure: no DOM.

export interface Nucleus {
  mass: number
  symbol: string
  spin: string            // "1/2", "3/2", "1"...
  abundance: number | null  // natural abundance, %; null: not natural (³H)
  gamma: number           // magnetogyric ratio γ, 10⁷ rad s⁻¹ T⁻¹
  xi: number              // frequency ratio Ξ, % (¹H of TMS = 100)
  rH: number | null       // receptivity relative to ¹H
  rC: number | null       // receptivity relative to ¹³C
}

const N = (mass: number, symbol: string, spin: string, abundance: number | null, gamma: number, xi: number,
  rH: number | null, rC: number | null): Nucleus => ({ mass, symbol, spin, abundance, gamma, xi, rH, rC })

export const NUCLEI: Nucleus[] = [
  N(1, 'H', '1/2', 99.9885, 26.7522128, 100.000000, 1.000, 5.87e3),
  N(2, 'H', '1', 0.0115, 4.10662791, 15.350609, 1.11e-6, 6.52e-3),
  N(3, 'H', '1/2', null, 28.5349779, 106.663974, null, null),
  N(3, 'He', '1/2', 1.37e-4, -20.3801587, 76.179437, 6.06e-7, 3.56e-3),
  N(6, 'Li', '1', 7.59, 3.9371709, 14.716086, 6.45e-4, 3.79),
  N(7, 'Li', '3/2', 92.41, 10.3977013, 38.863797, 0.271, 1.59e3),
  N(9, 'Be', '3/2', 100, -3.759666, 14.051813, 1.39e-2, 81.5),
  N(10, 'B', '3', 19.9, 2.8746786, 10.743658, 3.95e-3, 23.2),
  N(11, 'B', '3/2', 80.1, 8.5847044, 32.083974, 0.132, 777),
  N(13, 'C', '1/2', 1.07, 6.728284, 25.145020, 1.70e-4, 1.00),
  N(14, 'N', '1', 99.632, 1.9337792, 7.226317, 1.00e-3, 5.90),
  N(15, 'N', '1/2', 0.368, -2.71261804, 10.136767, 3.84e-6, 2.25e-2),
  N(17, 'O', '5/2', 0.038, -3.62808, 13.556457, 1.11e-5, 6.50e-2),
  N(19, 'F', '1/2', 100, 25.18148, 94.094011, 0.834, 4.90e3),
  N(23, 'Na', '3/2', 100, 7.0808493, 26.451900, 9.27e-2, 545),
  N(25, 'Mg', '5/2', 10.00, -1.63887, 6.121635, 2.68e-4, 1.58),
  N(27, 'Al', '5/2', 100, 6.9762715, 26.056859, 0.207, 1.22e3),
  N(29, 'Si', '1/2', 4.6832, -5.3190, 19.867187, 3.68e-4, 2.16),
  N(31, 'P', '1/2', 100, 10.8394, 40.480742, 6.65e-2, 391),
  N(33, 'S', '3/2', 0.76, 2.055685, 7.676000, 1.72e-5, 0.101),
  N(35, 'Cl', '3/2', 75.78, 2.624198, 9.797909, 3.58e-3, 21.0),
  N(37, 'Cl', '3/2', 24.22, 2.184368, 8.155725, 6.59e-4, 3.87),
  N(39, 'K', '3/2', 93.2581, 1.2500608, 4.666373, 4.76e-4, 2.80),
  N(43, 'Ca', '7/2', 0.135, -1.803069, 6.730029, 8.68e-6, 5.10e-2),
  N(45, 'Sc', '7/2', 100, 6.5087973, 24.291747, 0.302, 1.78e3),
  N(47, 'Ti', '5/2', 7.44, -1.5105, 5.637534, 1.56e-4, 0.918),
  N(49, 'Ti', '7/2', 5.41, -1.51095, 5.639037, 2.05e-4, 1.20),
  N(51, 'V', '7/2', 99.750, 7.0455117, 26.302948, 0.383, 2.25e3),
  N(53, 'Cr', '3/2', 9.501, -1.5152, 5.652496, 8.63e-5, 0.507),
  N(55, 'Mn', '5/2', 100, 6.6452546, 24.789218, 0.179, 1.05e3),
  N(57, 'Fe', '1/2', 2.119, 0.8680624, 3.237778, 7.24e-7, 4.25e-3),
  N(59, 'Co', '7/2', 100, 6.332, 23.727074, 0.278, 1.64e3),
  N(61, 'Ni', '3/2', 1.1399, -2.3948, 8.936051, 4.09e-5, 0.240),
  N(63, 'Cu', '3/2', 69.17, 7.1117890, 26.515473, 6.50e-2, 382),
  N(65, 'Cu', '3/2', 30.83, 7.60435, 28.403693, 3.54e-2, 208),
  N(67, 'Zn', '5/2', 4.10, 1.676688, 6.256803, 1.18e-4, 0.692),
  N(69, 'Ga', '3/2', 60.108, 6.438855, 24.001354, 4.19e-2, 246),
  N(71, 'Ga', '3/2', 39.892, 8.181171, 30.496704, 5.71e-2, 335),
  N(73, 'Ge', '9/2', 7.73, -0.9360303, 3.488315, 1.09e-4, 0.642),
  N(77, 'Se', '1/2', 7.63, 5.1253857, 19.071513, 5.37e-4, 3.15),
  N(79, 'Br', '3/2', 50.69, 6.725616, 25.053980, 4.03e-2, 237),
  N(81, 'Br', '3/2', 49.31, 7.249776, 27.006518, 4.91e-2, 288),
  N(87, 'Rb', '3/2', 27.83, 8.786400, 32.720454, 4.93e-2, 290),
  N(89, 'Y', '1/2', 100, -1.3162791, 4.900198, 1.19e-4, 0.700),
  N(91, 'Zr', '5/2', 11.22, -2.49743, 9.296298, 1.07e-3, 6.26),
  N(93, 'Nb', '9/2', 100, 6.5674, 24.476170, 0.488, 2.87e3),
  N(95, 'Mo', '5/2', 15.92, -1.751, 6.516926, 5.21e-4, 3.06),
  N(99, 'Ru', '5/2', 12.76, -1.229, 4.605151, 1.44e-4, 0.848),
  N(103, 'Rh', '1/2', 100, -0.8468, 3.186447, 3.17e-5, 0.186),
  N(105, 'Pd', '5/2', 22.33, -1.23, 4.576100, 2.53e-4, 1.49),
  N(109, 'Ag', '1/2', 48.161, -1.2518634, 4.653533, 4.94e-5, 0.290),
  N(111, 'Cd', '1/2', 12.80, -5.6983131, 21.215480, 1.24e-3, 7.27),
  N(113, 'Cd', '1/2', 12.22, -5.9609155, 22.193175, 1.35e-3, 7.94),
  N(115, 'In', '9/2', 95.71, 5.8972, 21.912629, 0.338, 1.99e3),
  N(119, 'Sn', '1/2', 8.59, -10.0317, 37.290632, 4.53e-3, 26.6),
  N(121, 'Sb', '5/2', 57.21, 6.4435, 23.930577, 9.33e-2, 548),
  N(125, 'Te', '1/2', 7.07, -8.5108404, 31.549769, 2.28e-3, 13.4),
  N(127, 'I', '5/2', 100, 5.389573, 20.007486, 9.54e-2, 560),
  N(129, 'Xe', '1/2', 26.44, -7.452103, 27.810186, 5.72e-3, 33.6),
  N(133, 'Cs', '7/2', 100, 3.5332539, 13.116142, 4.84e-2, 284),
  N(183, 'W', '1/2', 14.31, 1.1282403, 4.166387, 1.07e-5, 6.31e-2),
  N(195, 'Pt', '1/2', 33.832, 5.8385, 21.496784, 3.51e-3, 20.7),
  N(199, 'Hg', '1/2', 16.87, 4.8457916, 17.910822, 1.00e-3, 5.89),
  N(205, 'Tl', '1/2', 70.476, 15.6921808, 57.683838, 0.142, 836),
  N(207, 'Pb', '1/2', 22.1, 5.58046, 20.920599, 2.01e-3, 11.8),
]

// The nuclei a chemist reaches for first: the default selection.
export const COMMON_NUCLEI = '1H, 2H, 13C, 15N, 17O, 19F, 23Na, 27Al, 29Si, 31P, 77Se, 119Sn, 195Pt'

export const nucleusName = (n: Nucleus): string => `${n.mass}${n.symbol}`

// "13C", "C-13", "C13", "¹³C" or "carbon-13" style tokens → nuclei. "all"
// gives every one. Unknown tokens are returned so the caller can say so.
const SUP: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' }
export function pickNuclei(query: string): { nuclei: Nucleus[]; unknown: string[] } {
  const q = query.replace(/[⁰-⁹¹²³]/g, (c) => SUP[c] ?? c).trim()
  if (!q || /^all$/i.test(q)) return { nuclei: [...NUCLEI], unknown: [] }
  const nuclei: Nucleus[] = []
  const unknown: string[] = []
  for (const tok of q.split(/[,;\s]+/).filter(Boolean)) {
    const m = /^(\d+)-?([A-Za-z]{1,2})$/.exec(tok) ?? /^([A-Za-z]{1,2})-?(\d+)$/.exec(tok)
    const [mass, sym] = m ? (/^\d/.test(m[1]) ? [m[1], m[2]] : [m[2], m[1]]) : ['', tok]
    const hits = NUCLEI.filter(n => n.symbol.toLowerCase() === sym.toLowerCase() && (!mass || n.mass === Number(mass)))
    if (!hits.length) { unknown.push(tok); continue }
    for (const h of hits) if (!nuclei.includes(h)) nuclei.push(h)
  }
  return { nuclei, unknown }
}

// A number in LaTeX: 1.11e-6 → 1.11\times10^{-6}, in math mode.
function sci(v: number, digits = 3): string {
  if (v === 0) return '0'
  const e = Math.floor(Math.log10(Math.abs(v)))
  if (e >= -2 && e < 4) {
    const s = Number(v.toPrecision(digits)).toString()
    return `$${s}$`
  }
  const m = Number((v / 10 ** e).toPrecision(digits)).toString()
  return `$${m === '1' ? '' : m + '\\times'}10^{${e}}$`
}

export interface NmrColumns { spin: boolean; abundance: boolean; gamma: boolean; freq: boolean; rH: boolean; rC: boolean }
export const ALL_COLUMNS: NmrColumns = { spin: true, abundance: true, gamma: true, freq: true, rH: true, rC: true }

// The table's rows (cells are LaTeX, as Table cells are): a header row,
// then one row per nucleus. `field` is the spectrometer's ¹H frequency in
// MHz, for the Larmor frequency column (ν = Ξ × ν(¹H) / 100).
export function nmrTableRows(nuclei: Nucleus[], field = 400, cols: NmrColumns = ALL_COLUMNS): string[][] {
  const mhz = Number(field.toPrecision(6))
  const head = ['Nucleus']
  if (cols.spin) head.push('$I$')
  if (cols.abundance) head.push('Abund. (\\%)')
  if (cols.gamma) head.push('$\\gamma$')
  if (cols.freq) head.push('$\\nu_0$ (MHz)')
  if (cols.rH) head.push('$D^{\\mathrm{H}}$')
  if (cols.rC) head.push('$D^{\\mathrm{C}}$')
  const rows = [head]
  for (const n of nuclei) {
    const r = [`$^{${n.mass}}$${n.symbol}`]
    if (cols.spin) r.push(`$${n.spin}$`)
    if (cols.abundance) r.push(n.abundance === null ? '--' : sci(n.abundance, n.abundance >= 1 ? 4 : 3))
    if (cols.gamma) r.push(`$${n.gamma.toFixed(3)}$`)
    if (cols.freq) r.push(`$${(n.xi * mhz / 100).toFixed(2)}$`)
    if (cols.rH) r.push(n.rH === null ? '--' : sci(n.rH))
    if (cols.rC) r.push(n.rC === null ? '--' : sci(n.rC))
    rows.push(r)
  }
  return rows
}

export function nmrCaption(cols: NmrColumns = ALL_COLUMNS, field = 400): string {
  const mhz = Number(field.toPrecision(6))
  const parts = ['NMR properties of the nuclei (IUPAC 2001)']
  if (cols.spin) parts.push('$I$: nuclear spin')
  if (cols.abundance) parts.push('natural abundance')
  if (cols.gamma) parts.push('$\\gamma$: magnetogyric ratio in $10^{7}$ rad s$^{-1}$ T$^{-1}$')
  if (cols.freq) parts.push(`$\\nu_0$: Larmor frequency on a ${mhz} MHz spectrometer (${(mhz / 42.577478).toFixed(2)} T)`)
  if (cols.rH || cols.rC) parts.push('receptivity relative to $^{1}$H ($D^{\\mathrm{H}}$) and to $^{13}$C ($D^{\\mathrm{C}}$)')
  return parts.join('; ') + '.'
}
