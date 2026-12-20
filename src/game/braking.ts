import { MAX_SPEED, type Surface } from '../config.ts'
import { safeSpeedKph, type RoadSampler } from './safespeed.ts'
import { applyRoadResistance } from './vehicle.ts'

/** Enough for 120 km/h on ice at 30 t plus the three-second preparation window. */
const HORIZON_M = 720
const STEP_M = 4
const PREPARE_S = 3

interface BrakePoint {
  surface: Surface
  /** Metres to the binding speed restriction. */
  distanceM: number
  targetKph: number
  /** Metres at the current speed before braking must begin. Zero if overdue. */
  untilBrakeM: number
}

export interface BrakeWarning extends BrakePoint {
  stage: 'prepare' | 'brake'
}

/** Integrate v² backwards through one road slice. Use deceleration at the
 * midpoint speed to include high-speed fade. In km/h the factor is 2 × 3.6. */
function entrySpeed(exit: number, metres: number, surface: Surface, massT: number): number {
  let entry = exit
  for (let i = 0; i < 2; i++) {
    const mid = Math.min(MAX_SPEED, (entry + exit) / 2)
    const decel = (mid - applyRoadResistance(mid, surface, massT, true, 0.016)) / 0.016
    entry = Math.sqrt(exit * exit + 7.2 * decel * metres)
  }
  return entry
}

/** Walk towards the truck from the horizon. Each slower stretch constrains
 * the entry speed of the stretch before it. This also handles a second,
 * tighter bend while the first is still in view. No player input is changed. */
export function brakePoint(at: number, speed: number, massT: number, road: RoadSampler): BrakePoint | null {
  if (speed <= 40) return null
  let allowed = speed
  let targetKph = 0
  let targetM = 0
  let surface: Surface = 'asphalt'
  let nearest: BrakePoint | null = null
  for (let d = Math.floor((at + HORIZON_M) / STEP_M) * STEP_M; ; d = Math.max(at, d - STEP_M)) {
    const here = road.surfaceAt(d)
    const safe = safeSpeedKph(road.curvatureAt(d), road.gripAt(d), here)
    const limit = Math.floor(safe / 5) * 5
    if (safe < speed && limit < allowed) {
      allowed = targetKph = limit
      surface = here
      targetM = d
    }
    if (d === at) {
      if (allowed < speed) return { surface, targetKph, distanceM: targetM - at, untilBrakeM: 0 }
      return nearest
    }
    if (allowed >= speed) continue
    const span = Math.min(STEP_M, d - at)
    const entry = entrySpeed(allowed, span, road.surfaceAt(d - span / 2), massT)
    if (entry >= speed) {
      const fraction = (speed - allowed) / (entry - allowed)
      nearest = { surface, targetKph, distanceM: targetM - at, untilBrakeM: d - at - span * fraction }
    }
    allowed = Math.min(speed, entry)
  }
}

export function brakeWarning(at: number, speed: number, massT: number, road: RoadSampler): BrakeWarning | null {
  const point = brakePoint(at, speed, massT, road)
  if (!point || point.untilBrakeM > speed / 3.6 * PREPARE_S) return null
  return { ...point, stage: point.untilBrakeM <= speed / 3.6 * 0.1 ? 'brake' : 'prepare' }
}
