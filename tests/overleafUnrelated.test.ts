// AutoSync never sends another document into a project: the open document
// is compared with what was last synced (sharedWithBase), and one sharing
// almost nothing is held (actions/overleaf.ts).
import { describe, expect, it } from 'vitest'
import * as M from '../src/core/model.ts'
import type { Block } from '../src/core/model.ts'
import { sharedWithBase, type OverleafBase } from '../src/core/overleafMerge.ts'

const p = (t: string) => M.paragraph([M.text(t)])
const report = M.document([
  M.section(1, [M.text('Introduction to the catchment survey')]),
  p('The river was sampled monthly at twenty-four sites along its length.'),
  p('Phosphorus loads were highest below the sewage works in every season.'),
  p('Dissolved oxygen stayed above the standard except in July and August.'),
  M.section(1, [M.text('Recommendations for the next survey')]),
  p('Two extra sites should be added upstream of the confluence next year.'),
] as Block[])
const base: OverleafBase = { tex: '', doc: report }

describe('is the open document the one last synced?', () => {
  it('the same document, unchanged: all of it', () => {
    expect(sharedWithBase(base, report)).toBe(1)
  })

  it('the same document after a day of edits: still it', () => {
    const edited = M.document([
      ...report.children.slice(0, 2),
      p('Phosphorus loads were highest below the sewage works, in every season but winter.'),
      p('A new paragraph written today about the nitrate results across all of the sites.'),
      p('Dissolved oxygen stayed above the standard except in July and August, when it fell.'),
      report.children[4],
    ] as Block[])
    expect(sharedWithBase(base, edited)).toBeGreaterThan(0.5)
  })

  it('another document (an example, a new one): almost nothing', () => {
    const other = M.document([
      M.section(1, [M.text('Vehicle model and controller')]),
      p('With vehicle mass m, wheel radius r and braking force the speed obeys this.'),
      p('The controller was tested on a twelve kilometre urban cycle with stops.'),
    ] as Block[])
    expect(sharedWithBase(base, other)).toBeLessThan(0.25)
    expect(sharedWithBase(base, M.document([]))).toBe(0)
  })

  it('too little last synced to tell: never held', () => {
    expect(sharedWithBase({ tex: '', doc: M.document([p('A short first draft, synced once.')]) }, M.document([]))).toBe(1)
  })
})
