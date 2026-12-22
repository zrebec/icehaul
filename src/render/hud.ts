import {
  C, CELL,
  drawText, drawDial, drawSegmentedBar,
} from 'zx-kit'
import { GAME_HEIGHT, GAME_WIDTH, HUD_ROWS, TRUCK_WEIGHT_T, GEAR_COUNT, RPM_DISPLAY_REDLINE, REDLINE_RPM, CLUTCH_MATCH_TOLERANCE } from '../config.ts'

/**
 * Bottom instrument cluster — 3 equal-width panels in 9 rows (72 px):
 *   Left:   FUEL + RPM bar + GEAR + GRIP (drivetrain readouts, short labels)
 *   Centre: tachometer (rpm dial) + numeric real rpm + numeric speed
 *   Right:  mission info (placeholder for phase 1)
 */
export function drawHUD(
  ctx: CanvasRenderingContext2D,
  state: {
    speed: number
    rpm?: number
    gear?: number
    gearAlert?: boolean
    fuelPct?: number
    gripPct?: number
    missionText?: string
    missionDist?: number
    missionTimeLeft?: string
    buildNumber?: string
    weightT?: number
    /** SHIFT held — shows the rev-match marker on the tach. */
    clutchIn?: boolean
    /** Revs the selected gear will demand when the clutch bites (0..1). */
    targetRpm?: number
  },
): void {
  const hudY = GAME_HEIGHT - HUD_ROWS * CELL
  const hudH = HUD_ROWS * CELL
  const panelW = Math.floor(GAME_WIDTH / 3)  // 85
  const x0 = 0
  const x1 = panelW                           // 85
  const x2 = panelW * 2                       // 170

  ctx.fillStyle = C.BLACK
  ctx.fillRect(0, hudY, GAME_WIDTH, hudH)

  drawInstrumentsPanel(ctx, x0, hudY, panelW, hudH, state)
  drawTachPanel(ctx, x1, hudY, panelW, hudH, state.speed, state.rpm ?? 0,
    state.clutchIn ?? false, state.targetRpm ?? 0)
  drawMissionPanel(ctx, x2, hudY, GAME_WIDTH - x2, hudH, state)

  // Panel dividers + top border
  ctx.fillStyle = C.B_WHITE
  ctx.fillRect(x1, hudY, 1, hudH)
  ctx.fillRect(x2, hudY, 1, hudH)
  ctx.fillRect(0, hudY, GAME_WIDTH, 1)
}

// ── Left panel: FUEL + RPM + GEAR + GRIP (drivetrain) ───────────────────────

function drawInstrumentsPanel(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, _w: number, _h: number,
  state: { fuelPct?: number; gripPct?: number; rpm?: number; gear?: number; gearAlert?: boolean },
): void {
  const fuelPct = state.fuelPct ?? 0.75
  const gripPct = state.gripPct ?? 0.87
  const rpm = state.rpm ?? 0
  const gear = state.gear ?? 1

  // FUEL — horizontal, row 1
  const fuelSegs = 6
  const fuelY = y + 5
  drawText(ctx, 'E', x + 2, fuelY, C.B_RED, C.BLACK)
  drawSegmentedBar(ctx, {
    x: x + 10, y: fuelY,
    segments: fuelSegs, value: Math.round(fuelPct * fuelSegs), max: fuelSegs,
    segmentWidth: 4, segmentHeight: 8, gap: 1,
    color: C.B_YELLOW, paper: C.BLACK, orientation: 'horizontal',
  })
  drawText(ctx, 'F', x + 12 + fuelSegs * 5, fuelY, C.B_GREEN, C.BLACK)
  drawText(ctx, `${Math.ceil(fuelPct * 100).toString().padStart(3)}%`, x + 52, fuelY, C.B_WHITE, C.BLACK)

  // RPM — horizontal, row 2. Red (lug) → green (power band) → yellow → red (redline).
  const rpmSegs = 7
  const rpmY = y + 22
  drawText(ctx, 'RPM', x + 2, rpmY, C.B_WHITE, C.BLACK)
  drawSegmentedBar(ctx, {
    x: x + 28, y: rpmY,
    segments: rpmSegs, value: Math.round(rpm * rpmSegs), max: rpmSegs,
    segmentWidth: 6, segmentHeight: 8, gap: 1,
    segmentColors: [C.B_RED, C.B_GREEN, C.B_GREEN, C.B_GREEN, C.B_GREEN, C.B_YELLOW, C.B_RED],
    paper: C.BLACK, orientation: 'horizontal',
  })

  // GEAR — row 3. Label + current gear over total.
  const gearY = y + 39
  drawText(ctx, 'GEAR', x + 2, gearY, C.B_WHITE, C.BLACK)
  drawText(ctx, String(gear), x + 42, gearY, state.gearAlert ? C.B_RED : C.B_CYAN, C.BLACK)
  drawText(ctx, `/${GEAR_COUNT}`, x + 50, gearY, C.WHITE, C.BLACK)

  // GRIP — horizontal, row 4. Single bar: red (low) → yellow → green (high).
  const gripSegs = 6
  const gripY = y + 56
  drawText(ctx, 'GRIP', x + 2, gripY, C.B_WHITE, C.BLACK)
  drawSegmentedBar(ctx, {
    x: x + 36, y: gripY,
    segments: gripSegs, value: Math.round(gripPct * gripSegs), max: gripSegs,
    segmentWidth: 6, segmentHeight: 8, gap: 1,
    colors: [C.B_RED, C.B_YELLOW, C.B_GREEN], paper: C.BLACK, orientation: 'horizontal',
  })
}

// ── Centre panel: tachometer (rpm dial) + numeric rpm + speed ───────────────

function drawTachPanel(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number,
  speed: number, rpm: number,   // rpm is the 0..1 ratio (0 = stalled/standstill, 1 = redline)
  clutchIn = false, targetRpm = 0,
): void {
  const cx = x + Math.floor(w / 2)
  const cy = y + 22
  const radius = 16
  const ratio = Math.min(1, Math.max(0, rpm))
  const realRpm = Math.round(ratio * RPM_DISPLAY_REDLINE)
  const needle = rpm >= REDLINE_RPM ? C.B_RED : C.B_YELLOW

  // Tachometer — needle tracks real engine revs (0 .. redline).
  drawDial(ctx, {
    cx, cy, radius,
    value: realRpm, min: 0, max: RPM_DISPLAY_REDLINE,
    needleColor: needle, rimColor: C.B_WHITE,
    tickColor: C.B_WHITE, ticks: 5, faceColor: C.BLACK,
  })

  // Rev-match marker — a second, stubby needle showing the revs the selected
  // gear will demand the instant the clutch bites. Only while the pedal is down,
  // because the rest of the time the two are the same number by definition.
  //
  // It is a teaching aid, not the mechanic: the engine note already carries this
  // (audio/engine.ts follows rpm), so a player can and eventually does stop
  // looking. Turning it into a green "release NOW" lamp was rejected — that
  // converts a judgement into a reaction and kills the thing worth having.
  if (clutchIn) {
    const t = Math.min(1, Math.max(0, targetRpm))
    // Same sweep the dial uses: 225° round to −45°, clockwise.
    const angle = (Math.PI * 0.75) + t * (Math.PI * 1.5)
    const inner = radius - 5
    const matched = Math.abs(rpm - t) <= CLUTCH_MATCH_TOLERANCE
    ctx.fillStyle = matched ? C.B_GREEN : C.B_CYAN
    for (let r = inner; r <= radius - 1; r++) {
      ctx.fillRect(Math.round(cx + Math.cos(angle) * r), Math.round(cy + Math.sin(angle) * r), 1, 1)
    }
  }

  // Real revs (number) — reddens at the redline; drops toward 0 when you lug.
  drawText(ctx, 'RPM', x + 6, y + 46, C.B_WHITE, C.BLACK)
  drawText(ctx, `${realRpm}`.padStart(4, '0'), x + 34, y + 46, needle, C.BLACK)

  // Real speed (number, km/h implied by the SPD label).
  drawText(ctx, 'SPD', x + 6, y + 60, C.B_WHITE, C.BLACK)
  drawText(ctx, `${Math.round(speed)}`, x + 34, y + 60, C.B_YELLOW, C.BLACK)
}

// ── Right panel: mission info (placeholder) ─────────────────────────────────

function drawMissionPanel(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number,
  state: { missionText?: string; missionDist?: number; missionTimeLeft?: string; buildNumber?: string; weightT?: number },
): void {
  const text = state.missionText ?? 'DELIVER'
  const dist = state.missionDist
  const timeLeft = state.missionTimeLeft

  // Line 1: mission label
  const textX = x + Math.max(2, Math.floor((w - text.length * CELL) / 2))
  drawText(ctx, text, textX, y + 8, C.B_CYAN, C.BLACK)

  // Line 2: remaining distance
  if (dist != null) {
    const distStr = `${dist.toFixed(1)}km`
    const distX = x + Math.floor((w - distStr.length * CELL) / 2)
    drawText(ctx, distStr, distX, y + 24, C.B_YELLOW, C.BLACK)
  }

  // Line 3: time remaining
  if (timeLeft) {
    const timeX = x + Math.floor((w - timeLeft.length * CELL) / 2)
    drawText(ctx, timeLeft, timeX, y + 40, C.B_WHITE, C.BLACK)
  }

  // Weight + build number — bottom area (live weight; W debug-cycles it)
  const wt = `${state.weightT ?? TRUCK_WEIGHT_T}t`
  drawText(ctx, wt, x + 2, y + h - 18, C.B_WHITE, C.BLACK)

  if (state.buildNumber) {
    const bld = `B${state.buildNumber}`
    drawText(ctx, bld, x + w - bld.length * CELL - 1, y + h - 9, C.WHITE, C.BLACK)
  }
}
