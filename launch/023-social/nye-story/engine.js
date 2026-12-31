// Nine Greens, filmed. Uses the game's own holes, physics and ground painter with a free camera.
// Units: meters; x east, y north. Screen: CSS px, 540 x 960 (rendered at 2x = 1080 x 1920).
import { FT, RH, STIMP, GIMME_FT, arrows, height, roll, solve } from "/nine-greens/greens.js";
import { STEEPER, behindBall, overCup, onGround, project } from "/nine-greens/camera.js";
import { paintGround } from "/nine-greens/terrain.js";
import { loadGame } from "/nine-greens/course.js";
import { netRows, squareArrows, arrowShapes } from "/nine-greens/scene.js";
import { SQUARE } from "/nine-greens/greens.js";
export { FT, RH, STEEPER, height, onGround, project, behindBall, overCup };
export const C = { g:"#0c5239", gd:"#073a28", tile:"#fbfbf6", ink:"#141414", red:"#c8141e", pink:"#f6b3c6", rough:"#dcefd2" };
export const W = 540, H = 960;
export const clamp = (v,a=0,b=1)=>Math.max(a,Math.min(b,v)), lerp=(a,b,t)=>a+(b-a)*t, mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
export const ease = { io:t=>t*t*(3-2*t), out:t=>1-(1-t)**3, in:t=>t**3, back:t=>1+2.7*(t-1)**3+1.7*(t-1)**2, expo:t=>t>=1?1:1-2**(-10*t) };
/** progress 0..1 of t through [a,b], eased */
export const seg = (t,a,b,e=ease.io)=>e(clamp((t-a)/(b-a)));

/** One hole of a day: 1..9. Returns the hole, the ball, the cup, and the putt that goes in (solved by the game's physics). */
export async function loadHole(n=9, day="20261231") {
  const get = (f) => fetch(`/nine-greens/data/${f}.json`).then(r=>r.json());
  const { days } = await get("days"), { putts } = await get("famous"), entry = days.find(d=>d.date===day);
  const nine = await loadGame("regular", entry, new Map(putts.map(p=>[p.id,p])), null, false);
  const hole = nine.holes[n-1], putt = hole.putts.regular, ball = putt.ball, cup = putt.hole;
  const v = solve(hole, ball, cup, STIMP.regular), r = v && roll(hole, ball, v, cup, STIMP.regular);
  return { hole, ball, cup, ft: nine.lengths[n-1], lengths: nine.lengths, v, path: r?.path ?? [], holed: r?.holed, seconds: r?.path.at(-1)[0] };
}
/** Any putt you like through the game's physics: a = degrees off the line to the cup (+ = left), pace = multiplier on the holed pace. */
export function putt(h, a=0, pace=1) {
  const sp=Math.hypot(...h.v)*pace, an=Math.atan2(h.v[1],h.v[0])+a*Math.PI/180;
  const r=roll(h.hole,h.ball,[sp*Math.cos(an),sp*Math.sin(an)],h.cup,STIMP.regular); return { ...h, path:r.path, holed:r.holed, seconds:r.path.at(-1)[0] };
}
/** Where the ball is `s` real seconds into its path. */
export function ballAt(h, s) { const p=h.path; if(s<=0)return[p[0][1],p[0][2]]; for(let i=1;i<p.length;i++) if(p[i][0]>=s){const w=(s-p[i-1][0])/(p[i][0]-p[i-1][0]||1);return[lerp(p[i-1][1],p[i][1],w),lerp(p[i-1][2],p[i][2],w)]} return [p.at(-1)[1],p.at(-1)[2]]; }

const unit=v=>{const m=Math.hypot(...v);return v.map(x=>x/m)};
/** Free camera. eye/target are [x, y, metersAboveGround] (above the ground as drawn). zoom 1 = the game's own lens. */
export function camera(h, eye, target, zoom=1, roll_=0) {
  const g=h.hole, z=p=>height(g,p[0],p[1])*STEEPER+p[2], E=[eye[0],eye[1],z(eye)], T=[target[0],target[1],z(target)];
  const f=unit(T.map((v,i)=>v-E[i])), r=unit([f[1],-f[0],0]), u=[r[1]*f[2],-r[0]*f[2],r[0]*f[1]-r[1]*f[0]];
  const dx=target[0]-eye[0],dy=target[1]-eye[1],L=Math.hypot(dx,dy)||1;
  return { ground:g, eye:E, f, r, u, k:837*zoom, W, H, L:Math.max(L,18), ux:dx/L, uy:dy/L };
}
/** Camera relative to the line from `from` to `to`: `back` m behind `from`, `side` m right, `up` m high, looking `ahead` m past `from` at height `aimUp`. */
export function chase(h, from, to, { back=3, side=0, up=2, ahead=4, aimUp=0, zoom=1 }={}) {
  const dx=to[0]-from[0],dy=to[1]-from[1],L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L;
  return camera(h,[from[0]-ux*back+uy*side,from[1]-uy*back-ux*side,up],[from[0]+ux*ahead,from[1]+uy*ahead,aimUp],zoom);
}

/** Paint the ground. ~0.1-1 s for a new camera, so hold cameras still where you can; the last few are cached. */
const cache=new Map();
export function ground(c, h, cam, { plain=false, bare=false, scale=2 }={}) {
  const key=JSON.stringify([h.hole.number,h.hole.course,cam.eye,cam.f,cam.k,plain,bare,scale]);
  if(!cache.has(key)){ if(cache.size>6)cache.delete(cache.keys().next().value); cache.set(key,paintGround(h.hole,cam,{scale,plain,bare})); }
  c.drawImage(cache.get(key),0,0,W,H);
}
/** The slope arrows and grid from the game. beat 0..1 loops every 2 s in the game. */
export function net(c, h, cam, beat=0.5, alpha=1) {
  const ncam=behindBall(h.hole,h.ball,h.cup,W,H), {ball,hole}=h, at=(a,r)=>[ball[0]+ncam.ux*a+ncam.uy*r,ball[1]+ncam.uy*a-ncam.ux*r];
  const rows=netRows(ncam.L), glow=0.35+0.65*Math.sin(beat*Math.PI), half=SQUARE/2; c.save(); c.lineCap=c.lineJoin="round";
  const seg2=(p,q)=>{const a=onGround(cam,...p),b=onGround(cam,...q); if(a&&b){c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);}};
  c.strokeStyle="#fff"; c.globalAlpha=.28*alpha; c.lineWidth=1; c.beginPath();
  for(const a of rows) for(let b=-3;b<=3;b++){const r=b*SQUARE; seg2(at(a+half,r-half),at(a+half,r+half)); seg2(at(a-half,r-half),at(a+half,r-half)); if(b===3)seg2(at(a-half,r+half),at(a+half,r+half));}
  c.stroke();
  for(const a of rows) for(let b=-3;b<=3;b++){ const m=squareArrows(hole,ball,ncam,a,b*SQUARE); if(!m)continue; c.globalAlpha=glow*[1,.5,.28,.18][Math.abs(b)]*alpha; c.beginPath();
    for(const s of arrowShapes(m,beat)){const [l,t,r]=s.map(q=>onGround(cam,...q)); if(!l||!t||!r)continue; c.lineWidth=Math.max(1.3,Math.min(4,cam.k/t[2]*.03)); c.moveTo(l[0],l[1]);c.lineTo(t[0],t[1]);c.lineTo(r[0],r[1]);} c.stroke(); }
  c.restore();
}
export function groundLine(c, cam, pts, color, width, dash=[]) { c.save(); c.strokeStyle=color;c.lineWidth=width;c.lineCap=c.lineJoin="round";c.setLineDash(dash);c.beginPath();let on=false;for(const p of pts){const s=onGround(cam,p[0],p[1]);if(!s){on=false;continue}on?c.lineTo(s[0],s[1]):c.moveTo(s[0],s[1]);on=true}c.stroke();c.restore(); }
/** Trail of the putt up to `s` seconds. */
export const trail=(c,h,cam,s,color=C.red,width=5)=>groundLine(c,cam,[...h.path.filter(p=>p[0]<s).map(p=>[p[1],p[2]]),ballAt(h,s)],color,width);
/** The red aim line and dot, as in the game. deg off the cup line (+ left), frac = length as a share of the distance to the cup. */
export function aimLine(c,h,cam,deg,frac){const dx=h.cup[0]-h.ball[0],dy=h.cup[1]-h.ball[1],L=Math.hypot(dx,dy)*frac,a=Math.atan2(dy,dx)+deg*Math.PI/180,e=[h.ball[0]+Math.cos(a)*L,h.ball[1]+Math.sin(a)*L];
  groundLine(c,cam,Array.from({length:25},(_,k)=>mix(h.ball,e,k/24)),C.red,6);const s=onGround(cam,...e);if(s){c.fillStyle=C.red;c.beginPath();c.arc(s[0],s[1],9,0,7);c.fill();c.strokeStyle="#fff";c.lineWidth=2.5;c.stroke()}return s;}
export function flag(c,h,cam,{color=C.pink,alpha=1,wave=0}={}){const s=onGround(cam,...h.cup);if(!s)return null;const k=cam.k/s[2],[x,y]=s,tall=Math.max(30,k*2.1),wide=Math.max(16,k*.55),cup=Math.max(3,RH*k),pole=Math.max(2,Math.min(7,k*.035));
  c.save();c.fillStyle="#06291d";c.beginPath();c.ellipse(x,y,cup,cup*.5,0,0,7);c.fill();c.strokeStyle="#fff";c.lineWidth=Math.max(1.3,cup*.08);c.stroke();c.globalAlpha=alpha;
  for(const [col,w] of [[C.gd,pole+1.8],[C.tile,pole]]){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x,y-tall);c.stroke()}
  const w1=Math.sin(wave)*wide*.08;c.fillStyle=color;c.strokeStyle=C.gd;c.lineWidth=1.4;c.beginPath();c.moveTo(x+1,y-tall);c.quadraticCurveTo(x+wide*.5,y-tall+wide*.1+w1,x+wide,y-tall+wide*.34+w1);c.quadraticCurveTo(x+wide*.5,y-tall+wide*.5+w1,x+1,y-tall+wide*.68);c.closePath();c.fill();c.stroke();c.restore();return s;}
export function ball(c,cam,p,{size=2,color="#fff",spin=0}={}){const s=onGround(cam,p[0],p[1]);if(!s)return null;const r=Math.max(4,.0213*cam.k/s[2]*size),x=s[0],y=s[1]-r*.7;c.save();c.fillStyle="rgba(3,40,30,.35)";c.beginPath();c.ellipse(s[0]+r*.5,s[1]+r*.1,r*1.1,r*.5,0,0,7);c.fill();
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,7);c.fill();const g=c.createRadialGradient(x-r*.35,y-r*.4,r*.2,x,y,r);g.addColorStop(0,"rgba(255,255,255,0)");g.addColorStop(1,"rgba(7,58,40,.42)");c.fillStyle=g;c.fill();
  if(r>12){c.save();c.beginPath();c.arc(x,y,r,0,7);c.clip();c.fillStyle="rgba(7,58,40,.13)";for(let i=-3;i<=3;i++)for(let j=-4;j<=4;j++){const a=spin+j*.36,yy=Math.sin(a),zz=Math.cos(a);if(zz<.1)continue;c.beginPath();c.ellipse(x+i*r*.3*(1-.12*Math.abs(j))+(j%2?r*.15:0),y+yy*r,r*.07,r*.07*zz,0,0,7);c.fill()}c.restore()}
  c.strokeStyle=C.gd;c.lineWidth=Math.max(1.4,r*.05);c.beginPath();c.arc(x,y,r,0,7);c.stroke();c.restore();return[x,y,r];}
export function gimme(c,h,cam){groundLine(c,cam,Array.from({length:41},(_,k)=>[h.cup[0]+GIMME_FT*FT*Math.cos(k*Math.PI/20),h.cup[1]+GIMME_FT*FT*Math.sin(k*Math.PI/20)]),"rgba(255,255,255,.85)",2,[6,6]);}
/** The game's close-up of the cup. at = ball position on the ground or null; drop = null while rolling, 0..1 falling in. from = direction the ball rolls [ux,uy]. */
export function cupShot(c,h,{at,drop=null,dir,plain=false}){const cam=overCup(h.hole,h.cup,dir,W,H);ground(c,h,cam,{plain});const [hx,hy]=h.cup,z=height(h.hole,hx,hy)*STEEPER,P=(x,y)=>project(cam,hx+x,hy+y,z,.1),mid=P(0,0),scale=cam.k/mid[2],ring=new Path2D();
  for(let k=0;k<=60;k++){const s=P(RH*Math.cos(k*Math.PI/30),-RH*Math.sin(k*Math.PI/30));k?ring.lineTo(s[0],s[1]):ring.moveTo(s[0],s[1])}ring.closePath();
  const top=P(cam.ux*RH,cam.uy*RH)[1],foot=P(-cam.ux*RH,-cam.uy*RH)[1],deep=foot-top,wall=c.createLinearGradient(0,top,0,foot);for(const [t,col] of [[0,"#4a3a28"],[.16,"#4a3a28"],[.17,"#f4f4ec"],[.62,"#c3c8be"],[1,"#26332c"]])wall.addColorStop(t,col);c.fillStyle=wall;c.fill(ring);
  const sb=(x,y,r)=>{c.fillStyle="#fff";c.beginPath();c.arc(x,y,r,0,7);c.fill();const g=c.createRadialGradient(x-r*.35,y-r*.4,r*.2,x,y,r);g.addColorStop(0,"rgba(255,255,255,0)");g.addColorStop(1,"rgba(7,58,40,.42)");c.fillStyle=g;c.fill()};
  if(drop===null){if(at){const s=onGround(cam,...at);if(s){const r=.0213*cam.k/s[2];c.fillStyle="rgba(3,40,30,.35)";c.beginPath();c.ellipse(s[0]+r*.4,s[1],r*1.1,r*.5,0,0,7);c.fill();sb(s[0],s[1]-r*.8,r)}}}
  else{const r=.0213*scale,clip=new Path2D(ring);clip.rect(0,0,W,(top+foot)/2);c.save();c.clip(clip);sb(mid[0],(top+foot)/2-r*.8*(1-drop)+deep*.95*drop*drop,r*(1-.12*drop));if(drop>.35){c.fillStyle=`rgba(20,30,25,${(drop-.35)*.55})`;c.fill(ring)}c.restore()}
  c.strokeStyle="rgba(255,255,255,.9)";c.lineWidth=3;c.stroke(ring);return{cam,mid,top,foot};}
/** seeded random */
export const rng=(s=1)=>()=>(s=s*16807%2147483647)/2147483647;
