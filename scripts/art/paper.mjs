// Original drawings in screen coordinates. A colour is a proposed INK for the
// containing cell. Dark cuts in the drawing always expose the black PAPER.
export const K = 0, navy = 1, rust = 2, plum = 3, pine = 4, teal = 5, gold = 6, silver = 7
export const blue = 9, red = 10, violet = 11, green = 12, cyan = 13, yellow = 14, white = 15
const matrix = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const level = (x, y) => (matrix[(x & 3) + ((y & 3) << 2)] + 0.5) / 16
const { round, floor, ceil, max, abs, sin, cos, PI } = Math

// A small, deterministic pen plotter. Integer points only, no filtering.
export class Paper {
  pixels = new Uint8Array(256 * 192)
  inks = new Uint8Array(32 * 24)
  constructor(seed) { this.seed = seed }

  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 2 ** 32
  }

  roll(n) { return floor(this.random() * n) }
  pick(list) { return list[this.roll(list.length)] }
  tone(x, y, density, ink, grain = 0.16) {
    return level(x, y) + grain * (this.random() - 0.5) < density ? ink : K
  }

  pin(x, y, ink) {
    if (x >= 0 && x < 256 && y >= 0 && y < 192) this.inks[(y >> 3) * 32 + (x >> 3)] = ink
  }

  at(x, y) { return this.pixels[round(y) * 256 + round(x)] ?? K }
  dot(x, y, ink) {
    x = round(x)
    y = round(y)
    if (x >= 0 && x < 256 && y >= 0 && y < 192) {
      this.pixels[y * 256 + x] = typeof ink === 'function' ? ink(x, y) : ink
    }
  }

  rect(x, y, w, h, ink, coverage = 1) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (coverage === 1 || this.random() < coverage) this.dot(x + i, y + j, ink)
    }
  }

  line(x, y, u, v, ink, coverage = 1) {
    const n = max(1, ceil(abs(x - u)), ceil(abs(y - v)))
    for (let i = 0; i <= n; i++) {
      if (coverage === 1 || this.random() < coverage) {
        this.dot(x + (u - x) * i / n, y + (v - y) * i / n, ink)
      }
    }
  }

  path(points, ink, coverage = 1) {
    for (let i = 2; i < points.length; i += 2) {
      this.line(points[i - 2], points[i - 1], points[i], points[i + 1], ink, coverage)
    }
  }

  poly(points, ink) {
    const ys = points.filter((_, i) => i % 2)
    for (let y = floor(Math.min(...ys)); y <= ceil(max(...ys)); y++) {
      const crossings = []
      for (let i = 0; i < points.length; i += 2) {
        const j = (i + 2) % points.length
        const a = points[i + 1], b = points[j + 1]
        if ((a <= y && b > y) || (b <= y && a > y)) {
          crossings.push(points[i] + (y - a) * (points[j] - points[i]) / (b - a))
        }
      }
      crossings.sort((a, b) => a - b)
      for (let i = 0; i < crossings.length; i += 2) {
        for (let x = ceil(crossings[i]); x <= floor(crossings[i + 1]); x++) this.dot(x, y, ink)
      }
    }
    this.path([...points, points[0], points[1]], ink)
  }

  oval(x, y, rx, ry, ink) {
    for (let j = -floor(ry); j <= ry; j++) {
      const span = floor(rx * Math.sqrt(1 - (j / ry) ** 2))
      for (let i = -span; i <= span; i++) this.dot(x + i, y + j, ink)
    }
  }

  arc(x, y, rx, ry, ink, start = 0, end = 360, coverage = 1) {
    for (let i = start; i <= end; i += 28 / max(rx, ry)) {
      if (coverage === 1 || this.random() < coverage) {
        this.dot(x + cos(i * PI / 180) * rx, y + sin(i * PI / 180) * ry, ink)
      }
    }
  }

  glint(x, y, ink = white, r = 2) {
    this.line(x - r, y, x + r, y, ink)
    this.line(x, y - r, x, y + r, ink)
  }

  // Resolve the attribute before committing the 64 bits. Preserve the mask
  // through colour clashes. Every 1 in the cell takes its selected ink.
  screen() {
    const bytes = Buffer.alloc(6912)
    for (let by = 0; by < 24; by++) for (let bx = 0; bx < 32; bx++) {
      const votes = Array(16).fill(0)
      for (let j = 0; j < 8; j++) {
        const y = by * 8 + j
        let bits = 0
        for (let i = 0; i < 8; i++) {
          const pixel = this.at(bx * 8 + i, y)
          if (pixel !== K) votes[pixel]++
          bits = 2 * bits + Number(pixel !== K)
        }
        bytes[((y & 192) << 5) | ((y & 7) << 8) | ((y & 56) << 2) | bx] = bits
      }
      const cell = by * 32 + bx
      const ink = this.inks[cell] || votes.indexOf(max(...votes))
      bytes[6144 + cell] = (ink > 7 ? 64 : 0) | (ink & 7)
    }
    return bytes
  }
}
