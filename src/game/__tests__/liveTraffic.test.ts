import { describe, expect, it, vi } from 'vitest'
import { PERSPECTIVE_K, TRAFFIC_VIEW_DISTANCE_M } from '../../config.ts'
import * as traffic from '../traffic.ts'
import * as supplies from '../canisters.ts'
import { runTrafficRoute } from '../../../scripts/qa/liveDrive.ts'

const seeds = [42, 133104, 1443866, 534501, 1327161, 52662]

describe('real traffic, driver controls and the scene stack', () => {
  it('uses only visible traffic and supplies when choosing between passing and following', () => {
    // On this single leg there are no depot snapshots. Every read
    // must fit in the driver's actual view, including pass forecasts.
    const cars = vi.spyOn(traffic, 'getVisibleTraffic')
    const cans = vi.spyOn(supplies, 'getVisibleCanisters')
    const trip = runTrafficRoute(534501, 1)
    try {
      expect(trip.end, trip.report()).toBeNull()
      expect(trip.loads[0]?.distanceM).toBe(5000)
      expect(cars.mock.calls.every(([, range]) => range <= TRAFFIC_VIEW_DISTANCE_M)).toBe(true)
      expect(cans.mock.calls.every(([, range]) => range <= PERSPECTIVE_K)).toBe(true)
      expect(trip.oncoming).toBeGreaterThan(0)
      expect(trip.drive.stats.maneuvers.passes).toBeGreaterThan(0)
      expect(trip.drive.stats.maneuvers.follows).toBeGreaterThan(0)
      expect(trip.drive.stats.stamps).toEqual(expect.arrayContaining(['first', 'follow', 'pass']))
    } finally {
      cars.mockRestore()
      cans.mockRestore()
      trip.dispose()
    }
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
      expect(trip.buses).toBeGreaterThan(0)
      expect(trip.drive.stats.maneuvers.passes).toBeGreaterThan(0)
      expect(trip.drive.stats.maneuvers.follows).toBeGreaterThan(0)
      expect(trip.resumes).toBe(2)
    } finally { trip.dispose() }
  })
})
