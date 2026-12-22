import { describe, expect, it } from 'vitest'
import { C } from 'zx-kit'
import { sideA, tapeAt, tapePCM } from '../../audio/tape.ts'
import { drawTapeBorder } from '../tapeBorder.ts'

function frame(seconds: number) {
  const pixels = Array.from({ length: 256 }, () => new Array<string>(352))
  const ctx = {
    fillStyle: '',
    fillRect(x: number, y: number, w: number, h: number) {
      for (let row = y; row < y + h; row++) pixels[row]!.fill(this.fillStyle, x, x + w)
    },
  }
  drawTapeBorder(ctx as unknown as CanvasRenderingContext2D, seconds)
  return pixels
}

describe('48K loading border', () => {
  it.each([0.3, 5.2, 24.23, 36.41, 50.85, 52.7])('samples both edges of the raster from the recording at %ss', seconds => {
    const pixels = frame(seconds)
    // An independent, slow lookup at both sides. A full-screen striped
    // gradient cannot satisfy this even if it matches one side perfectly.
    const start = Math.floor(seconds * 3_500_000 / 69_888) * 69_888
    const pilot = seconds < 1
    let edge = 0
    for (let y = 0; y < 256; y++) {
      for (const x of [0, 40, 304, 344]) {
        const tick = start + 14_336 + (y - 32) * 224 + (x - 48) / 2
        while (edge < sideA.ends.length && sideA.ends[edge]! <= tick) edge++
        const level = sideA.levels[edge]
        const color = !level ? C.BLACK : pilot ? (level > 0 ? C.RED : C.CYAN) : (level > 0 ? C.BLUE : C.YELLOW)
        expect(pixels[y]![x]).toBe(color)
        expect(pixels[y]![x + 7]).toBe(color)
      }
    }
  })

  it('keeps the border locked to audible samples through sync, silences and repeated bytes', () => {
    const rate = 44_100
    const pcm = tapePCM(sideA, rate)
    // The title contains 12 identical zero bytes from offset 3028.
    // Two consecutive scans across that run still have different phases.
    const zeros = sideA.byteEnds[3027]!
    expect(sideA.screen.slice(3028, 3040)).toEqual(new Uint8Array(12))
    const times = [...sideA.phases.map(p => p.start), zeros, zeros + 69_888]
    const scans: string[] = []
    for (const tick of times) {
      const start = Math.floor(tick / 69_888) * 69_888
      const pixels = frame(tick / 3_500_000)
      let checked = 0
      for (let y = 0; y < 256; y++) {
        for (const x of [0, 40, 304, 344]) {
          const t = start + 14_336 + (y - 32) * 224 + (x - 48) / 2
          const i = Math.floor(t * rate / 3_500_000)
          const signal = pcm[i]
          // Audio samples straddling a transition do not tell us which side
          // of the edge the video clock saw. Compare only unambiguous ones.
          if (signal !== pcm[i + 1]) continue
          const pilot = tapeAt(sideA, t / 3_500_000).phase === 'pilot'
          const expected = !signal ? C.BLACK : pilot
            ? signal > 0 ? C.RED : C.CYAN
            : signal > 0 ? C.BLUE : C.YELLOW
          if (pixels[y]![x] !== expected) throw new Error(`PCM mismatch at tick ${t}, (${x},${y})`)
          checked++
        }
      }
      expect(checked).toBeGreaterThan(850)
      scans.push(pixels.map(row => row[0]).join(''))
    }
    expect(scans.at(-1)).not.toBe(scans.at(-2))
  })

  it('holds a frame across browser refreshes and changes on the next 48K scan', () => {
    expect(frame(0.001)).toEqual(frame(0.018))
    expect(frame(0.001)).not.toEqual(frame(0.021))
  })
})
