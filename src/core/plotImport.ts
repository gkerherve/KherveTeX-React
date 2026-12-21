// Data Plot ▸ Import from File: a CSV, tab- or space-separated text file
// (an instrument's export, a spreadsheet saved as CSV) → the plot's data
// text, "x, y1, y2..." one point per line, with the column names on top
// when the file has them. Pure: no DOM.

export interface PlotImport {
  data: string        // for PlotData.data
  names: string[]     // the header's column names, [] when there is none
  points: number      // rows kept
  skipped: number     // lines that were neither data nor the header
  thinned: number     // every n-th row kept when the file was too long (1: all)
}

// The plot draws every point as a TikZ path: past this many rows, every
// n-th row is kept so the document still compiles in reasonable time.
export const MAX_PLOT_ROWS = 5000

const COMMENT = /^\s*(#|%|!|\/\/)/

// The cells of one line. Tabs or semicolons, when present, are the
// separators (and a comma between digits is then a decimal comma, as
// European spreadsheets write "1,5;2,3"); else commas; else spaces.
function cells(line: string): string[] {
  if (line.includes('\t')) return line.split('\t').map(c => c.trim().replace(/^(-?\d+),(\d+)$/, '$1.$2'))
  if (line.includes(';')) return line.split(';').map(c => c.trim().replace(/^(-?\d+),(\d+)$/, '$1.$2'))
  if (line.includes(',')) return line.split(',').map(c => c.trim())
  return line.trim().split(/\s+/)
}

const NUMBER = /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/
const unquote = (c: string) => c.replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1').trim()

export function importPlotText(raw: string): PlotImport {
  const lines = raw.replace(/^﻿/, '').split(/\r\n|\r|\n/)
  let header: string[] = []
  let lastText: string[] | null = null
  const rows: string[][] = []
  let skipped = 0
  for (const line of lines) {
    if (!line.trim()) continue
    if (COMMENT.test(line)) { skipped++; continue }
    const cs = cells(line).map(unquote).filter((c, i, a) => c !== '' || i < a.length - 1)
    const nums = cs.filter(c => c !== '')
    if (nums.length >= 2 && nums.every(c => NUMBER.test(c))) {
      if (!rows.length && lastText) header = lastText
      rows.push(nums)
    } else {
      // Text before the data: the last such line with as many cells as
      // there are columns is the header (units and notes above it are not).
      if (!rows.length && cs.length >= 2) lastText = cs
      skipped++
    }
  }
  if (rows.length && header.length && header.length !== rows[0].length) header = header.slice(0, rows[0].length)
  const step = Math.max(1, Math.ceil(rows.length / MAX_PLOT_ROWS))
  const kept = step > 1 ? rows.filter((_, i) => i % step === 0) : rows
  const body = kept.map(r => r.join(', '))
  return {
    data: (header.length ? [header.map(h => h.replace(/,/g, ' ')).join(', ')] : []).concat(body).join('\n'),
    names: header, points: kept.length, skipped, thinned: step,
  }
}
