// Printing through CUPS (core/printing.ts): the printers, their options
// and the lp command sent.
import { describe, expect, it } from 'vitest'
import { jobId, lpArgs, pageRanges, parseOptions, parsePrinters, sheetCount, type PrintSettings } from '../src/core/printing.ts'

const LPSTAT = `printer HP_Color_LaserJet_Pro_MFP_4302 is idle.  enabled since Fri Nov 27 09:17:57 2026
printer HP_LaserJet_P1005 is idle.  enabled since Tue Nov 24 10:17:01 2026
system default destination: HP_Color_LaserJet_Pro_MFP_4302`
const LPOPTIONS = `Collate/Collate: True *False
ColorModel/Color Mode: Gray DeviceGray *RGB DeviceRGB
cupsPrintQuality/Quality: *Normal High
Duplex/2-Sided Printing: None *DuplexNoTumble DuplexTumble
PageSize/Media Size: A4 A5 *Letter Legal
InputSlot/Media Source: auto tray-1 tray-2`

const S: PrintSettings = { printer: 'HP_Color_LaserJet_Pro_MFP_4302', copies: 1, collate: true, pages: '', sides: 'long', color: true, paper: 'A4',
  tray: '', quality: '', landscape: null, perSheet: 1, fit: false, reverse: false, title: 'thesis' }

describe('printing', () => {
  it('lists the printers, the default first', () => {
    const p = parsePrinters(LPSTAT)
    expect(p.map(x => x.name)).toEqual(['HP_Color_LaserJet_Pro_MFP_4302', 'HP_LaserJet_P1005'])
    expect(p[0].isDefault).toBe(true)
    expect(p[1].state).toBe('Ready')
  })
  it('reads what a printer can do', () => {
    const o = parseOptions(LPOPTIONS)
    expect(o.Duplex.choices).toEqual(['None', 'DuplexNoTumble', 'DuplexTumble'])
    expect(o.Duplex.value).toBe('DuplexNoTumble')
    expect(o.PageSize.value).toBe('Letter')
    expect(o.InputSlot.label).toBe('Media Source')
  })
  it('checks page ranges', () => {
    expect(pageRanges('1-3, 5, 8-', 12)).toBe('1-3,5,8-12')
    expect(pageRanges('', 12)).toBe('')
    expect(pageRanges('4-2', 12)).toBeNull()
    expect(pageRanges('abc', 12)).toBeNull()
    expect(pageRanges('20', 12)).toBeNull()
  })
  it('sends the choices to lp', () => {
    const a = lpArgs('/tmp/t.pdf', { ...S, copies: 2, pages: '1-3', color: false, perSheet: 2, tray: 'tray-2', quality: 'High' }, 10, parseOptions(LPOPTIONS))
    expect(a.slice(0, 4)).toEqual(['-d', 'HP_Color_LaserJet_Pro_MFP_4302', '-n', '2'])
    for (const o of ['collate=true', 'page-ranges=1-3', 'sides=two-sided-long-edge', 'print-color-mode=monochrome', 'ColorModel=Gray', 'media=A4', 'InputSlot=tray-2', 'cupsPrintQuality=High', 'number-up=2'])
      expect(a).toContain(o)
    expect(a.slice(-2)).toEqual(['--', '/tmp/t.pdf'])
    expect(lpArgs('/tmp/t.pdf', { ...S, sides: 'short' }, 3)).toContain('sides=two-sided-short-edge')
    expect(lpArgs('/tmp/t.pdf', { ...S, tray: 'nope' }, 3)).not.toContain('InputSlot=nope')
  })
  it('counts the sheets and reads the job id', () => {
    expect(sheetCount(10, { copies: 2, sides: 'long', perSheet: 1 })).toBe(10)
    expect(sheetCount(10, { copies: 1, sides: 'one', perSheet: 4 })).toBe(3)
    expect(jobId('request id is HP_Color_LaserJet-123 (1 file(s))')).toBe('HP_Color_LaserJet-123')
  })
})
