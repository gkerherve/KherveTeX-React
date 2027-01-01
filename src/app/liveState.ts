// What the window shows of a live session: the button beside Share, the
// Edit together window. Small, and loaded always; the session itself
// (app/live.ts, with Yjs) only when one starts.
import { useSyncExternalStore } from 'react'

export interface LivePerson { id: number; name: string; color: string; me: boolean; reads: boolean }
export interface LiveUi {
  state: 'off' | 'connecting' | 'online' | 'offline'
  role: 'owner' | 'edit' | 'view' | null
  people: LivePerson[]
  // Edits not on the server yet.
  unsent: boolean
  // A picture that could not be sent.
  trouble: string
  // The links to give out (the owner's has both).
  editLink: string
  viewLink: string
}

const OFF: LiveUi = { state: 'off', role: null, people: [], unsent: false, trouble: '', editLink: '', viewLink: '' }
let ui = OFF
const listeners = new Set<() => void>()

export const liveUi = (): LiveUi => ui
export function setLiveUi(patch: Partial<LiveUi> | null): void {
  const next = patch ? { ...ui, ...patch } : OFF
  if (JSON.stringify(next) === JSON.stringify(ui)) return
  ui = next
  for (const l of listeners) l()
}
export function useLiveUi(): LiveUi {
  return useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l) } }, () => ui)
}
