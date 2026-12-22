import { describe, it, expect } from 'vitest'
import { getVisibleTraffic, resetTraffic, stepFleet, tickTraffic } from '../traffic.ts'
import { rearApproach } from '../collisionSweep.ts'
import { createOvertakeLog } from '../overtakes.ts'
import { createManeuvers, trackManeuvers } from '../maneuvers.ts'
import { createScore } from '../score.ts'
import { createVehicle } from '../vehicle.ts'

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

describe('merging with a moving follower', () => {
  function run() {
    const car = isolateFollower(-30)
    Object.assign(car, { speed: 36, cruise: 36, forcedBrake: false })
    const fleet = [car]
    const score = createScore()
    const moves = createManeuvers()
    const overtakes = createOvertakeLog()
    const truck = { ...createVehicle(), distance: 1000 }
    const gap = () => car.distM - truck.distance
    // Supply only the truck's line and pace. The car decides when to
    // slow, and the tracker sees those same positions, speeds and lamps.
    function drive(x: number, speed: number, ticks: number) {
      truck.x = x
      truck.speed = speed
      for (let i = 0; i < ticks; i++) {
        truck.distance += speed / 3.6 * 0.05
        stepFleet(fleet, truck.distance, truck.x, speed, 50)
        overtakes.observe(truck, fleet, false, 50)
        trackManeuvers(moves, score, truck, fleet, false, 50)
      }
    }
    drive(0.45, 36, 20)
    return { car, fleet, moves, score, gap, drive, overtakes }
  }

  it('lets the same vehicle get back ahead and pays only for the first safe return', () => {
    const { car, moves, score, gap, drive, overtakes } = run()
    for (let lap = 0; lap < 2; lap++) {
      if (lap) {
        drive(-0.5, 18, 240)
        expect(gap()).toBeCloseTo(30)
        drive(0.45, 36, 20)
      }
      drive(-0.5, 72, 120)
      expect(gap()).toBeCloseTo(-30)
      drive(0.45, 36, 20)
      expect(car.forcedBrake).toBe(false)
      expect(moves.stats.passes).toBe(1)
      expect(overtakes.total().overtakes).toBe(1)
      expect(score.points).toBe(25)
    }
  })

  it.each([164, 170, 174])('finishes a clean pass even when cleanup occurs after %i left-lane ticks', ticks => {
    const { car, fleet, score, gap, drive } = run()
    // 90 - 36 km/h opens 0.75 m per tick. The car starts 30 m ahead.
    // These returns straddle the 100 m cleanup during and before settlement.
    drive(-0.5, 90, ticks)
    expect(gap()).toBeCloseTo(30 - ticks * 0.75, 4)
    drive(0.45, 90, 9)
    expect(score.points).toBe(0)
    drive(0.45, 90, 1)
    expect(car.gone).toBe(true)
    expect(fleet).toHaveLength(0)
    expect(score.points).toBe(25)
    drive(0.45, 90, 40)
    expect(score.points).toBe(25)
  })

  it.each(['shoulder', 'oncoming', 'tight', 'forced'] as const)(
    'still disqualifies an unsafe return after the passed car retires (%s)', reason => {
      const { car, fleet, score, drive } = run()
      drive(-0.5, 90, 173)
      if (reason === 'forced') car.forcedBrake = true
      drive(-0.5, 90, 1)
      expect(fleet).toHaveLength(0)
      if (reason === 'tight' || reason === 'oncoming') {
        fleet.push({ ...car, id: -1, gone: false, distM: car.distM + 115,
          dir: reason === 'tight' ? 'same' : 'oncoming' })
      }
      drive(reason === 'shoulder' ? -1 : 0, 90, 1)
      fleet.length = 0
      drive(0.45, 90, 14)
      expect(score.points).toBe(0)
    },
  )

  it('makes a real follower brake on a cut-in and withholds the bonus after the gap recovers', () => {
    const { car, moves, score, gap, drive, overtakes } = run()
    drive(-0.5, 72, 70)
    expect(gap()).toBeCloseTo(-5)
    drive(0.45, 18, 4)
    expect(car.braking).toBe(true)
    expect(car.forcedBrake).toBe(true)
    expect(gap()).toBeLessThan(0)
    drive(0.45, 72, 80)
    expect(gap()).toBeLessThan(-30)
    expect(moves.stats.passes).toBe(0)
    expect(overtakes.total()).toMatchObject({ overtakes: 1, riskiest: { hazard: { kind: 'brake' } } })
    expect(score.points).toBe(0)
  })
})
