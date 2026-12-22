import { K, navy, teal, silver, blue, cyan, white, yellow } from '../paper.mjs'
import { stars, moon, peaks, forest, fir, frost, road, reflection } from '../north.mjs'
import { hauler } from '../lorry.mjs'

export const seed = 1551
export function draw(s) {
  // Thin swept path of the Milky Way, leaving quiet space around the cab.
  stars(s,123,246)
  for (let i=0;i<3500;i++) {
    const x = s.roll(273)
    const spread = (s.random()+s.random()+s.random()-1.5)
    const y = 114-x*0.52+9*Math.sin(x/44)+spread*31
    const ink = Math.abs(spread)>0.42 ? navy : s.pick([blue,navy,teal,teal,silver])
    if (s.random()<0.83) s.dot(x,y,ink)
  }
  moon(s,45,36,13,6)
  for (const [x,y] of [[15,19],[58,74],[82,81],[85,65],[132,31],[181,22],[210,14],[234,36]]) s.glint(x,y,white)
  s.line(211,77,236,63,silver,0.74)
  s.dot(211,76,white)
  peaks(s, [-2,81,22,101,41,95,89,114,128,100,159,109,193,78,215,95,244,71,258,76],
    126,1,teal,navy)
  forest(s,123,16,blue)
  frost(s,125,teal,0.55)
  road(s,121,t=>70+40*Math.sin(t*5)-t*245,t=>8+t*163,teal)
  // Telegraph poles diminishing into the dark.
  for (const [x,y,h] of [[14,166,123],[42,142,58],[62,131,32],[77,127,19]]) {
    s.rect(x-1,y-h,3,h,K)
    s.line(x-2,y-h,x-2,y,silver)
    for (const r of [0,6]) s.line(x-h/10,y-h+r,x+h/10,y-h+r,silver)
  }
  s.path([0,24,17,43,32,70,44,84,53,95,62,99,77,108],teal)
  s.path([0,30,17,49,32,76,44,90,53,101,62,105,77,114],teal,0.74)
  fir(s,249,150,81,teal,-1)
  s.poly([56,166, 119,141, 222,127, 249,142, 175,163, 95,177],K)
  hauler(s,77,164,0.79,1,{parked:true})
  // Turn out all the lamps except a single warm cab window.
  for (let i=0;i<768;i++) {
    const x=i%32*8, y=(i>>5)*8
    if (x>=72 && y>=88 && y<=160 && x<232) s.pin(x,y, x>=152?navy:silver)
  }
  for (let x=96;x<128;x+=8) {
    s.pin(x,120,yellow)
    s.pin(x,128,yellow)
  }
  s.oval(107,123,3,3,K)
  s.poly([102,129,103,125,110,125,113,129],K)
  reflection(s,113,164,27,6,yellow)
  // Discarded can, handle and cap reaching into the empty sky of the road.
  s.poly([31,160,40,151,64,151,68,158,68,183,31,183],K)
  s.path([31,160,40,151,64,151,68,158,68,183,31,183,31,160],silver)
  s.path([43,158,47,154,60,154,62,158,43,158],teal)
  s.path([36,162,63,162,63,179,36,179,36,162],teal)
  s.path([37,163,46,169,46,173,37,178],cyan)
  s.path([62,163,53,169,53,173,62,178],cyan)
  s.line(30,156,37,150,silver)
  s.line(29,154,36,148,silver)
  s.path([33,184,20,188,57,191,74,185,69,183],navy,0.69)
}
