import { K, navy, teal, silver, blue, cyan, white, yellow, violet } from '../paper.mjs'
import { stars, moon, veil, peaks, forest, reflection } from '../north.mjs'
import { hauler } from '../lorry.mjs'

export const seed = 1202
export function draw(s) {
  veil(s, x => 28 + 12 * Math.sin(x / 31) + x * 0.06, violet, 31, 0.75)
  veil(s, x => 22 + 15 * Math.sin(x / 28) + x * 0.07, blue, 22)
  stars(s, 64, 130)
  moon(s, 206, 35, 18)
  peaks(s, [-2,53, 18,34, 41,65, 64,49, 98,83, 142,54, 185,77, 220,44, 230,56, 254,34, 258,38],
    97, 1, cyan)
  forest(s, 96, 13, blue)
  s.rect(0, 98, 256, 2, silver, 0.86)

  // A black mirror filmed with shallow horizontal scratches.
  for (let y = 100; y < 192; y++) {
    for (let x = 0; x < 256; x++) {
      const sample = s.at(x + s.roll(3), 194 - y + s.roll(3))
      if (sample && s.random() < 0.6 - (y - 100) / 210) s.dot(x, y, blue)
    }
    const a = s.roll(245)
    s.line(a, y, a + s.roll(38), y, s.pick([teal, navy, cyan]), 0.56)
  }
  reflection(s, 206, 99, 73, 12, silver)
  s.poly([7,147, 112,151, 236,116, 179,110, 43,116], K)
  for (let i=0;i<80;i++) {
    const x = 99 + s.roll(167), y = 143 - Math.round((x-99)/5) + s.roll(12)
    s.line(x, y, x + s.roll(20), y - 2, blue, 0.47)
  }
  for (const x of [36,64]) reflection(s, x, 140, 50, 5, yellow)
  hauler(s, 32, 143)
  // Jagged stress fractures radiate from the loaded front axle.
  function crack(points, ink, near) {
    for (let i=0;i<points.length-2;i+=2) {
      const [x,y,u,v]=points.slice(i,i+4)
      const width = near && y > 157 ? 4 : 1
      for (let j=-width;j<=width;j++) s.line(x+j,y,u+j,v,K)
      s.line(x-width-1,y,u-width-1,v,ink,0.88)
      s.line(x+width,y+1,u+width,v+1,cyan,0.69)
      for (let j=0;j<5;j++) s.dot(x+s.roll(8)-4,y+s.roll(4),silver)
    }
  }
  crack([81,144, 96,149, 123,148, 127,154, 151,158, 146,165, 181,174, 193,194],white,true)
  crack([148,165, 172,161, 197,163, 206,150, 227,145, 251,127],teal,false)
  crack([124,149, 139,142, 168,141, 183,132, 212,129, 224,119, 252,118],cyan,false)
  crack([151,158, 140,156, 97,164, 75,164, 55,174, 32,171, 4,193],teal,false)
  crack([94,164, 109,173, 95,175, 82,192],blue,true)
  crack([69,147, 50,150, 29,149, 5,154, -2,151],silver,false)
  s.glint(153,157,white,3)
}
