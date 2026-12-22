import { K, navy, teal, silver, cyan, white, yellow } from './paper.mjs'

export function cottage(s, x, y, w, ink = teal, lit = true) {
  const h = Math.round(w * 0.53)
  const l = Math.round(w * 0.46)
  const peak = y - h - l
  const right = x+w
  // Chimney and gable, with uneven snow along the eaves.
  s.rect(x+w*0.72, peak+1, w*0.12, l, K)
  s.line(x+w*0.73,peak+1,x+w*0.73,peak+l,ink)
  s.line(x+w*0.72-1,peak,x+w*0.85,peak,silver)
  s.poly([x-1,y, x-1,y-h, x+w/2,peak, right,y-h, right,y],K)
  if (w>20) for (let j=y-h;j<y;j+=3) s.line(x,j,right,j,ink,0.46)
  s.path([x,y,x,y-h,x+w/2,peak,right,y-h,right,y],ink)
  for (let u=-2;u<=w+2;u++) {
    const top = peak + Math.round(l*Math.abs(1-2*u/w))
    const depth = 1+s.roll(1+w/16)
    s.line(x+u,top-depth,x+u,top,white)
    if (s.roll(4)===1) s.line(x+u,top,x+u,top+s.roll(4),cyan,0.73)
  }
  if (w>24) {
    s.oval(x+w/2,peak+l*0.64,w*0.07,w*0.07,lit?yellow:navy)
    s.line(x+w/2,peak+l*0.48,x+w/2,peak+l*0.8,K)
  }
  const window = (a,b,ww,hh) => {
    s.rect(a-1,b-1,ww+3,hh+3,K)
    s.rect(a,b,ww,hh,lit?yellow:navy,0.9)
    if (ww>4) {
      s.line(a+ww/2,b,a+ww/2,b+hh,K)
      s.line(a,b+hh/3,a+ww,b+hh/3,K)
      s.line(a-1,b+hh+1,a+ww+1,b+hh+1,silver)
    }
    if (lit) s.pin(a+ww/2,b+hh/2,yellow)
  }
  window(x+w*0.1,y-h*0.75,w*0.24,h*0.43)
  window(x+w*0.67,y-h*0.75,w*0.24,h*0.43)
  s.rect(x+w*0.42,y-h*0.72,w*0.18,h*0.72,K)
  s.line(x+w*0.42,y-h*0.72,x+w*0.42,y,silver)
  s.line(x+w*0.6,y-h*0.72,x+w*0.6,y,ink)
  s.dot(x+w*0.55,y-h*0.36,white)
}
