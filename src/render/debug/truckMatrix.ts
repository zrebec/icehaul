import { C, drawScanlines, drawText } from 'zx-kit'
import { SCANLINE_ALPHA } from '../../config.ts'
import { PLAYER_TRUCK_ANGLES, drawPlayerTruck } from '../sprites/playerTruck.ts'

const cellW = 56
const cellH = 72
const margin = 24

/** Columns steer the tractor, rows turn the trailer. The diagonal is settled. */
export function drawTruckMatrix(canvas: HTMLCanvasElement, search: string): void {
  const params = new URLSearchParams(search)
  const n = PLAYER_TRUCK_ANGLES.length
  canvas.width = margin + n * cellW
  canvas.height = margin + n * cellH
  canvas.style.width = `min(98vw, calc(98dvh * ${canvas.width} / ${canvas.height}))`
  canvas.style.aspectRatio = 'auto'
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('truck matrix: no 2d context')
  ctx.fillStyle = C.BLACK
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  drawText(ctx, 'CAB', 0, 0, C.B_YELLOW)
  drawText(ctx, 'TRL', 0, 12, C.B_CYAN)
  for (const [i, angle] of PLAYER_TRUCK_ANGLES.entries()) {
    const label = String(angle).padStart(2)
    drawText(ctx, label, margin + i * cellW + 16, 8, C.B_YELLOW)
    drawText(ctx, label, 0, margin + i * cellH + 32, C.B_CYAN)
  }
  for (const [row, trailerAngle] of PLAYER_TRUCK_ANGLES.entries()) {
    for (const [col, cabAngle] of PLAYER_TRUCK_ANGLES.entries()) {
      const x = margin + col * cellW
      const y = margin + row * cellH
      ctx.fillStyle = row === col ? C.B_WHITE : C.WHITE
      ctx.fillRect(x, y, cellW - 1, cellH - 1)
      drawPlayerTruck(ctx, x + cellW / 2, y + cellH - 4, {
        cabAngle, trailerAngle, cabYaw: cabAngle / 4, trailerYaw: trailerAngle / 4,
      }, params.get('brake') === '1')
    }
  }
  if (params.get('scanlines') === '1') drawScanlines(ctx, SCANLINE_ALPHA)
}
