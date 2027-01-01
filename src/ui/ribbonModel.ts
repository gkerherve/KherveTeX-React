// The ribbon as plain data, mirroring khervedoc/mainwindow.py: every
// QAction of _build_actions / _build_context_actions becomes a Command
// (ids are the Python attribute names without "act_"), and _build_ribbon
// becomes RIBBON_TABS. `&` marks the menu mnemonic, as in Qt.
import { LANGUAGES } from '../core/languages.ts'
import type { OfficeKind } from '../core/office.ts'
import { ADMIN_TAB, OFFICE_AUTO_TABS, OFFICE_COMMANDS, OFFICE_CONTEXT_TABS, SCIENCE_FIELDS } from './officeRibbon.ts'
import { CHAPTER_STYLES, PAGE_EDGES, TITLE_STYLES } from '../core/design.ts'
import { FANCY_COLORS, FANCY_KINDS } from '../core/fancyTable.ts'
import { CODE_LANGUAGES, WIDGET_COLORS } from '../core/widgets.ts'
import { CONSTANTS, PHYSICS } from '../core/sciMath.ts'
import { FEYNMAN_PROCESSES, GHS, MO_MOLECULES, NOTEBOOK_TEMPLATES } from '../core/science.ts'
import { SIGNS, WAVE_KINDS } from '../core/science2.ts'
import { GEO_SHAPES } from '../core/geometry.ts'
import { BIB_STYLES } from '../core/autoBibliography.ts'
import { BETA_DETAIL, isBetaExample } from './pageBeta.ts'
import { COLOR_SETS, FONT_SETS, PAGE_BORDERS, SPACING_SETS, THEMES, WATERMARKS } from '../core/design.ts'

export interface MenuItem {
  text: string
  // A Qt "\t" column: shortcut or detail shown right-aligned.
  detail?: string
  icon?: string
  iconArg?: string
  command?: string
  checkable?: boolean
  checked?: boolean
  // Only Qt's informative placeholders, e.g. "(no recent files)".
  disabled?: boolean
  items?: MenuEntry[]
}

// A string is '-' (separator) or a command id.
export type MenuEntry = MenuItem | string

export interface Command {
  id: string
  text: string
  // A shorter name for the ribbon, where its group says the rest
  // (Overleaf ▸ Sync); menus keep text.
  ribbon?: string
  // Shown greyed, as Word's Link to Previous with one section.
  disabled?: boolean
  // A small checkable command drawn as a check box (Different First Page).
  checkbox?: boolean
  icon?: string
  iconArg?: string
  shortcut?: string
  // Key into TIPS / WIDGET_TIPS; defaults to "act_<id>".
  tip?: string
  // Plain tooltip when there is no long help (Qt's default: the text).
  tooltip?: string
  checkable?: boolean
  checked?: boolean
  // Exclusive QActionGroup.
  group?: string
  // Drop-down: 'split' is Qt's MenuButtonPopup (Paste ▾), 'instant' a
  // button that only opens its menu (Margins, Size, gallery pages).
  popup?: 'split' | 'instant'
  menu?: MenuEntry[]
  // The class picker opens a grid of page previews, not a list.
  menuKind?: 'classGrid' | 'tableGrid'
  // Big-button icon size when it is not 32 x 32 (page previews: 26 x 33).
  iconW?: number
  iconH?: number
  // A beta tag beside it: works, but not yet tested by users.
  beta?: boolean
}

export type Widget =
  | { widget: 'fontsize' }
  | { widget: 'fontfamily' }
  | { widget: 'styles' }
  | { widget: 'classes' }
  | { widget: 'stylesets' }
  | { widget: 'pens' }
  | { widget: 'numbered' }
  // Compile ▸ Engine: which LaTeX compiles and its state (the status bar's
  // old corner).
  | { widget: 'engine' }
  // Layout ▸ Indent / Spacing: a number box for the caret's paragraph.
  | { widget: 'parafield', field: 'left_cm' | 'right_cm' | 'before_pt' | 'after_pt' }
  // Header & Footer ▸ Position: Header from Top / Footer from Bottom (cm).
  | { widget: 'hffield', field: 'header_cm' | 'footer_cm' }
  | { widget: 'posterfield', field: 'x' | 'y' | 'w' }

export type RibbonItem = string | Widget

export interface RibbonGroup {
  label: string
  large?: RibbonItem[]
  rows?: RibbonItem[][]
  // Labels beside the small icons.
  text?: boolean
  // Never shrunk when the window is narrow (the others shrink first).
  keep?: boolean
}

// The Poster tab's colour schemes and backgrounds (actions/poster.ts).
const POSTER_SCHEME_NAMES = ['Blue', 'Teal', 'Green', 'Burgundy', 'Purple', 'Orange', 'Grey']
const POSTER_BG_NAMES = ['White', 'Light grey', 'Light blue', 'Light green', 'Cream', 'Light pink']

export type ContextKind = 'table' | 'figure' | 'theorem' | 'callout' | 'equation' | 'headerfooter' | 'poster'
  | 'checklist' | 'progress' | 'timeline' | 'qrcode' | 'code' | 'marginnote' | 'dropcap'
  | 'pullquote' | 'sidebar' | 'rating' | 'gauge' | 'steps' | 'gantt' | 'chart' | 'icon'
  | 'plot' | 'circuit' | 'feynman' | 'mo' | 'bohr' | 'element' | 'hazard' | 'scheme' | 'algorithm' | 'notebook'
  | 'risk' | 'signs' | 'forces' | 'optics' | 'wave' | 'levels' | 'function' | 'numberline' | 'venn' | 'triangle' | 'stats' | 'unitcircle' | 'geometry'
  | OfficeKind

// The contextual tab a selected element opens at once (as the Box tab).
export const AUTO_TABS: Partial<Record<ContextKind, string>> = {
  callout: 'Box', theorem: 'Theorem', poster: 'Poster', checklist: 'Checklist', progress: 'Progress Bars', timeline: 'Timeline', qrcode: 'QR Code',
  code: 'Code', marginnote: 'Margin Note', dropcap: 'Drop Cap',
  pullquote: 'Pull Quote', sidebar: 'Sidebar', rating: 'Rating', gauge: 'Gauge', steps: 'Steps', gantt: 'Gantt Chart',
  chart: 'Chart Design', icon: 'Icon',
  plot: 'Data Plot', circuit: 'Circuit', feynman: 'Feynman', mo: 'MO Diagram', bohr: 'Bohr Model', element: 'Element Tiles',
  hazard: 'Hazard Labels', scheme: 'Reaction Scheme', algorithm: 'Algorithm', notebook: 'Lab Notebook',
  risk: 'Risk Matrix', signs: 'Safety Signs', forces: 'Forces', optics: 'Ray Diagram', wave: 'Wave', levels: 'Energy Levels',
  function: 'Function Plot', numberline: 'Number Line', venn: 'Venn Diagram', triangle: 'Triangle', stats: 'Statistics', unitcircle: 'Unit Circle', geometry: 'Geometry',
  ...OFFICE_AUTO_TABS,
}

export interface RibbonTab {
  name: string
  // Word's contextual tabs: shown only while the caret is in one.
  context?: ContextKind
  groups: RibbonGroup[]
}

export const TEMPLATE_CHOICES = [
  'article', 'report', 'book', 'letter', 'beamer', 'memoir',
  'extarticle', 'extreport', 'artikel3',
  'scrartcl', 'scrreprt', 'scrbook', 'scrlttr2', 'akletter',
  'elsarticle', 'IEEEtran', 'IEEEconf', 'revtex4-2', 'achemso', 'amsart', 'amsproc',
  'llncs', 'acmart', 'sn-jnl', 'mnras', 'nature',
  'tufte-handout', 'tufte-book', 'mimosis',
  'hepthesis', 'suftesi', 'toptesi', 'disser',
  'amsbook', 'elegantbook', 'octavo',
  'apa7',
  'moderncv', 'europasscv', 'curve',
  'meetingmins',
  'tikzposter', 'a0poster',
  'exam',
  'standalone',
]

export const THEOREM_KINDS: [string, string][] = [
  ['theorem', 'Theorem'], ['lemma', 'Lemma'], ['proposition', 'Proposition'],
  ['corollary', 'Corollary'], ['definition', 'Definition'],
  ['example', 'Example'], ['remark', 'Remark'], ['proof', 'Proof'],
]

// Coloured callout boxes (CALLOUT_KINDS in model.ts), in menu order.
export const CALLOUT_MENU: [string, string][] = [
  ['note', 'Note'], ['tip', 'Tip'], ['info', 'Information'], ['important', 'Important'],
  ['warning', 'Warning'], ['danger', 'Danger'], ['summary', 'Key points'], ['custom', 'Custom'],
]

// Word's margin presets, in cm: top, bottom, left, right.
const MARGIN_PRESETS: [string, number[]][] = [
  ['Normal', [2.54, 2.54, 2.54, 2.54]],
  ['Narrow', [1.27, 1.27, 1.27, 1.27]],
  ['Moderate', [2.54, 2.54, 1.91, 1.91]],
  ['Wide', [2.54, 2.54, 5.08, 5.08]],
  // Left / right are the inside / outside margins (mirror_margins).
  ['Mirrored', [2.54, 2.54, 3.18, 2.54]],
]

const PAGE_SIZES: [string, number, number][] = [
  ['A4', 8.27, 11.69], ['Letter', 8.5, 11.0], ['Legal', 8.5, 14.0],
]

// examples.GALLERY by category: the class of the first example (the
// button's preview) and every example's label, in gallery order.
export const GALLERY: [string, string, string[]][] = [
  ['Start', 'article', ['Welcome tour', 'Blank document']],
  ['Boxes & elements', 'article', ['Coloured boxes', 'Fancy elements', 'Project status report', 'CV with timeline',
    'Programming tutorial', 'Magazine feature', 'Event programme', 'Business plan', 'Product review', 'Research project plan']],
  ['Articles', 'article', ['Single-column article', 'Two-column article',
    'Three-column document', 'Maths-heavy document', 'KOMA-Script article',
    'White paper', 'Literature review', 'Research proposal']],
  ['Journals', 'elsarticle', ['Elsevier journal preprint',
    'Elsevier two-column', 'IEEE conference paper',
    'APS Physical Review (RevTeX)', 'ACS journal article',
    'Springer LNCS conference paper', 'Springer Nature journal article',
    'ACM conference paper', 'AMS mathematics paper', 'MNRAS astronomy paper',
    'APA 7 psychology paper']],
  ['Theses & books', 'report', ['Thesis', 'Book chapter', 'Book (memoir)',
    'Report (KOMA-Script)', 'Book (KOMA-Script)', 'Book (Tufte)',
    'Monograph (AMS book)', 'Book (elegantbook)', 'Thesis (mimosis)',
    'Thesis (hepthesis, particle physics)', 'Thesis (suftesi, humanities)',
    'Thesis (toptesi, engineering)', 'Dissertation (disser)']],
  ['Teachers', 'article', ['Lesson plan and worksheet', 'Class organiser', 'End-of-term reports',
    'Lab report', 'Exam (exam class)', 'Homework / problem set']],
  ['Lecturers', 'article', ['Module handbook', 'Lab register', 'Lecture notes', 'Handout (Tufte)',
    'Quantum mechanics lecture']],
  ['Science', 'article', ['Science toolkit', 'XPS lab report', 'Physics problem sheet', 'Chemistry practical', 'Algorithms handout', 'Physics revision', 'Maths worksheet', 'Risk assessment', 'XPS surface-science paper',
    'XRD / nanomaterials paper', 'DFT computational study',
    'Battery / electrochemistry paper', 'Clinical trial (CONSORT)',
    'Ecology field study', 'Grant proposal (work packages)',
    'Response to reviewers', 'Lab SOP / risk assessment']],
  ['Letters & CV', 'letter', ['Letter', 'KOMA-Script letter', 'Business letter (akletter)', 'Academic CV',
    'Europass CV', 'CV (curve)', 'Technical memo', 'How-to guide']],
  ['Slides & posters', 'beamer', ['Presentation (beamer)',
    'Poster (tikzposter)', 'Poster (a0poster)', 'Standalone figure (TikZ)']],
  ['Planning', 'article', ['Daily planner', 'Weekly planner',
    'Monthly planner', 'Calendar', 'Meeting minutes', 'Minutes (meetingmins)']],
]

const cmds: Command[] = [
  // File
  { id: 'new', text: '&New', icon: 'file_new', shortcut: 'Ctrl+N' },
  { id: 'new_window', text: 'New &window', shortcut: 'Ctrl+Shift+N' },
  { id: 'open', text: '&Open...', icon: 'file_open', shortcut: 'Ctrl+O' },
  { id: 'open_tex_as_is', text: 'Open LaTeX as it is...',
    tooltip: 'Open a .tex exactly as written: edit it in the Code tab, the PDF compiles it unchanged (journal classes kTeX does not know), Save writes it back' },
  { id: 'open_in_new_window', text: 'Open in new wind&ow...', shortcut: 'Ctrl+Shift+O' },
  { id: 'save', text: '&Save', icon: 'file_save', shortcut: 'Ctrl+S' },
  { id: 'save_as', text: 'Save &As...', shortcut: 'Ctrl+Shift+S' },
  { id: 'close_doc', text: '&Close document' },
  { id: 'new_project', text: 'New &project...' },
  { id: 'split_documents', text: '&Split into documents...', icon: 'split_documents',
    tooltip: 'Split into documents: one per chapter or per section, as a project' },
  { id: 'open_project', text: 'Open pro&ject...', icon: 'project_open' },
  { id: 'save_project', text: 'Save projec&t' },
  { id: 'close_project', text: 'Close project' },
  { id: 'import_tex', text: 'Import .&tex...' },
  { id: 'import_office', text: 'Import .&rtf / .odt (LibreOffice, OpenOffice)...',
    tooltip: 'A Rich Text file (WordPad, TextEdit) or an OpenDocument text (LibreOffice, OpenOffice)' },
  { id: 'import_gdoc', text: 'Import &Google Doc...',
    tooltip: 'Paste a Google Docs link: your browser downloads it as Word, then it is imported' },
  { id: 'import_package', text: 'Import LaTeX &package (.zip, .tar.gz, .tar.bz2)...',
    tooltip: 'A LaTeX project in an archive, with its figures folders, .sty, .cls and .bib files' },
  { id: 'import_docx', text: 'Import .&docx...' },
  { id: 'import_pdf', text: 'Import .&pdf...' },
  { id: 'import_md', text: 'Import .&md...' },
  { id: 'export_tex', text: 'Export .&tex...' },
  { id: 'export_docx', text: 'Export .&docx (beta)...', icon: 'export_docx_icon' },
  { id: 'export_latex_zip', text: 'Export &LaTeX package (.zip)...' },
  { id: 'extract_ktex', text: 'E&xtract Files from .ktex...', icon: 'file_open',
    tooltip: 'A .ktex is an ordinary ZIP archive: take out its LaTeX (document.tex), pictures and references into a folder, to use without kTeX' },
  { id: 'export_pdf', text: 'Export .&pdf...', icon: 'export_pdf' },
  { id: 'print', text: '&Print…', icon: 'printer', shortcut: 'Ctrl+P' },
  { id: 'print_preview', text: 'Print pre&view…', icon: 'print_preview', shortcut: 'Ctrl+Shift+P',
    tooltip: 'See the pages exactly as they will print' },
  { id: 'show_in_explorer', text: 'Show in file e&xplorer' },
  { id: 'doc_props', text: 'Document &properties...' },
  { id: 'manage_styles', text: 'Manage &styles…' },
  { id: 'quit', text: '&Quit', shortcut: 'Ctrl+Q' },

  // Edit
  { id: 'undo', text: '&Undo', icon: 'undo', shortcut: 'Ctrl+Z' },
  { id: 'redo', text: '&Redo', icon: 'redo', shortcut: 'Ctrl+Y' },
  { id: 'cut', text: 'Cu&t', icon: 'cut', shortcut: 'Ctrl+X' },
  { id: 'copy', text: '&Copy', icon: 'copy', shortcut: 'Ctrl+C' },
  { id: 'paste', text: '&Paste', icon: 'paste', shortcut: 'Ctrl+V', popup: 'split',
    menu: [
      { text: 'Keep Source Formatting' }, { text: 'Keep Text Only' },
      { text: 'Picture' }, { text: 'LaTeX (as document content)' }, '-',
      { text: 'Paste Special…', icon: 'paste', command: 'paste_special', detail: 'Ctrl+Alt+V' },
    ] },
  { id: 'paste_special', text: 'Paste Special…', icon: 'paste', shortcut: 'Ctrl+Alt+V', popup: 'split',
    menu: [{ text: 'Paste Special…', command: 'paste_special', icon: 'paste', detail: 'Ctrl+Alt+V' }, { text: 'Screenshot', command: 'screenshot', icon: 'screenshot' }] },
  { id: 'select_all', text: 'Select &All', shortcut: 'Ctrl+A' },
  { id: 'clear_fmt', text: 'Clear &formatting', icon: 'clear_format' },
  { id: 'find', text: '&Find...', shortcut: 'Ctrl+F' },
  { id: 'replace', text: '&Replace...', shortcut: 'Ctrl+H' },

  // Alignment: exactly one is checked; the editor's body text is justified.
  { id: 'align_left', text: 'Align &left', icon: 'align_left', checkable: true, group: 'align' },
  { id: 'align_center', text: 'Align &center', icon: 'align_center', checkable: true, group: 'align' },
  { id: 'align_right', text: 'Align &right', icon: 'align_right', checkable: true, group: 'align' },
  { id: 'align_justify', text: '&Justify', icon: 'align_justify', checkable: true, group: 'align',
    checked: true },

  { id: 'cols_1', text: '&1 column', icon: 'one_column', checkable: true, group: 'cols', checked: true },
  { id: 'cols_2', text: '&2 columns', icon: 'two_columns', checkable: true, group: 'cols' },
  { id: 'cols_3', text: '&3 columns', icon: 'three_columns', checkable: true, group: 'cols' },

  // Format
  { id: 'bold', text: '&Bold', icon: 'bold', shortcut: 'Ctrl+B', checkable: true },
  { id: 'italic', text: '&Italic', icon: 'italic', shortcut: 'Ctrl+I', checkable: true },
  { id: 'underline', text: '&Underline', icon: 'underline', shortcut: 'Ctrl+U', checkable: true, popup: 'split',
    menu: (['single', 'double', 'wave', 'dotted', 'dashed'] as const).map((st): MenuItem => ({
      text: { single: 'Single', double: 'Double', wave: 'Wave', dotted: 'Dotted', dashed: 'Dashed' }[st],
      icon: 'underline_style', iconArg: st, command: `uline:${st}` })) },
  { id: 'grow_font', text: 'Grow Font', icon: 'grow_font', shortcut: 'Ctrl+Shift+>' },
  { id: 'shrink_font', text: 'Shrink Font', icon: 'shrink_font', shortcut: 'Ctrl+Shift+<' },
  { id: 'change_case', text: 'Change Case', icon: 'change_case', popup: 'instant',
    menu: [
      { text: 'Sentence case.', command: 'case:sentence' }, { text: 'lowercase', command: 'case:lower' },
      { text: 'UPPERCASE', command: 'case:upper' }, { text: 'Capitalize Each Word', command: 'case:capitalize' },
      { text: 'tOGGLE cASE', command: 'case:toggle' },
    ] },
  { id: 'font_color', text: 'Font Color', icon: 'font_color', iconArg: '#c00000', popup: 'split',
    menu: [
      { text: 'Automatic', command: 'fcolor:auto', icon: 'color_swatch', iconArg: '#000000' },
      ...([['000000', 'Black'], ['C00000', 'Dark red'], ['FF0000', 'Red'], ['FFC000', 'Orange'],
        ['FFFF00', 'Yellow'], ['92D050', 'Light green'], ['00B050', 'Green'], ['00B0F0', 'Light blue'], ['0070C0', 'Blue'],
        ['002060', 'Dark blue'], ['7030A0', 'Purple'], ['7F7F7F', 'Grey']] as const)
        .map(([c, name]): MenuItem => ({ text: name, icon: 'color_swatch', iconArg: `#${c}`, command: `fcolor:${c}` })),
      '-', { text: 'More Colors…', command: 'fcolor_more' },
    ] },
  { id: 'strike', text: '&Strikethrough', icon: 'strike', checkable: true },
  { id: 'code', text: '&Code (monospace)', icon: 'code', checkable: true },
  { id: 'smallcaps', text: 'Small caps', icon: 'smallcaps', checkable: true },
  { id: 'sub', text: 'Subs&cript', icon: 'subscript', checkable: true },
  { id: 'super', text: 'Su&perscript', icon: 'superscript', checkable: true },

  // Headings
  { id: 'h_body', text: 'Body text', checkable: true, group: 'heading', checked: true },
  ...[1, 2, 3, 4, 5].map((l): Command => ({
    id: `heading_${l}`, text: `Heading &${l}`, icon: 'heading', iconArg: String(l),
    checkable: true, group: 'heading',
  })),

  // Insert
  { id: 'math_inline', text: 'Inline &math', icon: 'math_inline', shortcut: 'Ctrl+M' },
  { id: 'math_block', text: 'Math &block', icon: 'math_block', shortcut: 'Ctrl+Shift+M' },
  { id: 'bullet', text: 'Bullet &list', icon: 'bullet_list', popup: 'split',
    menu: ([['disc', '•  Bullet'], ['circle', '◦  Circle'], ['square', '▪  Square'], ['dash', '–  Dash'],
      ['arrow', '▹  Arrow'], ['check', '✓  Check mark'], ['diamond', '⋄  Diamond']] as const)
      .map(([st, label]): MenuItem => ({ text: label, command: `bullet_style:${st}` })) },
  { id: 'numbered', text: '&Numbered list', icon: 'numbered_list', popup: 'split',
    menu: ([['arabic', '1.  2.  3.'], ['paren', '1)  2)  3)'], ['alpha', 'a.  b.  c.'], ['alphaparen', 'a)  b)  c)'],
      ['Alpha', 'A.  B.  C.'], ['roman', 'i.  ii.  iii.'], ['Roman', 'I.  II.  III.']] as const)
      .map(([st, label]): MenuItem => ({ text: label, command: `num_style:${st}` })) },
  { id: 'multilevel', text: 'Multilevel list', icon: 'multilevel_list', popup: 'split',
    menu: [
      { text: '1.  1.1.  1.1.1.', command: 'multilevel:legal' },
      { text: '1.  (a)  i.', command: 'multilevel:default' },
      { text: '•  –  ∗', command: 'multilevel:bullets' },
      '-', { text: 'Increase level (Increase Indent)', command: 'indent_inc' },
      { text: 'Decrease level (Decrease Indent)', command: 'indent_dec' },
    ] },
  { id: 'indent_dec', text: 'Decrease Indent', icon: 'indent_dec' },
  { id: 'indent_inc', text: 'Increase Indent', icon: 'indent_inc' },
  { id: 'sort_paras', text: 'Sort', icon: 'sort_icon', iconArg: '', popup: 'split',
    menu: [{ text: 'Sort A → Z', command: 'sort_paras' }, { text: 'Sort Z → A', command: 'sort_paras:desc' }] },
  { id: 'line_spacing', text: 'Line and Paragraph Spacing', icon: 'line_spacing', popup: 'instant',
    menu: ['1.0', '1.15', '1.5', '2.0', '2.5', '3.0'].map((v): MenuItem => ({ text: v, command: `spacing:${Number(v)}` })) },
  { id: 'para_shading', text: 'Shading', icon: 'shading_icon', iconArg: '#ffeb3b', popup: 'split',
    menu: [
      { text: 'No Color', command: 'pshade:none' },
      ...([['#ffeb3b', 'Yellow'], ['#fde2e1', 'Light red'], ['#dff0d8', 'Light green'],
        ['#dce8f7', 'Light blue'], ['#eeeeee', 'Grey'], ['#fff2cc', 'Cream']] as const)
        .map(([c, name]): MenuItem => ({ text: name, icon: 'color_swatch', iconArg: c, command: `pshade:${c}` })),
      '-', { text: 'More Colors…', command: 'pshade_more' },
    ] },
  { id: 'para_borders', text: 'Borders', icon: 'para_borders', popup: 'split',
    menu: [
      { text: 'Bottom Border', icon: 'para_borders', iconArg: 'bottom', command: 'border:bottom' },
      { text: 'Top Border', icon: 'para_borders', iconArg: 'top', command: 'border:top' },
      { text: 'Top and Bottom Borders', icon: 'para_borders', iconArg: 'topbottom', command: 'border:topbottom' },
      { text: 'Outside Borders', icon: 'para_borders', iconArg: 'box', command: 'border:box' },
      { text: 'No Border', icon: 'para_borders', iconArg: 'none', command: 'border:none' },
    ] },
  { id: 'link', text: '&Hyperlink...', icon: 'link', shortcut: 'Ctrl+K' },
  { id: 'footnote', text: '&Footnote...', icon: 'footnote' },
  { id: 'citation', text: 'Insert &citation…', icon: 'citation',
    tooltip: 'Insert citation: cite a reference at the cursor, e.g. [1] or (Smith, 2020)' },
  { id: 'manage_references', text: 'Reference &library…', icon: 'manage_references',
    tooltip: 'Reference library: add, edit, import and delete the references this document can cite (its bibliography)' },
  { id: 'refs_zotero', text: '&Zotero…', icon: 'refs_zotero',
    tooltip: 'Add references from your Zotero library: step-by-step help to connect it, then tick them in kTeX' },
  { id: 'refs_endnote', text: '&EndNote…', icon: 'refs_endnote', beta: true,
    tooltip: 'Add references from an EndNote export: EndNote XML (.xml), RIS (.ris) or EndNote tagged (.enw). BETA: not yet tested with real EndNote exports - please send feedback (Send feedback, top right) if something is missing or wrong.' },
  { id: 'refs_mendeley', text: '&Mendeley…', icon: 'refs_mendeley', beta: true,
    tooltip: 'Add references exported from Mendeley: BibTeX (.bib), RIS (.ris) or EndNote XML (.xml). BETA: not yet tested with real Mendeley exports - please send feedback (Send feedback, top right) if something is missing or wrong.' },
  { id: 'refs_kherveref', text: '&KherveRef…', icon: 'refs_kherveref',
    tooltip: 'Add references from a KherveRef (kRef) library: pick them in the library, they join this document\'s list' },
  { id: 'refs_bib', text: '&BibTeX (.bib)…', icon: 'refs_bib',
    tooltip: 'Add the references of a BibTeX file (.bib) to this document\'s reference library: from Zotero, Mendeley, JabRef, BibDesk, Overleaf or a co-author' },
  { id: 'refs_import', text: 'Import &file…', icon: 'refs_import',
    tooltip: 'Add references from a file: BibTeX (.bib), RIS (.ris), EndNote (.enw, .xml), from any reference manager' },
  // The bibliography style: how citations and the reference list print.
  { id: 'reference_style', text: 'Style', icon: 'reference_style', popup: 'instant',
    tooltip: 'How the citations and the reference list print: author–year or numbered',
    menu: BIB_STYLES.map(([code, label]): MenuItem => ({
      text: label, command: `bib_style_${code}`, checkable: true, checked: code === 'plainnat', icon: 'office', iconArg: `bibstyle_${code}`,
    })) },
  { id: 'captions', text: 'Captions && &labels…', icon: 'captions',
    tooltip: 'Every figure, table, equation and heading: change their captions and labels, or go to one' },
  { id: 'insert_reference', text: 'Insert &reference…', icon: 'citation',
    tooltip: 'Cite a reference of the document\'s reference list, or add a new one and cite it' },
  { id: 'bibliography', text: '&Bibliography…', icon: 'bibliography',
    tooltip: 'Add and edit the \\bibitem references of the document\'s reference list' },
  { id: 'check_citations', text: 'Check c&itations',
    tooltip: 'List cited keys that no KherveRef library or bibliography file defines' },
  { id: 'crossref', text: 'Cross-&ref...', icon: 'cross_ref' },
  { id: 'figure', text: 'F&igure...', icon: 'figure' },
  { id: 'table', text: '&Table...', icon: 'table' },
  { id: 'table_menu', text: 'Table', icon: 'table', popup: 'instant', menuKind: 'tableGrid' },
  { id: 'drawing', text: '&Drawing…', icon: 'drawing' },
  { id: 'shapes', text: 'Shapes', icon: 'shapes', popup: 'instant',
    menu: [
      { text: 'Lines', items: [{ text: 'Line', command: 'shape:line' }, { text: 'Arrow', command: 'shape:arrow' }] },
      { text: 'Rectangles', items: [{ text: 'Rectangle', command: 'shape:rect' }, { text: 'Rounded rectangle', command: 'shape:roundrect' }] },
      { text: 'Basic Shapes', items: ([['ellipse', 'Oval'], ['circle', 'Circle'], ['triangle', 'Triangle'], ['right_triangle', 'Right triangle'],
        ['diamond', 'Diamond'], ['parallelogram', 'Parallelogram'], ['trapezoid', 'Trapezoid'], ['pentagon', 'Pentagon'],
        ['hexagon', 'Hexagon'], ['octagon', 'Octagon'], ['halfcircle', 'Half circle'], ['plus', 'Cross'], ['house', 'House'],
        ['lightning', 'Lightning bolt'], ['text', 'Text box']] as const).map(([k, t]): MenuItem => ({ text: t, command: `shape:${k}` })) },
      { text: 'Block Arrows', items: [{ text: 'Right arrow', command: 'shape:block_arrow' }, { text: 'Chevron', command: 'shape:chevron' }] },
      { text: 'Stars', items: [{ text: '5-point star', command: 'shape:star' }, { text: '6-point star', command: 'shape:star6' }] },
    ] },
  { id: 'smartart', text: 'SmartArt', icon: 'smartart' },
  // Insert ▸ Illustrations: the drawing tools and the charts, each in one drop-down.
  { id: 'ill_drawing', text: 'Drawing', icon: 'drawing', popup: 'instant', tooltip: 'Draw a picture, add shapes, build a flowchart or a SmartArt diagram; 3D shapes, a chess board, cute animals',
    menu: [{ text: 'Drawing…', command: 'drawing', icon: 'drawing' },
      { text: 'Shapes', icon: 'shapes', items: [] },
      { text: 'Flowchart builder…', command: 'flowchart', icon: 'flowchart_builder' },
      { text: 'SmartArt', command: 'smartart', icon: 'smartart' },
      '-',
      { text: '3D Shapes', command: 'of_solid3d', icon: 'office', iconArg: 'solid3d' },
      { text: 'Chess Board', command: 'of_chess', icon: 'office', iconArg: 'chess' },
      { text: 'Cute', command: 'of_animals', icon: 'office', iconArg: 'animals' }] },
  { id: 'ill_charts', text: 'Charts', icon: 'chart', popup: 'instant', tooltip: 'A chart, a quick bar, line or pie chart, a Gantt chart, gauges, or a chart from a table',
    menu: [{ text: 'Chart…', command: 'chart', icon: 'chart' },
      { text: 'Quick Chart', command: 'ins_chart', icon: 'element', iconArg: 'chart' },
      { text: 'Gantt Chart', command: 'ins_gantt', icon: 'element', iconArg: 'gantt' },
      { text: 'Gauge', command: 'ins_gauge', icon: 'element', iconArg: 'gauge' },
      '-',
      { text: 'Chart from Table', command: 'tbl_chart', icon: 'element', iconArg: 'ch_hbar' }] },
  // Draw tab (Word's): ink on the page.
  { id: 'draw_tool', text: 'Draw', icon: 'draw_tool', checkable: true,
    tooltip: 'Draw: write and draw on the page with the chosen pen; click again (or Esc) to go back to typing. The ink prints in the PDF at its word. BETA: in the PDF a stroke may often miss the word it marks (LaTeX lays out the page differently), so check its position after compiling.' },
  { id: 'eraser_tool', text: 'Eraser', icon: 'eraser_tool', checkable: true, popup: 'split',
    tooltip: 'Eraser: drag over ink to remove the strokes it touches',
    menu: [
      { text: 'Stroke Eraser', icon: 'eraser_tool', command: 'eraser:stroke' },
      '-',
      { text: 'Erase All Ink', command: 'eraser:all' },
    ] },
  { id: 'add_pen', text: 'Add', icon: 'add_pen', popup: 'split',
    tooltip: 'Add a pen to the gallery (pick its colour)',
    menu: [
      { text: 'Add Pen', icon: 'ink_pen', iconArg: 'pen|#0063B1', command: 'add_pen:pen' },
      { text: 'Add Pencil', icon: 'ink_pen', iconArg: 'pencil|#7A7A7A', command: 'add_pen:pencil' },
      { text: 'Add Highlighter', icon: 'ink_pen', iconArg: 'highlighter|#FFFF00', command: 'add_pen:highlighter' },
      '-',
      { text: 'Reset Pens', command: 'pens:reset' },
    ] },
  // Insert ▸ Contents, as Word's References ▸ Table of Contents.
  { id: 'toc', text: 'Table of Contents', icon: 'toc', popup: 'instant',
    tooltip: 'Table of Contents: an automatic table built from the headings (Heading 1–3), kept up to date at each compile',
    menu: [
      { text: 'Automatic Table (3 levels)', icon: 'toc', command: 'toc:3' },
      { text: 'Automatic Table (2 levels)', icon: 'toc', command: 'toc:2' },
      { text: 'Automatic Table (1 level)', icon: 'toc', command: 'toc:1' },
      '-',
      { text: 'Update Table', icon: 'update_toc', command: 'update_toc' },
      { text: 'Remove Table of Contents', icon: 'remove_toc', command: 'remove_toc' },
    ] },
  { id: 'table_of_figures', text: 'Table of Figures', icon: 'table_of_figures', popup: 'instant',
    tooltip: 'Table of Figures: a list of the captioned figures or tables, with their pages',
    menu: [
      { text: 'List of Figures', icon: 'table_of_figures', command: 'tof:figures' },
      { text: 'List of Tables', icon: 'table', command: 'tof:tables' },
      '-',
      { text: 'Remove List of Figures', icon: 'remove_toc', command: 'remove_tof:figures' },
      { text: 'Remove List of Tables', icon: 'remove_toc', command: 'remove_tof:tables' },
    ] },
  { id: 'update_toc', text: 'Update Table', icon: 'update_toc',
    tooltip: 'Update Table: compile, so the tables of contents, figures and tables take the new headings and pages' },
  // Design tab (design.ts).
  { id: 'design_themes', text: 'Themes', icon: 'themes', popup: 'instant',
    tooltip: 'Themes: colours, fonts and a heading style together',
    menu: THEMES.map(([k, name]): MenuItem => ({ text: name, command: `theme:${k}`, checkable: true })) },
  { id: 'design_colors', text: 'Colours', icon: 'design_colors', popup: 'instant',
    tooltip: 'Colours: the accent of the headings and shaded bands',
    menu: [
      ...COLOR_SETS.map(([k, name, a, b]): MenuItem => ({ text: name, icon: 'design_colors', iconArg: `${a}|${b}`, command: `colors:${k}`, checkable: true })),
      '-', { text: 'Black (no colour)', command: 'colors:none' },
    ] },
  { id: 'design_fonts', text: 'Font', icon: 'design_fonts', popup: 'instant',
    tooltip: 'Fonts: the body and heading fonts',
    menu: FONT_SETS.map(([k, name]): MenuItem => ({ text: name, command: `fonts:${k}`, checkable: true })) },
  { id: 'para_spacing', text: 'Paragraph Spacing', icon: 'para_spacing', popup: 'instant',
    tooltip: 'Paragraph Spacing: the space between paragraphs and the line spacing of the whole document',
    menu: SPACING_SETS.map(([k, name, , sp, ls]): MenuItem => ({ text: name, detail: k === 'none' ? 'indent' : `${sp} pt, ${ls}`, command: `pspacing:${k}`, checkable: true })) },
  { id: 'set_default', text: 'Set as Default', icon: 'set_default',
    tooltip: 'Set as Default: new documents start with this design' },
  { id: 'watermark', text: 'Watermark', icon: 'watermark', popup: 'instant',
    menu: [
      ...WATERMARKS.map((w): MenuItem => ({ text: w, command: `watermark:${w}`, checkable: true })),
      '-', { text: 'Custom Watermark…', command: 'watermark_custom' },
      { text: 'Remove Watermark', icon: 'remove_toc', command: 'watermark_none' },
    ] },
  { id: 'page_color', text: 'Page Colour', icon: 'page_color', popup: 'instant',
    menu: [
      { text: 'No Colour', command: 'pagecolor:none' },
      ...([['#FFF2CC', 'Cream'], ['#FBE5D6', 'Peach'], ['#E2EFDA', 'Light green'], ['#DDEBF7', 'Light blue'],
        ['#EDE7F6', 'Lavender'], ['#F2F2F2', 'Light grey'], ['#FFFFE0', 'Light yellow']] as const)
        .map(([c, name]): MenuItem => ({ text: name, icon: 'color_swatch', iconArg: c, command: `pagecolor:${c}` })),
      '-', { text: 'More Colours…', command: 'pagecolor_more' },
    ] },
  { id: 'title_page', text: 'Title', icon: 'design_preview', iconArg: 'title:default', popup: 'instant',
    tooltip: 'A designed title page, in the accent colour (Colours)',
    menu: TITLE_STYLES.map(([k, name, tip]): MenuItem => ({ text: name, command: `titlestyle:${k}`, checkable: true, detail: tip, icon: 'design_preview', iconArg: `title:${k}` })) },
  { id: 'page_edge', text: 'Header', icon: 'design_preview', iconArg: 'edge:none', popup: 'instant',
    tooltip: 'A coloured band, a rule or a thumb tab at the top or edge of every page after the first',
    menu: PAGE_EDGES.map(([k, name, tip]): MenuItem => ({ text: name, command: `pageedge:${k}`, checkable: true, detail: tip, icon: 'design_preview', iconArg: `edge:${k}` })) },
  { id: 'chapter_titles', text: 'Chapter', icon: 'design_preview', iconArg: 'chapter:default', popup: 'instant',
    tooltip: 'How each chapter opens (a section, in a document without chapters), in the accent colour (Colours)',
    menu: CHAPTER_STYLES.map(([k, name, tip]): MenuItem => ({ text: name, command: `chapterstyle:${k}`, checkable: true, detail: tip, icon: 'design_preview', iconArg: `chapter:${k}` })) },
  { id: 'page_borders', text: 'Page Borders', icon: 'page_borders', popup: 'instant',
    menu: [
      { text: 'None', command: 'pageborder:none', checkable: true },
      ...PAGE_BORDERS.map(([k, name]): MenuItem => ({ text: name, command: `pageborder:${k}`, checkable: true })),
    ] },
  { id: 'chart', text: 'Chart', icon: 'chart' },
  { id: 'screenshot', text: 'Screenshot', icon: 'screenshot' },
  // Insert ▸ Elements: for manuals - menus, keys and folders.
  { id: 'ins_manual', text: 'Manual', icon: 'office', iconArg: 'menukeys', popup: 'instant',
    tooltip: 'For manuals: a menu path or keys in the text (Menu & Keys), or a folder and its files as a tree (Folder Tree)',
    menu: [{ text: 'Menu & Keys…', command: 'fx_keys', icon: 'office', iconArg: 'menukeys' }, { text: 'Folder Tree', command: 'of_dirtree', icon: 'office', iconArg: 'dirtree' }] },
  // Insert ▸ Elements: the codes a phone or a till scans.
  { id: 'ins_codes', text: 'Codes', icon: 'office', iconArg: 'barcode', popup: 'instant',
    tooltip: 'A QR code a phone scans, or an ISBN or EAN-13 barcode',
    menu: [{ text: 'QR Code', command: 'ins_qrcode', icon: 'element', iconArg: 'qrcode' }, { text: 'Barcode', command: 'of_barcode', icon: 'office', iconArg: 'barcode' }] },
  { id: 'flowchart', text: 'Fl&owchart builder…', icon: 'flowchart_builder', shortcut: 'Ctrl+Shift+F' },
  { id: 'raw', text: 'Raw LaTeX...' },
  { id: 'compile_start', text: 'Compile start marker' },
  { id: 'compile_end', text: 'Compile end marker' },
  { id: 'no_compile', text: 'Do not compile', icon: 'no_compile', checkable: true,
    tooltip: 'Leave the selected paragraphs out of the preview to compile faster (greyed). Click again on them to compile them again. Export always includes them.' },
  { id: 'review_log', text: 'Decisions', icon: 'review_log',
    tooltip: 'Every change and comment accepted or rejected in this document: what it was, who made it, who decided and when' },
  { id: 'chapters', text: 'Chapters', icon: 'chapters',
    tooltip: 'Your chapters in one list: tick which compile and which show while you write, drag them into order, add a new one or a file as a chapter' },
  { id: 'not_compile_start', text: 'Not-compile start marker' },
  { id: 'not_compile_end', text: 'Not-compile end marker' },
  { id: 'code_block', text: '&Code block...' },
  { id: 'symbol', text: '&Symbol...', icon: 'symbol', shortcut: 'Ctrl+Shift+G' },
  { id: 'equation_builder', text: '&Equation builder...', icon: 'equation_builder', shortcut: 'Ctrl+Shift+E' },
  { id: 'chemistry', text: 'C&hemical reaction...', icon: 'chemistry', shortcut: 'Ctrl+Shift+R' },
  { id: 'chemfig', text: 'Chemical &structure...', icon: 'chemfig_structure', shortcut: 'Ctrl+Shift+T' },
  { id: 'abstract', text: '&Abstract paragraph' },
  { id: 'keywords', text: 'Key&words paragraph' },
  { id: 'pagebreak', text: 'Page break', icon: 'page_break' },
  { id: 'hrule', text: 'Horizontal rule', icon: 'horizontal_rule' },
  { id: 'show_date', text: 'Date', icon: 'title_date', checkable: true, checked: true },
  { id: 'multicol', text: '&Multi-column region (2)...' },
  { id: 'poster_block', text: 'Poster block', icon: 'callout' },
  { id: 'poster_window', text: 'Poster blocks…', icon: 'callout' },
  // The Poster tab (actions/poster.ts).
  { id: 'poster_add', text: 'Add Block', icon: 'element', iconArg: 'poster_add', tooltip: 'A new block: under the lowest one when they are placed freely, else after the block the cursor is in' },
  { id: 'poster_all', text: 'All Blocks', icon: 'element', iconArg: 'poster_all', tooltip: 'Every block in one window: titles, places, widths and colours' },
  { id: 'poster_dup', text: 'Duplicate', icon: 'element', iconArg: 'poster_dup', tooltip: 'A copy of the block, with its text, just below and to the right' },
  { id: 'poster_del', text: 'Delete Block', icon: 'element', iconArg: 'delete', tooltip: 'Remove the block with its text (Ctrl+Z brings it back)' },
  { id: 'poster_free', text: 'Place Freely', icon: 'element', iconArg: 'poster_free', checkable: true, tooltip: 'On: every block can be dragged anywhere on the sheet, at any width and colour. Off: back to tikzposter\'s columns, side by side blocks becoming columns' },
  { id: 'poster_front', text: 'Bring to Front', icon: 'element', iconArg: 'poster_front', tooltip: 'Over the blocks it overlaps' },
  { id: 'poster_back', text: 'Send to Back', icon: 'element', iconArg: 'poster_back', tooltip: 'Under the blocks it overlaps' },
  { id: 'poster_align_left', text: 'Left', icon: 'align_left', tooltip: 'Against the sheet\'s left margin' },
  { id: 'poster_align_center', text: 'Centre', icon: 'align_center', tooltip: 'Centred across the sheet' },
  { id: 'poster_align_right', text: 'Right', icon: 'align_right', tooltip: 'Against the sheet\'s right margin' },
  { id: 'poster_full', text: 'Full Width', icon: 'element', iconArg: 'poster_full', tooltip: 'Across the sheet from margin to margin' },
  { id: 'poster_color', text: 'Block Colour', icon: 'element', iconArg: 'poster_color', popup: 'instant', tooltip: 'The block\'s title bar and frame',
    menu: [['', 'Theme'], ['1F6FB5', 'Blue'], ['00838F', 'Teal'], ['2E7D32', 'Green'], ['E65100', 'Orange'], ['C62828', 'Red'], ['AD1457', 'Pink'], ['6A1B9A', 'Purple'], ['455A64', 'Slate'], ['212121', 'Black']].map(([, n]): MenuItem => ({ text: n, command: `poster_color_${n.toLowerCase()}` })) },
  ...[['', 'Theme'], ['1F6FB5', 'Blue'], ['00838F', 'Teal'], ['2E7D32', 'Green'], ['E65100', 'Orange'], ['C62828', 'Red'], ['AD1457', 'Pink'], ['6A1B9A', 'Purple'], ['455A64', 'Slate'], ['212121', 'Black']].map(([, n]): Command => ({ id: `poster_color_${n.toLowerCase()}`, text: n })),
  { id: 'poster_scheme', text: 'Colours', icon: 'element', iconArg: 'poster_scheme', popup: 'instant', tooltip: 'The poster\'s colours: title, frames and block bars, highlights and a pale background',
    menu: POSTER_SCHEME_NAMES.map((n): MenuItem => ({ text: n, command: `poster_scheme_${n.toLowerCase()}` })) },
  ...POSTER_SCHEME_NAMES.map((n): Command => ({ id: `poster_scheme_${n.toLowerCase()}`, text: n })),
  { id: 'poster_bg', text: 'Background', icon: 'element', iconArg: 'poster_bg', popup: 'instant', tooltip: 'The colour of the sheet behind the blocks',
    menu: POSTER_BG_NAMES.map((n): MenuItem => ({ text: n, command: `poster_bg_${n.toLowerCase().replace(/\s+/g, '_')}` })) },
  ...POSTER_BG_NAMES.map((n): Command => ({ id: `poster_bg_${n.toLowerCase().replace(/\s+/g, '_')}`, text: n })),
  { id: 'poster_paper', text: 'Size', icon: 'element', iconArg: 'poster_paper', popup: 'instant', tooltip: 'The poster\'s paper',
    menu: [['a0paper', 'A0 (84 × 119 cm)'], ['a1paper', 'A1 (59 × 84 cm)'], ['a2paper', 'A2 (42 × 59 cm)']].map(([k, n]): MenuItem => ({ text: n, command: `poster_paper_${k}`, checkable: true })) },
  ...['a0paper', 'a1paper', 'a2paper'].map((k): Command => ({ id: `poster_paper_${k}`, text: k.slice(0, 2).toUpperCase(), checkable: true, group: 'posterpaper' })),
  { id: 'poster_orient', text: 'Orientation', icon: 'element', iconArg: 'poster_orient', popup: 'instant',
    menu: [{ text: 'Portrait', command: 'poster_portrait', checkable: true }, { text: 'Landscape', command: 'poster_landscape', checkable: true }] },
  { id: 'poster_portrait', text: 'Portrait', checkable: true, group: 'posterorient' },
  { id: 'poster_landscape', text: 'Landscape', checkable: true, group: 'posterorient' },
  { id: 'poster_textsize', text: 'Text Size', icon: 'element', iconArg: 'poster_textsize', popup: 'instant', tooltip: 'The size of the body text (tikzposter\'s class option)',
    menu: ['12pt', '14pt', '17pt', '20pt', '25pt'].map((z): MenuItem => ({ text: z, command: `poster_size_${z}`, checkable: true })) },
  ...['12pt', '14pt', '17pt', '20pt', '25pt'].map((z): Command => ({ id: `poster_size_${z}`, text: z, checkable: true, group: 'postersize' })),
  { id: 'poster_institute', text: 'Institute', icon: 'element', iconArg: 'poster_institute', tooltip: 'The line under the authors: department, university, place' },
  // Layout ▸ Book: packages a book is set with.
  { id: 'book_microtype', text: 'Fine typesetting', checkable: true, checkbox: true,
    tooltip: 'microtype, off unless ticked (this document only): finer justification, fewer hyphens and gaps, punctuation hanging slightly into the margin. The page here may break a line or two differently from the PDF' },
  { id: 'book_emptypage', text: 'Blank pages blank', checkable: true, checkbox: true, tooltip: 'emptypage: no header or page number on the blank page before a chapter' },
  { id: 'book_chapter_style', text: 'Chapter style', icon: 'office', iconArg: 'chapstyle', popup: 'instant',
    tooltip: 'fncychap: ready-made chapter openings (Sonny, Lenny, Glenn...)',
    // Each with a picture of its opening, and what it is in words.
    menu: [{ text: 'The class\'s own', command: 'bookchap:none', checkable: true, icon: 'office', iconArg: 'chap_none' },
      ...([['Sonny', 'Sonny: number boxed, between rules'], ['Lenny', 'Lenny: CHAPTER, big boxed number'], ['Glenn', 'Glenn: number in a box on a rule'],
        ['Conny', 'Conny: centred, thick rules'], ['Rejne', 'Rejne: number in a diamond'], ['Bjarne', 'Bjarne: spaced CHAPTER, Roman numeral'],
        ['Bjornstrup', 'Bjornstrup: grey band']] as const).map(([st, text]) => ({ text, command: `bookchap:${st}`, checkable: true, icon: 'office', iconArg: `chap_${st}` }))] },
  { id: 'bookchap:none', text: 'The class\'s own', checkable: true },
  ...['Sonny', 'Lenny', 'Glenn', 'Conny', 'Rejne', 'Bjarne', 'Bjornstrup'].map(st => ({ id: `bookchap:${st}`, text: st, checkable: true })),
  { id: 'callout', text: 'Box', icon: 'callout', popup: 'split',
    menu: CALLOUT_MENU.map(([k, name]) => ({ text: k === 'custom' ? 'Custom name and colour…' : name, command: `box_insert_${k}` })) },
  { id: 'theorem', text: 'Theorem', icon: 'theorem', popup: 'split',
    menu: THEOREM_KINDS.map(([k, name]) => ({ text: name, command: `thm_insert_${k}` })) },

  // View
  { id: 'view_formatted', text: 'Show &Visual tab', shortcut: 'Ctrl+1' },
  { id: 'view_continuous', text: 'Show C&ontinuous tab' },
  { id: 'view_latex', text: 'Show &Code tab', shortcut: 'Ctrl+2' },
  { id: 'view_pdf', text: 'Show &PDF', shortcut: 'Ctrl+3' },
  { id: 'view_console', text: 'Show Co&nsole', shortcut: 'Ctrl+6' },
  { id: 'visual_only', text: '&Visual only (like Word)', checkable: true, group: 'layout',
    tooltip: 'Hide the PDF and stop compiling while you write' },
  { id: 'side_by_side', text: 'PDF &side panel', shortcut: 'Ctrl+4', checkable: true,
    group: 'layout', checked: true },
  { id: 'pdf_window', text: 'PDF in its own &window', checkable: true, group: 'layout',
    tooltip: 'Show the PDF in a separate window, e.g. on a second screen' },
  { id: 'documents_dock', text: 'Documents', icon: 'documents_panel', shortcut: 'Ctrl+5', checkable: true },
  { id: 'repaginate', text: 'Fix page layout', icon: 'repaginate',
    tooltip: 'Lay the pages and columns out again from scratch: use it if text looks cut, overlapping or on the wrong page' },
  { id: 'fit_page_width', text: '&Fit page width', icon: 'fit_width', shortcut: 'Ctrl+0',
    checkable: true, checked: true },
  { id: 'show_latex_source', text: 'Show LaTeX &source', icon: 'code', checkable: true,
    tooltip: 'Show raw LaTeX in the text as its source instead of as the PDF shows it' },
  { id: 'theme_light', text: 'Light', checkable: true, group: 'theme', checked: true },
  { id: 'theme_dark', text: 'Dark', checkable: true, group: 'theme' },
  { id: 'spell_check', text: 'Check &spelling', icon: 'spell_check', checkable: true, checked: true },
  { id: 'submission_check', text: 'Check before submitting', icon: 'element', iconArg: 'checklist' },
  { id: 'grammar_check', text: 'Check &grammar', icon: 'grammar_check', checkable: true, checked: true,
    tooltip: 'Underlines grammar and punctuation slips in blue, as Word does (Harper, on this computer: your text never leaves it). Right-click one for its fixes' },
  // References ▸ Abbreviations (core/abbreviations.ts, acro).
  { id: 'abbreviation', text: 'Abbreviation', icon: 'abbreviation',
    tooltip: 'Put an abbreviation in the text, or add one: LaTeX writes it in full the first time, “X-ray photoelectron spectroscopy (XPS)”, and “XPS” after (acro)' },
  { id: 'abbreviation_list', text: 'List of abbreviations', icon: 'abbreviation_list',
    tooltip: 'The abbreviations used in the document, sorted, with what each stands for, under its own title (\\printacronyms)' },
  // Review ▸ Language: the document's language (core/languages.ts).
  { id: 'doc_language', text: 'Language', icon: 'doc_language', popup: 'instant',
    tooltip: 'The language the document is written in: LaTeX sets its words (Figure, Chapter, Contents...), its date, its hyphenation and its quotation marks in it (babel, csquotes). Chinese, Hindi and Urdu need XeLaTeX: the desktop app has it; on Overleaf, set the compiler to XeLaTeX',
    menu: [{ text: 'Not set (the class\'s English)', command: 'lang:none', checkable: true }, '-',
      ...LANGUAGES.map(l => ({ text: l.native === l.label ? l.label : `${l.label} - ${l.native}`, command: `lang:${l.id}`, checkable: true }))] },
  { id: 'lang:none', text: 'Not set (the class\'s English)', checkable: true },
  ...LANGUAGES.map(l => ({ id: `lang:${l.id}`, text: l.native === l.label ? l.label : `${l.label} - ${l.native}`, checkable: true })),
  { id: 'thesaurus', text: '&Thesaurus', icon: 'thesaurus', shortcut: 'Shift+F7', checkable: true,
    tooltip: 'Synonyms and opposites of the word at the caret, in a window of its own; double-click one to put it in the text' },
  { id: 'spelling_list', text: 'Spelling &list', icon: 'spelling_list', shortcut: 'F7', checkable: true },

  // Git
  { id: 'commit_now', text: '&Save snapshot and upload', icon: 'commit',
    tooltip: 'Save your work, create a version snapshot, and upload it to the cloud' },
  { id: 'pull', text: '&Download latest from cloud' },
  { id: 'overleaf_sync', text: 'S&ync with Overleaf', ribbon: 'Sync', icon: 'sync',
    tooltip: 'Saves, brings in what co-authors changed on Overleaf (text and pictures), sends what you changed, and says which in the status bar' },
  { id: 'overleaf_send', text: '&Send to Overleaf', icon: 'overleaf_send',
    tooltip: "Send this document to its Overleaf project. What co-authors changed there comes in first, so nothing of theirs is written over (the project link is asked the first time only)" },
  { id: 'overleaf_get', text: '&Get changes from Overleaf', icon: 'overleaf_get',
    tooltip: "Bring what co-authors changed on Overleaf into this document: edits in different places are both kept; a paragraph you both changed shows theirs as tracked changes. A linked document gets them by itself within a minute when nothing is unsaved" },
  { id: 'overleaf_zip', text: '&Download for Overleaf (.zip)…', icon: 'overleaf_zip',
    tooltip: 'A zip to upload as a new Overleaf project (works on a free plan). Their edits come back with Get changes from an Overleaf .zip' },
  { id: 'overleaf_zip_get', text: 'Get changes from an Overleaf .&zip…', icon: 'overleaf_get',
    tooltip: "On a free Overleaf plan: download the project from Overleaf (Menu ▸ Download ▸ Source), and what co-authors changed comes into this document" },
  { id: 'overleaf_review', text: 'Their edits as &tracked changes', ribbon: 'Track theirs', checkable: true,
    tooltip: "Off unless you tick it (this document only): each edit co-authors make on Overleaf comes in as a tracked change under their name, to accept or reject one by one, so you see who wrote what. Off, their edits come straight into the text; a paragraph you both changed is tracked either way" },
  { id: 'overleaf_open', text: '&Open in Overleaf', ribbon: 'Open',
    tooltip: 'Open the linked Overleaf project in your browser' },
  { id: 'overleaf_link', text: '&Link to Overleaf project…', ribbon: 'Link',
    tooltip: 'Choose which Overleaf project this document goes to (Set up Overleaf first)' },
  { id: 'overleaf_setup', text: 'Set &up Overleaf…', ribbon: 'Set up',
    tooltip: 'Once for all your documents: the Git token from your Overleaf account, with the steps to get it' },
  { id: 'save_as_template', text: 'Save as &Template…', icon: 'save_template_icon',
    tooltip: 'Keep this document as a starting point for new ones' },
  { id: 'tour', text: 'Take the guided &tour', icon: 'tour_icon',
    tooltip: 'A multi-page document that shows what kTeX does' },
  { id: 'live_together', text: '&Edit together…', icon: 'live_together', beta: true,
    tooltip: 'Beta. Edit this document live with others: send them a link, and you see each other type. They need no account and nothing installed.' },
  { id: 'coauthors', text: '&Co-authors…', icon: 'coauthors', beta: true,
    tooltip: 'Beta. Work on this document with others: share it (on GitHub, private), invite your co-authors, accept an invitation. In beta: it works, but has not yet been tried with real co-authors - keep a copy of important documents.' },
  { id: 'sync', text: 'S&ync', icon: 'sync', beta: true,
    tooltip: "Beta. Send your changes and bring in your co-authors': edits in different places are merged; a paragraph you both changed shows theirs as tracked changes to accept or reject. In beta: it works, but has not yet been tried with real co-authors - keep a copy of important documents." },
  { id: 'github', text: '&GitHub…', icon: 'github',
    tooltip: 'Sign in to GitHub, publish this document there or connect it to one of your repositories, and open a document from GitHub' },
  { id: 'configure_remotes', text: 'Other cloud connections (GitLab…)…' },
  { id: 'history', text: 'View &version history…', icon: 'history' },
  { id: 'branches', text: '&Branches…', icon: 'branch' },

  // Review
  { id: 'highlight', text: '&Highlight', icon: 'highlight', shortcut: 'Ctrl+Shift+H', popup: 'split',
    menu: [
      ...([['yellow', '#FFFF00'], ['green', '#90EE90'], ['blue', '#ADD8E6'], ['pink', '#FFB6C1'], ['orange', '#FFD700']] as const)
        .map(([n, c]): MenuItem => ({ text: n[0].toUpperCase() + n.slice(1), icon: 'color_swatch', iconArg: c, command: `hl:${n}` })),
      '-', { text: 'No Color', command: 'remove_highlight' },
    ] },
  { id: 'remove_highlight', text: 'Remove highlight' },
  { id: 'comment', text: 'New &comment', icon: 'comment', shortcut: 'Ctrl+Alt+M' },
  { id: 'your_name', text: 'Your &name…', icon: 'your_name',
    tooltip: 'Your name, shown on your comments and reviews (in the margin, the PDF and Word)' },
  { id: 'settings', text: '&Preferences…', icon: 'settings',
    tooltip: 'Settings: your name (on comments and reviews) and how kTeX starts' },
  { id: 'accept_comment', text: '&Accept', icon: 'accept_change', popup: 'split',
    menu: [{ text: 'Accept This Change', command: 'accept_comment' }, { text: 'Accept All Changes', command: 'accept_all' },
      '-', { text: 'Next change', command: 'next_change' }] },
  { id: 'reject_comment', text: '&Reject', icon: 'reject_change', popup: 'split',
    menu: [{ text: 'Reject This Change', command: 'reject_comment' }, { text: 'Reject All Changes', command: 'reject_all' },
      '-', { text: 'Next change', command: 'next_change' }] },
  { id: 'prev_change', text: 'Previous', icon: 'prev_comment' },
  { id: 'next_change', text: 'Next', icon: 'next_comment' },
  // Review ▸ Tracking, as Word's.
  { id: 'track_changes', text: 'Track Changes', icon: 'track_changes', checkable: true,
    tooltip: 'Track Changes: what you type is marked as inserted, what you delete stays struck through, with your name; Accept or Reject settles them. In the PDF: the changes package.' },
  { id: 'markup_view', text: 'All Markup', icon: 'markup_view', popup: 'instant',
    menu: [
      { text: 'Simple Markup', command: 'markup:simple', checkable: true },
      { text: 'All Markup', command: 'markup:all', checkable: true, checked: true },
      { text: 'No Markup', command: 'markup:none', checkable: true },
      { text: 'Original', command: 'markup:original', checkable: true },
    ] },
  { id: 'markup_options', text: 'Markup Options', icon: 'markup_options', popup: 'instant',
    menu: [
      { text: 'Comments', command: 'markup_comments', checkable: true, checked: true },
      { text: 'Insertions and Deletions', command: 'markup_insdel', checkable: true, checked: true },
    ] },
  ...(['all', 'simple', 'none', 'original'] as const).map((k): Command => ({ id: `markup:${k}`, text: k, checkable: true, group: 'markup', checked: k === 'all' })),
  { id: 'markup_comments', text: 'Comments', checkable: true, checked: true },
  { id: 'markup_insdel', text: 'Insertions and Deletions', checkable: true, checked: true },
  { id: 'prev_comment', text: '← &Previous comment', icon: 'prev_comment', shortcut: 'Ctrl+Shift+[' },
  { id: 'next_comment', text: '→ &Next comment', icon: 'next_comment', shortcut: 'Ctrl+Shift+]' },

  // Compile
  { id: 'compile_now', text: '&Compile PDF', icon: 'compile_pdf', shortcut: 'Ctrl+Shift+C' },
  { id: 'show_marks', text: 'Show formatting &marks', icon: 'formatting_marks', shortcut: 'Ctrl+*',
    checkable: true, tooltip: 'Show/Hide ¶: paragraph marks, page breaks and other hidden formatting symbols' },
  { id: 'auto_compile', text: 'Auto-compile', icon: 'auto_compile_on', checkable: true, checked: true, popup: 'split',
    menu: [
      { text: 'Auto - full-quality pictures', command: 'pictures_full', checkable: true },
      { text: 'Auto - medium pictures (faster)', command: 'pictures_medium', checkable: true, checked: true },
      { text: 'Auto - low-resolution pictures (fastest with pictures)', command: 'pictures_low', checkable: true },
      { text: 'Auto - no pictures (empty frames)', command: 'pictures_none', checkable: true },
    ] },
  { id: 'pictures_full', text: 'Full-quality pictures', checkable: true, group: 'pictures' },
  { id: 'pictures_medium', text: 'Medium pictures', checkable: true, group: 'pictures', checked: true },
  { id: 'pictures_low', text: 'Low-resolution pictures', checkable: true, group: 'pictures' },
  { id: 'pictures_none', text: 'No pictures', checkable: true, group: 'pictures' },
  { id: 'fast_latex', text: 'Fast LaTeX', icon: 'fast_latex', checkable: true, checked: true },
  { id: 'skip_images', text: 'Skip images', icon: 'compile_no_images', checkable: true },
  { id: 'compile_range', text: 'Compile range', icon: 'compile_range', checkable: true, checked: true },
  { id: 'compiler_latex', text: '&LaTeX (tectonic)', checkable: true, group: 'compiler', checked: true },
  { id: 'compiler_typst', text: '&Typst', checkable: true, group: 'compiler' },
  { id: 'compiler_status', text: 'Compiler &status…' },
  { id: 'download_bundle', text: '&Download offline bundle…' },
  { id: 'open_cache', text: '&Open the package cache folder' },
  { id: 'connect_claude', text: 'Connect to &Claude or ChatGPT…' },

  // Help
  { id: 'help_guide', text: '&User guide', icon: 'help_icon', shortcut: 'F1' },
  // The ? by Settings: everything the Help tab held, in a menu.
  { id: 'help_menu', text: 'Help', icon: 'help_icon', popup: 'instant', tooltip: 'Help: user guide, shortcuts, welcome page, updates, about',
    menu: [
      { text: 'User guide', command: 'help_guide', icon: 'help_icon', detail: 'F1' },
      { text: 'Keyboard shortcuts', command: 'shortcuts', icon: 'keyboard_icon' },
      { text: 'Welcome page…', command: 'welcome', icon: 'welcome_icon' },
      '-',
      { text: 'Check for updates', command: 'check_updates', icon: 'update_icon' },
      { text: 'About kTeX', command: 'about', icon: 'about_icon' },
    ] },
  { id: 'shortcuts', text: '&Keyboard shortcuts', icon: 'keyboard_icon' },
  { id: 'send_feedback', text: 'Send &feedback (beta)…' },
  { id: 'buy_coffee', text: 'Buy me a &coffee…', icon: 'coffee',
    tooltip: 'Support kTeX: a QR code and a link to buymeacoffee.com' },
  { id: 'about', text: '&About kTeX', icon: 'about_icon' },
  { id: 'welcome', text: '&Welcome page…', icon: 'welcome_icon' },
  { id: 'check_updates', text: 'Check for Updates', icon: 'update_icon' },
  { id: 'check_updates_menu', text: 'Check for &updates…' },
  { id: 'update_automatically', text: 'Update &automatically', checkable: true, checked: true },

  // Layout > Page Setup and Document type
  { id: 'margins', text: 'Margins', icon: 'page_margins', tip: 'margins', popup: 'instant',
    menu: [
      // Word's list: each preset drawn as a page with its margin lines.
      ...MARGIN_PRESETS.map(([name, [t, b, l, r]]): MenuItem => ({
        text: name, command: `margin_${name}`,
        detail: `Top: ${t.toFixed(2)} cm, Bottom: ${b.toFixed(2)} cm, Left: ${l.toFixed(2)} cm, Right: ${r.toFixed(2)} cm`,
        icon: 'margin_thumb', iconArg: `${name === 'Mirrored' ? 'm' : ''}${t},${b},${l},${r}`,
        checkable: true, checked: name === 'Normal',
      })),
      '-', { text: 'Custom Margins…', command: 'doc_props' },
    ] },
  { id: 'size', text: 'Size', icon: 'page_size', tip: 'pagesize', popup: 'instant',
    menu: [...PAGE_SIZES.map(([code, w, h]): MenuItem => ({
      text: code, command: `pagesize_${code}`, detail: `${(w * 2.54).toFixed(1)} cm × ${(h * 2.54).toFixed(1)} cm`,
      icon: 'paper_thumb', iconArg: `${w}x${h}`, checkable: true, checked: code === 'A4',
    }))] },
  { id: 'orientation', text: 'Orientation', icon: 'orientation', popup: 'instant',
    menu: [
      { text: 'Portrait', command: 'orient_portrait', icon: 'paper_thumb', iconArg: '8.27x11.69', checkable: true, checked: true },
      { text: 'Landscape', command: 'orient_landscape', icon: 'paper_thumb', iconArg: '11.69x8.27', checkable: true },
    ] },
  { id: 'columns', text: 'Columns', icon: 'two_columns', popup: 'instant',
    menu: [
      { text: 'One', command: 'cols_1', icon: 'one_column', checkable: true, checked: true },
      { text: 'Two', command: 'cols_2', icon: 'two_columns', checkable: true },
      { text: 'Three', command: 'cols_3', icon: 'three_columns', checkable: true },
    ] },
  // Header & Footer: Layout's group and the tab shown while one is edited
  // (a double-click in a page's top or bottom margin), as Word's.
  { id: 'hf_header', text: 'Header', icon: 'hf_header', tip: 'hf_header', popup: 'instant',
    menu: [
      { text: 'Blank', command: 'hf_header_blank', detail: 'Type your own' },
      { text: 'Blank (Three Columns)', command: 'hf_header_three', detail: 'Left, centre and right' },
      { text: 'Title and Date', command: 'hf_header_title', detail: 'The title at the left, the date at the right' },
      '-',
      { text: 'Edit Header', command: 'hf_goto_header' },
      { text: 'Remove Header', command: 'hf_header_remove' },
    ] },
  { id: 'hf_footer', text: 'Footer', icon: 'hf_footer', tip: 'hf_footer', popup: 'instant',
    menu: [
      { text: 'Blank', command: 'hf_footer_blank', detail: 'Type your own' },
      { text: 'Blank (Three Columns)', command: 'hf_footer_three', detail: 'Left, centre and right' },
      { text: 'Page Number', command: 'pagenum_bottom_c', detail: 'The page number in the middle' },
      { text: 'Page X of Y', command: 'pagenum_xy', detail: 'Page 2 of 7' },
      '-',
      { text: 'Edit Footer', command: 'hf_goto_footer' },
      { text: 'Remove Footer', command: 'hf_footer_remove' },
    ] },
  { id: 'hf_pagenum', text: 'Page Number', icon: 'hf_pagenum', tip: 'hf_pagenum', popup: 'instant',
    menu: [
      { text: 'Top of Page', items: [
        { text: 'Plain Number 1 (left)', command: 'pagenum_top_l' },
        { text: 'Plain Number 2 (centre)', command: 'pagenum_top_c' },
        { text: 'Plain Number 3 (right)', command: 'pagenum_top_r' },
      ] },
      { text: 'Bottom of Page', items: [
        { text: 'Plain Number 1 (left)', command: 'pagenum_bottom_l' },
        { text: 'Plain Number 2 (centre)', command: 'pagenum_bottom_c' },
        { text: 'Plain Number 3 (right)', command: 'pagenum_bottom_r' },
      ] },
      { text: 'Page X of Y', command: 'pagenum_xy', detail: 'Page 2 of 7, at the foot' },
      '-',
      { text: 'Remove Page Numbers', command: 'pagenum_remove' },
    ] },
  { id: 'hf_datetime', text: 'Date & Time', icon: 'hf_datetime', tooltip: 'Date & Time: today\'s date at the cursor in the header or footer (the date the PDF is made)' },
  { id: 'hf_field', text: 'Field', icon: 'hf_field', popup: 'instant', tooltip: 'Field: a value kept up to date - the page number, the number of pages, the date, the title or the author',
    menu: [
      { text: 'Page', command: 'hf_field_PAGE', detail: 'This page\'s number' },
      { text: 'Number of Pages', command: 'hf_field_NUMPAGES', detail: 'The document\'s page count' },
      { text: 'Date', command: 'hf_field_DATE', detail: 'Today\'s date' },
      { text: 'Title', command: 'hf_field_TITLE', detail: 'The document\'s title' },
      { text: 'Author', command: 'hf_field_AUTHOR', detail: 'The document\'s author' },
    ] },
  { id: 'hf_picture', text: 'Picture from File', icon: 'hf_picture', tooltip: 'Picture from File: a picture (a logo) at the cursor in the header or footer' },
  { id: 'hf_goto_header', text: 'Go to Header', icon: 'hf_goto_header', tooltip: 'Go to Header: edit this page\'s header' },
  { id: 'hf_goto_footer', text: 'Go to Footer', icon: 'hf_goto_footer', tooltip: 'Go to Footer: edit this page\'s footer' },
  { id: 'hf_prev', text: 'Previous', icon: 'hf_prev', tooltip: 'Previous: the header or footer of the page before' },
  { id: 'hf_next', text: 'Next', icon: 'hf_next', tooltip: 'Next: the header or footer of the page after' },
  { id: 'hf_link', text: 'Link to Previous', icon: 'hf_link', disabled: true, tooltip: 'Link to Previous: this document is one section, so every page shares its header and footer' },
  { id: 'hf_first', text: 'Different First Page', checkable: true, checkbox: true, tooltip: 'Different First Page: the first page gets its own header and footer (or none)' },
  { id: 'hf_oddeven', text: 'Different Odd & Even Pages', checkable: true, checkbox: true, tooltip: 'Different Odd & Even Pages: even pages get their own header and footer' },
  { id: 'hf_showtext', text: 'Show Document Text', checkable: true, checkbox: true, checked: true, tooltip: 'Show Document Text: show the page\'s text (dimmed) while the header or footer is edited' },
  { id: 'hf_close', text: 'Close Header and Footer', icon: 'hf_close', tooltip: 'Close Header and Footer: back to the document (Esc, or a double-click in the text)' },
  // Layout ▸ Breaks, Line Numbers, Hyphenation (Word's Page Setup group).
  { id: 'breaks', text: 'Breaks', icon: 'breaks', tip: 'breaks', popup: 'instant',
    menu: [
      { text: 'Page', command: 'brk_page', icon: 'page_break', detail: 'The next text starts on a new page' },
      { text: 'Column', command: 'brk_column', icon: 'column_break', detail: 'The next text starts in the next column' },
      '-',
      { text: 'Next Page', command: 'brk_next', icon: 'section_next', detail: 'Pending figures and tables, then a new page' },
      { text: 'Odd Page', command: 'brk_odd', icon: 'section_odd', detail: 'Starts on the next odd-numbered page' },
    ] },
  { id: 'line_numbers', text: 'Line Numbers', icon: 'line_numbers', tip: 'line_numbers', popup: 'instant',
    menu: [
      { text: 'None', command: 'ln_none', checkable: true, checked: true },
      { text: 'Continuous', command: 'ln_continuous', checkable: true },
      { text: 'Restart Each Page', command: 'ln_page', checkable: true },
      { text: 'Restart Each Section', command: 'ln_section', checkable: true },
    ] },
  { id: 'hyphenation', text: 'Hyphenation', icon: 'hyphenation', tip: 'hyphenation', popup: 'instant',
    menu: [
      { text: 'Automatic', command: 'hyph_auto', checkable: true, checked: true },
      { text: 'None', command: 'hyph_none', checkable: true },
    ] },
  { id: 'brk_page', text: 'Page' }, { id: 'brk_column', text: 'Column' },
  { id: 'brk_next', text: 'Next Page' }, { id: 'brk_odd', text: 'Odd Page' },
  ...(['none', 'continuous', 'page', 'section'] as const).map((k): Command => ({ id: `ln_${k}`,
    text: k, checkable: true, group: 'line_numbers', checked: k === 'none' })),
  { id: 'hyph_auto', text: 'Automatic', checkable: true, group: 'hyphenation', checked: true },
  { id: 'hyph_none', text: 'None', checkable: true, group: 'hyphenation' },
  // The Margins and Size menu entries, checked against the document.
  ...MARGIN_PRESETS.map(([name]): Command => ({ id: `margin_${name}`, text: name, checkable: true,
    group: 'margins', checked: name === 'Normal' })),
  ...PAGE_SIZES.map(([code]): Command => ({ id: `pagesize_${code}`, text: code, checkable: true,
    group: 'pagesize', checked: code === 'A4' })),
  { id: 'orient_portrait', text: 'Portrait', checkable: true, group: 'orient', checked: true },
  { id: 'orient_landscape', text: 'Landscape', checkable: true, group: 'orient' },
  { id: 'doc_class', text: 'article', icon: 'class_thumbnail', iconArg: 'article', tip: 'class',
    popup: 'instant', menuKind: 'classGrid', iconW: 26, iconH: 33 },

  // Table Design / Table Layout
  { id: 'tbl_row_above', text: 'Insert Above', icon: 'table_row_above' },
  { id: 'tbl_row_below', text: 'Insert Below', icon: 'table_row_below' },
  { id: 'tbl_col_left', text: 'Insert Left', icon: 'table_col_left' },
  { id: 'tbl_col_right', text: 'Insert Right', icon: 'table_col_right' },
  { id: 'tbl_del_row', text: 'Delete Row', icon: 'table_delete_row' },
  { id: 'tbl_del_col', text: 'Delete Column', icon: 'table_delete_col' },
  { id: 'tbl_delete', text: 'Delete Table', icon: 'table_delete' },
  { id: 'tbl_plain', text: 'Lines', icon: 'table_style_icon', iconArg: '', checkable: true,
    group: 'tblstyle', checked: true },
  { id: 'tbl_grid', text: 'Grid', icon: 'table_style_icon', iconArg: 'grid', checkable: true, group: 'tblstyle' },
  { id: 'tbl_booktabs', text: 'Journal', icon: 'table_style_icon', iconArg: 'booktabs', checkable: true,
    group: 'tblstyle' },
  { id: 'tbl_striped', text: 'Striped', icon: 'table_style_icon', iconArg: 'striped', checkable: true,
    group: 'tblstyle' },
  { id: 'tbl_nolines', text: 'No Lines', icon: 'table_style_icon', iconArg: 'plain', checkable: true,
    group: 'tblstyle' },
  ...FANCY_KINDS.map(([k, name]): Command => ({ id: `tbl_fancy_${k}`, text: name, icon: 'fancy_table', iconArg: k,
    checkable: true, group: 'tblstyle', tooltip: `${name}: the table drawn in one colour (pick it with Colour)` })),
  { id: 'tbl_fancy_color', text: 'Colour', icon: 'shading_icon', popup: 'instant',
    tooltip: 'The colour of a Banded, Coloured header or Accent lines table',
    menu: [...FANCY_COLORS.map(([c, name]): MenuItem => ({ text: name, icon: 'color_swatch', iconArg: `#${c}`, command: `tbl_fancy_c_${c}` })),
      '-', { text: 'Other colour…', command: 'tbl_fancy_custom' }] },
  ...FANCY_COLORS.map(([c, name]): Command => ({ id: `tbl_fancy_c_${c}`, text: name })),
  { id: 'tbl_fancy_custom', text: 'Other colour…' },
  // Insert ▸ Elements, Layout ▸ Margin Note (elements.ts) and their tabs.
  { id: 'ins_checklist', text: 'Checklist', icon: 'element', iconArg: 'checklist', tooltip: 'A list with tick boxes: a click opens its Checklist tab' },
  { id: 'ins_progress', text: 'Progress Bars', icon: 'element', iconArg: 'progress', tooltip: 'Labelled bars showing percentages' },
  { id: 'ins_timeline', text: 'Timeline', icon: 'element', iconArg: 'timeline', tooltip: 'Dated events on a line, down or across the page' },
  { id: 'ins_qrcode', text: 'QR Code', icon: 'element', iconArg: 'qrcode', tooltip: 'A QR code for a link, readers scan it with a phone' },
  { id: 'ins_code', text: 'Code Listing', icon: 'element', iconArg: 'code', tooltip: 'Program code with colours and line numbers' },
  { id: 'ins_dropcap', text: 'Drop Cap', icon: 'element', iconArg: 'dropcap', tooltip: 'A large first letter over several lines, at the start of the paragraph' },
  { id: 'ins_marginnote', text: 'Margin Note', icon: 'element', iconArg: 'marginnote', tooltip: 'A note in the right margin, beside the line it belongs to' },
  { id: 'w_edit', text: 'Edit…', icon: 'element', iconArg: 'edit', tooltip: 'Change the text (also: double-click it)' },
  { id: 'w_color', text: 'Colour', icon: 'element', iconArg: 'color', popup: 'instant', tooltip: 'Its colour',
    menu: [...WIDGET_COLORS.map(([c, name]): MenuItem => ({ text: name, icon: 'color_swatch', iconArg: `#${c}`, command: `w_color_${c}` })),
      '-', { text: 'Other colour…', command: 'w_color_custom' }] },
  ...WIDGET_COLORS.map(([c, name]): Command => ({ id: `w_color_${c}`, text: name })),
  { id: 'w_color_custom', text: 'Other colour…' },
  { id: 'w_delete', text: 'Delete', icon: 'element', iconArg: 'delete', tooltip: 'Remove it from the document (Ctrl+Z brings it back)' },
  { id: 'w_close', text: 'Close', icon: 'element', iconArg: 'close', tooltip: 'Leave it: the caret goes after it and this tab closes' },
  { id: 'ck_box', text: 'Boxes', icon: 'element', iconArg: 'ck_box', checkable: true, group: 'ckstyle' },
  { id: 'ck_circle', text: 'Circles', icon: 'element', iconArg: 'ck_circle', checkable: true, group: 'ckstyle' },
  { id: 'ck_cols_1', text: '1 column', checkable: true, group: 'ckcols' },
  { id: 'ck_cols_2', text: '2 columns', checkable: true, group: 'ckcols' },
  { id: 'ck_cols_3', text: '3 columns', checkable: true, group: 'ckcols' },
  { id: 'ck_grey', text: 'Grey done items', checkable: true, checkbox: true, tooltip: 'Ticked items in grey' },
  { id: 'ck_tick_all', text: 'Tick all', icon: 'element', iconArg: 'ck_tick' },
  { id: 'ck_untick_all', text: 'Untick all', icon: 'element', iconArg: 'ck_untick' },
  { id: 'pg_rounded', text: 'Rounded', icon: 'element', iconArg: 'pg_rounded', checkable: true, group: 'pgstyle' },
  { id: 'pg_square', text: 'Square', icon: 'element', iconArg: 'pg_square', checkable: true, group: 'pgstyle' },
  { id: 'pg_thin', text: 'Thin', icon: 'element', iconArg: 'pg_thin', checkable: true, group: 'pgstyle' },
  { id: 'pg_short', text: 'Short (4 cm)', checkable: true, group: 'pglen' },
  { id: 'pg_medium', text: 'Medium (7 cm)', checkable: true, group: 'pglen' },
  { id: 'pg_long', text: 'Long (10 cm)', checkable: true, group: 'pglen' },
  { id: 'pg_percent', text: 'Show percentages', checkable: true, checkbox: true },
  { id: 'tl_vertical', text: 'Down the page', icon: 'element', iconArg: 'tl_vertical', checkable: true, group: 'tllayout' },
  { id: 'tl_horizontal', text: 'Across', icon: 'element', iconArg: 'tl_horizontal', checkable: true, group: 'tllayout' },
  { id: 'tl_add', text: 'Add Event', icon: 'element', iconArg: 'tl_add' },
  { id: 'qr_small', text: 'Small', icon: 'element', iconArg: 'qr_small', checkable: true, group: 'qrsize' },
  { id: 'qr_medium', text: 'Medium', icon: 'element', iconArg: 'qr_medium', checkable: true, group: 'qrsize' },
  { id: 'qr_large', text: 'Large', icon: 'element', iconArg: 'qr_large', checkable: true, group: 'qrsize' },
  { id: 'qr_left', text: 'Left', icon: 'element', iconArg: 'align_left', checkable: true, group: 'qralign' },
  { id: 'qr_center', text: 'Centre', icon: 'element', iconArg: 'align_center', checkable: true, group: 'qralign' },
  { id: 'qr_right', text: 'Right', icon: 'element', iconArg: 'align_right', checkable: true, group: 'qralign' },
  { id: 'cd_lang', text: 'Language', icon: 'element', iconArg: 'cd_lang', popup: 'instant', tooltip: 'The programming language, for its colours',
    menu: CODE_LANGUAGES.map(([n], i): MenuItem => ({ text: n, command: `cd_lang_${i}` })) },
  ...CODE_LANGUAGES.map(([n], i): Command => ({ id: `cd_lang_${i}`, text: n })),
  { id: 'cd_light', text: 'Light', icon: 'element', iconArg: 'cd_light', checkable: true, group: 'cdtheme' },
  { id: 'cd_dark', text: 'Dark', icon: 'element', iconArg: 'cd_dark', checkable: true, group: 'cdtheme' },
  { id: 'cd_plain', text: 'Plain', icon: 'element', iconArg: 'cd_plain', checkable: true, group: 'cdtheme' },
  { id: 'cd_numbers', text: 'Line numbers', checkable: true, checkbox: true },
  { id: 'cd_frame', text: 'Frame', checkable: true, checkbox: true },
  { id: 'mn_plain', text: 'Text only', icon: 'element', iconArg: 'mn_plain', checkable: true, group: 'mnstyle' },
  { id: 'mn_line', text: 'Line beside', icon: 'element', iconArg: 'mn_line', checkable: true, group: 'mnstyle' },
  { id: 'mn_box', text: 'Box', icon: 'element', iconArg: 'mn_box', checkable: true, group: 'mnstyle' },
  { id: 'mn_room', text: 'Wide Margin', icon: 'element', iconArg: 'mn_room', tooltip: 'Right margin 4.5 cm, room for the notes (again: back to 2.5 cm)' },
  ...[2, 3, 4, 5].map((n): Command => ({ id: `dc_lines_${n}`, text: `${n} lines`, checkable: true, group: 'dclines' })),
  { id: 'dc_dropped', text: 'Dropped', icon: 'element', iconArg: 'dc_dropped', checkable: true, group: 'dcpos', tooltip: 'The letter inside the text' },
  { id: 'dc_margin', text: 'In margin', icon: 'element', iconArg: 'dc_margin', checkable: true, group: 'dcpos', tooltip: 'The letter hanging in the left margin' },
  { id: 'dc_smallcaps', text: 'Small capitals after', checkable: true, checkbox: true, tooltip: 'The rest of the word in small capitals' },
  { id: 'ins_pullquote', text: 'Pull Quote', icon: 'element', iconArg: 'pullquote', tooltip: 'A sentence set large and coloured, to catch the eye' },
  { id: 'ins_sidebar', text: 'Sidebar', icon: 'element', iconArg: 'sidebar', tooltip: 'A tinted panel beside the text (a fact file, further reading)' },
  { id: 'ins_rating', text: 'Rating', icon: 'element', iconArg: 'rating', tooltip: 'Stars or dots out of 5 or 10, one row per item' },
  { id: 'ins_gauge', text: 'Gauge', icon: 'element', iconArg: 'gauge', tooltip: 'Round meters showing percentages' },
  { id: 'ins_steps', text: 'Steps', icon: 'element', iconArg: 'steps', tooltip: 'Numbered steps joined by arrows: how it works' },
  { id: 'ins_gantt', text: 'Gantt Chart', icon: 'element', iconArg: 'gantt', tooltip: 'Tasks as bars across months or weeks, with milestones' },
  { id: 'ins_chart', text: 'Quick Chart', icon: 'element', iconArg: 'chart', tooltip: 'A bar, line or pie chart from a few numbers' },
  { id: 'ins_icon', text: 'Icon', icon: 'element', iconArg: 'icon', tooltip: 'A small picture in the text: phone, e-mail, star, warning…' },
  { id: 'tbl_chart', text: 'Chart from Table', icon: 'element', iconArg: 'chart', tooltip: 'A chart of this table\'s numbers, placed under it: the first row names the series, the first column the labels' },
  { id: 'pq_rules', text: 'Rules', icon: 'element', iconArg: 'pq_rules', checkable: true, group: 'pqstyle' },
  { id: 'pq_bar', text: 'Side bar', icon: 'element', iconArg: 'pq_bar', checkable: true, group: 'pqstyle' },
  { id: 'pq_marks', text: 'Quote marks', icon: 'element', iconArg: 'pq_marks', checkable: true, group: 'pqstyle' },
  { id: 'sb_right', text: 'Right', icon: 'element', iconArg: 'sb_right', checkable: true, group: 'sbpos', tooltip: 'Beside the next paragraph, on the right' },
  { id: 'sb_left', text: 'Left', icon: 'element', iconArg: 'sb_left', checkable: true, group: 'sbpos', tooltip: 'Beside the next paragraph, on the left' },
  { id: 'sb_full', text: 'Full width', icon: 'element', iconArg: 'sb_full', checkable: true, group: 'sbpos' },
  { id: 'rt_stars', text: 'Stars', icon: 'element', iconArg: 'rating', checkable: true, group: 'rtsym' },
  { id: 'rt_dots', text: 'Dots', icon: 'element', iconArg: 'rt_dots', checkable: true, group: 'rtsym' },
  { id: 'rt_max_5', text: 'Out of 5', checkable: true, group: 'rtmax' },
  { id: 'rt_max_10', text: 'Out of 10', checkable: true, group: 'rtmax' },
  { id: 'rt_value', text: 'Show the score', checkable: true, checkbox: true },
  { id: 'gg_half', text: 'Half circle', icon: 'element', iconArg: 'gauge', checkable: true, group: 'ggstyle' },
  { id: 'gg_ring', text: 'Ring', icon: 'element', iconArg: 'gg_ring', checkable: true, group: 'ggstyle' },
  { id: 'st_horizontal', text: 'Across', icon: 'element', iconArg: 'steps', checkable: true, group: 'stlayout' },
  { id: 'st_vertical', text: 'Down', icon: 'element', iconArg: 'st_vertical', checkable: true, group: 'stlayout' },
  { id: 'gt_grid', text: 'Grid lines', checkable: true, checkbox: true },
  { id: 'ch_bar', text: 'Columns', icon: 'element', iconArg: 'chart', checkable: true, group: 'chtype' },
  { id: 'ch_hbar', text: 'Bars', icon: 'element', iconArg: 'ch_hbar', checkable: true, group: 'chtype' },
  { id: 'ch_line', text: 'Line', icon: 'element', iconArg: 'ch_line', checkable: true, group: 'chtype' },
  { id: 'ch_pie', text: 'Pie', icon: 'element', iconArg: 'ch_pie', checkable: true, group: 'chtype' },
  { id: 'ch_small', text: 'Small', checkable: true, group: 'chsize' },
  { id: 'ch_medium', text: 'Medium', checkable: true, group: 'chsize' },
  { id: 'ch_large', text: 'Large', checkable: true, group: 'chsize' },
  { id: 'ch_legend', text: 'Legend', checkable: true, checkbox: true },
  { id: 'ch_zero', text: 'Start at 0', checkable: true, checkbox: true, tooltip: 'The value axis starts at 0; off, it starts near the smallest value. Set an exact minimum or maximum in Edit.' },
  { id: 'ic_normalsize', text: 'Text size', checkable: true, group: 'icsize' },
  { id: 'ic_large', text: 'Large', checkable: true, group: 'icsize' },
  { id: 'ic_Large', text: 'Larger', checkable: true, group: 'icsize' },
  { id: 'ic_huge', text: 'Huge', checkable: true, group: 'icsize' },
  // Science tab (actions/science.ts).
  { id: 'sci_units', text: 'Units', icon: 'element', iconArg: 'sci_units', tooltip: 'A value with its unit and uncertainty, set as SI quantities are: 9.81 m s⁻², 6.02 × 10²³' },
  { id: 'sci_sigfig', text: 'Sig. Figures', icon: 'element', iconArg: 'sci_sigfig', tooltip: 'Round a value to its uncertainty, or combine two (+ − × ÷) with error propagation' },
  { id: 'sci_constants', text: 'Constants', icon: 'element', iconArg: 'sci_const', popup: 'instant', tooltip: 'Physical constants with their values and units (CODATA)',
    menu: CONSTANTS.map(([name], i): MenuItem => ({ text: name, command: `sci_const_${i}` })) },
  ...CONSTANTS.map(([name], i): Command => ({ id: `sci_const_${i}`, text: name })),
  { id: 'sci_physics', text: 'Physics', icon: 'element', iconArg: 'sci_phys', popup: 'instant', tooltip: 'Bra-kets, derivatives, operators, vectors, commutators, norms',
    menu: PHYSICS.map(([name], i): MenuItem => ({ text: name, command: `sci_phys_${i}` })) },
  ...PHYSICS.map(([name], i): Command => ({ id: `sci_phys_${i}`, text: name })),
  { id: 'sci_nmr', text: 'NMR Nuclei', icon: 'element', iconArg: 'sci_nmr', tooltip: 'A table of NMR nuclei: spin, natural abundance, magnetogyric ratio γ, Larmor frequency and receptivity (IUPAC)' },
  { id: 'ins_datetime', text: 'Date && Time', icon: 'element', iconArg: 'ins_datetime', popup: 'split',
    tooltip: 'Date & Time: today\'s date at the cursor, as ISO 8601 (YYYY-MM-DD), anywhere in the document; the arrow has a time stamp and other forms',
    menu: [
      { text: 'ISO date', detail: 'YYYY-MM-DD', command: 'ins_date_iso' },
      { text: 'ISO date and time', detail: 'YYYY-MM-DD hh:mm', command: 'ins_datetime_iso' },
      { text: 'ISO 8601 time stamp', detail: 'YYYY-MM-DDThh:mm:ss±zone', command: 'ins_timestamp_iso' },
      { text: 'Long date', detail: '21 December 2026', command: 'ins_date_long' },
      { text: 'ISO date, updated in each PDF', detail: 'the day it is compiled', command: 'ins_date_field' },
    ] },
  { id: 'ins_date_iso', text: 'ISO date' }, { id: 'ins_datetime_iso', text: 'ISO date and time' },
  { id: 'ins_timestamp_iso', text: 'ISO 8601 time stamp' }, { id: 'ins_date_long', text: 'Long date' },
  { id: 'ins_date_field', text: 'ISO date, updated in each PDF' },
  { id: 'plot_import', text: 'Import from File', icon: 'element', iconArg: 'plot_import', tooltip: 'Read the data from a CSV, tab- or space-separated text file (x, y1, y2... per line; a header line names the columns)' },
  { id: 'sci_nuclear', text: 'Nuclide', icon: 'element', iconArg: 'sci_nuclear', tooltip: '²³⁸₉₂U, and alpha, beta or gamma decay equations worked out' },
  { id: 'sci_matrix', text: 'Matrix', icon: 'element', iconArg: 'sci_matrix', tooltip: 'A matrix of any size, with brackets, zeros, identity or dots' },
  { id: 'sci_plot', text: 'Data Plot', icon: 'element', iconArg: 'sci_plot', tooltip: 'Plot measured data (spectra, XPS, XRD, IR): paste columns, reversed axis, peak labels' },
  { id: 'sci_circuit', text: 'Circuit', icon: 'element', iconArg: 'sci_circuit', tooltip: 'An electric circuit: batteries, resistors, lamps, switches, meters, in series or parallel' },
  { id: 'sci_feynman', text: 'Feynman', icon: 'element', iconArg: 'sci_feynman', tooltip: 'Feynman diagrams of common processes, with your particle labels' },
  { id: 'sci_mo', text: 'MO Diagram', icon: 'element', iconArg: 'sci_mo', tooltip: 'Molecular orbital diagram of H₂ to Ne₂, filled with electrons' },
  { id: 'sci_bohr', text: 'Bohr Model', icon: 'element', iconArg: 'sci_bohr', tooltip: 'An atom with its electron shells, from its name or symbol' },
  { id: 'sci_element', text: 'Element Tiles', icon: 'element', iconArg: 'sci_element', tooltip: 'Periodic-table tiles: number, symbol, name and mass, coloured by family' },
  { id: 'sci_hazard', text: 'Hazard Labels', icon: 'element', iconArg: 'sci_hazard', tooltip: 'GHS pictograms, signal word and H / P statements, for SOPs and risk assessments' },
  { id: 'sci_scheme', text: 'Reaction Scheme', icon: 'element', iconArg: 'sci_scheme', tooltip: 'Structures joined by arrows with reagents above and conditions below (chemfig)' },
  { id: 'sci_algorithm', text: 'Algorithm', icon: 'element', iconArg: 'sci_algorithm', tooltip: 'Pseudocode with numbered lines and bold if / for / while / return' },
  { id: 'sci_notebook', text: 'Lab Notebook', icon: 'element', iconArg: 'sci_notebook', tooltip: 'A dated entry: aim, method, observations, result' },
  { id: 'plot_reverse', text: 'Reverse x axis', checkable: true, checkbox: true, tooltip: 'High to low, as binding energy and wavenumber are shown' },
  { id: 'plot_points', text: 'Points, not lines', checkable: true, checkbox: true },
  { id: 'plot_yticks', text: 'y axis numbers', checkable: true, checkbox: true },
  { id: 'circ_series', text: 'Series', icon: 'element', iconArg: 'sci_circuit', checkable: true, group: 'circlayout' },
  { id: 'circ_parallel', text: 'Parallel', icon: 'element', iconArg: 'circ_parallel', checkable: true, group: 'circlayout' },
  ...FEYNMAN_PROCESSES.map(([k, name]): Command => ({ id: `fey_${k}`, text: name, checkable: true, group: 'feyproc' })),
  ...MO_MOLECULES.map((m): Command => ({ id: `mo_${m}`, text: m.replace('2', '₂'), checkable: true, group: 'momol' })),
  { id: 'el_mass', text: 'Atomic mass', checkable: true, checkbox: true },
  ...GHS.map(([k, name, ch]): Command => ({ id: `ghs_${k}`, text: `${ch} ${name}`, checkable: true, checkbox: true })),
  { id: 'hz_danger', text: 'Danger', checkable: true, group: 'hzsignal' },
  { id: 'hz_warning', text: 'Warning', checkable: true, group: 'hzsignal' },
  { id: 'alg_numbers', text: 'Line numbers', checkable: true, checkbox: true },
  { id: 'sci_risk', text: 'Risk Matrix', icon: 'element', iconArg: 'sci_risk', tooltip: 'A 5 × 5 likelihood × severity grid with your risks placed on it' },
  { id: 'sci_signs', text: 'Safety Signs', icon: 'element', iconArg: 'sci_signs', tooltip: 'Mandatory, prohibition, warning, emergency and fire signs (ISO 7010 style)' },
  { id: 'sci_forces', text: 'Forces', icon: 'element', iconArg: 'sci_forces', tooltip: 'A free-body diagram: an object (on a slope) with labelled force arrows' },
  { id: 'sci_optics', text: 'Ray Diagram', icon: 'element', iconArg: 'sci_optics', tooltip: 'A converging or diverging lens with its rays and the image worked out' },
  { id: 'sci_wave', text: 'Wave', icon: 'element', iconArg: 'sci_wave', tooltip: 'A wave with its wavelength and amplitude marked' },
  { id: 'sci_levels', text: 'Energy Levels', icon: 'element', iconArg: 'sci_levels', tooltip: 'Energy levels with transitions, as for hydrogen' },
  { id: 'sci_function', text: 'Function Plot', icon: 'element', iconArg: 'sci_function', tooltip: 'Graphs of y = f(x): type sin(x), x^2 - 1, exp(-x^2)…' },
  { id: 'sci_numberline', text: 'Number Line', icon: 'element', iconArg: 'sci_numberline', tooltip: 'A number line with open and closed points and intervals' },
  { id: 'sci_venn', text: 'Venn Diagram', icon: 'element', iconArg: 'sci_venn', tooltip: 'Two or three sets with what each region holds' },
  { id: 'sci_triangle', text: 'Triangle', icon: 'element', iconArg: 'sci_triangle', tooltip: 'A triangle from its three sides, with its angles worked out' },
  { id: 'sci_stats', text: 'Statistics', icon: 'element', iconArg: 'sci_stats', tooltip: 'A histogram or box plot of your numbers, with mean, median and s' },
  { id: 'sci_unitcircle', text: 'Unit Circle', icon: 'element', iconArg: 'sci_unitcircle', tooltip: 'The unit circle with your angles, their sines and cosines' },
  { id: 'sg_captions', text: 'Captions', checkable: true, checkbox: true },
  ...SIGNS.map(([k, cap, , , ch]): Command => ({ id: `sg_${k}`, text: `${ch} ${cap}`, checkable: true, checkbox: true })),
  { id: 'sg_menu', text: 'Signs', icon: 'element', iconArg: 'sci_signs', popup: 'instant', tooltip: 'Tick the signs to show',
    menu: (['mandatory', 'prohibition', 'warning', 'emergency', 'fire'] as const).map((fam): MenuItem => ({
      text: fam[0].toUpperCase() + fam.slice(1), items: SIGNS.filter(sg => sg[2] === fam).map(([k, cap, , , ch]): MenuItem => ({ text: `${ch} ${cap}`, command: `sg_${k}`, checkable: true })) })) },
  { id: 'fb_box', text: 'Box', checkable: true, group: 'fbobj' }, { id: 'fb_ball', text: 'Ball', checkable: true, group: 'fbobj' },
  { id: 'fb_slope', text: 'On a slope', checkable: true, group: 'fbobj' },
  { id: 'op_converging', text: 'Converging', checkable: true, group: 'oplens' }, { id: 'op_diverging', text: 'Diverging', checkable: true, group: 'oplens' },
  { id: 'wv_labels', text: 'λ and A', checkable: true, checkbox: true }, { id: 'wv_second', text: 'Second wave', checkable: true, checkbox: true },
  { id: 'wv_kind', text: 'Type', icon: 'element', iconArg: 'sci_wave', popup: 'instant',
    menu: WAVE_KINDS.map(([k, name, tip]): MenuItem => ({ text: name, command: `wv_k_${k}`, checkable: true, detail: tip })) },
  ...WAVE_KINDS.map(([k, name]): Command => ({ id: `wv_k_${k}`, text: name, checkable: true, group: 'wvkind' })),
  { id: 'wv_x', text: 'Distance x', checkable: true, group: 'wvaxis' }, { id: 'wv_t', text: 'Time t', checkable: true, group: 'wvaxis' },
  { id: 'wv_axes', text: 'Axes', checkable: true, checkbox: true }, { id: 'wv_peaks', text: 'Crests, nodes…', checkable: true, checkbox: true },
  { id: 'wv_arrow', text: 'Direction v', checkable: true, checkbox: true },
  { id: 'fn_grid', text: 'Grid', checkable: true, checkbox: true },
  { id: 'tri_angles', text: 'Angles', checkable: true, checkbox: true },
  { id: 'st_hist', text: 'Histogram', checkable: true, group: 'stkind' }, { id: 'st_box', text: 'Box plot', checkable: true, group: 'stkind' },
  { id: 'uc_proj', text: 'Sine and cosine lines', checkable: true, checkbox: true },
  { id: 'nb_add', text: 'Add Section', icon: 'element', iconArg: 'nb_add', tooltip: 'A new section with its own heading: Hypothesis, Reagents, Safety, anything' },
  { id: 'nb_templates', text: 'Templates', icon: 'element', iconArg: 'sci_notebook', popup: 'instant', tooltip: 'Start from a set of sections; text under a heading of the same name is kept',
    menu: NOTEBOOK_TEMPLATES.map(([name, heads]): MenuItem => ({ text: name, command: `nb_tpl_${name.replace(/\W/g, '')}`, detail: heads.join(', ') })) },
  ...NOTEBOOK_TEMPLATES.map(([name]): Command => ({ id: `nb_tpl_${name.replace(/\W/g, '')}`, text: name })),
  { id: 'nb_beside', text: 'Headings beside', checkable: true, group: 'nblayout' },
  { id: 'nb_above', text: 'Headings above', checkable: true, group: 'nblayout' },
  { id: 'nb_signature', text: 'Signature lines', checkable: true, checkbox: true, tooltip: 'Signed and date lines at the foot, with the author\'s name under the signature' },
  { id: 'nb_witness', text: 'Witness line', checkable: true, checkbox: true, tooltip: 'A Witnessed by / Date line at the foot, as research notebooks require' },
  { id: 'sci_geometry', text: 'Geometry', icon: 'element', iconArg: 'sci_geometry' },
  ...GEO_SHAPES.map(([k, name]): Command => ({ id: `geo_${k}`, text: name, checkable: true, group: 'geoshape' })),
  { id: 'geo_shape', text: 'Shape', icon: 'element', iconArg: 'sci_geometry', popup: 'instant',
    menu: GEO_SHAPES.map(([k, name]): MenuItem => ({ text: name, command: `geo_${k}`, checkable: true })) },
  { id: 'geo_points', text: 'Edit as Points', icon: 'element', iconArg: 'geo_points' },
  { id: 'geo_sides', text: 'Side lengths', checkable: true, checkbox: true },
  { id: 'geo_angles', text: 'Angles', checkable: true, checkbox: true },
  { id: 'geo_ticks', text: 'Equal-side ticks', checkable: true, checkbox: true },
  { id: 'geo_fill', text: 'Shaded', checkable: true, checkbox: true },
  { id: 'tbl_header', text: 'Header Row', icon: 'header_row', checkable: true, checked: true },
  { id: 'tbl_repeat', text: 'Repeat Header Rows', icon: 'repeat_header', checkable: true },
  { id: 'tbl_merge', text: 'Merge Cells', icon: 'table_merge' },
  { id: 'tbl_split', text: 'Split Cells', icon: 'table_split' },
  { id: 'tbl_sort_up', text: 'Sort A→Z', icon: 'sort_icon', iconArg: '' },
  { id: 'tbl_sort_down', text: 'Sort Z→A', icon: 'sort_icon', iconArg: 'desc' },
  { id: 'tbl_shading', text: 'Shading', icon: 'shading_icon', iconArg: '#ffeb3b', popup: 'split',
    menu: [
      { text: 'No Color', command: 'shade:none' },
      ...([['#ffeb3b', 'Yellow'], ['#fde2e1', 'Light red'], ['#dff0d8', 'Light green'],
        ['#dce8f7', 'Light blue'], ['#eeeeee', 'Grey'], ['#fff2cc', 'Cream']] as const)
        .map(([c, name]): MenuItem => ({ text: name, icon: 'color_swatch', iconArg: c, command: `shade:${c}` })),
      '-', { text: 'More Colors…', command: 'shade_more' },
    ] },
  { id: 'tbl_align_l', text: 'Align Left', icon: 'align_left', checkable: true, group: 'tblalign',
    checked: true },
  { id: 'tbl_align_c', text: 'Center', icon: 'align_center', checkable: true, group: 'tblalign' },
  { id: 'tbl_align_r', text: 'Align Right', icon: 'align_right', checkable: true, group: 'tblalign' },

  // Picture
  { id: 'fig_left', text: 'Left', icon: 'align_left', checkable: true, group: 'figalign' },
  { id: 'fig_center', text: 'Center', icon: 'align_center', checkable: true, group: 'figalign',
    checked: true },
  { id: 'fig_right', text: 'Right', icon: 'align_right', checkable: true, group: 'figalign' },
  ...[0.25, 0.5, 0.75, 1].map((f): Command => ({
    id: `fig_w${f * 100}`, text: `${f * 100}% width`, icon: 'picture_width', iconArg: String(f),
  })),
  { id: 'caption', text: 'Insert Caption', icon: 'caption' },
  { id: 'fig_edit', text: 'Edit drawing', icon: 'picture_edit' },
  // The Picture tab, as Word's Picture Format (app/actions/pictureFormat.ts).
  { id: 'pic_change', text: 'Change Picture…', icon: 'office', iconArg: 'pic_change', tooltip: 'Show another picture file in this figure, keeping its size, crop, caption and place' },
  { id: 'pic_reset', text: 'Reset Figure', icon: 'office', iconArg: 'pic_reset', tooltip: 'Take back the crop, turn, border and corrections: the picture as it was inserted' },
  { id: 'pic_corrections', text: 'Corrections', icon: 'office', iconArg: 'pic_corrections', popup: 'instant',
    tooltip: 'Brightness and contrast, as Word\'s Corrections. The picture is adjusted into a copy; Reset Picture goes back to the original',
    menu: [
      { text: 'Brightness', items: [-40, -20, 0, 20, 40].map((v): MenuItem => ({ text: `${v > 0 ? '+' : ''}${v}%`, command: `pic_bright_${v}` })) },
      { text: 'Contrast', items: [-40, -20, 0, 20, 40].map((v): MenuItem => ({ text: `${v > 0 ? '+' : ''}${v}%`, command: `pic_contrast_${v}` })) },
      '-', { text: 'Picture Corrections Options…', command: 'pic_corrections_more' }, { text: 'Reset Corrections', command: 'pic_corrections_reset' },
    ] },
  { id: 'pic_color', text: 'Color', icon: 'office', iconArg: 'pic_color', popup: 'instant',
    tooltip: 'Saturation and recolour: grayscale, sepia, washout, black and white',
    menu: [
      { text: 'Saturation', items: [0, 33, 66, 100, 150, 200].map((v): MenuItem => ({ text: `${v}%`, command: `pic_sat_${v}` })) },
      '-', { text: 'Grayscale', command: 'pic_recolor_grayscale' }, { text: 'Sepia', command: 'pic_recolor_sepia' },
      { text: 'Washout', command: 'pic_recolor_washout' }, { text: 'Black and white', command: 'pic_recolor_bw' },
      '-', { text: 'No Recolor', command: 'pic_recolor_none' }, { text: 'Picture Corrections Options…', command: 'pic_corrections_more' },
    ] },
  { id: 'pic_border', text: 'Figure Border', icon: 'office', iconArg: 'pic_border', popup: 'instant',
    tooltip: 'A line round the picture: its weight and colour',
    menu: [
      { text: 'No Outline', command: 'pic_border_0' }, '-',
      { text: 'Thin (¾ pt)', command: 'pic_border_75' }, { text: 'Medium (1½ pt)', command: 'pic_border_150' }, { text: 'Thick (3 pt)', command: 'pic_border_300' }, '-',
      ...([['000000', 'Black'], ['808080', 'Grey'], ['1F6FB5', 'Blue'], ['2E7D32', 'Green'], ['C62828', 'Red'], ['E65100', 'Orange']] as const)
        .map(([c, n]): MenuItem => ({ text: n, icon: 'color_swatch', iconArg: `#${c}`, command: `pic_bcolor_${c}` })),
    ] },
  { id: 'pic_rotate', text: 'Rotate', icon: 'office', iconArg: 'pic_rotate', popup: 'instant', tooltip: 'Turn or flip the picture',
    menu: [{ text: 'Rotate Right 90°', command: 'pic_rot_r' }, { text: 'Rotate Left 90°', command: 'pic_rot_l' }, '-',
      { text: 'Flip Vertical', command: 'pic_flip_v' }, { text: 'Flip Horizontal', command: 'pic_flip_h' }, '-',
      { text: 'More Rotation Options…', command: 'pic_rot_more' }] },
  { id: 'pic_crop', text: 'Crop', icon: 'office', iconArg: 'pic_crop', popup: 'split', tooltip: 'Cut off the edges of the picture with the mouse: drag the black handles, then press Enter or click elsewhere',
    menu: [{ text: 'Crop', command: 'pic_crop' }, { text: 'Remove Crop', command: 'pic_crop_none' }] },
  { id: 'pic_width', text: 'Width', icon: 'picture_width', iconArg: '0.75', popup: 'instant', tooltip: 'The picture\'s width: a share of the text width, or in cm',
    menu: [...[25, 50, 75, 100].map((v): MenuItem => ({ text: `${v}%`, command: `fig_w${v}` })), '-', { text: 'Size…', command: 'pic_size' }] },
  { id: 'fig_delete', text: 'Delete Figure', icon: 'picture_delete', tooltip: 'Remove the figure: its picture and caption (Ctrl+Z brings it back)' },

  // Equation
  { id: 'eq_edit', text: 'Edit Equation', icon: 'equation_builder' },
  { id: 'eq_numbered', text: 'Numbered', icon: 'equation_numbered', checkable: true, checked: true },
  { id: 'eq_label', text: 'Label…', icon: 'cross_ref', tooltip: 'Name this equation so a cross-reference can point to it' },
  { id: 'eq_delete', text: 'Delete Equation', icon: 'equation_delete' },

  // Theorem
  ...THEOREM_KINDS.map(([k, name]): Command => ({
    id: `thm_kind_${k}`, text: name, icon: 'theorem', checkable: true, group: 'thmkind',
    checked: k === 'theorem', tooltip: name,
  })),
  ...THEOREM_KINDS.map(([k, name]): Command => ({ id: `thm_insert_${k}`, text: name })),
  { id: 'thm_title', text: 'Name…', icon: 'picture_edit' },
  { id: 'thm_proof_after', text: 'Proof After', icon: 'theorem', tooltip: 'A proof right after this theorem' },
  { id: 'thm_text_after', text: 'Text after', icon: 'formatting_marks' },
  { id: 'thm_remove', text: 'Remove (keep text)', icon: 'clear_format' },
  { id: 'thm_delete', text: 'Delete', icon: 'table_delete' },

  // Callout box
  ...CALLOUT_MENU.map(([k, name]): Command => ({
    id: `box_kind_${k}`, text: name, icon: 'callout', checkable: true, group: 'boxkind',
    checked: k === 'note', tooltip: `Make this a ${name} box`,
  })),
  ...CALLOUT_MENU.map(([k, name]): Command => ({ id: `box_insert_${k}`, text: name })),
  { id: 'box_title', text: 'Title…', icon: 'picture_edit', tooltip: 'The text in the box\'s title bar' },
  { id: 'box_style', text: 'Name & Colour…', icon: 'callout', tooltip: 'Change the box\'s name and colour (also: click its title bar)' },
  { id: 'box_para_after', text: 'Text after box', icon: 'formatting_marks', tooltip: 'A new ordinary paragraph after the box' },
  { id: 'mn_up', text: 'Move up', icon: 'move_up', tooltip: 'Move the note to the end of the paragraph before: the margin beside it' },
  { id: 'mn_down', text: 'Move down', icon: 'move_down', tooltip: 'Move the note to the start of the paragraph after' },
  { id: 'block_up', text: 'Move up', icon: 'move_up', tooltip: 'Move it above the block before it (or drag its grip ⋮⋮ in the margin)' },
  { id: 'block_down', text: 'Move down', icon: 'move_down', tooltip: 'Move it below the block after it (or drag its grip ⋮⋮ in the margin)' },
  { id: 'box_remove', text: 'Remove box', icon: 'clear_format', tooltip: 'Remove the box, keep its text' },
  { id: 'box_delete', text: 'Delete box', icon: 'table_delete', tooltip: 'Delete the box and its text' },
  { id: 'box_color', text: 'Colour…', icon: 'callout', tooltip: 'Any colour for this box (frame, title bar and tint)' },

  // View tab: the Visual / Code / Console pages and where the PDF lives.
  { id: 'page_visual', text: 'Visual', icon: 'page_view', checkable: true, group: 'page', checked: true },
  { id: 'page_continuous', text: 'Continuous', icon: 'continuous_view', checkable: true, group: 'page' },
  { id: 'page_code', text: 'Code', icon: 'code', checkable: true, group: 'page' },
  { id: 'page_console', text: 'Console', icon: 'console_view', checkable: true, group: 'page' },
  { id: 'pdf_panel', text: 'PDF', icon: 'export_pdf', checkable: true, checked: true },
  { id: 'pdf_detach', text: 'Detach PDF', icon: 'pdf_detach', checkable: true },

  // Examples tab: one drop-down of page previews per gallery category.
  ...GALLERY.filter(([cat]) => cat !== 'Start').map(([cat, cls, items]): Command => ({
    id: `gallery_${slug(cat)}`, text: cat.replace('&', '&&'), icon: 'gallery_icon', iconArg: slug(cat),
    popup: 'instant', iconW: 26, iconH: 33, tooltip: `${cat}: ${items.length} examples`,
    menu: items.map((label): MenuItem => ({
      text: label, icon: 'class_thumbnail', iconArg: cls, command: `example:${label}`,
      ...(isBetaExample(label) ? { detail: BETA_DETAIL } : {}) })),
  })),
  { id: 'gallery_mine', text: 'My templates', icon: 'gallery_icon', iconArg: 'mine',
    popup: 'instant', iconW: 26, iconH: 33, tooltip: 'My templates',
    menu: [{ text: '(no saved templates)', disabled: true }] },
]

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
}

// Insert ▸ Drawing ▸ Shapes: the Shapes button's own menu.
{
  const shapes = cmds.find(c => c.id === 'shapes')?.menu ?? []
  const entry = cmds.find(c => c.id === 'ill_drawing')?.menu?.find(m => typeof m !== 'string' && m.text === 'Shapes')
  if (entry && typeof entry !== 'string') entry.items = shapes
}

cmds.push(...OFFICE_COMMANDS)

export const COMMANDS: Record<string, Command> = Object.fromEntries(
  cmds.map(c => [c.id, c]))

// Menu text without the & mnemonic or a trailing ellipsis (ribbon._short).
export function shortText(text: string): string {
  return text.split('&&').map(part => part.replace(/&/g, '')).join('&')
    .replace(/[.…]+$/, '').trim()
}

// ribbon.big_label: always two lines, as Word's big buttons. A long label
// breaks at the space nearest its middle; a short one gets a blank line
// (where a drop-down's chevron sits) so every icon stays at one height.
export function bigLabel(text: string): [string, string] {
  if (text.length <= 9 || !text.includes(' ')) return [text, '']
  const mid = text.length / 2
  let at = -1
  for (let i = 0; i < text.length; i++) {
    if (text[i] === ' ' && (at < 0 || Math.abs(i - mid) < Math.abs(at - mid))) at = i
  }
  return [text.slice(0, at), text.slice(at + 1)]
}

const gallery = (cat: string) => `gallery_${slug(cat)}`

export const CORNER_LEFT: (string | null)[] = [
  'new', 'open', 'save', 'print', null, 'undo', 'redo',
]
export const CORNER_RIGHT: (string | null)[] = [
  'page_visual', 'page_continuous', 'page_code', 'page_console', null, 'compile_now', 'auto_compile', null, 'help_menu', 'settings',
]
// Corner buttons that show their name, like Word's Share button.
export const CORNER_LABELLED = new Set<string>([])

const thmKinds = THEOREM_KINDS.map(([k]) => `thm_kind_${k}`)
const boxKinds = CALLOUT_MENU.map(([k]) => `box_kind_${k}`)

// The main tabs in the order the user dragged them to (Settings ▸ Ribbon &
// Toolbar); a tab missing from that order (new in an update) keeps its
// place after the tab it follows by default.
export function orderedNames(names: string[], order: readonly string[]): string[] {
  // Tabs renamed since the order was saved.
  const RENAMED: Record<string, string> = { 'Admin & Office': 'Office' }
  const out = order.map(n => RENAMED[n] ?? n).filter(n => names.includes(n))
  names.forEach((n, i) => {
    if (out.includes(n)) return
    let at = 0
    for (let k = i - 1; k >= 0; k--) { const p = out.indexOf(names[k]); if (p >= 0) { at = p + 1; break } }
    out.splice(at, 0, n)
  })
  return out
}

export const RIBBON_TABS: RibbonTab[] = [
  { name: 'Home', groups: [
    { label: 'Clipboard', large: ['paste'], rows: [['cut'], ['copy'], ['paste_special']], text: true },
    // A thesis or book in several documents: the Documents panel (big),
    // Chapters and Do not compile.
    { label: 'Project', large: ['documents_dock'], rows: [['chapters'], ['no_compile']], text: true, keep: true },
    { label: 'Font', rows: [
      [{ widget: 'fontfamily' }, { widget: 'fontsize' }, 'grow_font', 'shrink_font', 'change_case', 'clear_fmt'],
      ['bold', 'italic', 'underline', 'strike', 'sub', 'super', 'smallcaps', 'code', 'highlight', 'font_color']] },
    { label: 'Paragraph', rows: [
      ['bullet', 'numbered', 'multilevel', 'indent_dec', 'indent_inc', 'sort_paras', 'show_marks'],
      ['align_left', 'align_center', 'align_right', 'align_justify', 'line_spacing', 'para_shading', 'para_borders']] },
    { label: 'Styles', large: [{ widget: 'styles' }, { widget: 'numbered' }] },
  ] },
  { name: 'Insert', groups: [
    { label: 'Pages', large: ['pagebreak', 'hf_pagenum', 'ins_datetime'], rows: [['hrule'], ['of_ornament'], ['show_date']], text: true },
    { label: 'Tables & Boxes', large: ['table_menu'], rows: [['callout'], ['ins_checklist'], ['of_sheet']], text: true, keep: true },
    { label: 'Illustrations', large: ['figure', 'ill_drawing', 'ill_diagrams'], rows: [['ill_charts'], ['ins_icon'], ['of_animals']], text: true },
    { label: 'Elements', rows: [['ins_pullquote', 'ins_sidebar'], ['ins_codes', 'ins_code'], ['ins_manual', 'ins_rating']], text: true },
    { label: 'Contents', rows: [['toc'], ['table_of_figures'], ['update_toc']], text: true },
    { label: 'Links', rows: [['link'], ['crossref'], ['citation']], text: true },
    { label: 'Book', large: ['of_epigraph', 'of_poem'], rows: [['of_chaptoc'], ['of_endnotes']], text: true },
  ] },
  // Science: equations, theorems and chemistry, out of the crowded Insert tab.
  // Math: equations, numbers, theorems and algorithms, graphs and data.
  { name: 'Math', groups: [
    { label: 'Equations', large: ['math_block', 'equation_builder', 'of_annoteq'], rows: [['math_inline'], ['symbol'], ['sci_matrix']], text: true },
    { label: 'Numbers', rows: [['sci_units'], ['sci_constants']], text: true },
    { label: 'Theorems', large: ['theorem', 'sci_algorithm'] },
    { label: 'Graphs & Data', large: ['sci_function', 'sci_stats'], rows: [['sci_venn', 'sci_numberline'], ['sci_geometry', 'sci_unitcircle'], ['of_construct', 'of_solid3d']], text: true },
  ] },
  // Science: notation, chemistry, physics and data, safety and the lab.
  { name: 'Science', groups: [
    { label: 'Notation', rows: [['sci_physics'], ['sci_sigfig'], ['sci_nuclear', 'sci_nmr']], text: true },
    { label: 'Chemistry', large: ['chemistry', 'of_molecule3d', 'of_crystal'], rows: [['chemfig', 'sci_scheme'], ['sci_mo', 'sci_hazard'], ['sci_bohr', 'sci_element']], text: true },
    { label: 'Physics & Data', large: ['sci_plot'], rows: [['sci_circuit', 'sci_optics'], ['sci_feynman', 'sci_wave'], ['sci_forces', 'sci_levels']], text: true },
    SCIENCE_FIELDS,
  ] },
  ADMIN_TAB,
  { name: 'Draw', groups: [
    { label: 'Drawing Tools', large: ['draw_tool', 'eraser_tool'] },
    { label: 'Pens', large: [{ widget: 'pens' }, 'add_pen'] },
  ] },
  { name: 'Design', groups: [
    { label: 'Document Formatting', large: ['design_themes', { widget: 'stylesets' }], rows: [['title_page'], ['chapter_titles'], ['page_edge']], text: true },
    { label: 'Formatting', large: ['design_colors'], rows: [['para_spacing'], ['set_default'], ['book_microtype']], text: true },
    { label: 'Page Background', large: ['watermark', 'page_color', 'page_borders'] },
    { label: 'Text Effects', large: ['of_wordart', 'ins_dropcap'] },
    { label: 'Document type', large: [{ widget: 'classes' }] },
  ] },
  { name: 'Layout', groups: [
    { label: 'Page Setup', large: ['margins', 'orientation', 'size', 'columns', 'breaks'],
      rows: [['line_numbers'], ['hyphenation']], text: true },
    { label: 'Indent', rows: [[{ widget: 'parafield', field: 'left_cm' }], [{ widget: 'parafield', field: 'right_cm' }]] },
    { label: 'Spacing', rows: [[{ widget: 'parafield', field: 'before_pt' }], [{ widget: 'parafield', field: 'after_pt' }]] },
    { label: 'Header & Footer', large: ['hf_header', 'hf_footer', 'hf_pagenum', 'page_edge'] },
    { label: 'Margin Notes', large: ['ins_marginnote', 'mn_room'] },
    { label: 'Book', large: ['book_chapter_style'], rows: [['book_microtype'], ['book_emptypage']], text: true },
  ] },
  { name: 'Header & Footer', context: 'headerfooter', groups: [
    { label: 'Header & Footer', large: ['hf_header', 'hf_footer', 'hf_pagenum', 'page_edge'] },
    { label: 'Insert', large: ['hf_datetime', 'hf_field', 'hf_picture'] },
    { label: 'Navigation', large: ['hf_goto_header', 'hf_goto_footer'], rows: [['hf_prev'], ['hf_next'], ['hf_link']], text: true },
    { label: 'Options', rows: [['hf_first'], ['hf_oddeven'], ['hf_showtext']], text: true },
    { label: 'Position', rows: [[{ widget: 'hffield', field: 'header_cm' }], [{ widget: 'hffield', field: 'footer_cm' }]] },
    { label: 'Close', large: ['hf_close'] },
  ] },
  { name: 'View', groups: [
    { label: 'Views', large: ['page_visual', 'page_continuous', 'page_code', 'page_console'] },
    { label: 'PDF', large: ['pdf_panel', 'pdf_detach'] },
    { label: 'Zoom', large: ['fit_page_width'] },
    { label: 'Pages', large: ['repaginate'] },
    { label: 'Show', large: ['show_latex_source'] },
    // A long document as a project of smaller ones, and their list.
    { label: 'Documents', large: ['chapters', 'split_documents', 'documents_dock'] },
  ] },
  { name: 'References', groups: [
    { label: 'Citations', large: ['citation', 'manage_references', 'reference_style'] },
    { label: 'Import', rows: [['refs_zotero', 'refs_mendeley', 'refs_endnote'], ['refs_bib', 'refs_kherveref']], text: true },
    { label: 'Footnotes', large: ['footnote'] },
    { label: 'Captions', large: ['caption', 'crossref', 'captions'] },
    { label: 'Abbreviations', large: ['abbreviation', 'abbreviation_list'] },
  ] },
  { name: 'Review', groups: [
    { label: 'Proofing', large: ['spell_check', 'grammar_check', 'spelling_list', 'thesaurus', 'submission_check'] },
    { label: 'Language', large: ['doc_language'] },
    { label: 'Comments', large: ['comment'], rows: [['prev_change'], ['next_change']], text: true },
    { label: 'Tracking', large: ['track_changes'], rows: [['markup_view'], ['markup_options']], text: true },
    { label: 'Changes', large: ['accept_comment', 'reject_comment', 'review_log'] },
    { label: 'Co-authors (beta)', large: ['live_together', 'coauthors', 'sync'] },
  ] },
  // Compile and History in one tab: make the PDF, keep its versions.
  { name: 'Compile', groups: [
    { label: 'Compile', large: ['compile_now', 'auto_compile', 'fast_latex'] },
    { label: 'Options', large: ['compile_range', 'skip_images'] },
    { label: 'Output', large: ['export_pdf', 'print_preview'] },
    // Overleaf: where the LaTeX goes to be shared and compiled.
    { label: 'Overleaf', large: ['overleaf_sync'], rows: [['overleaf_setup', 'overleaf_link'], ['overleaf_open'], ['overleaf_review']], text: true },
    { label: 'Versions', large: ['commit_now', 'history'] },
    { label: 'Cloud', large: ['github'] },
  ] },
  { name: 'Examples', groups: [
    { label: 'Start', large: ['new', 'tour'] },
    { label: 'Examples & templates',
      large: GALLERY.filter(([c]) => c !== 'Start').map(([c]) => gallery(c)) },
    { label: 'Your own', large: ['gallery_mine', 'save_as_template'] },
  ] },
  { name: 'Table Design', context: 'table', groups: [
    { label: 'Table Style Options', large: ['tbl_header', 'tbl_repeat'] },
    { label: 'Table Styles', large: ['tbl_plain', 'tbl_grid', 'tbl_booktabs', 'tbl_striped', 'tbl_nolines'] },
    { label: 'Fancy Styles', large: ['tbl_fancy_banded', 'tbl_fancy_header', 'tbl_fancy_accent', 'tbl_fancy_color'] },
    { label: 'Chart', large: ['tbl_chart'] },
    { label: 'Shading', large: ['tbl_shading'] },
  ] },
  { name: 'Table Layout', context: 'table', groups: [
    { label: 'Rows & Columns', large: ['tbl_row_above', 'tbl_row_below', 'tbl_col_left', 'tbl_col_right'] },
    { label: 'Merge', large: ['tbl_merge', 'tbl_split'] },
    { label: 'Delete', large: ['tbl_del_row', 'tbl_del_col', 'tbl_delete'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Alignment', large: ['tbl_align_l', 'tbl_align_c', 'tbl_align_r'] },
    { label: 'Data', large: ['tbl_sort_up', 'tbl_sort_down', 'tbl_chart'] },
    { label: 'Caption', large: ['caption'] },
  ] },
  { name: 'Figure', context: 'figure', groups: [
    { label: 'Adjust', large: ['pic_corrections', 'pic_color'], rows: [['pic_change'], ['pic_reset'], ['fig_edit']], text: true },
    { label: 'Figure Styles', large: ['pic_border'] },
    { label: 'Arrange', large: ['pic_rotate'], rows: [['fig_left'], ['fig_center'], ['fig_right']], text: true },
    { label: 'Size', large: ['pic_crop', 'pic_width'] },
    { label: 'Caption', large: ['caption'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Figure', large: ['fig_delete'] },
  ] },
  { name: 'Theorem', context: 'theorem', groups: [
    { label: 'Type', rows: [thmKinds.slice(0, 3), thmKinds.slice(3, 6), thmKinds.slice(6)], text: true },
    { label: 'Name', large: ['thm_title'] },
    { label: 'Insert', large: ['thm_proof_after'], rows: [['thm_text_after']], text: true },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Theorem', rows: [['thm_remove'], ['thm_delete']], text: true },
  ] },
  { name: 'Poster', context: 'poster', groups: [
    { label: 'Blocks', large: ['poster_add', 'poster_all'], rows: [['poster_dup'], ['poster_del']], text: true },
    { label: 'Arrange', large: ['poster_free'], rows: [['poster_front'], ['poster_back']], text: true },
    { label: 'Position', rows: [[{ widget: 'posterfield', field: 'x' }], [{ widget: 'posterfield', field: 'y' }], [{ widget: 'posterfield', field: 'w' }]] },
    { label: 'Align', rows: [['poster_align_left', 'poster_align_center'], ['poster_align_right', 'poster_full']], text: true },
    { label: 'Colour', large: ['poster_color', 'poster_scheme', 'poster_bg'] },
    { label: 'Poster', large: ['poster_paper', 'poster_orient', 'poster_textsize', 'poster_institute'] },
  ] },
  { name: 'Box', context: 'callout', groups: [
    { label: 'Type', rows: [boxKinds.slice(0, 3), boxKinds.slice(3, 6), boxKinds.slice(6)], text: true },
    { label: 'Style', large: ['box_style'], rows: [['box_title'], ['box_color']], text: true },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Box', rows: [['box_para_after'], ['box_remove'], ['box_delete']], text: true },
  ] },
  { name: 'Checklist', context: 'checklist', groups: [
    { label: 'Items', large: ['w_edit'], rows: [['ck_tick_all'], ['ck_untick_all']], text: true },
    { label: 'Style', large: ['ck_box', 'ck_circle', 'w_color'] },
    { label: 'Layout', rows: [['ck_cols_1'], ['ck_cols_2'], ['ck_cols_3']], text: true },
    { label: 'Options', rows: [['ck_grey']], text: true },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Checklist', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Progress Bars', context: 'progress', groups: [
    { label: 'Bars', large: ['w_edit'] },
    { label: 'Style', large: ['pg_rounded', 'pg_square', 'pg_thin', 'w_color'] },
    { label: 'Length', rows: [['pg_short'], ['pg_medium'], ['pg_long']], text: true },
    { label: 'Options', rows: [['pg_percent']], text: true },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Progress Bars', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Timeline', context: 'timeline', groups: [
    { label: 'Events', large: ['w_edit', 'tl_add'] },
    { label: 'Layout', large: ['tl_vertical', 'tl_horizontal'] },
    { label: 'Style', large: ['w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Timeline', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'QR Code', context: 'qrcode', groups: [
    { label: 'Link', large: ['w_edit'] },
    { label: 'Size', large: ['qr_small', 'qr_medium', 'qr_large'] },
    { label: 'Position', large: ['qr_left', 'qr_center', 'qr_right'] },
    { label: 'Style', large: ['w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'QR Code', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Code', context: 'code', groups: [
    { label: 'Code', large: ['w_edit', 'cd_lang'] },
    { label: 'Theme', large: ['cd_light', 'cd_dark', 'cd_plain'] },
    { label: 'Options', rows: [['cd_numbers'], ['cd_frame']], text: true },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Code Listing', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Margin Note', context: 'marginnote', groups: [
    { label: 'Note', large: ['w_edit'] },
    { label: 'Style', large: ['mn_plain', 'mn_line', 'mn_box', 'w_color'] },
    { label: 'Move', large: ['mn_up', 'mn_down'] },
    { label: 'Page', large: ['mn_room'] },
    { label: 'Margin Note', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Drop Cap', context: 'dropcap', groups: [
    { label: 'Letter', large: ['w_edit'] },
    { label: 'Position', large: ['dc_dropped', 'dc_margin'] },
    { label: 'Height', rows: [['dc_lines_2', 'dc_lines_3'], ['dc_lines_4', 'dc_lines_5']], text: true },
    { label: 'Style', large: ['w_color'], rows: [['dc_smallcaps']], text: true },
    { label: 'Drop Cap', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Pull Quote', context: 'pullquote', groups: [
    { label: 'Quote', large: ['w_edit'] },
    { label: 'Style', large: ['pq_rules', 'pq_bar', 'pq_marks', 'w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Pull Quote', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Sidebar', context: 'sidebar', groups: [
    { label: 'Text', large: ['w_edit'] },
    { label: 'Position', large: ['sb_right', 'sb_left', 'sb_full'] },
    { label: 'Style', large: ['w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Sidebar', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Rating', context: 'rating', groups: [
    { label: 'Items', large: ['w_edit'] },
    { label: 'Symbol', large: ['rt_stars', 'rt_dots', 'w_color'] },
    { label: 'Scale', rows: [['rt_max_5'], ['rt_max_10'], ['rt_value']], text: true },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Rating', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Gauge', context: 'gauge', groups: [
    { label: 'Values', large: ['w_edit'] },
    { label: 'Style', large: ['gg_half', 'gg_ring', 'w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Gauge', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Steps', context: 'steps', groups: [
    { label: 'Steps', large: ['w_edit'] },
    { label: 'Layout', large: ['st_horizontal', 'st_vertical', 'w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Steps', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Gantt Chart', context: 'gantt', groups: [
    { label: 'Tasks', large: ['w_edit'] },
    { label: 'Style', large: ['w_color'], rows: [['gt_grid']], text: true },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Gantt Chart', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Chart Design', context: 'chart', groups: [
    { label: 'Data', large: ['w_edit'] },
    { label: 'Type', large: ['ch_bar', 'ch_hbar', 'ch_line', 'ch_pie'] },
    { label: 'Size', rows: [['ch_small'], ['ch_medium'], ['ch_large']], text: true },
    { label: 'Style', large: ['w_color'], rows: [['ch_legend']], text: true },
    { label: 'Axes', rows: [['ch_zero']], text: true },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Chart', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Icon', context: 'icon', groups: [
    { label: 'Icon', large: ['w_edit'] },
    { label: 'Size', rows: [['ic_normalsize', 'ic_large'], ['ic_Large', 'ic_huge']], text: true },
    { label: 'Style', large: ['w_color'] },
    { label: 'Icon', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Data Plot', context: 'plot', groups: [
    { label: 'Data', large: ['w_edit', 'plot_import'] },
    { label: 'Axes', rows: [['plot_reverse'], ['plot_yticks'], ['plot_points']], text: true },
    { label: 'Style', large: ['w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Plot', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Circuit', context: 'circuit', groups: [
    { label: 'Parts', large: ['w_edit'] },
    { label: 'Layout', large: ['circ_series', 'circ_parallel'] },
    { label: 'Style', large: ['w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Circuit', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Feynman', context: 'feynman', groups: [
    { label: 'Labels', large: ['w_edit'] },
    { label: 'Process', rows: [FEYNMAN_PROCESSES.slice(0, 2).map(([k]) => `fey_${k}`), FEYNMAN_PROCESSES.slice(2).map(([k]) => `fey_${k}`)], text: true },
    { label: 'Style', large: ['w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Diagram', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'MO Diagram', context: 'mo', groups: [
    { label: 'Molecule', rows: [MO_MOLECULES.slice(0, 5).map(m => `mo_${m}`), MO_MOLECULES.slice(5).map(m => `mo_${m}`)], text: true },
    { label: 'Style', large: ['w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Diagram', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Bohr Model', context: 'bohr', groups: [
    { label: 'Element', large: ['w_edit'] },
    { label: 'Style', large: ['w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Model', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Element Tiles', context: 'element', groups: [
    { label: 'Elements', large: ['w_edit'] },
    { label: 'Show', rows: [['el_mass']], text: true },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Tiles', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Hazard Labels', context: 'hazard', groups: [
    { label: 'Statements', large: ['w_edit'] },
    { label: 'Pictograms', rows: [GHS.slice(0, 3).map(([k]) => `ghs_${k}`), GHS.slice(3, 6).map(([k]) => `ghs_${k}`), GHS.slice(6).map(([k]) => `ghs_${k}`)], text: true },
    { label: 'Signal word', rows: [['hz_danger'], ['hz_warning']], text: true },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Labels', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Reaction Scheme', context: 'scheme', groups: [
    { label: 'Scheme', large: ['w_edit'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Scheme', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Algorithm', context: 'algorithm', groups: [
    { label: 'Code', large: ['w_edit'] },
    { label: 'Options', rows: [['alg_numbers']], text: true },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Algorithm', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Lab Notebook', context: 'notebook', groups: [
    { label: 'Entry', large: ['w_edit', 'nb_add', 'nb_templates'] },
    { label: 'Layout', rows: [['nb_beside'], ['nb_above'], ['nb_signature'], ['nb_witness']], text: true },
    { label: 'Style', large: ['w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Entry', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Risk Matrix', context: 'risk', groups: [
    { label: 'Risks', large: ['w_edit'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Risk Matrix', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Safety Signs', context: 'signs', groups: [
    { label: 'Signs', large: ['w_edit', 'sg_menu'] },
    { label: 'Options', rows: [['sg_captions']], text: true },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Safety Signs', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Forces', context: 'forces', groups: [
    { label: 'Forces', large: ['w_edit'] },
    { label: 'Object', rows: [['fb_box'], ['fb_ball'], ['fb_slope']], text: true },
    { label: 'Style', large: ['w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Forces', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Ray Diagram', context: 'optics', groups: [
    { label: 'Lens', large: ['w_edit'], rows: [['op_converging'], ['op_diverging']], text: true },
    { label: 'Style', large: ['w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Ray Diagram', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Wave', context: 'wave', groups: [
    { label: 'Wave', large: ['w_edit', 'wv_kind'] },
    { label: 'Against', rows: [['wv_x'], ['wv_t']], text: true },
    { label: 'Show', rows: [['wv_labels', 'wv_axes'], ['wv_peaks', 'wv_arrow'], ['wv_second']], text: true },
    { label: 'Style', large: ['w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Wave', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Energy Levels', context: 'levels', groups: [
    { label: 'Levels', large: ['w_edit'] },
    { label: 'Style', large: ['w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Energy Levels', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Function Plot', context: 'function', groups: [
    { label: 'Functions', large: ['w_edit'], rows: [['fn_grid']], text: true },
    { label: 'Style', large: ['w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Function Plot', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Number Line', context: 'numberline', groups: [
    { label: 'Line', large: ['w_edit'] },
    { label: 'Style', large: ['w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Number Line', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Venn Diagram', context: 'venn', groups: [
    { label: 'Sets', large: ['w_edit'] },
    { label: 'Style', large: ['w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Venn Diagram', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Triangle', context: 'triangle', groups: [
    { label: 'Sides', large: ['w_edit'], rows: [['tri_angles']], text: true },
    { label: 'Style', large: ['w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Triangle', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Statistics', context: 'stats', groups: [
    { label: 'Data', large: ['w_edit'] },
    { label: 'Chart', rows: [['st_hist'], ['st_box']], text: true },
    { label: 'Style', large: ['w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Statistics', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Geometry', context: 'geometry', groups: [
    { label: 'Figure', large: ['w_edit', 'geo_shape', 'geo_points'] },
    { label: 'Show', rows: [['geo_sides', 'geo_angles'], ['geo_ticks', 'geo_fill']], text: true },
    { label: 'Style', large: ['w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Geometry', large: ['w_delete', 'w_close'] },
  ] },
  { name: 'Unit Circle', context: 'unitcircle', groups: [
    { label: 'Angles', large: ['w_edit'], rows: [['uc_proj']], text: true },
    { label: 'Style', large: ['w_color'] },
    { label: 'Move', large: ['block_up', 'block_down'] },
    { label: 'Unit Circle', large: ['w_delete', 'w_close'] },
  ] },
  ...OFFICE_CONTEXT_TABS,
  { name: 'Equation', context: 'equation', groups: [
    { label: 'Equation', large: ['eq_edit', 'eq_numbered', 'eq_label', 'eq_delete'] },
    { label: 'Insert', large: ['symbol', 'equation_builder'] },
  ] },
]

// The paragraph-style picker, in Word's order: (label, level).
export const PARAGRAPH_STYLES: [string, number][] = [
  ['Body text', 0], ['Title', -1], ['Author', -2], ['Affiliation', -7],
  ['Correspondence', -8], ['Abstract', -3], ['Keywords', -4],
  ['Frame (slide)', -6], ['Box (framed)', -9], ['Chapter', -5],
  ['Heading 1', 1], ['Heading 2', 2], ['Heading 3', 3], ['Heading 4', 4],
  ['Heading 5', 5],
]

// The tiles shown inline in the Styles gallery; the rest open from ▾.
export const GALLERY_INLINE = [0, -1, 1, 2, 3]

export const FONT_SIZES = [8, 9, 10, 11, 12, 13, 14, 16, 18, 20, 24]
