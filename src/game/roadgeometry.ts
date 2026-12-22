import {
  GAME_WIDTH, VIEWPORT_TOP, VIEWPORT_BOTTOM, HORIZON_PCT,
  LATERAL_SHIFT, CURVE_STRENGTH, PERSPECTIVE_K,
  ROAD_HALF_TOP, ROAD_HALF_BOTTOM,
  KERB_WIDTH_TOP, KERB_WIDTH_BOTTOM,
} from '../config.ts'

export interface ScanlineEdges {
  leftRoad: number
  rightRoad: number
  centerX: number
  kerbW: number
}

/**
 * Compute foreground edges on demand, from the bottom up to the requested row.
 * Same math as road3d.ts drawRoad — pixel-identical results.
 * Returns a lookup by screen Y coordinate.
 */
export function computeRoadEdges(
  cameraDistance: number,
  playerX: number,
  getCurvature: (dist: number) => number,
): (screenY: number) => ScanlineEdges | undefined {
  const horizonY = VIEWPORT_TOP + Math.floor((VIEWPORT_BOTTOM - VIEWPORT_TOP) * HORIZON_PCT)
  const roadHeight = VIEWPORT_BOTTOM - horizonY
  const scanlines = roadHeight - 1
  const baseVanX = GAME_WIDTH / 2 - playerX * LATERAL_SHIFT

  // Most callers only need the rear contact patches. Accumulate in the
  // renderer's order once, retaining its Float32 rounding at the lookup.
  const edges: ScanlineEdges[] = []
  let acc = 0
  return (screenY: number) => {
    if (screenY <= horizonY || screenY >= VIEWPORT_BOTTOM) return undefined
    const row = VIEWPORT_BOTTOM - 1 - screenY
    while (edges.length <= row) {
      const dy = scanlines - edges.length
      acc += getCurvature(cameraDistance + PERSPECTIVE_K / dy) * CURVE_STRENGTH * (edges.length / scanlines)
      const t = dy / roadHeight
      const half = ROAD_HALF_TOP + (ROAD_HALF_BOTTOM - ROAD_HALF_TOP) * t
      const centerX = baseVanX + Math.fround(acc)
      edges.push({
        leftRoad: Math.round(centerX - half),
        rightRoad: Math.round(centerX + half),
        centerX,
        kerbW: Math.max(1, Math.round(KERB_WIDTH_TOP + (KERB_WIDTH_BOTTOM - KERB_WIDTH_TOP) * t)),
      })
    }
    return edges[row]
  }
}
