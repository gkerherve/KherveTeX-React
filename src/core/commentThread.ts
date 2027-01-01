// Replies to a comment. A reply stands in the comment's note, on a line of
// its own that says whose it is and when:
//
//   Is this the right rate?
//   — Ann Lee, 2027-01-01 10:15: Yes, see table 2.
//
// Kept in the note, and not in a field of its own, so a conversation goes
// wherever a comment goes: the PDF's review column, Overleaf and back, Word,
// a table's cell, and copies of kTeX from before there were replies.
// Pure functions: the card beside the page (editor/reviewMargin.ts) shows
// them, core/docMerge.ts puts two co-authors' replies together.

export interface Reply { author: string; time: string; text: string }
export interface Thread { note: string; replies: Reply[] }

const REPLY_RE = /^(?:—|---) (.+?), (\d{4}-\d{2}-\d{2} \d{2}:\d{2}): ?(.*)$/

export function parseThread(note: string): Thread {
  const first: string[] = []
  const replies: Reply[] = []
  for (const line of note.split('\n')) {
    const m = REPLY_RE.exec(line)
    if (m) replies.push({ author: m[1], time: m[2], text: m[3] })
    else if (replies.length) replies[replies.length - 1].text += `\n${line}`
    else first.push(line)
  }
  return { note: first.join('\n'), replies }
}

export function threadNote(th: Thread): string {
  return [th.note, ...th.replies.map(r => `— ${r.author}, ${r.time}: ${r.text}`)].join('\n')
}

// `time`: an ISO date and time (2027-01-01T10:15:00), kept to the minute.
export function addReply(note: string, author: string, time: string, text: string): string {
  const th = parseThread(note)
  const who = author.replace(/\s+/g, ' ').trim() || 'Author'
  th.replies.push({ author: who, time: time.slice(0, 16).replace('T', ' '), text: text.trim() })
  return threadNote(th)
}

// Two copies of one conversation: every reply of either, in order of time.
export function mergeNotes(ours: string, theirs: string): string {
  if (ours === theirs) return ours
  const a = parseThread(ours), b = parseThread(theirs)
  const key = (r: Reply) => JSON.stringify([r.author, r.time, r.text])
  const have = new Set(a.replies.map(key))
  const replies = [...a.replies, ...b.replies.filter(r => !have.has(key(r)))]
  replies.sort((x, y) => (x.time < y.time ? -1 : x.time > y.time ? 1 : 0))
  return threadNote({ note: a.note, replies })
}

// The @names in a text that name this person: their whole name, their first
// name or their GitHub login ("@Ann Lee", "@ann", "@annlee").
export function mentions(text: string, names: string[]): boolean {
  const low = text.toLowerCase()
  const wanted = names.flatMap(n => [n, n.trim().split(/\s+/)[0]]).map(n => n.trim().toLowerCase()).filter(Boolean)
  return wanted.some(n => {
    for (let i = low.indexOf(`@${n}`); i >= 0; i = low.indexOf(`@${n}`, i + 1)) {
      const before = low[i - 1] ?? ' ', after = low[i + n.length + 1] ?? ' '
      if (!/[\p{L}\p{N}_]/u.test(before) && !/[\p{L}\p{N}_-]/u.test(after)) return true
    }
    return false
  })
}
