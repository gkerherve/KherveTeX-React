// A short document for each of the classes added in v690: extarticle and
// extreport (any type size), artikel3, IEEEconf, amsproc, nature, octavo.
import * as M from '../model.ts'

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
