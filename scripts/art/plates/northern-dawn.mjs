import { K, navy, teal, silver, blue, red, cyan, white, violet, yellow, gold } from '../paper.mjs'
import { stars, peaks, fir, forest, road, frost, reflection, clouds } from '../north.mjs'

export const seed = 5013
export function draw(s) {
  stars(s,58,150)
  // Low sunlight over a shelf of clouds. The horizon is carried by bands
  // exactly one attribute high, torn up along their edges with black.
  const dawn = [navy, navy, navy, blue, violet, violet, red, red, gold, yellow]
  for (let y=12;y<87;y++) {
    for (let x=0;x<256;x++) {
      const t = (y-12)/75
      const light = 0.02 + t*t*0.8 - Math.abs(x-142)*0.0016 + Math.sin(x/32-y/2)*0.069
      if (s.tone(x,y,light,white,0.42)) s.dot(x,y,dawn[Math.floor(y/8)]??gold)
    }
  }
  for (const [x,y,w] of [[22,29,100],[79,49,45],[166,32,89],[152,56,86]]) clouds(s,x,y,w,K,6)
  for (let i=0;i<36;i++) {
    const a=2*Math.PI*i/36
    s.line(144,72,144+Math.cos(a)*(26+s.roll(20)),72+Math.sin(a)*(26+s.roll(20)),yellow,0.28)
  }
  s.oval(144,72,23,23,yellow)
  for (const y of [62,69,76,80]) s.line(116+s.roll(8),y,161+s.roll(14),y,K,0.84)
  for (let x=126;x<168;x+=6) for (let y=51;y<=75;y+=6) {
    if (Math.hypot(x-144,y-72)<22) s.pin(x,y,yellow)
  }
  peaks(s, [-2,42, 30,72, 49,49, 73,56, 90,73, 100,68, 127,86, 147,80, 160,74,
    172,76, 195,50, 201,59, 227,28, 257,64],98,-1,silver,navy)
  forest(s,96,10,navy)
  for (const [x,y,h] of [[20,95,51],[44,102,38],[81,101,21],[198,101,26],[223,101,36]]) fir(s,x,y,h,teal)
  frost(s,99,cyan,0.71)
  road(s,94, t=>135-32*t+Math.sin(t*7)*9, t=>5+265*t,white)
  reflection(s,144,94,57,9,yellow)
  for (const [x,y] of [[85,111],[181,107],[41,127],[215,119]]) {
    s.rect(x-1,y-11,4,12,K)
    s.line(x,y-10,x,y-1,silver)
    s.rect(x,y-9,3,3,red)
  }
  // Windshield pillars, mirror glass and the scalloped sun visor.
  s.poly([0,0,255,0,255,10,191,15,113,12,43,17,0,13],K)
  s.path([0,13,43,17,113,12,191,15,255,10],silver)
  for (let i=0;i<28;i++) {
    const x=24+i*8
    s.line(x,6,x+5,6,teal,0.8)
  }
  for (const sign of [-1,1]) {
    const m=i=>sign===1?i:255-i
    s.poly([m(0),0,m(16),0,m(37),131,m(30),148,m(0),151],K)
    s.line(m(16),9,m(37),132,teal)
    s.line(m(6),4,m(27),121,silver,0.5)
    s.rect(m(7)-13*(1-sign),49,27,62,K)
    s.path([m(8),104,m(8),52,m(10),49,m(31),49,m(34),52,m(34),105,m(30),108,m(12),108,m(8),104],silver)
    s.rect(Math.min(m(11),m(31)),53,21,48,(x,y)=>s.tone(x,y,0.25,blue))
    s.poly([m(11),101,m(23),71,m(31),101],K)
    s.path([m(11),101,m(23),71,m(31),101],white)
    s.line(m(23),84,m(19),99,silver,0.63)
    s.rect(m(20),74,2,2,yellow)
    s.rect(m(25),74,2,2,yellow)
    s.line(m(12),57,m(27),54,cyan)
    s.line(m(12),60,m(23),58,teal)
  }
  // Wiper arms and a small evergreen charm on a chain.
  s.path([26,129,124,145,67,133],K)
  s.path([25,128,98,137,123,145],silver)
  s.line(188,12,191,35,silver,0.64)
  for (let j=0;j<3;j++) s.poly([191,32+j*5,185-j,42+j*5,197+j,42+j*5],K)
  s.path([191,32,197,42,194,42,198,47,195,47,199,52,183,52],silver)
  // Dashboard and wheel rim. Five instrument needles in five dark wells.
  s.poly([0,127,83,142,167,140,256,130,256,192,0,192],K)
  s.path([0,127,83,142,167,140,255,130],silver)
  s.path([1,131,82,146,168,144,255,134],teal)
  for (const [x,y,r,a] of [[54,167,11,-1],[83,168,14,-1.7],[127,169,19,-0.75],[169,167,14,-2.4],[200,166,11,-1.18]]) {
    s.arc(x,y,r,r,teal,144,398)
    for (let t=-3.6;t<=0.55;t+=0.33) {
      s.line(x+Math.cos(t)*(r-3),y+Math.sin(t)*(r-3),x+Math.cos(t)*r,y+Math.sin(t)*r,silver)
    }
    s.line(x,y,x+Math.cos(a)*(r-2),y+Math.sin(a)*(r-2),yellow)
    s.oval(x,y,1,1,yellow)
    s.pin(x,y,yellow)
  }
  for (let r=0;r<=10;r++) s.arc(110,197,84-r,72-r,K,172,368)
  s.arc(110,197,84,72,silver,172,368)
  s.arc(110,197,75,63,teal,180,359)
  s.arc(110,197,80,69,silver,195,293,0.45)
  for (let j=0;j<5;j++) s.line(218,150+j*4,245,147+j*4,teal)
  s.poly([8,192,12,175,27,156,39,154,47,162,43,172,35,181,31,192],K)
  s.path([8,191,12,175,27,156,39,154,47,162,43,172,35,181,31,191],silver)
  for (let i=0;i<4;i++) s.path([22+i*4,165-i*3,26+i*4,169-i*3,28+i*4,169-i*3],teal)
  s.path([14,179,25,186,32,187],cyan)
}
