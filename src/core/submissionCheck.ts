// Check before submitting: what an examiner or a journal would trip over,
// read from the document and the last compile's log.
//   1. references to a label that does not exist;
//   2. citations whose key is not in the bibliography;
//   3. figures and tables with a label that nothing refers to;
//   4. lines wider than the text by more than 5 pt (Overfull \hbox);
//   5. references LaTeX itself reported as undefined.
// Pure: no editor, no files. `blockIndex` is the top-level block the
// issue stands in (doc.children), when it is known.
import { documentLabels } from './labels.ts'
import { ReferenceResolver, rawFloats, _walk } from './references.ts'
import type { Block, Document } from './model.ts'

export type IssueKind = 'missing-label' | 'missing-citation' | 'unreferenced-float' | 'overfull' | 'undefined-reference'
export interface Issue { kind: IssueKind; message: string; blockIndex?: number }

const REF_IN_TEX = /\\(?:ref|eqref|autoref|pageref|cref|Cref|nameref|vref)\*?\s*\{([^{}]+)\}/g
const LABEL_IN_TEX = /\\label\s*\{([^{}]+)\}/g
const CITE_IN_TEX = /\\(?:cite[a-zA-Z]*|parencite|textcite|autocite|footcite)\*?\s*(?:\[[^\]]*\]\s*){0,2}\{([^{}]+)\}/g
const OVERFULL_MIN_PT = 5

interface Use { key: string; blockIndex: number }

// Labels referred to, cited keys and labels defined in LaTeX the model
// does not hold as fields (a \label typed in an equation or inline).
function uses(doc: Document): { refs: Use[]; cites: Use[]; texLabels: Set<string> } {
  const refs: Use[] = [], cites: Use[] = []
  const texLabels = new Set<string>()
  const scan = (tex: string, i: number) => {
    for (const m of tex.matchAll(REF_IN_TEX)) for (const k of m[1].split(',')) if (k.trim()) refs.push({ key: k.trim(), blockIndex: i })
    for (const m of tex.matchAll(CITE_IN_TEX)) for (const k of m[1].split(',')) if (k.trim()) cites.push({ key: k.trim(), blockIndex: i })
    for (const m of tex.matchAll(LABEL_IN_TEX)) texLabels.add(m[1].trim())
  }
  doc.children.forEach((block, i) => {
    for (const n of [block as unknown as Record<string, unknown>, ..._walk(block)]) {
      switch (n.type) {
        case 'CrossRef': refs.push({ key: String(n.label), blockIndex: i }); break
        case 'Citation': for (const k of n.keys as string[]) cites.push({ key: k, blockIndex: i }); break
        case 'RawLatex': scan(String(n.text), i); break
        case 'InlineRaw': case 'MathInline': case 'MathBlock': scan(String(n.latex), i); break
        // A caption and a table's cells are LaTeX.
        case 'Figure': scan(String(n.caption ?? ''), i); break
        case 'Table': scan(String(n.caption ?? '') + ' ' + ((n.rows as string[][] | undefined) ?? []).flat().join(' '), i); break
      }
    }
  })
  return { refs, cites, texLabels }
}

// Lines of the log: "Overfull \hbox (12.3pt too wide) in paragraph at lines 120--125".
function overfull(log: string): Issue[] {
  const out: Issue[] = []
  for (const m of log.matchAll(/Overfull \\hbox \(([\d.]+)pt too wide\)(?:[^\n]*?at lines? (\d+)(?:--(\d+))?)?/g)) {
    const pt = Number(m[1])
    if (!(pt > OVERFULL_MIN_PT)) continue
    const where = m[2] ? (m[3] && m[3] !== m[2] ? ` (LaTeX source lines ${m[2]}–${m[3]})` : ` (LaTeX source line ${m[2]})`) : ''
    out.push({ kind: 'overfull', message: `A line runs ${pt.toFixed(1)} pt into the right margin${where}.` })
  }
  return out
}

// `bibKeys`: the keys of the bibliography as the app knows them (the
// .bib files it read); without them, the document's own \bibitem keys,
// and the log's "Citation ... undefined" when it has none.
export function checkDocument(doc: Document, log: string, bibKeys?: Iterable<string>): Issue[] {
  const issues: Issue[] = []
  const { refs, cites, texLabels } = uses(doc)
  const labels = new Set([...documentLabels(doc).map(l => l.label), ...texLabels])

  // 1. A reference to nothing.
  const missing = new Set<string>()
  for (const r of refs) {
    if (labels.has(r.key) || missing.has(r.key)) continue
    missing.add(r.key)
    issues.push({ kind: 'missing-label', message: `A reference to "${r.key}", which no figure, table, equation or heading carries: it prints ??.`, blockIndex: r.blockIndex })
  }

  // 2. A citation the bibliography does not hold.
  const keys = new Set(bibKeys ?? new ReferenceResolver(doc).entries.keys())
  const reported = new Set<string>()
  if (keys.size) {
    for (const c of cites) {
      if (keys.has(c.key) || reported.has(c.key)) continue
      reported.add(c.key)
      issues.push({ kind: 'missing-citation', message: `The citation "${c.key}" is not in the bibliography: it prints [?].`, blockIndex: c.blockIndex })
    }
  } else {
    for (const m of log.matchAll(/(?:LaTeX|Package natbib|Package biblatex) Warning: Citation [`']([^'`]+)' (?:on page \d+ )?undefined/g)) {
      if (reported.has(m[1])) continue
      reported.add(m[1])
      const at = cites.find(c => c.key === m[1])
      issues.push({ kind: 'missing-citation', message: `The citation "${m[1]}" is not in the bibliography: it prints [?].`, ...(at ? { blockIndex: at.blockIndex } : {}) })
    }
  }

  // 3. A labelled figure or table nothing refers to.
  const referred = new Set(refs.map(r => r.key))
  doc.children.forEach((b: Block, i) => {
    const floats: { kind: string; label: string }[] = []
    if ((b.type === 'Figure' || b.type === 'Table') && b.label) floats.push({ kind: b.type.toLowerCase(), label: b.label })
    if (b.type === 'RawLatex') for (const f of rawFloats(b.text)) if (f.kind !== 'algorithm') for (const l of f.labels) floats.push({ kind: f.kind, label: l })
    for (const f of floats) {
      if (referred.has(f.label)) continue
      issues.push({ kind: 'unreferenced-float', message: `The ${f.kind} labelled "${f.label}" is never referred to in the text.`, blockIndex: i })
    }
  })

  // 4. Lines too wide.
  issues.push(...overfull(log))

  // 5. References LaTeX could not resolve (those found above not again).
  const seen = new Set<string>()
  for (const m of log.matchAll(/LaTeX Warning: Reference [`']([^'`]+)' on page (\d+) undefined/g)) {
    if (missing.has(m[1]) || seen.has(m[1])) continue
    seen.add(m[1])
    const at = refs.find(r => r.key === m[1])
    issues.push({ kind: 'undefined-reference', message: `LaTeX could not resolve the reference "${m[1]}" (page ${m[2]}): compile again, or check its label.`, ...(at ? { blockIndex: at.blockIndex } : {}) })
  }
  return issues
}
