// LaTeX drawn as printed (editor/rawLook.ts): exam questions parsed.
import { describe, expect, it } from 'vitest'
import { argOf, pictureWanted, silentRaw } from '../src/editor/rawLook.ts'
import { parseQuestions } from '../src/core/exam.ts'

describe('raw LaTeX drawn as printed', () => {
  it('reads an exam\'s questions, parts, points and solutions', () => {
    const q = parseQuestions('\\begin{questions}\n\\question A ball.\n\\begin{parts}\n\\part[2] How high?\n\\begin{solution}7 m\\end{solution}\n\\part[4] How long?\n\\end{parts}\n\\question[5] Explain.\n\\makeemptybox{5em}\n\\end{questions}')!
    expect(q.map(x => [x.points, x.parts.map(p => p.points)])).toEqual([[0, [2, 4]], [5, []]])
    expect(q[0].parts[0].solution).toBe('7 m')
    expect(q[1].box).toBe('5em')
  })
  it('leaves what it cannot read as code', () => {
    expect(parseQuestions('\\begin{questions}\\question A \\unknownenv\\end{questions}')).not.toBeNull()
    expect(parseQuestions('no questions')).toBeNull()
  })
  it('finds a command\'s argument with nested braces', () => {
    expect(argOf('\\signature{Dr A\\\\\\textit{x}}', 'signature')).toBe('Dr A\\\\\\textit{x}')
  })
})

describe('LaTeX blocks that print nothing', () => {
  it('a setting takes no room on the page', () => {
    for (const t of ['\\appendix', '\\frontmatter\n', '\\pagestyle{empty}', '\\setcounter{page}{1}', '\\begin{multicols}{2}', '\\end{multicols}',
      '\\phantomsection\n\\addcontentsline{toc}{chapter}{Abstract}', '% a note\n\\linenumbers']) {
      expect(silentRaw(t, 16), t).toBe(0)
    }
  })
  it('a space is as tall as it is printed', () => {
    expect(silentRaw('\\vspace{1cm}', 16)).toBeCloseTo(37.8, 1)
    expect(silentRaw('\\vspace*{2em}', 16)).toBe(32)
    expect(silentRaw('\\bigskip', 16)).toBe(16)
    expect(silentRaw('\\vspace{-1cm}', 16)).toBe(0)
  })
  it('anything that prints, or may, is not one', () => {
    for (const t of ['\\begin{algorithm}[H]\n\\KwIn{x}\n\\end{algorithm}', '\\noindent\\rule{\\textwidth}{0.4pt}', '\\appendix text', '\\maketitle', '\\mycommand', 'Plain words']) {
      expect(silentRaw(t, 16), t).toBeNull()
    }
  })
})

describe('LaTeX blocks shown as their picture from the PDF', () => {
  it('a block the page view cannot draw is one', () => {
    expect(pictureWanted('\\begin{algorithm}[H]\n\\KwIn{x}\n\\end{algorithm}', 'report')).toBe(true)
    expect(pictureWanted('\\begin{tikzpicture}\\draw (0,0) -- (1,1);\\end{tikzpicture}', 'article')).toBe(true)
    expect(pictureWanted('\\printbibliography', 'book')).toBe(true)
  })
  it('what is drawn by other means, or prints nothing, is not', () => {
    for (const t of ['\\tableofcontents', '\\newpage', '\\begin{verbatim}\nx = 1\n\\end{verbatim}', '\\begin{thebibliography}{9}\n\\bibitem{a} A.\n\\end{thebibliography}',
      '\\appendix', '\\vspace{1cm}', '% only a comment', '  ']) {
      expect(pictureWanted(t, 'article'), t).toBe(false)
    }
    // A CV and a poster have their own views.
    expect(pictureWanted('\\cventry{2020}{Job}{Firm}{City}{}{}', 'moderncv')).toBe(false)
    expect(pictureWanted('\\block{Title}{Text}', 'tikzposter')).toBe(false)
  })
})
