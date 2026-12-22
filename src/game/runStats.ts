import type { Stamp } from './stamps.ts'
import type { ManeuverStats } from './maneuvers.ts'
import type { DeliveryReceipt } from './progress.ts'
import { createOvertakeLog, type Overtake } from './overtakes.ts'

export interface DrivingStats {
  topKph: number
  /** Actual tank fractions debited by the physics, before any top-up. */
  fuelUsed: number
  overtakes: number
  riskiest: Overtake | null
}

export interface DeliveryReport extends DeliveryReceipt {
  driving: DrivingStats
  maneuvers: ManeuverStats
  run: RunStats
}

/** Snapshot at a delivery or the end of the run. */
export interface RunStats {
  /** Metres actually driven. */
  distance: number
  /** Driving time only — `drive.ts` does not accumulate while waiting, paused
   *  or crashing, and never resets it on a delivery. So it is the whole run. */
  elapsedMs: number
  /** Fuel canisters picked up across the whole run. */
  canisters: number
  deliveries: number
  driving: DrivingStats
  maneuvers: ManeuverStats
  score: number
  stamps: Stamp[]
  /**
   * Which route this was. Carried here rather than read from the URL on the
   * results screen: the URL is not guaranteed to exist — it will not at all if
   * this ever ships as an app — and a run has to be able to name itself.
   */
  seed: number
}

export interface RunSummary extends RunStats {
  reason: 'fuel' | 'offroad' | 'timeout' | 'crash' | 'quit'
}

/**
 * Record the tick that crossed the line (or hit something) before anything
 * refills the tank. Keep snapshots independent of the next five kilometres.
 */
export function createTripMeter() {
  let topKph = 0
  let fuelUsed = 0
  let previous: RunStats | undefined
  const traffic = createOvertakeLog()
  return {
    observe: traffic.observe,
    move(speed: number, before: number, after: number) {
      topKph = Math.max(topKph, speed)
      fuelUsed += Math.max(0, before - after)
    },
    total(): DrivingStats {
      return {
        ...traffic.total(),
        topKph: Math.max(previous?.driving.topKph ?? 0, topKph),
        fuelUsed: (previous?.driving.fuelUsed ?? 0) + fuelUsed,
      }
    },
    finishLeg(receipt: DeliveryReceipt, run: RunStats): DeliveryReport {
      const follows = run.maneuvers.follows - (previous?.maneuvers.follows ?? 0)
      const passes = run.maneuvers.passes - (previous?.maneuvers.passes ?? 0)
      const driving = { topKph, fuelUsed, ...traffic.finishLeg() }
      previous = run
      topKph = fuelUsed = 0
      return {
        ...receipt, driving, run,
        maneuvers: { follows, passes, best: passes ? 'pass' : follows ? 'follow' : null },
      }
    },
  }
}

/**
 * Average speed over the whole run, in whole km/h.
 *
 * Zero elapsed time returns 0 rather than dividing: a game over on the first
 * frame is rare, `Infinity km/h` on the results screen would not be, and it is
 * the kind of defect that only ever shows up in front of someone else.
 *
 * Rounded because the screen has no room for a decimal and no use for one — the
 * player is comparing 24 with 46, not 46.3 with 46.4.
 */
export function averageSpeedKph(distanceM: number, elapsedMs: number): number {
  if (elapsedMs <= 0 || distanceM <= 0) return 0
  return Math.round((distanceM / 1000) / (elapsedMs / 3_600_000))
}

/**
 * `mm:ss`, with the minutes allowed to run past 60 rather than wrapping.
 *
 * A long run is exactly when the number matters, and `01:04` for an hour and
 * four minutes would be a lie told to the one player who earned it.
 */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const mm = Math.floor(total / 60).toString().padStart(2, '0')
  const ss = (total % 60).toString().padStart(2, '0')
  return `${mm}:${ss}`
}
