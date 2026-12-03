// Rewrites the gallery part of tests/golden/examples.json from this app's
// own examples (not the frozen Python app's), for when the gallery changes
// on purpose (new examples). The dated planners and calendar cases stay.
//   npx tsx scripts/update_golden_examples.mts
import { readFileSync, writeFileSync } from 'node:fs'
import { GALLERY, JOURNAL_EXAMPLES } from '../src/core/examples.ts'
import { PyDate, setToday } from '../src/core/exampleDocs/runtime.ts'
import { toJson } from '../src/core/model.ts'

const path = new URL('../tests/golden/examples.json', import.meta.url)
const golden = JSON.parse(readFileSync(path, 'utf-8'))
const [y, m, d] = (golden.base_date as string).split('-').map(Number)
const snake = (s: string) => s.replace(/[A-Z0-9]/g, c => `_${c.toLowerCase()}`)
const old = new Map((golden.gallery as { label: string; factory: string }[]).map(g => [g.label, g.factory]))
golden.gallery = GALLERY.map(([category, label, factory, description]) => {
  setToday(new PyDate(y, m, d))
  // The factory's name as the golden file spells it (snake case).
  return { category, label, factory: old.get(label) ?? snake(factory.name), description, document_json: toJson(factory()) }
})
setToday(null)
golden.journal_examples = JOURNAL_EXAMPLES.map(([l]) => l)
writeFileSync(path, JSON.stringify(golden, null, 1) + '\n')
console.log(`${golden.gallery.length} gallery entries written`)
