import { C } from 'zx-kit'
import { HORIZON_PCT, VIEWPORT_HEIGHT, VIEWPORT_TOP } from '../config.ts'
import type { BrakeWarning } from '../game/braking.ts'
import { computeRoadEdges } from '../game/roadgeometry.ts'
import { depthToScanline } from './projection.ts'

/** Project the braking line. Pin an overdue warning to the nearest visible
 * shoulder so it stays readable until the driver gets down to speed. */
export function brakeSigns(
  warning: BrakeWarning, at: number, x: number, curvatureAt: (d: number) => number,
) {
  const dy = Math.round(depthToScanline(Math.max(4, warning.untilBrakeM)))
  const y = VIEWPORT_TOP + Math.floor(VIEWPORT_HEIGHT * HORIZON_PCT) + dy
  const edges = computeRoadEdges(at, x, curvatureAt)(y)!
  const radius = 4 + Math.floor(dy / 12)
  const offset = edges.kerbW + radius + 3
  return {
    y, radius, height: 2 * radius + 5,
    left: edges.leftRoad - offset, right: edges.rightRoad + offset,
    color: warning.stage === 'prepare' ? C.B_YELLOW : C.B_RED,
  }
}

export function drawBrakeSigns(
  ctx: CanvasRenderingContext2D, warning: BrakeWarning, at: number, x: number, curvatureAt: (d: number) => number,
): void {
  const sign = brakeSigns(warning, at, x, curvatureAt)
  const top = sign.y - sign.height
  const r = sign.radius
  for (const cx of [sign.left, sign.right]) {
    ctx.fillStyle = C.BLACK
    ctx.fillRect(cx - 1, sign.y - 5, 3, 6)
    ctx.fillStyle = C.B_WHITE
    ctx.fillRect(cx, sign.y - 5, 1, 5)
    for (let row = 0; row <= 2 * r; row++) {
      const w = Math.floor(row / 2)
      ctx.fillStyle = C.BLACK
      ctx.fillRect(cx - w - 1, top + row, 2 * w + 3, 1)
      ctx.fillStyle = sign.color
      ctx.fillRect(cx - w, top + row, 2 * w + 1, 1)
    }
    ctx.fillStyle = C.BLACK
    ctx.fillRect(cx - r, top + 2 * r + 1, 2 * r + 1, 1)
    ctx.fillRect(cx - 1, top + 3, 3, 2 * r - 5)
    ctx.fillRect(cx - 1, top + 2 * r - 1, 3, 1)
  }
}
