import { K, navy, teal, silver, blue, red, cyan, white, yellow, gold } from '../paper.mjs'
import { peaks, fir, forest, frost, road, snow, reflection } from '../north.mjs'
import { cab } from '../cab.mjs'

export const seed = 12099
export function draw(s) {
  peaks(s, [-2,39, 61,14, 108,55, 169,28, 228,56, 256,40],92,-1,teal,navy)
  forest(s,90,30,blue)
  frost(s,91,cyan,0.83)
  road(s,89,t=>28+t*86,t=>3+t*137,white)
  for (const [x,y,h] of [[253,115,106],[221,93,76],[178,80,54],[18,120,99],[39,100,61]]) {
    fir(s,x,y,h,silver,x>128?-1:1)
  }
  // Response truck with lifting boom, winch, and twin amber lamps.
  s.poly([67,79,80,28,137,12,126,21,91,41,98,86],K)
  s.path([80,90,80,28,137,12,126,21,91,41,98,86],yellow)
  s.line(81,31,132,15,gold)
  for (let x=88;x<130;x+=7) s.line(x,27-(x-87)/3,x+5,37-(x-87)/2,yellow)
  s.line(135,15,135,53,silver)
  s.path([132,54,136,56,136,59,132,60,130,57],white)
  reflection(s,63,109,66,8,gold)
  reflection(s,94,114,80,9,yellow)
  cab(s,77,107,0.67,gold,yellow)
  s.rect(58,42,38,7,K)
  for (const x of [61,92]) {
    s.rect(x-4,38,9,10,red)
    s.rect(x-3,40,7,5,yellow)
    for (let a=0;a<8;a++) s.line(x,42,x+Math.cos(a*0.785)*13,42+Math.sin(a*0.785)*11,gold,0.76)
    s.glint(x,42,yellow,9)
    s.pin(x,42,yellow)
    s.pin(x,39,red)
  }
  // A trailer slewed into the bank. Far side disappears behind the cab.
  s.poly([185,86,209,55,234,50,253,75,254,108,214,129],K)
  s.poly([213,61,234,53,251,73,230,82],red)
  s.poly([216,67,234,59,244,72,228,77],(x,y)=>s.tone(x,y,0.62,cyan))
  s.path([210,64,233,54,251,73,252,95,214,117],silver)
  s.line(245,65,248,44,white)
  s.poly([104,86,163,57,216,47,238,91,220,123,136,155])
  s.poly([164,59,216,47,237,90,205,127], (x,y)=>s.tone(x,y,0.38,blue))
  for (let j=0;j<52;j+=4) {
    s.line(164+j,60-j*0.26,200+j*0.73,125-j*0.61,teal,0.84)
  }
  s.path([104,86,163,57,216,47,238,91,204,127,136,155,104,86],white)
  s.path([163,58,204,127,136,155,104,86,163,58],cyan)
  // Two rear doors twisted against the white of the snow.
  s.poly([109,88,162,63,193,118,136,143],K)
  s.path([109,88,162,63,193,118,136,143,109,88],blue)
  s.path([114,90,159,68,186,115,138,137,114,90],cyan)
  for (let x=118;x<=159;x+=8) {
    const y=90-(x-114)/2
    s.line(x,y,x+25,y+46,navy,0.85)
  }
  for (const x of [121,136,154]) {
    const y=89-(x-114)/2
    s.line(x,y,x+26,y+48,silver)
    s.line(x+10,y+28,x+18,y+24,white)
  }
  for (const [x,y] of [[138,143],[190,120]]) {
    s.poly([x-6,y+2,x+4,y-3,x+6,y+1,x-4,y+6],red)
    s.pin(x,y,red)
  }
  // Bogie in the air and a drift heaped over the buried side.
  for (const [x,y] of [[199,133],[216,119]]) {
    s.oval(x,y,11,8,K)
    s.arc(x,y,11,8,silver)
    s.arc(x,y,6,5,teal)
    s.oval(x,y,3,2,silver)
  }
  s.poly([68,192,103,166,135,153,149,154,177,142,201,146,224,121,255,90,255,192],
    (x,y)=>s.tone(x,y,0.74+Math.sin(y/3+x/8)*0.2,silver,0.46))
  for (let i=0;i<42;i++) {
    const x=117+s.roll(145), y=151-(x-136)*0.32+s.roll(8)
    s.line(x,y,x+4,y-2,white,0.74)
  }
  // Reflective emergency triangle in the foreground.
  s.poly([9,180,28,142,47,180],K)
  for (let j=0;j<4;j++) s.path([13+j,177-j,28,148+j,43-j,177-j,13+j,177-j],red)
  s.line(28,159,28,168,yellow)
  s.rect(27,170,3,2,yellow)
  s.line(9,181,48,181,silver)
  snow(s,410,-1,2.4)
}
