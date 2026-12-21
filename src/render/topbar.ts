import { C, CELL, drawText, drawTextCentered } from 'zx-kit'
import { type Surface, CANISTER_PICKUP_RADIUS, COLS, GAME_WIDTH, STATUS_BAR_ROWS, CURVE_WARN_CURVATURE } from '../config.ts'
import { formatClock } from '../game/runStats.ts'
import type { BrakeWarning } from '../game/braking.ts'
import type { Canister } from '../game/canisters.ts'
import type { CurveAhead, DangerAhead } from '../game/road.ts'

function fmtKm(distM: number): string {
  return (distM / 1000).toFixed(1)
}

const SURFACE_WARN_LABEL: Record<Surface, string> = {
  asphalt: '', snow: 'SNOW', ice: 'ICE', sand: 'SAND', mud: 'MUD',
}

/**
 * `ICE 120m >>` — what it is, how far, and whether it bends.
 *
 * The distance is the point: the strip used to read identically at 220 m and at
 * 10 m, so it announced danger without ever saying when. Rounded to 10 m because
 * the player is reading a warning light, not a rangefinder, and a digit
 * twitching every frame is harder to read than a coarse one that is not.
 *
 * The arrow is only drawn for a bend sharp enough to matter — see
 * {@link CURVE_WARN_CURVATURE}. Doubled because one chevron at 8x8 in the ROM
 * font is easy to miss at a glance.
 */
export function formatDangerLabel(danger: DangerAhead): string {
  const label = SURFACE_WARN_LABEL[danger.surface]
  if (!label) return ''

  const metres = Math.max(0, Math.round(danger.distanceM / 10) * 10)
  let text = `${label} ${metres}m`
  if (Math.abs(danger.curvature) >= CURVE_WARN_CURVATURE) {
    text += danger.curvature < 0 ? ' <<' : ' >>'
  }
  return text
}

/**
 * `CURVE 90m >` — a sharp bend while already on something slippery.
 *
 * One chevron, not two, and that is a width decision rather than a taste one:
 * `TIME mm:ss` owns columns 0-9 and this strip is centred across COLS, leaving
 * exactly 12. `CURVE 180m >` is 12; a second chevron would slide the text under
 * the clock.
 */
export function formatCurveLabel(curve: CurveAhead): string {
  const metres = Math.max(0, Math.round(curve.distanceM / 10) * 10)
  return `CURVE ${metres}m ${curve.curvature < 0 ? '<' : '>'}`
}

/** At most seven cells between the score and odometer. F! marks the detour. */
export function fuelGuide(can: Canister, distance: number, x: number) {
  const aligned = Math.abs(can.x - x) < CANISTER_PICKUP_RADIUS
  const arrow = aligned ? '=' : can.x < x ? '<' : '>'
  const metres = Math.max(0, Math.round((can.distM - distance) / 10) * 10)
  return { text: `${can.risky ? 'F!' : 'F'}${arrow}${metres}m`, aligned }
}

export function formatBrakeLabel(warning: BrakeWarning): string {
  const name = SURFACE_WARN_LABEL[warning.surface] || 'CURVE'
  const metres = Math.max(0, Math.round(warning.distanceM / 10) * 10)
  return `${name} ${metres}m > ${warning.targetKph}`
}

export function drawTopBar(
  ctx: CanvasRenderingContext2D,
  state: {
    distance: number
    score: number
    elapsedMs: number
    brakeWarning?: BrakeWarning | null
    dangerAhead: DangerAhead | null
    curveAhead: CurveAhead | null
    iceAheadBlink: boolean
    followingM?: number
    fuelGuide?: ReturnType<typeof fuelGuide> | null
    lowFuel?: boolean
    lowFuelBlink?: boolean
  },
): void {
  const barH = STATUS_BAR_ROWS * CELL
  ctx.fillStyle = C.BLACK
  ctx.fillRect(0, 0, GAME_WIDTH, barH)

  const scoreStr = state.score.toString().padStart(6, '0')
  drawText(ctx, `SCORE ${scoreStr}`, 0, 0, C.B_WHITE, C.BLACK)

  const distStr = `DIST ${fmtKm(state.distance).padStart(5)}km`
  drawText(ctx, distStr, GAME_WIDTH - distStr.length * CELL, 0, C.B_WHITE, C.BLACK)

  const guide = state.fuelGuide
  if (guide && scoreStr.length <= 7 && 13 + guide.text.length <= COLS - distStr.length) {
    drawText(ctx, guide.text, 13 * CELL, 0, guide.aligned ? C.B_GREEN : C.B_YELLOW, C.BLACK)
  } else if (state.followingM && scoreStr.length <= 7 && distStr.length <= 12) {
    drawText(ctx, `FOL${Math.floor(state.followingM)}m`, 13 * CELL, 0, C.B_CYAN, C.BLACK)
  }

  // The longest centred warning starts in column 10. Abbreviate the
  // caption on long shifts while keeping every minute and second visible.
  const clock = formatClock(state.elapsedMs)
  const caption = clock.length <= 5 ? 'TIME ' : clock.length <= 8 ? 'T ' : ''
  drawText(ctx, caption + clock, 0, CELL, C.B_WHITE, C.BLACK)

  if (state.brakeWarning) {
    const urgent = state.brakeWarning.stage === 'brake'
    drawText(ctx, formatBrakeLabel(state.brakeWarning), 11 * CELL, CELL,
      urgent ? C.B_WHITE : C.BLACK, urgent ? C.B_RED : C.B_YELLOW)
    if (state.lowFuel && state.lowFuelBlink) drawText(ctx, 'FUEL', 28 * CELL, CELL, C.B_RED, C.BLACK)
  } else if (state.lowFuel && state.lowFuelBlink) {
    drawTextCentered(ctx, 'LOW FUEL', CELL, COLS, C.B_RED, C.BLACK)
  } else if (state.dangerAhead && state.iceAheadBlink) {
    const label = formatDangerLabel(state.dangerAhead)
    if (label) drawTextCentered(ctx, label, CELL, COLS, C.B_RED, C.B_YELLOW)
  } else if (state.curveAhead && state.iceAheadBlink) {
    // Only reachable while standing on a hazard, since dangerAhead goes quiet
    // exactly then — the two warnings cannot contend for the strip.
    drawTextCentered(ctx, formatCurveLabel(state.curveAhead), CELL, COLS, C.B_RED, C.B_YELLOW)
  }
}
