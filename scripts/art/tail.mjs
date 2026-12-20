import { K, navy, teal, silver, blue, red, cyan, white, yellow } from './paper.mjs'

// High three-quarter rear view. Origin at the rear axle, doors in the shade.
export function departing(s, x, y, size = 1, side = 1) {
  const xx = i => Math.round(x + size * side * i)
  const yy = j => Math.round(y + size * j)
  const coords = a => a.map((v, i) => i % 2 ? yy(v) : xx(v))
  const stroke = (a, c = silver, d = 1) => s.path(coords(a), c, d)
  const panel = (a, c = K) => s.poly(coords(a), c)
  const shade = (d, ink) => (a, b) => s.tone(a, b, d, ink)
  panel([-23,-6, 43,-43, 62,-42, 59,-30, 5,0, -21,-1])
  // Cab on the far end of the chassis, chimney and small amber sidelights.
  panel([29,-66, 49,-64, 59,-57, 61,-39, 57,-33, 40,-29], shade(0.65, red))
  stroke([44,-65, 50,-65, 60,-57, 60,-43, 61,-39, 58,-34, 41,-29], silver)
  panel([52,-59, 57,-56, 58,-50, 52,-49])
  stroke([52,-57, 56,-55, 56,-51, 52,-51], cyan)
  stroke([49,-44, 49,-69, 51,-70, 51,-43], silver)
  stroke([54,-47, 57,-47], white)
  stroke([60,-44, 62,-44, 62,-42], yellow)
  // Roof and long visible side.
  panel([-23,-51, 24,-75, 43,-72, 43,-28, 19,-7, -23,-7])
  panel([-22,-52, 23,-75, 43,-72, 19,-52], shade(0.65, teal))
  stroke([-22,-52, 23,-75, 43,-72, 19,-52, -22,-52], white)
  for (let i=0;i<5;i++) stroke([-16+i*7,-53, 24+i*4,-73+i*0.4], cyan,0.65)
  panel([19,-49, 42,-69, 42,-30, 19,-10], shade(0.36, navy))
  for (let i=20;i<44;i+=3) {
    stroke([i,-51-(i-20)*0.84, i,-11-(i-20)*0.77], blue)
    stroke([i+1,-51-(i-20)*0.84, i+1,-11-(i-20)*0.77], cyan,0.42)
  }
  stroke([19,-51, 44,-72, 44,-29, 19,-9], cyan)
  stroke([19,-16, 44,-33], teal)
  // Door joints, rivets, hinges and plate.
  panel([-23,-52, 19,-52, 19,-10, -23,-10])
  stroke([-23,-10, -23,-52, 19,-52, 19,-10, -23,-10], silver)
  for (const i of [-20,-3,0,16]) stroke([i,-50, i,-17], blue)
  for (const i of [-17,12]) {
    stroke([i,-49, i,-17], silver,0.76)
    stroke([i-2,-27, i+2,-27], white)
  }
  for (const j of [-47,-34,-22]) {
    stroke([-22,j,-19,j],white)
    stroke([15,j,18,j],white)
  }
  if (size > 0.6) {
    for (const [a,b] of [[-11,-38],[-11,-29],[-1,-43],[-1,-24],[9,-38],[9,-29]]) {
      stroke([-1,-34,a,b],cyan)
      stroke([(a-1)/2,(b-34)/2,a-2,b+1],teal,0.82)
    }
  }
  stroke([-21,-16, 17,-16], white)
  stroke([-7,-13, 3,-13], yellow)
  for (const i of [-15,10,26,34,52]) {
    const j = i < 20 ? -5 : -5 - (i-12)*0.78
    s.oval(xx(i), yy(j), 4*size, 6*size, K)
    s.arc(xx(i), yy(j), 3*size, 6*size, silver, 20, 200, 0.72)
    s.arc(xx(i), yy(j), 2*size, 3*size, teal, 130, 300, 0.75)
  }
  for (const i of [-18,14]) {
    panel([i-3,-14, i+3,-14, i+3,-10, i-3,-10],red)
    if (size >= 0.34) s.pin(xx(i), yy(-12), red)
    stroke([i,-14, i,-10], K)
  }
  stroke([-20,-8, 16,-8], white)
}
