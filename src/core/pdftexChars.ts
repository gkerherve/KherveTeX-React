// Characters under pdfLaTeX, Overleaf's default compiler. (Signs with a
// look-alike letter - the ohm sign, the angstrom sign - are written as \u
// escapes: an editor folds them into Ω and Å.) kTeX compiles
// with XeTeX (tectonic), where every Unicode character is a character; a
// document sent to Overleaf is compiled with pdfLaTeX unless its owner picks
// another compiler, and pdfLaTeX knows only the characters its font
// encodings define. Measured with TeX Live 2024 (a document with each
// character on a line of its own, OT1 + TS1 as LaTeX loads them by default,
// and again with T1):
//   - PDFTEX_OK: printed as they are;
//   - PDFTEX_T1: printed once \usepackage[T1]{fontenc} is loaded;
//   - pdftexFallback(): LaTeX for the others (Greek, sub- and superscripts,
//     the minus sign, mathematical symbols, arrows, shapes...), declared
//     with \DeclareUnicodeCharacter;
//   - anything else (Cyrillic, Chinese, combining accents...) cannot be
//     printed by pdfLaTeX at all: such a document is compiled with XeLaTeX
//     on Overleaf too (a latexmkrc file, see overleafEngine).

import { TEXT_FALLBACKS } from './serializer.ts'

export const PDFTEX_OK = new Set(
  ' ­‌﻿¡¢£¤¥¦§¨©ª¬®¯°±²³´µ¶·¸¹º¼½¾¿ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖ×ØÙÚÛÜÝßàáâãäåæçèéêëìíîïñòóôõö÷øùúûüýÿ'
  + 'ĀāĂăĆćĈĉĊċČčĎďĒēĔĕĖėĚěĜĝĞğĠġĢģĤĥĨĩĪīĬĭİıĲĳĴĵĶķĹĺĻļĽľŁłŃńŅņŇňŌōŎŏŐőŒœŔŕŖŗŘřŚśŜŝŞşŠšŢţŤťŨũŪūŬŭŮůŰűŴŵŶŷŸŹźŻżŽž'
  + 'ƒǄǅǆǇǈǉǊǋǌǍǎǏǐǑǒǓǔǢǣǦǧǨǩǰǴǵȘșȚțȲȳȷ‐‑‒–—―‖‘’“”†‡•…‰‱※‽⁄⁎⁒₡₤₦₩₫€₱℃№℗℞℠™\u2126℧℮←↑→↓〈〉◦◯♪⟨⟩ﬀﬁﬂﬃﬄﬅﬆ')

export const PDFTEX_T1 = new Set('«»ÐÞðþĄąĐđĘęĮįŊŋŲųǪǫḂḃḍḞḟḠḡḥḰḱḷṃṅṇṛṣṭẎẏẐẑẞỲỳ‚„‹›')

const m = (s: string) => `\\ensuremath{${s}}`
// With amssymb its symbol, else the nearest one LaTeX has by itself.
const ams = (cmd: string, plain: string) => `\\ifdefined${cmd}\\ensuremath{${cmd}}\\else${plain}\\fi`
const bb = (L: string) => `\\ifdefined\\mathbb\\ensuremath{\\mathbb{${L}}}\\else\\textbf{${L}}\\fi`

const MORE: Record<string, string> = {
  // Greek capitals: the ones that look Latin are Latin letters.
  'Α': 'A', 'Β': 'B', 'Γ': m('\\Gamma'), 'Δ': m('\\Delta'), 'Ε': 'E', 'Ζ': 'Z', 'Η': 'H', 'Θ': m('\\Theta'),
  'Ι': 'I', 'Κ': 'K', 'Λ': m('\\Lambda'), 'Μ': 'M', 'Ν': 'N', 'Ξ': m('\\Xi'), 'Ο': 'O', 'Π': m('\\Pi'),
  'Ρ': 'P', 'Σ': m('\\Sigma'), 'Τ': 'T', 'Υ': m('\\Upsilon'), 'Φ': m('\\Phi'), 'Χ': 'X', 'Ψ': m('\\Psi'),
  'Ω': m('\\Omega'), 'ϒ': m('\\Upsilon'), 'ϐ': m('\\beta'), 'ϰ': m('\\varkappa'),
  // Superscripts and subscripts (¹ ² ³ are Latin-1).
  '⁰': '\\textsuperscript{0}', '⁴': '\\textsuperscript{4}', '⁵': '\\textsuperscript{5}', '⁶': '\\textsuperscript{6}',
  '⁷': '\\textsuperscript{7}', '⁸': '\\textsuperscript{8}', '⁹': '\\textsuperscript{9}', 'ⁱ': '\\textsuperscript{i}',
  'ⁿ': '\\textsuperscript{n}', '⁺': m('^{+}'), '⁻': m('^{-}'), '⁼': m('^{=}'), '⁽': '\\textsuperscript{(}', '⁾': '\\textsuperscript{)}',
  '₀': '\\textsubscript{0}', '₁': '\\textsubscript{1}', '₂': '\\textsubscript{2}', '₃': '\\textsubscript{3}',
  '₄': '\\textsubscript{4}', '₅': '\\textsubscript{5}', '₆': '\\textsubscript{6}', '₇': '\\textsubscript{7}',
  '₈': '\\textsubscript{8}', '₉': '\\textsubscript{9}', '₊': m('_{+}'), '₋': m('_{-}'), '₌': m('_{=}'),
  '₍': '\\textsubscript{(}', '₎': '\\textsubscript{)}', 'ₐ': '\\textsubscript{a}', 'ₑ': '\\textsubscript{e}',
  'ₒ': '\\textsubscript{o}', 'ₓ': '\\textsubscript{x}', 'ₕ': '\\textsubscript{h}', 'ₖ': '\\textsubscript{k}',
  'ₗ': '\\textsubscript{l}', 'ₘ': '\\textsubscript{m}', 'ₙ': '\\textsubscript{n}', 'ₚ': '\\textsubscript{p}',
  'ₛ': '\\textsubscript{s}', 'ₜ': '\\textsubscript{t}',
  // Signs and operators.
  '−': m('-'), '∓': m('\\mp'), '∗': m('\\ast'), '∘': m('\\circ'), '√': m('\\surd'), '∞': m('\\infty'),
  '∧': m('\\wedge'), '∨': m('\\vee'), '∖': m('\\setminus'), '∣': m('\\mid'), '∶': ':', '≃': m('\\simeq'),
  '≅': m('\\cong'), '≐': m('\\doteq'), '≍': m('\\asymp'), '≺': m('\\prec'), '≻': m('\\succ'),
  '⊃': m('\\supset'), '⊆': m('\\subseteq'), '⊇': m('\\supseteq'), '⊕': m('\\oplus'), '⊖': m('\\ominus'),
  '⊗': m('\\otimes'), '⊙': m('\\odot'), '⊢': m('\\vdash'), '⊤': m('\\top'), '⋆': m('\\star'),
  '⋯': m('\\cdots'), '⋮': m('\\vdots'), '⋱': m('\\ddots'), '⌈': m('\\lceil'), '⌉': m('\\rceil'),
  '⌊': m('\\lfloor'), '⌋': m('\\rfloor'), '∮': m('\\oint'), '∐': m('\\coprod'), '∔': m('\\dotplus'),
  '≲': ams('\\lesssim', m('\\lesssim')), '≳': ams('\\gtrsim', m('\\gtrsim')), '∴': ams('\\therefore', m('.\\cdot.')),
  '∵': ams('\\because', m('\\cdot.\\cdot')), '≜': m('\\triangleq'), '≔': m(':='), '∤': ams('\\nmid', m('\\not\\mid')),
  '∬': m('\\int\\!\\!\\int'), '∭': m('\\int\\!\\!\\int\\!\\!\\int'), '⊊': ams('\\subsetneq', m('\\subset')),
  '⊂': m('\\subset'), '∋': m('\\ni'), '∌': m('\\not\\ni'), '≮': m('\\not<'), '≯': m('\\not>'),
  'ℓ': m('\\ell'), 'ℜ': m('\\Re'), 'ℑ': m('\\Im'), '℘': m('\\wp'), 'ℵ': m('\\aleph'),
  'ℝ': bb('R'), 'ℕ': bb('N'), 'ℤ': bb('Z'), 'ℚ': bb('Q'), 'ℂ': bb('C'),
  '\u212b': '\\AA{}', '℉': m('^\\circ') + 'F', '‴': m('^{\\prime\\prime\\prime}'), '‵': m('`'),
  '⅓': m('{}^{1}\\!/_{3}'), '⅔': m('{}^{2}\\!/_{3}'), '⅕': m('{}^{1}\\!/_{5}'), '⅙': m('{}^{1}\\!/_{6}'),
  '⅛': m('{}^{1}\\!/_{8}'), '⅜': m('{}^{3}\\!/_{8}'), '⅝': m('{}^{5}\\!/_{8}'), '⅞': m('{}^{7}\\!/_{8}'),
  // Arrows (← ↑ → ↓ are in TS1).
  '⇐': m('\\Leftarrow'), '↦': m('\\mapsto'), '↗': m('\\nearrow'), '↘': m('\\searrow'), '↙': m('\\swarrow'),
  '↖': m('\\nwarrow'), '↕': m('\\updownarrow'), '⇑': m('\\Uparrow'), '⇓': m('\\Downarrow'), '⇕': m('\\Updownarrow'),
  '⟶': m('\\longrightarrow'), '⟵': m('\\longleftarrow'), '⟷': m('\\longleftrightarrow'), '⟹': m('\\Longrightarrow'),
  '⟸': m('\\Longleftarrow'), '⟺': m('\\Longleftrightarrow'), '↪': m('\\hookrightarrow'), '↩': m('\\hookleftarrow'),
  '⇀': m('\\rightharpoonup'), '↼': m('\\leftharpoonup'), '⇄': m('\\rightleftharpoons'), '⇆': m('\\rightleftharpoons'),
  '⇋': m('\\rightleftharpoons'), '⟼': m('\\longmapsto'), '↠': m('\\twoheadrightarrow'),
  // Shapes, ticks and keys.
  '▸': ams('\\blacktriangleright', m('\\triangleright')), '▶': ams('\\blacktriangleright', m('\\triangleright')),
  '►': ams('\\blacktriangleright', m('\\triangleright')), '▹': m('\\triangleright'), '▷': m('\\triangleright'),
  '◂': ams('\\blacktriangleleft', m('\\triangleleft')), '◀': ams('\\blacktriangleleft', m('\\triangleleft')),
  '◃': m('\\triangleleft'), '◁': m('\\triangleleft'), '▲': ams('\\blacktriangle', m('\\triangle')),
  '△': m('\\triangle'), '▼': ams('\\blacktriangledown', m('\\bigtriangledown')), '▽': m('\\bigtriangledown'),
  '■': '\\rule{0.55em}{0.55em}', '□': '\\fbox{\\rule{0pt}{0.4em}\\rule{0.4em}{0pt}}', '▪': '\\rule{0.4em}{0.4em}',
  '▫': '\\fbox{\\rule{0pt}{0.3em}\\rule{0.3em}{0pt}}', '●': '\\textbullet{}', '○': m('\\bigcirc'),
  '◆': ams('\\blacklozenge', m('\\diamond')), '◇': m('\\diamond'), '◊': ams('\\lozenge', m('\\diamond')),
  '★': ams('\\bigstar', m('\\star')), '☆': m('\\star'), '✔': m('\\surd'), '✘': m('\\times'), '✕': m('\\times'),
  '✖': m('\\times'), '☐': '\\fbox{\\rule{0pt}{0.5em}\\rule{0.5em}{0pt}}', '☑': m('\\surd'), '☒': m('\\times'),
  '♠': m('\\spadesuit'), '♣': m('\\clubsuit'), '♥': m('\\heartsuit'), '♦': m('\\diamondsuit'),
  '♭': m('\\flat'), '♮': m('\\natural'), '♯': m('\\sharp'), '⌘': 'Cmd', '⌥': 'Alt', '⇧': 'Shift', '⌃': 'Ctrl',
  '⏎': 'Return', '⌫': 'Backspace', '⎋': 'Esc', '⇥': 'Tab',
  // Spaces and invisible marks.
  ' ': '\\enspace{}', ' ': '\\quad{}', ' ': '\\,', ' ': '\\,', ' ': '\\,',
  ' ': '\\enspace{}', ' ': '\\,', ' ': '\\,', ' ': '\\,', ' ': '\\,', ' ': '\\,',
  '​': '\\hspace{0pt}', '‍': '', '⁠': '\\nobreak{}', ' ': '\\\\', ' ': '\\par{}',
  // Currencies pdfLaTeX's fonts lack.
  '₹': 'Rs.', '₽': 'RUB', '₺': 'TRY', '₿': 'BTC', '₴': 'UAH',
}

// The LaTeX pdfLaTeX prints for `ch`, or null when it cannot print it.
export function pdftexFallback(ch: string): string | null {
  if (Object.prototype.hasOwnProperty.call(TEXT_FALLBACKS, ch)) return TEXT_FALLBACKS[ch]
  if (Object.prototype.hasOwnProperty.call(MORE, ch)) return MORE[ch]
  const cp = ch.codePointAt(0)!
  // Mathematical letters and digits (𝑥, 𝐁, 𝛿): their plain letter, in maths.
  if (cp >= 0x1d400 && cp <= 0x1d7ff) {
    const base = ch.normalize('NFKC')
    if (base === ch) return null
    const inner = pdftexFallback(base) ?? (/^[A-Za-z0-9]$/.test(base) ? base : null)
    if (inner === null) return null
    const bold = cp <= 0x1d433 || (cp >= 0x1d7ce && cp <= 0x1d7d7)
    if (inner.startsWith('\\ensuremath{')) return inner
    return bold ? m(`\\mathbf{${inner}}`) : m(inner)
  }
  return null
}

// How pdfLaTeX gets on with `text`: the characters to declare (with their
// LaTeX), whether T1 must be loaded, and those it cannot print at all.
export interface PdftexNeeds { declare: [string, string][]; t1: boolean; impossible: string[] }

export function pdftexNeeds(text: string): PdftexNeeds {
  const declare: [string, string][] = []
  const impossible: string[] = []
  let t1 = false
  for (const ch of new Set([...text])) {
    if (ch.codePointAt(0)! < 0x80 || PDFTEX_OK.has(ch)) continue
    if (PDFTEX_T1.has(ch)) { t1 = true; continue }
    const f = pdftexFallback(ch)
    if (f === null) impossible.push(ch)
    else declare.push([ch, f])
  }
  declare.sort((a, b) => a[0].codePointAt(0)! - b[0].codePointAt(0)!)
  return { declare, t1, impossible }
}

// \DeclareUnicodeCharacter's hexadecimal code.
export const unicodeHex = (ch: string) => ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')

// Packages and commands that only XeLaTeX and LuaLaTeX run.
const XETEX_ONLY = /\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{[^}]*\b(?:fontspec|polyglossia|unicode-math|xeCJK|xltxtra|xunicode|mathspec|luatexja|ctex)\b|\\(?:setmainfont|setsansfont|setmonofont|newfontfamily|setCJKmainfont|setmathfont)\b/

// The compiler a LaTeX source needs on Overleaf: pdfLaTeX (Overleaf's own
// default) when it can, else XeLaTeX - a font package, or a character
// pdfLaTeX cannot print. `sources` are every .tex file of the project.
export function overleafEngine(...sources: string[]): 'pdflatex' | 'xelatex' {
  const all = sources.join('\n')
  if (XETEX_ONLY.test(all)) return 'xelatex'
  // A comment line can hold anything: only what is typeset counts.
  const typeset = all.replace(/(^|[^\\])%.*$/gm, '$1')
  return pdftexNeeds(typeset).impossible.length ? 'xelatex' : 'pdflatex'
}

// The latexmkrc that makes Overleaf compile with XeLaTeX whatever compiler
// the project is set to: Overleaf runs latexmk, and with the default
// (pdfLaTeX) latexmk calls $pdflatex.
export const XELATEX_LATEXMKRC = '# kTeX: this document needs XeLaTeX (its fonts or characters).\n'
  + "# Overleaf compiles it so whichever compiler the project is set to.\n$pdflatex = 'xelatex %O %S';\n"
