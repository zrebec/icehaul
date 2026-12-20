import { describe, expect, it } from 'vitest'
import { runTrafficRoute } from '../../../scripts/qa/liveDrive.ts'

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
})
