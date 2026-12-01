// elegantbook's theorems on the page as the class prints them
// (elegantbook.cls): in its "fancy" mode (the default) a definition,
// theorem, lemma, corollary or proposition is a tcolorbox - a 0.5pt frame
// in its colour, a 5% tint of it inside, the title ("Theorem 2.1 (Kalman
// rank test)") white on the colour in a tab on the frame's top left, the
// text in italics and a suit at the bottom right (♣ definitions, ♡
// theorems, ♠ propositions). Example, Remark and Proof are coloured bold
// run-in labels, and in "simple" mode every kind is. Each kind counts on
// its own, within the chapter: Theorem 2.1, Lemma 2.1, Theorem 2.2.

export interface ElegantLook {
  mode: 'fancy' | 'simple'
  main: string
  second: string
  third: string
}

// \ELEGANT@color: blue (the default), green, cyan, gray, black.
const SCHEMES: Record<string, [string, string, string]> = {
  blue: ['#00A652', '#FF8618', '#00AEF7'],
  green: ['#007802', '#E65A07', '#00A098'],
  cyan: ['#3BB405', '#AF9908', '#F46966'],
  gray: ['#969696', '#969696', '#969696'],
  black: ['#000000', '#000000', '#000000'],
}

export function elegantLook(meta: { documentclass?: string; class_options?: string }): ElegantLook | null {
  if ((meta.documentclass || '').toLowerCase() !== 'elegantbook') return null
  const opts = (meta.class_options || '').split(',').map(s => s.trim().toLowerCase())
  let scheme = 'blue'
  let mode: ElegantLook['mode'] = 'fancy'
  for (const o of opts) {
    const m = /^color\s*=\s*(\w+)$/.exec(o)
    if (m && SCHEMES[m[1]]) scheme = m[1]
    else if (SCHEMES[o]) scheme = o
    if (o === 'simple' || /^mode\s*=\s*simple$/.test(o)) mode = 'simple'
  }
  const [main, second, third] = SCHEMES[scheme]
  return { mode, main, second, third }
}

export interface ElegantKind {
  // Drawn as a box (fancy mode), or a run-in label.
  boxed: boolean
  color: string
  suit: string
  // Numbered within the chapter; how the title follows the number.
  numbered: boolean
  titleInParens: boolean
  italic: boolean
}

export function elegantKind(look: ElegantLook, kind: string): ElegantKind | null {
  const fancy = look.mode === 'fancy'
  switch (kind) {
    case 'definition':
      return { boxed: fancy, color: look.main, suit: '♣', numbered: true, titleInParens: true, italic: true }
    case 'theorem': case 'lemma': case 'corollary': case 'postulate': case 'axiom':
      return { boxed: fancy, color: look.second, suit: '♡', numbered: true, titleInParens: true, italic: true }
    case 'proposition':
      return { boxed: fancy, color: look.third, suit: '♠', numbered: true, titleInParens: true, italic: true }
    // \textbf{\color{main}{\examplename} \theexam #1 }\rmfamily
    case 'example': return { boxed: false, color: look.main, suit: '', numbered: true, titleInParens: false, italic: false }
    case 'remark': return { boxed: false, color: look.second, suit: '', numbered: false, titleInParens: false, italic: false }
    case 'proof': return { boxed: false, color: look.second, suit: '', numbered: false, titleInParens: false, italic: false }
    default: return null
  }
}

// The label LaTeX prints: "Theorem 2.1 (Kalman rank test)", "Example 2.1
// Pendulum", "Remark", "Proof".
export function elegantLabel(k: ElegantKind, name: string, number: string, title: string): string {
  let s = name
  if (k.numbered) s += ` ${number}`
  if (title) s += k.titleInParens ? ` (${title})` : ` ${title}`
  return s
}
