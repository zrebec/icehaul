import { describe, expect, it } from 'vitest'
import { createVehicle, tickVehicle } from '../vehicle.ts'
import { brakePoint, brakeWarning } from '../braking.ts'
import { SURFACE_GRIP, type Surface } from '../../config.ts'
import type { RoadSampler } from '../safespeed.ts'

const bend = (at: number, approach: (d: number) => Surface, turn = 2): RoadSampler => ({
  surfaceAt: d => d < at ? approach(d) : 'ice',
  gripAt: d => SURFACE_GRIP[d < at ? approach(d) : 'ice'],
  curvatureAt: d => d < at ? 0 : turn,
})

/** Compare the predictor with real brake ticks, including tracks that change under the truck. */
function driveBrake(road: RoadSampler, speed: number, from: number, mass: number) {
  const v = { ...createVehicle(), distance: from, speed, gear: 5 }
  while (v.speed > 40) {
    tickVehicle(v, { throttle: false, brake: true, steerLeft: false, steerRight: false },
      road.surfaceAt(v.distance), road.gripAt(v.distance), 1, 16, road.curvatureAt(v.distance), 0, 0, mass)
  }
  return v.distance
}

describe('braking point', () => {
  it.each([
    ['asphalt', 10, 32], ['asphalt', 20, 64], ['asphalt', 30, 95],
    ['ice', 10, 81], ['ice', 20, 158], ['ice', 30, 232],
  ] as const)('uses the real 90 to 40 distance on %s at %i t', (surface, mass, expected) => {
    const road = bend(400, () => surface)
    const actual = driveBrake(road, 90, 0, mass)
    expect(Math.abs(actual - expected)).toBeLessThan(1.5)
    const point = brakePoint(0, 90, mass, road)!
    expect(point).toMatchObject({ surface: 'ice', distanceM: 400, targetKph: 40 })
    expect(Math.abs(point.untilBrakeM - (400 - actual))).toBeLessThan(1.5)
  })

  it('uses the grip and drag under each part of the stop', () => {
    const road = bend(400, d => d < 320 ? 'asphalt' : 'ice', -2)
    const point = brakePoint(0, 90, 20, road)!
    expect(point.untilBrakeM).toBeGreaterThan(400 - 158)
    expect(point.untilBrakeM).toBeLessThan(400 - 64)
    expect(Math.abs(driveBrake(road, 90, point.untilBrakeM, 20) - 400)).toBeLessThan(1.5)
  })

  it('gives a heavy truck enough warning even at 120 km/h on ice', () => {
    const road = bend(640, () => 'ice')
    // A flat sheet of ice itself has a safe speed cap, so use a straight
    // high-grip approach to isolate the fade at the top end.
    road.gripAt = d => d < 640 ? 1 : 0.25
    const point = brakePoint(0, 120, 30, road)!
    expect(point.untilBrakeM).toBeGreaterThan(0)
    expect(Math.abs(driveBrake(road, 120, point.untilBrakeM, 30) - 640)).toBeLessThan(2)
  })

  it('warns only when needed and turns red at the braking point', () => {
    const road = bend(400, () => 'asphalt')
    expect(brakeWarning(0, 90, 20, road)).toBeNull()
    expect(brakeWarning(300, 90, 20, road)?.stage).toBe('prepare')
    expect(brakeWarning(338, 90, 20, road)?.stage).toBe('brake')
    expect(brakeWarning(401, 90, 20, road)?.stage).toBe('brake')
    expect(brakeWarning(398, 40, 30, road)).toBeNull()
    expect(brakeWarning(395, 65, 20, bend(400, () => 'asphalt', 0))).toBeNull()
  })

  it('also detects the effective speed limit of a straight mud section', () => {
    const road: RoadSampler = {
      surfaceAt: d => d < 80 ? 'asphalt' : 'mud', gripAt: () => 1, curvatureAt: () => 0,
    }
    expect(brakeWarning(0, 90, 20, road)).toMatchObject({ surface: 'mud', targetKph: 40, distanceM: 80 })
  })
})
