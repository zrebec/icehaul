import {
  C, CELL, blinkVisible, consumeFlag, drawBitmapAttrs, drawMenuOptions, drawText,
  isHeld, parseSCR, resetInput, tickMovement, type Scene,
} from 'zx-kit'
import { sideA } from '../audio/tape.ts'
import { COLS } from '../config.ts'
import { getPrefs, updatePrefs, VOLUME_STEP } from '../game/prefs.ts'
import { bestRun, storedRuns, historicalRuns, type RunRecord } from '../game/hiscore.ts'
import { center, pageHeader, pageFooter } from './menuScreen.ts'

const SCREEN = parseSCR(sideA.screen)
const ITEMS = ['START', 'LOGBOOK', 'CONTROLS', 'OPTIONS'] as const
const OPTIONS = ['GLOW', 'CONTOUR', 'VOLUME', 'BACK'] as const
type Page = 'TITLE' | Exclude<typeof ITEMS[number], 'START'>

export const INTRO_HINT = 'ARROWS + ENTER'

export function bestRunLine(best: RunRecord | null): string | null {
  return best ? `BEST ${best.score}  SEED ${best.seed}` : null
}

function optionLabels(): string[] {
  const prefs = getPrefs()
  return OPTIONS.map(id => {
    const label = id.padEnd(12)
    switch (id) {
      case 'GLOW': return label + (prefs.glow ? 'ON' : 'OFF')
      case 'CONTOUR': return label + (prefs.contour ? 'ON' : 'OFF')
      case 'VOLUME': return label + Math.round(prefs.volume * 10)
      case 'BACK': return id
    }
  })
}

function adjust(index: number, step: -1 | 0 | 1): void {
  const prefs = getPrefs()
  switch (OPTIONS[index]) {
    case 'GLOW': updatePrefs({ glow: step ? step > 0 : !prefs.glow }); break
    case 'CONTOUR': updatePrefs({ contour: step ? step > 0 : !prefs.contour }); break
    case 'VOLUME':
      updatePrefs({ volume: !step && prefs.volume >= 1 ? 0 : prefs.volume + (step || 1) * VOLUME_STEP })
  }
}

function controls(ctx: CanvasRenderingContext2D): void {
  pageHeader(ctx, 'CONTROLS')
  const rows = [
    ['HOLD ENTER', 'START ENGINE'],
    ['UP / DOWN', 'GAS / BRAKE'],
    ['LEFT / RIGHT', 'STEER'],
    ['HOLD SHIFT', 'CLUTCH'],
    ['SHIFT + D', 'GEAR UP'],
    ['SHIFT + A', 'GEAR DOWN'],
    ['P', 'PAUSE'],
    ['ESC', 'END RUN'],
  ]
  rows.forEach(([key, action], i) => {
    const y = (4 + 2 * i) * CELL
    drawText(ctx, key!, 2 * CELL, y, C.B_YELLOW)
    drawText(ctx, action!, 17 * CELL, y, C.B_WHITE)
  })
  center(ctx, 'RELEASE SHIFT TO ENGAGE', 20, C.GREEN)
  pageFooter(ctx, 'ENTER / ESC   BACK')
}

function records(ctx: CanvasRenderingContext2D, runs: RunRecord[], archive: RunRecord[]): void {
  pageHeader(ctx, 'LOGBOOK')
  for (const [index, table] of [runs, archive].entries()) {
    const row = 4 + index * 8
    center(ctx, index === 0 ? 'NORTHERN LIGHTS' : 'HISTORICAL', row, C.B_YELLOW)
    if (!table.length) center(ctx, 'NO RUNS YET', row + 3, C.WHITE)
    table.forEach(({ score, seed }, i) => {
      const line = `${i + 1} ${String(score).padStart(8)}  SEED ${seed}`
      drawText(ctx, line, 2 * CELL, (row + 2 + i) * CELL, i === 0 ? C.B_YELLOW : C.WHITE)
    })
  }
  pageFooter(ctx, 'ENTER / ESC   BACK')
}

/** Returning from a run creates a fresh menu, never a new tape. */
export function createIntroScene(onStart: () => void): Scene {
  let started = false
  let index = 0
  let option = 0
  let page: Page = 'TITLE'
  let elapsedMs = 0
  let enterWasHeld = false
  let escapeWasHeld = false
  const bestLine = bestRunLine(bestRun())
  const runs = storedRuns()
  const archive = historicalRuns()

  return {
    name: 'intro',
    onEnter(prev) {
      if (prev) resetInput()
    },
    update(dt) {
      if (started) return
      elapsedMs += dt
      const dir = tickMovement(dt)
      const enter = isHeld('Enter')
      const escape = isHeld('Escape')
      const confirm = consumeFlag() || (enter && !enterWasHeld)
      const back = escape && !escapeWasHeld
      enterWasHeld = enter
      escapeWasHeld = escape
      if (back) {
        page = 'TITLE'
        return
      }

      const step = dir === 'up' ? -1 : dir === 'down' ? 1 : 0
      if (page === 'TITLE') {
        index = (index + step + ITEMS.length) % ITEMS.length
        if (!confirm) return
        const item = ITEMS[index]!
        if (item === 'START') {
          started = true
          onStart()
        } else {
          option = 0
          page = item
        }
      } else if (page === 'OPTIONS') {
        option = (option + step + OPTIONS.length) % OPTIONS.length
        if (dir === 'left' || dir === 'right') adjust(option, dir === 'left' ? -1 : 1)
        if (confirm) {
          if (OPTIONS[option] === 'BACK') page = 'TITLE'
          else adjust(option, 0)
        }
      } else if (confirm) page = 'TITLE'
    },
    onExit: resetInput,
    render(ctx) {
      const cursor = {
        gap: 0, paper: C.BLACK, ink: C.WHITE, selectedInk: C.B_YELLOW,
        prefix: blinkVisible(elapsedMs, 400) ? '> ' : '  ',
      }
      switch (page) {
        case 'TITLE':
          drawBitmapAttrs(ctx, SCREEN.bitmap, SCREEN.attrs, 0, 0)
          ctx.fillStyle = C.BLACK
          ctx.fillRect(0, 0, 12 * CELL, 6 * CELL)
          drawText(ctx, '  ICE HAUL  ', 0, 0, C.BLACK, C.B_CYAN)
          drawMenuOptions(ctx, [...ITEMS], index, CELL, 2 * CELL, cursor)
          drawText(ctx, INTRO_HINT, (COLS - INTRO_HINT.length) * CELL, 0, C.B_CYAN, C.BLACK)
          if (bestLine) center(ctx, bestLine, 23, C.B_YELLOW)
          break
        case 'OPTIONS':
          pageHeader(ctx, 'OPTIONS')
          drawMenuOptions(ctx, optionLabels(), option, 6 * CELL, 6 * CELL, { ...cursor, gap: 16 })
          center(ctx, 'LEFT / RIGHT TO CHANGE', 19, C.WHITE)
          pageFooter(ctx, 'ESC   BACK')
          break
        case 'CONTROLS': controls(ctx); break
        case 'LOGBOOK': records(ctx, runs, archive)
      }
    },
  }
}
