// Merges translated chunks into src/i18n/locales/<lang>.json:
//   node scripts/i18n/merge.mjs <work dir> <lang> [<lang>...]
// The work dir holds ids.json ({ id: English key }) and, per language,
// <lang>-NN.json ({ id: translation }) written by the translators. Each
// translation is checked: the same {0} placeholders and the same LaTeX
// commands as the English; one that fails is left out (the English shows)
// and listed.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [dir, ...langs] = process.argv.slice(2)
if (!dir || !langs.length) {
  console.error('usage: node scripts/i18n/merge.mjs <work dir> <lang>...')
  process.exit(1)
}
const LOCALES = join(import.meta.dirname, '..', '..', 'src/i18n/locales')
const ids = JSON.parse(readFileSync(join(dir, 'ids.json'), 'utf8'))

const placeholders = s => (s.match(/\{\d\}/g) ?? []).sort().join(' ')
const latex = s => (s.match(/\\[A-Za-z]+/g) ?? []).sort().join(' ')

for (const lang of langs) {
  const out = join(LOCALES, `${lang}.json`)
  const dict = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : {}
  let added = 0
  const bad = []
  const files = readdirSync(dir).filter(n => new RegExp(`^${lang}-\\d+\\.json$`).test(n)).sort()
  for (const f of files) {
    let chunk
    try { chunk = JSON.parse(readFileSync(join(dir, f), 'utf8')) } catch (e) { bad.push(`${f}: not JSON (${e.message})`); continue }
    for (const [id, tr] of Object.entries(chunk)) {
      const en = ids[id]
      if (en === undefined) { bad.push(`${f}: unknown id ${id}`); continue }
      if (typeof tr !== 'string' || !tr.trim()) { bad.push(`${f} ${id}: empty`); continue }
      if (placeholders(tr) !== placeholders(en)) { bad.push(`${f} ${id}: placeholders ${placeholders(en)} -> ${placeholders(tr)}`); continue }
      if (latex(tr) !== latex(en)) { bad.push(`${f} ${id}: LaTeX ${latex(en)} -> ${latex(tr)}`); continue }
      // Unchanged text adds nothing (the English shows anyway).
      if (tr === en) continue
      if (dict[en] !== tr) { dict[en] = tr; added++ }
    }
  }
  const sorted = Object.fromEntries(Object.keys(dict).sort().map(k => [k, dict[k]]))
  writeFileSync(out, JSON.stringify(sorted, null, 1) + '\n')
  const missing = Object.values(ids).filter(k => !(k in sorted)).length
  console.log(`${lang}: ${files.length} files, ${added} added, ${Object.keys(sorted).length} in all, ${missing} of this batch untranslated or unchanged, ${bad.length} rejected`)
  bad.slice(0, 15).forEach(b => console.log('   ' + b))
}
