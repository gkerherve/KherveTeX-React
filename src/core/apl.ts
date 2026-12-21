// APL's symbols, for the Symbol palette's APL set. They go into the text as
// the characters themselves (⍴, ⍳, ⌽...). Latin Modern, the PDF's font, has
// none of the APL block, so each APL character the document uses is drawn
// from GNU FreeMono (in tectonic's bundle and TeX Live), the one font there
// with all of them. Pure: no DOM.

// [glyph, name] in the order APL keyboards group them.
export const APL_SYMBOLS: [string, string][] = [
  ['←', 'assign'], ['→', 'branch'], ['⍺', 'alpha (left argument)'], ['⍵', 'omega (right argument)'],
  ['∇', 'del (function)'], ['⍬', 'zilde (empty)'], ['⎕', 'quad'], ['⍞', 'quote-quad'], ['⍝', 'lamp (comment)'], ['⋄', 'diamond (separator)'],
  ['¯', 'high minus'], ['×', 'signum / times'], ['÷', 'reciprocal / divide'], ['⌈', 'ceiling / maximum'], ['⌊', 'floor / minimum'],
  ['∣', 'stile (residue)'], ['⍟', 'logarithm'], ['○', 'circle (pi times)'], ['⌹', 'domino (matrix divide)'], ['!', 'factorial / binomial'],
  ['?', 'roll / deal'], ['⍴', 'rho (shape / reshape)'], ['⍳', 'iota (index generator)'], ['⍸', 'where / interval index'],
  ['∊', 'enlist / member of'], ['⍷', 'find'], ['↑', 'mix / take'], ['↓', 'split / drop'], ['⊂', 'enclose'], ['⊃', 'disclose / pick'],
  ['⊆', 'nest / partition'], ['⌷', 'squad (index)'], ['⍋', 'grade up'], ['⍒', 'grade down'], ['⌽', 'reverse / rotate'],
  ['⊖', 'reverse first / rotate first'], ['⍉', 'transpose'], ['⍪', 'table / catenate first'], ['⍕', 'format'], ['⍎', 'execute'],
  ['⊤', 'encode'], ['⊥', 'decode'], ['⊣', 'left tack'], ['⊢', 'right tack'], ['≡', 'depth / match'], ['≢', 'tally / not match'],
  ['∪', 'unique / union'], ['∩', 'intersection'], ['~', 'not / without'], ['∧', 'and / lcm'], ['∨', 'or / gcd'],
  ['⍲', 'nand'], ['⍱', 'nor'], ['/', 'reduce / replicate'], ['⌿', 'reduce first'], ['\\', 'scan / expand'], ['⍀', 'scan first'],
  ['¨', 'each'], ['⍨', 'commute / selfie'], ['∘', 'jot (compose)'], ['⍣', 'power'], ['⍤', 'rank / atop'], ['⍥', 'over'],
  ['⌸', 'key'], ['⌺', 'stencil'], ['⍠', 'variant'], ['⍫', 'del tilde'], ['⍶', 'alpha underbar'], ['⍹', 'omega underbar'],
]

// The characters drawn from FreeMono: the APL ones Latin Modern lacks.
// Signs the PDF already draws (ASCII, Latin-1, and those the serializer's
// TEXT_FALLBACKS turn into maths: arrows, ×, ∧...) are left to it.
export function aplFontChars(text: string, handled: (ch: string) => boolean): string[] {
  // Latin Modern has the arrows (← → ↑ ↓): typed in text elsewhere,
  // they must keep the body font.
  const apl = new Set(APL_SYMBOLS.map(([g]) => g.codePointAt(0)!).filter(c => c > 0xff && !(c >= 0x2190 && c <= 0x21ff))
    .map(c => String.fromCodePoint(c)))
  const out = new Set<string>()
  for (const ch of text) if (apl.has(ch) && !handled(ch)) out.add(ch)
  return [...out].sort((a, b) => a.codePointAt(0)! - b.codePointAt(0)!)
}

// \kTapl{"2374} prints one character from FreeMono at the current size
// (scaled 1.2: FreeMono's APL glyphs are drawn small); where FreeMono is
// missing (the online compiler's XeTeX) the body font's glyph, if any,
// rather than a compile that stops; under
// XeTeX and LuaTeX only (fontspec is not needed: XeTeX's \font loads the
// OpenType file by name, LuaTeX's luaotfload the same way).
export const APL_FONT_MACRO = '\\providecommand\\kTapl[1]{{\\suppressfontnotfounderror=1 \\font\\kTaplf="[FreeMono.otf]" at 1.2\\dimexpr\\csname f@size\\endcsname pt\\relax'
  + '\\ifx\\kTaplf\\nullfont\\else\\kTaplf\\fi\\char#1\\relax}}'

export const aplCharTex = (ch: string): string => `\\kTapl{"${ch.codePointAt(0)!.toString(16).toUpperCase()}}`
