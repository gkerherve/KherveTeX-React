// The probe document scripts/measure_class_looks.py compiles for a class:
// every style kTeX sets (title block, headings 1-5, body text) with marked
// words, written by kTeX's own serializer, so what is measured is what
// kTeX's documents get.
//   npx tsx scripts/class_probe.mts <class> <pt> [nocorr] [levels=N] [margin_left_cm=N] [page_size=X] > document.tex
import * as M from '../src/core/model.ts'
import { serializeDocument } from '../src/core/serializer.ts'

const [cls, ptArg, ...rest] = process.argv.slice(2)
const pt = Number(ptArg) || 12
const flags = new Set(rest.filter(r => !r.includes('=')))
const opts = Object.fromEntries(rest.filter(r => r.includes('=')).map(r => r.split('=')))
const levels = Number(opts.levels) || 5
const FILL = 'Bodyfill words run along here so that this paragraph is long enough to wrap across several lines of the page and show the baseline '
  + 'distance and the justification of the class in use, whichever column width it may choose. '
const T = (s: string) => [M.text(s)]
const para = (tag: string, n = 2) => M.paragraph(T(`${tag} ` + FILL.repeat(n)))
let kids: M.Block[] = [
  M.title(T('Titlemark Words')), M.author(T('Authormark Person')), M.affiliation(T('Affilmark University')),
  ...(flags.has('nocorr') ? [] : [M.correspondence(T('Corrmark Address'))]),
  M.abstract(T('Abstractmark ' + FILL)), M.keywords(T('Keywordmark, words')),
]
if (cls === 'beamer') kids.push(M.frame(T('Framemark Slide')))
kids.push(
  M.section(1, T('Hoenmark Heading')), para('Paraonemark'), para('Paratwomark'),
  M.section(2, T('Htwomark Heading')), para('Parathree'),
  M.section(3, T('Hthreemark Heading')), para('Parafour'),
  M.section(4, T('Hfourmark Heading')), para('Parafive'),
  M.section(5, T('Hfivemark Heading')), para('Parasix'),
)
;['Haonemark', 'Hatwomark', 'Hathreemark', 'Hafourmark', 'Hafivemark'].forEach((mark, i) => kids.push(M.section(i + 1, T(`${mark} Heading`)), para('Parathen')))
for (let i = 0; i < 30; i++) kids.push(para('Tailmark'))
kids = kids.filter(k => !(k.type === 'Section' && k.level > levels))
const meta = M.docMeta({ title: 'Titlemark Words', author: 'Authormark Person', documentclass: cls, body_font_pt: pt,
  ...(opts.margin_left_cm ? { margin_left_cm: Number(opts.margin_left_cm) } : {}), ...(opts.page_size ? { page_size: opts.page_size } : {}) })
process.stdout.write(serializeDocument(M.document(kids, meta)))
