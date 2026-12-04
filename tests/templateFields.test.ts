// Template fields ({{Client}}...) and the Mail merge filling elements' data.
import { describe, expect, it } from 'vitest'
import * as M from '../src/core/model.ts'
import { fillDocument, findFields, fillString } from '../src/core/templateFields.ts'
import { serializeDocument } from '../src/core/serializer.ts'
import { DEFAULTS, parseWidget, widgetText } from '../src/core/widgets.ts'

const P = (t: string) => M.paragraph([M.text(t)])

function sample() {
  return M.document([
    M.section(1, [M.text('Proposal for {{Client}}')]),
    P('Dear {{client}}, dated {{ Date }}. Not a field: {single}.'),
    M.rawLatex(widgetText('certificate', { ...DEFAULTS.certificate, name: '{{Recipient}}' })),
    M.rawLatex(widgetText('mailmerge', { ...DEFAULTS.mailmerge })),
    P('Hello {{Name}}'),
  ], M.docMeta({ title: 'For {{Client}}', author: '{{Author}}' }))
}

describe('templateFields', () => {
  it('finds each field once, in order, without the mail merge ones', () => {

    const f = findFields(sample())
    expect(new Set(f)).toEqual(new Set(['Client', 'Date', 'Recipient', 'Author']))
    expect(f).not.toContain('Name')
    expect(findFields(M.document([P('nothing here')]))).toEqual([])
  })
  it('fills text, headings, meta and element data, ignoring case', () => {
    const d = fillDocument(sample(), { client: 'Acme & Co', Date: '4 Dec 2026', Recipient: 'Ana Costa', Author: 'Me' })
    const json = M.toJson(d)
    expect(json).not.toMatch(/\{\{(Client|Date|Recipient|Author)\}\}/i)
    expect(json).toContain('Proposal for Acme & Co')
    expect(d.meta.title).toBe('For Acme & Co')
    expect(d.meta.author).toBe('Me')
    const cert = parseWidget((d.children[2] as { text: string }).text)!
    expect((cert.data as { name: string }).name).toBe('Ana Costa')
    expect(json).toContain('{{Name}}') // the merge's own field stays
    expect(findFields(d)).toEqual([])
    // the original is untouched, and a round trip works
    expect(findFields(sample())).toHaveLength(4)
    expect(M.toJson(M.fromJson(json))).toBe(json)
    expect(serializeDocument(d)).toContain('Acme \\& Co')
  })
  it('keeps fields with no value', () => {
    expect(fillString('{{A}} {{B}}', k => k === 'A' ? 'x' : null)).toBe('x {{B}}')
  })
})

describe('Mail merge fills the elements after it', () => {
  it('a certificate, tickets and badges get each recipient', () => {
    const doc = M.document([
      M.rawLatex(widgetText('mailmerge', { ...DEFAULTS.mailmerge, fields: 'Name, Event', rows: [['Ana Costa', 'Gala'], ['Leo Brandt', 'Ball']] })),
      M.rawLatex(widgetText('certificate', { ...DEFAULTS.certificate, name: '{{Name}}' })),
      M.rawLatex(widgetText('tickets', { ...DEFAULTS.tickets, event: '{{Event}}' })),
      M.rawLatex(widgetText('cards', { ...DEFAULTS.cards, style: 'badge', rows: [['{{Name}}', 'Guest', '', '']] })),
    ], M.docMeta({ title: '' }))
    const tex = serializeDocument(doc)
    for (const v of ['Ana Costa', 'Leo Brandt', 'Gala', 'Ball']) expect(tex, v).toContain(v)
    expect(tex).not.toMatch(/\{\{|\\\{\\\{/)
  })
})
