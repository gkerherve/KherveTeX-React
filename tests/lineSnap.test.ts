// Line heights where the engine sets lines on whole pixels (editor/lineSnap.ts).
import { afterEach, describe, expect, it } from 'vitest'
import { setWholeLines, snapLine, wholeLines } from '../src/editor/lineSnap.ts'

afterEach(() => setWholeLines(null))

describe('whole-pixel lines', () => {
  it('an engine that keeps fractions is asked for the true height', () => {
    setWholeLines(false)
    expect(snapLine(19.33)).toBe(19.33)
    expect(snapLine(23.99)).toBe(23.99)
  })
  it('one that does not is asked for the nearest whole pixel, never a pixel short for a hair under', () => {
    setWholeLines(true)
    expect(snapLine(23.99)).toBe(24)
    expect(snapLine(21.996)).toBe(22)
    expect(snapLine(19.33)).toBe(19)
    expect(snapLine(16)).toBe(16)
    expect(snapLine(0.2)).toBe(1)
  })
  it('without a page to measure in, lines are taken as they are', () => {
    expect(wholeLines()).toBe(false)
  })
})
