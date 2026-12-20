import { K, navy, teal, silver, blue, cyan, white, yellow, gold } from '../paper.mjs'
import { stars, moon, clouds, peaks, fir } from '../north.mjs'
import { departing } from '../tail.mjs'

export const seed = 1503
export function draw(s) {
  stars(s, 62, 165)
  moon(s, 105, 26, 13, -7)
  clouds(s, 54, 41, 65, teal, 5)
  clouds(s, 160, 25, 112, navy, 8)
  peaks(s, [-2,53, 22,27, 38,50, 61,17, 74,37, 80,32, 99,61, 110,50, 129,63,
    152,37, 160,40, 174,16, 202,49, 225,31, 258,62], 105, -1, white, navy)
  peaks(s, [-1,24, 26,51, 42,44, 60,68, 87,80, 107,94, 151,70, 176,68, 196,39,
    224,58, 242,45, 257,26], 114, 1, teal, blue)
  s.poly([14,94, 76,83, 106,88, 132,81, 173,78, 221,102, 140,132, 0,116], K)
  // A chain of hamlets on the floor of the valley.
  for (let i=0;i<220;i++) {
    const x = 35+s.roll(137), y = 93 + 5*Math.sin(x/22) + s.roll(9)
    s.line(x,y,x+s.roll(3),y,s.pick([gold,yellow,white]),0.67)
  }
  for (const x of [51,100,142]) s.glint(x,94+5*Math.sin(x/22),yellow)
  s.poly([-2,47, 50,87, 77,105, 151,110, 178,95, 250,85, 257,82, 257,192, -1,192],
    (x,y)=>s.tone(x,y,0.32+Math.cos(x/7-y/3)*0.17,navy,0.68))
  // Broken walls and ice gullies, then three hairpins.
  for (let i=0;i<120;i++) {
    const x = s.roll(256), y = Math.max(100,136-Math.abs(x-144)*0.22)+s.roll(46)
    s.line(x,y,x-5,y+s.roll(19),teal,0.48)
  }
  const route = [62,102, 106,105, 112,108, 108,110, 43,112, 33,115, 33,118, 45,120,
    137,120, 146,123, 142,126, 128,128, 45,137, 27,143, 23,149, 27,156, 47,161, 161,167, 224,151, 261,131]
  for (const pass of ['verge','asphalt','markings']) {
    for (let i=2;i<route.length;i+=2) {
      const [x,y,a,b] = route.slice(i-2,i+2)
      const n = Math.hypot(a-x,b-y)
      for (let j=0;j<=n;j+=0.7) {
        const u = x+(a-x)*j/n, v = y+(b-y)*j/n
        const w = 1+((i-2+2*j/n)/route.length)**3*15
        if (pass === 'verge') {
          s.oval(u,v,2*w+2,w+1,(px,py)=>py<v?white:teal)
        } else if (pass === 'asphalt') {
          s.oval(u,v,2*w,w,K)
        } else if (i>=16 && j%13<6) s.dot(u,v,silver)
      }
      if (pass === 'markings' && i>=30) {
        const y0 = b-Math.round(1+(i/route.length)**3*15)
        s.line(a,y0-4,a,y0+1,white)
        s.dot(a,y0-5,yellow)
      }
    }
  }
  for (const x of [51,100,142]) {
    const y = Math.round(94+5*Math.sin(x/22))
    s.rect(x-4,y-4,9,6,K)
    s.path([x-5,y-2,x,y-6,x+4,y-2],silver)
    s.line(x-2,y,x+2,y,yellow,0.87)
    s.pin(x,y,yellow)
  }
  for (const [x,y,h] of [[6,126,67],[22,104,39],[14,140,51],[62,131,12],[82,132,10],
    [54,133,10],[210,102,45],[241,107,48],[253,104,56]]) fir(s,x,y,h,teal,-1)
  s.poly([0,151, 37,169, 106,177, 154,184, 232,162, 256,140, 256,192, 0,192],
    (x,y)=>s.tone(x,y,0.6+Math.sin(x/13+y/2)*0.24,cyan,0.57))
  departing(s, 182, 167, 0.92)
  fir(s,10,201,69,silver)
  fir(s,247,203,53,teal,-1)
}
