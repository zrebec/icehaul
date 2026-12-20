import { K, navy, teal, silver, blue, red, cyan, white, yellow } from '../paper.mjs'
import { stars, moon, clouds, peaks, reflection } from '../north.mjs'
import { hauler } from '../lorry.mjs'

export const seed = 4507
export function draw(s) {
  stars(s,69,117)
  moon(s,202,30,17,9)
  clouds(s,72,16,130,navy)
  clouds(s,139,47,105,teal,6)
  peaks(s, [-2,59, 27,40, 73,63, 115,39, 141,70, 195,57, 224,68, 254,45, 257,48],95,-1,teal,navy)
  // Port breakwater. A beacon catches the vapour on the channel.
  s.rect(0,89,256,7,K)
  for (let i=0;i<38;i++) s.rect(s.roll(256),90+s.roll(4),2,1,yellow)
  s.poly([230,90,234,61,239,61,243,90],silver)
  s.rect(231,66,10,5,red)
  s.rect(229,58,14,4,K)
  s.rect(233,54,7,5,yellow)
  s.path([230,54,236,48,243,54],white)
  s.glint(236,56,yellow,4)
  s.poly([232,55,144,42,158,56,232,57], (x,y)=>s.tone(x,y,(x-125)/290,yellow))
  // Broken floes and wind-rippled water.
  s.rect(0,96,256,96,K)
  for (let i=0;i<500;i++) {
    const x=s.roll(256), y=96+s.roll(96)
    s.line(x,y,x+s.roll(23),y,s.pick([blue,navy,teal]),0.67)
  }
  for (const [x,y,w] of [[6,153,30],[54,167,42],[28,190,26],[4,178,16],[91,135,20],[116,126,9]]) {
    s.poly([x-w,y-1,x+w/3,y-6,x+w,y-2,x+w/3,y+3,x-w*0.68,y+3],
      (a,b)=>s.tone(a,b,0.65,silver))
    s.line(x-w*0.68,y+4,x+w/3,y+4,cyan)
  }
  for (const [x,h,c] of [[10,73,red],[40,39,white],[55,52,yellow],[88,62,red],[128,43,yellow],[235,28,yellow]]) {
    reflection(s,x,111,h,5,c)
  }
  // Hull, cutwater, companionways, bridge and funnel.
  s.poly([3,78, 70,86, 162,88, 152,111, 32,116, 22,106])
  s.poly([23,103,158,102,152,112,32,115],(x,y)=>s.tone(x,y,0.66,red))
  s.path([3,78, 70,86, 162,88, 152,111, 32,116, 22,106, 3,78],white)
  s.path([11,85,66,92,155,94],cyan)
  for (let i=0;i<39;i++) s.line(10+i*4,78+i*0.25,10+i*4,74+i*0.25,silver)
  s.path([6,73,67,81,161,83],silver)
  for (let i=0;i<9;i++) s.rect(38+i*12,95,3,2,i%3===0?yellow:white)
  s.arc(23,87,3,2,K)
  s.line(23,86,26,95,white)
  s.path([21,92, 26,96, 29,91],silver)
  s.poly([36,81, 41,55, 87,59, 96,87, 67,85],(x,y)=>s.tone(x,y,0.86,silver))
  s.poly([37,54,39,43,82,45,85,57])
  s.path([34,55,37,42,82,43,87,58,34,55],white)
  s.line(33,41,86,42,cyan)
  for (let x=40;x<=80;x+=6) {
    s.rect(x,46,4,7,yellow)
    s.pin(x,49,yellow)
    for (const y of [63,74]) s.rect(x,y,4,5,K)
  }
  s.line(34,69,93,72,K)
  s.line(34,70,93,73,white)
  s.poly([99,86,95,52,108,52,116,86])
  s.path([99,83,95,52,108,52,116,86],silver)
  s.poly([97,64,96,56,109,56,111,64],red)
  s.line(58,12,58,42,white)
  s.line(46,27,73,27,silver)
  s.path([38,42,58,15,84,42],teal)
  s.glint(58,11,red)
  // The dock crane, sheaves and unloaded hook.
  s.line(143,84,139,30,cyan)
  s.line(139,30,121,63,silver)
  s.path([133,83, 139,30, 197,11, 144,44, 149,86],silver)
  s.line(142,39,193,12,teal)
  s.line(140,32,193,12,silver)
  for (let j=0;j<7;j++) s.line(142+j*7,33-j*3,149+j*7,37-j*4,cyan)
  s.rect(132,46,17,15,K)
  s.path([132,61,132,46,149,46,149,61,132,61],silver)
  s.rect(136,49,10,6,yellow)
  s.line(182,22,182,64,white)
  s.path([179,64,183,68,183,72,179,73,178,70],yellow)
  // Quay on the right, with a lowered loading ramp and black bollards.
  s.poly([120,109,256,104,256,192,60,192,119,123],(x,y)=>s.tone(x,y,0.47,navy))
  s.poly([135,105,166,104,205,127,164,134],K)
  s.path([135,105,164,134,205,127,166,104],silver)
  for (let i=1;i<9;i++) s.line(135+i*3,105+i*3,166+i*4,104+i*2.6,teal)
  s.path([60,191,119,125,120,110],white)
  s.path([64,191,122,126],cyan)
  for (let i=0;i<7;i++) s.line(69+8*i,188-9*i,76+8*i,187-9*i,yellow)
  for (const x of [140,159]) reflection(s,x,160,40,5)
  hauler(s,136,157,0.57)
  for (const [x,y] of [[111,161],[79,190],[235,193]]) {
    s.rect(x-6,y-16,13,16,K)
    s.oval(x,y-16,8,4,K)
    s.arc(x,y-16,8,3,silver)
    s.line(x-6,y-13,x-6,y,white)
    s.line(x-3,y-11,x-3,y,cyan,0.6)
  }
  s.path([32,100,66,126,111,148],silver)
  s.path([33,103,62,130,111,150],silver,0.86)
  s.glint(137,147,yellow)
}
