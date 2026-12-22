import { describe, expect, it } from 'vitest'
import { C } from 'zx-kit'
import { brakeSigns } from '../brakeSigns.ts'
import { formatBrakeLabel } from '../topbar.ts'
import type { BrakeWarning } from '../../game/braking.ts'
import { VIEWPORT_BOTTOM, VIEWPORT_TOP } from '../../config.ts'

const warning: BrakeWarning = { surface: 'ice', distanceM: 92, targetKph: 40, stage: 'prepare', untilBrakeM: 40 }

describe('brake signs', () => {
  it('uses the space between the clock and a simultaneous fuel alert', () => {
    expect(formatBrakeLabel(warning)).toBe('ICE 90m > 40')
    expect(formatBrakeLabel({ ...warning, surface: 'asphalt', distanceM: 690, targetKph: 115 }))
      .toBe('CURVE 690m > 115')
  })

  it('warns on both shoulders, below the clock, then grows and turns red', () => {
    const prep = brakeSigns(warning, 0, 0, () => 0)
    const stop = brakeSigns({ ...warning, stage: 'brake', untilBrakeM: 0 }, 40, 0, () => 0)
    expect(prep.color).toBe(C.B_YELLOW)
    expect(stop.color).toBe(C.B_RED)
    expect(prep.left).toBeGreaterThan(stop.left)
    expect(prep.right).toBeLessThan(stop.right)
    expect(prep.y - prep.height).toBeGreaterThanOrEqual(VIEWPORT_TOP)
    expect(stop.y).toBeLessThan(VIEWPORT_BOTTOM)
    expect(stop.y).toBeGreaterThan(prep.y)
    expect(stop.height).toBeGreaterThan(prep.height)
  })

  it('follows the same perspective and lateral shift as the painted road', () => {
    const straight = brakeSigns(warning, 0, 0, () => 0)
    const offset = brakeSigns(warning, 0, 0.6, () => 0)
    const bend = brakeSigns(warning, 0, 0, () => 1.5)
    expect(offset.left).toBeLessThan(straight.left)
    expect(offset.right).toBeLessThan(straight.right)
    expect(bend.left).toBeGreaterThan(straight.left)
  })
})
