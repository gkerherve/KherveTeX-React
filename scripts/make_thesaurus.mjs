// Builds public/dict/thesaurus.json.gz, the Thesaurus window's words, from
// Princeton WordNet 3.1 (the npm package wordnet-db, MIT; WordNet's own
// licence asks that its notice be kept: it is in the file).
//
//   npm install --prefix /tmp/wn wordnet-db@3.1.14
//   node scripts/make_thesaurus.mjs /tmp/wn/node_modules/wordnet-db/dict
//
// The file: { notice, senses: [[pos, definition, synonyms, opposites]],
// index: { word: [sense, ...] } }. A word's senses are in WordNet's order
// (most used first); a sense's synonyms are its synset's other words and,
// for an adjective, those of the synsets "similar to" it; its opposites
// are the antonyms of its words.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const dir = process.argv[2]
if (!dir) { console.error('usage: node scripts/make_thesaurus.mjs <wordnet dict folder>'); process.exit(1) }

const POS = { noun: 'n', verb: 'v', adj: 'a', adv: 'r' }
const clean = w => w.replace(/\(.*?\)$/, '').replace(/_/g, ' ')

// Every synset: its words, pointers and gloss.
const synsets = new Map()   // `${pos}:${offset}` -> { pos, words, ptrs, gloss }
for (const [file, pos] of Object.entries(POS)) {
  for (const line of readFileSync(join(dir, `data.${file}`), 'utf8').split('\n')) {
    if (!line || line.startsWith('  ')) continue
    const [head, gloss = ''] = line.split(' | ')
    const f = head.trim().split(' ')
    const off = f[0]
    let i = 3
    const n = parseInt(f[i++], 16)
    const words = []
    for (let k = 0; k < n; k++) { words.push(clean(f[i])); i += 2 }
    const p = parseInt(f[i++], 10)
    const ptrs = []
    for (let k = 0; k < p; k++) { ptrs.push({ sym: f[i], off: f[i + 1], pos: f[i + 2] === 's' ? 'a' : f[i + 2], st: f[i + 3] }); i += 4 }
    // The definition without its examples ("...; "an example"").
    const def = gloss.split(/;\s*"/)[0].replace(/\s+$/, '').trim()
    synsets.set(`${pos}:${off}`, { pos, words, ptrs, def })
  }
}

const key = (pos, off) => `${pos}:${off}`
const senses = []
const senseOf = new Map()
function sense(id) {
  if (senseOf.has(id)) return senseOf.get(id)
  const s = synsets.get(id)
  const syn = [...s.words]
  const opp = []
  for (const p of s.ptrs) {
    const t = synsets.get(key(p.pos, p.off))
    if (!t) continue
    if (p.sym === '&') syn.push(...t.words)
    if (p.sym === '!') {
      const target = parseInt(p.st.slice(2), 16)
      opp.push(target ? t.words[target - 1] : t.words[0])
    }
  }
  const uniq = a => [...new Set(a.filter(Boolean))]
  const def = s.def.length > 110 ? `${s.def.slice(0, 107).replace(/\s+\S*$/, '')}…` : s.def
  senses.push([s.pos, def, uniq(syn), uniq(opp)])
  senseOf.set(id, senses.length - 1)
  return senses.length - 1
}

const index = Object.create(null)
for (const [file, pos] of Object.entries(POS)) {
  for (const line of readFileSync(join(dir, `index.${file}`), 'utf8').split('\n')) {
    if (!line || line.startsWith('  ')) continue
    const f = line.trim().split(' ')
    const lemma = clean(f[0])
    const cnt = parseInt(f[2], 10)
    const offs = f.slice(f.length - cnt)
    const list = []
    for (const off of offs) {
      const id = key(pos, off)
      const s = synsets.get(id)
      if (!s) continue
      // A sense with nothing but the word itself says nothing here.
      const others = s.words.filter(w => w.toLowerCase() !== lemma.toLowerCase()).length
        + s.ptrs.filter(p => p.sym === '&' || p.sym === '!').length
      if (!others) continue
      list.push(sense(id))
    }
    if (list.length) index[lemma] = [...(index[lemma] ?? []), ...list]
  }
}

const notice = 'WordNet 3.1 Copyright 2011 by Princeton University. All rights reserved. '
  + 'THIS SOFTWARE AND DATABASE IS PROVIDED "AS IS" AND PRINCETON UNIVERSITY MAKES NO REPRESENTATIONS OR WARRANTIES, '
  + 'EXPRESS OR IMPLIED. The name of Princeton University or Princeton may not be used in advertising or publicity '
  + 'pertaining to distribution of the software and/or database. https://wordnet.princeton.edu/license-and-commercial-use'
const json = JSON.stringify({ notice, senses, index })
const out = new URL('../public/dict/thesaurus.json.gz', import.meta.url)
writeFileSync(out, gzipSync(json, { level: 9 }))
console.log(`${Object.keys(index).length} words, ${senses.length} senses, ${(json.length / 1e6).toFixed(1)} MB json, `
  + `${(gzipSync(json, { level: 9 }).length / 1e6).toFixed(2)} MB gz`)
