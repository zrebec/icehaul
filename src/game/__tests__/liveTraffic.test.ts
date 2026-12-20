import { describe, expect, it } from 'vitest'
import { runTrafficRoute } from '../../../scripts/qa/liveDrive.ts'

const seeds = [42, 133104, 1443866, 534501, 1327161, 52662]

describe('real traffic, driver controls and the scene stack', () => {
  it('handles a braking bus and oncoming vehicles using both reward strategies', () => {
    const trip = runTrafficRoute(534501, 1)
    try {
      expect(trip.end, trip.report()).toBeNull()
      expect(trip.loads[0]?.distanceM).toBe(5000)
      expect(trip.buses).toBeGreaterThan(0)
      expect(trip.oncoming).toBeGreaterThan(0)
      expect(trip.drive.stats.maneuvers.passes).toBeGreaterThan(0)
      expect(trip.drive.stats.maneuvers.follows).toBeGreaterThan(0)
      expect(trip.drive.stats.stamps).toEqual(expect.arrayContaining(['first', 'follow', 'pass']))
    } finally { trip.dispose() }
  })

  it.each(seeds)('drives three loads on seed %i and resumes twice without losing a tick', seed => {
    const trip = runTrafficRoute(seed, 3)
    try {
      console.log(trip.report())
      expect(trip.end, trip.report()).toBeNull()
      expect(trip.loads.map(r => r.distanceM)).toEqual([5000, 10000, 15000])
      expect(trip.loads.every(r => r.carriedMs > 0 && r.tank > 0)).toBe(true)
      expect(trip.drive.stats.canisters).toBe(trip.loads.reduce((total, leg) => total + leg.canisters, 0))
      expect(trip.drive.stats.score).toBe(trip.loads.reduce((total, leg) => total + leg.points, 0))
      expect(trip.oncoming).toBeGreaterThan(0)
      expect(trip.resumes).toBe(2)
    } finally { trip.dispose() }
  })
})
