import { describe, it, expect } from 'vitest'
import { getVisibleTraffic, resetTraffic, stepFleet, tickTraffic } from '../traffic.ts'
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

describe('room to return between two vehicles', () => {
  it('settles into a rolling queue with a usable slot, without blaming the player', () => {
    const follower = isolateFollower(0)
    const bus = { ...follower, id: -1, type: 'bus' as const, speed: 18, cruise: 18, distM: 1070, caution: 1 }
    Object.assign(follower, { caution: 1, speed: 45, cruise: 45, forcedBrake: false })
    const fleet = [follower, bus]
    const road = { surfaceAt: () => 'asphalt' as const, curvatureAt: () => 0, gripAt: () => 1 }
    for (let i = 0; i < 1200; i++) stepFleet(fleet, 900, 0.45, 0, 50, road)
    const slot = bus.distM - follower.distM
    // Allow a 40 km/h truck two seconds in front and the 18 km/h car
    // two seconds behind, and enough room for the trailer to settle.
    expect(slot).toBeGreaterThan(2 * (40 + 18) / 3.6 + 5)
    expect(slot).toBeLessThan(50)
    expect(follower.speed).toBeCloseTo(bus.speed, 1)
    expect(follower.forcedBrake).toBe(false)
  })
})
