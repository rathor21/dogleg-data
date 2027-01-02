// A golf green in the last hot light of the day, under one sodium lamp. One fragment shader: cut grass, ball, cup, tree line, far lights.
// One canvas can hold several shots side by side: ../final-story/ has nine.
// Lengths are centimeters, z is up, the hole is at the origin. Each call draws one sample; the film averages many of
// them over a lens and a shutter, which gives the depth of field and the motion blur.
export const R = 5.4, BALL = 2.13;

const FRAG = `#version 300 es
precision highp float;
out vec4 frag;
uniform vec3 uEye,uFwd,uRight,uUp,uBall,uLight; uniform vec2 uJit,uLens; uniform float uFocal,uFocus,uSeed,uPool,uKey; uniform vec2 uPoolAt; uniform mat3 uSpin; uniform vec2 uMid,uSite; uniform vec3 uTurf,uAir; uniform float uPin;
const float R=${R},RB=${BALL},PI=3.14159265,H=.42;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb3(vec2 p){float a=.55,s=0.;for(int i=0;i<3;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}

// light: a hard sodium key from one side that falls off, and violet light from the sky
float shadow(vec3 p){vec3 b=uBall-p;float t=dot(b,uLight);if(t<0.)return 1.;float d=length(b-uLight*t);return smoothstep(RB-.10-.02*t,RB+.10+.03*t,d);}
float pinShade(vec2 p){if(uPin<.5)return 1.;vec2 l=normalize(uLight.xy);float t=-dot(p,l);return t<0.?1.:1.-.85*smoothstep(1.15+.006*t,.75-.002*t,abs(p.x*l.y-p.y*l.x));}
float pool(vec2 p){float d=length((p-uPoolAt)*vec2(1.,.72))/uPool;return uKey*(1./(1.+pow(d,3.2))+.012);}
const vec3 KEY=vec3(1.12,.80,.46),SKY=vec3(.085,.050,.105);

vec3 backdrop(vec3 d){
  float el=d.z/length(d.xy),az=atan(d.x,abs(d.y))+uSite.x*.01;
  vec3 c=mix(vec3(1.25,.40,.09),vec3(.80,.13,.17),smoothstep(.02,.15,el));c=mix(c,vec3(.22,.045,.20),smoothstep(.11,.30,el));c=mix(c,vec3(.035,.018,.085),smoothstep(.24,.60,el));
  float cloud=smoothstep(.50,.74,fbm(vec2(az*2.6+3.,el*17.)))*smoothstep(.04,.12,el);c=mix(c,c*vec3(.42,.34,.55)+vec3(.20,.045,.03)*exp(-el*5.),cloud*.8);
  float trees=.050+.055*fbm(vec2(az*9.,2.))+.02*vn(vec2(az*70.,5.));
  if(el<trees)c=vec3(.012,.006,.014);
  for(int i=0;i<7;i++){float a=-.52+.19*float(i)+.09*h2(vec2(i,3.)),e=.018+.022*h2(vec2(i,8.));float r=length(vec2(az-a,el-e));
    c+=mix(vec3(1.,.55,.18),vec3(1.,.80,.50),step(.7,h2(vec2(i,5.))))*step(r,.0042)*(6.+14.*h2(vec2(i,6.)));}
  return c*uAir;}

// cut grass as a stack of thin layers
vec4 turf(vec3 o,vec3 d,out float tt){
  float t0=(H-o.z)/d.z,t1=-o.z/d.z;tt=t1;vec3 g=o+d*t1;float dist=length(g-o);
  vec2 q=g.xy;float mow=.5+.5*sin(dot(q,vec2(.86,.5))*.052);
  float patch_=fb3((q+uSite)*.045),fine=fb3(q*.5+9.);
  vec3 tint=mix(vec3(.085,.115,.060),vec3(.16,.175,.095),patch_*.8+fine*.25)*(.82+.30*mow);tint=mix(tint,vec3(.20,.17,.11),.55*smoothstep(.60,.80,fb3((q+uSite)*.16+20.)));tint*=uTurf;
  const int N=10;float lod=smoothstep(140.,420.,dist),start=h2(gl_FragCoord.xy+uSeed);vec2 wind=(vec2(vn(q*.9),vn(q*.9+40.))-.5)*.55+vec2(.10,.16)*(mow-.5);
  if(lod<1.)
  for(int i=0;i<N;i++){float k=1.-(float(i)+start)/float(N);vec3 p=o+d*mix(t1,t0,k);if(length(p.xy)<R+.03)continue;
    vec2 u=(p.xy-wind*k*k)/.125;
    for(int s=0;s<2;s++){vec2 w=s==0?u:mat2(.8,.6,-.6,.8)*u*1.13+7.7;vec2 c=floor(w),f=fract(w)-.5;float h=h2(c+float(s)*17.);f-=(vec2(h2(c+1.3),h2(c+7.1))-.5)*.5;
      float a=h*6.28;f=vec2(cos(a)*f.x+sin(a)*f.y,(-sin(a)*f.x+cos(a)*f.y)*2.1);
      float top=.50+.50*h;if(k<top&&length(f)<.50*(1.-.55*k/top)){
        float lit=shadow(p)*pinShade(p.xy)*pool(p.xy),rim=smoothstep(R+2.6,R,length(p.xy));
        float depth=mix(.10+.90*pow(k/.95,1.7),.42,lod),glint=pow(h2(c+3.),9.)*1.5*k;
        vec3 col=tint*(.62+.8*h2(c+11.));tt=mix(t1,t0,k);
        return vec4(col*(KEY*lit*3.1*depth*(1.+glint)+SKY*(.5+k)*1.3),1.);}}}
  return vec4(tint*(KEY*shadow(g)*pinShade(q)*pool(q)*mix(.22,1.42,lod)+SKY*mix(.5,1.35,lod)),1.);}

vec3 cup(vec3 o,vec3 d,out float t){ // inside the hole
  float A=dot(d.xy,d.xy),B=dot(o.xy,d.xy),C=dot(o.xy,o.xy)-R*R;t=(-B+sqrt(max(B*B-A*C,0.)))/A;vec3 p=o+d*t;
  if(p.z<-10.2){t=(-10.2-o.z)/d.z;return vec3(.004);}
  vec3 n=vec3(-p.xy/R,0);float th=atan(p.y,p.x),h=-p.z;vec3 alb;
  if(h<2.5+.05*vn(vec2(th*14.,2.)))alb=mix(vec3(.05,.032,.02),vec3(.13,.09,.055),fbm(vec2(th*R,p.z)*2.6))*(.6+.6*vn(vec2(th*R,p.z)*15.));
  else alb=vec3(.72,.73,.70)*(1.-.25*fbm(vec2(th*6.,p.z*.6)));
  float tt=h/uLight.z;vec2 q=p.xy+uLight.xy*tt;float lit=smoothstep(R+.02+.02*tt,R-.14-.02*tt,length(q))*max(dot(n,uLight),0.)*shadow(p);
  return alb*(KEY*uKey*lit*2.3+(SKY*1.0+KEY*uKey*.030)*1./(1.+pow(h/3.4,2.2)));}

float dimple(vec3 p){const float n=340.,G=1.6180339887;float phi=min(atan(p.y,p.x),PI),c=p.z;
  float k=max(2.,floor(log(n*PI*sqrt(5.)*(1.-c*c))/log(G+1.)));float Fk=pow(G,k)/sqrt(5.);vec2 F=vec2(floor(Fk+.5),floor(Fk*G+.5));
  vec2 ka=-2.*F/n,kb=2.*PI*(fract((F+1.)*G)-(G-1.));mat2 iB=mat2(ka.y,-ka.x,-kb.y,kb.x)/(ka.y*kb.x-ka.x*kb.y);
  vec2 cc=floor(iB*vec2(phi,c-(1.-1./n)));float d=8.;
  for(int s=0;s<4;s++){float ct=dot(ka,vec2(s&1,s>>1)+cc)+(1.-1./n);ct=clamp(ct,-1.,1.)*2.-ct;float i=floor(n*.5-ct*n*.5);
    float ph=2.*PI*fract(i*(G-1.));ct=1.-(2.*i+1.)/n;float st=sqrt(max(0.,1.-ct*ct));vec3 q=vec3(cos(ph)*st,sin(ph)*st,ct)-p;d=min(d,dot(q,q));}
  return sqrt(d);}
float bump(vec3 n){return smoothstep(.090,.040,dimple(uSpin*n));}
vec3 ballCol(vec3 p,vec3 d){
  vec3 n=normalize(p-uBall),t=normalize(cross(n,vec3(.3,.9,.2))),b=cross(n,t);float e=.014,h0=bump(n);
  vec3 N=normalize(n-.62*((bump(normalize(n+e*t))-h0)*t+(bump(normalize(n+e*b))-h0)*b));
  vec3 alb=vec3(.80,.80,.77)*(1.-.20*h0);vec3 o=uSpin*n;
  alb=mix(alb,vec3(.03,.03,.035),smoothstep(.045,.03,abs(o.x))*step(.35,o.y)); // his mark: one line with a pen
  float dirt=smoothstep(.62,.78,fbm(o.xy*3.+o.z*2.+4.));alb*=1.-.25*dirt;
  float key=pool(uBall.xy);float dif=smoothstep(-.02,1.,dot(N,uLight));vec3 hv=normalize(uLight-d);
  vec3 c=alb*(KEY*key*dif*2.5+SKY*(.8+.9*N.z)+vec3(.022,.028,.016)*key*max(-N.z*.7+.35,0.));
  c+=KEY*key*pow(max(dot(N,hv),0.),70.)*.9*step(0.,dot(n,uLight));
  return c*mix(.35,1.,smoothstep(-RB,-RB*.35,p.z-uBall.z));}

void main(){
  vec2 px=(gl_FragCoord.xy-uMid+uJit)/uFocal;
  float la=h2(gl_FragCoord.xy*.37+3.)*6.2832;vec2 ln=mat2(cos(la),sin(la),-sin(la),cos(la))*uLens; // turned per pixel, so blur is grain and not ghosts
  vec3 pin=uEye+(uFwd+uRight*px.x+uUp*px.y)*uFocus,o=uEye+uRight*ln.x+uUp*ln.y,d=normalize(pin-o);
  vec3 c,b=uBall-o;float tg=1e5,m=dot(b,d),D=m*m-dot(b,b)+RB*RB,tb=D>0.&&m>0.?m-sqrt(D):1e6;
  if(tb<1e5&&o.z+d.z*tb>H){frag=vec4(ballCol(o+d*tb,d),1.);return;} // above the grass nothing hides the ball
  if(d.z<-.0004){vec3 g=o+d*(-o.z/d.z);
    if(length(g.xy)<R){float t;c=cup(o,d,t);tg=t;
      if(t*d.z+o.z>-.0){c=turf(o,d,tg).rgb;}}
    else c=turf(o,d,tg).rgb;
    float far=length(g.xy-o.xy);c=mix(c,vec3(.016,.008,.014),smoothstep(600.,4200.,far));}
  else c=backdrop(d);
  if(tb<tg){c=ballCol(o+d*tb,d);tg=tb;}
  if(uPin>.5){const float P=.95;float A=dot(d.xy,d.xy),B=dot(o.xy,d.xy),Q=B*B-A*(dot(o.xy,o.xy)-P*P),tp=(-B-sqrt(max(Q,0.)))/A;vec3 p=o+d*tp; // the flagstick
    if(Q>0.&&tp>0.&&tp<tg&&p.z>-10.){vec3 n=vec3(p.xy/P,0.);float lit=max(dot(n,uLight),0.)*smoothstep(-1.,1.,p.z);c=vec3(.80,.78,.70)*(KEY*pool(vec2(0.))*lit*2.2+SKY*1.1);}}
  frag=vec4(c,1.);
}`;

// averages the samples in floating point, then grades: hot, hard, grainy
const GRADE = `#version 300 es
precision highp float;out vec4 frag;uniform sampler2D uSum;uniform float uN,uT,uFade,uEdge;uniform vec2 uSize;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 at(vec2 p){return texture(uSum,p/uSize).rgb/uN;}
void main(){vec2 p=gl_FragCoord.xy;vec3 c=at(p),b=vec3(0);float w=0.,tw=h2(p*.71)*6.2832;
  for(int i=0;i<40;i++){float a=float(i)*2.39996+tw,r=5.5*sqrt(float(i)+.5)*1.9;vec3 s=at(p+vec2(cos(a),sin(a))*r);float k=exp(-r*r/2600.);b+=max(s-.55,0.)*k;w+=k;}
  c+=b/w*.22;
  float l=dot(c,vec3(.25,.65,.10));c=mix(vec3(l),c,.96);
  c*=.80;c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);c=pow(c,vec3(.4545));c=mix(c,c*c*(3.-2.*c),.35);
  vec2 e=p/uSize*vec2(1080.,1920.);float v=length((e-vec2(540.,1010.))/vec2(1000.,1350.));c*=1.-.55*uEdge*smoothstep(.35,1.05,v);c*=1.-.62*uEdge*smoothstep(880.,420.,e.y);
  float g=h2(floor(p/1.5)+fract(uT*7.13)*311.)+h2(floor(p/1.5)+fract(uT*3.7)*97.)-1.;c+=g*.052*(.35+1.3*sqrt(clamp(l,0.,1.)))*(1.-.5*l);
  frag=vec4(c*uFade,1.);}`;

const norm = (v) => { const n = Math.hypot(...v); return v.map((x) => x / n); }, sub = (a, b) => a.map((x, i) => x - b[i]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const halton = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

export function makeWorld(W = 1080, H = 1920) {
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false });
  if (!gl.getExtension("EXT_color_buffer_float") || !gl.getExtension("EXT_float_blend")) throw new Error("no float targets");
  const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const program = (frag) => {
    const p = gl.createProgram(), at = new Map();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}"));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return (u) => { gl.useProgram(p); for (const [k, v] of Object.entries(u)) {
      if (!at.has(k)) at.set(k, gl.getUniformLocation(p, k));
      if (typeof v === "number") gl.uniform1f(at.get(k), v); else if (v.length === 9) gl.uniformMatrix3fv(at.get(k), false, v); else gl[`uniform${v.length}fv`](at.get(k), v);
    } gl.drawArrays(gl.TRIANGLES, 0, 3); };
  };
  const trace = program(FRAG), grade = program(GRADE);
  const tex = gl.createTexture(), fb = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, W, H);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.viewport(0, 0, W, H); gl.blendFunc(gl.ONE, gl.ONE);
  /** Draw a frame at time t. Each shot(t) gives { eye, look, focal, focus, aperture, ball, spin, light, pool, poolAt, key }.
   *  A shot may also give box [x, y, w, h] and mid [x, y] in pixels from the top left, pin, site, turf and air. edge is how dark the frame's edge goes. */
  return { canvas, frame(shots, t, n, shutter, { fade = 1, edge = 1 } = {}) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.enable(gl.SCISSOR_TEST);
    for (const shot of [shots].flat()) for (let i = 0; i < n; i++) {
      const s = { box: [0, 0, W, H], mid: [W / 2, H / 2], pin: 0, site: [0, 0], turf: [1, 1, 1], air: [1, 1, 1], ...shot(t + (i + .5) / n * shutter) };
      const fwd = norm(sub(s.look, s.eye)), right = norm(cross(fwd, [0, 0, 1])), up = cross(right, fwd);
      const r = s.aperture * Math.sqrt((i + .5) / n), a = i * 2.39996, [x, y, w, h] = s.box.map(Math.round);
      gl.scissor(x, H - y - h, w, h);
      trace({ uEye: s.eye, uFwd: fwd, uRight: right, uUp: up, uBall: s.ball, uSpin: s.spin, uLight: norm(s.light), uPool: s.pool, uPoolAt: s.poolAt, uKey: s.key,
        uMid: [s.mid[0], H - s.mid[1]], uPin: s.pin, uSite: s.site, uTurf: s.turf, uAir: s.air,
        uFocal: s.focal, uFocus: s.focus, uSeed: i * 1.37, uLens: [r * Math.cos(a), r * Math.sin(a)], uJit: [halton(i + 1, 2) - .5, halton(i + 1, 3) - .5] });
    }
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    grade({ uN: n, uT: t, uFade: fade, uEdge: edge, uSize: [W, H] }); gl.finish();
  } };
}
