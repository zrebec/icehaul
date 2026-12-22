import { K, navy, teal, silver, blue, red, cyan, white, yellow } from '../paper.mjs'
import { clouds, peaks, forest, frost, snow, reflection } from '../north.mjs'
import { hauler } from '../lorry.mjs'

export const seed = 4207
export function draw(s) {
  for (let i=0;i<34;i++) clouds(s,s.roll(270)-68,s.roll(95),110,navy,8)
  peaks(s, [-1,85, 65,34, 128,75, 171,58, 191,70, 235,27, 257,58],113,1,teal)
  forest(s,110,30,blue)
  frost(s,112,blue,0.43)
  // The concrete island and tyre ruts in the slush.
  for (let y=127;y<192;y++) {
    const d = y-127
    const a = 198 - d*1.6 + Math.sin(d/12)*7
    for (const x of [a-20-d*0.4,a+8]) {
      s.line(x-6,y,x+8,y,K,0.89)
      s.line(x-4,y,x+5,y,cyan,0.35)
    }
  }
  reflection(s, 54,115,77,22)
  reflection(s, 141,136,54,10,white)
  s.poly([0,144, 78,131, 118,134, 45,169, 0,169], K)
  s.path([0,170, 45,169, 118,134, 102,131], silver)
  s.path([0,167, 45,166, 115,134],white)
  // Tiny office, lights still on. Shutters, door frame and icicles.
  s.poly([-3,75, 52,61, 93,78, 93,121, 0,140], K)
  s.path([0,75, 52,61, 93,78, 93,121, 0,140], silver)
  for (let y=84;y<125;y+=4) s.line(0,y+7,89,y-2,teal,0.68)
  s.rect(4,86,44,31,K)
  for (let x=7;x<47;x+=8) {
    s.rect(x,89,6,23,yellow,0.8)
    s.line(x,96,x+6,96,K)
  }
  s.rect(65,82,20,45,K)
  s.rect(69,87,12,16,yellow,0.75)
  s.line(74,86,74,105,K)
  s.path([65,126, 65,82, 85,82, 85,121], silver)
  s.dot(81,109,white)
  // A wedge of lamplight, partly interrupted by the parked rig.
  s.poly([20,62, 114,59, 186,136, 19,166], (x,y)=>s.at(x,y)||s.tone(x,y,(y-63)/360,yellow))
  hauler(s,128,141,0.72,1,{parked:true})
  for (const [x,y,t] of [[100,127,45],[31,149,51]]) {
    s.rect(x-4,t,10,y-t,K)
    s.line(x-4,t,x-4,y,silver)
    s.line(x+3,t,x+3,y,cyan,0.8)
    for (let j=y-18;j<y;j+=5) s.line(x-3,j+4,x+2,j,yellow)
  }
  // Lit soffit under the red fascia.
  s.poly([-1,11, 84,16, 192,57, 141,70, 0,55], K)
  s.path([0,54, 141,70, 192,57], silver)
  for (let i=0;i<8;i++) s.line(-16+i*19,31+i*3,40+i*18,59+i*1.4,teal,0.62)
  s.poly([-1,18, 83,20, 192,49, 192,57, 83,36, -1,36], red)
  s.poly([-1,12, 81,14, 192,46, 192,49, 81,20, -1,19], (x,y)=>s.tone(x,y,0.83,white))
  s.path([0,33, 83,33, 192,55], K)
  for (const [x,y,w] of [[39,46,44],[121,57,27]]) {
    s.rect(x-4,y-2,w+8,7,K)
    s.rect(x,y,w,3,yellow)
    s.glint(x+4,y+1,white,4)
  }
  for (let i=0;i<38;i++) {
    const x = s.roll(190), y = x<82 ? 36 : 36+(x-82)*0.19
    s.line(x,y,x,y+s.roll(8),silver,0.72)
  }
  // Hand pump with a glazed meter, nozzle and a loop of rubber hose.
  s.rect(16,91,36,69,K)
  s.path([15,159, 15,95, 19,90, 45,90, 50,95, 50,159, 15,159],silver)
  s.rect(18,96,29,25,white)
  s.rect(20,99,25,18,K)
  s.arc(32,112,9,10,yellow,180,359)
  s.line(32,112,38,106,yellow)
  s.line(24,115,41,115,silver,0.72)
  s.rect(18,123,29,34,(x,y)=>s.tone(x,y,0.73,red))
  s.poly([31,127, 24,140, 25,146, 30,149, 36,148, 40,142],K)
  s.path([52,109, 60,117, 61,143, 57,149, 53,147, 53,126],K)
  s.path([52,111, 58,117, 60,142, 56,147, 53,145, 53,126],silver)
  s.path([51,128, 52,120, 55,119, 56,127, 52,133],white)
  snow(s,780,-1,3)
  for (let i=0;i<36;i++) {
    const x=s.roll(256), y=s.roll(154)
    if (x<110 && y>65) continue
    s.line(x,y,x-5,y+4,white)
    s.dot(x-2,y+1,white)
  }
}
