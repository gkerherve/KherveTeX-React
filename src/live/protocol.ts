// Live co-editing: what a kTeX window and the live server say to each other.
// Shared by the client (live/client.ts) and the server (server/live/room.ts),
// so nothing here may import the app, the DOM or Yjs.
//
// The server cannot read a document: every update, caret and picture is
// encrypted in the window (live/crypto.ts) with a key that is only in the
// link, after the '#', which browsers never send.
//
// Text messages are JSON (control), binary ones start with a type byte:
//   1 UPDATE     to the server: u32 id,  cipher   (id: acknowledged by `saved`)
//                from it:       u32 seq, cipher
//   2 AWARENESS  cipher                            (carets and names; never stored)
//   3 SNAPSHOT   u32 upTo, cipher                  (the whole document up to seq)
export const PROTOCOL = 1

export const UPDATE = 1
export const AWARENESS = 2
export const SNAPSHOT = 3

export type Role = 'owner' | 'edit' | 'view'

export type FromClient =
  // v: the schema's fingerprint; app: kTeX's version; since: the last seq
  // known to be stored; cid: the window's Yjs client id.
  { t: 'hello'; token: string; v: string; app: number; since: number; cid: number }

export type FromServer =
  | { t: 'ok'; role: Role }
  | { t: 'sync' }                             // the backlog is complete
  | { t: 'saved'; seq: number; ids?: number[] }
  | { t: 'joined'; cid: number }
  | { t: 'left'; cid: number }
  | { t: 'compact' }                          // please send a SNAPSHOT
  | { t: 'ended' }                            // the owner ended the session
  | { t: 'error'; code: ErrorCode; app?: number }

// version: another kTeX version, which could lose what it does not know.
export type ErrorCode = 'gone' | 'denied' | 'version' | 'full' | 'busy' | 'size'

export const LIMITS = {
  people: 20,
  message: 8 * 1024 * 1024,
  file: 12 * 1024 * 1024,
  files: 60 * 1024 * 1024,
  log: 40 * 1024 * 1024,
  // An unused session is deleted after this many days.
  days: 30,
}

export function frame(type: number, n: number | null, body: Uint8Array): Uint8Array<ArrayBuffer> {
  const head = n === null ? 1 : 5
  const out = new Uint8Array(head + body.length)
  out[0] = type
  if (n !== null) new DataView(out.buffer).setUint32(1, n)
  out.set(body, head)
  return out
}

export function unframe(b: Uint8Array): { type: number; n: number; body: Uint8Array } | null {
  if (!b.length) return null
  if (b[0] === AWARENESS) return { type: AWARENESS, n: 0, body: b.subarray(1) }
  if ((b[0] !== UPDATE && b[0] !== SNAPSHOT) || b.length < 5) return null
  return { type: b[0], n: new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(1), body: b.subarray(5) }
}

export function toBase64Url(b: Uint8Array): string {
  let s = ''
  for (const x of b) s += String.fromCharCode(x)
  return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

export function fromBase64Url(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s.replaceAll('-', '+').replaceAll('_', '/'))
  return Uint8Array.from(bin, c => c.charCodeAt(0))
}

// What the server keeps of a token: its hash.
export async function tokenHash(token: string): Promise<string> {
  return toBase64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))))
}
