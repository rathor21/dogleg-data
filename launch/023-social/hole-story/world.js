// The view from the bottom of a golf hole. One fragment shader traces the cup, the ball, the grass, the flag,
// the sky and four golfers. Lengths are centimeters, z is up, the camera sits at the origin and looks up.
export const R = 5.4, TOP = 11, BALL = 2.13, FOCAL = 795, CX = 540, CY = 670; // the last three are output pixels

const FRAG = `#version 300 es
precision highp float;
out vec4 frag;
uniform vec2 uJit; uniform float uTime, uWind, uCloud, uStars, uStarTurn, uSunI, uAmb, uCover, uPole, uHeads, uBlink, uCorona;
uniform vec3 uZen, uHaze, uSunC, uSun, uBall, uMoon; uniform mat3 uSpin; uniform vec2 uGaze; uniform vec4 uLean;
const float R=${R}, TOP=${TOP}.0, RB=${BALL}, PI=3.14159265;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}

vec3 sky(vec2 q){ // q = direction.xy / direction.z
  vec3 c=mix(uZen,uHaze,.18+.9*dot(q,q));
  if(uStars>0.){
    vec2 s=rot(uStarTurn)*(q-vec2(.16,.1));
    c+=uStars*vec3(.10,.11,.2)*smoothstep(.35,.8,fbm(s*3.+7.))*exp(-9.*s.x*s.x);
    for(int k=0;k<3;k++){float g=22.+15.*float(k);vec2 p=s*g+float(k)*9.,i=floor(p),f=fract(p)-.5;float r=h2(i+.5);
      vec2 o=(vec2(h2(i+1.7),h2(i+9.2))-.5)*.6;float d=length(f-o);
      if(r>.55)c+=uStars*mix(vec3(1.,.85,.7),vec3(.75,.87,1.),h2(i+4.))*smoothstep(.09+.07*(r-.55),.0,d)*(.35+1.8*pow((r-.55)/.45,4.));}
    vec2 m=q-uMoon.xy;float d=length(m),e=uMoon.z;
    if(e>0.){float in_=smoothstep(.083,.080,d);float tx=.72+.4*fbm(m*26.+4.);c=mix(c,vec3(1.,.97,.88)*tx,in_*e);c+=e*vec3(.5,.55,.7)*.35*exp(-max(d-.08,0.)*16.)*(1.-in_);}
  }
  vec2 p=q*2.1+vec2(uCloud,uCloud*.35);float n=fbm(p+.55*fbm(p*1.7+uCloud*.4)),k=smoothstep(.44,.72,n);
  float lit=clamp(.72+2.6*(n-fbm(p+.09*normalize(uSun.xy+.001))),0.,1.3);
  vec3 cl=mix(uHaze*.72,vec3(1.)*max(max(uHaze.r,uHaze.g),uHaze.b)*mix(vec3(1),uSunC,.6)*1.08,lit);
  return mix(c,cl,k*.88*(1.-.75*uStars))*.60;
}

// the flag and its stick, seen from underneath
vec4 pole(vec3 d){
  if(uPole>=1.)return vec4(0);
  float up=uPole*uPole*260.;vec2 P=vec2(.75,2.35)+vec2(150.,60.)*pow(uPole,3.);
  vec2 q=d.xy/d.z;vec4 o=vec4(0);
  vec2 dir=normalize(vec2(-.95,-.42)),n=vec2(-dir.y,dir.x);float z=190.+up;vec2 a;float s=0.,w=0.,h=0.;
  for(int i=0;i<5;i++){a=q*z-P;s=dot(a,dir);w=(4.5*sin(s*.17-uTime*7.)+1.8*sin(s*.31-uTime*11.))*smoothstep(0.,26.,s);h=(dot(a,n)-w+11.)/.62;z=172.+up+clamp(h,-5.,42.);}
  float aa=.35;float in_=smoothstep(0.,aa,s)*smoothstep(0.,aa*2.,h)*smoothstep(0.,aa*2.,37.-h)*smoothstep(0.,aa,62.-s);
  float fold=cos(s*.17-uTime*7.);o=vec4(vec3(.93,.20,.40)*(.74+.34*fold)*(uAmb*.8+.25)+uSunC*uSunI*.1,in_);o.rgb*=.62;
  // stick: a vertical cylinder from z0 up to 212
  float A=dot(d.xy,d.xy),B=dot(d.xy,P),C=dot(P,P)-.64*.64,D=B*B-A*C;
  if(D>0.){float t=(B-sqrt(D))/A;float pz=d.z*t;if(t>0.&&pz>up*.9-1.&&pz<212.+up){vec2 nn=(d.xy*t-P)/.64;float e=.20+.75*pow(max(dot(nn,normalize(vec2(-.55,-.83))),0.),1.4)+.22*pow(max(nn.x,0.),4.);
    vec3 col=mix(vec3(.93,.92,.86),vec3(.93,.92,.86)*.9,step(.5,fract(pz/30.)));float deep=smoothstep(0.,TOP,pz);
    o=vec4(col*(e*mix(.16,1.,deep)*(uAmb+.1)+uSunC*uSunI*.35*deep*max(dot(vec3(nn,0),uSun),0.)),1.);}}
  return o;
}

// blades leaning over the edge
vec4 grass(vec3 d){
  vec2 q=d.xy/d.z*(TOP+.15);float r=length(q),th=atan(q.y,q.x),into=R+.12-r;vec4 o=vec4(0);
  if(into>1.15)return o;
  for(int k=0;k<4;k++){float N=74.+13.*float(k),x=(th/(2.*PI)+.5)*N;
    for(int j=-1;j<=1;j++){float i=floor(x)+float(j),id=mod(i,N)+float(k)*131.;
      float L=mix(.18,.62,h1(id))+.42*step(.93,h1(id+5.)),bend=(h1(id+2.)-.5)*1.5+.35*uWind*sin(uTime*3.+id*.7+th*3.);
      float u=into/L;if(u>1.)continue;float c=(x-i-.5-(h1(id+8.)-.5))*2.*PI*R/N-bend*into*into/L*.9;float wd=.085*(1.-pow(max(u,0.),1.6));
      float a=smoothstep(wd,wd-.022,abs(c));if(a>0.){vec3 g=mix(vec3(.13,.36,.08),vec3(.42,.68,.17),h1(id+3.));
        vec3 col=g*(uAmb*(.35+.75*max(u,0.))+.05)+g*uSunC*uSunI*.38*(.4+u);col*=(.75+.35*smoothstep(-wd,wd,c))*.72;o=mix(o,vec4(col,1.),a);}}}
  return o;
}

// golf ball dimples: the nearest point of a spherical spiral
float dimple(vec3 p){const float n=340.,G=1.6180339887;float phi=min(atan(p.y,p.x),PI),c=p.z;
  float k=max(2.,floor(log(n*PI*sqrt(5.)*(1.-c*c))/log(G+1.)));float Fk=pow(G,k)/sqrt(5.);vec2 F=vec2(floor(Fk+.5),floor(Fk*G+.5));
  vec2 ka=-2.*F/n,kb=2.*PI*(fract((F+1.)*G)-(G-1.));mat2 iB=mat2(ka.y,-ka.x,-kb.y,kb.x)/(ka.y*kb.x-ka.x*kb.y);
  vec2 cc=floor(iB*vec2(phi,c-(1.-1./n)));float d=8.;
  for(int s=0;s<4;s++){float ct=dot(ka,vec2(s&1,s>>1)+cc)+(1.-1./n);ct=clamp(ct,-1.,1.)*2.-ct;float i=floor(n*.5-ct*n*.5);
    float ph=2.*PI*fract(i*(G-1.));ct=1.-(2.*i+1.)/n;float st=sqrt(max(0.,1.-ct*ct));vec3 q=vec3(cos(ph)*st,sin(ph)*st,ct)-p;d=min(d,dot(q,q));}
  return sqrt(d);}
float bump(vec3 n){float d=dimple(uSpin*n);return smoothstep(.088,.045,d);}

vec3 ballShade(vec3 p,vec3 d){
  vec3 n=normalize(p-uBall),t=normalize(cross(n,vec3(.3,.9,.2))),b=cross(n,t);float e=.014,h0=bump(n);
  vec3 N=normalize(n-2.2*((bump(normalize(n+e*t))-h0)*t+(bump(normalize(n+e*b))-h0)*b)*.30);
  vec3 o=uSpin*n;float line=smoothstep(.055,.04,abs(o.x))*step(.25,o.y)*(1.-uCover);
  vec3 alb=mix(vec3(.97,.97,.94),vec3(.80,.06,.1),line)*(1.-.30*h0);
  float in_=smoothstep(TOP+2.,TOP-4.,uBall.z),up=N.z*.5+.5;
  vec3 green=vec3(.40,.46,.33);
  vec3 amb=uAmb*(mix(uZen,uHaze,.6)*(.16+1.0*up*up)+green*(.20+.62*pow(max(dot(N,normalize(vec3(-uBall.xy*.10+vec2(-.5,.55),-.75))),0.),1.5))*(1.-in_))*mix(1.,.33,in_);
  float sun=max(dot(N,uSun),0.)*mix(1.,.25,in_);
  float fr=pow(1.-max(dot(-d,n),0.),3.);
  vec3 c=alb*(amb+uSunC*uSunI*sun*.95)+fr*mix(uZen,uHaze,.5)*uAmb*.5*mix(1.,.35,in_);
  c*=.98*mix(1.,.10+.9*pow(1.-max(dot(-d,n),0.),1.6),uCover);
  return c;
}

// ---- four golfers looking down the hole ----
float ell(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/b;}
float disc(vec3 p,float rx,float rz,float h){vec2 q=vec2(length(vec2(p.x,p.z*rx/rz))-rx+h,abs(p.y))*vec2(min(1.,rz/rx),1.);return length(max(q,0.))+min(max(q.x,q.y),0.)-h;}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 q=p-a,c=b-a;return length(q-c*clamp(dot(q,c)/dot(c,c),0.,1.))-r;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
void put(inout vec2 m,float d,float id){if(d<m.x)m=vec2(d,id);}
// where golfer k is: local x right, y toward the top of the head, z toward the hole
vec3 local(vec3 p,int k){float a=vec4(.72,2.42,3.95,5.42)[k],in_=uLean[k];vec2 c=vec2(cos(a),sin(a));
  p.xy-=c*mix(62.,vec4(18.8,19.2,18.4,19.6)[k],in_);p.z-=vec4(67.,71.,66.,70.)[k];
  vec3 q=vec3(dot(p.xy,vec2(-c.y,c.x)),-dot(p.xy,c),-p.z);float r=vec4(.10,-.13,.07,-.08)[k];q.xy=rot(r)*q.xy;float t=.2;q.yz=mat2(cos(t),sin(t),-sin(t),cos(t))*q.yz;return q;}
vec2 golfer(vec3 p,int k){
  vec2 m=vec2(1e3,0);float far=length(p-vec3(0,-6,-2))-31.;if(far>4.)return vec2(far,0);
  float w=k==1||k==3?.92:1.;vec3 q=vec3(abs(p.x),p.yz);
  float f=ell(p,vec3(8.3*w,10.8,9.));f=smin(f,ell(p-vec3(0,-6.6,2.4),vec3(5.4*w,4.6,5.6)),3.);
  f=smin(f,ell(p-vec3(0,-1.3,9.6),vec3(1.5,1.9,2.1)*(k==2?1.35:1.)),.9);f=smin(f,ell(q-vec3(8.5*w,-.6,0),vec3(1.1,2.3,1.6)),.5);
  f=smin(f,cap(p,vec3(0,-9,-4),vec3(0,-18,-9),4.3),2.);put(m,f,1.);
  put(m,ell(p-vec3(0,-27,-13),vec3(20.*w,10.,10.)),2.);
  put(m,length(q-vec3(3.15,1.5,7.2))-2.05,3.);
  put(m,cap(q,vec3(1.5,4.7,8.5),vec3(4.9,k==1?5.2:4.6,7.3),.42),4.);                       // brows
  put(m,cap(vec3(q.x,p.y+.09*q.x*q.x*(k==0?.6:1.),p.z),vec3(0,-5.9,8.95),vec3(2.1,-5.9,8.45),.42),6.);   // a flat mouth
  if(k==0){float h=max(ell(p-vec3(0,2.2,-.6),vec3(9.3,10.6,9.9)),4.6-p.y-.12*p.z);put(m,h,5.);
    put(m,disc(vec3(p.x,p.y-5.4+.035*p.x*p.x,p.z-8.),7.4,8.6,.42),5.);}                        // cap
  if(k==1){float h=ell(p-vec3(0,1.8,-2.),vec3(9.2,11.,9.));put(m,max(h,5.2-p.y+.55*max(p.z-2.,0.)-.9*abs(p.x)*.35),7.);
    put(m,disc(p-vec3(0,6.3,-.2),9.1*.96,9.9,1.1),5.);put(m,disc(vec3(p.x,p.y-5.9+.03*p.x*p.x,p.z-8.),7.,8.2,.4),5.);
    put(m,smin(cap(p,vec3(7,4,-8),vec3(13,-3.+sin(uTime*2.)*.5,-7),2.6),cap(p,vec3(13,-3,-7),vec3(13.5,-12,-5),1.7),2.),7.);}       // visor and ponytail
  if(k==2){float b=ell(p-vec3(0,-7.2,2.9),vec3(6.9,5.,6.8));b=max(b,-ell(p-vec3(0,-5.6,9.6),vec3(3.,1.1,3.)));put(m,b-.25*sin(p.x*3.)*sin(p.y*3.)*sin(p.z*3.),7.);
    put(m,cap(q,vec3(.6,-3.7,9.6),vec3(3.4,-4.4,8.2),.85),7.);}                             // bald, big beard
  if(k==3){float y=p.y-5.;put(m,max(ell(p-vec3(0,4.4,0),vec3(9.,8.6,9.8)),4.4-p.y),5.);
    float r=length(vec2(p.x,p.z*.94));put(m,max(abs(p.y-5.4+.34*(r-9.))-.35,max(r-15.,8.-r)),5.);                                   // bucket hat
    vec3 g=q-vec3(3.25,1.4,9.4);float R1=length(g.xy)-2.75;put(m,length(vec2(R1,g.z))-.32,6.);put(m,cap(q,vec3(0,1.9,9.9),vec3(.7,1.9,9.7),.3),6.);} // glasses
  return m;}
vec2 crowd(vec3 p,out int who){vec2 m=vec2(1e3,0);who=0;for(int k=0;k<4;k++){if(uLean[k]<=0.)continue;vec2 g=golfer(local(p,k),k);if(g.x<m.x){m=g;who=k;}}return m;}
vec4 people(vec3 d){
  if(uHeads<=0.)return vec4(0);float t=40.;int who;vec2 m;
  for(int i=0;i<140;i++){m=crowd(d*t,who);if(m.x<.02||t>140.)break;t+=m.x*.7;}
  if(m.x>.12)return vec4(0);
  vec3 p=d*t,l=local(p,who);vec2 e=vec2(.05,0);int z_;
  vec3 n=normalize(vec3(crowd(p+e.xyy,z_).x-crowd(p-e.xyy,z_).x,crowd(p+e.yxy,z_).x-crowd(p-e.yxy,z_).x,crowd(p+e.yyx,z_).x-crowd(p-e.yyx,z_).x));
  vec3 skin=vec3[4](vec3(.90,.62,.47),vec3(.52,.31,.20),vec3(.94,.68,.55),vec3(.74,.49,.33))[who];
  vec3 shirt=vec3[4](vec3(.95,.95,.9),vec3(.96,.55,.66),vec3(.16,.38,.62),vec3(.95,.72,.25))[who];
  vec3 hat=vec3[4](vec3(.78,.1,.13),vec3(.97,.97,.94),vec3(1),vec3(.20,.42,.33))[who];
  vec3 hair=vec3[4](vec3(.2,.13,.08),vec3(.09,.06,.05),vec3(.62,.30,.12),vec3(.25,.2,.17))[who];
  float id=m.y;vec3 c=skin;if(id==1.){c=mix(c,c*vec3(1.1,.72,.68),.55*smoothstep(3.4,1.,length(vec2(abs(l.x)-4.6,l.y+2.8)))+.5*smoothstep(2.6,.6,length(l-vec3(0,-1.6,11.))));}
  if(id==2.)c=shirt;if(id==4.||id==7.)c=hair;if(id==5.)c=hat;if(id==6.)c=vec3(.10,.05,.05);
  if(id==3.){vec3 g=vec3(abs(l.x)-3.15,l.y-1.5,l.z-7.2);vec2 look=uGaze*vec2(sign(l.x),1.);float r=length(g.xy-look);c=mix(vec3(.05,.04,.04),vec3(.98),smoothstep(.82,.95,r));c=mix(vec3(1),c,smoothstep(.2,.3,length(g.xy-look-vec2(.3,.3))));
    float lid=mix(1.15,-2.2,uBlink);if(g.y>lid)c=skin*.86;if(g.y<-1.55+(who==0?.25:0.))c=skin*.86;}
  float ao=clamp(crowd(p+n*2.,z_).x/2.,0.,1.)*.5+.5*clamp(crowd(p+n*.7,z_).x/.7,0.,1.);ao=mix(.35,1.,ao);
  float down=-n.z*.5+.5;vec3 key=normalize(vec3(-.45,.5,-.75));
  vec3 L=vec3(.42,.46,.38)*(.25+.75*down)+vec3(.95,.86,.72)*pow(max(dot(n,key),0.),1.3)+uHaze*1.1*pow(1.-max(-dot(n,d),0.),3.)+uZen*.35*max(n.z,0.);
  return vec4(pow(c,vec3(1.25))*L*ao*.86,1.);
}

// light that reaches a point on the wall
vec3 wallLight(vec3 p,vec3 n){
  float h=TOP-p.z;float F=.40/(1.+pow(h/(.80*R),2.))+.012;
  vec3 tb=uBall-p;float dd=dot(tb,tb);float occ=1.-.85*clamp(RB*RB/dd*2.2*max(dot(n,normalize(tb)),0.),0.,1.);
  vec3 L=uAmb*mix(uZen,uHaze,.62)*F*occ*mix(1.,.10,uCover)*mix(1.,.55,uHeads);
  float t=h/uSun.z;vec2 q=p.xy+uSun.xy*t;float th=atan(q.y,q.x);float edge=R-.10-.22*vn(vec2(th*26.,1.))-.25*vn(vec2(th*9.,4.));
  float s=smoothstep(edge+.05+.012*t,edge-.05-.012*t,length(q))*max(dot(n,uSun),0.);
  vec3 c=tb-uSun*dot(tb,uSun);s*=mix(1.,smoothstep(RB-.15,RB+.18,length(c)),step(0.,dot(tb,uSun)));
  L+=uSunC*uSunI*s*1.05*exp(-max(h-4.,0.)*.16)*(1.-uCover)*(1.-uHeads);
  L+=uSunC*uSunI*.055*(1.-uCover)*(1.-uHeads)*exp(-abs(h-5.)*.18);
  L+=uCover*uCorona*vec3(1.,.72,.42)*.34*exp(-h*.62);
  return L;}
vec3 wall(vec3 d){
  float A=dot(d.xy,d.xy);float t=R/sqrt(A);vec3 p=d*t,n=vec3(-p.xy/R,0);float th=atan(p.y,p.x),h=TOP-p.z;vec3 alb;
  float soil=2.55+.05*sin(th*3.)+.10*vn(vec2(th*14.,2.));
  if(h<soil){vec2 u=vec2(th*R,p.z);float a=fbm(u*2.6),g=vn(u*17.);alb=mix(vec3(.15,.085,.045),vec3(.40,.26,.15),a)*(.65+.6*g);
    alb=mix(alb,vec3(.62,.52,.36),.8*smoothstep(.035,.0,abs(fract(th*11.+.35*fbm(u*1.3)*2.)-.5)*.5)*step(.35,vn(vec2(th*11.,3.)))*smoothstep(2.1,.4,h));   // roots
    alb=mix(alb,vec3(.20,.36,.09),smoothstep(.55,.0,h-.35*vn(vec2(th*40.,1.))));
    float peb=smoothstep(.86,.93,vn(u*2.3+9.));alb=mix(alb,vec3(.42,.35,.27),peb*.7);alb*=.45+.75*smoothstep(0.,1.4,h)*(1.-.35*smoothstep(1.9,2.6,h));
    n=normalize(n+vec3(0,0,1)*(vn(u*9.+vec2(0,.12))-vn(u*9.))*1.4);}
  else{alb=vec3(.86,.87,.84)*(1.-.10*fbm(vec2(th*5.,p.z*1.1)));float ring=smoothstep(.16,.0,abs(h-soil-.1));alb*=1.+.12*ring;
    alb*=1.-.35*smoothstep(.07,.0,abs(h-3.35));alb*=1.-.3*smoothstep(.05,.0,abs(h-7.1));
    alb*=1.-.22*smoothstep(.50,.75,fbm(vec2(th*9.,p.z*.35)+3.))*smoothstep(7.5,2.,h);}       // drips of dirt
  float rim=smoothstep(.0,.12,h-soil)+step(h,soil)*1.;
  return alb*wallLight(p,n)*mix(.55,1.,clamp(rim,0.,1.));}

void main(){
  vec2 px=vec2(gl_FragCoord.x,1920.-gl_FragCoord.y)+uJit;vec3 d=normalize(vec3(px.x-${CX}.,-(px.y-${CY}.),${FOCAL}.));
  vec2 q=d.xy/d.z;bool open=length(q)*TOP<R;vec3 c;
  if(open){c=sky(q);if(uCorona>0.)c+=uCorona*vec3(1.,.86,.62)*1.4;vec4 g=people(d);c=mix(c,g.rgb,g.a);}else c=wall(d);
  vec4 po=pole(d);if(!open&&uPole>.12)po.a=0.; // once lifted, the stick is above the turf
  float b=dot(uBall,d),D=b*b-dot(uBall,uBall)+RB*RB;bool hit=D>0.&&b>0.;vec3 bp=d*(b-sqrt(max(D,0.)));
  bool low=uBall.z<TOP+.6;
  if(!open&&(bp.z>TOP||length(bp.xy)>R))hit=false; // the turf and the wall hide the rest of the ball
  c=mix(c,po.rgb,open||po.a>.99?po.a:0.);
  if(hit&&!low)c=ballShade(bp,d);
  if(open){vec4 g=grass(d);c=mix(c,g.rgb,g.a);}
  if(hit&&low)c=ballShade(bp,d);
  float v=length((px-vec2(540.,670.))/vec2(1150.,1400.));c*=1.-.72*smoothstep(.28,1.,v);
  c*=.92;c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);c=pow(c,vec3(.4545));
  c+=(h2(px+fract(uTime)*91.)-.5)*.022;frag=vec4(c,1.);
}`;

export function makeWorld() {
  const cv = Object.assign(document.createElement("canvas"), { width: 1080, height: 1920 });
  const gl = cv.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false });
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}"));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr); gl.viewport(0, 0, 1080, 1920);
  const at = new Map(), loc = (n) => at.get(n) ?? at.set(n, gl.getUniformLocation(pr, n)).get(n);
  /** Draw one instant. `u` maps each uniform to a number or an array of 2, 3, 4 or 9. */
  return { canvas: cv, draw(u) {
    for (const [k, v] of Object.entries(u)) {
      if (typeof v === "number") gl.uniform1f(loc(k), v);
      else if (v.length === 9) gl.uniformMatrix3fv(loc(k), false, v);
      else gl[`uniform${v.length}fv`](loc(k), v);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.finish();
  } };
}
