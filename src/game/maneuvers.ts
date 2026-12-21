import {
  FOLLOW_BONUS, PASS_BONUS, FOLLOW_DISTANCE_M, FOLLOW_MATCH_KPH, TRAFFIC_MIN_FOLLOW_GAP_M,
} from '../config.ts'
import { addScoreBonus, type ScoreState } from './score.ts'
import { trailerSettled, type Rig } from './trailer.ts'
import type { DrivenVehicle } from './traffic.ts'

export type Maneuver = 'follow' | 'pass'
export interface ManeuverStats {
  follows: number
  passes: number
  best: Maneuver | null
}

type Tractor = Rig & { distance: number; x: number }
export type RoadUser = Pick<DrivenVehicle, 'id' | 'dir' | 'speed' | 'distM' | 'forcedBrake' | 'gone'>

interface Attempt {
  leader: RoadUser
  phase: 'behind' | 'outside' | 'ahead' | 'return'
  followingFrom: number | null
  stableMs: number
}

export interface ManeuverTracker {
  stats: ManeuverStats
  spent: Set<number>
  active: Attempt | null
  followingM: number
}

export function createManeuvers(): ManeuverTracker {
  return {
    stats: { follows: 0, passes: 0, best: null },
    spent: new Set(), active: null, followingM: 0,
  }
}

function award(m: ManeuverTracker, score: ScoreState, kind: Maneuver): Maneuver {
  m.spent.add(m.active!.leader.id)
  m.active = null
  m.followingM = 0
  if (kind === 'pass') m.stats.passes++
  else m.stats.follows++
  if (!m.stats.best || kind === 'pass') m.stats.best = kind
  addScoreBonus(score, kind === 'pass' ? PASS_BONUS : FOLLOW_BONUS)
  return kind
}

/** Distance required on each side when returning to the right lane. */
export function mergeClearanceM(followerKph: number): number {
  return Math.max(TRAFFIC_MIN_FOLLOW_GAP_M, 2 * (followerKph / 3.6))
}

/** Track one leader from behind. A legal pass must cross it in the left lane
 * and leave both neighbours a gap before crossing back. All gaps are metres,
 * all headways are measured using the following vehicle's speed. */
export function trackManeuvers(
  m: ManeuverTracker, score: ScoreState, v: Tractor, traffic: readonly RoadUser[],
  offroad: boolean, dtMs: number,
): Maneuver | null {
  const right = v.x >= 0.18 && v.x <= 0.82
  const shoulder = offroad || Math.abs(v.x) > 0.82
  const mps = v.speed / 3.6
  let nearest: RoadUser | undefined
  let tracked: RoadUser | undefined
  let conflict = false
  let mergeClear = true
  for (const other of traffic) {
    const gap = other.distM - v.distance
    if (other.dir === 'oncoming') {
      if (gap >= -5 && gap < 2 * (mps + other.speed / 3.6)) conflict = true
      continue
    }
    if (other.id === m.active?.leader.id) tracked = other
    if (gap > 0 && (!nearest || other.distM < nearest.distM)) nearest = other
    const safeGap = mergeClearanceM(gap > 0 ? v.speed : other.speed)
    if (Math.abs(gap) < safeGap) mergeClear = false
  }

  // A passed car may retire 100 m behind us before the trailer settles.
  // Its last position is safely behind the truck. Keep the identity and
  // final brake state, while evaluating the return against live neighbours.
  if (!tracked && m.active?.leader.gone &&
    (m.active.phase === 'ahead' || m.active.phase === 'return')) {
    tracked = m.active.leader
  }
  m.followingM = 0
  if (!tracked || (m.active?.phase === 'behind' && nearest !== tracked)) {
    m.active = null
    if (!right || !nearest || m.spent.has(nearest.id) || nearest.forcedBrake) return null
    tracked = nearest
    m.active = { leader: tracked, phase: 'behind', followingFrom: null, stableMs: 0 }
  }
  const attempt = m.active!
  attempt.leader = tracked
  const gap = tracked.distM - v.distance
  if (tracked.forcedBrake || shoulder || (!right && conflict)) {
    // Declining the detour before a manoeuvre is free. Once committed, an
    // unsafe pass cannot become clean just by waiting for the gap to grow.
    if (attempt.phase !== 'behind' || tracked.forcedBrake) m.spent.add(tracked.id)
    m.active = null
    return null
  }

  if (attempt.phase === 'behind') {
    const safe = right && mps > 0 && gap >= 2 * mps && gap <= 4 * mps
      && Math.abs(v.speed - tracked.speed) <= FOLLOW_MATCH_KPH && trailerSettled(v)
    if (safe) {
      attempt.followingFrom ??= v.distance
      m.followingM = v.distance - attempt.followingFrom
      if (m.followingM >= FOLLOW_DISTANCE_M) return award(m, score, 'follow')
    } else {
      attempt.followingFrom = null
    }
    if (v.x <= -0.18 && gap >= TRAFFIC_MIN_FOLLOW_GAP_M) attempt.phase = 'outside'
    return null
  }
  if (attempt.phase === 'outside') {
    if (v.x > -0.18) m.active = null
    else if (gap <= 0) attempt.phase = 'ahead'
    return null
  }
  if (gap >= 0) {
    m.active = null
    return null
  }
  if (attempt.phase === 'ahead' && v.x < -0.18) return null
  if (!mergeClear || v.x < -0.18) {
    m.spent.add(tracked.id)
    m.active = null
    return null
  }
  attempt.phase = 'return'
  const settled = right && trailerSettled(v) && Math.abs(v.vx) < 0.25
  attempt.stableMs = settled ? attempt.stableMs + dtMs : 0
  if (attempt.stableMs >= 500) return award(m, score, 'pass')
  return null
}
