// An exam's blocks read (core/exam.ts) and written back (serializer.ts):
// the Edit window must give back the same LaTeX when nothing is changed.
import { describe, expect, it } from 'vitest'
import { isExamCover, isQuestionsBlock, parseExamCover, parseQuestions } from '../src/core/exam.ts'
import { examCoverLatex, examQuestionsLatex } from '../src/core/serializer.ts'
import { examPaper } from '../src/core/exampleDocs/teaching.ts'

const raws = examPaper().children.flatMap(b => (b.type === 'RawLatex' ? [b.text] : []))
const cover = raws[0]
const questions = raws[1]

describe('exam blocks', () => {
  it('reads and writes the example questions unchanged', () => {
    expect(isQuestionsBlock(questions)).toBe(true)
    const q = parseQuestions(questions)!
    expect(q).toHaveLength(4)
    expect(q[0].parts.map(p => p.points)).toEqual([2, 4])
    expect(q[3].box).toBe('5em')
    expect(examQuestionsLatex(q)).toBe(questions)
  })

  it('reads and writes the example cover unchanged', () => {
    expect(isExamCover(cover)).toBe(true)
    const c = parseExamCover(cover)!
    expect(c).toMatchObject({ double: true, name: 'Name', grades: true })
    expect(c.note).toMatch(/^Answer every question/)
    expect(examCoverLatex(c)).toBe(cover)
  })

  it('writes a new question with parts, answers and a box', () => {
    const tex = examQuestionsLatex([{ points: 0, text: 'Q', solution: '', box: '3cm', parts: [{ points: 2, text: 'P', solution: 'A' }] }])
    expect(tex).toBe('\\begin{questions}\n\\question Q\n\\begin{parts}\n\\part[2] P\n\\begin{solution}A\\end{solution}\n\\end{parts}\n'
      + '\\makeemptybox{3cm}\n\\end{questions}')
    expect(parseQuestions(tex)![0].parts[0].solution).toBe('A')
  })

  it('leaves out the parts of a cover turned off', () => {
    expect(examCoverLatex({ note: '', double: false, name: '', grades: true })).toBe('\\begin{center}\\gradetable[h][questions]\\end{center}')
    expect(examCoverLatex({ note: 'Hi', double: false, name: '', grades: false })).toBe('\\begin{center}\\fbox{\\parbox{0.85\\textwidth}{\\centering Hi}}\\end{center}')
  })
})
