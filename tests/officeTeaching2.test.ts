// Teaching (2) and the elements added with it: exam paper, quiz, report
// cards, timetable from a list, rubric scoring, the module outline's Gantt
// chart, business cards' logo and vCard QR code, infographic.
import { describe, expect, it } from 'vitest'
import {
  OFFICE_DEFAULTS, autoTimetable, cardVCard, officeLatex, officePackages, officeRender, officeToggle, quizTable,
  type AutoTimetableData, type RubricData,
} from '../src/core/office.ts'

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x))

describe('Exam paper', () => {
  it('prints a cover, the questions and their total', () => {
    const tex = officeLatex('exampaper', OFFICE_DEFAULTS.exampaper)
    expect(tex).toContain('Riverside Academy')
    expect(tex).toContain('Candidate number')
    expect(tex).toContain('Time allowed: 1 hour')
    expect(tex).toContain('Total marks: 9')
    expect(tex).toContain('\\hrulefill')
    expect(tex).not.toContain('ANSWER KEY')
  })
  it('the answer key: a page after the paper with the model answers', () => {
    const d = { ...OFFICE_DEFAULTS.exampaper, answerKey: true }
    const tex = officeLatex('exampaper', d)
    expect(tex).toContain('ANSWER KEY')
    expect(tex).toContain('Giant ionic lattice')
    expect(tex.indexOf('ANSWER KEY')).toBeGreaterThan(tex.lastIndexOf('END OF QUESTIONS') - 1)
    expect(officeRender('exampaper', d).more).toHaveLength(2)
  })
})

describe('Quiz', () => {
  it('a student\'s copy has circles and no ticks', () => {
    const t = quizTable(OFFICE_DEFAULTS.quiz)
    const cells = t.rows.flatMap(r => r.cells).join('\n')
    expect(cells).toContain('○  A  Evaporation')
    expect(cells).not.toContain('✓')
    expect(officeLatex('quiz', OFFICE_DEFAULTS.quiz)).toContain('\\bigcirc')
  })
  it('the teacher\'s copy ticks each correct answer', () => {
    const t = quizTable({ ...OFFICE_DEFAULTS.quiz, teacher: true })
    const cells = t.rows.flatMap(r => r.cells)
    expect(cells).toContain('✓  B  Condensation')
    expect(cells).toContain('✓  C  Transpiration')
    expect(cells).toContain('✓  False')
    expect(cells).toContain('✓  True')
    // Matching: each left item's letter is the row its right item is on.
    const match = t.rows.filter(r => /^\(\d\)/.test(r.cells[1]))
    for (const r of match) {
      const letter = /✓ ([A-D])/.exec(r.cells[1])![1]
      const right = t.rows.find(x => x.cells[2]?.startsWith(letter + ' '))!.cells[2].slice(3)
      const left = r.cells[1].replace(/^\(\d\) /, '').replace(/\s+✓.*$/, '')
      const pair = OFFICE_DEFAULTS.quiz.rows[3][2].split('|').map(p => p.split('=').map(x => x.trim())).find(p => p[0] === left)!
      expect(right).toBe(pair[1])
    }
    expect(t.title).toContain('teacher')
  })
})

describe('Rubric scoring', () => {
  it('old rubrics render as before (no Score column)', () => {
    const t = officeRender('rubric', OFFICE_DEFAULTS.rubric).table!
    expect(t.header).toEqual(['Criterion', 'Excellent (4)', 'Good (3)', 'Developing (2)', 'Beginning (1)'])
    expect(t.rows.every(r => !r.cells.some(c => c.startsWith('✓')))).toBe(true)
  })
  it('a click chooses a level, again un-chooses it; points from the level name', () => {
    const d = clone(OFFICE_DEFAULTS.rubric) as RubricData & Record<string, any>
    expect(officeToggle('rubric', d, 0, 1)).toBe(true)
    expect(officeToggle('rubric', d, 2, 3)).toBe(true)
    expect(d.scores).toEqual([0, null, 2])
    const t = officeRender('rubric', d).table!
    expect(t.header?.at(-1)).toBe('Score')
    expect(t.rows[0].cells[1].startsWith('✓')).toBe(true)
    expect(t.rows[0].cells.at(-1)).toBe('4')
    expect(t.rows.at(-1)!.cells.at(-1)).toBe('6 / 16')
    officeToggle('rubric', d, 0, 1); officeToggle('rubric', d, 2, 3)
    expect(d.scores).toBeUndefined()
    expect(officePackages(new Set(['rubric']))).toContain('amssymb')
  })
})

describe('Report cards', () => {
  it('a card each student, a page each', () => {
    const o = officeRender('reportcards', OFFICE_DEFAULTS.reportcards)
    expect(o.viewNote).toMatch(/^2 report cards/)
    expect(o.latex!.match(/Report card/g)).toHaveLength(2)
    expect(o.latex).toContain('\\clearpage')
    expect(o.latex).toContain('Head of Year')
    expect(officeLatex('reportcards', { ...OFFICE_DEFAULTS.reportcards, perPage: false })).not.toContain('\\clearpage')
  })
})

describe('Timetable from a list', () => {
  const clashes = (d: AutoTimetableData) => {
    const { placed } = autoTimetable(d)
    const seen = new Set<string>()
    let bad = 0
    for (const p of placed) for (let k = 0; k < p.len; k++) for (const [i, kind] of [[0, 'c'], [1, 't'], [2, 'r']] as const) {
      const key = `${kind}|${d.rows[p.row][i]}|${p.day}|${p.period + k}`
      if (seen.has(key)) bad++
      seen.add(key)
    }
    return bad
  }
  it('places every session, never a teacher, room or class twice in one period', () => {
    const d = OFFICE_DEFAULTS.autotimetable
    const r = autoTimetable(d)
    expect(r.unplaced).toEqual([])
    expect(r.placed).toHaveLength(13)
    expect(clashes(d)).toBe(0)
    expect(officeLatex('autotimetable', d)).toContain('Every session placed')
  })
  it('is the same each time and reports what cannot fit', () => {
    const d = { ...OFFICE_DEFAULTS.autotimetable, periods: 2, rows: [['A', 'T1', 'R1', '6', '2'], ['B', 'T1', 'R2', '1', '1']] }
    expect(JSON.stringify(autoTimetable(d))).toBe(JSON.stringify(autoTimetable(d)))
    const r = autoTimetable(d)
    expect(r.unplaced.length).toBe(2)
    expect(clashes(d)).toBe(0)
    expect(officeRender('autotimetable', d).table!.note).toContain('Could not be placed')
  })
  it('spreads a module\'s sessions over different days', () => {
    const { placed } = autoTimetable(OFFICE_DEFAULTS.autotimetable)
    const qm = placed.filter(p => p.row === 0).map(p => p.day)
    expect(new Set(qm).size).toBe(qm.length)
  })
})

describe('Module outline Gantt chart', () => {
  it('only when asked: the table then a TikZ chart', () => {
    expect(officeRender('moduleoutline', OFFICE_DEFAULTS.moduleoutline).drawing).toBeUndefined()
    const o = officeRender('moduleoutline', { ...OFFICE_DEFAULTS.moduleoutline, gantt: true })
    expect(o.table).toBeDefined()
    expect(o.drawing).toBeDefined()
    expect(o.latex).toContain('\\begin{tabularx}')
    expect(o.latex).toContain('\\begin{tikzpicture}')
    expect(o.latex!.indexOf('tabularx')).toBeLessThan(o.latex!.indexOf('tikzpicture'))
  })
})

describe('Business cards: logo and vCard QR code', () => {
  it('a vCard 3.0 for each card, set with \\qrcode', () => {
    const d = { ...OFFICE_DEFAULTS.cards, qr: true, logo: 'logo.png' }
    const v = cardVCard(d, d.rows[0])
    expect(v.split('\n')).toEqual(expect.arrayContaining(['BEGIN:VCARD', 'VERSION:3.0', 'FN:Jane Smith', 'ORG:Northbridge Consulting Ltd', 'TITLE:Managing Director',
      'TEL;TYPE=WORK,VOICE:0117 496 0123', 'EMAIL;TYPE=INTERNET:jane@northbridge.example', 'URL:northbridge.example', 'END:VCARD']))
    expect(v).toContain('ADR;TYPE=WORK:;;12 Harbour Street\\, Bristol BS1 4QA')
    const tex = officeLatex('cards', d)
    expect(tex).toContain('\\qrcode[height=17mm]{BEGIN:VCARD\\?VERSION:3.0')
    expect(tex).toContain('\\IfFileExists{logo.png}{\\includegraphics')
    expect(officePackages(new Set(['cards']))).toEqual(expect.arrayContaining(['qrcode', 'graphicx']))
    expect(officeRender('cards', d).drawing!.shapes.some(s => s.t === 'path')).toBe(true)
    expect(officeLatex('cards', OFFICE_DEFAULTS.cards)).not.toContain('\\qrcode')
  })
})

describe('Infographic', () => {
  it('tiles with a fontawesome5 icon, a big number and a caption', () => {
    const tex = officeLatex('infographic', OFFICE_DEFAULTS.infographic)
    expect(tex).toContain('\\faIcon{graduation-cap}')
    expect(tex).toContain('94 \\%')
    expect(tex).toContain('pass rate at GCSE')
    expect(officePackages(new Set(['infographic']))).toEqual(expect.arrayContaining(['tikz', 'fontawesome5']))
  })
})
