import { mergeClearanceM } from './maneuvers.ts'
import { trafficClosingPerFrame } from './collisionSweep.ts'
import type { DrivenVehicle, VehicleType } from './traffic.ts'
import type { Vehicle } from './vehicle.ts'

export type PassVehicle = Pick<DrivenVehicle, 'id' | 'dir' | 'distM' | 'speed' | 'type' | 'forcedBrake'>
type Truck = Pick<Vehicle, 'distance' | 'speed' | 'x'>

type Hazard =
  | { kind: 'brake' | 'shoulder' | 'open' }
  | { kind: 'oncoming'; seconds: number }
  | { kind: 'ahead' | 'behind'; metres: number; safeM: number }

export interface Overtake {
  distanceM: number
  type: VehicleType
  hazard: Hazard
}

/** Compare time and distance as fractions of the clean-pass clearance.
 * A forced emergency stop always wins. Shoulder use breaks a safe tie. */
function margin(h: Hazard): number {
  switch (h.kind) {
    case 'brake': return -1
    case 'shoulder': return 1
    case 'open': return Infinity
    case 'oncoming': return h.seconds / 2
    case 'ahead':
    case 'behind': return h.metres / h.safeM
  }
}

function riskier(hazard: Hazard, old: Overtake | null): boolean {
  if (!old) return true
  const difference = margin(hazard) - margin(old.hazard)
  return difference < 0 || (difference === 0 && hazard.kind === 'shoulder' && old.hazard.kind !== 'shoulder')
}

export function passGrade(pass: Overtake): 'DANGER' | 'TIGHT' | 'CLEAR' {
  const ratio = margin(pass.hazard)
  if (ratio < 0.5) return 'DANGER'
  if (ratio < 1 || pass.hazard.kind === 'shoulder') return 'TIGHT'
  return 'CLEAR'
}

interface Crossing {
  id: number
  type: VehicleType
  distanceM: number
  thisLeg: boolean
  forcedBefore: boolean
  mergedMs: number | null
}

/** Independent of scoring. A car already followed for a bonus can still be
 * overtaken. Count each identity once, but assess every time we go past. */
export function createOvertakeLog() {
  const passed = new Set<number>()
  let atDepot = 0
  let leg: Overtake | null = null
  let run: Overtake | null = null
  let current: Crossing | null = null
  let oncomingS = Infinity
  let shoulder = false

  function note(pass: Crossing, hazard: Hazard) {
    const worstInRun = riskier(hazard, run)
    const worstOnLeg = pass.thisLeg && riskier(hazard, leg)
    if (!worstInRun && !worstOnLeg) return
    const record = { distanceM: pass.distanceM, type: pass.type, hazard }
    if (worstInRun) run = record
    if (worstOnLeg) leg = record
  }

  function observe(truck: Truck, traffic: readonly PassVehicle[], offroad: boolean, dtMs: number): void {
    const { x, speed, distance } = truck
    const exposed = x < 0.18
    shoulder ||= offroad || Math.abs(x) > 0.82
    if (x < -0.18 && current?.mergedMs != null) current = null
    for (const other of traffic) {
      const gap = other.distM - distance
      if (other.dir === 'oncoming') {
        if (exposed && speed + other.speed > 0 &&
          gap + trafficClosingPerFrame(speed, other.speed, true, dtMs) >= 0) {
          oncomingS = Math.min(oncomingS, Math.max(0, gap) * 3.6 / (speed + other.speed))
        }
        continue
      }
      // Both positions have just been integrated at their final speeds.
      // Vehicles already behind, including a follower, never count.
      if (gap > 0 || gap + trafficClosingPerFrame(speed, other.speed, false, dtMs) <= 0) continue
      passed.add(other.id)
      current = {
        id: other.id, type: other.type, distanceM: distance,
        thisLeg: true, forcedBefore: other.forcedBrake, mergedMs: null,
      }
      note(current, { kind: 'open' })
    }
    if (current) {
      if (oncomingS < Infinity) note(current, { kind: 'oncoming', seconds: oncomingS })
      if (shoulder) note(current, { kind: 'shoulder' })
      if (x >= -0.18) {
        for (const other of traffic) {
          if (other.dir !== 'same') continue
          if (other.id === current.id && other.forcedBrake && !current.forcedBefore) {
            note(current, { kind: 'brake' })
          }
          // Measure space once at lane entry, before a follower can back
          // off. Keep watching for forced braking as the trailer comes over.
          if (current.mergedMs !== null) continue
          const gap = other.distM - distance
          const safeM = mergeClearanceM(gap > 0 ? speed : other.speed)
          note(current, { kind: gap > 0 ? 'ahead' : 'behind', metres: Math.abs(gap), safeM })
        }
        current.mergedMs = (current.mergedMs ?? 0) + dtMs
        if (!exposed && current.mergedMs >= 500) current = null
      }
    }
    if (!exposed) {
      oncomingS = Infinity
      shoulder = false
    }
  }

  return {
    observe,
    total: () => ({ overtakes: passed.size, riskiest: run }),
    finishLeg() {
      const stats = { overtakes: passed.size - atDepot, riskiest: leg }
      atDepot = passed.size
      leg = null
      if (current) current.thisLeg = false
      return stats
    },
  }
}
