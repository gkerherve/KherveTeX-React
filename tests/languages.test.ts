// The document's language (core/languages.ts) and abbreviations
// (core/abbreviations.ts): what LaTeX is told, what the page prints, and
// that both come back when the LaTeX is read again.
import { describe, expect, it } from 'vitest'
import * as M from '../src/core/model.ts'
import { serializeDocument } from '../src/core/serializer.ts'
import { importTex } from '../src/core/importers.ts'
import { docNames, documentLanguage, LANGUAGES, translatedLabel, withLanguage } from '../src/core/languages.ts'
import { formatDate } from '../src/core/dateFormat.ts'
import { acronymKey, acronymShown, declareLine, isAcronymUse, listTitle, parseAcronyms, printLatex, withAcronym } from '../src/core/abbreviations.ts'

const docIn = (id: string | null, children: M.Block[] = [M.paragraph([M.text('Text.')])], extras = '') => {
  const meta = M.docMeta({ documentclass: 'article', title: 'T', author: 'A' })
  meta.packages = withLanguage(meta.packages, id)
  meta.preamble_extras = extras
  return M.document(children, meta)
}

describe('the document language', () => {
  it('is none by default: the LaTeX is as before', () => {
    expect(serializeDocument(docIn(null))).not.toMatch(/babel|csquotes|kTeX language/)
  })

  it('French: babel and csquotes, written as one block and read back as the language', () => {
    const tex = serializeDocument(docIn('french'))
    expect(tex).toContain('\\usepackage[french]{babel}')
    expect(tex).toContain('\\usepackage[autostyle]{csquotes}')
    expect(tex).toContain('\\frenchsetup{StandardItemLabels=true}')
    const back = importTex(tex, null)
    expect(documentLanguage(back.meta)?.id).toBe('french')
    expect(back.meta.preamble_extras).not.toMatch(/babel|csquotes|kTeX language/)
  })

  it('every language comes back from its LaTeX', () => {
    for (const l of LANGUAGES) expect(documentLanguage(importTex(serializeDocument(docIn(l.id)), null).meta)?.id).toBe(l.id)
  })

  it('Chinese, Hindi and Urdu: for XeTeX or LuaTeX, with their fonts and their names', () => {
    const hi = serializeDocument(docIn('hindi'))
    expect(hi).toMatch(/\\ifdefined\\XeTeXrevision/)
    expect(hi).toContain('\\babelprovide[import,main]{hindi}')
    expect(hi).toContain('{FreeSerif.otf}')
    expect(hi).toContain('\\renewcommand\\figurename{चित्र}')
    expect(serializeDocument(docIn('urdu'))).toContain('{Amiri-Regular.ttf}')
    expect(serializeDocument(docIn('chinese'))).toContain('\\usepackage[UTF8,scheme=plain,fontset=fandol]{ctex}')
  })

  it('a plain \\usepackage[ngerman]{babel} from elsewhere is the document\'s language', () => {
    const tex = '\\documentclass{article}\n\\usepackage[ngerman]{babel}\n\\usepackage{csquotes}\n\\begin{document}\nText.\n\\end{document}\n'
    const d = importTex(tex, null)
    expect(documentLanguage(d.meta)?.id).toBe('ngerman')
    expect(d.meta.preamble_extras).not.toMatch(/babel/)
  })

  it('the page prints the class\'s words in the language', () => {
    const de = docNames(docIn('ngerman').meta)
    expect(de.figure).toBe('Abbildung')
    expect(translatedLabel('Abstract', de)).toBe('Zusammenfassung')
    expect(translatedLabel('ABSTRACT', de)).toBe('ZUSAMMENFASSUNG')
    expect(translatedLabel('Chapter 3', de)).toBe('Kapitel 3')
    expect(translatedLabel('Appendix A', de)).toBe('Anhang A')
    expect(translatedLabel('Keywords:', de)).toBe('Keywords:')
  })

  it('the date as babel prints it, and a chosen format with the language\'s months', () => {
    const d = new Date(2026, 11, 1)
    expect(formatDate('', d, false, documentLanguage(docIn('french').meta))).toBe('1er décembre 2026')
    expect(formatDate('', d, false, documentLanguage(docIn('british').meta))).toBe('1st December 2026')
    expect(formatDate('', d, false, documentLanguage(docIn('ngerman').meta))).toBe('1. Dezember 2026')
    expect(formatDate('d_month_y', d, false, documentLanguage(docIn('spanish').meta))).toBe('1 diciembre 2026')
  })
})

describe('abbreviations', () => {
  const xps = { key: 'xps', short: 'XPS', long: 'X-ray photoelectron spectroscopy' }

  it('declared in the preamble, read back, changed', () => {
    const pre = withAcronym('\\newcommand{\\x}{y}', xps)
    expect(pre).toContain('\\DeclareAcronym{xps}{short = XPS, long = X-ray photoelectron spectroscopy}')
    expect(parseAcronyms(pre)).toEqual([xps])
    expect(parseAcronyms(withAcronym(pre, { ...xps, long: 'X-ray photo-electron spectroscopy' }))[0].long).toBe('X-ray photo-electron spectroscopy')
    expect(parseAcronyms(declareLine({ key: 'a', short: 'A, B', long: 'one, two' }))[0]).toEqual({ key: 'a', short: 'A, B', long: 'one, two' })
    expect(acronymKey('XPS', ['xps'])).toBe('xps2')
  })

  it('written in full the first time, short after', () => {
    expect(acronymShown('ac', xps, true)).toBe('X-ray photoelectron spectroscopy (XPS)')
    expect(acronymShown('ac', xps, false)).toBe('XPS')
    expect(acronymShown('acp', xps, false)).toBe('XPSs')
    expect(acronymShown('Acl', xps, false)).toBe('X-ray photoelectron spectroscopy')
    expect(isAcronymUse('\\ac{xps}')).toEqual({ cmd: 'ac', key: 'xps' })
    expect(listTitle(printLatex('Abréviations'))).toBe('Abréviations')
  })

  it('acro is loaded for them, and they come back from the LaTeX', () => {
    const d = docIn('french', [M.paragraph([M.text('We used '), M.inlineRaw('\\ac{xps}'), M.text('.')]), M.rawLatex(printLatex('Abréviations'))],
      declareLine(xps))
    const tex = serializeDocument(d)
    expect(tex.indexOf('\\usepackage{acro}')).toBeGreaterThan(-1)
    expect(tex.indexOf('\\usepackage{acro}')).toBeLessThan(tex.indexOf('\\DeclareAcronym{xps}'))
    const back = importTex(tex, null)
    expect(parseAcronyms(back.meta.preamble_extras)).toEqual([xps])
    expect(JSON.stringify(back.children)).toContain('\\\\ac{xps}')
    expect(JSON.stringify(back.children)).toContain('printacronyms')
  })
})
