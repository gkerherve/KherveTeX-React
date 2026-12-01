// public/dict/en-variants.json.gz: the spellings each English has that
// the spelling dictionary (public/dict/en.json.gz, pyspellchecker's
// American list) does not. For every word of the dictionary, the forms
// another English writes it in are guessed by rule (colour, centre,
// analyse, organise, catalogue, defence, travelled, grey, aluminium...),
// and Harper (node_modules/harper.js, its dictionary knows each English)
// says which are right in which English:
//
//   accept[d]: forms Harper takes in English d, not in the dictionary
//              (colour in British English);
//   flag[d]:   dictionary words Harper does not take in English d, with
//              the form it does take (color -> colour in British English).
//
// A word is only flagged when its other form is accepted there and
// Harper takes the word itself in another English (a word Harper does not
// know at all - acer, loess - is left to the dictionary). -ize and -yze
// are never flagged: British English takes organize as well as organise
// (Oxford spelling), as Harper does for the common words.
//
//   node scripts/make_spelling_variants.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { Dialect, LocalLinter } from '../node_modules/harper.js/dist/index.js'
import { binary } from '../node_modules/harper.js/dist/binary.js'

const DICT = 'public/dict/en.json.gz'
const OUT = 'public/dict/en-variants.json.gz'
const DIALECTS = { british: Dialect.British, american: Dialect.American, canadian: Dialect.Canadian,
  australian: Dialect.Australian, indian: Dialect.Indian }

const dict = JSON.parse(gunzipSync(readFileSync(DICT)).toString('utf8'))
const words = Object.keys(dict).map(w => w.toLowerCase()).filter(w => /^[a-z]{3,}$/.test(w))
const inDict = new Set(words)

// Each place a pattern is found, replaced once. `out`: form -> the ways
// it was made: 'uk' (the British form of an American one: colour),
// 'us' (the other way: color), 'ize' (organise/organize, never flagged).
function add(out, v, tag) {
  if (!out.has(v)) out.set(v, new Set())
  out.get(v).add(tag)
}
function each(w, from, to, out, tag) {
  for (let i = w.indexOf(from); i >= 0; i = w.indexOf(from, i + 1)) add(out, w.slice(0, i) + to + w.slice(i + from.length), tag)
}
// The Englishes that may flag a word for a form made each way.
const FLAGS_BY = { uk: new Set(['british', 'australian', 'indian', 'canadian']), us: new Set(['american', 'canadian']), ize: new Set() }
function variants(w) {
  const out = new Map()
  const uk = v => add(out, v, 'uk'), us = v => add(out, v, 'us')
  each(w, 'or', 'our', out, 'uk')
  each(w, 'our', 'or', out, 'us')
  each(w, 'yz', 'ys', out, 'ize')
  each(w, 'ys', 'yz', out, 'ize')
  each(w, 'iz', 'is', out, 'ize')
  each(w, 'is', 'iz', out, 'ize')
  each(w, 'ense', 'ence', out, 'uk')
  each(w, 'ence', 'ense', out, 'us')
  each(w, 'gray', 'grey', out, 'uk')
  each(w, 'grey', 'gray', out, 'us')
  each(w, 'aluminum', 'aluminium', out, 'uk')
  each(w, 'aluminium', 'aluminum', out, 'us')
  each(w, 'judgment', 'judgement', out, 'uk')
  each(w, 'judgement', 'judgment', out, 'us')
  each(w, 'acknowledgment', 'acknowledgement', out, 'uk')
  each(w, 'program', 'programme', out, 'uk')
  each(w, 'mold', 'mould', out, 'uk')
  each(w, 'plow', 'plough', out, 'uk')
  each(w, 'ae', 'e', out, 'us')
  each(w, 'oe', 'e', out, 'us')
  let m
  // centre, centres, centred; fibre; theatre.
  if ((m = /^(.*[^aeiou])er(s|ed|ing)?$/.exec(w))) uk(`${m[1]}re${m[2] === 'ed' ? 'd' : m[2] ?? ''}`)
  if ((m = /^(.*[^aeiou])re(s|d)?$/.exec(w))) us(`${m[1]}er${m[2] === 'd' ? 'ed' : m[2] ?? ''}`)
  // catalogue, dialogue, analogue.
  if ((m = /^(.*)og(s)?$/.exec(w))) uk(`${m[1]}ogue${m[2] ?? ''}`)
  if ((m = /^(.*)ogue(s)?$/.exec(w))) us(`${m[1]}og${m[2] ?? ''}`)
  // travelled, labelling, modeller.
  if ((m = /^(.*[aeiou])l(ed|ing|er|ers)$/.exec(w))) uk(`${m[1]}ll${m[2]}`)
  if ((m = /^(.*[aeiou])ll(ed|ing|er|ers)$/.exec(w))) us(`${m[1]}l${m[2]}`)
  out.delete(w)
  return out
}

// candidate -> the dictionary words it comes from (-> the ways it was made).
const pairs = new Map()
for (const w of words) {
  for (const [v, tags] of variants(w)) {
    if (!pairs.has(v)) pairs.set(v, new Map())
    pairs.get(v).set(w, tags)
  }
}
const candidates = [...pairs.keys()]
const sources = [...new Set([...pairs.values()].flatMap(s => [...s.keys()]))]
console.log(`${words.length} words, ${candidates.length} candidate forms, ${sources.length} words with one`)

// The words Harper does not take, in English d: linted in batches, one word
// a line, its Spelling findings mapped back to the words.
async function rejected(linter, list) {
  const out = new Set()
  const N = 3000
  for (let k = 0; k < list.length; k += N) {
    const batch = list.slice(k, k + N)
    const starts = []
    let text = ''
    for (const w of batch) { starts.push(text.length); text += `${w}\n` }
    for (const l of await linter.lint(text, { language: 'plaintext', dedup: false })) {
      if (l.lint_kind() !== 'Spelling') continue
      const s = l.span().start
      let lo = 0, hi = starts.length - 1
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= s) lo = mid; else hi = mid - 1 }
      out.add(batch[lo])
    }
  }
  return out
}

// What Harper does not take, in each English.
const bad = {}
for (const [name, d] of Object.entries(DIALECTS)) {
  const t0 = Date.now()
  const linter = new LocalLinter({ binary, dialect: d })
  await linter.setup()
  bad[name] = { cand: await rejected(linter, candidates), src: await rejected(linter, sources) }
  console.log(`${name}: checked (${((Date.now() - t0) / 1000).toFixed(1)} s)`)
  await linter.dispose()
}
const names = Object.keys(DIALECTS)
const result = { accept: {}, flag: {} }
for (const name of names) {
  const { cand, src } = bad[name]
  const accept = candidates.filter(c => !cand.has(c) && !inDict.has(c))
  const flag = {}
  for (const c of candidates) {
    if (cand.has(c)) continue
    for (const [w, tags] of pairs.get(c)) {
      // The dictionary word is wrong here, right in another English, and
      // this form is right here (made the way this English writes).
      if (flag[w] || !src.has(w) || ![...tags].some(t => FLAGS_BY[t].has(name))) continue
      if (names.some(o => o !== name && !bad[o].src.has(w))) flag[w] = c
    }
  }
  result.accept[name] = accept.sort()
  result.flag[name] = Object.fromEntries(Object.entries(flag).sort())
  console.log(`${name}: ${accept.length} accepted, ${Object.keys(flag).length} flagged`)
}
writeFileSync(OUT, gzipSync(JSON.stringify(result), { level: 9 }))
console.log(`wrote ${OUT}`)
