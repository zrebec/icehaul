import { C } from 'zx-kit'
import { CLOCK, sideA, upperBound } from '../audio/tape.ts'
import { GAME_HEIGHT, GAME_WIDTH } from '../config.ts'

// 48K raster timing: https://worldofspectrum.org/faq/reference/48kreference.htm
// Display 32 border lines above/below the picture and both full 48px sides.
const LINE = 224
const FRAME = 312 * LINE
const SIDE = 48
const TOP = 32
export const BORDER_WIDTH = GAME_WIDTH + 2 * SIDE
export const BORDER_HEIGHT = GAME_HEIGHT + 2 * TOP

/**
 * Follow EAR transitions on the same timeline as the PCM. Every visible line
 * takes 176 T-states to scan, then 48 for retrace. A transition inside a line
 * changes the next eight-pixel group. This models the signal, without trying
 * to emulate instruction-level delays in the ROM's polling loop.
 */
export function drawTapeBorder(ctx: CanvasRenderingContext2D, seconds: number): void {
  const frame = Math.floor(seconds * CLOCK / FRAME) * FRAME
  const topLeft = frame + (64 - TOP) * LINE - SIDE / 2
  const { phases, ends, levels } = sideA
  let edge = upperBound(ends, topLeft)
  let phase = 0
  for (let y = 0; y < BORDER_HEIGHT; y++) {
    const lineStart = topLeft + y * LINE
    let x = 0
    while (x < BORDER_WIDTH) {
      const t = lineStart + x / 2
      while (edge < ends.length && ends[edge]! <= t) edge++
      while (phase + 1 < phases.length && phases[phase + 1]!.start <= t) phase++
      const pilot = phases[phase]!.phase === 'pilot'
      const signal = levels[edge]
      ctx.fillStyle = !signal ? C.BLACK : pilot
        ? (signal > 0 ? C.RED : C.CYAN)
        : (signal > 0 ? C.BLUE : C.YELLOW)
      const next = edge === ends.length ? BORDER_WIDTH
        : Math.min(BORDER_WIDTH, Math.ceil((ends[edge]! - lineStart) / 4) * 8)
      ctx.fillRect(x, y, next - x, 1)
      x = next
    }
  }
}
