// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { ICEHAUL_LOADING_SCR } from '../../assets/icehaul-loading.ts'
import { sideA, tapeAt, tapePCM, screenRow } from '../tape.ts'

async function sha256(data: BufferSource) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
  return Array.from(digest, b => b.toString(16).padStart(2, '0')).join('')
}

describe('Side A — Strana B reference at the original 48K clock', () => {
  it('recovers the original picture and every byte boundary, including the final checksum', async () => {
    expect(sideA.screen).toEqual(ICEHAUL_LOADING_SCR)
    expect(sideA.ticks).toBe(184_049_724)
    expect(await sha256(sideA.byteEnds))
      .toBe('55091cab01aa610dbabd7bab00a4b95b8f8909a0572534437d074e71beedab35')
  })

  it('reproduces all 2,319,027 native samples including silence between blocks', async () => {
    const pcm = tapePCM(sideA, 44_100)
    expect(pcm.length).toBe(2_319_027)
    expect(await sha256(pcm))
      .toBe('d0b74a1308d78869413153bfb3c516e62c31c0fd3ec4c9f154de474b9ef5c539')
  })

  it('seeks to pilot, gap, partial rows and attributes without accumulating frame deltas', () => {
    expect(tapeAt(sideA, 0)).toEqual({ phase: 'pilot', bytes: 0 })
    expect(tapeAt(sideA, 5.2)).toEqual({ phase: 'gap', bytes: 0 })
    expect(tapeAt(sideA, 61_011_723 / 3_500_000)).toEqual({ phase: 'data', bytes: 0 })
    expect(tapeAt(sideA, 61_011_724 / 3_500_000).bytes).toBe(1)
    expect(tapeAt(sideA, 171_007_474 / 3_500_000).bytes).toBe(6144)
    expect(tapeAt(sideA, 52.586)).toEqual({ phase: 'done', bytes: 6912 })
  })

  it('draws the eight stripes of each third of the screen in Spectrum RAM order', () => {
    expect([0, 1, 7, 8, 63, 64, 65, 128, 191].map(screenRow))
      .toEqual([0, 8, 56, 1, 63, 64, 72, 128, 191])
  })
})
