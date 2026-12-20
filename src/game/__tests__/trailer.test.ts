import { describe, expect, it } from 'vitest'
import { createVehicle, tickVehicle } from '../vehicle.ts'
import { advanceTrailer, trailerSettled } from '../trailer.ts'

function flick(sign: number, surface: 'ice' | 'asphalt', mass = 20, step = 10) {
  const v = createVehicle()
  v.gear = 5
  const snapshots = []
  for (let t = 0; t < 3000; t += step) {
    const dir = sign * (t < 650 ? 1 : t < 1450 ? -1 : 0)
    v.speed = 85
    tickVehicle(v, {
      steerLeft: dir < 0, steerRight: dir > 0, brake: false, throttle: t < 1450,
    }, surface, surface === 'ice' ? 0.25 : 1, 1, step, 0, 0, 0, mass)
    snapshots.push({ ...v })
  }
  return snapshots
}

describe('inertial trailer', () => {
  it.each(['ice', 'asphalt'] as const)('is deterministic and mirrors a lane change on %s', surface => {
    const right = flick(1, surface)
    const left = flick(-1, surface)
    expect(flick(1, surface)).toEqual(right)
    for (const [i, v] of right.entries()) {
      for (const key of ['trailerYaw', 'trailerYawRate', 'vx', 'x'] as const) {
        expect(v[key]).toBeCloseTo(-left[i]![key], 9)
      }
    }
    expect(right[64]!.trailerYaw).toBeGreaterThan(0.01)
    expect(right.some(v => v.trailerYaw > 0.01 && v.vx < 0)).toBe(true)
    expect(right.some(v => !trailerSettled(v))).toBe(true)
    expect(trailerSettled(right.at(-1)!)).toBe(true)
  })

  it('physically pulls the tractor after a sharp correction, more under load and at speed', () => {
    function tug(speed: number, mass: number, yaw: number) {
      const v = { ...createVehicle(), speed, trailerYaw: yaw, gear: 5 }
      for (let i = 0; i < 10; i++) {
        tickVehicle(v, { throttle: true, brake: false, steerLeft: false, steerRight: false },
          'ice', 0.25, 1, 16, 0, 0, 0, mass)
      }
      return v.x
    }
    expect(tug(90, 20, 0)).toBe(0)
    expect(tug(90, 20, 0.16)).toBeGreaterThan(0.005)
    expect(tug(90, 30, 0.16)).toBeGreaterThan(tug(90, 10, 0.16))
    expect(tug(90, 20, 0.16)).toBeGreaterThan(tug(40, 20, 0.16) * 2)
  })

  it('dissipates sway sooner with grip or a lifted throttle and responds to curvature', () => {
    function energy(grip: number, pulling: boolean, curve = 0) {
      const rig = { ...createVehicle(), speed: 80, trailerYaw: curve ? 0 : 0.16 }
      let total = 0
      for (let i = 0; i < 120; i++) {
        rig.vx = 0  // hold the tractor on line
        advanceTrailer(rig, grip, curve, 20, pulling, 0.01)
        if (i > 50) total += rig.trailerYaw ** 2 + (rig.trailerYawRate / 5) ** 2
      }
      return total
    }
    const ice = energy(0.25, true)
    expect(ice).toBeGreaterThan(energy(1, true) * 2)
    expect(ice).toBeGreaterThan(energy(0.25, false) * 2)
    expect(energy(1, true, 1.8)).toBeGreaterThan(0)
  })

  it('does not push a stopped truck or invent sway in a straight line', () => {
    const rig = { ...createVehicle(), trailerYaw: 0.12 }
    advanceTrailer(rig, 0.25, 2, 30, true, 0.05)
    expect(rig.vx).toBe(0)
    const straight = { ...createVehicle(), speed: 120 }
    for (let i = 0; i < 500; i++) advanceTrailer(straight, 0.25, 0, 30, true, 0.05)
    expect(straight.trailerYaw).toBe(0)
    expect(straight.trailerYawRate).toBe(0)
    expect(straight.vx).toBe(0)
  })

  it('stays close across the supported frame steps', () => {
    const fast = flick(1, 'ice', 30, 10)
    const slow = flick(1, 'ice', 30, 50)
    for (const [i, v] of slow.entries()) {
      const reference = fast[i * 5 + 4]!
      expect(Math.abs(v.x - reference.x)).toBeLessThan(0.06)
      expect(Math.abs(v.trailerYaw - reference.trailerYaw)).toBeLessThan(0.02)
    }
  })
})
