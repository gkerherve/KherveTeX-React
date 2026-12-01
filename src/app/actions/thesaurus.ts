// Review ▸ Thesaurus (Shift+F7, as Word's): the Thesaurus window, and the
// word list it reads (loaded the first time it opens).
import { useSyncExternalStore } from 'react'
import { Thesaurus } from '../../spell/thesaurus'
import { setCommandChecked } from '../../ui/commands'
import { registerActions } from '../actions'
import { editorApi } from '../editorApi'

let open = false
// The word to look up when it opens (a right-click on a word), else the
// word at the caret.
let asked: string | null = null
const listeners = new Set<() => void>()
const changed = () => { for (const l of listeners) l() }

export function setThesaurusOpen(on: boolean, word: string | null = null): void {
  asked = word
  if (open !== on || word) {
    open = on
    changed()
  }
  setCommandChecked('thesaurus', on)
}

export function takeAskedWord(): string | null {
  const w = asked
  asked = null
  return w
}

export function useThesaurusOpen(): boolean {
  return useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l) } }, () => open)
}

let loading: Promise<Thesaurus> | null = null
export function thesaurus(): Promise<Thesaurus> {
  if (!loading) {
    loading = fetch(`${import.meta.env.BASE_URL}dict/thesaurus.json.gz`)
      .then(r => r.arrayBuffer())
      .then(async b => {
        const bytes = new Uint8Array(b)
        const { gunzipSync, strFromU8 } = await import('fflate')
        // A server may already have undone the gzip.
        const raw = bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes
        return new Thesaurus(JSON.parse(strFromU8(raw)))
      })
    loading.catch(() => { loading = null })
  }
  return loading
}

registerActions({
  thesaurus: on => {
    const word = editorApi()?.wordAtCaret?.()?.text ?? null
    setThesaurusOpen(on === undefined ? !open : Boolean(on), word)
  },
})
