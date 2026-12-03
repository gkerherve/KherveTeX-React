// A short document for each of the classes added in v690: extarticle and
// extreport (any type size), artikel3, IEEEconf, amsproc, nature, octavo;
// and the office ones of v693: akletter, curve, meetingmins.
import * as M from '../model.ts'
import { widgetText } from '../widgets.ts'

const t = (s: string) => [M.text(s)]
const p = (s: string) => M.paragraph(t(s))
const h = (level: number, s: string) => M.section(level, t(s))
const meta = (o: Partial<M.DocMeta>) => M.docMeta({ ...o })

// Large print (extarticle, 14 pt): a handout easy to read.
export function largePrintHandout(): M.Document {
  return M.document([
    M.title(t('Getting Started with the Community Garden')), M.author(t('Riverside Allotment Society')),
    h(1, 'Welcome'),
    p('Thank you for taking a plot this season. This handout is printed in large type so that everyone can read it comfortably, at home or on the plot.'),
    h(1, 'Before you dig'),
    p('Check the plot map at the gate for your number and its boundaries. Paths between plots stay clear for wheelchairs and wheelbarrows alike.'),
    M.list(false, [M.listItem(t('Tools are kept in the green shed; please return them clean.')), M.listItem(t('Water butts refill from the roof, so use the hose only in dry spells.')),
      M.listItem(t('Compost bays are numbered: fresh material goes in bay one.'))]),
    h(1, 'Who to ask'),
    p('The plot secretary is at the shed every Saturday morning from nine until noon, and is glad to help with anything from seeds to slugs.'),
  ], meta({ documentclass: 'extarticle', body_font_pt: 14, title: 'Getting Started with the Community Garden', author: 'Riverside Allotment Society' }))
}

// extreport at 14 pt: a report with chapters in large type.
export function largePrintReport(): M.Document {
  return M.document([
    M.title(t('Annual Review of the Village Library')), M.author(t('The Library Committee')),
    M.abstract(t('A year of new members, longer opening hours and the first reading group for children, set out chapter by chapter in large print.')),
    h(1, 'Members and visits'),
    p('Membership grew from 412 to 487 over the year. Saturday mornings remain the busiest time, and the new Tuesday evening opening drew a steady crowd of commuters.'),
    h(2, 'Lending'),
    p('Large-print books and audiobooks were borrowed more than ever, which is why this review is printed in a larger type as well.'),
    h(1, 'Activities'),
    p('The children\'s reading group met every fortnight. Twelve readers finished the summer challenge and chose the next term\'s books themselves.'),
    h(1, 'Next year'),
    p('The committee hopes to add a home delivery round for readers who cannot reach the library, run by volunteers on bicycles.'),
  ], meta({ documentclass: 'extreport', body_font_pt: 14, title: 'Annual Review of the Village Library', author: 'The Library Committee' }))
}

// artikel3: a quiet article, spaced paragraphs without indents.
export function artikelNote(): M.Document {
  return M.document([
    M.title(t('Measuring Rainfall on a School Roof')), M.author(t('Year 9 Science Club')),
    h(1, 'Aim'),
    p('We wanted to know how much rain falls on the school roof in a month, and how much of it could be collected for the greenhouse.'),
    h(1, 'Method'),
    p('A rain gauge was fixed beside the roof gutter and read every morning at eight. The roof area was taken from the building plans.'),
    M.mathBlock('V = A \\times h', true, 'eq:volume'),
    p('Here V is the volume collected, A the roof area and h the depth of rain measured in the gauge.'),
    h(1, 'Results'),
    p('In October the gauge measured 87 mm of rain. With a roof of 420 square metres this comes to more than thirty-six thousand litres.'),
  ], meta({ documentclass: 'artikel3', body_font_pt: 11, title: 'Measuring Rainfall on a School Roof', author: 'Year 9 Science Club' }))
}

// IEEEconf: a two-column conference paper.
export function ieeeConfPaper(): M.Document {
  return M.document([
    M.title(t('Low-Power Wake-Up Radio for Field Sensors')), M.author(t('Samira Haddad and Tom Ellis')), M.affiliation(t('Department of Electronic Engineering, Northfield University')),
    M.abstract(t('We present a wake-up receiver that keeps a field sensor asleep until a radio tone addresses it. The prototype draws 4.2 microwatts while listening and wakes within 30 ms.')),
    M.keywords(t('wake-up radio, sensor networks, low power')),
    h(1, 'Introduction'),
    p('Battery-powered sensors in remote fields spend most of their energy listening for messages that rarely come. A dedicated wake-up receiver removes that cost.'),
    h(1, 'Design'),
    p('The receiver detects an on-off keyed tone with a passive envelope detector followed by a comparator. Only an address match wakes the main microcontroller.'),
    M.mathBlock('P_{\\mathrm{avg}} = P_{\\mathrm{listen}} + f_{\\mathrm{wake}} E_{\\mathrm{wake}}', true, 'eq:power'),
    h(1, 'Results'),
    p('Over a month in a vineyard the sensors woke 1,240 times with no false wake-ups, and the batteries are expected to last more than five years.'),
    h(1, 'Conclusion'),
    p('A wake-up radio lets field sensors answer within milliseconds while sleeping almost all of the time.'),
  ], meta({ documentclass: 'IEEEconf', class_options: 'letterpaper, 10 pt, conference', title: 'Low-Power Wake-Up Radio for Field Sensors', author: 'Samira Haddad and Tom Ellis' }))
}

// amsproc: a short proceedings paper with a theorem.
export function amsProceedings(): M.Document {
  return M.document([
    M.title(t('A Note on Sums of Two Squares')), M.author(t('Elena Petrova')),
    M.abstract(t('We give a short proof of Fermat\'s theorem on primes that are sums of two squares, following the one-sentence argument of Zagier.')),
    h(1, 'The theorem'),
    M.theorem('theorem', 'Fermat', [M.text('An odd prime '), M.mathInline('p'), M.text(' is a sum of two squares if and only if '), M.mathInline('p \\equiv 1 \\pmod 4'), M.text('.')]),
    p('One direction is immediate, since every square is congruent to 0 or 1 modulo 4. The other direction is the heart of the matter.'),
    h(1, 'Zagier\'s involution'),
    p('Consider the finite set of triples of positive integers with x squared plus four times y z equal to p. An explicit involution on this set has exactly one fixed point.'),
    M.mathBlock('S = \\{(x, y, z) \\in \\mathbb{N}^3 : x^2 + 4yz = p\\}', false, null),
    p('An involution with one fixed point on a finite set means the set has odd size, so the obvious involution swapping y and z also has a fixed point, which gives the two squares.'),
  ], meta({ documentclass: 'amsproc', title: 'A Note on Sums of Two Squares', author: 'Elena Petrova' }))
}

// nature: a manuscript as Nature asks for it.
export function natureManuscript(): M.Document {
  return M.document([
    M.title(t('Honeybees Navigate by Polarised Light under Cloud')), M.author(t('Lucas Moreau and Aiko Tanaka')),
    M.abstract(t('Foraging honeybees keep their course on overcast days. Using a rotating polariser over an observation hive we show that the waggle dance follows the polarisation of light that passes through thin cloud.')),
    p('Honeybees tell their nestmates where food lies through the waggle dance, whose angle encodes the direction of the food relative to the sun. How bees keep their bearing when the sun is hidden has long been debated.'),
    h(1, 'Results'),
    p('When the polariser above the hive was turned by 30 degrees, the dances turned by 28 degrees on average, across 214 dances recorded on 11 overcast days.'),
    h(1, 'Methods'),
    p('An observation hive was placed under a motorised linear polariser. Dances were filmed at 60 frames per second and their angles measured automatically.'),
  ], meta({ documentclass: 'nature', title: 'Honeybees Navigate by Polarised Light under Cloud', author: 'Lucas Moreau and Aiko Tanaka' }))
}

// octavo: a small book with chapters.
export function octavoBook(): M.Document {
  return M.document([
    M.title(t('The Lighthouse Keeper\'s Almanac')), M.author(t('Margaret Holloway')),
    h(1, 'Winter'),
    p('The lamp was lit at four in the afternoon in the depth of winter, and the keeper climbed the hundred and twelve steps with a can of oil in each hand.'),
    p('From the gallery the sea looked black and smooth, and the lights of the fishing boats moved slowly along the horizon like a string of beads.'),
    h(1, 'Spring'),
    p('With the longer days came the first visitors, walking out along the causeway at low tide to ask whether they might see the great lens turning.'),
    p('The keeper showed them the brass and the glass, and told them how the light could be seen from twenty miles out on a clear night.'),
  ], meta({ documentclass: 'octavo', title: 'The Lighthouse Keeper\'s Almanac', author: 'Margaret Holloway' }))
}

// akletter: an office letter on a letterhead, with the references line.
export function businessLetter(): M.Document {
  return M.document([
    M.rawLatex('\\begin{letter}{Mr Daniel Price\\\\Purchasing Department\\\\Harbour Engineering Ltd\\\\4 Quay Street\\\\Bristol BS1 4DJ}\n\\opening{Dear Mr Price,}'),
    p('Thank you for your order of 18 November for forty office chairs and ten height-adjustable desks. I am writing to confirm the delivery arrangements we discussed on the telephone this morning.'),
    p('The chairs will be delivered on Tuesday 9 December between 8 and 10 am, and the desks on the following Thursday. Our fitters will assemble the desks on site and take the packaging away with them.'),
    M.list(false, [M.listItem(t('Delivery is to the goods entrance on Quay Street; please let reception know.')),
      M.listItem(t('Each delivery needs about two hours, with lift access to the second floor.')),
      M.listItem(t('The invoice follows by post once both deliveries are complete.'))]),
    p('If either date does not suit you, please call me on the number above and we will find another.'),
    M.rawLatex('\\closing{Yours sincerely,}\n\\cc{Accounts, Harbour Engineering Ltd}\n\\end{letter}'),
  ], meta({
    documentclass: 'akletter', body_font_pt: 11, title: '', author: '',
    preamble_extras: '\\name{Helen Carter}\n\\signature{Helen Carter\\\\Customer Services Manager}\n'
      + '\\telephone{0113 496 0123}\n\\telefax{0113 496 0124}\n\\email{h.carter@northgate.example}\n\\yref{Order 5521}\n\\myref{HC/0417}\n'
      + '\\subject{Delivery of your order of 18 November}\n\\date{2 December 2026}\n'
      + '\\AtBeginDocument{\\sbox{\\firm}{Northgate Office Supplies}'
      + '\\sbox{\\firmreturn}{\\underline{\\scriptsize\\hskip5mm Northgate Office Supplies \\textperiodcentered\\ 12 Mill Lane \\textperiodcentered\\ Leeds LS1 4AB\\hskip5mm}}'
      + '\\sbox{\\FIRMHEAD}{\\parbox{\\textwidth}{{\\Large\\bfseries Northgate Office Supplies}\\hfill '
      + '{\\small 12 Mill Lane, Leeds LS1 4AB}\\\\[-0.6ex]\\rule{\\textwidth}{0.6pt}}}'
      + '\\sbox{\\firmfoot}{\\parbox{\\textwidth}{\\centering\\footnotesize Northgate Office Supplies Ltd \\textperiodcentered\\ '
      + 'Registered in England No.\\ 04417215 \\textperiodcentered\\ VAT GB 271 4419 06}}}\n',
  }))
}

// curve: a CV in rubrics, the dates in the margin - each a CV Section
// element (office.ts), edited in its own window.
const section = (title: string, rows: string[][]) => M.rawLatex(widgetText('cvsection', { title, rows }))

export function curveCv(): M.Document {
  return M.document([
    M.title(t('Priya Raman')),
    section('Experience', [
      ['2022–', 'Office Manager', 'Calder & Webb Architects, Manchester. Runs a studio of 35: facilities, budgets, suppliers and the move to new premises in 2024.'],
      ['2018–2022', 'Team Administrator', 'Northern Rail Projects. Diaries, travel and meetings for a project board of eight.'],
      ['2016–2018', 'Receptionist', 'Albert Square Dental Practice.'],
    ]),
    section('Education', [
      ['2016', '', 'Level 3 Diploma in Business Administration, Manchester College.'],
      ['2014', '', 'A levels: English, Business Studies, Psychology.'],
    ]),
    section('Skills', [
      ['Office', '', 'Word, Excel (pivot tables, macros), PowerPoint, Outlook, SharePoint.'],
      ['Finance', '', 'Purchase ledger, Sage 50, budgets up to £400,000.'],
      ['Languages', '', 'English (native), Tamil (fluent), French (conversational).'],
    ]),
    section('Interests', [['', '', 'Fell running, community choir, restoring old furniture.']]),
  ], meta({
    documentclass: 'curve', body_font_pt: 11, title: 'Priya Raman', author: '',
    preamble_extras: '\\subtitle{Office Manager}\n\\leftheader{14 Elm Grove\\\\Manchester M20 6RT}\n'
      + '\\rightheader{07700 900 418\\\\priya.raman@example.org}\n\\AtBeginDocument{\\makeheaders[c]}\n',
  }))
}

// meetingmins: the minutes of a meeting, the committee and who came.
export function minutesOfMeeting(): M.Document {
  return M.document([
    M.title(t('Riverside Business Park Tenants\' Committee')),
    h(1, 'Minutes of the last meeting'),
    p('The minutes of the meeting of 4 November were approved without change.'),
    h(1, 'Car parking'),
    p('The landlord has agreed to repaint the bays in the north car park during the Christmas closure. Visitors\' spaces will move next to the main entrance.'),
    M.list(true, [M.listItem(t('Sarah Okafor to tell all tenants of the closure dates by 12 December.')),
      M.listItem(t('Tom Lindqvist to ask the landlord about two electric charging points.'))]),
    h(1, 'Security'),
    p('There were no incidents in November. The new gate fob system is working well; four tenants still need fobs for new staff.'),
    h(1, 'Any other business'),
    p('The committee thanked James Mitchell, who leaves the park at the end of the year, for six years as treasurer.'),
    h(1, 'Next meeting'),
    p('The next meeting is on Thursday 8 January at 10 am in the Unit 4 meeting room.'),
  ], meta({
    documentclass: 'meetingmins', body_font_pt: 11, title: 'Riverside Business Park Tenants\' Committee', author: '',
    preamble_extras: '\\setmembers{\\chair{Sarah Okafor}, \\secretary{Tom Lindqvist}, James Mitchell, Anna Kowalski, Raj Patel}\n'
      + '\\setpresent{\\chair{Sarah Okafor}, \\secretary{Tom Lindqvist}, James Mitchell, Raj Patel}\n'
      + '\\setabsent{Anna Kowalski}\n\\setdate{2 December 2026}\n',
  }))
}
