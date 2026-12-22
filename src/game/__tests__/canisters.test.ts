import { describe, it, expect, beforeEach } from 'vitest'
import { resetCanisters, getVisibleCanisters, checkCanisterPickup, planCanisters } from '../canisters.ts'
import { resetRoad } from '../road.ts'
import type { RoadSampler } from '../safespeed.ts'

const SEED = 77
beforeEach(() => {
  resetRoad(SEED - 2)
  resetCanisters(SEED)
})

describe('one fuel decision per kilometre until the depot', () => {
  it('starts on an empty road and a visible slice never leaks distant cans', () => {
    expect(getVisibleCanisters(0, 100)).toEqual([])
    const cans = getVisibleCanisters(800, 400)
    expect(cans).toHaveLength(1)
    expect(cans[0]!.distM).toBeGreaterThanOrEqual(800)
    expect(cans[0]!.distM).toBeLessThanOrEqual(1200)
  })

  it('depends on the stream seed and road, independently of window order and restarts', () => {
    const all = getVisibleCanisters(0, 20_000)
    resetCanisters(SEED)
    expect(getVisibleCanisters(15_000, 5000)).toEqual(all.slice(12))
    expect(getVisibleCanisters(0, 20_000)).toEqual(all)
    resetCanisters(SEED + 1)
    expect(getVisibleCanisters(0, 20_000)).not.toEqual(all)
  })

  it.each([42, 133104, 1443866, 534501, 1327161, 52662])('has three reachable stops even on a half-tank start, route %i', seed => {
    resetRoad(seed)
    resetCanisters(seed + 2)
    for (let leg = 0; leg < 25; leg++) {
      const start = leg * 5000
      const cans = getVisibleCanisters(start, 5000)
      expect(cans).toHaveLength(4)
      let range = 0.50
      let previous = start
      for (const [i, can] of cans.entries()) {
        expect(Math.abs(can.distM - start - (i + 1) * 1000)).toBeLessThanOrEqual(120)
        if (can.risky) {
          expect(Math.abs(can.x - 0.45)).toBeGreaterThan(0.4)
          expect(Math.abs(can.x)).toBeLessThanOrEqual(1)
          continue
        }
        expect(can.x).toBeGreaterThanOrEqual(0.22)
        expect(can.x).toBeLessThanOrEqual(0.68)
        // 40 km/h on mud for the entire leg is a conservative upper bound.
        range -= (can.distM - previous) * 0.2616 / 1000
        expect(range).toBeGreaterThan(0)
        range = Math.min(1, range + 0.3)
        previous = can.distM
      }
      expect(range - (start + 5000 - previous) * 0.2616 / 1000).toBeGreaterThan(0)
      expect(cans.filter(c => c.risky)).toHaveLength(1)
    }
  })

  it('moves a regular stop away from a tight icy bend when another approach is available', () => {
    const road: RoadSampler = { surfaceAt: () => 'asphalt', gripAt: () => 1, curvatureAt: () => 0 }
    const original = planCanisters(SEED, 0, road).find(c => !c.risky)!
    const inside = (d: number) => Math.abs(d - original.distM) < 40
    const altered = planCanisters(SEED, 0, {
      surfaceAt: d => inside(d) ? 'ice' : 'asphalt',
      gripAt: d => inside(d) ? 0.25 : 1,
      curvatureAt: d => inside(d) ? 2 : 0,
    })
    expect(altered.some(c => inside(c.distM))).toBe(false)
  })

  it('credits 30% once on crossing, never ahead or across the road', () => {
    const can = getVisibleCanisters(0, 1500)[0]!
    expect(checkCanisterPickup(can.distM - 0.01, can.x)).toBe(0)
    expect(checkCanisterPickup(can.distM, can.x - 0.5)).toBe(0)
    expect(checkCanisterPickup(can.distM + 0.1, can.x)).toBeCloseTo(0.3)
    expect(checkCanisterPickup(can.distM + 0.2, can.x)).toBe(0)
    expect(getVisibleCanisters(can.distM, 10)).toHaveLength(0)
  })
})
