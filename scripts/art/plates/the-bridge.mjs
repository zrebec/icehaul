import { K, navy, teal, silver, blue, cyan, white, yellow } from '../paper.mjs'
import { stars, moon, veil, peaks, fir, reflection } from '../north.mjs'
import { hauler } from '../lorry.mjs'

export const seed = 3502
export function draw(s) {
  stars(s,69,145)
  veil(s,x=>17+18*Math.sin(x/54),teal,24)
  moon(s,67,39,23)
  peaks(s, [-2,53, 14,39, 38,77, 95,104, 132,64, 158,87, 190,69, 213,47, 226,68, 258,16],
    151, -1, blue, navy)
  // Narrow frozen river glimpsed between the faces of the gorge.
  for (let y=136;y<192;y++) {
    const t = (y-136)/56
    const x = 138+27*Math.sin(t*7)
    const w = 3+40*t
    s.line(x-w,y,x+w,y,teal,0.83)
    s.line(x-w+1,y,x+w-2,y,white,0.3)
  }
  reflection(s,137,156,40,4,cyan)
  for (const sign of [-1,1]) {
    const edge = sign===1 ? 256 : 0
    const at = v=>edge-sign*v
    const h = sign===1 ? 75 : 95
    for (let i=0;i<100;i++) {
      const wall = Math.round(54+Math.sin(i/9)*3+i*0.49+s.roll(4))
      const x = at(i)
      for (let j=wall;j<192;j++) {
        const c = Math.sin(i*0.4+j*0.095)+0.4*Math.cos(i/1.49+j/15)
        if (j-wall < 4) s.dot(x,j,white)
        else if (j-wall < 22 && c>0.24) s.dot(x,j,cyan)
        else s.dot(x,j,s.tone(x,j,0.14+c*0.21,blue,0.38))
      }
    }
    for (let i=0;i<56;i+=3+s.roll(5)) fir(s,at(i),52+0.58*i,12+s.roll(32),teal,sign)
    for (let i=0;i<23;i++) {
      const a = 38+s.roll(60)
      const x = at(a), y = h+a/3
      s.line(x,y,x-5*sign,y+12+s.roll(26),teal,0.69)
    }
  }
  // Facing the underside of a pin-jointed steel span. Cross ties and rivets.
  const deck = x => Math.round(92-x*0.082)
  const base = x => deck(x)+Math.round(9+38*Math.sin((x-22)/206*Math.PI))
  function girder(x,y,a,b,ink = silver) {
    for (let i=-2;i<=2;i++) s.line(x+i,y,a+i,b,K)
    s.line(x-1,y,a-1,b,ink)
    s.line(x+1,y,a+1,b,teal,0.61)
  }
  for (const x of [44,203]) {
    const y=deck(x)+8
    s.poly([x-3,y,x+12,y,x+20,173,x-12,177],K)
    for (let j=y;j<164;j+=16) {
      girder(x-3,j,x+10,j+16,navy)
      girder(x+10,j,x-3,j+16,blue)
    }
    girder(x-5,y,x-10,174)
    girder(x+11,y,x+17,171)
    s.line(x-8,157,x+11,155,silver)
  }
  s.poly([20,deck(20)+3,232,deck(232)+3,211,97,170,113,126,126,80,119,20,105],K)
  const joints = [22,44,68,93,119,145,170,191,211,230]
  for (let i=1;i<joints.length;i++) {
    const a=joints[i-1], b=joints[i]
    girder(a,deck(a)+4,b,base(b))
    girder(b,deck(b)+4,a,base(a),blue)
    girder(a,base(a),b,base(b),cyan)
    girder(b,deck(b)+3,b,base(b),teal)
    s.rect(b-2,base(b)-2,5,4,silver)
    s.dot(b,base(b),K)
  }
  for (let x=17;x<239;x++) {
    const y=deck(x)
    s.line(x,y,x,y+7,K)
    s.dot(x,y,white)
    s.dot(x,y+5,teal)
    if (x%5===1) s.line(x,y+6,x,y+6+s.roll(7),cyan,0.82)
  }
  hauler(s,86,deck(86),0.445)
  s.poly([88,75,38,86,78,84], (x,y)=>s.tone(x,y,0.48,yellow))
  for (let x=22;x<238;x+=10) {
    s.line(x,deck(x)-5,x,deck(x)+2,silver)
    s.dot(x,deck(x)-6,yellow)
  }
  s.line(20,deck(20)-4,238,deck(238)-4,silver,0.81)
  for (const [x,h] of [[4,85],[21,66],[39,39],[245,88],[229,47]]) fir(s,x,203,h,cyan,x<128?1:-1)
  s.glint(88,76,yellow,4)
}
