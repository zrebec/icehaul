import { describe, it, expect } from 'vitest'
import { CELL } from 'zx-kit'
import { drawTopBar, formatCurveLabel, formatDangerLabel, fuelGuide } from '../topbar.ts'
import { COLS, CURVE_AHEAD_LOOK_M, CURVE_WARN_CURVATURE, ICE_AHEAD_LOOK_M, type Surface } from '../../config.ts'
import type { CurveAhead, DangerAhead } from '../../game/road.ts'

const danger = (over: Partial<DangerAhead> = {}): DangerAhead =>
  ({ surface: 'ice', distanceM: 120, curvature: 0, ...over })

describe('formatDangerLabel', () => {
  it('says what it is and how far off it is', () => {
    expect(formatDangerLabel(danger())).toBe('ICE 120m')
    expect(formatDangerLabel(danger({ surface: 'snow', distanceM: 200 }))).toBe('SNOW 200m')
    expect(formatDangerLabel(danger({ surface: 'mud', distanceM: 45 }))).toBe('MUD 50m')
  })

  it('rounds to 10 m so the readout does not twitch every frame', () => {
    expect(formatDangerLabel(danger({ distanceM: 121 }))).toBe('ICE 120m')
    expect(formatDangerLabel(danger({ distanceM: 124.9 }))).toBe('ICE 120m')
    expect(formatDangerLabel(danger({ distanceM: 126 }))).toBe('ICE 130m')
  })

  it('never shows a negative distance', () => {
    expect(formatDangerLabel(danger({ distanceM: -3 }))).toBe('ICE 0m')
  })

  it('adds a direction arrow only for a bend worth warning about', () => {
    expect(formatDangerLabel(danger({ curvature: CURVE_WARN_CURVATURE - 0.01 }))).toBe('ICE 120m')
    expect(formatDangerLabel(danger({ curvature: CURVE_WARN_CURVATURE }))).toBe('ICE 120m >>')
    expect(formatDangerLabel(danger({ curvature: 2.0 }))).toBe('ICE 120m >>')
  })

  it('points the arrow the way the road turns', () => {
    expect(formatDangerLabel(danger({ curvature: -2.0 }))).toBe('ICE 120m <<')
    expect(formatDangerLabel(danger({ curvature: 2.0 }))).toBe('ICE 120m >>')
  })

  it('says nothing about asphalt', () => {
    expect(formatDangerLabel(danger({ surface: 'asphalt' }))).toBe('')
  })

  it('fits the status bar beside the TIME readout, worst case', () => {
    // TIME mm:ss occupies columns 0-9 and the warning is centred across COLS, so
    // anything wider than COLS - 2*10 runs underneath it. Checked against the
    // real worst case rather than a hand-picked string: every warnable surface,
    // at the furthest distance the look-ahead can report, with an arrow.
    const surfaces: Surface[] = ['snow', 'ice', 'sand', 'mud']
    for (const surface of surfaces) {
      const label = formatDangerLabel(danger({ surface, distanceM: ICE_AHEAD_LOOK_M, curvature: -2 }))
      expect(label.length, `${surface}: "${label}"`).toBeLessThanOrEqual(COLS - 20)
    }
  })
})

describe('formatCurveLabel', () => {
  const curve = (over: Partial<CurveAhead> = {}): CurveAhead =>
    ({ distanceM: 90, curvature: 2.0, ...over })

  it('says how far the bend is and which way it goes', () => {
    expect(formatCurveLabel(curve())).toBe('CURVE 90m >')
    expect(formatCurveLabel(curve({ curvature: -2.0 }))).toBe('CURVE 90m <')
  })

  it('rounds to 10 m like the surface warning', () => {
    expect(formatCurveLabel(curve({ distanceM: 94 }))).toBe('CURVE 90m >')
    expect(formatCurveLabel(curve({ distanceM: 96 }))).toBe('CURVE 100m >')
  })

  it('reads sensibly once you are in the bend', () => {
    expect(formatCurveLabel(curve({ distanceM: 0 }))).toBe('CURVE 0m >')
  })

  it('fits the status bar at the furthest distance it can report', () => {
    // Same 12-column budget as formatDangerLabel — TIME mm:ss owns columns 0-9.
    // This is why the bend gets one chevron and the surface warning gets two.
    const label = formatCurveLabel(curve({ distanceM: CURVE_AHEAD_LOOK_M }))
    expect(label.length, label).toBeLessThanOrEqual(COLS - 20)
  })
})

describe('next fuel guide', () => {
  const ordinary = { distM: 880, x: 0.5, risky: false, collected: false }
  it('shows the steering correction and when the truck is inside the pickup radius', () => {
    expect(fuelGuide(ordinary, 730, 0.2)).toEqual({ text: 'F>150m', aligned: false })
    expect(fuelGuide(ordinary, 791, 0.3)).toEqual({ text: 'F=90m', aligned: true })
    expect(fuelGuide(ordinary, 887, 0.9)).toEqual({ text: 'F<0m', aligned: false })
  })
  it('marks a detour and stays between SCORE and DIST', () => {
    expect(fuelGuide({ ...ordinary, risky: true, x: -0.62 }, 730, 0.5).text).toBe('F!<150m')
  })
})

describe('long-run warning strip', () => {
  it.each([99, 100, 1000, 10000])('keeps the whole clock readable under warnings at minute %i', minutes => {
    const clock = String(minutes) + ':08'
    const state = {
      elapsedMs: (60 * minutes + 8) * 1000, distance: 45_000, score: 11_000,
      dangerAhead: null, curveAhead: null, iceAheadBlink: true,
    }
    const warnings = [
      { curveAhead: { distanceM: 100, curvature: 2 } },
      { dangerAhead: danger({ surface: 'snow', distanceM: 210, curvature: -2 }) },
      { lowFuel: true, lowFuelBlink: true, brakeWarning: {
        surface: 'asphalt' as const, stage: 'brake' as const, distanceM: 500, targetKph: 100, untilBrakeM: 0,
      } },
    ]
    for (const warning of warnings) {
      // The ROM renderer paints each glyph's 8x8 paper before its ink.
      // A repeated paper cell overwrites what the previous label printed.
      const columns: number[] = []
      const ctx = {
        fillRect(x: number, y: number, w: number, h: number) {
          if (y === CELL && w === CELL && h === CELL) columns.push(x / CELL)
        },
      }
      drawTopBar(ctx as unknown as CanvasRenderingContext2D, { ...state, ...warning })
      const warningWidth = warning.brakeWarning ? 'CURVE 500m > 100FUEL'.length : 12
      expect(columns.length).toBeGreaterThanOrEqual(clock.length + warningWidth)
      expect(new Set(columns).size).toBe(columns.length)
      expect(Math.max(...columns)).toBeLessThan(COLS)
    }
  })
})
