import { C, CELL, drawText } from 'zx-kit'
import { COLS, GAME_WIDTH, GAME_HEIGHT } from '../config.ts'
import { passGrade, type Overtake } from '../game/overtakes.ts'
import type { Postcard } from '../game/postcards.ts'
import { averageSpeedKph, formatClock, type RunStats } from '../game/runStats.ts'
import { drawPostcard } from '../render/postcards.ts'
import { reportLine } from './report.ts'

// First of eight complete attribute rows in the panoramic strip. Frame
// each truck, landmark or seal individually without scaling a single pixel.
const startRow: Record<Postcard, number> = {
  'last-bend': 11, 'the-crossing': 9, 'mountain-pass': 13, 'night-shift': 10,
  'lights-of-home': 10, whiteout: 9, 'the-bridge': 4, convoy: 12, 'last-ferry': 4,
  'northern-dawn': 5, 'ice-road-legend': 2, recovery: 6, empty: 12, closed: 9,
}

export function drawReportArt(ctx: CanvasRenderingContext2D, id: Postcard, strip: boolean): void {
  drawPostcard(ctx, id, strip ? (1 - startRow[id]) * CELL : 0)
}

function exposure(pass: Overtake): string {
  const h = pass.hazard
  switch (h.kind) {
    case 'brake': return 'FORCED BRAKING'
    case 'shoulder': return 'ON SHOULDER'
    case 'open': return 'OPEN ROAD'
    case 'oncoming': return 'ONCOMING ' + h.seconds.toFixed(1) + ' S'
    case 'ahead': return 'FRONT GAP ' + h.metres.toFixed(1) + ' M'
    case 'behind': return 'REAR GAP ' + h.metres.toFixed(1) + ' M'
  }
}

function risk(ctx: CanvasRenderingContext2D, pass: Overtake | null): void {
  if (!pass) {
    reportLine(ctx, 15, 'RISKIEST PASS', 'NONE', C.CYAN)
    return
  }
  const position = (Math.floor(pass.distanceM) / 1000).toFixed(3)
  reportLine(ctx, 15, 'RISKIEST PASS', pass.type.toUpperCase() + ' ' + position + ' KM', C.B_CYAN)
  const grade = passGrade(pass)
  const ink = grade === 'DANGER' ? C.B_RED : grade === 'TIGHT' ? C.B_YELLOW : C.B_GREEN
  reportLine(ctx, 16, grade, exposure(pass), ink)
}

/** The same photo layout for a leg, the running total and the final result. */
export function drawFigures(
  ctx: CanvasRenderingContext2D, heading: string, seed: number,
  sheet: Pick<RunStats, 'driving' | 'maneuvers' | 'elapsedMs' | 'canisters'>,
  distanceM: number, points: string,
): void {
  const { topKph, fuelUsed, overtakes, riskiest } = sheet.driving
  const { passes, follows } = sheet.maneuvers
  const avg = averageSpeedKph(distanceM, sheet.elapsedMs)
  const route = 'SEED ' + seed
  ctx.fillStyle = C.BLACK
  ctx.fillRect(0, 9 * CELL, GAME_WIDTH, GAME_HEIGHT - 9 * CELL)
  drawText(ctx, (' ' + heading).padEnd(COLS - route.length - 1) + route + ' ', 0, 9 * CELL, C.BLACK, C.B_CYAN)
  reportLine(ctx, 10, 'TIME ' + formatClock(sheet.elapsedMs), points, C.B_YELLOW)
  reportLine(ctx, 11, 'TOP ' + Math.round(topKph) + ' KM/H', 'AVG ' + avg + ' KM/H', C.B_WHITE)
  reportLine(ctx, 12, 'CANS ' + sheet.canisters, 'FUEL USED ' + (fuelUsed * 100).toFixed(1) + '%', C.B_WHITE)
  const traffic = 'CLEAN ' + passes + '  FOLLOW ' + follows
  const left = 'PASSED ' + overtakes
  reportLine(ctx, 13, left, left.length + traffic.length < COLS ? traffic : 'OK ' + passes + ' FOL ' + follows, C.B_WHITE)
  risk(ctx, riskiest)
}
