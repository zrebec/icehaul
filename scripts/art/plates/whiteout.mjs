import { K, navy, teal, silver, cyan, white, yellow } from '../paper.mjs'
import { snow, fir } from '../north.mjs'
import { cab } from '../cab.mjs'

export const seed = 3008
export function draw(s) {
  // A diagonal white squall rolls down over the top of the tractor.
  s.rect(0,0,256,192,(x,y) => {
    const swirl = 0.1*Math.sin(y/9+x/21) + 0.09*Math.sin(x/6+y/4)
    const density = 0.83 - Math.sin(Math.PI*y/182)*0.63 + swirl
    return s.tone(x,y,density,y<54?white:teal,0.9)
  })
  for (let i=0;i<62;i++) {
    const x = s.roll(350), y=s.roll(120)-10
    s.line(x,y,x-75,y+23,s.pick([white,navy,K]),0.53)
  }
  for (const x of [3,17,189,208,233,248]) fir(s,x,124,36+s.roll(75),silver)
  s.poly([107,101,149,101,254,192,15,192],(x,y)=>s.tone(x,y,0.21+0.12*Math.sin(y/3),navy,0.88))
  s.oval(123,143,72,8,K)
  for (const sign of [-1,1]) {
    const x = 125+sign*37
    // Broken cones of light. Black cuts leave wheel tracks through the lit snow.
    s.poly([x-6,122, x+6,122, x+sign*145,184, x-sign*25,193],
      (a,b)=>s.tone(a,b,0.94-(b-122)/86,s.pick([white,white,yellow]),0.48))
    for (let j=0;j<20;j++) {
      const t=s.roll(125)
      s.line(x,122,x+sign*t,144+s.roll(42),white,0.74)
    }
    for (let j=0;j<12;j++) {
      const w = 3+s.roll(8)
      s.line(x+sign*w,144,x+sign*(76+w*3),192,K,0.62)
    }
  }
  cab(s,125,138,1.18)
  for (const sign of [-1,1]) {
    const x = 125+sign*32
    s.glint(x,123,yellow,9)
    s.line(x-25,123,x+25,123,yellow,0.88)
    s.line(x-8,130,x+8,116,yellow,0.75)
    for (let j=0;j<=4;j++) {
      const px=x+sign*(6+j*8), py=128+j*5
      s.pin(px,py,yellow)
      s.pin(px+sign*7,py,yellow)
    }
    s.pin(x-4,123,yellow)
    s.pin(x+5,123,yellow)
  }
  snow(s,590,-3,4)
  for (let i=0;i<35;i++) {
    const x = s.roll(280), y=s.roll(184)
    s.line(x,y,x-31,y+10,white,0.85)
  }
  s.poly([121,162,117,178,126,178,127,162],(x,y)=>s.tone(x,y,0.78,silver))
  s.pin(120,174,silver)
}
