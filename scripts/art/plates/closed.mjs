import { K, navy, teal, silver, blue, red, cyan, white, yellow } from '../paper.mjs'
import { stars, clouds, peaks, frost, snow, reflection } from '../north.mjs'
import { departing } from '../tail.mjs'

export const seed = 1159
export function draw(s) {
  stars(s,58,158)
  for (let i=0;i<15;i++) clouds(s,s.roll(240)-20,s.roll(45),88,navy)
  peaks(s, [-2,50, 39,31, 68,52, 94,26, 142,71, 221,21, 256,69],101,1,teal)
  frost(s,101,teal,0.64)
  // Freight shed, shut loading bays and the clock on the gable.
  s.poly([29,106,29,55,114,52,157,24,239,54,239,107])
  s.path([21,55,113,51,157,24,245,54],silver)
  s.path([24,57,114,54,157,27,242,56],white)
  s.line(26,60,238,60,teal)
  s.line(27,83,238,83,silver,0.85)
  for (let i=0;i<12;i++) {
    const x=34+i*17
    const light=i<8?navy:i===8?yellow:K
    s.rect(x,65,12,13,light,0.79)
    s.line(x+6,64,x+6,78,K)
    s.line(x,71,x+12,71,K)
    s.line(x,79,x+12,79,silver)
    if (i===8) s.pin(x+5,73,yellow)
  }
  for (let x=40;x<224;x+=34) {
    for (let y=88;y<=106;y+=3) s.line(x,y,x+24,y,navy)
    s.path([x,109,x,87,x+25,87,x+25,109],teal)
  }
  s.oval(158,45,13,13,K)
  s.arc(158,45,12,12,white)
  for (let i=0;i<12;i++) s.dot(158+10*Math.sin(i*Math.PI/6),45+10*Math.cos(i*Math.PI/6),silver)
  s.path([158,37,158,45,152,42],yellow)
  s.glint(181,74,yellow)
  // Heavy double steel gates with a locking chain in the middle.
  for (const x of [3,20,110,211,243]) {
    s.rect(x,82,9,65,K)
    s.line(x,82,x,147,white)
    s.line(x+8,82,x+8,147,teal)
    s.line(x-1,82,x+9,82,silver)
  }
  for (const x of [24,114]) {
    s.rect(x,95,96,46,K)
    for (let i=0;i<96;i+=8) {
      s.line(x+i,95,x+i,141,teal)
      s.line(x+i+1,96,x+i+1,140,navy)
    }
    s.path([x,95,x+96,95,x+96,142,x,142,x,95],silver)
    s.line(x,97,x+95,140,silver)
    s.line(x,138,x+95,97,silver)
    s.line(x,118,x+95,118,silver)
  }
  reflection(s,170,145,48,13,red)
  reflection(s,78,148,48,5,red)
  departing(s,37,174,1.18,1)
  for (const x of [94,231]) {
    s.rect(x-1,105,9,65,K)
    s.line(x-1,105,x-1,171,white)
    s.line(x+8,105,x+8,170,teal)
    s.rect(x,102,7,5,red)
    s.pin(x+1,105,red)
  }
  s.rect(96,118,144,16,K)
  for (let i=0;i<18;i++) {
    const x=96+i*8
    for (let j=0;j<12;j++) s.line(x-j/2,120+j,x+5-j/2,120+j,i%2?white:red)
    s.pin(x,121,i%2?white:red)
    s.pin(x,129,i%2?white:red)
  }
  // No entry disc and its frost rim.
  s.oval(170,105,23,23,K)
  s.oval(170,105,20,20,red)
  s.arc(170,105,21,21,silver)
  s.rect(153,101,35,8,K)
  s.rect(155,103,31,4,white)
  for (let x=155;x<187;x+=6) s.pin(x,104,white)
  for (let i=0;i<17;i++) s.arc(123+i*4,131+Math.sin(i/16*Math.PI)*10,3,2,silver)
  s.arc(155,141,5,7,silver)
  s.rect(147,141,17,14,K)
  s.rect(149,143,13,10,yellow)
  s.oval(155,147,2,2,K)
  s.line(155,147,155,151,K)
  snow(s,346,1,1.5)
}
