// The pictures of a live session. In the shared document a picture has one
// name for everyone, in kTeX's own figures folder (.kherve/figures/...), and
// each window keeps a copy there, beside its document. What comes in goes
// nowhere else: a co-author's document must not be able to write over this
// computer's files.
import { isAbsolute, join, normalize, suffix, withSuffix } from '../core/paths.ts'

const FIGURES = '.kherve/figures/'
// A drawing's, flowchart's or chart's other files, beside its picture.
const SIBLINGS = ['.svg', '.pdf', '.png', '.flow.json', '.tikz', '.chart.json']
// A name given here: two people's drawing1.png are two pictures, and neither
// is the drawing1.png of another document in the same folder.
const GIVEN = /-l[0-9a-z]{10}\.[a-z]+(?:\.json)?$/
const SAFE = /^[\p{L}\p{N}_ ()-][\p{L}\p{N}_. ()-]*\.(?:png|jpe?g|pdf|svg|eps|tikz|flow\.json|chart\.json)$/iu

export interface LiveFs {
  exists(p: string): Promise<boolean>
  read(p: string): Promise<Uint8Array>
  write(p: string, d: Uint8Array): Promise<void>
}

const hash = (s: string, h = 0x811c9dc5) => {
  for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193)
  return (h >>> 0).toString(36).padStart(7, '0').slice(-5)
}

// May a co-author's file of this name be written here?
export function safeName(name: string): boolean {
  return name.startsWith(FIGURES) && SAFE.test(name.slice(FIGURES.length)) && GIVEN.test(name) && !name.includes('..')
}

export interface FilesHost {
  fs: LiveFs
  // The folder the document's relative paths start from.
  folder(): string
  put(data: Uint8Array): Promise<string>
  get(id: string): Promise<Uint8Array>
  // The shared list: name -> file id.
  shared: { get(k: string): string | undefined; set(k: string, v: string): void; entries(): IterableIterator<[string, string]> }
  arrived(paths: string[]): void
  trouble(name: string, why: string): void
}

export class LiveFiles {
  private readonly h: FilesHost
  // Shared name -> where the picture is on this computer.
  private readonly local = new Map<string, string>()
  // Shared name -> the file this window has under it.
  private readonly have = new Map<string, string>()
  private readonly failed = new Set<string>()
  private work: Promise<void> = Promise.resolve()

  constructor(h: FilesHost) { this.h = h }

  private readonly salt = crypto.randomUUID()

  readonly name = (path: string): string => {
    if (!path || (path.startsWith(FIGURES) && GIVEN.test(path))) return path
    const abs = normalize(isAbsolute(path) ? path : join(this.h.folder(), path))
    const inPlace = `${normalize(this.h.folder())}/${FIGURES}`
    if (abs.startsWith(inPlace) && safeName(FIGURES + abs.slice(inPlace.length))) return FIGURES + abs.slice(inPlace.length)
    const ext = suffix(abs) || '.png'
    const stem = abs.replace(/^.*[\\/]/, '').slice(0, -ext.length || undefined)
      .replace(/-l[0-9a-z]{10}$/, '').replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 60) || 'picture'
    const name = `${FIGURES}${stem}-l${hash(this.salt + abs)}${hash(abs + this.salt, 7)}${ext.toLowerCase()}`
    this.local.set(name, abs)
    return name
  }

  private at(name: string): string { return join(this.h.folder(), name) }

  // One thing at a time, in order.
  private run(f: () => Promise<void>): Promise<void> {
    return this.work = this.work.then(f).catch(() => {})
  }

  // Sends the pictures of these names that the session does not have, or
  // that changed here (`again`).
  send(names: string[], again = false): Promise<void> {
    return this.run(async () => {
      const here: string[] = []
      for (const main of new Set(names)) {
        if (!safeName(main) || (!again && !this.local.has(main) && (this.have.has(main) || this.failed.has(main)))) continue
        const from = this.local.get(main) ?? this.at(main)
        for (const name of new Set([main, ...SIBLINGS.map(x => withSuffix(main, x))])) {
          const src = name === main ? from : withSuffix(from, name.slice(withSuffix(main, '').length))
          if (!(await this.h.fs.exists(src))) continue
          try {
            const data = await this.h.fs.read(src)
            if (src !== this.at(name)) { await this.h.fs.write(this.at(name), data); here.push(this.at(name)) }
            const id = await this.h.put(data)
            this.have.set(name, id)
            if (this.h.shared.get(name) !== id) this.h.shared.set(name, id)
            this.failed.delete(name)
          } catch (e) {
            // (Offline: tried again with retry().)
            this.failed.add(name)
            this.h.trouble(name.slice(FIGURES.length), e instanceof Error ? e.message : String(e))
          }
        }
        this.local.delete(main)
      }
      if (here.length) this.h.arrived(here)
    })
  }

  // A picture was drawn or saved again at `path`.
  changed(path: string): void {
    const p = normalize(path)
    for (const name of this.have.keys()) {
      const abs = this.at(name)
      if (abs === p || p.endsWith(`/${name}`)) { void this.send([name], true); return }
    }
  }

  retry(): Promise<void> {
    const names = [...this.failed]
    this.failed.clear()
    return this.send(names, true).then(() => this.fetch())
  }

  // Brings in what the session has and this window has not.
  fetch(): Promise<void> {
    return this.run(async () => {
      const got: string[] = []
      for (const [name, id] of [...this.h.shared.entries()]) {
        if (this.have.get(name) === id || !safeName(name)) continue
        try {
          await this.h.fs.write(this.at(name), await this.h.get(id))
          this.have.set(name, id)
          got.push(this.at(name))
        } catch (e) { this.h.trouble(name.slice(FIGURES.length), e instanceof Error ? e.message : String(e)) }
      }
      if (got.length) this.h.arrived(got)
    })
  }

  // The document is being saved in another folder: its pictures go too.
  async moveTo(folder: string, from: string): Promise<void> {
    if (normalize(folder) === normalize(from)) return
    await this.run(async () => {
      for (const name of this.have.keys()) {
        const src = join(from, name), to = join(folder, name)
        if (await this.h.fs.exists(src)) await this.h.fs.write(to, await this.h.fs.read(src))
      }
    })
  }

  idle(): Promise<void> { return this.work }
}

