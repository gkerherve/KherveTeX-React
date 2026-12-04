// The English of kTeX's interface, gathered for translation:
//   node scripts/i18n/extract.mjs            writes scripts/i18n/catalog.json
//   node scripts/i18n/extract.mjs --missing  lists, per language, how many
//                                            keys src/i18n/locales/<id>.json lacks
//   node scripts/i18n/extract.mjs --todo fr out.json   the keys fr lacks, as a file
// Sources: the ribbon, menus and hover help (read from the modules), and
// every t('...') / tm('...') with a literal in src/, plus the status-bar
// messages (status: ..., showMessage(...)) and message boxes, whose
// template literals become {0}, {1}... keys.
import { createServer } from 'vite'
import ts from 'typescript'
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = join(import.meta.dirname, '..', '..')
const CATALOG = join(ROOT, 'scripts/i18n/catalog.json')
const LOCALES = join(ROOT, 'src/i18n/locales')

const server = await createServer({ root: ROOT, configFile: false, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const keys = new Map() // key -> where
let keyOf
try {
  ;({ keyOf } = await server.ssrLoadModule('/src/i18n/index.ts'))
  const rm = await server.ssrLoadModule('/src/ui/ribbonModel.ts')
  const mm = await server.ssrLoadModule('/src/ui/menuModel.ts')
  const tt = await server.ssrLoadModule('/src/ui/tooltips.ts')
  const mt = await server.ssrLoadModule('/src/ui/tooltipsMore.ts')
  const design = await server.ssrLoadModule('/src/core/design.ts')
  const KEEP = new Set(design.WATERMARKS)
  const add = (s, where) => {
    if (typeof s !== 'string' || KEEP.has(s)) return
    const k = keyOf(s)
    if (k && /\p{L}{2}/u.test(k) && !keys.has(k)) keys.set(k, where)
  }
  const walk = (es, where) => (es ?? []).forEach(e => { if (typeof e === 'string') return; add(e.text, where); add(e.detail, where); walk(e.items, where) })
  for (const c of Object.values(rm.COMMANDS)) { add(c.text, 'ribbon'); add(c.ribbon, 'ribbon'); add(c.tooltip, 'ribbon'); walk(c.menu, 'ribbon') }
  for (const t of rm.RIBBON_TABS) { add(t.name, 'ribbon'); t.groups.forEach(g => add(g.label, 'ribbon')) }
  for (const [name] of rm.PARAGRAPH_STYLES) add(name, 'ribbon')
  // English kept as data in src/core (it cannot import i18n), translated
  // where the dialogs draw it.
  const core = async f => server.ssrLoadModule(f)
  const kr = await core('/src/core/kherveref.ts')
  kr.STYLES.forEach(([, l]) => add(l, 'core'))
  for (const [k, v] of Object.entries(kr)) if (k.startsWith('PICKER_')) add(v, 'core')
  const ch = await core('/src/core/chart.ts')
  ch.CHART_KINDS.forEach(c => { add(c.name, 'core'); add(c.family, 'core'); add(c.text, 'core'); add(c.tip, 'core') })
  ch.PALETTES.forEach(([, n]) => add(n, 'core'))
  const fc = await core('/src/core/flowchart.ts')
  Object.values(fc.KINDS).forEach(([l]) => add(l, 'core'))
  Object.values(fc.HEADS).forEach(([l]) => add(l, 'core'))
  Object.values(fc.SIDES).forEach(l => add(l, 'core'))
  Object.keys(fc.SCHEMES).forEach(l => add(l, 'core'))
  Object.keys(fc.TEMPLATES).forEach(l => add(l, 'core'))
  for (const f of readdirSync(join(ROOT, 'src/core')).filter(n => /^paintSym.*\.ts$/.test(n) && !n.includes('.test.'))) {
    const m = await core(`/src/core/${f}`)
    if (m.LABELS) Object.values(m.LABELS).forEach(l => add(l, 'core'))
    if (m.CATEGORIES) m.CATEGORIES.forEach(([c]) => add(c, 'core'))
  }
  ;(await core('/src/core/autoBibliography.ts')).BIB_STYLES.forEach(([, l]) => add(l, 'core'))
  // Insert ▸ Ornament's designs, 3D molecules and unit cells (named in lists).
  const fy = await core('/src/core/fancy.ts')
  for (const list of [fy.ORNAMENT_DIVIDER_NAMES, fy.ORNAMENT_CORNER_NAMES, fy.ORNAMENT_MOTIF_NAMES]) list.forEach(([, l]) => add(l, 'core'))
  const c3 = await core('/src/core/chem3d.ts')
  c3.MOLECULES.forEach(([l]) => add(l, 'core'))
  c3.CRYSTALS.forEach(([l]) => add(l, 'core'))
  Object.values((await core('/src/spell/thesaurus.ts')).POS_NAME).forEach(l => add(l, 'core'))
  add('Normal', 'ribbon')
  for (const m of mm.MENU_BAR) { add(m.text, 'menu'); walk(m.items, 'menu') }
  for (const t of Object.values({ ...tt.TIPS, ...mt.MORE_TIPS, ...tt.WIDGET_TIPS })) {
    add(t.title, 'tips'); add(t.what, 'tips'); add(t.latex, 'tips'); add(t.from, 'tips')
  }

  // ---- the source: t() / tm() literals, status messages, message boxes
  const files = []
  const scan = d => readdirSync(d).forEach(n => {
    const p = join(d, n)
    if (statSync(p).isDirectory()) scan(p)
    else if (/\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n)) files.push(p)
  })
  scan(join(ROOT, 'src'))
  const template = node => {
    // `Importing… ${page}/${total}` -> 'Importing… {0}/{1}'
    if (ts.isNoSubstitutionTemplateLiteral(node)) return node.text
    let s = node.head.text
    node.templateSpans.forEach((sp, i) => { s += `{${i}}` + sp.literal.text })
    return s
  }
  // The strings an expression can show: literals, both arms of a ?: and
  // the parts of a + chain.
  const shown = (node, out) => {
    if (!node) return out
    if (ts.isParenthesizedExpression(node)) return shown(node.expression, out)
    if (ts.isStringLiteral(node)) out.push(node.text)
    else if (ts.isTemplateExpression(node) || ts.isNoSubstitutionTemplateLiteral(node)) out.push(template(node))
    else if (ts.isConditionalExpression(node)) { shown(node.whenTrue, out); shown(node.whenFalse, out) }
    else if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.BarBarToken) { shown(node.left, out); shown(node.right, out) }
    else if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) shown(node.right, out)
    return out
  }
  const DISPLAY_PROPS = new Set(['status', 'title', 'text', 'label', 'help', 'placeholder', 'okText', 'cancelText'])
  for (const f of files) {
    const rel = relative(ROOT, f)
    if (rel.startsWith('src/core/') || rel.startsWith('src/i18n/')) continue
    const src = ts.createSourceFile(f, readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
    const visit = node => {
      if (ts.isCallExpression(node)) {
        const name = ts.isIdentifier(node.expression) ? node.expression.text : ''
        if ((name === 't' || name === 'tm' || name === 'N_') && node.arguments[0]) {
          const a = node.arguments[0]
          if (ts.isStringLiteral(a) || ts.isNoSubstitutionTemplateLiteral(a)) add(a.text, rel)
        }
        if (name === 'showMessage' && node.arguments[0]) shown(node.arguments[0], []).forEach(s => add(s, rel))
        // messageBox({ title, text, buttons: [{ label }] }), progressBox(...)
        // Dialog helpers translate what they draw: formDialog('Edit steps',
        // [{ label, help }], 'Insert'), promptText(title, label)...
        if (/^(messageBox|progressBox|askText|askChoice|information|warning|critical|question|promptText|formDialog|getText|getItem)$/.test(name) || /Dialog$/.test(name)) {
          const walkObj = o => {
            if (!o || !ts.isObjectLiteralExpression(o)) return
            for (const p of o.properties) {
              if (!ts.isPropertyAssignment(p)) continue
              const pn = p.name.getText(src)
              if (DISPLAY_PROPS.has(pn)) shown(p.initializer, []).forEach(s => add(s, rel))
              if (ts.isArrayLiteralExpression(p.initializer)) p.initializer.elements.forEach(walkObj)
            }
          }
          node.arguments.forEach(a => ts.isArrayLiteralExpression(a) ? a.elements.forEach(walkObj) : walkObj(a))
          node.arguments.forEach(a => shown(a, []).forEach(s => add(s, rel)))
        }
      }
      // appStore().set({ status: ... }) and friends.
      if (ts.isPropertyAssignment(node) && node.name.getText(src) === 'status' && ts.isObjectLiteralExpression(node.parent)
        && ts.isCallExpression(node.parent.parent) && /\.set$/.test(node.parent.parent.expression.getText(src))) {
        shown(node.initializer, []).forEach(s => add(s, rel))
      }
      ts.forEachChild(node, visit)
    }
    visit(src)
  }
} finally {
  await server.close()
}

const catalog = [...keys.keys()].sort()
const arg = process.argv[2]
if (arg === '--missing' || arg === '--todo') {
  const langs = arg === '--todo' ? [process.argv[3]] : readdirSync(LOCALES).filter(n => n.endsWith('.json')).map(n => n.slice(0, -5))
  for (const l of langs) {
    const p = join(LOCALES, `${l}.json`)
    const have = existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : {}
    const miss = catalog.filter(k => !(k in have))
    const unused = Object.keys(have).filter(k => !keys.has(k)).length
    console.log(`${l}: ${miss.length} of ${catalog.length} missing, ${unused} no longer used`)
    if (arg === '--todo') writeFileSync(process.argv[4], JSON.stringify(miss, null, 1) + '\n')
  }
} else {
  writeFileSync(CATALOG, JSON.stringify(catalog, null, 1) + '\n')
  const by = {}
  for (const w of keys.values()) by[w] = (by[w] ?? 0) + 1
  console.log(`${catalog.length} keys, ${catalog.reduce((n, k) => n + k.length, 0)} characters`)
  console.log(Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([w, n]) => `${n} ${w}`).join('\n'))
}
