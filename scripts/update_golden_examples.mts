// Rewrites the gallery part of tests/golden/examples.json from this app's
// own examples (not the frozen Python app's), for when the gallery changes
// on purpose (new examples), and the dated planners (each planner for a
// set of fixed dates) when their output changes on purpose.
//   npx tsx scripts/update_golden_examples.mts
import { readFileSync, writeFileSync } from 'node:fs'
import { GALLERY, GALLERY_CATEGORIES, JOURNAL_EXAMPLES } from '../src/core/examples.ts'
import * as planning from '../src/core/exampleDocs/planning.ts'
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
const camel = (s: string) => s.replace(/_([a-z0-9])/g, (_m, c: string) => c.toUpperCase())
for (const [date, docs] of Object.entries(golden.dated as Record<string, Record<string, string>>)) {
  const [yy, mm, dd] = date.split('-').map(Number)
  for (const name of Object.keys(docs)) {
    setToday(new PyDate(yy, mm, dd))
    docs[name] = toJson((planning as unknown as Record<string, () => Parameters<typeof toJson>[0]>)[camel(name)]())
  }
}
setToday(null)
golden.categories = [...GALLERY_CATEGORIES]
golden.journal_examples = JOURNAL_EXAMPLES.map(([l]) => l)
writeFileSync(path, JSON.stringify(golden, null, 1) + '\n')
console.log(`${golden.gallery.length} gallery entries written`)
