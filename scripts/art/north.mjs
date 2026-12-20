import { K, navy, teal, silver, blue, cyan, white, yellow } from './paper.mjs'
const { round, max, abs, sin, cos, sqrt } = Math

export function stars(s, depth, count = 140) {
  for (let i = 0; i < count; i++) s.dot(s.roll(256), s.roll(depth), s.pick([teal, navy, silver, white]))
  for (let i = 0; i < 6; i++) s.glint(5 + s.roll(245), 4 + s.roll(depth - 8), white, 1 + s.roll(2))
}

export function moon(s, x, y, radius, crescent = 0) {
  for (let r = radius + 16; r > radius; r--) {
    s.arc(x, y, r, r, navy, 0, 360, 0.19 * (1 - (r - radius) / 16) ** 2)
  }
  s.oval(x, y, radius, radius, white)
  if (crescent) s.oval(x + crescent, y - abs(crescent) / 2, radius, radius, K)
  else {
    s.oval(x - 0.26 * radius, y - 0.35 * radius, radius * 0.26, radius * 0.12,
      (i, j) => s.tone(i, j, 0.65, silver))
    s.arc(x, y, radius - 2, radius - 2, K, 106, 175, 0.46)
  }
}

export function veil(s, line, ink, height = 28, strength = 1) {
  // Torn, vertically striated aurora, with a bright folded hem.
  for (let x = 0; x < 256; x++) {
    const base = round(line(x))
    const fold = (1 + sin(x * 0.34 + cos(x / 8) * 3)) / 2
    const h = height * (0.85 + 0.25 * sin(x / 10) + 0.36 * s.random())
    for (let j = 0; j < h; j++) {
      const t = j / h
      const light = (0.45 + 0.49 * fold) * (1 - t) ** 1.8
      if (s.tone(x, j, strength * light, ink, 0.45)) s.dot(x + j * 0.11, base - j, ink)
    }
    if (s.random() < 0.8 * strength) s.dot(x, base + 1, ink)
  }
}

export function clouds(s, x, y, w, ink, rows = 9) {
  for (let i = 0; i < rows; i++) {
    const a = x + s.roll(w * 0.5)
    const b = y + s.roll(1 + rows * 0.75)
    s.line(a, b, a + s.roll(w / 2), b - s.roll(2), ink, 0.28 + s.random() * 0.52)
  }
}

// Piecewise-linear snow line with broken ridges and a darker wall below.
// Each point gives a peak or saddle. Positive light exposes the right slope.
export function peaks(s, skyline, floor, light = 1, ice = silver, shadow = navy) {
  for (let i = 0; i < skyline.length - 2; i += 2) {
    const [x0, top, x1, bottom] = skyline.slice(i, i + 4)
    const lit = (bottom - top) * light > 0
    const tilt = (bottom - top) / (x1 - x0)
    for (let x = x0; x < x1; x++) {
      const edge = top + (x - x0) * tilt
      const y0 = round(edge + 1.5 * sin(x * 0.39) + 0.8 * sin(x * 1.3) + s.random() * 1.6)
      const height = max(3, floor - y0)
      for (let y = y0; y < floor; y++) {
        const h = y - y0
        const ridge = x - light * y * 0.59 + 0.95 * sin(y * 0.28)
        const cut = sin(ridge * 0.58) + 0.46 * cos(ridge * 1.22) + 0.7 * sin(ridge / 5)
        const intensity = (lit ? 0.76 : 0.26) - h / height * 1.38 + cut * 0.31
        if (h < 1 || s.random() < intensity) s.dot(x, y, ice)
        else if (cut > 1.32 && h < height * 0.6) s.dot(x, y, shadow)
        else s.dot(x, y, s.tone(x, y, max(0, 0.18 + h / height * 0.32 - 0.28 * cut), shadow, 0.65))
      }
    }
  }
}

export function fir(s, x, base, height, ink = teal, side = 1) {
  const size = height / 5
  const top = base - height
  for (let i = 0; i < height; i++) {
    const width = (0.09 + i / height) * size
    const branch = (i % max(3, round(height / 6))) / max(3, round(height / 6))
    const r = round(width * (0.4 + 0.48 * branch + s.random() * 0.28))
    const y = top + i
    s.line(x - r, y, x + r, y, K)
    if (ink) {
      s.line(x + side, y, x + r * side, y, ink, 0.14 + branch * 0.3)
      if (branch > 0.35) s.dot(x - r * side, y, ink)
    }
  }
  s.line(x, top, x, base + 2, K)
}

export function forest(s, y, height, ink = navy, start = 0, end = 256) {
  for (let x = start; x < end; x += 2 + s.roll(max(2, height / 3))) {
    fir(s, x, y + s.roll(3), height / 2 + s.roll(height), ink)
  }
}

export function frost(s, top, ink = teal, light = 0.42) {
  for (let y = top; y < 192; y++) {
    const d = (y - top) / (192 - top)
    const density = light * (1 - 0.54 * d) + s.random() * 0.2
    for (let x = 0; x < 256; x++) {
      const c = sin(x / 22 - y / 3) + sin(y * 0.45 + x / 43)
      s.dot(x, y, s.tone(x, y, density + 0.10 * c, ink, 0.45))
    }
    s.line(s.roll(200), y, s.roll(90) + 166, y, s.pick([K, navy, cyan]), 0.24)
  }
}

export function reflection(s, x, y, h, width, ink = yellow) {
  for (let j = 0; j < h; j++) {
    const r = width * (0.41 + 0.9 * s.random()) * (1 + j / h)
    const cx = x + s.roll(4) - 2
    if (s.random() < 0.25) continue
    s.line(cx - r - 2, y + j, cx + r + 2, y + j, K, 0.88)
    s.line(cx - r, y + j, cx + r, y + j, ink, 0.77 - 0.6 * j / h)
  }
}

export function snow(s, count, wind = -1, stretch = 2) {
  for (let i = 0; i < count; i++) {
    const x = s.roll(256), y = s.roll(192)
    const length = round((s.random() ** 3) * stretch)
    s.line(x, y, x + length * wind, y + length, s.pick([silver, cyan, white]), 0.8)
  }
}

// Roadside snowbanks, kerbs, a dashed line and reflected wheel tracks.
export function road(s, top, center, half, ink = cyan) {
  for (let y = top; y < 192; y++) {
    const t = (y - top) / (192 - top)
    const x = round(center(t)), w = round(half(t))
    s.line(x - w, y, x + w, y, K)
    for (const sign of [-1, 1]) {
      const edge = x + sign * w
      s.line(edge, y, edge + sign * (s.roll(4 + 8 * t) + 2), y, ink, 0.89)
      s.line(edge - sign * (1 + t * 5), y, edge, y, white, 0.77)
      for (const lane of [0.25, 0.71]) {
        const tyre = x + sign * w * lane
        s.line(tyre - 2 - 7 * t, y, tyre + 1 + 6 * t, y, blue, 0.4)
      }
    }
    if (floorPhase(t)) s.line(x - 1 - t * 2, y, x + 1 + t * 2, y, silver, 0.9)
  }
}

function floorPhase(t) { return Math.floor(12 * sqrt(t)) % 2 === 0 }
