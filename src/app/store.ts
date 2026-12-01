// The app's state: the open document (the single source of truth, as
// MainWindow's self._doc), where it lives on disk, and the last compile.
// A tiny external store read with useSyncExternalStore; every area of the
// app (editor, code view, PDF panel, actions) reads and writes through it.
import { useSyncExternalStore } from 'react'
import type { Document as KDocument, Project } from '../core/model'

export type LayoutMode = 'side' | 'window' | 'visual' | 'page'
export type MainTab = 'visual' | 'continuous' | 'code' | 'console'
// The tabs that show the editor: the page (Visual) or the same text with
// no pages (Continuous).
export const isWritingTab = (t: MainTab) => t === 'visual' || t === 'continuous'

export interface CompileState {
  running: boolean
  ok: boolean | null
  log: string
  pdf: Uint8Array | null
  // Bumped on every finished compile so viewers can re-render.
  serial: number
}

export interface AppState {
  doc: KDocument
  // Absolute path of the open .ktex / .tex file, or null for Untitled.
  path: string | null
  dirty: boolean
  project: Project | null
  projectPath: string | null
  chapterIndex: number
  tab: MainTab
  layout: LayoutMode
  autoCompile: boolean
  compile: CompileState
  status: string
  // Bumped when the document is replaced wholesale (open, new, import,
  // Code-tab edit) so the visual editor reloads rather than diffing.
  docSerial: number
  // The gallery example the open document was started from (its label),
  // or null: the page view's beta note (ui/pageBeta.ts) follows it.
  example: string | null
  // Which document this is, new with every document opened or started
  // (not with an edit, an Overleaf merge or a reload of the same one): an
  // Untitled document's Overleaf link is its own, never another's.
  docId?: string
}

export const newDocId = (): string => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

type Listener = () => void

export class Store<S> {
  private state: S
  private listeners = new Set<Listener>()
  constructor(initial: S) { this.state = initial }
  get = (): S => this.state
  set = (patch: Partial<S> | ((s: S) => Partial<S>)): void => {
    const p = typeof patch === 'function' ? patch(this.state) : patch
    this.state = { ...this.state, ...p }
    for (const l of this.listeners) l()
  }
  subscribe = (l: Listener): (() => void) => {
    this.listeners.add(l)
    return () => { this.listeners.delete(l) }
  }
}

let store: Store<AppState> | null = null

export function initStore(initial: AppState): Store<AppState> {
  store = new Store(initial)
  return store
}

export function appStore(): Store<AppState> {
  if (!store) throw new Error('store not initialised')
  return store
}

export function useApp<T>(select: (s: AppState) => T): T {
  const s = appStore()
  return useSyncExternalStore(s.subscribe, () => select(s.get()))
}

// Replace the whole document (open/new/import/code edit).
export function replaceDoc(doc: KDocument, extra: Partial<AppState> = {}): void {
  // A new document (a new path, or none) is no longer the example.
  const fresh = 'path' in extra && !('example' in extra) ? { example: null } : {}
  const another = 'path' in extra ? { docId: newDocId() } : {}
  appStore().set(s => ({ doc, docSerial: s.docSerial + 1, ...fresh, ...another, ...extra }))
}

// The visual editor reports an edit: same document identity, now dirty.
export function editDoc(doc: KDocument): void {
  appStore().set({ doc, dirty: true })
}
