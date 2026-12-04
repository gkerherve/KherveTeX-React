// Admin & Office (with the accountants' elements) and Science's Fields
// drop-downs (chemical engineering, architecture, earth science). Each element they insert has
// its own contextual tab (Edit…, its options, Move, Delete, Close) that
// opens whenever it is selected, whether or not its main tab is shown.
import { OFFICE_NAMES, type OfficeKind } from '../core/office.ts'
import type { Command, RibbonTab } from './ribbonModel.ts'
import type { Tip } from './tooltips.ts'

// The tabs hidden unless the user turns them on (Settings ▸ Ribbon): Draw
// (pens and ink) is for a tablet or a touch screen.
export const OPTIONAL_TABS: string[] = ['Draw']

const T = (title: string, what: string, latex = ''): Tip => ({ title, what, latex })
const ELEMENT = ' Click it on the page to select it: its own tab opens, Edit… (or a double-click) changes it, Move up / Move down or the grip moves it, Delete or its × removes it, and Close puts the caret after it.'

// [kind, short tip, long help, what it becomes in the PDF]
const ABOUT: [OfficeKind, string, string, string][] = [
  ['letterhead', 'Your organisation\'s name, tagline, address and contact line across the top', 'A letterhead for letters, quotes and reports: the organisation\'s name and tagline on a coloured band, or centred with a rule, or beside a side bar, with the address and contact details. Edit… changes the text, the Letterhead tab the style and colour.', 'A TikZ drawing the full width of the text.'],
  ['signature', 'Signature lines with names and roles, side by side', 'One to four signature lines side by side, each with the name and role under it, and an optional dated line - for contracts, approvals and minutes.', 'A TikZ drawing.'],
  ['formfields', 'A form that is filled in in any PDF reader', 'A fillable PDF form: text boxes, multi-line boxes, tick boxes and drop-down choices, each with its label. In the PDF they are real form fields: type in them in Acrobat, Preview or a browser, then save or print.', 'hyperref\'s Form environment with \\TextField, \\CheckBox and \\ChoiceMenu.'],
  ['agenda', 'A numbered meeting agenda with times and leads', 'A meeting agenda: title, date, time and place, then the numbered items with their start time and who leads each.', 'A booktabs table.'],
  ['actions', 'Who does what by when, with a coloured status', 'Action items from a meeting: the action, its owner, the due date and its status - Open (red), In progress (orange), Done (green) or Late.', 'A booktabs table with coloured status.'],
  ['certificate', 'A framed certificate with name, reason, date and signature', 'A certificate of achievement, attendance or thanks: a double frame in the accent colour, the title, the person\'s name, what it is for, the date and the signature line, with a seal.', 'A TikZ drawing, landscape in shape.'],
  ['stamp', 'A tilted rubber stamp: APPROVED, PAID, DRAFT...', 'A rubber stamp, tilted, with a word (APPROVED, PAID, RECEIVED, DRAFT, CONFIDENTIAL...) and a second line such as the date.', 'A TikZ drawing.'],
  ['calendar', 'A month, week or day calendar with your events', 'A calendar of a month, a week (hour by hour) or a day (its schedule, to-do list and notes): choose the year, month and day, whether weeks start on Monday, and add events on their days - start one with its time ("09:30 Seminar") to place it in the hours; weekends are shaded.', 'A TikZ drawing.'],
  ['fintable', 'Profit and loss, balance sheet or cash flow, adding itself up', 'A financial statement: headings, lines, subtotals and totals for one to three years. Leave a subtotal or total empty and it adds itself up; figures get thousands separators and the currency sign, negatives go in brackets, the total is double-ruled.', 'A booktabs table with numbers right-aligned.'],
  ['invoice', 'An invoice: items, VAT and total worked out', 'An invoice: who it is from and to, its number, date and due date, the items with quantity and unit price; the amounts, the subtotal, the VAT or tax and the total due are worked out. Payment terms go in the notes.', 'Two address blocks and a booktabs table.'],
  ['budget', 'Budget against actual, with variance and % used', 'Budget against actual for each category: the variance (green under budget, red over), the percentage used and the totals are worked out.', 'A booktabs table.'],
  ['loan', 'A loan or mortgage repayment schedule', 'A loan or mortgage: the amount, the yearly rate, the term and how often it is paid. Shows the payment, the total interest and, year by year, what is paid, the interest, the capital repaid and the balance left.', 'A booktabs table.'],
  ['kpi', 'Key figures as cards with their change', 'Key performance indicators as cards: a label, the figure and its change, green when up and red when down (start a label with ! when down is good, as for churn or costs).', 'A TikZ drawing.'],
  ['waterfall', 'How a starting figure becomes the final one', 'A waterfall (bridge) chart: a starting figure, the rises in green and falls in red, and the end figure - cash flow, profit bridge, headcount...', 'A TikZ drawing.'],
  ['quote', 'A quote or estimate: items, VAT and total, valid until a date', 'A quote (or estimate) for a client: who it is from and for, its number, date and the date it is valid until, the items with quantity and unit price; the amounts, VAT and total are worked out, with an optional line for the client to sign and date to accept it.', 'Two address blocks and a booktabs table.'],
  ['expenses', 'An expense claim: receipts, totals by category', 'An expense claim: each receipt with its date, what it was, its category (travel, meals...) and amount; the totals by category and the total claimed are worked out, with lines for the claimant and the approver to sign.', 'A booktabs table.'],
  ['timesheet', 'Hours on each task, the total and what they come to', 'A timesheet: the hours on each task, day by day; the total hours and, with an hourly rate, what they come to are worked out, with lines to sign and approve.', 'A booktabs table.'],
  ['orgchart', 'Who reports to whom, as boxes joined by lines', 'An organisation chart: each person with their role, their team spread out under them and joined by lines. In Edit… list the people and who each reports to; the chart lays itself out.', 'A TikZ drawing.'],
  ['swot', 'Strengths, weaknesses, opportunities, threats: four coloured boxes', 'A SWOT analysis - or any 2 × 2 grid (rename its four boxes): each box a coloured title and its items, one a line.', 'A TikZ drawing.'],
  ['compare', 'Options side by side with ticks and crosses', 'A comparison table: the options as columns (plans, products, suppliers), the features as rows; yes and no become a green tick and a red cross, anything else is shown as typed.', 'A booktabs table; amssymb\'s \\checkmark for the ticks.'],
  ['labels', 'A sheet of address labels (Avery L7160 and others)', 'Address labels printed on a whole A4 sheet of labels, each address on its own label, laid out for the sheet you choose (Avery L7160, L7163, L7165, L7173, L7651); more addresses go on more sheets. Tick Fill the sheet for return-address labels. The sheet is a page of its own in the PDF: print it on the labels at actual size (100%).', 'A page of its own, each label placed with TikZ.'],
  ['envelope', 'An addressed envelope, printed at the envelope\'s size', 'An envelope (DL, C5, C6 or US #10): the address where the window or the post office expects it and, if you want, your return address at the top left. It is a page of its own at the envelope\'s size in the PDF: feed the envelope into the printer and print that page.', 'A page of its own at the envelope size.'],
  ['cards', 'Business cards or name badges, ten to an A4 sheet', 'Business cards (85 × 55 mm, ten to an A4 sheet) with name, role, phone, email, organisation and address, or name badges with the name large. One card a person, or tick Fill the sheet to repeat each card; cut lines show where to cut. A logo (a picture\'s path) and a QR code holding each person\'s vCard can go on each card.', 'A page of its own, each card placed with TikZ; the qrcode package\'s QR codes.'],
  ['memo', 'An internal memo or a fax cover: To, From, CC, Date, Subject', 'A memo or fax cover sheet: the heading block offices use (To, From, CC, Date, the pages of a fax and the Subject), marked Urgent if you tick it; the memo itself is the text you type under it.', 'A table of the heading.'],
  ['purchase', 'An order to a supplier, its totals worked out', 'A purchase order: the supplier and where to deliver, the order number and dates, each item\'s code, description, quantity and price; the amounts, VAT and total are worked out, with a line to authorise it.', 'A booktabs table.'],
  ['pricelist', 'Prices by category: a menu, a shop, a catalogue', 'A price list or catalogue: items under their category headings, each with its code, name, description and price - a café menu, a shop\'s prices, a product catalogue.', 'A booktabs table.'],
  ['tickets', 'Numbered tickets with a stub, ten to an A4 sheet', 'Event or raffle tickets, ten to an A4 sheet, each numbered on the ticket and on a stub to tear off along a dashed line: a concert\'s (event, date, place, price) or a raffle\'s (the buyer\'s name and phone on the stub, the draw date on the ticket).', 'A page of its own, each ticket placed with TikZ.'],
  ['rota', 'Who works which shift each day, in colour', 'A rota or shift schedule: the people down the side, the days across, a shift code a day (E early, L late, N night, - off...); each code gets its own colour, and the key says what they mean.', 'A booktabs table, the shifts coloured with xcolor.'],
  ['dayjournal', 'A journal page for a day: priorities, hours, habits, notes', 'A daily journal page: the top priorities with boxes to tick, the day hour by hour, the habits to tick and room for notes and gratitude - print one for each day.', 'A booktabs table.'],
  ['weekjournal', 'A journal page for a week: goals, plans, habit tracker', 'A weekly journal page: the week\'s goals, each day\'s plans with a box to tick for each habit, and a review at the end.', 'A booktabs table.'],
  ['lessonplan', 'A lesson plan: objectives, timed activities, reflection', 'A lesson plan: the class, length and room, the learning objectives to tick, each activity with its minutes and resources, and room to reflect on how it went.', 'A booktabs table.'],
  ['worksheet', 'Numbered questions with marks and lines to answer on', 'Worksheet questions: each question numbered with its marks, lines under it to write the answer, a name and date line and the total marks worked out.', 'A booktabs table with ruled answer lines.'],
  ['rubric', 'Criteria against levels, what each level looks like', 'A marking rubric: the criteria down the side, the levels across (Excellent, Good, Developing, Beginning...), and what work at each level looks like. Name the student in Edit… and click a level\'s cell on the page to score each criterion: it is ticked and a Score column and total appear.', 'A booktabs table.'],
  ['gradebook', 'Each student\'s marks, totals, percentages, class averages', 'A grade book: the students and their marks in each assessment out of its own total; the totals, percentages (green from 70 %, red under 50 %) and class averages are worked out.', 'A booktabs table.'],
  ['seating', 'Desks in rows with each student\'s name', 'A seating plan: the board at the front and the desks in rows and columns, two students to a desk, filled with your class list from the front left.', 'A TikZ drawing.'],
  ['classtimetable', 'The week\'s lessons, period by period', 'A class timetable: the periods with their times down the side, the days across, a lesson in each; Break and Lunch run across the week.', 'A booktabs table.'],
  ['reportcomments', 'Each student\'s grade and report comment', 'Report comments: each student with their grade and a comment, ready for end-of-term reports.', 'A booktabs table.'],
  ['moduleoutline', 'A module week by week: topics, reading, deadlines', 'A module outline: the module, credits, lecturer and times, then week by week its topic, the reading and what is due - with, as an option, a Gantt chart of the weeks below it.', 'A booktabs table (and a TikZ Gantt chart).'],
  ['assessbrief', 'What students must do, by when, and how it is marked', 'An assessment brief: the module, weighting, deadline, length and how to submit, the learning outcomes it assesses and the task itself.', 'A booktabs table.'],
  ['markscheme', 'Criteria with their marks, a column to award them', 'A marking scheme: each criterion, what earns its marks and how many, a column to write the marks awarded and the total worked out.', 'A booktabs table.'],
  ['readinglist', 'Books and papers: essential, recommended, further', 'A reading list: each book or paper with its author, title and year, grouped as essential, recommended and further reading.', 'A booktabs table.'],
  ['attendance', 'Students against sessions, a box to tick for each', 'An attendance sheet: the students down the side, the sessions across, a box for each to mark present, absent or late.', 'A booktabs table.'],
  ['exampaper', 'An exam paper: cover, numbered questions with marks, an answer key', 'An exam paper: a cover with the school, subject, paper, time allowed, boxes for the candidate\'s name and number and the instructions, then the numbered questions with their marks and lines to answer on, and the marks added up. Tick Answer key for a page after the paper with each question\'s model answer.', 'booktabs tables, each on a page of its own.'],
  ['quiz', 'Multiple choice, true or false and matching, with a teacher\'s copy', 'A quiz: multiple-choice questions (A to D, a circle to fill), true or false, and matching (two columns to join, the right one shuffled). Tick Teacher\'s copy to have the correct answers ticked in green; untick it for the students\' copy.', 'A booktabs table; the circles and ticks are amssymb\'s.'],
  ['reportcards', 'A report card for each student: results, comments, signatures', 'Report cards: list each student\'s subjects with their result and comment; each student gets a card with the school, term, their results, the comments and lines to sign - one page each if you tick One page per student. The page shows the first card.', 'A booktabs table a student, \\clearpage between them.'],
  ['autotimetable', 'A weekly timetable worked out from a list of sessions', 'A timetable from a list: give each module or class its teacher, room, sessions a week and how many periods each lasts; kTeX places them over the week so that no teacher, room or class is in two places at once, spread over the days. The same list always gives the same timetable; what cannot fit is listed under it.', 'A booktabs table.'],
  ['infographic', 'Tiles with an icon, a big number and a caption', 'Infographic blocks: tiles in two to four columns, each a coloured icon, a big number (1,240, 94 %...) and what it counts - for reports, newsletters and posters.', 'A TikZ drawing with fontawesome5 icons.'],
  ['mailmerge', 'One letter, label or certificate for each recipient', 'A mail merge: list your recipients and their details (name, address, amount...) in Edit…, and type the fields in your text as {{Name}}, {{Address}}. In the PDF everything after this element is printed once for each recipient, each copy on a new page, the fields filled in. Put it before the letter, certificate or label text to repeat. A {{Field}} typed in the boxes of a Certificate, Tickets or Cards & Badges element after it is filled for each recipient too.', 'The text after it repeated by kTeX for each recipient.'],
  ['contactline', 'Phone, email, website and address with their icons', 'A line of contact details, each after its icon: phone, email, website, address and LinkedIn - under a letterhead, at the foot of a letter or on a CV. Centred, left or right.', 'fontawesome5\'s icons.'],
  ['cvsection', 'A CV section: a heading and its entries, the dates in the margin', 'A section of a CV (Experience, Education, Skills...): its heading, then one entry a row - when, what in bold, the details - with a bullet, the dates in a column on the left. Made for the curve class; in another class it looks the same.', 'curve\'s rubric environment; in other classes a stand-in of the same look.'],
  ['epigraph', 'A quotation and its author at the head of a chapter', 'An epigraph: a short quotation, set to the right with a rule and its author under it, as books open their chapters. Put it just under a chapter\'s title.', 'The epigraph package\'s \\epigraph.'],
  ['poem', 'A poem set as verse, stanza by stanza', 'A poem: its title and its lines, a blank line between stanzas, set as poetry is printed (no justification, stanzas spaced).', 'The verse package\'s verse environment and \\poemtitle.'],
  ['chaptoc', 'The contents of this chapter, with page numbers', 'Chapter contents: under a chapter\'s title, a small list of that chapter\'s sections with their pages, filled in by LaTeX.', 'The etoc package\'s \\localtableofcontents.'],
  ['endnotes', 'Footnotes gathered as notes, here', 'Notes: with this element in the document every footnote becomes an endnote, numbered as usual, and all of them are printed here (at the end of the book or of a chapter).', 'The endnotes package (\\theendnotes).'],
  ['floorplan', 'A floor plan from rooms in metres, with doors and windows', 'A floor plan drawn from its rooms (name, position, width and depth in metres): thick walls, door swings, windows, the room names and areas, and the overall dimensions. Fitted to the page width.', 'A TikZ drawing.'],
  ['titleblock', 'The drawing\'s title block: project, number, scale, revision', 'An architect\'s title block: the practice, project, client, drawing title, drawing number, scale, date, drawn and checked by, and the revision.', 'A TikZ drawing.'],
  ['scalebar', 'A scale bar true to 1:50, 1:100... and a north arrow', 'A scale bar drawn true to the scale (1:50, 1:100, 1:200...) in metres, and a north arrow that can be turned.', 'A TikZ drawing.'],
  ['rooms', 'Rooms with their sizes, areas and total floor area', 'A room schedule: each room\'s width and depth, its area worked out, the floor finish and notes, and the total floor area.', 'A booktabs table.'],
  ['revisions', 'The drawing\'s revision history', 'A revision table: revision letter, date, what changed and who made it.', 'A booktabs table.'],
  ['pfd', 'A process flow diagram with standard unit symbols', 'A process flow diagram: tanks, pumps, heat exchangers, reactors, columns and valves placed on a grid, joined by main, secondary and utility streams with their numbers. The PDF uses the chemplants package\'s standard symbols.', 'chemplants (TikZ).'],
  ['streamtable', 'Temperature, pressure, flow and composition of each stream', 'A stream table: one column per stream number, one row per property with its unit - temperature, pressure, mass flow, compositions.', 'A booktabs table.'],
  ['massbalance', 'In and out flows per component, with totals and closure', 'A mass balance: each component\'s flow in each inlet and outlet stream; the totals and the closure (out / in) are worked out, green within 2%, red outside.', 'A booktabs table.'],
  ['mccabe', 'Theoretical stages of a distillation column, stepped off', 'A McCabe-Thiele diagram from the relative volatility, reflux ratio, feed quality and the feed, distillate and bottoms compositions: the equilibrium curve, operating lines and q-line, with the stages stepped off and counted, and the feed stage.', 'pgfplots.'],
  ['ternary', 'A triangle plot of three components: QAPF, soil texture...', 'A ternary diagram: three components at the corners (quartz, alkali feldspar, plagioclase; sand, silt, clay...) and each sample plotted from its proportions, scaled to 100%.', 'pgfplots\' ternary library.'],
  ['rose', 'Orientations as a rose diagram: strikes, joints, currents', 'A rose diagram (equal-area) of azimuths: fault and joint strikes, palaeocurrents, wind directions. Choose the class width, and bidirectional for strikes.', 'A TikZ drawing.'],
  ['stratcol', 'A stratigraphic column with lithology patterns', 'A stratigraphic column: each unit\'s thickness, lithology and age, youngest at the top, drawn with the usual lithology patterns and weathering widths, and a thickness scale.', 'TikZ with its patterns library.'],
  ['quantum', 'A quantum circuit: qubits, gates, controls, measurements', 'A quantum circuit: a line for each qubit with its start (|0⟩), and step by step its gates (H, X, R_z(θ)...), the control dots and ⊕ targets of CNOTs, swaps and measurements. The default is a Bell pair.', 'The quantikz package\'s quantikz environment.'],
  ['commdiag', 'A commutative diagram of objects and arrows', 'A commutative diagram: objects in a grid (A, B, ℤ, G/H...) and the arrows between them with their labels, as maps (→), inclusions (↪), surjections (↠), dashed, equalities or maps-to. The default is a commutative square.', 'The tikz-cd package\'s tikzcd environment.'],
  ['kmap', 'A Karnaugh map of 2, 3 or 4 variables', 'A Karnaugh map: the cells in Gray-code order with each minterm\'s value, 1, 0 or - for a don\'t-care, from the minterms you list (m = 8A + 4B + 2C + D for four variables).', 'The karnaugh-map package\'s karnaugh-map environment.'],
  ['timing', 'A digital timing diagram: clocks, signals and buses', 'A timing diagram: each signal\'s levels in time, written as tikz-timing does (H high, L low, Z high impedance, X unknown, C a clock, D{0x1A} a value on a bus, with counts).', 'The tikz-timing package\'s tikztimingtable.'],
  // Insert's fancier elements (core/fancy.ts).
  ['wordart', 'Big titles with an outline, a shadow, a glow, a gradient or along an arc', 'Text effects, as Word\'s WordArt: a big title or a word for a poster, a cover or an invitation, with an outline, a shadow, a glow, a gradient from one colour to another, or curved along an arc. Edit… changes the text, the effect, the font and size; the tab\'s Colour sets its colour.', 'contour (outline, glow), shadowtext (shadow), TikZ\'s text along path (arc).'],
  ['ornament', 'A decorative divider, or a frame of four ornate corners', 'An ornament: a decorative line between sections (twenty designs), or a frame of four ornate corners round a few centred lines - an invitation, a menu, a certificate. Edit… picks the design, its width and the text.', 'pgfornament\'s Vectorian ornaments.'],
  ['dirtree', 'A folder and its files, as a tree', 'A folder tree: a project\'s folders and files as a tree, for a manual, a thesis\'s appendix or a README. Type one name a line, two spaces deeper for what a folder holds; a folder ends with /, and "name -- comment" adds a comment in grey.', 'The dirtree package.'],
  ['sheet', 'A table whose formulas LaTeX works out, as in Excel', 'A spreadsheet table: numbers, text and formulas as in Excel (=B2*C2, =SUM(B2:B4), =AVERAGE, =MIN, =MAX, =ROUND). LaTeX works the formulas out when it compiles, and the page shows the same results.', 'The spreadtab package, with l3fp.'],
  ['barcode', 'An EAN-13 or ISBN barcode, for a book\'s back cover', 'A barcode: an ISBN (for a book\'s back cover) or any EAN-13 product number, with its digits under the bars; the check digit is worked out and an ISBN-10 is turned into its ISBN-13.', 'The GS1 package\'s \\EANBarcode.'],
  ['mindmap', 'An idea in the middle, its branches and their ideas round it', 'A mind map: the main idea in a circle, its branches round it, each in its own colour, and each branch\'s ideas round the branch, joined by tapered bars. Edit… takes the centre, then "- branch" and "-- idea" lines.', 'A TikZ drawing.'],
  ['tree', 'A tree of boxes, a decision tree, a grammar tree or a family tree', 'A tree diagram from indented lines: boxes from the top down, a decision tree from left to right with its branches labelled ([yes]), a sentence\'s grammar tree, or a family tree with each person\'s years under their name. It lays itself out.', 'A TikZ drawing.'],
  ['annoteq', 'An equation whose parts are boxed in colour and explained', 'An annotated equation: the parts of an equation boxed in colour, each with a short explanation above or below it and an arrow to it - for teaching, slides and papers.', 'TikZ boxes joined to their labels with remember picture (as annotate-equations does).'],
  ['construct', 'A ruler-and-compass construction, with its arcs', 'A compass construction drawn step by step with its compass arcs: the perpendicular bisector of a segment, the bisector of an angle, a perpendicular from a point, an equilateral triangle, the circumscribed and inscribed circles of a triangle, a regular hexagon.', 'The tkz-euclide package.'],
  ['molecule3d', 'A molecule in 3D: atoms as shaded balls, bonds as sticks', 'A 3D molecule: pick one from the library (water, methane, ethanol, benzene, SF₆...) or paste your own atoms as XYZ (element x y z in ångström, from Avogadro, VESTA, Gaussian or any chemistry program); shown as ball and stick, space-filling, sticks or wireframe, each element in its usual colour or in greys for black and white, with the elements\' key under it. Drag it on the page to turn it in 3D.', 'A TikZ drawing, the atoms shaded and drawn back to front.'],
  ['crystal', 'A crystal\'s unit cell in 3D: NaCl, diamond, perovskite...', 'A unit cell: simple, body- and face-centred cubic, rock salt (NaCl), caesium chloride, diamond, zinc blende, fluorite, perovskite or hexagonal close-packed - the atoms on the cell\'s corners, faces and edges, the cell\'s edges, bonds to the nearest neighbours, its lattice constant; ball and stick, space-filling, sticks or wireframe, in colour or black and white. Drag it on the page to turn it in 3D.', 'A TikZ drawing, the atoms shaded and drawn back to front.'],
  ['solid3d', 'A cube, cuboid, pyramid, prism, cylinder, cone or sphere in 3D', 'A solid in 3D: cube, cuboid, square pyramid, triangular prism, cylinder, cone or sphere, seen from the angle you choose, shaded, its hidden edges dashed and its sizes shown.', 'A TikZ drawing seen as tikz-3dplot\'s main coordinates.'],
  ['umlclass', 'Classes with their attributes and methods, and how they relate', 'A UML class diagram: each class with its attributes and methods, children under the classes they inherit from, and the relations drawn as UML draws them - inheritance, implements, association, aggregation, composition and dependency.', 'A TikZ drawing.'],
  ['sequence', 'Who sends which message to whom, in order', 'A UML sequence diagram: the participants across the top with their lifelines, and the messages between them in order - calls, dashed replies, asynchronous messages and messages to itself.', 'A TikZ drawing.'],
  ['chess', 'A chess position, from the moves of a game', 'A chess board: the position after the moves you type in standard notation (1. e4 e5 2. Nf3...), or from a FEN, with the last move shown, the board\'s letters and numbers and a caption. Black can be at the bottom.', 'A TikZ drawing of the board and pieces.'],
  ['animals', 'Cute animals: a bear, a duck, a penguin, an owl...', 'Cute animals for worksheets, posters and invitations: a bear, bee, cat, chicken, duck, elephant, koala, owl, panda, penguin, pig, sheep, sloth, snowman and more, side by side at the height you choose, with a caption.', 'The tikzlings and tikzducks packages.'],
]

export const OFFICE_COMMANDS: Command[] = [
  ...ABOUT.map(([k, tip]): Command => (k === 'calendar'
    // A month, a week or a day.
    ? { id: 'of_calendar', text: OFFICE_NAMES[k], icon: 'office', iconArg: k, tooltip: tip, popup: 'instant',
      menu: [{ text: 'Month', command: 'of_cal_month', icon: 'office', iconArg: k }, { text: 'Week', command: 'of_cal_week', icon: 'office', iconArg: k },
        { text: 'Day', command: 'of_cal_day', icon: 'office', iconArg: k }, '-',
        // Journals: a page to fill in for a day or a week.
        { text: OFFICE_NAMES.dayjournal, command: 'of_dayjournal', icon: 'office', iconArg: 'dayjournal' },
        { text: OFFICE_NAMES.weekjournal, command: 'of_weekjournal', icon: 'office', iconArg: 'weekjournal' }] }
    : { id: `of_${k}`, text: OFFICE_NAMES[k], icon: 'office', iconArg: k, tooltip: tip })),
  // Insert ▸ Illustrations ▸ Diagrams.
  { id: 'ill_diagrams', text: 'Diagrams', icon: 'office', iconArg: 'mindmap', popup: 'instant',
    tooltip: 'A mind map, a tree diagram or family tree, a UML class or sequence diagram, or a folder tree',
    menu: [
      ...(['mindmap', 'tree'] as OfficeKind[]).map(k => ({ text: OFFICE_NAMES[k], command: `of_${k}`, icon: 'office', iconArg: k })),
      { text: 'Family Tree', command: 'of_tree_family', icon: 'office', iconArg: 'familytree' },
      '-',
      ...(['umlclass', 'sequence'] as OfficeKind[]).map(k => ({ text: OFFICE_NAMES[k], command: `of_${k}`, icon: 'office', iconArg: k })),
      '-',
      { text: OFFICE_NAMES.dirtree, command: 'of_dirtree', icon: 'office', iconArg: 'dirtree' },
    ] },
  { id: 'of_tree_family', text: 'Family Tree', icon: 'office', iconArg: 'familytree', tooltip: 'A family tree: each person with their years, their children under them' },
  // Insert ▸ Elements: \menu{...}, \keys{...}, \directory{...} (menukeys).
  { id: 'fx_keys', text: 'Menu && Keys', icon: 'office', iconArg: 'menukeys',
    tooltip: 'A menu path (File ▸ Save As), keyboard keys (Ctrl + S) or a folder path, drawn as a manual draws them' },
  { id: 'of_clauses', text: 'Clauses', icon: 'office', iconArg: 'clauses', tooltip: 'Numbered clauses for a contract or policy: 1., 1.1., 1.1.1.' },
  { id: 'of_cal_month', text: 'Month', checkable: true },
  { id: 'of_cal_week', text: 'Week', checkable: true },
  { id: 'of_cal_day', text: 'Day', checkable: true },
  { id: 'of_brackets', text: 'Negatives in brackets', checkable: true, checkbox: true },
  { id: 'of_sigdate', text: 'Date lines', checkable: true, checkbox: true },
  { id: 'of_monday', text: 'Weeks start Monday', checkable: true, checkbox: true },
  { id: 'of_dims', text: 'Dimensions', checkable: true, checkbox: true },
  { id: 'of_areas', text: 'Room areas', checkable: true, checkbox: true },
  { id: 'of_north', text: 'North arrow', checkable: true, checkbox: true },
  { id: 'of_bidir', text: 'Bidirectional', checkable: true, checkbox: true },
  { id: 'of_lh_bar', text: 'Band', checkable: true },
  { id: 'of_lh_centered', text: 'Centred', checkable: true },
  { id: 'of_lh_side', text: 'Side bar', checkable: true },
  // Office ▸ Finance: every money element in one drop-down.
  { id: 'of_finance', text: 'Finance', icon: 'office', iconArg: 'finance', popup: 'instant',
    tooltip: 'Financial statement, invoice, quote, budget, expense claim, timesheet, loan schedule, KPI cards and waterfall chart',
    menu: (['fintable', 'invoice', 'quote', 'budget', 'expenses', 'timesheet', 'loan', 'kpi', 'waterfall'] as OfficeKind[])
      .map(k => ({ text: OFFICE_NAMES[k], command: `of_${k}`, icon: 'office', iconArg: k })) },
  // Office ▸ Teaching: teachers' and lecturers' elements, in two submenus.
  { id: 'of_teaching', text: 'Teaching', icon: 'office', iconArg: 'teaching', popup: 'instant',
    tooltip: 'For teachers (lesson plan, worksheet, exam paper, quiz, rubric, grade book, report cards, seating plan, timetable, report comments, certificate) and lecturers (module outline, assessment brief, marking scheme, reading list, attendance, timetable from a list)',
    menu: [
      { text: 'Teachers', icon: 'office', iconArg: 'teaching', items: (['lessonplan', 'worksheet', 'exampaper', 'quiz', 'rubric', 'gradebook', 'reportcards', 'seating', 'classtimetable', 'reportcomments', 'certificate'] as OfficeKind[])
        .map(k => ({ text: OFFICE_NAMES[k], command: `of_${k}`, icon: 'office', iconArg: k })) },
      { text: 'Lecturers', icon: 'office', iconArg: 'lecturing', items: (['moduleoutline', 'assessbrief', 'markscheme', 'readinglist', 'attendance', 'autotimetable'] as OfficeKind[])
        .map(k => ({ text: OFFICE_NAMES[k], command: `of_${k}`, icon: 'office', iconArg: k })) },
    ] },
  // Office ▸ Plan ▸ Timeline: the timeline, a rota and a Gantt chart.
  { id: 'of_plan', text: 'Timeline', icon: 'element', iconArg: 'timeline', popup: 'instant',
    tooltip: 'A timeline, a rota or shift schedule, or a Gantt chart',
    menu: [{ text: 'Timeline', command: 'ins_timeline', icon: 'element', iconArg: 'timeline' },
      { text: OFFICE_NAMES.rota, command: 'of_rota', icon: 'office', iconArg: 'rota' },
      { text: 'Gantt Chart', command: 'ins_gantt', icon: 'element', iconArg: 'gantt' }] },
  // Office ▸ Mail: labels, envelopes, cards (and the mail merge).
  { id: 'of_mail', text: 'Mail', icon: 'office', iconArg: 'envelope', popup: 'instant',
    tooltip: 'Memo and fax cover, mail merge, address labels, envelopes, business cards and name badges',
    menu: (['memo', 'mailmerge', 'labels', 'envelope', 'cards'] as OfficeKind[]).map(k => ({ text: OFFICE_NAMES[k], command: `of_${k}`, icon: 'office', iconArg: k })) },
  // Office ▸ Business: the organisation and decisions.
  { id: 'of_business', text: 'Business', icon: 'office', iconArg: 'orgchart', popup: 'instant',
    tooltip: 'Org chart, SWOT matrix, comparison table, infographic, purchase order, price list and catalogue, event and raffle tickets',
    menu: (['orgchart', 'swot', 'compare', 'infographic', 'purchase', 'pricelist', 'tickets'] as OfficeKind[]).map(k => ({ text: OFFICE_NAMES[k], command: `of_${k}`, icon: 'office', iconArg: k })) },
  // Science (more): each field's elements in one drop-down.
  ...([['sm_chemeng', 'Chem. Eng.', 'pfd', ['pfd', 'mccabe', 'streamtable', 'massbalance'], 'Chemical engineering: process flow diagram, McCabe-Thiele, stream table, mass balance'],
    ['sm_architect', 'Architect', 'floorplan', ['floorplan', 'scalebar', 'titleblock', 'rooms', 'revisions'], 'Architecture: floor plan, scale bar, title block, room schedule, revisions'],
    ['sm_earth', 'Earth Science', 'stratcol', ['ternary', 'rose', 'stratcol'], 'Earth science: ternary diagram, rose diagram, stratigraphic column'],
    ['sm_quantum', 'Quantum && Maths', 'quantum', ['quantum', 'commdiag'], 'Quantum circuits (quantikz) and commutative diagrams (tikz-cd)'],
    ['sm_electronics', 'Electronics', 'kmap', ['kmap', 'timing'], 'Karnaugh maps (karnaugh-map) and timing diagrams (tikz-timing)'],
  ] as [string, string, OfficeKind, OfficeKind[], string][]).map(([id, text, icon, kinds, tip]): Command => ({
    id, text, icon: 'office', iconArg: icon, popup: 'instant', tooltip: tip,
    menu: kinds.map(k => ({ text: OFFICE_NAMES[k], command: `of_${k}`, icon: 'office', iconArg: k })),
  })),
]

export const OFFICE_TIPS: Record<string, Tip> = {
  ...Object.fromEntries(ABOUT.map(([k, , what, latex]) => [`act_of_${k}`, T(OFFICE_NAMES[k], what + ELEMENT, latex)])),
  act_of_finance: T('Finance', 'The money elements in one menu: financial statement, invoice, quote or estimate, budget against actual, expense claim, timesheet, loan schedule, KPI cards and waterfall chart. Each adds itself up.'),
  act_of_mail: T('Mail', 'A mail merge (one letter or certificate for each recipient), address labels on a sheet of labels, an addressed envelope at its own size, and business cards or name badges ten to a sheet.'),
  act_ill_diagrams: T('Diagrams', 'A mind map, a tree diagram (boxes, a decision tree, a grammar tree), a family tree, a UML class diagram, a UML sequence diagram, or a folder tree. Each lays itself out from what you type in Edit….'),
  act_of_tree_family: T('Family Tree', 'A family tree: one person a line, their children two spaces deeper, "Name (1920-1990)" for the years under the name; joined as family trees are.' + ELEMENT, 'A TikZ drawing.'),
  act_fx_keys: T('Menu & Keys', 'For manuals and how-tos: a menu path such as File > Save As drawn as linked menu boxes, keyboard keys such as Ctrl + S drawn as keys, or a folder path. Type it and it goes in the text where the caret is.', 'The menukeys package\'s \\menu, \\keys and \\directory.'),
  act_of_clauses: T('Clauses', 'Starts a contract\'s numbered clauses: 1. Definitions, 1.1, 1.2... Type over them; Home ▸ Increase Indent makes a sub-clause (1.1), Decrease Indent a clause. Home ▸ Multilevel list ▸ 1. 1.1. 1.1.1. turns any list into clauses.', 'An enumerate numbered 1., 1.1., 1.1.1.'),
  act_of_business: T('Business', 'An org chart (who reports to whom), a SWOT matrix (or any 2 × 2 grid), a comparison table with ticks and crosses, infographic tiles, a purchase order, a price list and tickets.'),
  act_of_brackets: T('Negatives in brackets', 'Shows negative figures as (1,234) as accountants do, instead of -1,234.'),
  act_of_sigdate: T('Date lines', 'A dated line under each signature.'),
  act_of_monday: T('Weeks start Monday', 'Weeks start on Monday (ticked) or Sunday.'),
  act_of_dims: T('Dimensions', 'The overall width and depth, in metres, along the top and the left.'),
  act_of_areas: T('Room areas', 'Each room\'s area in m² under its name.'),
  act_of_bidir: T('Bidirectional', 'Counts each direction also at +180°, for strikes and joints that have no sense of direction.'),
  act_of_north: T('North arrow', 'A north arrow beside the scale bar; Edit… turns it.'),
  act_of_lh_bar: T('Band', 'The name on a coloured band across the top.'),
  act_of_lh_centered: T('Centred', 'The name centred over a thin rule.'),
  act_of_lh_side: T('Side bar', 'The name beside a coloured bar, the address on the right.'),
}

const g = (label: string, ids: string[]) => ({ label, large: ids.map(k => `of_${k}`) })

// Admin & Office (after Insert): letters, meetings, forms, planning
// (timeline, progress bars, steps) and the lab's safety and notebook.
export const ADMIN_TAB: RibbonTab = { name: 'Office', groups: [
  { label: 'Letters', large: ['of_mail', 'of_letterhead', 'of_signature', 'of_stamp'], rows: [['of_contactline'], ['of_clauses'], ['of_cvsection']], text: true }, g('Meetings', ['agenda', 'actions', 'calendar']), g('Forms', ['formfields', 'certificate']),
  { label: 'Plan', large: ['of_plan', 'ins_progress', 'ins_steps'] },
  { label: 'Teaching', large: ['of_teaching'] },
  { label: 'Safety & Lab', large: ['sci_notebook'], rows: [['sci_risk'], ['sci_signs']], text: true },
  { label: 'Finance', large: ['of_finance', 'of_business'] },
] }
// Science's Fields group: chemical engineering, architecture and earth
// science, each a drop-down, to keep the tab short.
export const SCIENCE_FIELDS = { label: 'Fields', large: ['sm_chemeng', 'sm_architect', 'sm_earth', 'sm_quantum', 'sm_electronics'] }
export const OFFICE_MAIN_TABS: RibbonTab[] = [ADMIN_TAB]

// Each element's own tab: Edit…, its options, colour, Move, Delete / Close.
const OPTIONS: Partial<Record<OfficeKind, string[][]>> = {
  fintable: [['of_brackets']], signature: [['of_sigdate']], calendar: [['of_cal_month', 'of_cal_week', 'of_cal_day'], ['of_monday']],
  floorplan: [['of_dims'], ['of_areas']], scalebar: [['of_north']], rose: [['of_bidir']], letterhead: [['of_lh_bar'], ['of_lh_centered'], ['of_lh_side']],
}

// Elements with no colour of their own: no Colour button on their tab.
const NO_COLOUR = new Set<OfficeKind>(['barcode', 'chess', 'animals', 'cvsection'])

export const OFFICE_CONTEXT_TABS: RibbonTab[] = ABOUT.map(([k]) => ({
  name: OFFICE_NAMES[k], context: k, groups: [
    { label: OFFICE_NAMES[k], large: ['w_edit'], ...(OPTIONS[k] ? { rows: OPTIONS[k], text: true } : {}) },
    ...(NO_COLOUR.has(k) ? [] : [{ label: 'Style', large: ['w_color'] }]),
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: OFFICE_NAMES[k], large: ['w_delete', 'w_close'] },
  ],
}))

export const OFFICE_AUTO_TABS = Object.fromEntries(ABOUT.map(([k]) => [k, OFFICE_NAMES[k]])) as Record<OfficeKind, string>

// Ticks on the element tabs for the selected element's settings.
export function officeChecks(kind: string, d: Record<string, unknown>, check: (id: string, on: boolean) => void) {
  switch (kind) {
    case 'fintable': check('of_brackets', !!d.brackets); break
    case 'signature': check('of_sigdate', !!d.date); break
    case 'calendar': check('of_monday', !!d.monday); check(`of_cal_${d.view ?? 'month'}`, true); break
    case 'floorplan': check('of_dims', !!d.dims); check('of_areas', !!d.areas); break
    case 'scalebar': check('of_north', !!d.north); break
    case 'rose': check('of_bidir', !!d.bidirectional); break
    case 'letterhead': check(`of_lh_${d.style}`, true); break
  }
}
