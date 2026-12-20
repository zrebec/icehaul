import { C, consumeAnyKey, resetInput, tickMovement, type Scene } from 'zx-kit'
import { FOLLOW_BONUS, LEG_DISTANCE_M, PASS_BONUS } from '../config.ts'
import { STAMPS } from '../game/stamps.ts'
import { endingCard, POSTCARDS } from '../game/postcards.ts'
import type { RouteRecord } from '../game/logbook.ts'
import { drawPostcard } from '../render/postcards.ts'
import { center } from './menuScreen.ts'
import { reportLine, reportPanel } from './report.ts'
import { averageSpeedKph, formatClock, type RunSummary } from '../game/runStats.ts'
import { formatSeedRoute } from '../game/seed.ts'
import type { RecordOutcome } from '../game/hiscore.ts'

/**
 * The line between the reason and the run's numbers: a new best, the best this
 * run did not beat, or nothing at all before anything has been stored.
 */
export function bestLine(outcome: RecordOutcome): string | null {
  if (outcome.newBest) return 'NEW BEST SCORE!'
  if (!outcome.best) return null
  return `BEST: ${outcome.best.score}  SEED ${outcome.best.seed}`
}


const PAGES = ['RESULT', 'STAMPS', 'DETAILS', 'PICTURE'] as const
const GUARD_MS = 1500

/** A whole metre short must remain visible even when the HUD rounds up to 5 km. */
function result(ctx: CanvasRenderingContext2D, run: RunSummary, record: RouteRecord): void {
  const next = (run.deliveries + 1) * LEG_DISTANCE_M
  const gap = Math.max(0, next - Math.floor(run.distance))
  const loads = run.deliveries === 1 ? '1 LOAD' : run.deliveries + ' LOADS'
  const move = run.maneuvers.best
  const award = move === 'pass' ? 'CLEAN PASS +' + PASS_BONUS
    : move === 'follow' ? 'STEADY HAND +' + FOLLOW_BONUS : '---'
  reportLine(ctx, 18, loads, `${gap} M TO ${next / 1000} KM`, C.B_YELLOW)
  reportLine(ctx, 19, 'SCORE ' + run.score, (record.newBest ? 'NEW BEST ' : 'ROUTE BEST ') + record.best, C.B_WHITE)
  reportLine(ctx, 20, 'BEST MOVE', award, C.B_GREEN)
  reportLine(ctx, 21, 'STAMPS ' + run.stamps.length, formatClock(run.elapsedMs), C.WHITE)
  reportLine(ctx, 23, '< > STAMPS', 'ENTER MENU', C.B_CYAN)
}

function stamps(ctx: CanvasRenderingContext2D, run: RunSummary): void {
  center(ctx, 'STAMPS THIS RUN', 18, C.B_YELLOW)
  if (!run.stamps.length) center(ctx, 'NO STAMPS YET', 20, C.WHITE)
  for (let i = 0; i < run.stamps.length; i += 2) {
    const next = run.stamps[i + 1]
    reportLine(ctx, 19 + i / 2, STAMPS[run.stamps[i]!].title, next ? STAMPS[next].title : '', C.B_GREEN)
  }
  reportLine(ctx, 23, '< > DETAILS', 'ENTER MENU', C.B_CYAN)
}

function details(ctx: CanvasRenderingContext2D, run: RunSummary, outcome: RecordOutcome): void {
  const best = bestLine(outcome)
  if (best) center(ctx, best, 18, C.B_YELLOW)
  reportLine(ctx, 19, formatSeedRoute(run.seed), 'SEED ' + run.seed, C.B_WHITE)
  reportLine(ctx, 20, 'CANS ' + run.canisters, 'AVG ' + averageSpeedKph(run.distance, run.elapsedMs) + ' KM/H', C.WHITE)
  reportLine(ctx, 21, 'PASSES ' + run.maneuvers.passes, 'FOLLOWS ' + run.maneuvers.follows, C.B_GREEN)
  reportLine(ctx, 23, '< > PICTURE', 'ENTER MENU', C.B_CYAN)
}

/** The driving key that caused a crash cannot dismiss the picture. Drain
 * pending keys during the guard, then reserve the arrows for the report. */
export function createGameOverScene(
  stats: RunSummary,
  outcome: RecordOutcome,
  onContinue: () => void,
  route: RouteRecord = { best: stats.score, newBest: false },
): Scene {
  resetInput()
  const card = endingCard(stats.reason)
  const title = stats.reason === 'crash' ? 'COLLISION' : card ? POSTCARDS[card].title : 'RUN ENDED'
  const distance = (Math.floor(stats.distance) / 1000).toFixed(3) + ' KM'
  let elapsed = 0
  let page = 0
  let continued = false

  return {
    name: 'gameover',
    update(dt) {
      elapsed += dt
      const dir = tickMovement(dt)
      const key = consumeAnyKey()
      if (continued || elapsed < GUARD_MS || !key) return
      if (dir) {
        const step = dir === 'left' || dir === 'up' ? -1 : 1
        page = (page + step + PAGES.length) % PAGES.length
        return
      }
      continued = true
      onContinue()
    },
    onExit: resetInput,
    render(ctx) {
      if (card) drawPostcard(ctx, card)
      const current = PAGES[page]
      if (elapsed < GUARD_MS || current === 'PICTURE') return
      reportPanel(ctx, title, distance, C.B_RED)
      switch (current) {
        case 'RESULT': result(ctx, stats, route); break
        case 'STAMPS': stamps(ctx, stats); break
        case 'DETAILS': details(ctx, stats, outcome)
      }
    },
  }
}
