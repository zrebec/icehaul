import { C, CELL, drawText, drawTextCentered, type SpectrumColor } from 'zx-kit'
import { COLS, GAME_WIDTH, GAME_HEIGHT } from '../config.ts'

/** One visual language for the cab manual, settings and logbook. All blocks
 * replace whole attribute cells, including the little Spectrum colour bars. */
export function pageHeader(ctx: CanvasRenderingContext2D, title: string, right = 'ICE HAUL'): void {
  ctx.fillStyle = C.BLACK
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)
  drawText(ctx, ('  ' + title).padEnd(COLS), 0, CELL, C.BLACK, C.B_CYAN)
  drawText(ctx, right, (COLS - right.length - 2) * CELL, CELL, C.BLACK, C.B_CYAN)
  colorBars(ctx, 26, 22)
}

export function colorBars(ctx: CanvasRenderingContext2D, col: number, row: number): void {
  const colors = [C.B_RED, C.B_YELLOW, C.B_GREEN, C.B_CYAN]
  colors.forEach((ink, i) => drawText(ctx, '/', (col + i) * CELL, row * CELL, ink, C.BLACK))
}

export function pageFooter(ctx: CanvasRenderingContext2D, hint: string): void {
  drawText(ctx, hint, 2 * CELL, 22 * CELL, C.B_CYAN, C.BLACK)
}

export function center(ctx: CanvasRenderingContext2D, text: string, row: number, ink: SpectrumColor): void {
  drawTextCentered(ctx, text, row * CELL, COLS, ink, C.BLACK)
}
