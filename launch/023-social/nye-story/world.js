// Oakmont at midnight: the game's own ground, slope colors and physics, lit in WebGL2 with motion blur and depth of field.
import * as E from "./engine.js";
const S=E.STEEPER, RH=E.RH, sub=(a,b)=>a.map((v,i)=>v-b[i]), len=v=>Math.hypot(...v), unit=v=>{const m=len(v)||1;return v.map(x=>x/m)};
const lin=h=>[1,3,5].map(i=>{const c=parseInt(h.slice(i,i+2),16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4});
export const L={g:lin(E.C.g),gd:lin(E.C.gd),tile:lin(E.C.tile),red:lin(E.C.red),pink:lin(E.C.pink),gold:lin("#ffc861"),rough:lin(E.C.rough),white:[1,.98,.93]};

const COMMON=`#version 300 es
precision highp float; precision highp int;
uniform vec3 uEye,uF,uR,uU; uniform float uK; uniform vec2 uJit; uniform float uLens,uFocus; // lens shift handled in proj
uniform vec3 uKey,uKeyB; uniform float uSlope; uniform vec3 uFwP[4]; uniform vec3 uFwC[4]; uniform float uExp; uniform float uAmb;
vec4 proj(vec3 p){ vec3 d=p-uEye; float q=dot(d,uF); float x=uK*dot(d,uR), y=uK*dot(d,uU);
  return vec4((x+uJit.x*q)/270., (y+uJit.y*q)/480. - .04*q, q*1.0002-.04, q); }
vec3 L2(vec3 c){return pow(c,vec3(2.2));}
float h21(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 fogc(vec3 rd){return vec3(.0022,.0105,.0075);}
vec3 fwLight(vec3 p,vec3 n){vec3 s=vec3(0);for(int i=0;i<4;i++){vec3 d=uFwP[i]-p;float r2=dot(d,d);s+=uFwC[i]*max(0.,dot(n,d)/sqrt(r2)*.8+.2)/(1.+r2*.004);}return s;}
`;
const V_GROUND=COMMON+`layout(location=0) in vec3 aP; layout(location=1) in vec2 aG; uniform vec2 uRise; out vec3 vP; out vec2 vG; void main(){vec3 p=aP;p.z=uRise.x+(p.z-uRise.x)*uRise.y;vP=p;vG=aG*uRise.y;gl_Position=proj(p);}`;
const F_GROUND=COMMON+`uniform vec3 uBld; in vec3 vP; in vec2 vG; uniform sampler2D uMask; uniform vec4 uBox; uniform vec3 uCup; uniform vec3 uBall; uniform float uBallR; uniform vec4 uLine; uniform float uPole; uniform vec4 uPool; uniform vec4 uGlow; uniform vec3 uGlowC; uniform vec3 uCupL; uniform sampler2D uPaint,uGrass; uniform vec4 uPt; uniform float uPtA; uniform vec2 uPd; out vec4 o;
vec3 ramp(float p){ vec3 c0=vec3(.62,.86,.55),c1=vec3(.45,.80,.40),c2=vec3(.62,.80,.26),c3=vec3(.98,.78,.20),c4=vec3(.95,.50,.17),c5=vec3(.86,.33,.13);
  return p<1.5?mix(c0,c1,p/1.5):p<3.?mix(c1,c2,(p-1.5)/1.5):p<4.2?mix(c2,c3,(p-3.)/1.2):p<6.?mix(c3,c4,(p-4.2)/1.8):mix(c4,c5,min(1.,(p-6.)/3.));}
void main(){ vec2 dc=vP.xy-uCup.xy; float rc=length(dc); if(rc<${RH.toFixed(4)}) discard;
  vec3 dv=vP-uEye; float dist=length(dv); vec3 rd=dv/dist;
  vec4 m=texture(uMask,(vP.xy-uBox.xy)*uBox.zw); float green=smoothstep(.35,.65,m.r), bunk=smoothstep(.35,.65,m.g), fair=smoothstep(.35,.65,m.b);
  float pct=100.*length(vG); vec3 n=normalize(vec3(-vG*${S.toFixed(1)},1.));
  // grass: blades up close, mottling far away
  float px=dist/uK; vec2 al=uLine.zw, ac=vec2(al.y,-al.x); vec2 q=vec2(dot(vP.xy-uLine.xy,al),dot(vP.xy-uLine.xy,ac));
  float g1=vn(vP.xy*vec2(900.,700.)), g2=vn(vP.xy*170.), g3=vn(vP.xy*26.), g4=vn(vP.xy*3.1);
  float f1=smoothstep(.0014,.0003,px), f2=smoothstep(.008,.0015,px), f3=smoothstep(.05,.01,px);
  vec3 gt=texture(uGrass,vP.xy/.21).rgb*.62+texture(uGrass,vec2(vP.y,-vP.x)/.337+.37).rgb*.38; float bl=(gt.r-.5)*2.; float tex=1.+bl*.75*mix(.55,1.,f1)+(g2-.5)*.16*f2+(g3-.5)*.20*f3+(g4-.5)*.12;
  n=normalize(n+vec3((gt.gb-.5)*.55,0.));
  vec3 rough=vec3(.17,.40,.22), put=mix(vec3(.24,.64,.37),ramp(pct),uSlope);
  float st=floor(q.y/1.15); put*= mod(st,2.)<.5?1.045:.965;
  vec3 col=mix(rough*(.8+.4*g3),vec3(.30,.58,.33),fair); col=mix(col,vec3(.93,.87,.74)*(.93+.14*g2),bunk); 
  float fringe=smoothstep(.06,.5,m.r)*(1.-green); col=mix(col,vec3(.36,.72,.45),fringe*.8); col=mix(col,put,green);
  col=L2(col*tex);
  // contour lines every 10 cm, as in the game
  float z=vP.z/${S.toFixed(1)}*10., w=fwidth(z)*1.15+1e-5; float ln=1.-smoothstep(w*.55,w*1.3,abs(fract(z+.5)-.5)); ln*=smoothstep(.55,.12,w)*smoothstep(.35,1.2,dist);
  col=mix(col,vec3(.004,.03,.02),ln*.62*green);
  // light: flood from high on the left, pooled over the green
  float pool=exp(-pow(length((vP.xy-uPool.xy)/uPool.z),2.6)); 
  float d=max(0.,dot(n,uKey));
  float relief=(-vG.x*.75+vG.y*.66)*7.; relief=clamp(relief,-.5,.45);
  float key=(d*d*1.05+.0)*(1.+relief)*mix(.045,1.,pool)*uPool.w;
  // the ball's shadow and contact
  vec3 bp=uBall-vP; float along=dot(bp,uKey), perp=length(bp-uKey*along); float sh=along>0.?smoothstep(uBallR*1.12,uBallR*.72,perp):0.;
  float ao=smoothstep(uBallR*1.9,uBallR*.2,length(bp.xy))*smoothstep(uBallR*3.,uBallR*.9,bp.z);
  // the pole's shadow: distance from the point to the pole's line, along the light
  if(uPole>0.){ vec2 s2=uKey.xy/uKey.z; float hh=clamp(dot(uCup.xy-vP.xy,s2)/dot(s2,s2),0.,2.1); vec2 off=vP.xy+s2*hh-uCup.xy; sh=max(sh,uPole*smoothstep(.016+px,.006,length(off))*step(.02,hh)*.7); }
  vec3 amb=vec3(.020,.062,.050)*uAmb;
  vec3 light=vec3(1.,.95,.80)*1.55*key*(1.-.86*sh)+amb+fwLight(vP,n)*1.0;
  vec3 gd=uGlow.xyz-vP; light+=uGlowC*uGlow.w*max(0.,dot(n,normalize(gd))+.25)/(1.+dot(gd,gd)*.03);
  float cl=exp(-rc*rc*9.); light+=uCupL*cl*(1.+2.*exp(-rc*8.));
  col*=light*(1.-.55*ao);
  if(uPtA>0.){ vec2 pq=vec2(dot(vP.xy-uCup.xy,vec2(uPd.y,-uPd.x)),-dot(vP.xy-uCup.xy,uPd)); vec2 pu=vec2(.5-pq.x/uPt.y,1.-(pq.y-uPt.x)/uPt.z); if(pu.x>0.&&pu.x<1.&&pu.y>0.&&pu.y<1.){ float ink=texture(uPaint,pu).r; col=mix(col,vec3(.92,.90,.82)*(.62+.55*tex-.17)*(1.-.75*sh)*uPt.w,ink*uPtA*.94); } }
  // dew sheen
  vec3 hv=normalize(uKey-rd); col+=vec3(1.,.95,.8)*pow(max(0.,dot(n,hv)),40.)*.05*pool*uPool.w*green*(1.-sh);
  // cut lip of the cup
  float lip=smoothstep(${(RH*1.10).toFixed(4)},${(RH*1.02).toFixed(4)},rc); col=mix(col,vec3(.75)*(.25+key)+uCupL,lip*.85);
  float fog=1.-exp(-pow(dist/46.,2.)); col=mix(col,fogc(rd),fog);
  if(uBld.x>.5){ float d=q.x-uBld.y+.25*sin(q.y*1.7); vec2 gw=fwidth(vP.xy)*1.25, gl=abs(fract(vP.xy)-.5); gl=.5-gl; vec2 gg=1.-smoothstep(gw*.45,gw*1.35,gl); float gr=max(gg.x,gg.y), pt=gg.x*gg.y; float fd=exp(-pow(dist/40.,2.));
    vec3 wc=vec3(.0025,.016,.012)*(1.+2.5*green)+gr*mix(vec3(.012,.05,.036),vec3(.16,.62,.40),green)*fd+pt*vec3(.6,1.2,.9)*green*fd+ln*green*vec3(1.1,.42,.60)*fd;
    col=mix(col,wc,smoothstep(-.05,.10,d)); col+=(exp(-abs(d)*3.2)*.55+exp(-abs(d)*14.)*1.6)*vec3(1.,.62,.72)*(.25+.75*green)*uBld.z; }
  o=vec4(col*uExp,1.);}`;
const V_SKY=COMMON+`out vec2 vN; void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vN=p;gl_Position=vec4(p,.99999,1.);}`;
const F_SKY=COMMON+`in vec2 vN; uniform float uT; out vec4 o; void main(){ vec3 rd=normalize(uF*uK+uR*(vN.x*270.-uJit.x)+uU*((vN.y+.04)*480.-uJit.y)); 
  float el=rd.z; vec3 c=mix(vec3(.007,.036,.034),vec3(.0014,.0070,.0100),smoothstep(0.,.42,el)); c+=vec3(.060,.052,.022)*exp(-abs(el)*15.);
  if(el>0.){ float az=atan(rd.y,rd.x); vec2 sp=vec2(az*70.,asin(el)*70.); vec2 id=floor(sp); float h=h21(id+3.7); vec2 c2=vec2(h21(id+1.3),h21(id+8.1))*.7+.15; float dd=length(fract(sp)-c2);
    float s=smoothstep(.075,.0,dd)*step(.86,h)*(.35+.65*h21(id+5.))*(.75+.25*sin(uT*3.+h*90.)); c+=vec3(.75,.85,.8)*s*.8*smoothstep(.03,.15,el);
    float tr=.022+.020*vn(vec2(az*22.,1.))+.012*vn(vec2(az*70.,4.))+.006*vn(vec2(az*260.,7.)); c=mix(vec3(.0016,.0075,.0055),c,smoothstep(tr-.0012,tr+.0012,el)); }
  else c=fogc(rd);
  o=vec4(c*uExp,1.);}`;
// a real ball: ray against a sphere, dimples, print
const V_BALL=COMMON+`uniform vec3 uBall; uniform float uBallR,uStr; out vec3 vW; void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; float g=1.45*max(1.,uStr); vec3 p=uBall+(uR*c.x+uU*c.y)*uBallR*g; p-=uF*uBallR*1.0; vW=p; gl_Position=proj(p);}`;
const F_BALL=COMMON+`in vec3 vW; uniform vec3 uBall; uniform float uBallR,uStr; uniform mat3 uRot; uniform sampler2D uPrint; uniform vec4 uGlow; uniform vec3 uGlowC; uniform float uInCup; uniform float uPoolB; out vec4 o;
const float PHI=1.61803398875,PI=3.14159265359,TAU=6.28318530718;
float dimple(vec3 p){ const float n=332.; float ph=min(atan(p.y,p.x),PI),ct=p.z; float k=max(2.,floor(log(n*PI*sqrt(5.)*(1.-ct*ct))/log(PHI*PHI))); float Fk=pow(PHI,k)/sqrt(5.); vec2 F=vec2(floor(Fk+.5),floor(Fk*PHI+.5));
  vec2 kb=TAU*fract((F+1.)*(PHI-1.))-TAU*(PHI-1.), ka=2.*F/n; mat2 iB=mat2(ka.y,-ka.x,kb.y,-kb.x)/(ka.y*kb.x-ka.x*kb.y); vec2 c=floor(iB*vec2(ph,ct-(1.-1./n))); float d=8.;
  for(int s=0;s<4;s++){ vec2 uv=vec2(float(s&1),float(s>>1)); float i=clamp(dot(F,uv+c),0.,n-1.); float f=TAU*fract(i*(PHI-1.)),t=1.-(2.*i+1.)/n,st=sqrt(1.-t*t); vec3 q=vec3(cos(f)*st,sin(f)*st,t); d=min(d,dot(q-p,q-p)); } return sqrt(d); }
float bump(vec3 p){ float d=min(1.,dimple(p)/.088); float e=1.-d*d; return -e*(.55+.45*smoothstep(0.,.35,e))*.0185; }
void main(){ vec3 rd=vW-uEye; float t0=length(rd); rd/=t0; vec3 sc=vec3(1.,1.,1./uStr); vec3 ro=(uEye-uBall)*sc, r2=rd*sc; float a=dot(r2,r2),b=dot(ro,r2),c=dot(ro,ro)-uBallR*uBallR; float h=b*b-a*c; if(h<0.) discard;
  float t=(-b-sqrt(h))/a; vec3 P=uEye+rd*t; vec3 sN=normalize(ro+r2*t); vec3 op=uRot*sN;
  float px=t/uK/uBallR; float det=smoothstep(.045,.008,px);
  vec3 nO=op; if(det>0.){ vec3 T=normalize(cross(op,abs(op.z)<.9?vec3(0,0,1):vec3(1,0,0))),B=cross(op,T); float e=.012,b0=bump(op); nO=normalize(op-(T*(bump(normalize(op+T*e))-b0)+B*(bump(normalize(op+B*e))-b0))/e*det); }
  vec3 n=normalize(transpose(uRot)*nO*sc);
  vec3 alb=vec3(.86,.86,.83); 
  if(op.x>.3){ vec2 uv=vec2(op.y,op.z)/1.5+.5; float ink=texture(uPrint,vec2(uv.x,1.-uv.y)).r; alb=mix(alb,vec3(.62,.012,.018),ink); }
  float d=pow(max(0.,dot(n,uKeyB)*.8+.2),1.35); float fr=pow(1.-max(0.,dot(n,-rd)),3.);
  vec3 bounce=vec3(.10,.22,.09)*max(0.,.55-.6*n.z)*uPoolB;
  vec3 light=vec3(1.,.95,.82)*1.12*d*uPoolB*(1.-uInCup*.8)+vec3(.030,.075,.066)*(1.+.6*n.z)+bounce+fwLight(P,n)*1.1;
  vec3 gd=uGlow.xyz-P; light+=uGlowC*uGlow.w*max(0.,dot(n,normalize(gd))+.2)/(1.+dot(gd,gd)*.03);
  vec3 col=alb*light; vec3 hv=normalize(uKeyB-rd); col+=vec3(1.,.96,.86)*pow(max(0.,dot(n,hv)),70.)*.55*uPoolB*(1.-uInCup);
  for(int i=0;i<4;i++){vec3 l=normalize(uFwP[i]-P);col+=uFwC[i]*(pow(max(0.,dot(n,normalize(l-rd))),30.)*.35+fr*.35*max(0.,dot(n,l)+.3));}
  col+=fr*vec3(.02,.075,.06);
  float q=dot(P-uEye,uF); vec4 cp=proj(P); gl_FragDepth=clamp((cp.z/cp.w)*.5+.5,0.,1.);
  o=vec4(col*uExp,1.);}`;
const V_CUP=COMMON+`layout(location=0) in vec3 aP; out vec3 vP; void main(){vP=aP;gl_Position=proj(aP);}`;
const F_CUP=COMMON+`in vec3 vP; uniform vec3 uCup; uniform float uFloor; uniform vec3 uCupL; uniform vec3 uBall; uniform float uBallR; out vec4 o; void main(){ float d=uCup.z-vP.z; vec2 q=(vP.xy-uCup.xy)/${RH.toFixed(4)}; float r=length(q);
  vec3 n=uFloor>.5?vec3(0,0,1):vec3(-q,0.); vec3 c=uFloor>.5?vec3(.42):mix(vec3(.10,.065,.035),vec3(.80,.81,.77),smoothstep(.0145,.0165,d));
  if(uFloor<.5&&d<.0145) c*=.6+.8*h21(floor(vP.xy*900.)+floor(vP.z*900.));
  float sun=max(0.,dot(n,uKey)); vec2 ho=vP.xy-uCup.xy+uKey.xy/uKey.z*d; float open=smoothstep(${(RH*1.06).toFixed(4)},${(RH*.94).toFixed(4)},length(ho));
  vec3 bp=uBall-vP; float al=dot(bp,uKey), pe=length(bp-uKey*al); open*=1.-(al>0.?smoothstep(uBallR*1.15,uBallR*.7,pe):0.)*.8;
  float occ=exp(-d*13.); float bo=1.-.6*smoothstep(uBallR*2.,uBallR*.9,length(bp));
  vec3 l=vec3(1.,.95,.82)*1.5*sun*open+vec3(.05,.09,.075)*occ*2.2+vec3(.16,.15,.12)*occ*occ+uCupL*1.6; o=vec4(c*l*bo*uExp,1.);}`;
const V_RIB=COMMON+`layout(location=0) in vec4 aP; out float vS; void main(){vS=aP.w;gl_Position=proj(aP.xyz);gl_Position.z-=.0006*gl_Position.w;}`;
const F_RIB=COMMON+`in float vS; uniform vec4 uCol; uniform vec2 uSpan; out vec4 o; void main(){ if(vS>uSpan.y||vS<uSpan.x) discard; o=vec4(uCol.rgb*uExp,uCol.a); }`;
const V_FLAG=COMMON+`layout(location=0) in vec4 aP; uniform vec3 uCup; uniform float uT,uLift; uniform vec3 uWind; out vec2 vU; out vec3 vN; out vec3 vP; flat out float vK; void main(){ vK=aP.w; vec3 b=uCup+vec3(0,0,uLift); vec3 p; 
  if(aP.w<.5){ vec3 s=normalize(cross(uF,vec3(0,0,1))); p=b+vec3(0,0,mix(-.09,2.13,aP.y))+s*aP.x*.0095; vU=aP.xy; vN=s*aP.x*.9-uF*.45; }
  else { float x=aP.x, wv=sin(x*5.2-uT*7.+aP.y*.8)*.085*x+sin(x*9.-uT*11.)*.02*x; vec3 w=normalize(uWind), s=vec3(-w.y,w.x,0.); float hgt=.40*(1.-x*.0); p=b+vec3(0,0,2.10-aP.y*.40-x*.05-(x*x)*.05)+w*x*.62+s*wv; p.z+= (aP.y-.5)*0.; vU=aP.xy; float dw=cos(x*5.2-uT*7.+aP.y*.8)*.44*x+.085*sin(x*5.2-uT*7.); vN=normalize(s-w*dw*1.2); }
  vP=p; gl_Position=proj(p);}`;
const F_FLAG=COMMON+`in vec2 vU; in vec3 vN; in vec3 vP; flat in float vK; uniform float uPoolB; uniform vec4 uGlow; uniform vec3 uGlowC; out vec4 o; void main(){ vec3 n=normalize(vN); vec3 rd=normalize(vP-uEye); if(dot(n,rd)>0.)n=-n; vec3 c;
  if(vK<.5) c=vec3(.84,.84,.80); else { float lim=.5-.5*vU.x; if(abs(vU.y-.5)>lim+.02*(1.-vU.x)) discard; c=${"vec3("+L.pink.map(v=>v.toFixed(4))+")"}*1.12; }
  float d=max(0.,dot(n,uKey))*.7+.45; vec3 l=vec3(1.,.95,.82)*1.15*d*uPoolB+vec3(.03,.07,.06)+fwLight(vP,n)*.9; o=vec4(c*l*uExp,1.);}`;
const V_FW=COMMON+`layout(location=0) in vec3 aA; layout(location=1) in vec3 aB; layout(location=2) in vec4 aC; layout(location=3) in vec2 aW; uniform float uCoc; out vec3 vC; out vec2 vQ; out float vB; void main(){ 
  int id=gl_VertexID; float s=float(id&1), side=float(id>>1)*2.-1.; vec4 a=proj(aA), b=proj(aB); if(a.w<.2||b.w<.2){gl_Position=vec4(2,2,2,1);return;} vec2 pa=a.xy/a.w*vec2(270,480), pb=b.xy/b.w*vec2(270,480); vec2 d=pb-pa; float l=length(d); vec2 t=l>.01?d/l:vec2(1,0), nn=vec2(-t.y,t.x);
  float w=max(.55,aW.x*uK/a.w)+uCoc; vec2 p=mix(pa,pb,s)+t*(s*2.-1.)*w+nn*side*w; vQ=vec2(s*2.-1.,side); vB=(s*2.-1.)*(l*.5+w); vQ=vec2(vB/w,side); vB=l*.5/w; float q=s<.5?a.w:b.w; vec4 cz=s<.5?a:b;
  gl_Position=vec4(p/vec2(270,480)*q,cz.z,q); vC=aC.rgb*aC.a/(1.+uCoc*uCoc*.22+uCoc*.35); }`;
const F_FW=COMMON+`in vec3 vC; in vec2 vQ; in float vB; uniform float uCoc; out vec4 o; void main(){ float x=max(0.,abs(vQ.x)-vB); float r=length(vec2(x,vQ.y)); float a=uCoc>2.?smoothstep(1.,.86,r)*(.75+.25*smoothstep(.55,.95,r)):exp(-r*r*3.2)*step(r,1.); o=vec4(vC*a*uExp,0.);}`;
const V_BILL=COMMON+`uniform vec3 uPos,uX,uY; out vec2 vU; void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vU=vec2(c.x,1.-c.y); gl_Position=proj(uPos+uX*(c.x-.5)+uY*c.y);}`;
const F_BILL=COMMON+`in vec2 vU; uniform sampler2D uTex; uniform vec4 uCol; out vec4 o; void main(){float a=texture(uTex,vU).r*uCol.a; if(a<.004)discard; o=vec4(uCol.rgb*mix(1.,.72,vU.y)*uExp,a);}`;
const V_Q=`#version 300 es
precision highp float; out vec2 v; void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);v=p*.5+.5;gl_Position=vec4(p,0,1);}`;
const F_COPY=`#version 300 es
precision highp float; in vec2 v; uniform sampler2D uTex; uniform float uW; out vec4 o; void main(){o=vec4(texture(uTex,v).rgb*uW,uW);}`;
const F_BLUR=`#version 300 es
precision highp float; in vec2 v; uniform sampler2D uTex; uniform vec2 uD; uniform float uTh; out vec4 o; void main(){vec3 s=vec3(0);float w=0.;for(int i=-6;i<=6;i++){float g=exp(-float(i*i)/14.);vec3 c=texture(uTex,v+uD*float(i)).rgb; if(uTh>0.){c=min(c,vec3(6.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(uTh,uTh*2.2,l);} s+=c*g;w+=g;}o=vec4(s/w,1);}`;
const F_POST=`#version 300 es
precision highp float; in vec2 v; uniform sampler2D uTex,uB1,uB2,uB3; uniform float uSeed,uVig,uCA,uBloom,uDim,uFlash; out vec4 o;
float h(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p+19.19);return fract(p.x*p.y);}
vec3 tm(vec3 x){ return 1.-exp(-x*1.25*(1.+x*.35)); }
void main(){ vec2 c=v-.5; vec3 s; if(uCA>0.){ s=vec3(texture(uTex,v+c*uCA).r,texture(uTex,v).g,texture(uTex,v-c*uCA).b);} else s=texture(uTex,v).rgb;
  s+=(texture(uB1,v).rgb*.55+texture(uB2,v).rgb*.6+texture(uB3,v).rgb*.7)*uBloom; s*=1.-uVig*smoothstep(.25,.85,length(c*vec2(.95,.8))*1.25); s=mix(s,vec3(.0025,.0125,.0090),uDim); s*=1.+uFlash*vec3(1.,.93,.78);
  s=tm(s); s=pow(max(s,0.),vec3(1./2.2)); s+=(h(v*vec2(1080,1920)+uSeed)-.5)*.016; o=vec4(s,1);}`;

export async function makeWorld(h, opt={}){
  const PW=opt.w||1080, PH=PW*16/9, cv=document.createElement("canvas"); cv.width=PW; cv.height=PH;
  const g=cv.getContext("webgl2",{antialias:false,preserveDrawingBuffer:true,alpha:false}); g.getExtension("EXT_color_buffer_float"); g.getExtension("OES_texture_float_linear");
  const prog=(v,f)=>{const p=g.createProgram();for(const[t,s]of[[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(o)+"\n"+s.split("\n").slice(0,3));g.attachShader(p,o)}g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));const u={},n=g.getProgramParameter(p,g.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=g.getActiveUniform(p,i);u[a.name.replace("[0]","")]=[g.getUniformLocation(p,a.name),a.type]}return{p,u}};
  const P={ground:prog(V_GROUND,F_GROUND),sky:prog(V_SKY,F_SKY),ball:prog(V_BALL,F_BALL),cup:prog(V_CUP,F_CUP),rib:prog(V_RIB,F_RIB),flag:prog(V_FLAG,F_FLAG),fw:prog(V_FW,F_FW),bill:prog(V_BILL,F_BILL),copy:prog(V_Q,F_COPY),blur:prog(V_Q,F_BLUR),post:prog(V_Q,F_POST)};
  let cur; const use=(p,vals)=>{cur=p;g.useProgram(p.p);set(vals)}, set=vals=>{for(const k in vals){const u=cur.u[k];if(!u)continue;const v=vals[k];switch(u[1]){case g.FLOAT:g.uniform1f(u[0],v);break;case g.FLOAT_VEC2:g.uniform2fv(u[0],v);break;case g.FLOAT_VEC3:g.uniform3fv(u[0],v);break;case g.FLOAT_VEC4:g.uniform4fv(u[0],v);break;case g.FLOAT_MAT3:g.uniformMatrix3fv(u[0],false,v);break;case g.SAMPLER_2D:g.uniform1i(u[0],v);break}}};
  const buf=(data,attrs,dyn)=>{const va=g.createVertexArray();g.bindVertexArray(va);const b=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,data,dyn?g.DYNAMIC_DRAW:g.STATIC_DRAW);let off=0;const st=attrs.reduce((a,b)=>a+b,0)*4;attrs.forEach((n,i)=>{g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,g.FLOAT,false,st,off);if(dyn==="inst")g.vertexAttribDivisor(i,1);off+=n*4});return{va,b}};
  // ground mesh: half the survey step, slopes averaged as in the game
  const G=h.hole, st=.25, x0=G.x0,y0=G.y0,nx=Math.round((G.nx-1)*G.step/st)+1,ny=Math.round((G.ny-1)*G.step/st)+1, vs=new Float32Array(nx*ny*5);
  const Z=(x,y)=>E.height(G,x,y), z=(x,y)=>Z(x,y)*S;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const x=x0+i*st,y=y0+j*st,k=(j*nx+i)*5;let gx=0,gy=0;for(const[a,b]of[[-.35,-.35],[.35,-.35],[-.35,.35],[.35,.35]]){gx+=Z(x+a+.5,y+b)-Z(x+a-.5,y+b);gy+=Z(x+a,y+b+.5)-Z(x+a,y+b-.5)}vs.set([x,y,z(x,y),gx/4,gy/4],k)}
  // cells near the cup are cut finer so the hole is round and flush
  const ground=buf(vs,[3,2]), idx=[]; for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i;idx.push(a,a+1,a+nx,a+1,a+nx+1,a+nx)} const ib=g.createBuffer();g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,ib);g.bufferData(g.ELEMENT_ARRAY_BUFFER,new Uint32Array(idx),g.STATIC_DRAW);
  const nIdx=idx.length, cz=z(...h.cup), cup=[...h.cup,cz];
  // surfaces
  const MS=2048,mc=document.createElement("canvas");mc.width=mc.height=MS;const m=mc.getContext("2d"),sx=MS/((G.nx-1)*G.step);m.fillStyle="#000";m.fillRect(0,0,MS,MS);m.globalCompositeOperation="lighter";
  const tr=(o)=>{m.beginPath();o.forEach(([x,y],k)=>k?m.lineTo((x-x0)*sx,(y-y0)*sx):m.moveTo((x-x0)*sx,(y-y0)*sx));m.closePath()};
  const smooth=o=>{let p=o;for(let r=0;r<2;r++){const q=[];p.forEach((a,i)=>{const b=p[(i+1)%p.length];q.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75])});p=q}return p};
  for(const l of G.cover.layers){m.fillStyle=l.kind==="putting"?"#f00":l.kind==="bunker"?"#0f0":l.kind==="water"?"#000":"#00f";if(l.kind==="putting"){m.filter="blur(9px)"}else m.filter="blur(1.5px)";tr(smooth(l.outline));m.fill()} m.filter="none";
  const tex=(src,mip)=>{const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,src);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,mip?g.LINEAR_MIPMAP_LINEAR:g.LINEAR);if(mip)g.generateMipmap(g.TEXTURE_2D);return t};
  const mask=tex(mc,true);
  const word=(s,w,hh,px,sp=0)=>{const c=document.createElement("canvas");c.width=w;c.height=hh;const x=c.getContext("2d");x.fillStyle="#000";x.fillRect(0,0,w,hh);x.fillStyle="#fff";x.font=`${px}px "League Gothic"`;x.textAlign="center";x.letterSpacing=sp+"px";const mt=x.measureText(s);x.fillText(s,w/2+sp/2,hh/2+(mt.actualBoundingBoxAscent-mt.actualBoundingBoxDescent)/2);return tex(c,true)};
  const print=word("2027",512,512,190,6), digit={}; for(const d of "012345") digit[d]=word(d,640,900,980);
  // cut grass: short blades, one tile is 21 cm
  const gc=document.createElement("canvas");gc.width=gc.height=1024;const q=gc.getContext("2d"),gr=E.rng(4242);q.fillStyle="rgb(70,128,128)";q.fillRect(0,0,1024,1024);q.lineCap="round";
  for(let i=0;i<15000;i++){const x=gr()*1024,y=gr()*1024,a=gr()*6.283,l=12+gr()*26,dx=Math.cos(a)*l,dy=Math.sin(a)*l,d=i/15000,v=Math.round(45+d*105+gr()*70),cx=(gr()-.5)*14,cy=(gr()-.5)*14;q.lineWidth=3.2+gr()*2.6;q.strokeStyle=`rgb(${v},${Math.round(128-Math.sin(a)*95)},${Math.round(128+Math.cos(a)*95)})`;
    for(const ox of x<50?[0,1024]:x>974?[0,-1024]:[0])for(const oy of y<50?[0,1024]:y>974?[0,-1024]:[0]){q.beginPath();q.moveTo(x+ox,y+oy);q.quadraticCurveTo(x+ox+dx/2+cx,y+oy+dy/2+cy,x+ox+dx,y+oy+dy);q.stroke()}}
  const grass=tex(gc,true);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.REPEAT);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.REPEAT);const an=g.getExtension("EXT_texture_filter_anisotropic");if(an)g.texParameterf(g.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,8);
  // cup wall and floor
  const wall=[],floor=[];for(let k=0;k<96;k++){const p=[k,k+1].map(q=>{const a=q*Math.PI/48;return[h.cup[0]+RH*Math.cos(a),h.cup[1]+RH*Math.sin(a)]});const t=p.map(q=>z(...q)+.001),b=cz-.12;wall.push(...p[0],t[0],...p[1],t[1],...p[0],b,...p[1],t[1],...p[1],b,...p[0],b);floor.push(...p[0],cz-.115,...p[1],cz-.115,...h.cup,cz-.115)}
  const vWall=buf(new Float32Array(wall),[3]),vFloor=buf(new Float32Array(floor),[3]);
  const fl=[];const quad=(a,b,c,d,k)=>fl.push(...a,0,k,...b,0,k,...c,0,k,...b,0,k,...d,0,k,...c,0,k);quad([-1,0],[1,0],[-1,1],[1,1],0);for(let i=0;i<24;i++){const a=i/24,b=(i+1)/24;for(let j=0;j<6;j++)quad([a,j/6],[b,j/6],[a,(j+1)/6],[b,(j+1)/6],1)} const vFlag=buf(new Float32Array(fl),[4]);
  const rib=(pts,wfn)=>{const o=[];const e=pts.map((p,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],d=unit([b[0]-a[0],b[1]-a[1]]),w=typeof wfn==="number"?wfn:wfn(p,i/(pts.length-1));return[[p[0]-d[1]*w,p[1]+d[0]*w],[p[0]+d[1]*w,p[1]-d[0]*w]].map(q=>[...q,z(...q)+.004,p[2]])});for(let i=1;i<e.length;i++){const[a,b]=e[i-1],[c,d]=e[i];o.push(...a,...b,...c,...b,...d,...c)}return new Float32Array(o)};
  const dense=[];{const Pn=h.path;for(let s=0;s<=h.seconds;s+=.03){const p=E.ballAt(h,s);dense.push([p[0],p[1],s])}}
  const vTrail=(w)=>rib(dense,w), trailB=buf(vTrail(.02),[4],true), dyn=buf(new Float32Array(4),[4],true), fwB=(()=>{const v=buf(new Float32Array(12),[3,3,4,2],"inst");return v})();
  // targets
  const rt=(w,hh,depth)=>{const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,g.RGBA16F,w,hh,0,g.RGBA,g.HALF_FLOAT,null);for(const[a,b]of[[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE],[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR]])g.texParameteri(g.TEXTURE_2D,a,b);const f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);if(depth){const r=g.createRenderbuffer();g.bindRenderbuffer(g.RENDERBUFFER,r);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT24,w,hh);g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,r)}return{t,f,w,h:hh}};
  const scene=rt(PW,PH,true),acc=rt(PW,PH),lv=[4,10,26].map(d=>[rt(PW/d|0,PH/d|0),rt(PW/d|0,PH/d|0)]);
  const bind=(t,i=0)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,t)}, to=r=>{g.bindFramebuffer(g.FRAMEBUFFER,r?r.f:null);g.viewport(0,0,r?r.w:PW,r?r.h:PH)}, tri=()=>{g.bindVertexArray(null);g.drawArrays(g.TRIANGLES,0,3)};
  const halton=(i,b)=>{let f=1,r=0;for(;i>0;i=Math.floor(i/b)){f/=b;r+=f*(i%b)}return r};
  const UX=(h.cup[0]-h.ball[0]),UY=(h.cup[1]-h.ball[1]),UL=Math.hypot(UX,UY),u=[UX/UL,UY/UL];

  /** state(t) -> { cam, ball:{p:[x,y,z],r,rot,str}|null, ...}. Draws `n` moments across the shutter. */
  function draw(state,t,{n=8,shutter=.5/30,t0=-1e9,t1=1e9}={}){
    const mid=state(t); // fireworks geometry once a frame
    const f=mid.fw||{verts:new Float32Array(0),count:0,lights:[]}; g.bindVertexArray(fwB.va);g.bindBuffer(g.ARRAY_BUFFER,fwB.b);if(f.count)g.bufferData(g.ARRAY_BUFFER,f.verts,g.DYNAMIC_DRAW);
    const LP=[],LC=[];for(let i=0;i<4;i++){const l=f.lights[i];LP.push(...(l?l.p:[0,0,99]));LC.push(...(l?l.c:[0,0,0]))}
    to(acc);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);
    g.bindVertexArray(trailB.va);g.bindBuffer(g.ARRAY_BUFFER,trailB.b);const tw=vTrail(mid.trailW??.02);g.bufferData(g.ARRAY_BUFFER,tw,g.DYNAMIC_DRAW);
    for(let i=0;i<n;i++){
      const tt=Math.max(t0,Math.min(t1-1e-4,t+((i+.5)/n-.5)*shutter)),s=n===1?mid:state(tt),cam=s.cam,jx=(halton(i+1,2)-.5)*.5,jy=(halton(i+1,3)-.5)*.5;
      let eye=cam.eye,lens=s.lens||0,shx=0,shy=0;if(lens){const a=i*2.39996,r=Math.sqrt((i+.5)/n)*lens;const lx=Math.cos(a)*r,ly=Math.sin(a)*r;eye=eye.map((v,k)=>v+cam.r[k]*lx+cam.u[k]*ly);shx=cam.k*lx/s.focus;shy=cam.k*ly/s.focus}
      const pool=[...(s.pool||[h.cup[0]+UX*-.42,h.cup[1]+UY*-.42]),s.poolR||15,s.flood??1], b=s.ball||{p:[0,0,-99],r:.02,rot:[1,0,0,0,1,0,0,0,1],str:1};
      const base={uEye:eye,uF:cam.f,uR:cam.r,uU:cam.u,uK:cam.k,uJit:[jx+shx,jy+shy],uKey:unit([-.55,.42,.95]),uKeyB:s.keyB?unit(s.keyB):unit([-.55,.42,.95]),uFwP:LP,uFwC:LC,uExp:s.exp??1,uAmb:s.amb??1,uT:tt,uCup:cup,uBall:b.p,uBallR:b.r,uGlow:s.glow?[...s.glow.p,s.glow.a]:[0,0,0,0],uGlowC:s.glow?s.glow.c:[0,0,0],uCupL:s.cupL||[0,0,0],uPoolB:(s.flood??1)*(s.ballLight??1)};
      to(scene);g.depthMask(true);g.clear(g.DEPTH_BUFFER_BIT);g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.disable(g.BLEND);
      use(P.sky,base);g.depthMask(false);tri();g.depthMask(true);
      g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,digit['1']);g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,grass);g.activeTexture(g.TEXTURE0);bind(mask);use(P.ground,{...base,uBld:s.build||[0,0,0],uRise:s.rise||[0,1],uMask:0,uPaint:1,uGrass:2,uPt:s.paint||[0,1,1,1],uPtA:s.paintA||0,uPd:s.paintD||u,uSlope:s.slope??.42,uBox:[x0,y0,1/((G.nx-1)*G.step),1/((G.ny-1)*G.step)],uLine:[...h.ball,...u],uPole:s.noFlag?0:1-(s.lift?1:0),uPool:pool});g.bindVertexArray(ground.va);g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,ib);g.drawElements(g.TRIANGLES,nIdx,g.UNSIGNED_INT,0);
      if(!s.build){use(P.cup,{...base,uFloor:0});g.bindVertexArray(vWall.va);g.drawArrays(g.TRIANGLES,0,wall.length/3);set({uFloor:1});g.bindVertexArray(vFloor.va);g.drawArrays(g.TRIANGLES,0,floor.length/3);}
      if(!s.noFlag){use(P.flag,{...base,uLift:s.lift||0,uWind:s.wind||[cam.r[0],cam.r[1],0]});g.bindVertexArray(vFlag.va);g.drawArrays(g.TRIANGLES,0,fl.length/4)}
      if(s.ball){bind(print);use(P.ball,{...base,uStr:b.str||1,uRot:b.rot,uPrint:0,uInCup:s.inCup||0});g.bindVertexArray(null);g.drawArrays(g.TRIANGLE_STRIP,0,4)}
      g.enable(g.BLEND);g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE);g.depthMask(false);
      for(const q of s.bills||[]){bind(q.tex);use(P.bill,{...base,uTex:0,uPos:q.p,uX:q.x,uY:q.y,uCol:[...q.col,q.a??1]});g.bindVertexArray(null);g.drawArrays(g.TRIANGLE_STRIP,0,4)}
      if(s.trail>0){use(P.rib,{...base,uCol:[...L.red.map(v=>v*1.5),1],uSpan:[s.trail0||0,s.trail]});g.bindVertexArray(trailB.va);g.drawArrays(g.TRIANGLES,0,tw.length/4)}
      for(const q of s.ribs||[]){const d=q.multi?(()=>{const a=q.multi.map(p=>rib(p,q.w)),o=new Float32Array(a.reduce((n,x)=>n+x.length,0));let k=0;for(const x of a){o.set(x,k);k+=x.length}return o})():rib(q.pts,q.w);use(P.rib,{...base,uCol:[...q.col,q.a??1],uSpan:[-1e9,1e9]});g.bindVertexArray(dyn.va);g.bindBuffer(g.ARRAY_BUFFER,dyn.b);g.bufferData(g.ARRAY_BUFFER,d,g.DYNAMIC_DRAW);g.drawArrays(g.TRIANGLES,0,d.length/4)}
      if(f.count){g.blendFunc(g.ONE,g.ONE);use(P.fw,{...base,uCoc:s.coc||0});g.bindVertexArray(fwB.va);g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,f.count)}
      g.disable(g.DEPTH_TEST);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);to(acc);bind(scene.t);use(P.copy,{uTex:0,uW:1/n});tri();
    }
    g.disable(g.BLEND);let src=acc,th=.75;for(const[a,b]of lv){to(a);bind(src.t);use(P.blur,{uTex:0,uD:[1.4/a.w,0],uTh:th});tri();to(b);bind(a.t);use(P.blur,{uTex:0,uD:[0,1.4/a.h],uTh:0});tri();src=b;th=0}
    to(null);bind(acc.t,0);bind(lv[0][1].t,1);bind(lv[1][1].t,2);bind(lv[2][1].t,3);use(P.post,{uTex:0,uB1:1,uB2:2,uB3:3,uSeed:(t*97.3)%1*50,uVig:mid.vig??.55,uCA:mid.ca||0,uBloom:mid.bloom??.8,uDim:mid.dim||0,uFlash:mid.flash||0});tri();g.activeTexture(g.TEXTURE0);
    return cv;
  }
  return{draw,cv,z,cup,digit,u,UL,dense};
}

/** Fireworks. shells: {t,p,col,col2,n,R,life,seed,kind}. rockets: {t0,t1,a,b,col}. Closed form in t. */
export function fireworks(shells,rockets,t,extra=[]){
  const o=[],lights=[];let count=0;const push=(a,b,c,i,w)=>{o.push(...a,...b,...c,i,w,0);count++};
  for(const s of shells){const a=t-s.t,life=s.life||1.7;if(a<0||a>life*1.25)continue;const R=E.rng(s.seed*7919+13),k=s.drag||2.6,gr=s.g??3.2;
    const pos=(d,sp,x)=>{const q=(1-Math.exp(-k*x))*s.R*sp;return[s.p[0]+d[0]*q,s.p[1]+d[1]*q,s.p[2]+d[2]*q-gr*(x-(1-Math.exp(-k*x))/k)/k*1.6]};
    for(let i=0;i<s.n;i++){const y=1-2*(i+.5)/s.n,r=Math.sqrt(1-y*y),f=i*2.39996+s.seed,j=()=>(R()-.5)*.16,d=unit([Math.cos(f)*r+j(),y+j(),Math.sin(f)*r+j()]),sp=.86+R()*.18,li=life*(.72+R()*.5),ph=R()*6.3,inner=i%5===0;if(a>li)continue;
      const e=a/li,tw=e>.45?.55+.45*Math.sin(t*38+ph*5):1,I=(s.I||1)*(3.2*Math.exp(-e*2.6)+.9*(1-e))*(1-e**4)*tw*Math.min(1,a*5+.10),c=inner&&s.col2?s.col2:s.col,N=5,tl=(s.tail||.2)*(1+e*.8);let prev=pos(d,inner?sp*.62:sp,a);
      const hot=Math.exp(-a*7);for(let q=0;q<N;q++){const nx=pos(d,inner?sp*.62:sp,Math.max(0,a-tl*(q+1)/N)),fd=(1-q/N)**1.7;push(prev,nx,c.map(v=>v+(1-v)*hot*.8),I*fd,(s.w||.05)*(1-.12*q));prev=nx}}
    const I=(s.I||1)*(3.0*Math.exp(-a*5)+.9*Math.exp(-a*1.7))*(s.lit??1);if(a<.07)push(s.p,s.p.map((v,i)=>v+(i===2?.01:0)),[1,.95,.85],7*(1-a/.07),s.R*.09);lights.push({p:s.p,c:s.col.map(v=>(v*.75+.25)*I),I})}
  for(const r of rockets){if(t<r.t0||t>r.t1+.35)continue;const R=E.rng(r.seed||5),T=r.t1-r.t0,at=x=>{const e=E.clamp((x-r.t0)/T),q=1-(1-e)**1.7;return[0,1,2].map(i=>r.a[i]+(r.b[i]-r.a[i])*q+(i<2?Math.sin(e*7+i)*.02*(r.wob||0):0))};
    if(t<=r.t1){let p=at(t);for(let i=0;i<14;i++){const q=at(t-.018*(i+1)),wz=E.clamp((p[2]-r.a[2])/4,.12,1);push(p,q,[1,.86,.55],4.5*(1-i/14)**2,(r.w||.05)*wz*(1-i/20));p=q}lights.push({p:at(t),c:[2.2,1.7,1.0].map(v=>v*(r.lit??1)),I:2})}
    for(let i=0;i<(r.n||90);i++){const b=r.t0+R()*T*1.0,x=t-b,li=.18+R()*.42;const v=[(R()-.5),(R()-.5),(R()-.8)].map(v=>v*(r.spread||1.6));if(x<0||x>li)continue;const p=at(b),pt=y=>[p[0]+v[0]*y,p[1]+v[1]*y,p[2]+v[2]*y-3*y*y];push(pt(x),pt(Math.max(0,x-.03)),[1,.72,.32],3*(1-x/li),(r.w||.05)*.45*E.clamp((p[2]-r.a[2])/3,.12,1))}}
  for(const q of extra)push(...q);
  lights.sort((a,b)=>b.I-a.I);return{verts:new Float32Array(o),count,lights};
}
