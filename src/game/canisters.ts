import {
  CANISTERS_PER_LEG, CANISTER_WINDOW_M, LEG_DISTANCE_M, DELIVERY_FUEL_REFILL,
  CANISTER_FUEL, CANISTER_PICKUP_RADIUS, CANISTER_PICKUP_DEPTH_M,
  FUEL_BASE_PER_KM, FUEL_SPEED_PER_KM_KPH, SURFACE_FUEL_MULT,
} from '../config.ts'
import { getCurvatureAt, getGripAt, getSurfaceAt } from './road.ts'
import type { RoadSampler } from './safespeed.ts'

export interface Canister {
  /** Absolute road distance (m), then lateral position (±1 is the road edge). */
  distM: number
  x: number
  risky: boolean
  collected: boolean
}

function hash(n: number): number {
  let x = (n + 0x9E3779B9) | 0
  x = Math.imul(x ^ (x >>> 16), 0x85EBCA6B)
  x = Math.imul(x ^ (x >>> 13), 0xC2B2AE35)
  return ((x ^ (x >>> 16)) >>> 0) / 0x100000000
}

const route: RoadSampler = {
  surfaceAt: getSurfaceAt, gripAt: getGripAt, curvatureAt: getCurvatureAt,
}

// Even starting with only the depot refill, driving 40 on the costliest
// surface must reach the next ordinary stop after declining the detour.
const reservePerM = (FUEL_BASE_PER_KM + 40 * FUEL_SPEED_PER_KM_KPH
  * Math.max(...Object.values(SURFACE_FUEL_MULT))) / 1000

function canSkip(stops: Canister[], skip: number, startM: number): boolean {
  let fuel = DELIVERY_FUEL_REFILL
  let last = startM
  for (const [i, stop] of stops.entries()) {
    if (i === skip) continue
    fuel -= (stop.distM - last) * reservePerM
    if (fuel <= 0) return false
    fuel = Math.min(1, fuel + CANISTER_FUEL)
    last = stop.distM
  }
  return fuel > (startM + LEG_DISTANCE_M - last) * reservePerM
}

/** Plan a leg by index, independent of how far the renderer looked ahead. */
export function planCanisters(seed: number, leg: number, road: RoadSampler): Canister[] {
  const start = leg * LEG_DISTANCE_M
  const key = seed + leg * 997
  const stops: Canister[] = []
  for (let slot = 0; slot < CANISTERS_PER_LEG; slot++) {
    const mark = start + (slot + 1) * LEG_DISTANCE_M / (CANISTERS_PER_LEG + 1)
    const roll = key + slot * 67
    let best = Infinity
    let distM = mark
    // Prefer a stable approach and exit. On an uninterrupted bend the
    // winning position is still inside this slot's own ±120 m window.
    for (let step = -3; step <= 3; step++) {
      const d = mark + step * CANISTER_WINDOW_M / 3
      let difficulty = hash(roll + step) * 0.35
      for (const at of [d - 50, d, d + 20]) {
        difficulty += Math.abs(road.curvatureAt(at)) + 1 - road.gripAt(at)
        if (road.surfaceAt(at) === 'ice') difficulty += 0.5
      }
      if (difficulty < best) {
        best = difficulty
        distM = d
      }
    }
    const spread = best > 1.5 ? 0.09 : 0.21
    stops.push({ distM, x: 0.45 + (hash(roll + 17) * 2 - 1) * spread, risky: false, collected: false })
  }

  const optional = stops.filter((_, i) => canSkip(stops, i, start))
  const detour = optional[Math.floor(hash(key + 377) * optional.length)]!
  detour.risky = true
  // A shoulder or a trip across the centre line. Keep the opposite-lane
  // option off blind bends, where no player could judge the oncoming gap.
  const exposed = Math.abs(road.curvatureAt(detour.distM)) > 0.6 || road.gripAt(detour.distM) < 0.6
  detour.x = exposed || hash(key + 398) < 0.5 ? 0.94 : -0.62
  return stops
}

let stream = 0
const legs = new Map<number, Canister[]>()

export function resetCanisters(seed: number): void {
  stream = seed
  legs.clear()
}

function stopsFor(leg: number): Canister[] {
  let stops = legs.get(leg)
  if (!stops) {
    stops = planCanisters(stream, leg, route)
    legs.set(leg, stops)
  }
  return stops
}

/** Pickups are one-shot and only after crossing the mark. There are no
 * canisters in the first or last 15 m, so a pickup never straddles a leg. */
export function checkCanisterPickup(truckDist: number, truckX: number): number {
  const leg = Math.floor(truckDist / LEG_DISTANCE_M)
  if (leg > 0) legs.delete(leg - 1)
  for (const can of stopsFor(leg)) {
    const behind = truckDist - can.distM
    if (can.collected || behind < 0 || behind > CANISTER_PICKUP_DEPTH_M) continue
    if (Math.abs(can.x - truckX) < CANISTER_PICKUP_RADIUS) {
      can.collected = true
      return CANISTER_FUEL
    }
  }
  return 0
}

export function getVisibleCanisters(cameraDist: number, visibleRange: number): readonly Canister[] {
  const far = cameraDist + visibleRange
  const result: Canister[] = []
  for (let leg = Math.max(0, Math.floor(cameraDist / LEG_DISTANCE_M)); leg * LEG_DISTANCE_M <= far; leg++) {
    for (const can of stopsFor(leg)) {
      if (!can.collected && can.distM >= cameraDist - CANISTER_PICKUP_DEPTH_M && can.distM <= far) result.push(can)
    }
  }
  return result
}
