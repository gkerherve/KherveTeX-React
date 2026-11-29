// Where a copy of a shared document stands against GitHub's, after a fetch
// (src-tauri git.rs sync_state; platform/git.ts, app/collab.ts).
export interface SyncState {
  // The repository's folder: `changed` is from it.
  root: string
  branch: string
  head: string | null
  // The remote's copy of the branch; null when it is not there yet.
  theirs: string | null
  // The version both started from; null for unrelated histories.
  base: string | null
  ahead: number
  behind: number
  // Who made the commits coming in, newest first.
  authors: string[]
  // The files the remote changed since the base.
  changed: string[]
}
