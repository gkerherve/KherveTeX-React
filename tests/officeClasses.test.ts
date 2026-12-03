// The office classes (v693): akletter, curve, meetingmins - what the
// serializer adds for each so a kTeX document compiles in it, and what
// the page view reads from the preamble to paint around the title.
import { describe, expect, it } from 'vitest'
import * as M from '../src/core/model.ts'
import { serializeDocument } from '../src/core/serializer.ts'
import { businessLetter, curveCv, minutesOfMeeting } from '../src/core/exampleDocs/moreClasses.ts'
import { curveHead, minutesHead, plainMinutes } from '../src/editor/minutesHead.ts'

describe('meetingmins', () => {
  it('heads the minutes with the title unless a committee is set', () => {
    const tex = serializeDocument(minutesOfMeeting())
    expect(tex).toContain('\\documentclass{meetingmins}')
    expect(tex).toContain('\\@ifundefined{@committee}{\\def\\@committee{\\@title}}{}')
    expect(tex).toContain('\\setpresent{')
  })
  it('reads the date and who came as the class prints them', () => {
    const pre = '\\setpresent{\\chair{Sarah Okafor}, \\secretary{Tom~Lindqvist}, \\role{Raj Patel}{Treasurer}}\n\\setabsent{Anna Kowalski}\n\\setdate{2 December 2026}\n'
    expect(minutesHead(pre, '')).toEqual({
      heading: 'Minutes for', date: '2 December 2026',
      items: [['Present:', 'Sarah Okafor (Chair), Tom Lindqvist (Secretary), Raj Patel (Treasurer)'], ['Absent:', 'Anna Kowalski']],
    })
    // Present is always printed; Absent only when someone was.
    expect(minutesHead('', '').items).toEqual([['Present:', '']])
    expect(minutesHead('', '').date).toBeNull()
    expect(minutesHead(pre, 'agenda')).toMatchObject({ heading: 'Agenda for', items: [] })
    expect(minutesHead(pre, 'notes').heading).toBe('Notes for')
  })
  it('keeps the text of a name list', () => {
    expect(plainMinutes('A~B, C \\& D, {\\bfseries E}')).toBe('A B, C & D, E')
  })
})

describe('curve', () => {
  it('sets each rubric from a file, as \\makerubric does', () => {
    const tex = serializeDocument(curveCv())
    expect(tex).toContain('\\RenewDocumentEnvironment{rubric}{m +b}')
    expect(tex).toContain('\\makerubric{\\jobname-rubric\\the\\kt@rubn}')
    expect(tex).toContain('\\begin{rubric}{Experience}')
  })
  it('reads the headers and subtitle', () => {
    const pre = '\\subtitle{Office Manager}\n\\leftheader{14 Elm Grove\\\\Manchester}\n\\rightheader{07700 900 418\\\\[2pt]me@example.org}\n'
    expect(curveHead(pre, true)).toEqual({ left: ['14 Elm Grove', 'Manchester'], right: ['07700 900 418', 'me@example.org'], subtitle: 'Office Manager' })
    // Without \makeheaders the headers are not printed.
    expect(curveHead(pre, false)).toEqual({ left: [], right: [], subtitle: 'Office Manager' })
  })
})

describe('akletter', () => {
  it('is a letter: a \\maketitle stand-in and the header on its first page', () => {
    const doc = businessLetter()
    const tex = serializeDocument(doc)
    expect(tex).toContain('\\documentclass{akletter}')
    expect(tex).toContain('\\providecommand{\\maketitle}')
    const withHeader = M.document(doc.children, { ...doc.meta, header_footer: { ...(doc.meta.header_footer ?? {}), footer: 'Page {PAGE}' } } as M.DocMeta)
    expect(serializeDocument(withHeader)).toContain('\\fancypagestyle{firstpage}')
  })
})
