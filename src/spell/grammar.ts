import { N_, t } from '../i18n/index.ts'
// Grammar checking: Harper (Automattic's open-source grammar checker,
// WebAssembly run in a background worker) over each paragraph of the
// document's prose. It runs on this computer: the text never leaves it,
// and it works offline. English only (British, American, Canadian,
// Australian or Indian, Preferences ▸ Spelling & Grammar).
//
// Each paragraph is checked once for its text (kept by its text), so
// typing re-checks only the paragraph typed in. The engine (20 MB) loads
// the first time a document is checked, never at start-up.
//
// Left out: spelling and repeated words (kTeX's own spelling check does
// those, red), and sentence length (long sentences are the norm in a
// paper). A finding that touches an equation, a citation or a reference
// (an object in the text) is left out too: Harper only sees a placeholder.

export type GrammarDialect = 'british' | 'american' | 'canadian' | 'australian' | 'indian'
export const DIALECTS: [GrammarDialect, string][] = [
  ['british', N_('British English')], ['american', N_('American English')], ['canadian', N_('Canadian English')],
  ['australian', N_('Australian English')], ['indian', N_('Indian English')],
]

// A fix: the text that takes the place of the problem text, and how the
// menu names it.
export interface GrammarSuggestion { label: string; text: string }

export interface GrammarIssue {
  // Offsets in the paragraph's text (UTF-16, as JavaScript's).
  start: number
  end: number
  // Harper's category ('Agreement', 'Punctuation'...) and its name for it.
  kind: string
  title: string
  message: string
  problem: string
  suggestions: GrammarSuggestion[]
}

export interface GrammarEngine {
  lint(text: string): Promise<GrammarIssue[]>
  dispose?(): void
}
export type EngineFactory = (dialect: GrammarDialect) => Promise<GrammarEngine>

const LEFT_OUT = new Set(['Spelling', 'Repetition', 'Readability'])
// An inline object (equation, citation, reference) in the paragraph text.
const OBJ = '￼'

// What Harper says of a lint, as the parts kTeX uses.
export interface LintLike {
  lint_kind(): string
  lint_kind_pretty(): string
  message(): string
  span(): { start: number; end: number }
  suggestions(): { kind(): number; get_replacement_text(): string }[]
}

export function issuesFrom(lints: readonly LintLike[], text: string): GrammarIssue[] {
  const out: GrammarIssue[] = []
  for (const l of lints) {
    const kind = l.lint_kind()
    if (LEFT_OUT.has(kind)) continue
    const { start, end } = l.span()
    if (end < start || end > text.length) continue
    const problem = text.slice(start, end)
    // Next to an object: Harper read a placeholder there.
    if (problem.includes(OBJ) || text[start - 1] === OBJ && !problem.trim()) continue
    const suggestions: GrammarSuggestion[] = []
    const seen = new Set<string>()
    for (const s of l.suggestions()) {
      const rep = s.get_replacement_text()
      // 0 Replace, 1 Remove, 2 InsertAfter.
      const k = s.kind()
      const sug = k === 1 ? { label: problem.trim() ? t('Delete “{0}”', problem.trim()) : t('Delete the space'), text: '' }
        : k === 2 ? { label: t('Add “{0}”', rep), text: problem + rep }
          : { label: rep || t('(delete)'), text: rep }
      if (seen.has(sug.text) || sug.text === problem) continue
      seen.add(sug.text)
      suggestions.push(sug)
    }
    out.push({ start, end, kind, title: l.lint_kind_pretty() || kind, message: l.message(), problem, suggestions })
  }
  return out
}

// Harper in the app: a worker, so checking never holds up typing.
export const harperEngine: EngineFactory = async dialect => {
  const harper = await import('harper.js')
  const { binary } = await import('harper.js/binary')
  const D = harper.Dialect
  const d = { british: D.British, american: D.American, canadian: D.Canadian, australian: D.Australian, indian: D.Indian }[dialect]
  const linter = typeof Worker !== 'undefined'
    ? new harper.WorkerLinter({ binary, dialect: d })
    : new harper.LocalLinter({ binary, dialect: d })
  await linter.setup()
  return {
    lint: async text => issuesFrom(await linter.lint(text, { language: 'plaintext' }) as unknown as LintLike[], text),
    dispose: () => { void linter.dispose() },
  }
}

// Harper's message as kTeX shows it: `code` quoted as words are.
export const shownMessage = (m: string) => m.replace(/`([^`]*)`/g, '“$1”').replace(/`/g, '')

// Ignore all: an issue of this kind on this text, wherever it is.
export const ruleKey = (i: Pick<GrammarIssue, 'kind' | 'problem' | 'message'>) =>
  `${i.kind}|${i.problem.trim().toLowerCase()}|${i.message}`

const CACHE_MAX = 4000

export class GrammarChecker {
  private enabled = true
  private dialect: GrammarDialect = 'british'
  private engine: Promise<GrammarEngine> | null = null
  private failed = false
  // Paragraph text -> its issues (all of them; ignored ones filtered on read).
  private cache = new Map<string, GrammarIssue[]>()
  private queue: string[] = []
  private queued = new Set<string>()
  private running = false
  private ignored = new Set<string>()
  private listeners = new Set<() => void>()
  onIgnored: ((keys: string[]) => void) | null = null

  private factory: EngineFactory
  constructor(factory: EngineFactory = harperEngine) { this.factory = factory }

  isEnabled(): boolean { return this.enabled && !this.suspended }

  // The document is not in English (Review ▸ Language): nothing checked.
  private suspended = false
  setSuspended(on: boolean): void {
    if (on === this.suspended) return
    this.suspended = on
    this.changed()
  }
  // The engine failed to load (no WebAssembly...): no grammar check.
  isAvailable(): boolean { return !this.failed }

  setEnabled(on: boolean): void {
    if (on === this.enabled) return
    this.enabled = on
    this.changed()
  }

  setDialect(d: GrammarDialect): void {
    if (d === this.dialect) return
    this.dialect = d
    const was = this.engine
    this.engine = null
    void was?.then(e => e.dispose?.()).catch(() => {})
    this.cache.clear()
    this.changed()
  }

  loadIgnored(keys: string[]): void {
    for (const k of keys) this.ignored.add(k)
    this.changed()
  }

  ignore(issue: GrammarIssue): void {
    this.ignored.add(ruleKey(issue))
    this.onIgnored?.([...this.ignored])
    this.changed()
  }

  onChange(l: () => void): () => void {
    this.listeners.add(l)
    return () => { this.listeners.delete(l) }
  }

  private changed(): void {
    for (const l of this.listeners) l()
  }

  // The issues of a paragraph already checked; null while it waits.
  issues(text: string): GrammarIssue[] | null {
    if (!this.isEnabled() || this.failed) return []
    const found = this.cache.get(text)
    if (!found) return /\p{L}/u.test(text) ? null : []
    return this.ignored.size ? found.filter(i => !this.ignored.has(ruleKey(i))) : found
  }

  // Check these paragraphs (those not checked yet), in the background;
  // listeners hear when results come in.
  request(texts: Iterable<string>): void {
    if (!this.isEnabled() || this.failed) return
    for (const t of texts) {
      if (this.cache.has(t) || this.queued.has(t) || !/\p{L}/u.test(t)) continue
      this.queued.add(t)
      this.queue.push(t)
    }
    void this.pump()
  }

  // Done: every paragraph asked for so far has its issues.
  async settled(): Promise<void> {
    while (this.running || this.queue.length) await new Promise(r => setTimeout(r, 5))
  }

  private async pump(): Promise<void> {
    if (this.running || !this.queue.length) return
    this.running = true
    try {
      if (!this.engine) this.engine = this.factory(this.dialect)
      const dialect = this.dialect
      const engine = await this.engine
      let n = 0
      while (this.queue.length && this.enabled && dialect === this.dialect) {
        const t = this.queue.shift()!
        this.queued.delete(t)
        try { this.cache.set(t, await engine.lint(t)) } catch { this.cache.set(t, []) }
        if (this.cache.size > CACHE_MAX) this.cache.delete(this.cache.keys().next().value!)
        // Results as they come, a batch at a time.
        if (++n % 20 === 0) this.changed()
      }
      this.changed()
    } catch (e) {
      console.warn('grammar checker unavailable', e)
      this.failed = true
      this.queue = []
      this.queued.clear()
      this.changed()
    } finally {
      this.running = false
    }
    if (this.queue.length && this.enabled && !this.failed) void this.pump()
  }
}
