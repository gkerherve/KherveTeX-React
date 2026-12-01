// The document's language (Review ▸ Language): what LaTeX is told (babel,
// or ctex for Chinese, with csquotes), the words the page prints for it
// ("Figure", "Chapter", "Contents"... as babel prints them), its date, its
// script and direction, and which English spelling and grammar check.
//
// It is kept in the document's package list as "[<babel name>]babel" (as
// the Book options keep theirs), so a .ktex stays a .ktex; the serializer
// writes the whole block (writeLanguage), and the importer reads it back.

export type Script = 'latin' | 'han' | 'deva' | 'arab'
export type EnglishDialect = 'british' | 'american' | 'canadian' | 'australian' | 'indian'

export interface DocNames {
  figure: string
  table: string
  chapter: string
  appendix: string
  contents: string
  listfigure: string
  listtable: string
  references: string
  bibliography: string
  abstract: string
  part: string
  proof: string
  abbreviations: string
}

export interface DocLanguage {
  // babel's name (the id kept in the package list).
  id: string
  label: string
  // In its own words, for the menu.
  native: string
  // BCP 47, for the page's lang attribute and the date.
  locale: string
  script: Script
  rtl?: boolean
  // An English: spelling and grammar check this one. Others are not
  // checked (the dictionary and the grammar checker are English).
  english?: EnglishDialect
  names: DocNames
  // \today as babel prints it.
  today(d: Date): string
  // Set here, not left to babel (babel has none, or tectonic's older
  // babel may word them differently).
  ownNames?: boolean
}

const EN: DocNames = {
  figure: 'Figure', table: 'Table', chapter: 'Chapter', appendix: 'Appendix', contents: 'Contents',
  listfigure: 'List of Figures', listtable: 'List of Tables', references: 'References', bibliography: 'Bibliography',
  abstract: 'Abstract', part: 'Part', proof: 'Proof', abbreviations: 'Abbreviations',
}

const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`
const months = (locale: string) => Array.from({ length: 12 }, (_, m) =>
  new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date(2026, m, 15)))
const FR_M = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const ES_M = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DE_M = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']
const IT_M = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']

const english = (id: string, label: string, locale: string, dialect: EnglishDialect, dayFirst: boolean): DocLanguage => ({
  id, label, native: label, locale, script: 'latin', english: dialect, names: EN,
  today: d => (dayFirst ? `${ordinal(d.getDate())} ${MONTHS_EN[d.getMonth()]} ${d.getFullYear()}`
    : `${MONTHS_EN[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`),
})

export const LANGUAGES: DocLanguage[] = [
  english('british', 'English (UK)', 'en-GB', 'british', true),
  english('american', 'English (US)', 'en-US', 'american', false),
  english('canadian', 'English (Canada)', 'en-CA', 'canadian', false),
  english('australian', 'English (Australia)', 'en-AU', 'australian', true),
  {
    id: 'french', label: 'French', native: 'Français', locale: 'fr-FR', script: 'latin',
    names: { figure: 'Figure', table: 'Table', chapter: 'Chapitre', appendix: 'Annexe', contents: 'Table des matières',
      listfigure: 'Table des figures', listtable: 'Liste des tableaux', references: 'Références', bibliography: 'Bibliographie',
      abstract: 'Résumé', part: 'Partie', proof: 'Démonstration', abbreviations: 'Abréviations' },
    today: d => `${d.getDate() === 1 ? '1er' : d.getDate()} ${FR_M[d.getMonth()]} ${d.getFullYear()}`,
  },
  {
    id: 'spanish', label: 'Spanish', native: 'Español', locale: 'es-ES', script: 'latin',
    names: { figure: 'Figura', table: 'Tabla', chapter: 'Capítulo', appendix: 'Apéndice', contents: 'Índice general',
      listfigure: 'Índice de figuras', listtable: 'Índice de tablas', references: 'Referencias', bibliography: 'Bibliografía',
      abstract: 'Resumen', part: 'Parte', proof: 'Demostración', abbreviations: 'Abreviaturas' },
    today: d => `${d.getDate()} de ${ES_M[d.getMonth()]} de ${d.getFullYear()}`,
  },
  {
    id: 'ngerman', label: 'German', native: 'Deutsch', locale: 'de-DE', script: 'latin',
    names: { figure: 'Abbildung', table: 'Tabelle', chapter: 'Kapitel', appendix: 'Anhang', contents: 'Inhaltsverzeichnis',
      listfigure: 'Abbildungsverzeichnis', listtable: 'Tabellenverzeichnis', references: 'Literatur', bibliography: 'Literaturverzeichnis',
      abstract: 'Zusammenfassung', part: 'Teil', proof: 'Beweis', abbreviations: 'Abkürzungen' },
    today: d => `${d.getDate()}. ${DE_M[d.getMonth()]} ${d.getFullYear()}`,
  },
  {
    id: 'italian', label: 'Italian', native: 'Italiano', locale: 'it-IT', script: 'latin',
    names: { figure: 'Figura', table: 'Tabella', chapter: 'Capitolo', appendix: 'Appendice', contents: 'Indice',
      listfigure: 'Elenco delle figure', listtable: 'Elenco delle tabelle', references: 'Riferimenti bibliografici', bibliography: 'Bibliografia',
      abstract: 'Sommario', part: 'Parte', proof: 'Dimostrazione', abbreviations: 'Abbreviazioni' },
    today: d => `${d.getDate()} ${IT_M[d.getMonth()]} ${d.getFullYear()}`,
  },
  {
    id: 'chinese', label: 'Chinese (Simplified)', native: '简体中文', locale: 'zh-CN', script: 'han', ownNames: true,
    names: { figure: '图', table: '表', chapter: '章', appendix: '附录', contents: '目录', listfigure: '插图',
      listtable: '表格', references: '参考文献', bibliography: '参考文献', abstract: '摘要', part: '部分', proof: '证明', abbreviations: '缩略语' },
    today: d => `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`,
  },
  {
    id: 'hindi', label: 'Hindi', native: 'हिन्दी', locale: 'hi-IN', script: 'deva', ownNames: true,
    names: { figure: 'चित्र', table: 'तालिका', chapter: 'अध्याय', appendix: 'परिशिष्ट', contents: 'अनुक्रम',
      listfigure: 'चित्रों की सूची', listtable: 'तालिकाओं की सूची', references: 'संदर्भ', bibliography: 'ग्रंथसूची',
      abstract: 'सारांश', part: 'खण्ड', proof: 'प्रमाण', abbreviations: 'संक्षिप्ताक्षर' },
    today: d => `${d.getDate()} ${months('hi-IN')[d.getMonth()]} ${d.getFullYear()}`,
  },
  {
    id: 'urdu', label: 'Urdu', native: 'اردو', locale: 'ur-PK', script: 'arab', rtl: true, ownNames: true,
    names: { figure: 'شكل', table: 'جدول', chapter: 'باب', appendix: 'ضمیمہ', contents: 'فہرست عنوانات',
      listfigure: 'فہرست اشکال', listtable: 'فہرست جداول', references: 'حوالہ جات', bibliography: 'کتابیات',
      abstract: 'ملخّص', part: 'حصّہ', proof: 'ثبوت', abbreviations: 'مخففات' },
    today: d => `${d.getDate()} ${months('ur-PK')[d.getMonth()]}، ${d.getFullYear()}`,
  },
]

const BY_ID = new Map(LANGUAGES.map(l => [l.id, l]))

// The month names a date is written with in this language.
export function monthNames(lang: DocLanguage | null): string[] {
  switch (lang?.id ?? '') {
    case 'french': return FR_M
    case 'spanish': return ES_M
    case 'ngerman': return DE_M
    case 'italian': return IT_M
    case 'chinese': return Array.from({ length: 12 }, (_, m) => `${m + 1}月`)
    case 'hindi': case 'urdu': return months(lang!.locale)
    default: return MONTHS_EN
  }
}
// Other names a .tex may give babel for the same language.
const ALIASES: Record<string, string> = {
  english: 'british', UKenglish: 'british', ukenglish: 'british', USenglish: 'american', usenglish: 'american',
  francais: 'french', german: 'ngerman', naustrian: 'ngerman',
}

export const languageById = (id: string): DocLanguage | null => BY_ID.get(id) ?? BY_ID.get(ALIASES[id] ?? '') ?? null

const pkgName = (p: string) => p.replace(/^\[[^\]]*\]/, '')
const pkgOpts = (p: string) => (/^\[([^\]]*)\]/.exec(p)?.[1] ?? '').split(',').map(s => s.trim()).filter(Boolean)

// The document's language: the main (last) babel option kTeX knows.
export function documentLanguage(meta: { packages?: string[] }): DocLanguage | null {
  const babel = (meta.packages ?? []).find(p => pkgName(p) === 'babel')
  if (!babel) return null
  const opts = pkgOpts(babel)
  for (let i = opts.length - 1; i >= 0; i--) {
    const l = languageById(opts[i])
    if (l) return l
  }
  return null
}

// The package list with the document's language set (null: none).
export function withLanguage(packages: string[], id: string | null): string[] {
  const out = packages.filter(p => pkgName(p) !== 'babel' && pkgName(p) !== 'csquotes')
  return id ? [...out, `[${id}]babel`] : out
}

export const docNames = (meta: { packages?: string[] }): DocNames => documentLanguage(meta)?.names ?? EN

// An English label of the class's ("Abstract", "Contents") in the
// document's language; anything else as it is.
export function translatedLabel(text: string, names: DocNames): string {
  if (names === EN) return text
  // "Abstract", "ABSTRACT", "Abstract." , "Keywords:"... and a heading's
  // number "Chapter 3", "Appendix A".
  const m = /^(\s*)([\p{L} ]*?\p{L})([.:—–]?(?:\s+[\dIVXA-Z]+\.?)?\s*)$/u.exec(text)
  if (!m) return text
  const t = m[2]
  for (const k of Object.keys(EN) as (keyof DocNames)[]) {
    if (EN[k] === t) return m[1] + names[k] + m[3]
    if (EN[k].toUpperCase() === t) return m[1] + names[k].toUpperCase() + m[3]
  }
  return text
}

// ---- LaTeX ----

const esc = (s: string) => s
const NAME_MACROS: [keyof DocNames, string][] = [
  ['figure', 'figurename'], ['table', 'tablename'], ['chapter', 'chaptername'], ['appendix', 'appendixname'],
  ['contents', 'contentsname'], ['listfigure', 'listfigurename'], ['listtable', 'listtablename'],
  ['references', 'refname'], ['bibliography', 'bibname'], ['abstract', 'abstractname'], ['part', 'partname'],
  ['proof', 'proofname'],
]

// Fonts the scripts are set in, by file (in TeX Live, so in tectonic's
// bundle and on Overleaf): GNU FreeSerif has Devanagari, Amiri the Arabic
// script with Urdu's letters (its italic named differently across TeX
// Live years: slanted from the regular here).
const SCRIPT_FONT: Partial<Record<Script, string>> = {
  deva: '\\babelfont{rm}[BoldFont=FreeSerifBold.otf,ItalicFont=FreeSerifItalic.otf,BoldItalicFont=FreeSerifBoldItalic.otf]{FreeSerif.otf}',
  arab: '\\babelfont{rm}[BoldFont=Amiri-Bold.ttf,ItalicFont=Amiri-Regular.ttf,ItalicFeatures={FakeSlant=0.2},'
    + 'BoldItalicFont=Amiri-Bold.ttf,BoldItalicFeatures={FakeSlant=0.2}]{Amiri-Regular.ttf}',
}

export const LANGUAGE_BEGIN = '% kTeX language:'
export const LANGUAGE_END = '% end kTeX language'

// The preamble block for the document's language. One source for every
// engine: Chinese, Hindi and Urdu need XeTeX or LuaTeX (tectonic, or
// XeLaTeX on Overleaf); pdfLaTeX sets the document in English and says so.
export function writeLanguage(lang: DocLanguage): string {
  const out: string[] = [`${LANGUAGE_BEGIN} ${lang.id}`]
  const unicodeEngine = '\\ifdefined\\XeTeXrevision\\kTlangtrue\\fi\\ifdefined\\directlua\\kTlangtrue\\fi'
  const warnPdf = `\\PackageWarningNoLine{kTeX}{${lang.label} needs XeLaTeX or LuaLaTeX: set in English}`
  if (lang.script === 'latin') {
    const opt = lang.id === 'spanish' ? 'spanish,es-tabla,es-noshorthands' : lang.id
    // A class that loaded babel itself: the language added to it.
    out.push('\\makeatletter', `\\@ifpackageloaded{babel}{\\babelprovide[import,main]{${lang.id}}}{\\usepackage[${opt}]{babel}}`, '\\makeatother')
    if (lang.id === 'french') out.push('\\frenchsetup{StandardItemLabels=true}')
  } else if (lang.script === 'han') {
    // ctex has no fonts of its own under pdfTeX (its font sets are the
    // system's or Fandol's OpenType ones).
    out.push('\\newif\\ifkTlang' + unicodeEngine, '\\ifkTlang', '\\usepackage[UTF8,scheme=plain,fontset=fandol]{ctex}',
      '\\else', warnPdf, '\\fi')
  } else {
    out.push('\\newif\\ifkTlang' + unicodeEngine, '\\ifkTlang',
      `\\usepackage[bidi=default]{babel}`, `\\babelprovide[import,main]{${lang.id}}`, SCRIPT_FONT[lang.script]!,
      '\\else', warnPdf, '\\fi')
  }
  out.push('\\usepackage[autostyle]{csquotes}')
  if (lang.ownNames) {
    const defs = NAME_MACROS.map(([k, mac]) => `\\providecommand\\${mac}{}\\renewcommand\\${mac}{${esc(lang.names[k])}}`).join('')
    out.push(lang.script === 'latin' ? `\\AtBeginDocument{${defs}}` : `\\ifkTlang\\AtBeginDocument{${defs}}\\fi`)
  }
  out.push(LANGUAGE_END)
  return out.join('\n')
}

// The block as the importer finds it in a preamble: its language's id.
export const LANGUAGE_BLOCK = new RegExp(`^${LANGUAGE_BEGIN} (\\S+)\\n[\\s\\S]*?^${LANGUAGE_END}[ \\t]*(?:\\n|$)`, 'm')
