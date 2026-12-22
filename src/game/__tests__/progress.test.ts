import { describe, expect, it } from 'vitest'
import { advanceProgress, createProgress } from '../progress.ts'
import { DELIVERY_SCORE, SCORE_PER_100M } from '../../config.ts'
import type { RoadSampler } from '../safespeed.ts'

const flat: RoadSampler = { surfaceAt: () => 'asphalt', curvatureAt: () => 0, gripAt: () => 1 }

describe('delivery transactions', () => {
  it('pays distance, capped fuel, points and time once per marked crossing', () => {
    const p = createProgress(42, flat)
    const v = { fuel: 0.8, distance: 1000 }
    const originalBudget = p.mission.timerMs
    expect(advanceProgress(p, v, flat, 30_000, 0.30)).toBeNull()
    expect(v.fuel).toBe(1)
    expect(p.mission.timerMs).toBe(originalBudget - 20_000)
    v.distance = 5000.5
    v.fuel = 0.61
    const receipt = advanceProgress(p, v, flat, 180_000, 0)!
    expect(receipt).toMatchObject({
      index: 1, elapsedMs: 210_000, distanceM: 5000, carriedMs: originalBudget - 200_000,
      canisters: 1, points: 50 * SCORE_PER_100M + DELIVERY_SCORE, tank: 1,
    })
    expect(receipt.fuelAdded).toBeCloseTo(0.39)
    expect(p.score.points).toBe(receipt.points)
    expect(advanceProgress(p, v, flat, 16, 0)).toBeNull()
    expect(p.score.points).toBe(receipt.points)
    expect(p.mission.timerMs).toBe(receipt.timeLeftMs - 16)
    v.distance = 10_000
    v.fuel = 0.1
    const second = advanceProgress(p, v, flat, 210_000, 0)!
    expect(second).toMatchObject({ index: 2, canisters: 0, points: receipt.points, fuelAdded: 0.5, tank: 0.6 })
    expect(p.canisters).toBe(1)
    expect(receipt.index).toBe(1)
  })

  it('does not give a new job or tank when time runs out at the depot', () => {
    const p = createProgress(42, flat)
    const v = { fuel: 0.1, distance: 5000 }
    expect(advanceProgress(p, v, flat, p.mission.timerMs, 0)).toBeNull()
    expect(p.mission.deliveryCount).toBe(0)
    expect(v.fuel).toBe(0.1)
    expect(p.score.points).toBe(50 * SCORE_PER_100M)
  })
})
