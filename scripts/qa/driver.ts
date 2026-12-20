/** Test driver. It can only issue the same keyboard events as a player. */
import { isHeld } from 'zx-kit'
import { CLUTCH_MATCH_TOLERANCE, GEARS, GEAR_COUNT, PERSPECTIVE_K, TRAFFIC_VIEW_DISTANCE_M } from '../../src/config.ts'
import { getVisibleCanisters } from '../../src/game/canisters.ts'
import { getCurvatureAt, getGripAt, getSurfaceAt, accelFor } from '../../src/game/road.ts'
import { safeSpeedKph } from '../../src/game/safespeed.ts'
import { getVisibleTraffic, stepFleet, type DrivenVehicle } from '../../src/game/traffic.ts'
import { tickVehicle, type Vehicle, type VehicleInput } from '../../src/game/vehicle.ts'

export const STEP_MS = 50
const road = { gripAt: getGripAt, surfaceAt: getSurfaceAt, curvatureAt: getCurvatureAt }

export function hold(key: string, value: boolean): void {
  if (isHeld(key) === value) return
  window.dispatchEvent(new KeyboardEvent(value ? 'keydown' : 'keyup', { key }))
}

function controls(v: Readonly<Vehicle>, aimX: number, target: number): VehicleInput {
  const lag = 0.25 + 0.25 * (1 - getGripAt(v.distance))
  const projectedX = v.x + v.vx * Math.max(lag, Math.abs(v.vx) * lag)
  const rpm = v.speed / GEARS[v.gear - 1]!.to
  const shiftUp = !v.clutchIn && v.speed < target && rpm > 0.9 && v.gear < GEAR_COUNT
  const shiftDown = !v.clutchIn && v.gear > 1 && rpm < 0.42
  const slip = v.engineRpm - rpm
  const clutch = shiftUp || shiftDown || (v.clutchIn && Math.abs(slip) > 0.7 * CLUTCH_MATCH_TOLERANCE)
  return {
    steerLeft: projectedX > aimX + 0.025 && v.vx > -1.05,
    steerRight: projectedX < aimX - 0.025 && v.vx < 1.05,
    shiftUp, shiftDown, clutch,
    throttle: clutch ? v.clutchIn && slip < 0 : v.speed < target,
    brake: !clutch && v.speed > target + 1.5,
  }
}

function issue(input: VehicleInput): void {
  hold('ArrowLeft', input.steerLeft)
  hold('ArrowRight', input.steerRight)
  hold('Shift', !!input.clutch)
  hold('d', !!input.shiftUp)
  hold('a', !!input.shiftDown)
  hold('ArrowUp', input.throttle)
  hold('ArrowDown', input.brake)
}

function nextCar(v: Readonly<Vehicle>, traffic: readonly DrivenVehicle[]): DrivenVehicle | undefined {
  let leader
  for (const other of traffic) {
    if (other.dir !== 'same' || other.distM <= v.distance) continue
    if (!leader || other.distM < leader.distM) leader = other
  }
  return leader
}

function followSpeed(v: Readonly<Vehicle>, leader?: DrivenVehicle): number {
  if (!leader) return Infinity
  const desired = Math.max(10, leader.speed / 3.6 * 2.8)
  const room = leader.distM - v.distance - desired
  return leader.speed + Math.min(room * 0.9, Math.sqrt(7.2 * 4 * Math.max(0, room)))
}

function aimLeft(v: Readonly<Vehicle>): number {
  return Math.min(-0.54, -0.5 + 0.22 * getCurvatureAt(v.distance + v.speed / 3.6))
}

function aimRight(v: Readonly<Vehicle>, traffic: readonly DrivenVehicle[]): number {
  const stop = getVisibleCanisters(v.distance, PERSPECTIVE_K)[0]
  let aim = stop && !stop.risky ? stop.x : 0.45
  for (const other of traffic) {
    if (other.dir !== 'oncoming') continue
    const seconds = (other.distM - v.distance) * 3.6 / (other.speed + v.speed)
    if (seconds < 5) {
      const curve = getCurvatureAt(v.distance + Math.max(0, seconds) * v.speed / 3.6)
      aim = Math.max(aim, 0.53 + 0.22 * curve)
    }
  }
  return aim
}

export function createDriver() {
  const oncoming = new Set<number>()
  const buses = new Set<number>()
  const speeds = new Map<number, number>()
  let passing: number | undefined
  let passFrames = 0
  let checkIn = 0

  function pace(at: number): number {
    const start = Math.floor(at / 5) * 5
    let target = speeds.get(start)
    if (target !== undefined) return target
    target = 100
    for (let d = 0; d <= 200; d += 10) {
      const m = start + d
      const surface = getSurfaceAt(m)
      const margin = surface === 'asphalt' || surface === 'ice' ? 0.84 : 0.98
      const limit = margin * safeSpeedKph(getCurvatureAt(m), getGripAt(m), surface)
      target = Math.min(target, Math.sqrt(limit * limit + 7.2 * 2.5 * d))
    }
    speeds.set(start, target)
    return target
  }

  /** Look for a single exit before pulling out. Forecast only the cars in
   * sight. Reassess the gap on the road if an oncoming car appears later. */
  function passingWindow(start: Readonly<Vehicle>, cars: readonly DrivenVehicle[]): number {
    const v = { ...start }
    const group = cars.filter(c => c.distM > v.distance).map(c => ({ ...c }))
    if (group.some(c => c.dir === 'oncoming' && c.distM - v.distance < 7 * (c.speed + v.speed) / 3.6)) return 0
    const stop = getVisibleCanisters(start.distance, PERSPECTIVE_K).find(c => !c.risky)
    for (let frame = 1; frame * STEP_MS <= 11_000; frame++) {
      const surface = getSurfaceAt(v.distance)
      const input = controls(v, aimLeft(v), pace(v.distance))
      tickVehicle(v, input, surface, getGripAt(v.distance), accelFor(surface), STEP_MS, getCurvatureAt(v.distance))
      stepFleet(group, v.distance, v.x, v.speed, STEP_MS, road)
      if (Math.abs(v.x) > 1 || (getGripAt(v.distance) < 0.32 && Math.abs(getCurvatureAt(v.distance)) > 1.2)) return 0
      if (stop && v.distance + v.speed / 3.6 * 3 > stop.distM) return 0
      let passed = false
      let space = true
      for (const other of group) {
        const gap = other.distM - v.distance
        if (other.dir === 'oncoming') {
          if (gap < 4.5 * (v.speed + other.speed) / 3.6) return 0
        } else if (gap <= 0) {
          passed = true
          if (-gap < Math.max(7, 2 * other.speed / 3.6 - Math.max(0, v.speed - other.speed) / 3.6)) space = false
        } else {
          if (gap < 6 && v.x > -0.48) return 0
          if (gap < Math.max(12, 2.1 * v.speed / 3.6) || gap < 12 + Math.max(0, v.speed - other.speed) ** 2 / 28.8) space = false
        }
      }
      if (passed && space) return frame
      // An entire queue won't fit in one pass. Wait for room between cars.
      if (passed && group.some(c => c.dir === 'same' && v.distance - c.distM > 14)) return 0
    }
    return 0
  }

  return {
    oncoming, buses,
    drive(v: Readonly<Vehicle>) {
      const cars = getVisibleTraffic(v.distance, TRAFFIC_VIEW_DISTANCE_M)
      for (const c of cars) {
        if (c.dir === 'oncoming') oncoming.add(c.id)
        else if (c.type === 'bus' && c.braking) buses.add(c.id)
      }
      const leader = nextCar(v, cars)
      const target = pace(v.distance)
      if (--checkIn <= 0 && !passFrames && leader && v.x > 0.25 && target > leader.speed + 6
        && leader.distM - v.distance < Math.max(55, 22 + 1.65 * (v.speed - leader.speed))) {
        checkIn = 15
        passFrames = passingWindow(v, cars)
        passing = leader.id
      }

      // A new pair of headlights can appear mid-pass. Allow four seconds
      // to move back, and abort only if we can slow down behind the leader.
      const needS = passFrames * STEP_MS / 1000 + 4
      if (passFrames && leader && cars.some(c => c.dir === 'oncoming' && c.distM >= v.distance
        && c.distM - v.distance < (c.speed + v.speed + 3) / 3.6 * needS)) {
        const decel = getSurfaceAt(v.distance) === 'ice' ? 4 : 6
        const safe = 8 + Math.max(0, v.speed - leader.speed) ** 2 / (7.2 * decel)
        if (leader.distM - v.distance > safe) {
          passFrames = 0
          checkIn = 40
        }
      }

      // As soon as we're past, match the next car's actual pace. A queue
      // just outside the original view can have slowed it in the meantime.
      const outside = passFrames > 0
      const speed = outside && leader?.id === passing ? target : Math.min(target, followSpeed(v, leader))
      hold('Enter', v.stalled)
      issue(controls(v, outside ? aimLeft(v) : aimRight(v, cars), speed))
      if (outside) passFrames--
    },
  }
}
