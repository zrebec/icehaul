import { describe, it, expect } from 'vitest'
import { getVisibleTraffic, resetTraffic, tickTraffic } from '../traffic.ts'
import { rearApproach } from '../collisionSweep.ts'

function isolateFollower(gap: number) {
  resetTraffic(42)
  tickTraffic(1000, 0.45, 80, 16)
  const fleet = getVisibleTraffic(1000, 10_000, 100)
  const car = fleet.find(v => v.dir === 'same')!
  for (const other of fleet) other.gone = other !== car
  Object.assign(car, { distM: 1000 - gap, speed: 50, cruise: 50, planMs: 0, brakeLampMs: 0 })
  return car
}

describe('the lane occupied by the player', () => {
  it('charges no driver for the unseen traffic warm-up', () => {
    resetTraffic(1_443_867)
    const fleet = getVisibleTraffic(0, 1000, 100)
    expect(fleet.some(v => v.forcedBrake)).toBe(false)
  })

  it('lets a following car continue when the tractor is clearly in the left lane', () => {
    const car = isolateFollower(18)
    tickTraffic(1000, -0.5, 15, 50)
    expect(car.speed).toBe(50)
    expect(car.braking).toBe(false)
    expect(car.forcedBrake).toBe(false)
  })

  it('brakes for a slower truck in its path but distinguishes ordinary following from a cut-in', () => {
    const normal = isolateFollower(32)
    tickTraffic(1000, 0.4, 35, 50)
    expect(normal.speed).toBeLessThan(50)
    expect(normal.forcedBrake).toBe(false)
    const cut = isolateFollower(9)
    tickTraffic(1000, 0.4, 15, 50)
    expect(cut.braking).toBe(true)
    expect(cut.forcedBrake).toBe(true)
  })

  it('prevents a rear impact on a stopped player even between planning ticks', () => {
    const car = isolateFollower(0.5)
    car.planMs = 100
    for (let i = 0; i < 80; i++) {
      tickTraffic(1000, 0, 0, 50)
      expect(car.distM).toBeLessThan(1000)
    }
    expect(car.speed).toBe(0)
    expect(car.forcedBrake).toBe(true)
  })

  it('protects the rear only, preserving a player crossing a leader or oncoming vehicle', () => {
    expect(rearApproach('same', -0.4, -0.8)).toBe(true)
    expect(rearApproach('same', -0.4, 0.8)).toBe(false)
    expect(rearApproach('same', 0.4, 0.8)).toBe(false)
    expect(rearApproach('oncoming', -0.4, 0.8)).toBe(false)
  })

  it('keeps spawn identities stable over cleanup and reset', () => {
    const sequence = () => {
      const byId = new Map<number, number>()
      resetTraffic(43)
      for (let d = 0; d < 16_000; d += 20) {
        tickTraffic(d, 0.4, 72, 1000)
        for (const v of getVisibleTraffic(d, 500, 100)) {
          expect(Number.isInteger(v.id)).toBe(true)
          expect(byId.get(v.id) ?? v.spawnDist).toBe(v.spawnDist)
          byId.set(v.id, v.spawnDist)
        }
      }
      return [...byId]
    }
    const ids = sequence()
    expect(ids.length).toBeGreaterThan(100)
    expect(sequence()).toEqual(ids)
  })
})
