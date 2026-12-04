// Gallery examples for teachers and lecturers, built from Office ▸ Teaching's
// elements (core/office.ts) as a user inserts them, with a little text.
import * as M from '../model.ts'
import { OFFICE_DEFAULTS, type OfficeKind } from '../office.ts'
import { widgetText, type WidgetKind } from '../widgets.ts'

const t = (s: string) => [M.text(s)]
const p = (s: string) => M.paragraph(t(s))
const h = (s: string) => M.section(1, t(s))
const el = (k: OfficeKind, more: Record<string, unknown> = {}) =>
  M.rawLatex(widgetText(k as WidgetKind, { ...(OFFICE_DEFAULTS as unknown as Record<string, object>)[k], ...more } as never))
const meta = (title: string) => M.docMeta({ title, documentclass: 'article', body_font_pt: 11 })

// A lesson plan with the worksheet it hands out.
export function lessonPlanPack(): M.Document {
  return M.document([
    el('lessonplan'),
    M.rawLatex('\\newpage'),
    el('worksheet', { title: 'Photosynthesis - check your understanding', rows: [
      ['Name the gas plants take in for photosynthesis.', '1'], ['Write the word equation for photosynthesis.', '2'],
      ['Why did the pondweed give off more bubbles in bright light?', '2'], ['Why are most leaves green?', '1']] }),
  ], meta('Lesson plan: Photosynthesis'))
}

// A form tutor's organiser: the week, where everyone sits, the marks so far.
export function classOrganiser(): M.Document {
  return M.document([
    h('Class 9B - organiser'), p('Everything for the term in one place: the week\'s timetable, the seating plan and the marks so far.'),
    el('classtimetable'), el('seating'), el('gradebook'),
  ], meta('Class 9B organiser'))
}

// End-of-term reports: how work was marked, the comments, a certificate.
export function termReports(): M.Document {
  return M.document([
    el('rubric'), el('reportcomments'),
    M.rawLatex('\\newpage'),
    el('certificate', { title: 'Certificate of Achievement', presented: 'This certificate is presented to', name: 'Chen Wei',
      reason: 'for outstanding effort and progress in Science this term', date: '18 December 2026', signer: 'Mrs A. Patel, Head of Science' }),
  ], meta('End-of-term reports'))
}

// A module handbook: the weeks, the reading, the assessment and its marking.
export function moduleHandbook(): M.Document {
  return M.document([
    el('moduleoutline'), el('readinglist'),
    M.rawLatex('\\newpage'),
    el('assessbrief'), el('markscheme'),
  ], meta('CHEM2041 Surface Science - module handbook'))
}

// A teaching lab's register and the scheme its reports are marked by.
export function labRegister(): M.Document {
  return M.document([
    h('Teaching laboratory'), p('Sign in at each session. Lab reports are marked against the scheme below; feedback is returned within three weeks.'),
    el('attendance'), el('markscheme'),
  ], meta('CHEM2041 laboratory register'))
}
