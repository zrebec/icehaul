import { K, navy, teal, silver, blue, red, green, cyan, white, yellow, gold } from '../paper.mjs'
import { stars, veil, peaks, forest, frost, road, reflection } from '../north.mjs'
import { hauler } from '../lorry.mjs'

export const seed = 10000
export function draw(s) {
  veil(s, x=>38+13*Math.cos(x/27),blue,28)
  veil(s, x=>31+17*Math.cos(x/30),green,34)
  stars(s,69,150)
  peaks(s, [-1,24, 31,60, 53,41, 90,78, 124,55, 162,91, 214,64, 234,66,257,35],
    119,1,white,navy)
  forest(s,116,31,teal)
  frost(s,118,teal,0.84)
  road(s,116, t=>180-138*t, t=>38+225*t,cyan)
  for (const x of [198,232]) reflection(s,x,166,35,7)
  const x = 56, y = 52
  // Forked silk ribbons and a milled, scalloped medallion.
  for (const k of [-1,1]) {
    const poly = [x+6*k,76,x+15*k,119,x+26*k,105,x+39*k,112,x+26*k,70]
    s.poly(poly,K)
    s.poly([x+9*k,76,x+16*k,116,x+26*k,102,x+36*k,108,x+24*k,70],
      (a,b)=>s.tone(a,b,0.74,red))
    s.line(x+14*k,80,x+18*k,107,red)
  }
  s.oval(x,y,49,49,K)
  const rim = []
  for (let i=0;i<64;i++) {
    const a=2*Math.PI*i/64, r=i%2?40:46
    rim.push(x+Math.cos(a)*r,y+Math.sin(a)*r)
  }
  s.poly(rim,(a,b)=>s.tone(a,b,a+b<110?0.86:0.57,yellow))
  s.oval(x,y,37,37,K)
  for (const r of [36,34,29]) s.arc(x,y,r,r,yellow)
  for (let i=0;i<40;i++) {
    const a=2*Math.PI*i/40
    s.dot(x+31*Math.cos(a),y+31*Math.sin(a),gold)
  }
  for (let i=0;i<6;i++) {
    const a=Math.PI*i/3
    s.line(x,y-17,x+Math.cos(a)*8,y-17+Math.sin(a)*8,yellow)
    for (const f of [-1,1]) s.line(x+Math.cos(a)*4,y-17+Math.sin(a)*4,
      x+Math.cos(a+f*0.49)*7,y-17+Math.sin(a+f*0.49)*7,yellow)
  }
  for (const dx of [-11,0,11]) s.glint(x+dx,y+18-Math.abs(dx)/4,yellow,2)
  // Large hand-cut numerals in the seal.
  s.poly([x-21,49,x-15,44,x-11,44,x-11,59,x-8,59,x-8,62,x-21,62,x-21,59,x-17,59,x-17,50,x-21,53],yellow)
  for (const dx of [-6,9]) {
    const a = x+dx
    s.poly([a,47,a+3,44,a+9,44,a+12,47,a+12,59,a+9,62,a+3,62,a,59],yellow)
    s.rect(a+4,48,5,11,K)
    s.line(a+5,47,a+7,47,K)
  }
  s.glint(25,24,white,7)
  s.pin(25,24,white)
  s.glint(87,78,white,4)
  // A low-angle portrait under the northern lights.
  s.poly([29,151,108,138,248,158,242,173,169,179,93,167],K)
  hauler(s,236,169,1.10,-1)
  s.glint(198,148,yellow,6)
  s.glint(230,148,yellow,6)
  s.glint(167,72,white,3)
}
