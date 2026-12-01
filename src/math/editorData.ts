// Names, faces and helpers behind the equation builder's palettes —
// the module-level tables of khervedoc/equation_editor.py.
import { GREEK_LOWER, GREEK_UPPER } from './mathbox.ts'

// N_ of src/i18n (not imported: the tests' Node build checks this file):
// marks English shown in the dialogs, translated where it is drawn.
const N_ = <T extends string>(text: T): T => text

export const TEMPLATE_NAMES: Record<string, string> = {
  "\\frac{\\square}{\\square}": N_("Fraction"),
  "\\tfrac{\\square}{\\square}": N_("Small fraction"),
  "\\dfrac{\\square}{\\square}": N_("Display fraction"),
  "\\sqrt{\\square}": N_("Square root"),
  "\\sqrt[\\square]{\\square}": N_("n-th root"),
  "\\binom{\\square}{\\square}": N_("Binomial coefficient"),
  "\\sum_{\\square}^{\\square} \\square": N_("Summation"),
  "\\sum_{i=1}^{n} \\square": N_("Sum from i = 1 to n"),
  "\\prod_{\\square}^{\\square} \\square": N_("Product"),
  "\\lim_{\\square \\to \\square} \\square": N_("Limit"),
  "\\liminf_{\\square \\to \\square} \\square": N_("Limit inferior"),
  "\\limsup_{\\square \\to \\square} \\square": N_("Limit superior"),
  "\\int_{\\square}^{\\square} \\square \\, d\\square": N_("Definite integral"),
  "\\int \\square \\, d\\square": N_("Indefinite integral"),
  "\\iint_{\\square} \\square \\, dA": N_("Double integral"),
  "\\iiint_{\\square} \\square \\, dV": N_("Triple integral"),
  "\\oint_{\\square} \\square \\, d\\square": N_("Contour integral"),
  "\\int_{-\\infty}^{\\infty} \\square \\, d\\square": N_("Integral over ℝ"),
  "\\square^{\\square}": N_("Superscript"),
  "\\square_{\\square}": N_("Subscript"),
  "\\square_{\\square}^{\\square}": N_("Subscript and superscript"),
  "e^{\\square}": N_("Exponential"),
  "10^{\\square}": N_("Power of ten"),
  "\\square^{-1}": N_("Inverse"),
  "\\frac{d\\square}{d\\square}": N_("Derivative"),
  "\\frac{d^{2}\\square}{d\\square^{2}}": N_("Second derivative"),
  "\\frac{\\partial \\square}{\\partial \\square}": N_("Partial derivative"),
  "\\frac{\\partial^{2} \\square}{\\partial \\square^{2}}": N_("Second partial derivative"),
  "\\nabla \\square": N_("Gradient"),
  "\\nabla^{2} \\square": N_("Laplacian"),
  "\\vec{\\square}": N_("Vector arrow"),
  "\\hat{\\square}": N_("Hat"),
  "\\bar{\\square}": N_("Bar"),
  "\\left( \\square \\right)": N_("Parentheses"),
  "\\left[ \\square \\right]": N_("Square brackets"),
  "\\left\\{ \\square \\right\\}": N_("Curly braces"),
  "\\left| \\square \\right|": N_("Absolute value"),
  "\\left\\| \\square \\right\\|": N_("Norm"),
  "\\left\\langle \\square \\right\\rangle": N_("Angle brackets"),
  "\\left\\lfloor \\square \\right\\rfloor": N_("Floor"),
  "\\left\\lceil \\square \\right\\rceil": N_("Ceiling"),
  "\\square = \\square": N_("Equals"),
  "\\square \\approx \\square": N_("Approximately equal"),
  "\\square \\neq \\square": N_("Not equal"),
  "\\square \\leq \\square": N_("Less than or equal"),
  "\\square \\geq \\square": N_("Greater than or equal"),
  "\\square \\propto \\square": N_("Proportional to"),
  "\\square \\cdot \\square": N_("Dot product"),
  "\\square \\times \\square": N_("Cross product"),
  "\\log_{\\square}(\\square)": N_("Logarithm with base"),
  "\\ln(\\square)": N_("Natural logarithm"),
  "\\exp(\\square)": N_("Exponential function"),
}
export const ENV_NAMES: Record<string, string> = {
  "pmatrix": N_("2×2 matrix (parentheses)"),
  "bmatrix": N_("2×2 matrix (brackets)"),
  "vmatrix": N_("2×2 determinant"),
  "equation": N_("Single equation"),
  "align": N_("Aligned equations"),
  "cases": N_("Cases (piecewise)"),
}

// (label under the button, sample drawn on it) per EQUATION_GROUPS entry.
export const CATEGORY_FACES: [string, string][] = [[N_("Fraction"), "\\frac{x}{y}"], [N_("Large op"), "\\sum"], [N_("Integral"), "\\int"], [N_("Script"), "x^{2}"], [N_("Derivative"), "\\frac{dy}{dx}"], [N_("Greek"), "\\alpha\\beta"], [N_("Matrix"), "\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}"], [N_("Bracket"), "\\{x\\}"], [N_("Relation"), "\\leq"], [N_("Function"), "\\sin\\theta"], [N_("Multi-line"), "\\begin{cases}a\\\\b\\end{cases}"]]

export const SYMBOL_TABS: [string, string][] = [[N_("Greek"), "α"], [N_("Capitals"), "Ω"], [N_("Operators"), "±"], [N_("Relations"), "≤"], [N_("Arrows"), "→"], [N_("Calculus"), "∫"], [N_("Sets & logic"), "∀"], [N_("Misc"), "∞"], [N_("Accents"), "â"]]

const NICE: Record<string, string> = {
  "pm": N_("Plus-minus"),
  "mp": N_("Minus-plus"),
  "times": N_("Times"),
  "div": N_("Divide"),
  "cdot": N_("Centre dot"),
  "leq": N_("Less or equal"),
  "geq": N_("Greater or equal"),
  "neq": N_("Not equal"),
  "approx": N_("Approximately"),
  "equiv": N_("Identical to"),
  "propto": N_("Proportional to"),
  "infty": N_("Infinity"),
  "partial": N_("Partial"),
  "nabla": N_("Nabla"),
  "to": N_("Tends to"),
  "Rightarrow": N_("Implies"),
  "Leftrightarrow": N_("If and only if"),
  "in": N_("Element of"),
  "notin": N_("Not an element of"),
  "forall": N_("For all"),
  "exists": N_("There exists"),
  "hbar": N_("h-bar"),
  "sum": N_("Summation"),
  "prod": N_("Product"),
  "int": N_("Integral"),
  "iint": N_("Double integral"),
  "iiint": N_("Triple integral"),
  "oint": N_("Contour integral"),
  "sqrt": N_("Square root"),
  "frac": N_("Fraction"),
  "ll": N_("Much less than"),
  "gg": N_("Much greater than"),
  "sim": N_("Similar to"),
  "cong": N_("Congruent"),
  "perp": N_("Perpendicular"),
  "parallel": N_("Parallel"),
  "degree": N_("Degree"),
  "emptyset": N_("Empty set"),
  "cap": N_("Intersection"),
  "cup": N_("Union"),
  "subset": N_("Subset"),
  "subseteq": N_("Subset or equal"),
}

const own = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k)

export function niceName(latex: string): string {
  const m = /^\\([A-Za-z]+)/.exec(latex)
  if (!m) return latex
  const name = m[1]!
  if (own(NICE, name)) return NICE[name]!
  if (own(GREEK_LOWER, name.toLowerCase()) || own(GREEK_UPPER, name)) {
    return (/^[A-Z]/.test(name) ? 'Capital ' : '') + name.toLowerCase()
  }
  return name[0]!.toUpperCase() + name.slice(1)
}

export function templateName(latex: string, fallback: string): string {
  if (own(TEMPLATE_NAMES, latex)) return TEMPLATE_NAMES[latex]!
  let m = /^\\begin\{(\w+)\}/.exec(latex)
  if (m && own(ENV_NAMES, m[1]!)) return ENV_NAMES[m[1]!]!
  m = /^\\([a-z]+)\(/.exec(latex)
  if (m) {
    const fn: Record<string, string> = { sin: N_('Sine'), cos: N_('Cosine'), tan: N_('Tangent'), arctan: N_('Inverse tangent') }
    return own(fn, m[1]!) ? fn[m[1]!]! : m[1]!
  }
  if (latex.startsWith('\\') && !latex.includes('{')) return niceName(latex)
  return fallback
}

// Palette entries like \hat{a} insert an empty slot, not 'a'.
export function symbolInsertLatex(latex: string): string {
  if (latex.startsWith('\\mathbb')) return latex
  return latex.replace(/\{[a-z]\}/g, '{\\square}')
}
