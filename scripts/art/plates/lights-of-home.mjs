import { K, navy, teal, silver, blue, green, cyan, white, yellow, red } from '../paper.mjs'
import { stars, veil, peaks, frost, fir, forest, reflection } from '../north.mjs'
import { cottage } from '../village.mjs'
import { hauler } from '../lorry.mjs'

export const seed = 2506
export function draw(s) {
  veil(s, x => 49+18*Math.sin(x/35+3),teal,54)
  veil(s, x => 28+24*Math.sin(x/32+2.7),green,40)
  stars(s,58,140)
  peaks(s, [-1,51, 24,28, 68,72, 81,57, 90,64, 107,35, 122,59, 132,41,
    160,64, 172,51, 204,82, 241,32, 257,46],99,-1,cyan,navy)
  forest(s,103,23,blue)
  frost(s,104,silver,0.6)
  // Boot tracks, a snow bank and a curl of lit windows.
  for (let y=112;y<192;y++) {
    const w = (y-105)
    const x = 89+Math.sin(w/21)*45
    s.line(x-w*1.2,y,x+w*1.2,y,K,0.88)
    s.line(x-w*1.2,y,x-w*1.1,y,cyan)
    s.line(x+w*1.2,y,x+w*1.4,y,white,0.86)
    for (const r of [-0.6, -0.23,0.23,0.6]) s.line(x+w*r,y,x+w*r+5,y,navy,0.63)
  }
  for (const [x,y,w] of [[2,110,22],[27,105,19],[51,110,28],[83,104,17],[114,111,22],[142,106,16],[214,114,32]]) {
    cottage(s,x,y,w)
    reflection(s,x+w/2,y+2,12,w/4)
  }
  for (const [x,y,h] of [[152,120,70],[172,106,47],[249,128,73],[110,109,26],[4,125,65]]) fir(s,x,y,h,teal,-1)
  // A plank house larger than the others, stove smoke curling up through the lights.
  for (let j=0;j<93;j++) {
    const x=215+j*0.27+8*Math.sin(j/11), y=68-j
    s.line(x-j/7,y,x+5+j/7,y,silver,0.53-j/195)
  }
  cottage(s,157,138,76,teal)
  s.poly([143,152, 167,137, 199,139, 218,148, 212,173, 151,181],
    (x,y)=>s.tone(x,y,0.84+0.12*Math.sin(y/3+x/10),silver))
  for (const x of [164,215]) reflection(s,x,138,43,6)
  hauler(s,119,143,0.54,-1)
  reflection(s,117,144,44,6)
  // Split rail fence.
  for (let x=216;x<264;x+=16) {
    const y=151+(x-216)*0.44
    s.rect(x,y-15,4,22,K)
    s.line(x,y-17,x+5,y-17,white)
    s.line(x,y-15,x,y+7,teal)
    for (const j of [-11,-4]) {
      s.line(x,y+j,x+16,y+7+j,K)
      s.line(x,y+j-1,x+16,y+6+j,silver)
    }
  }
  // Two people at the gate. The driver's child is waving a mitten.
  function figure(x,y,h,ink,wave) {
    const top = y-h
    const radius = Math.round(h/7)
    s.line(x,y,x+h*0.35,y+18,K)
    s.oval(x,top,radius,radius,K)
    s.poly([x-5,top+4, x+4,top+4, x+7,y-10, x-7,y-10],K)
    s.line(x+3,top+7,x+5,y-11,ink)
    for (const a of [-5,2]) {
      s.rect(x+a,y-10,4,11,K)
      s.line(x+a-2,y,x+a+3,y,K)
    }
    s.line(x-5,top+4,x+4,top+4,ink)
    s.line(x+3,top+4,x+8,top+7,ink)
    s.pin(x,top+4,ink)
    if (wave) {
      for (let a=0;a<3;a++) s.path([x-2,top+8+a,x-9,top+4+a,x-12,top-5+a], K)
      s.oval(x-12,top-5,2,2,red)
      s.pin(x-12,top-5,red)
    }
    s.arc(x,top,radius,radius,ink,186,336)
    s.dot(x-3,top,ink)
  }
  figure(193,175,35,cyan,false)
  figure(174,172,23,red,true)
  for (let i=0;i<3;i++) s.path([178,154+i,182,156+i,189,145+i],K)
  s.glint(92,29,white,3)
}
