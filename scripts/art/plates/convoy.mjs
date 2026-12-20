import { K, navy, teal, silver, blue, cyan, white, yellow, violet } from '../paper.mjs'
import { stars, veil, peaks, fir, forest, frost, reflection } from '../north.mjs'
import { hauler } from '../lorry.mjs'
import { cab } from '../cab.mjs'

export const seed = 4009
export function draw(s) {
  veil(s, x=>34-24*Math.sin(x/47),violet,32)
  stars(s,50,154)
  peaks(s, [-2,59, 29,40, 42,44, 75,13, 91,53, 117,23, 140,63, 180,36, 211,44,
    244,11,257,31],79,1,white)
  peaks(s, [-2,25, 55,67, 75,49, 99,68, 132,41, 186,80, 207,58, 244,43, 260,26],
    91,1,cyan,blue)
  forest(s,80,13,teal)
  frost(s,82,silver,0.6)
  // Trace the convoy from the far ridge towards the viewer.
  const path = [10,85, 94,82, 166,79, 205,85, 212,89, 205,95, 152,98, 89,102,
    48,112, 38,120, 45,131, 79,139, 154,151, 215,169, 262,204]
  for (let i=2;i<path.length;i+=2) {
    const [x,y,a,b]=path.slice(i-2,i+2)
    const n=Math.hypot(a-x,b-y)
    for (let j=0;j<=n;j++) {
      const t=j/n, width=1.5+Math.pow((i-2+2*t)/path.length,3)*35
      s.oval(x+(a-x)*t,y+(b-y)*t,width*1.35,width,K)
    }
  }
  for (let i=0;i<34;i++) {
    const x = 56+s.roll(205)
    const y = 131 + 0.12*(x-70)+Math.max(0,x-159)*0.34+s.roll(31)
    s.line(x,y,x+14,y+3,blue,0.51)
  }
  s.path([58,142, 90,151, 142,167, 193,189],cyan,0.87)
  s.path([45,145, 84,155, 145,176, 166,193],white,0.82)
  // Last truck trails around the bend, each pair of lights picks out a different depth.
  for (const [x,y] of [[121,80],[150,80],[176,82]]) {
    s.rect(x-11,y-6,16,6,K)
    s.path([x-11,y-1,x-11,y-6,x-1,y-6,x+5,y-3,x+5,y],teal)
    s.dot(x+4,y-2,yellow)
    s.pin(x+4,y-2,yellow)
  }
  hauler(s,155,95,0.20)
  hauler(s,91,102,0.255)
  for (const [x,y,h] of [[193,130,33],[223,147,58],[215,151,48],[245,157,70],[4,124,56]]) {
    fir(s,x,y,h,teal,-1)
  }
  cab(s,48,125,0.39,blue)
  reflection(s,39,129,20,3)
  reflection(s,60,130,18,3)
  hauler(s,191,169,0.64,-1)
  for (const x of [171,189]) reflection(s,x,167,25,4,yellow)
  for (const [x,y,h] of [[0,186,67],[24,201,60],[64,211,53],[228,205,44],[252,178,42]]) {
    fir(s,x,y,h,teal,x>100?-1:1)
  }
  // Reflector poles.
  for (const [x,y,h] of [[77,163,10],[112,176,14],[157,192,21],[239,154,14]]) {
    s.rect(x-1,y-h,4,h,K)
    s.line(x,y-h,x,y,silver)
    s.rect(x-1,y-h+1,4,3,yellow)
    s.pin(x,y-h+1,yellow)
  }
}
