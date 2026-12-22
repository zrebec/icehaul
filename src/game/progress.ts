import { CANISTER_TIME_BONUS_S, DELIVERY_FUEL_REFILL, DELIVERY_SCORE } from '../config.ts'
import { addMissionTime, createMission, deliverIfArrived, tickMission, type MissionState, type LegResult } from './mission.ts'
import { accrueScore, addScoreBonus, createScore, type ScoreState } from './score.ts'
import type { RoadSampler } from './safespeed.ts'
import type { Vehicle } from './vehicle.ts'

export interface DeliveryReceipt extends LegResult {
  points: number
  canisters: number
  /** Fractions of tank actually added and available at departure. */
  fuelAdded: number
  tank: number
}

export interface Progress {
  mission: MissionState
  score: ScoreState
  canisters: number
  legStartPoints: number
  legStartCans: number
}

export function createProgress(seed: number, road: RoadSampler): Progress {
  return {
    mission: createMission(seed, road), score: createScore(),
    canisters: 0, legStartPoints: 0, legStartCans: 0,
  }
}

/** Settle a surviving tick once, after collision checks and before any scene change. */
export function advanceProgress(
  p: Progress, v: Pick<Vehicle, 'distance' | 'fuel'>, road: RoadSampler, dtMs: number, pickup: number,
): DeliveryReceipt | null {
  const { mission, score } = p
  if (pickup > 0) {
    p.canisters++
    v.fuel = Math.min(1, v.fuel + pickup)
    addMissionTime(mission, CANISTER_TIME_BONUS_S * 1000)
  }
  accrueScore(score, v.distance, road.surfaceAt)
  tickMission(mission, dtMs)
  if (!deliverIfArrived(mission, v.distance, road)) return null

  addScoreBonus(score, DELIVERY_SCORE)
  const before = v.fuel
  v.fuel = Math.min(1, before + DELIVERY_FUEL_REFILL)
  const receipt: DeliveryReceipt = {
    ...mission.lastDelivery!,
    canisters: p.canisters - p.legStartCans, points: score.points - p.legStartPoints,
    fuelAdded: v.fuel - before, tank: v.fuel,
  }
  p.legStartCans = p.canisters
  p.legStartPoints = score.points
  return receipt
}
