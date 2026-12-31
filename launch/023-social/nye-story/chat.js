// The chat: bubbles drawn as solid tiles that tilt and fly. boss() and me() make one, put() draws it.
import { C, clamp } from "./engine.js";
const TAU=Math.PI*2;
/* ---------- tiles: chat bubbles and score tiles as solid objects ---------- */
export const font=(px,w)=>w?`${w} ${px}px "Libre Franklin"`:`${px}px "League Gothic"`;
const mcx=document.createElement("canvas").getContext("2d");export const measure=(s,f)=>{mcx.font=f;return mcx.measureText(s).width};
function outline(w,h,r,tail){const p=[],arc=(x,y,a)=>{for(let i=0;i<=8;i++){const q=a+i/8*Math.PI/2;p.push([x+Math.cos(q)*r,y+Math.sin(q)*r])}};arc(w-r,r,-Math.PI/2);if(tail==="r"){p.push([w,h-r],[w+16,h+22],[w-52,h])}else arc(w-r,h-r,0);
  if(tail==="l"){p.push([52,h],[-16,h+22],[0,h-r])}else arc(r,h-r,Math.PI/2);arc(r,r,Math.PI);return p.map(([x,y])=>[x-w/2,y-h/2])}
const PADT=26,tiles=new Map();
/** Build a tile: w,h and a painter in tile coordinates (0..w, 0..h). */
export function tile(id,w,h,{r=20,tail=null,face=C.tile,edge="#b9c9b2",back=C.g,draw}){if(tiles.has(id))return tiles.get(id);
  const S=3,cv=Object.assign(document.createElement("canvas"),{width:(w+2*PADT)*S,height:(h+2*PADT)*S}),x=cv.getContext("2d"),pts=outline(w,h,r,tail);x.scale(S,S);x.translate(PADT,PADT);
  x.save();x.translate(w/2,h/2);x.beginPath();pts.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.closePath();x.fillStyle=face;x.fill();x.restore();draw?.(x,w,h);
  const o={cv,w,h,pts,edge,back,S};tiles.set(id,o);return o}
export function text(x,s,px,py,f,col,al="left"){x.font=f;x.fillStyle=col;x.textAlign=al;x.textBaseline="alphabetic";x.fillText(s,px,py)}
/** The boss: a collar and a red tie. */
export function avatar(x,cx,cy,r){x.save();x.beginPath();x.arc(cx,cy,r,0,TAU);x.fillStyle="#bfe0b4";x.fill();x.clip();const u=r/23;x.translate(cx,cy);x.scale(u,u);
  x.fillStyle=C.gd;x.beginPath();x.moveTo(-24,26);x.quadraticCurveTo(-22,7,-8,5);x.lineTo(8,5);x.quadraticCurveTo(22,7,24,26);x.fill();x.fillStyle="#fff";x.beginPath();x.moveTo(-9,3);x.lineTo(9,3);x.lineTo(0,22);x.fill();x.fillStyle=C.red;x.beginPath();x.moveTo(-3,6);x.lineTo(3,6);x.lineTo(5,18);x.lineTo(0,25);x.lineTo(-5,18);x.fill();
  x.fillStyle="#f0b9a0";x.beginPath();x.ellipse(0,-6,9.5,11,0,0,TAU);x.fill();x.fillStyle=C.gd;x.beginPath();x.ellipse(0,-13,10,5.5,0,Math.PI,TAU);x.fill();x.fillRect(-7,-7,5,2);x.fillRect(2,-7,5,2);x.fillRect(-3,0,6,1.8);x.restore()}
/** Boss message: big words, a name and the date over them. */
export function boss(lines,size=112,when="Dec 31"){const w=Math.ceil(Math.max(...lines.map(l=>measure(l,font(size))),250)+52),lh=size*.94,h=Math.ceil(70+lines.length*lh+16);
  return tile("boss"+lines.join()+size,w,h,{tail:"l",edge:"#a9bda6",back:"#dfe9d8",draw:x=>{avatar(x,48,43,23);text(x,"Boss",80,53,font(29,800),C.ink);text(x,when,80+measure("Boss",font(29,800))+12,53,font(24,600),"#5d6d63");lines.forEach((l,i)=>text(x,l,25,70+size*.8+i*lh,font(size),C.ink))}})}
export function me(line,size=86,red=null){const w=Math.ceil(measure(line,font(size))+48),h=Math.ceil(size*.8+40);
  return tile("me"+line+size,w,h,{tail:"r",face:C.pink,edge:"#c97d94",back:"#c97d94",draw:x=>{if(red){text(x,red,24,h/2+size*.36,font(size),C.red);text(x,line.slice(red.length),24+measure(red,font(size)),h/2+size*.36,font(size),C.ink)}else text(x,line,24,h/2+size*.36,font(size),C.ink)}})}
/** Draw a tile in space. x,y center px; s scale; rx pitch, ry yaw, rz roll; depth of the slab. */
export function put(c,T,{x,y,s=1,sx=1,sy=1,rx=0,ry=0,rz=0,depth=20,alpha=1,glow=0}){
  const F=1100,[cx,sx_,cy,sy_,cz,sz]=[Math.cos(rx),Math.sin(rx),Math.cos(ry),Math.sin(ry),Math.cos(rz),Math.sin(rz)];
  const P=(u,v,w)=>{u*=s*sx;v*=s*sy;w*=s;let a=u*cz-v*sz,b=u*sz+v*cz,d=w;let b2=b*cx-d*sx_,d2=b*sx_+d*cx;let a3=a*cy+d2*sy_,d3=-a*sy_+d2*cy;const q=F/Math.max(120,F+d3);return[x+a3*q,y+b2*q,d3]};
  const path=w=>{c.beginPath();T.pts.forEach((p,i)=>{const q=P(p[0],p[1],w);i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])});c.closePath()};
  const a=P(-50,-50,0),b=P(50,-50,0),d=P(-50,50,0),front=(b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0])>0;
  c.save();c.globalAlpha*=alpha;const N=Math.max(2,Math.ceil(depth/2.5));
  c.fillStyle=T.edge;for(let i=0;i<=N;i++){const w=front?depth*(1-i/N):depth*i/N;path(w);c.fillStyle=T.edge;c.fill()}
  if(!front){path(depth);c.fillStyle=T.back;c.fill();c.restore();return}
  // face: affine when flat, a mesh when tilted
  const w=T.w+2*PADT,h=T.h+2*PADT,flat=Math.abs(rx)+Math.abs(ry)<.004,nx=flat?1:9,ny=flat?1:7;c.imageSmoothingQuality="high";
  if(!flat){path(0);c.save();c.clip()}
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const u0=-w/2+w*i/nx,v0=-h/2+h*j/ny,du=w/nx,dv=h/ny,p=P(u0,v0,0),q=P(u0+du,v0,0),r=P(u0,v0+dv,0),z=P(u0+du,v0+dv,0);
    c.save();const e=flat?0:.6;if(!flat){const mx=(p[0]+z[0]+q[0]+r[0])/4,my=(p[1]+z[1]+q[1]+r[1])/4;c.beginPath();[p,q,z,r].forEach((k,n)=>{const l=Math.hypot(k[0]-mx,k[1]-my)||1,X=k[0]+(k[0]-mx)/l*e*2,Y=k[1]+(k[1]-my)/l*e*2;n?c.lineTo(X,Y):c.moveTo(X,Y)});c.clip()}
    const ax=(q[0]-p[0]+z[0]-r[0])/2/du,ay=(q[1]-p[1]+z[1]-r[1])/2/du,bx=(r[0]-p[0]+z[0]-q[0])/2/dv,by=(r[1]-p[1]+z[1]-q[1])/2/dv,mx=(p[0]+q[0]+r[0]+z[0])/4,my=(p[1]+q[1]+r[1]+z[1])/4;
    c.transform(ax,ay,bx,by,mx,my);const o=flat?0:1.2;c.drawImage(T.cv,Math.max(0,(i*du-o)*T.S),Math.max(0,(j*dv-o)*T.S),(du+2*o)*T.S,(dv+2*o)*T.S,-du/2-(i*du-o<0?0:o),-dv/2-(j*dv-o<0?0:o),du+2*o,dv+2*o);c.restore()}
  if(!flat)c.restore();
  const sh=clamp(sx_*.35+Math.abs(sy_)*.18-.04,-.3,.45);path(0);c.fillStyle=sh>0?`rgba(4,50,38,${sh})`:`rgba(255,255,255,${-sh})`;c.fill();if(glow){path(0);c.fillStyle=`rgba(255,255,255,${glow})`;c.fill()}
  c.restore()}
export function shadow(c,x,y,rx,ry,a=.4){c.save();c.translate(x,y);c.scale(1,ry/rx);const g=c.createRadialGradient(0,0,rx*.2,0,0,rx);g.addColorStop(0,`rgba(2,36,26,${a})`);g.addColorStop(1,"rgba(2,36,26,0)");c.fillStyle=g;c.fillRect(-rx,-rx,2*rx,2*rx);c.restore()}
