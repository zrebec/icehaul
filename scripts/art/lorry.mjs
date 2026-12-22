import { K, navy, teal, silver, blue, red, cyan, white, yellow } from './paper.mjs'

// Nose to the left, single front axle and tandem drive. All contours and
// reflections are placed by hand, relative to the front ground contact.
export function hauler(s, x, y, scale = 1, facing = 1, { trailer = true, parked = false } = {}) {
  const xx = i => Math.round(x + i * scale * facing)
  const yy = j => Math.round(y + j * scale)
  const coords = a => a.map((v, i) => i % 2 ? yy(v) : xx(v))
  const line = (a, c = silver, d = 1) => s.path(coords(a), c, d)
  const panel = (a, c = K) => s.poly(coords(a), c)
  const lamp = (i, j, ink) => { if (scale >= 0.6) s.pin(xx(i), yy(j), ink) }
  const shade = (d, ink) => (a, b) => s.tone(a, b, d, ink)
  const wheel = (a, b, r, w) => {
    const cx = xx(a), cy = yy(b), h = Math.max(2, r * scale), u = Math.max(1, w * scale)
    s.oval(cx, cy, u + 1, h + 1, K)
    s.arc(cx, cy, u, h, silver, 110, 345, 0.74)
    s.arc(cx, cy, u - 1, h - 2, teal, 40, 230, 0.45)
    s.oval(cx, cy, u * 0.53, h * 0.52, shade(0.55, silver))
    s.arc(cx, cy, u * 0.54, h * 0.52, silver, 90, 255)
    s.oval(cx, cy, u * 0.25, h * 0.32, K)
    s.dot(cx, cy + 1, white)
  }
  if (trailer) {
    // Corrugated blue sides converge towards the distant axles.
    panel([75,-82, 105,-84, 191,-70, 191,-32, 92,-16, 75,-20])
    panel([98,-81, 188,-69, 188,-36, 98,-22], shade(0.32, navy))
    line([74,-80, 104,-84, 191,-70, 191,-32, 95,-17], cyan)
    line([99,-81, 188,-68, 188,-35, 96,-20], blue)
    line([98,-78, 186,-66], silver, 0.68)
    line([99,-27, 186,-39], cyan, 0.92)
    for (let a = 102; a < 188; a += a < 135 ? 5 : 4) {
      const t = (a - 100) / 88
      line([a,-79+13*t, a,-24-13*t], K)
      line([a+1,-79+13*t, a+1,-24-13*t], t < 0.15 ? cyan : blue, 0.82)
    }
    // Painted eight-point ice crystal on the curtain.
    panel([116,-71, 150,-66, 150,-39, 116,-35], K)
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3, dx = Math.sin(a), dy = Math.cos(a)
      line([132,-53, 132+dx*15,-53+dy*15], cyan)
      for (const k of [-1, 1]) line([132+dx*8,-53+dy*8, 132+dx*11+dy*k*4,-53+dy*11-dx*k*4], teal)
    }
    for (let a = 100; a < 190; a += 11) line([a,-20-(a-100)*0.15, a+3,-20-(a-100)*0.15], yellow)
    for (const a of [159, 170, 181]) wheel(a, -25 - (a-159)*0.13, 8, 5)
    line([186,-38, 190,-38, 190,-34, 186,-34], red)
  }

  panel([3,-32, 7,-39, 16,-41, 20,-63, 23,-68, 38,-70, 44,-77, 76,-76,
    90,-71, 94,-28, 114,-24, 114,-14, 56,-5, 0,-6])
  for (const a of [82, 96, 110]) wheel(a,-14-(a-82)*0.13,10,7)
  // Sleeper, louvres and tall paired stacks.
  panel([55,-74, 73,-75, 88,-70, 88,-32, 61,-30], shade(0.38, red))
  line([32,-67, 45,-77, 73,-77, 90,-71, 90,-31, 63,-28], red)
  line([45,-76, 72,-76, 87,-71], silver)
  for (let j = -62; j <= -52; j += 3) line([65,j, 82,j+1], K)
  line([68,-46, 84,-46, 85,-34, 68,-33, 68,-46], red)
  for (const a of [25, 62]) {
    panel([a,-87, a+4,-89, a+5,-30, a,-30])
    line([a,-65, a,-87, a+4,-89], silver)
    line([a+3,-88, a+3,-35], silver, 0.77)
    line([a+1,-85, a+1,-31], white)
    for (const b of [-61,-58,-40,-37]) line([a-1,b, a+5,b], silver)
  }
  // Cab roof, visor, windscreens, door and mirror stalks.
  panel([12,-41, 16,-62, 23,-68, 49,-68, 60,-61, 61,-28, 44,-22, 38,-39])
  panel([14,-60, 19,-66, 49,-67, 58,-62, 56,-59], red)
  line([17,-66, 48,-68, 59,-63], white)
  line([10,-60, 15,-63, 49,-63, 55,-60], yellow)
  for (const a of [17,24,31,38,45]) line([a,-65,a+1,-65], yellow)
  panel([14,-43, 17,-58, 46,-58, 45,-43], shade(0.34, teal))
  line([15,-42, 17,-59, 47,-59, 46,-43, 14,-42], cyan)
  line([31,-58, 30,-42], silver)
  for (const a of [18,22,39,41]) line([a,-55, a+4,-49], cyan, 0.62)
  line([17,-45, 28,-49], K)
  line([32,-45, 44,-48], K)
  panel([49,-59, 58,-57, 59,-43, 48,-42], shade(0.54, cyan))
  panel([48,-41, 59,-42, 60,-25, 48,-23], shade(0.68, red))
  line([49,-59, 59,-57, 61,-25, 48,-22, 49,-59], silver)
  line([55,-39, 58,-39], white)
  for (const a of [7, 51]) {
    line([a+6,-55, a,-54, a,-43, a+5,-42], silver)
    panel([a-2,-54, a+1,-54, a+1,-45, a-2,-45])
    line([a-1,-54, a-1,-46], white)
  }
  if (scale >= 0.9) {
    for (const a of [18,26,34,42]) lamp(a, -49, cyan)
    line([13,-60, 50,-60], K)
    line([15,-42, 44,-42], K)
  }
  // Bonnet and red wheel arch.
  panel([1,-32, 14,-42, 43,-42, 49,-32, 48,-21, 33,-22, 30,-34], shade(0.67, red))
  line([2,-32, 14,-42, 45,-42, 51,-32], red)
  line([14,-42, 45,-42], K)
  line([4,-33, 32,-33, 43,-41], white)
  line([34,-30, 45,-37], K)
  for (let i=0;i<6;i++) line([35+i*2,-28-i, 35+i*2,-23-i], K)
  wheel(50,-11,11,8)
  line([37,-13, 38,-19, 43,-24, 50,-26, 57,-23, 61,-15], red)
  line([37,-16, 39,-21, 43,-25, 50,-27, 57,-24], red)
  line([62,-22, 78,-25, 78,-16, 62,-13, 62,-22], silver)
  line([63,-20, 77,-23], silver, 0.8)
  line([62,-13, 78,-16], white)
  for (const a of [64,73]) line([a,-23, a,-15], silver)
  // Grille bars, lights, bumper and the two shadowed front tyres.
  panel([0,-31, 32,-31, 36,-16, 35,-7, 1,-7])
  line([8,-14, 8,-32, 28,-32, 28,-14, 8,-14], white)
  for (let a=10;a<=26;a+=3) line([a,-30, a,-15], silver)
  line([9,-27, 27,-27], K)
  line([9,-20, 27,-20], K)
  line([16,-25, 20,-25, 20,-23, 16,-23], silver)
  for (const a of [1,30]) {
    panel([a,-22, a+6,-22, a+6,-17, a,-17], parked ? silver : yellow)
    line([a+3,-21, a+3,-18], K)
    lamp(a+2,-19, parked ? silver : yellow)
  }
  line([0,-14, 37,-14, 37,-9, 0,-9, 0,-14], silver)
  line([2,-12, 35,-12], white, 0.63)
  line([14,-10, 22,-10], yellow)
  for (const a of [3,27]) {
    panel([a,-8, a+8,-8, a+7,-2, a,-2])
    line([a,-8, a,-3, a+7,-3], silver, 0.52)
  }
  if (!parked) for (const a of [4,33]) s.glint(xx(a),yy(-19),yellow,roundScale(4 * scale))
}

const roundScale = size => Math.max(1, Math.round(size))
