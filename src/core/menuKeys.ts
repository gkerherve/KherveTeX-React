// Insert ▸ Menu & Keys: menukeys' \menu{File > Save As}, \keys{\ctrl + S}
// and \directory{Users/me/Documents}, written from what the user types
// and read back so the editor can draw them as the PDF does. Pure.
import { texText } from './draw.ts'

export type MenuKeysKind = 'menu' | 'keys' | 'directory'
export interface MenuKeys { kind: MenuKeysKind; items: string[] }

// The keys menukeys has a macro for, and how it prints them (its Mac look).
const KEYS: [RegExp, string, string][] = [
  [/^(ctrl|control|strg)$/i, '\\ctrl', 'ctrl'], [/^(shift|⇧)$/i, '\\shift', '⇧'], [/^(alt|option|opt|⌥)$/i, '\\Alt', '⌥'],
  [/^(cmd|command|⌘)$/i, '\\cmd', '⌘'], [/^(tab|⇥)$/i, '\\tab', '⇥'], [/^(enter|return|⏎|↵)$/i, '\\enter', '⌅'], [/^(esc|escape)$/i, '\\esc', '⎋'],
]
const SEP: Record<MenuKeysKind, RegExp> = { menu: /\s*(?:>|▸|›|→|,)\s*/, keys: /\s*\+\s*/, directory: /\s*[/\\]\s*/ }

export function menuKeysItems(kind: MenuKeysKind, typed: string): string[] {
  return typed.split(SEP[kind]).map(s => s.trim()).filter(Boolean)
}

export function menuKeysLatex(kind: MenuKeysKind, typed: string): string {
  const items = menuKeysItems(kind, typed)
  if (kind === 'keys') return `\\keys{${items.map(k => KEYS.find(([re]) => re.test(k))?.[1] ?? texText(k.length === 1 ? k.toUpperCase() : k)).join(' + ')}}`
  if (kind === 'menu') return `\\menu{${items.map(texText).join(' > ')}}`
  return `\\directory{${items.map(texText).join('/')}}`
}

const untex = (s: string) => s.replace(/\\textbackslash\{\}/g, '\\').replace(/\\([{}$&#_%])/g, '$1')

// \menu{...}, \keys{...} or \directory{...}, with what each item prints.
export function parseMenuKeys(latex: string): MenuKeys | null {
  const m = /^\\(menu|keys|directory)\s*(?:\[[^\]]*\])?\s*\{([\s\S]*)\}$/.exec(latex.trim())
  if (!m) return null
  const kind = m[1] as MenuKeysKind
  const sep = kind === 'menu' ? />|,/ : kind === 'keys' ? /\+/ : /\//
  const items = m[2].split(sep).map(s => s.trim()).filter(Boolean).map(s => {
    const mac = /^\\([A-Za-z]+)$/.exec(s)
    if (mac && kind === 'keys') return KEYS.find(([, cmd]) => cmd === `\\${mac[1]}`)?.[2] ?? mac[1]
    return untex(s)
  })
  return { kind, items }
}
