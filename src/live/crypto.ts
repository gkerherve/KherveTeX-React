// The keys and links of a live session. A link is
//   <kTeX online>/#live=<room>.<token>.<key>
// The token says what its holder may do (the server knows only its hash);
// the key decrypts the document and never reaches the server.
import { deflateSync, inflateSync } from 'fflate'
import { fromBase64Url, toBase64Url } from './protocol.ts'

export interface LiveLink { room: string; token: string; key: string }

const random = (n: number) => toBase64Url(crypto.getRandomValues(new Uint8Array(n)))
export const newRoomId = () => random(16)
export const newToken = () => random(16)
export const newKey = () => random(32)

export function linkText(l: LiveLink, base: string): string {
  return `${base.replace(/#.*$/, '')}#live=${l.room}.${l.token}.${l.key}`
}

// A link as pasted (the whole address, or only what follows '#').
export function parseLink(text: string): LiveLink | null {
  const m = /(?:#live=|^)([\w-]{22})\.([\w-]{22})\.([\w-]{43})(?![\w-])/.exec(text.trim())
  return m ? { room: m[1], token: m[2], key: m[3] } : null
}

export class LiveCipher {
  private readonly room: string
  private readonly enc: CryptoKey
  private readonly mac: CryptoKey
  private constructor(room: string, enc: CryptoKey, mac: CryptoKey) {
    this.room = room
    this.enc = enc
    this.mac = mac
  }

  static async create(room: string, key: string): Promise<LiveCipher> {
    const base = await crypto.subtle.importKey('raw', fromBase64Url(key), 'HKDF', false, ['deriveKey'])
    const info = (what: string) => ({ name: 'HKDF', hash: 'SHA-256', salt: new TextEncoder().encode(room), info: new TextEncoder().encode(what) })
    return new LiveCipher(room,
      await crypto.subtle.deriveKey(info('ktex live: content'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']),
      await crypto.subtle.deriveKey(info('ktex live: names'), base, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign']))
  }

  // `kind` is bound in, so the server cannot pass one thing off as another.
  private params(iv: Uint8Array<ArrayBuffer>, kind: string) {
    return { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(`${this.room}:${kind}`) }
  }

  async seal(kind: string, data: Uint8Array): Promise<Uint8Array> {
    const packed = data.length > 200 ? deflateSync(data) : null
    const body = packed && packed.length < data.length ? packed : data
    const plain = new Uint8Array(body.length + 1)
    plain[0] = body === packed ? 1 : 0
    plain.set(body, 1)
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const cipher = new Uint8Array(await crypto.subtle.encrypt(this.params(iv, kind), this.enc, plain))
    const out = new Uint8Array(12 + cipher.length)
    out.set(iv)
    out.set(cipher, 12)
    return out
  }

  // Throws when it was not made with this key.
  async open(kind: string, sealed: Uint8Array): Promise<Uint8Array> {
    const s = new Uint8Array(sealed)
    const plain = new Uint8Array(await crypto.subtle.decrypt(this.params(s.slice(0, 12), kind), this.enc, s.slice(12)))
    return plain[0] === 1 ? inflateSync(plain.subarray(1)) : plain.slice(1)
  }

  // A file's name on the server: its content's, but meaningless without the key.
  async fileId(data: Uint8Array): Promise<string> {
    return toBase64Url(new Uint8Array(await crypto.subtle.sign('HMAC', this.mac, new Uint8Array(data)))).slice(0, 32)
  }
}
