import { describe, expect, it } from 'vitest'
import { earnedStamps, STAMPS, STAMP_IDS } from '../stamps.ts'

const start = { deliveries: 0, passes: 0, follows: 0, iceM: 0, fewestCans: Infinity }

describe('driver stamps', () => {
  it('does not reward an unfinished stage, even with no cans taken', () => {
    expect(earnedStamps({ ...start, fewestCans: 0, iceM: 999.9 })).toEqual([])
    expect(earnedStamps({ ...start, iceM: 1000 })).toEqual(['ice'])
  })
  it('requires a completed economical delivery and ten in one run for the club', () => {
    expect(earnedStamps({ ...start, deliveries: 1, fewestCans: 3 })).toEqual(['first'])
    expect(earnedStamps({ ...start, deliveries: 9, fewestCans: 2 })).toEqual(['first', 'eco'])
    expect(earnedStamps({ ...start, deliveries: 10 })).toEqual(['first', 'club'])
  })
  it('counts each successful maneuver once and lists all six conditions in ROM text', () => {
    expect(earnedStamps({ ...start, passes: 3, follows: 2 })).toEqual(['pass', 'follow'])
    expect(earnedStamps({ deliveries: 20, passes: 2, follows: 1, iceM: 1050, fewestCans: 1 }))
      .toEqual(STAMP_IDS)
    expect(STAMP_IDS).toHaveLength(6)
    for (const id of STAMP_IDS) {
      expect(STAMPS[id].condition).toMatch(/^[ -~]{1,28}$/)
    }
  })
})
