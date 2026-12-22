/**
 * Delivery mission state: where the next drop-off is, and how long there is to
 * reach it.
 *
 * This used to live as three local variables inside the drive scene's closure,
 * which is precisely why the game shipped a mission nobody could finish. With
 * the rules sealed inside a scene there was nothing to unit-test, and the only
 * test that touched them — `completability.test.ts` — stopped at the first
 * delivery and so never saw the second leg ask for 15 to 25 km against a clock
 * that had just been reset to eight minutes.
 *
 * So the rules live here, as a plain deterministic state machine: no canvas, no
 * audio, no vehicle. The drive scene and the completability bot drive the same
 * one, which is the point — the bot cannot pass a mission the player would fail.
 */

import {
  LEG_DISTANCE_M, DELIVERY_TIME_CARRY_PCT,
  PLAN_SLACK, LEG_SLACK_STEP, LEG_SLACK_MAX_CUT,
} from '../config.ts'
import { planLeg, type LegPlanOptions, type RoadSampler } from './routeplan.ts'

/** Captured before the clock moves on. Never read a live timer to report a past leg. */
export interface LegResult {
  index: number
  distanceM: number
  elapsedMs: number
  carriedMs: number
  nextBudgetMs: number
  timeLeftMs: number
}

export interface MissionState {
  /** The identity of the road whose clock is being planned. */
  readonly seed: number
  /** Absolute world distance of the current drop-off (metres). */
  targetDist: number
  /** Absolute world distance the current leg started at (metres). */
  legStartDist: number
  /** Time left to reach `targetDist` (ms). Zero means the run is over. */
  timerMs: number
  /** How many deliveries have been completed. */
  deliveryCount: number
  legElapsedMs: number
  lastDelivery: LegResult | null
  /** What the current leg was granted, ms — shown on pickup so a veteran can
   *  read the route off the clock, which is the point of the whole thing. */
  lastBudgetMs: number
}

/**
 * Time allowed for the leg from `startM` to `endM`, given the road it crosses.
 *
 * It was `lengthM / MISSION_PACE_KMH` — proportional, which fixed the 0.8.1
 * discontinuity, but blind: every kilometre was priced the same whether it was
 * asphalt or ice. A competent run holds 42-46 km/h against a 37.5 km/h pace, so
 * the surplus compounded until the clock stopped meaning anything.
 *
 * Now the budget is read off *this* road — see `routeplan.ts`. The consequence
 * is deliberate and worth knowing before playing: a flat pace punishes being
 * slow, and a route-aware one punishes being **cautious**. Ice legs get calmer,
 * asphalt legs get tense.
 */
export function legBudgetMs(
  startM: number,
  endM: number,
  road: RoadSampler,
  opts: LegPlanOptions = {},
): number {
  return Math.round(planLeg(startM, endM, road, opts).budgetS * 1000)
}

/**
 * The slack leg number `legIndex` is planned with (0 is the first leg).
 *
 * Each delivery takes {@link LEG_SLACK_STEP} off, until {@link LEG_SLACK_MAX_CUT}
 * is used up. Written as a cut rather than as a floor so that lowering
 * `PLAN_SLACK` can never make a later leg *easier* than the first.
 */
export function legSlack(legIndex: number): number {
  const cut = Math.min(LEG_SLACK_MAX_CUT, LEG_SLACK_STEP * Math.max(0, legIndex))
  return PLAN_SLACK - cut
}

/**
 * The road is injected rather than imported so this module stays pure and the
 * planner can be tested over a road that does not exist. It also keeps the
 * dependency pointing one way: the mission asks the road questions, never the
 * other way round.
 */
export function createMission(seed: number, road: RoadSampler): MissionState {
  const budgetMs = legBudgetMs(0, LEG_DISTANCE_M, road, { firstLeg: true })
  return {
    seed,
    targetDist: LEG_DISTANCE_M,
    legStartDist: 0,
    timerMs: budgetMs,
    deliveryCount: 0,
    lastBudgetMs: budgetMs,
    legElapsedMs: 0,
    lastDelivery: null,
  }
}

/** Count the clock down. Never goes below zero. */
export function tickMission(m: MissionState, dtMs: number): void {
  m.legElapsedMs += dtMs
  m.timerMs = Math.max(0, m.timerMs - dtMs)
}

/** True once the clock has run out — the timeout game-over condition. */
export function isMissionExpired(m: MissionState): boolean {
  return m.timerMs <= 0
}

/**
 * Advance the mission if the truck has reached the drop-off. Returns true on
 * the frame a delivery lands, so the caller can pay out fuel, score and noise.
 *
 * Unused time carries over at `DELIVERY_TIME_CARRY_PCT` rather than being
 * discarded: the timer used to be *reset* to a full budget on delivery, which
 * read to the player as gaining a couple of minutes when it was really the
 * clock jumping backwards.
 */
export function deliverIfArrived(m: MissionState, distanceM: number, road: RoadSampler): boolean {
  if (distanceM < m.targetDist || isMissionExpired(m)) return false

  m.deliveryCount++
  const carried = m.timerMs * DELIVERY_TIME_CARRY_PCT
  m.legStartDist = m.targetDist
  m.targetDist = (m.deliveryCount + 1) * LEG_DISTANCE_M
  // Planned once, here, and never again: the road ahead does not change under
  // the player, so a per-frame recomputation would be the same answer at a cost.
  // Each leg is planned a little tighter than the one before (`legSlack`).
  m.lastBudgetMs = legBudgetMs(m.legStartDist, m.targetDist, road, { slack: legSlack(m.deliveryCount) })
  m.timerMs = carried + m.lastBudgetMs
  m.lastDelivery = {
    index: m.deliveryCount, distanceM: m.legStartDist, elapsedMs: m.legElapsedMs,
    carriedMs: carried, nextBudgetMs: m.lastBudgetMs, timeLeftMs: m.timerMs,
  }
  m.legElapsedMs = 0
  return true
}

/** Add time to the clock — canisters pay in seconds as well as in fuel. */
export function addMissionTime(m: MissionState, ms: number): void {
  m.timerMs += ms
}

/** Metres still to drive on the current leg (never negative). */
export function remainingM(m: MissionState, distanceM: number): number {
  return Math.max(0, m.targetDist - distanceM)
}
