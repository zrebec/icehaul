/**
 * Strana B, Ice Haul side A. Timings adapted from zdroje/tape.mjs.
 * Keep the original TAP, including the BASIC loader, in the bundle. Audio
 * samples and screen RAM writes share one clock, with no frame-rate drift.
 */
import tapeUrl from '../assets/icehaul-a.tap?url&inline'
import { inlineBytes } from '../assets/bytes.ts'

export const CLOCK = 3_500_000
type Phase = 'pilot' | 'data' | 'gap' | 'done'

function decodeTape(tap: Uint8Array) {
  const blocks: Uint8Array[] = []
  for (let p = 0; p < tap.length;) {
    const length = tap[p]! | (tap[p + 1]! << 8)
    p += 2
    const block = tap.subarray(p, p + length)
    if (length < 2 || block.length !== length || block.reduce((a, b) => a ^ b, 0) !== 0) {
      throw new Error('Damaged TAP block')
    }
    blocks.push(block)
    p += length
  }
  if (blocks.length !== 4 || blocks[3]!.length !== 6914 || blocks[3]![0] !== 255) {
    throw new Error('Expected BASIC and SCREEN$')
  }

  const byteEnds = new Uint32Array(6912)
  const phases: { start: number; phase: Phase }[] = []
  const ends: number[] = []
  const levels: number[] = []
  let screenStart = 0
  let ticks = 0
  let level = 1
  function pulse(size: number) {
    ticks += size
    ends.push(ticks)
    levels.push(level)
    level = -level
  }

  for (const [index, bytes] of blocks.entries()) {
    if (index > 0) {
      // TAP carries no silence. Strana B uses exactly 1 s between blocks.
      phases.push({ start: ticks, phase: 'gap' })
      levels.push(0)
      ends.push(ticks += CLOCK)
      level = 1
    }
    phases.push({ start: ticks, phase: 'pilot' })
    const count = bytes[0] === 0 ? 8063 : 3223
    for (let n = 0; n < count; n++) pulse(2168)
    pulse(667)
    pulse(735)
    phases.push({ start: ticks, phase: 'data' })
    if (index === 3) screenStart = ticks / CLOCK
    for (const [i, byte] of bytes.entries()) {
      for (let bit = 128; bit; bit >>= 1) {
        const half = byte & bit ? 1710 : 855
        pulse(half)
        pulse(half)
      }
      // Flag and checksum take time but do not reach display memory.
      if (index === 3 && i > 0 && i < bytes.length - 1) byteEnds[i - 1] = ticks
    }
    pulse(3500)
  }
  phases.push({ start: ticks, phase: 'done' })
  return {
    screen: blocks[3]!.subarray(1, -1), screenStart, byteEnds, phases, ticks, duration: ticks / CLOCK,
    ends: Uint32Array.from(ends), levels: Int8Array.from(levels),
  }
}

export const sideA = decodeTape(inlineBytes(tapeUrl))
type Tape = typeof sideA

export function tapeAt(tape: Tape, seconds: number): { phase: Phase; bytes: number } {
  const t = Math.round(seconds * CLOCK)
  let phase: Phase = 'pilot'
  for (const step of tape.phases) {
    if (step.start > t) break
    phase = step.phase
  }
  return { phase, bytes: upperBound(tape.byteEnds, t) }
}

/** First pulse (or byte) whose end has not yet been reached. */
export function upperBound(ends: Uint32Array, t: number): number {
  let lo = 0
  let hi = ends.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (ends[mid]! <= t) lo = mid + 1
    else hi = mid
  }
  return lo
}

/** Raster y of a 32-byte run written in Spectrum memory order. */
export function screenRow(row: number): number {
  return (row & 192) | ((row & 7) << 3) | ((row >> 3) & 7)
}

/** The square wave at the device's sample rate, including the three gaps. */
export function tapePCM(tape: Tape, rate: number): Float32Array<ArrayBuffer> {
  const pcm = new Float32Array(Math.ceil(tape.duration * rate))
  let edge = 0
  for (let i = 0; i < pcm.length; i++) {
    const t = i * CLOCK / rate
    while (tape.ends[edge]! <= t) edge++
    pcm[i] = tape.levels[edge]!
  }
  return pcm
}
