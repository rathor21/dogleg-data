// The 3D stage: a particle core, three agents in orbit, the tools they shipped
// on an outer ring, and light that moves when something happened.

export const AGENT_COLORS = ["#ffb23e", "#5fe0ff", "#ff5f6d"]; // conductor, evaluator, publisher

const THREE_BASE = "three/addons/";
const CORE_COUNT = 46000;
const FLOOR_Y = -4.1;
const ORBIT_R = 7.3;
const TOOL_R = 14.2;
const WAVES = 6;
const PULSES = 110;
const TRAIL = 30;

const GLSL_NOISE = `
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.);
  vec3 i=floor(v+dot(v,C.yyy)),x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz),l=1.-g,i1=min(g.xyz,l.zxy),i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx,x2=x0-i2+C.yyy,x3=x0-.5;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  vec4 j=p-49.*floor(p*(1./49.)),x_=floor(j*(1./7.)),y_=floor(j-7.*x_);
  vec4 x=x_*(2./7.)+.5/7.-1.,y=y_*(2./7.)+.5/7.-1.,h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy),b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.,s1=floor(b1)*2.+1.,sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy,a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x),p1=vec3(a0.zw,h.y),p2=vec3(a1.xy,h.z),p3=vec3(a1.zw,h.w);
  vec4 n=1.79284291400159-.85373472095314*vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3));
  p0*=n.x;p1*=n.y;p2*=n.z;p3*=n.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const rand = (a, b) => a + Math.random() * (b - a);

// Each shape fills an array with CORE_COUNT points. `text:<words>` draws letters.
const SHAPES = {
  sphere(out) {
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < CORE_COUNT; i++) {
      const shell = i % 10 < 7;
      const k = (i + 0.5) / CORE_COUNT;
      const y = 1 - 2 * k;
      const r = Math.sqrt(1 - y * y);
      const a = golden * i;
      const R = shell ? 3 + rand(-0.04, 0.04) : 1.7 + 1.25 * Math.cbrt(Math.random());
      out.set([Math.cos(a) * r * R, y * R, Math.sin(a) * r * R], i * 3);
    }
  },
  knot(out) {
    for (let i = 0; i < CORE_COUNT; i++) {
      const t = (i / CORE_COUNT) * Math.PI * 2;
      const a = rand(0, Math.PI * 2);
      const w = 0.17 * Math.sqrt(Math.random());
      const R = 2.15 + 0.95 * Math.cos(3 * t);
      out.set(
        [R * Math.cos(2 * t) + Math.cos(a) * w, 1.25 * Math.sin(3 * t) + Math.sin(a) * w, R * Math.sin(2 * t) + Math.cos(a * 2) * w],
        i * 3,
      );
    }
  },
  helix(out) {
    for (let i = 0; i < CORE_COUNT; i++) {
      const y = rand(-3.6, 3.6);
      const t = y * 1.75;
      const kind = i % 5;
      if (kind === 4) {
        const s = Math.round(y * 4) / 4;
        const u = rand(-1, 1) * 1.7;
        out.set([Math.cos(s * 1.75) * u, s + rand(-0.02, 0.02), Math.sin(s * 1.75) * u], i * 3);
      } else {
        const side = kind % 2 ? Math.PI : 0;
        const j = 0.2 * Math.sqrt(Math.random());
        const a = rand(0, 6.283);
        out.set([Math.cos(t + side) * 1.7 + Math.cos(a) * j, y + Math.sin(a) * j, Math.sin(t + side) * 1.7 + Math.sin(a * 2) * j], i * 3);
      }
    }
  },
  galaxy(out) {
    for (let i = 0; i < CORE_COUNT; i++) {
      const r = 0.3 + 4.3 * Math.pow(Math.random(), 0.75);
      const arm = ((i % 4) / 4) * Math.PI * 2;
      const spread = (0.55 * (Math.random() + Math.random() - 1)) / (0.35 + r * 0.25);
      const a = arm + r * 1.15 + spread;
      const h = 0.5 * Math.exp(-r * 0.7) + 0.06;
      out.set([Math.cos(a) * r, (Math.random() + Math.random() - 1) * h * 1.8, Math.sin(a) * r], i * 3);
    }
  },
  tesseract(out) {
    const corners = [];
    for (let c = 0; c < 8; c++) corners.push([c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1]);
    const edges = [];
    for (let a = 0; a < 8; a++)
      for (let b = a + 1; b < 8; b++)
        if ([0, 1, 2].filter((k) => corners[a][k] !== corners[b][k]).length === 1) {
          edges.push([corners[a], corners[b], 2.25, 2.25], [corners[a], corners[b], 1.15, 1.15]);
        }
    for (const c of corners) edges.push([c, c, 2.25, 1.15]);
    for (let i = 0; i < CORE_COUNT; i++) {
      const [p, q, s, e] = edges[i % edges.length];
      const t = Math.random();
      const j = () => 0.05 * (Math.random() + Math.random() - 1);
      out.set([0, 1, 2].map((k) => p[k] * s * (1 - t) + q[k] * e * t + j()), i * 3);
    }
  },
  text(out, words) {
    const c = document.createElement("canvas");
    c.width = 1400;
    c.height = 360;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.textAlign = "center";
    g.textBaseline = "middle";
    let size = 250;
    do g.font = `${(size -= 6)}px Michroma, "Arial Black", sans-serif`;
    while (g.measureText(words).width > 1340);
    g.fillText(words, 700, 180);
    const px = g.getImageData(0, 0, c.width, c.height).data;
    const hits = [];
    for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (px[(y * c.width + x) * 4 + 3] > 120) hits.push(x, y);
    const n = hits.length / 2 || 1;
    const per = words.length <= 2 ? 56 : words.length <= 4 ? 88 : 118; // short words stand taller
    for (let i = 0; i < CORE_COUNT; i++) {
      const h = Math.floor(Math.random() * n) * 2;
      const stray = i % 24 === 0;
      const depth = stray ? rand(-2, 2) : rand(-0.16, 0.16);
      out.set([((hits[h] ?? 700) - 700) / per + (stray ? rand(-0.5, 0.5) : 0), (180 - (hits[h + 1] ?? 180)) / per + (stray ? rand(-0.5, 0.5) : 0), depth], i * 3);
    }
  },
  scatter(out) {
    for (let i = 0; i < CORE_COUNT; i++) {
      const a = rand(0, 6.283);
      const z = rand(-1, 1);
      const R = rand(16, 46);
      const r = Math.sqrt(1 - z * z);
      out.set([Math.cos(a) * r * R, z * R * 0.6, Math.sin(a) * r * R], i * 3);
    }
  },
};
export const SHAPE_CYCLE = ["sphere", "knot", "galaxy", "helix", "tesseract"];

export async function createScene(canvas, { tools = [], calm = false } = {}) {
  const THREE = await import("three");
  const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { ShaderPass }, { OutputPass }] = await Promise.all([
    import(THREE_BASE + "postprocessing/EffectComposer.js"),
    import(THREE_BASE + "postprocessing/RenderPass.js"),
    import(THREE_BASE + "postprocessing/UnrealBloomPass.js"),
    import(THREE_BASE + "postprocessing/ShaderPass.js"),
    import(THREE_BASE + "postprocessing/OutputPass.js"),
  ]);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setClearColor(0x04060a, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 400);
  const colors = AGENT_COLORS.map((c) => new THREE.Color(c));
  const GOLD = colors[0];
  const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const shared = { uTime: { value: 0 }, uLevel: { value: 0 }, uKick: { value: 0 }, uPower: { value: 0 }, uPx: { value: 1 } };

  // ---------- backdrop and dust
  scene.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(180, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: shared,
        vertexShader: `varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec3 vP;uniform float uTime,uPower;${GLSL_NOISE}
          void main(){float n=snoise(vP*1.6+uTime*.008)*.5+.5;float m=snoise(vP*3.7-uTime*.012)*.5+.5;
          vec3 c=vec3(.004,.007,.012)+vec3(.006,.030,.045)*pow(n,2.5)+vec3(.050,.020,.004)*pow(m*n,3.)*1.6;
          c*=.35+.65*smoothstep(-.9,.5,vP.y+.35);gl_FragColor=vec4(c*uPower,1.);}`,
      }),
    ),
  );
  const pointShader = (size, color, drift) =>
    new THREE.ShaderMaterial({
      ...ADD,
      uniforms: { ...shared, uColor: { value: new THREE.Color(color) } },
      vertexShader: `attribute float seed;uniform float uTime,uPx;varying float vA;void main(){vec3 p=position;
        p.y+=sin(uTime*.13+seed*40.)*${drift.toFixed(2)};p.x+=cos(uTime*.09+seed*90.)*${drift.toFixed(2)};
        vec4 m=modelViewMatrix*vec4(p,1.);vA=.25+.75*pow(.5+.5*sin(uTime*(.4+seed)+seed*80.),3.);
        gl_PointSize=uPx*${size.toFixed(1)}*(.4+seed)/-m.z;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `uniform vec3 uColor;uniform float uPower;varying float vA;void main(){float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(uColor*vA*uPower,smoothstep(.5,.0,d));}`,
    });
  const cloud = (count, place) => {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(count * 3);
    const s = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      p.set(place(), i * 3);
      s[i] = Math.random();
    }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("seed", new THREE.BufferAttribute(s, 1));
    return g;
  };
  scene.add(new THREE.Points(cloud(2600, () => [rand(-26, 26), rand(-5, 13), rand(-26, 26)]), pointShader(26, "#8fb8c8", 0.9)));
  scene.add(
    new THREE.Points(
      cloud(1800, () => {
        const v = new THREE.Vector3().randomDirection().multiplyScalar(rand(70, 150));
        return [v.x, v.y, v.z];
      }),
      pointShader(300, "#cfe6ee", 0),
    ),
  );

  // ---------- the core
  const coreGroup = new THREE.Group();
  scene.add(coreGroup);
  const coreGeo = new THREE.BufferGeometry();
  const from = new Float32Array(CORE_COUNT * 3);
  const to = new Float32Array(CORE_COUNT * 3);
  const seeds = new Float32Array(CORE_COUNT * 4).map(() => Math.random());
  SHAPES.scatter(from);
  SHAPES.scatter(to);
  coreGeo.setAttribute("position", new THREE.BufferAttribute(from, 3));
  coreGeo.setAttribute("aTo", new THREE.BufferAttribute(to, 3));
  coreGeo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));
  const coreMat = new THREE.ShaderMaterial({
    ...ADD,
    uniforms: { ...shared, uMix: { value: 0 }, uFlat: { value: 0 }, uHeat: { value: new THREE.Vector3() }, uA: { value: GOLD }, uB: { value: colors[1] }, uC: { value: colors[2] } },
    vertexShader: `attribute vec3 aTo;attribute vec4 aSeed;uniform float uTime,uMix,uLevel,uKick,uPx,uFlat;uniform vec3 uHeat,uA,uB,uC;
      varying vec3 vC;varying float vA;${GLSL_NOISE}
      void main(){
        float m=clamp(uMix*1.7-aSeed.x*.7,0.,1.);m=m*m*(3.-2.*m);
        vec3 p=mix(position,aTo,m);
        float mid=sin(3.14159*m);
        float a=mid*(1.2+aSeed.y*1.6);p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;
        float n=snoise(p*.55+vec3(0.,uTime*.16,0.));
        float n2=snoise(p*1.5-uTime*.22);
        vec3 dir=normalize(p+1e-4);
        float loose=1.-uFlat*.86;
        p+=dir*(n*.34+n2*.10)*loose*(1.+uLevel*2.6);
        p+=dir*uLevel*.30*loose+dir*uKick*(.5+aSeed.z*2.2)*(1.-uFlat*.6);
        p+=mid*vec3(aSeed.y-.5,aSeed.z-.5,aSeed.w-.5)*3.2;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float hot=smoothstep(.15,.95,n*.6+n2*.5+uLevel*.5+uKick*.4);
        vec3 tint=uA;
        if(aSeed.w<.10+uHeat.y*.28)tint=uB;else if(aSeed.w>.965-uHeat.z*.28)tint=uC;
        vC=mix(tint*.62,mix(tint,vec3(1.,.86,.6),.42),hot)*(.60+hot*1.5*(1.-uFlat*.4)+uFlat*.8);
        vA=(.35+.65*aSeed.y)*(.62+uFlat*.38);
        gl_PointSize=uPx*(17.+aSeed.z*26.+hot*20.)/-mv.z;
        gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float uPower;varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5);
      float s=smoothstep(.5,.05,d);gl_FragColor=vec4(vC*uPower,s*vA);}`,
  });
  const core = new THREE.Points(coreGeo, coreMat);
  core.frustumCulled = false;
  coreGroup.add(core);

  const sunMat = new THREE.ShaderMaterial({
    ...ADD,
    uniforms: { ...shared, uShow: { value: 0 } },
    vertexShader: `varying vec3 vP,vN,vV;uniform float uLevel,uTime;void main(){vP=position;vN=normalize(normalMatrix*normal);
      vec4 m=modelViewMatrix*vec4(position*(1.+uLevel*.25),1.);vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec3 vP,vN,vV;uniform float uTime,uLevel,uShow,uKick,uPower;${GLSL_NOISE}
      void main(){float n=snoise(vP*2.2+uTime*.25)*.5+snoise(vP*5.1-uTime*.4)*.28+snoise(vP*11.+uTime*.6)*.14;
      float veins=pow(1.-abs(n),5.);float rim=pow(1.-abs(dot(vN,vV)),2.2);
      vec3 c=mix(vec3(.50,.10,.004),vec3(1.,.50,.09),veins)+vec3(1.,.75,.4)*pow(veins,5.)*.6;
      c=c*(.22+veins*.75+uLevel*1.1+uKick*.5)+vec3(1.,.5,.12)*rim*.7;
      gl_FragColor=vec4(c*uPower,uShow*(.25+.75*max(veins*.8,rim)));}`,
  });
  const sun = new THREE.Mesh(new THREE.IcosahedronGeometry(1.02, 24), sunMat);
  coreGroup.add(sun);

  const glowTexture = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.12, "rgba(255,255,255,.55)");
    r.addColorStop(0.4, "rgba(255,255,255,.12)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  })();
  const glow = (color, size, opacity) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color, opacity, ...ADD }));
    s.scale.setScalar(size);
    return s;
  };
  const coreGlow = glow("#ff9a2e", 13, 0);
  scene.add(coreGlow);

  // a net of linked points around the core, with signals running along it
  const net = (() => {
    const nodes = Array.from({ length: 340 }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / 340;
      const a = i * 2.39996;
      const r = Math.sqrt(1 - y * y);
      return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(3.35 + rand(-0.12, 0.3));
    });
    const pos = [];
    const along = [];
    nodes.forEach((n, i) => {
      nodes
        .map((m, j) => [n.distanceToSquared(m), j])
        .sort((a, b) => a[0] - b[0])
        .slice(1, 5)
        .forEach(([, j]) => {
          if (j < i) return;
          const phase = Math.random();
          pos.push(...n.toArray(), ...nodes[j].toArray());
          along.push(0, phase, 1, phase);
        });
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aT", new THREE.Float32BufferAttribute(along, 2));
    const m = new THREE.ShaderMaterial({
      ...ADD,
      uniforms: { ...shared, uShow: { value: 0 }, uColor: { value: GOLD } },
      vertexShader: `attribute vec2 aT;varying vec2 vT;uniform float uLevel,uKick;void main(){vT=aT;gl_Position=projectionMatrix*modelViewMatrix*vec4(position*(1.+uLevel*.12+uKick*.25),1.);}`,
      fragmentShader: `varying vec2 vT;uniform float uTime,uShow,uLevel,uPower;uniform vec3 uColor;void main(){
        float k=fract(uTime*(.18+vT.y*.3)+vT.y*17.);float s=exp(-60.*pow(vT.x-k*1.6+.3,2.));
        gl_FragColor=vec4(mix(uColor,vec3(1.,.9,.7),s*.5)*uPower,(.10+uLevel*.25+s*.95)*uShow);}`,
    });
    const l = new THREE.LineSegments(g, m);
    coreGroup.add(l);
    return l;
  })();

  // instrument rings: thin arcs cut into ticks and dashes, each on its own axis
  const ringMaterial = (color, style, arc) =>
    new THREE.ShaderMaterial({
      ...ADD,
      side: THREE.DoubleSide,
      uniforms: { ...shared, uShow: { value: 0 }, uHeat: { value: 0 }, uColor: { value: new THREE.Color(color) } },
      vertexShader: `varying vec2 vUv2;void main(){vUv2=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vUv2;uniform float uTime,uShow,uHeat,uPower;uniform vec3 uColor;void main(){
        float a=vUv2.x,r=vUv2.y,v=0.;
        ${
          {
            line: `v=.75;`,
            ticks: `float t=fract(a*${Math.round(arc * 46)}.);v=step(.82,t)*.95+step(.94,r)*.5;`,
            dash: `float t=fract(a*${Math.round(arc * 7)}.);v=step(.18,t)*.6;`,
            blocks: `float i=floor(a*${Math.round(arc * 22)}.);float h=fract(sin(i*78.233)*43758.5);float f=fract(a*${Math.round(arc * 22)}.);
              v=step(.15,f)*step(.38,h)*(.25+.75*step(.5,fract(h*7.+uTime*(.15+h*.35))));`,
            sweep: `v=pow(fract(a-uTime*.12),6.)*1.5+.10;`,
          }[style]
        }
        float ends=smoothstep(0.,.01,a)*smoothstep(1.,.99,a);
        gl_FragColor=vec4(uColor*(1.+uHeat*1.4)*uPower,v*uShow*${arc > 6.2 ? "1." : "ends"});}`,
    });
  const arcGeometry = (r0, r1, arc) => {
    const n = Math.max(24, Math.round(arc * 40));
    const pos = [];
    const uv = [];
    const idx = [];
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * arc;
      pos.push(Math.cos(t) * r0, Math.sin(t) * r0, 0, Math.cos(t) * r1, Math.sin(t) * r1, 0);
      uv.push(i / n, 0, i / n, 1);
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  };
  const rings = [];
  const ringHome = new THREE.Group();
  coreGroup.add(ringHome);
  const TAU = Math.PI * 2;
  [
    // radius, width, arc, style, colour, tilt x, tilt y, speed
    [3.95, 0.025, TAU, "line", 0, 1.57, 0, 0.05],
    [4.05, 0.2, TAU, "ticks", 0, 1.57, 0, -0.04],
    [4.4, 0.1, 4.4, "blocks", 0, 1.57, 0, 0.16],
    [4.62, 0.03, 5.2, "line", 1, 1.57, 0, -0.09],
    [4.75, 0.22, 2.2, "blocks", 1, 1.57, 0, -0.22],
    [5.15, 0.05, TAU, "dash", 0, 1.57, 0, 0.03],
    [5.3, 0.3, TAU, "sweep", 0, 1.57, 0, 0.0],
    [3.75, 0.05, 3.6, "dash", 0, 0.5, 0.4, 0.3],
    [3.9, 0.14, 2.4, "blocks", 0, 0.5, 0.4, -0.24],
    [4.15, 0.02, 5.4, "line", 1, 0.5, 0.4, 0.2],
    [3.8, 0.1, 3.1, "ticks", 0, 0.9, -0.9, -0.3],
    [4.2, 0.03, 4.1, "line", 0, 0.9, -0.9, 0.26],
    [4.35, 0.16, 1.5, "blocks", 2, 0.9, -0.9, 0.34],
    [3.7, 0.03, 4.9, "line", 0, -0.35, 1.25, -0.22],
    [4.0, 0.12, 2.0, "blocks", 0, -0.35, 1.25, 0.28],
  ].forEach(([r, w, arc, style, color, x, y, speed]) => {
    const holder = new THREE.Group();
    holder.rotation.set(x, y, 0);
    const m = new THREE.Mesh(arcGeometry(r, r + w, arc), ringMaterial(AGENT_COLORS[color], style, arc));
    m.rotation.z = rand(0, TAU);
    holder.add(m);
    ringHome.add(holder);
    rings.push({ m, holder, speed, tilt: x === 1.57 ? 0 : 1 });
  });

  // ---------- floor
  const waves = Array.from({ length: WAVES }, () => new THREE.Vector4(-100, 0, 0, 0));
  const waveColors = Array.from({ length: WAVES }, () => new THREE.Color());
  let nextWave = 0;
  const floorMat = new THREE.ShaderMaterial({
    ...ADD,
    side: THREE.DoubleSide,
    uniforms: { ...shared, uWaves: { value: waves }, uWaveColors: { value: waveColors }, uGold: { value: GOLD }, uIce: { value: colors[1] }, uScan: { value: 0 } },
    vertexShader: `varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vP;uniform float uTime,uPower,uLevel,uScan;uniform vec4 uWaves[${WAVES}];uniform vec3 uWaveColors[${WAVES}],uGold,uIce;
      float line(float x,float w){float f=fwidth(x);return smoothstep(w+f,w,abs(x));}
      void main(){float r=length(vP),a=atan(vP.y,vP.x),rr=r;
        float fade=smoothstep(30.,7.,r)*smoothstep(1.,4.,r);
        float rings=line(fract(r*.5+.5)-.5,.006)*.22;
        float sp=a/6.2831853*48.;float spokes=line((fract(sp+.5)-.5)*r*.13,.004)*.14*smoothstep(5.,9.,r);
        float tick=step(14.9,r)*step(r,15.25)*step(.72,fract(a/6.2831853*180.))*.55;
        float band=line(r-15.35,.015)*.7+line(r-7.3,.012)*.5;
        float sw=fract(-a/6.2831853-uTime*.045);float sweep=pow(sw,14.)*smoothstep(1.,.985,sw)*.16*smoothstep(17.,15.,r);
        vec3 c=uIce*(rings+spokes)*.75+uGold*(tick+band*.6)+uIce*sweep;
        float sd=r-uScan*17.;float scan=(exp(-pow(sd*6.,2.))+.22*smoothstep(-2.2,0.,sd)*step(sd,0.)*step(.5,fract(r*3.)))*step(.001,uScan)*(1.-uScan);c+=uIce*scan;
        for(int i=0;i<${WAVES};i++){float t=uTime-uWaves[i].x;if(t<0.||t>5.)continue;
          float d=distance(vP,uWaves[i].yz)-t*7.5;float w=exp(-d*d*2.2)+.35*exp(-pow(d+1.1,2.)*6.);
          c+=uWaveColors[i]*w*uWaves[i].w*.42*exp(-t*1.05)*(.25+.75*step(.5,fract(r*2.5)));}
        c=c/(1.+max(c.r,max(c.g,c.b))*.55);
        c+=uGold*exp(-r*.34)*(.10+uLevel*.4);
        gl_FragColor=vec4(c*uPower,max(fade,.0));}`,
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 96), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR_Y;
  scene.add(floor);
  const wave = (point, color, strength) => {
    const i = nextWave++ % WAVES;
    waves[i].set(shared.uTime.value, point.x, -point.z, strength);
    waveColors[i].copy(color);
  };

  // ---------- the tools, standing on the outer ring
  const toolNodes = tools.map((t, i) => {
    const a = (i / tools.length) * TAU;
    return { ...t, angle: a, pos: new THREE.Vector3(Math.cos(a) * TOOL_R, 0, Math.sin(a) * TOOL_R), heat: 0, height: 1.5 + ((i * 7) % 5) * 0.28 };
  });
  const pillarGeo = new THREE.CylinderGeometry(0.035, 0.035, 1, 6, 1, true).translate(0, 0.5, 0);
  const beamGeo = new THREE.CylinderGeometry(0.3, 0.42, 1, 20, 1, true).translate(0, 0.5, 0);
  const gemGeo = new THREE.OctahedronGeometry(0.2);
  const baseGeo = new THREE.RingGeometry(0.42, 0.47, 40).rotateX(-Math.PI / 2);
  const n = Math.max(1, toolNodes.length);
  const fadeUp = new THREE.ShaderMaterial({
    ...ADD,
    side: THREE.DoubleSide,
    uniforms: shared,
    vertexShader: `varying float vY;varying vec3 vC;void main(){vY=position.y;vC=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `varying float vY;varying vec3 vC;uniform float uPower;void main(){gl_FragColor=vec4(vC*uPower,pow(1.-vY,1.8)*.5);}`,
  });
  const flat = () => new THREE.MeshBasicMaterial({ ...ADD, side: THREE.DoubleSide });
  const pillars = new THREE.InstancedMesh(pillarGeo, flat(), n);
  const beams = new THREE.InstancedMesh(beamGeo, fadeUp, n);
  const gems = new THREE.InstancedMesh(gemGeo, flat(), n);
  const bases = new THREE.InstancedMesh(baseGeo, flat(), n);
  const toolColor = new THREE.Color();
  const dummy = new THREE.Object3D();
  for (const m of [pillars, beams, gems, bases]) {
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    m.frustumCulled = false;
    scene.add(m);
  }

  // ---------- the agents
  const edge = (geo, color, opacity) => new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color, opacity, ...ADD }));
  const agents = colors.map((color, i) => {
    const group = new THREE.Group();
    const spin = [];
    const add = (o, x, y, z) => {
      group.add(o);
      spin.push([o, x, y, z]);
      return o;
    };
    const ringMats = [];
    const ring = (r, w, arc, style) => {
      const mat = ringMaterial(AGENT_COLORS[i], style, arc);
      mat.uniforms.uShow.value = 1;
      ringMats.push(mat);
      return new THREE.Mesh(arcGeometry(r, r + w, arc), mat);
    };
    const moons = [];
    if (i === 0) {
      add(edge(new THREE.IcosahedronGeometry(0.42, 0), color, 0.95), 0.5, 0.8, 0);
      add(ring(0.78, 0.045, TAU, "line"), 0.9, 0.3, 0);
      add(ring(0.95, 0.1, 5, "ticks"), -0.4, 0.8, 0.2);
      add(ring(1.15, 0.05, TAU, "dash"), 0.25, -0.6, 0.1);
      for (let k = 0; k < 5; k++) {
        const moon = new THREE.Group();
        moon.add(edge(new THREE.OctahedronGeometry(0.11), color, 1), glow(AGENT_COLORS[0], 0.55, 0.5));
        group.add(moon);
        moons.push({ moon, heat: 0, a: (k / 5) * TAU, r: 1.75 + (k % 2) * 0.28, tilt: 0.35 + k * 0.17 });
      }
    } else if (i === 1) {
      add(edge(new THREE.OctahedronGeometry(0.55), color, 1), 0, 0.9, 0);
      add(edge(new THREE.OctahedronGeometry(0.9), color, 0.55), 0, -0.45, 0);
      add(edge(new THREE.BoxGeometry(1.5, 1.5, 0.02), color, 0.75), 0.35, 0.35, 0);
      add(edge(new THREE.BoxGeometry(1.75, 1.75, 0.02), color, 0.4), -0.25, 0.3, 0.1);
      add(ring(1.45, 0.07, 4.6, "blocks"), 0.1, 0.2, 0.4);
    } else {
      add(edge(new THREE.SphereGeometry(0.5, 12, 8), color, 0.5), 0, 0.7, 0);
      add(edge(new THREE.IcosahedronGeometry(0.28, 0), color, 1), 0.6, 0.9, 0);
      add(ring(0.8, 0.03, TAU, "line"), 0, 0, 0.1).rotation.x = 1.35;
      add(ring(1.0, 0.07, 5.4, "dash"), 0, 0, 0.3).rotation.x = 1.35;
      add(ring(1.25, 0.14, 3.2, "ticks"), 0, 0, -0.3).rotation.x = 1.35;
    }
    const halo = glow(AGENT_COLORS[i], 4.2, 0.4);
    group.add(halo);
    scene.add(group);

    const linkGeo = new THREE.BufferGeometry();
    linkGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(64 * 3), 3));
    linkGeo.setAttribute("aT", new THREE.Float32BufferAttribute(Array.from({ length: 64 }, (_, k) => k / 63), 1));
    const linkMat = new THREE.ShaderMaterial({
      ...ADD,
      uniforms: { ...shared, uColor: { value: color }, uHeat: { value: 0 } },
      vertexShader: `attribute float aT;varying float vT;void main(){vT=aT;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying float vT;uniform float uTime,uHeat,uPower;uniform vec3 uColor;void main(){float f=step(.5,fract(vT*26.-uTime*1.6));
        gl_FragColor=vec4(uColor*uPower,(.12+.28*f+uHeat*.6)*smoothstep(0.,.1,vT)*smoothstep(1.,.8,vT));}`,
    });
    const link = new THREE.Line(linkGeo, linkMat);
    link.frustumCulled = false;
    scene.add(link);
    return { group, spin, halo, moons, ringMats, link, linkMat, heat: 0, size: 1, live: false, pos: group.position, angle: (i / 3) * TAU, color };
  });

  // ---------- pulses: comets of light between any two things
  const pulsePos = new Float32Array(PULSES * TRAIL * 3);
  const pulseCol = new Float32Array(PULSES * TRAIL * 4);
  const pulseGeo = new THREE.BufferGeometry();
  pulseGeo.setAttribute("position", new THREE.BufferAttribute(pulsePos, 3).setUsage(THREE.DynamicDrawUsage));
  pulseGeo.setAttribute("aC", new THREE.BufferAttribute(pulseCol, 4).setUsage(THREE.DynamicDrawUsage));
  const pulsePoints = new THREE.Points(
    pulseGeo,
    new THREE.ShaderMaterial({
      ...ADD,
      uniforms: shared,
      vertexShader: `attribute vec4 aC;varying vec3 vC;varying float vA;uniform float uPx;void main(){vC=aC.rgb;vA=min(1.,aC.a);vec4 m=modelViewMatrix*vec4(position,1.);
        gl_PointSize=uPx*aC.a*130./-m.z;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec3 vC;varying float vA;uniform float uPower;void main(){float d=length(gl_PointCoord-.5);float s=smoothstep(.5,0.,d);
        gl_FragColor=vec4((vC+vec3(.5)*pow(s,4.))*uPower,s*vA);}`,
    }),
  );
  pulsePoints.frustumCulled = false;
  scene.add(pulsePoints);
  const pulses = [];
  const tmp = Array.from({ length: 6 }, () => new THREE.Vector3());
  const ORIGIN = new THREE.Vector3();
  const fire = (a, b, color, { size = 1, seconds = 1.1, lift = 1.6, then } = {}) => {
    if (pulses.length >= PULSES) return then?.();
    pulses.push({ a, b, color, size, seconds, lift, side: rand(-1.2, 1.2), t: 0, then });
  };
  const arcPoint = (p, t, out) => {
    const k = clamp01(t);
    const mid = tmp[0].addVectors(p.a, p.b).multiplyScalar(0.5);
    mid.y += p.lift;
    mid.x += p.side;
    return out.set(0, 0, 0).addScaledVector(p.a, (1 - k) * (1 - k)).addScaledVector(mid, 2 * k * (1 - k)).addScaledVector(p.b, k * k);
  };

  // ---------- post
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(960, 540), 0.5, 0.55, 0.2);
  composer.addPass(bloom);
  const lens = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTime: shared.uTime, uKick: shared.uKick, uGlitch: { value: 0 }, uAspect: { value: 1.78 } },
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vUv;uniform sampler2D tDiffuse;uniform float uTime,uKick,uGlitch,uAspect;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 u=vUv,c=u-.5;
        float row=floor(u.y*46.);float g=step(.82,h(vec2(row,floor(uTime*18.))))*uGlitch;u.x+=(h(vec2(row,7.))-.5)*.10*g;
        float r=dot(c,c);vec2 o=c*(r*.011+uKick*.016+g*.02);
        vec3 k=vec3(texture2D(tDiffuse,u+o).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u-o).b);
        k*=1.-smoothstep(.16,.62,r)*.72;
        k+=(h(u+fract(uTime))-.5)*.012;
        gl_FragColor=vec4(max(k,0.),1.);}`,
  });
  composer.addPass(lens);
  composer.addPass(new OutputPass());

  // ---------- size and quality. Pixels are the cost, so they are what gives.
  let quality = 1;
  let frames = [];
  let before = 0; // median frame time before the last cut, 0 when there was none
  let isTuned = false;
  const resize = () => {
    const w = innerWidth;
    const h = innerHeight;
    const budget = Math.sqrt((3.4e6 * quality) / (w * h));
    const ratio = Math.min(devicePixelRatio || 1, budget, 2);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(ratio);
    composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    shared.uPx.value = (h * ratio) / 1080;
    lens.uniforms.uAspect.value = w / h;
  };
  addEventListener("resize", resize);
  resize();

  // ---------- camera: a small set of shots, eased between
  const shots = {
    wide: { r: 21.5, el: 0.3, spin: 0.045, look: 0.1 },
    low: { r: 15.5, el: 0.03, spin: 0.06, look: 0.9 },
    high: { r: 23, el: 0.78, spin: -0.05, look: -1.2 },
    near: { r: 12.6, el: 0.2, spin: -0.07, look: 0 },
    hero: { r: 13, el: 0.1, spin: 0.02, look: 0.1 },
  };
  const cam = { shot: "wide", focus: -1, az: 0.6, r: 46, el: 0.5, target: new THREE.Vector3(), mx: 0, my: 0, sx: 0, sy: 0, shake: 0 };
  addEventListener("pointermove", (e) => {
    cam.mx = (e.clientX / innerWidth - 0.5) * 2;
    cam.my = (e.clientY / innerHeight - 0.5) * 2;
  });

  // ---------- state that eases every frame
  let time = 0;
  let level = 0;
  let wantLevel = 0;
  let power = 0;
  let wantPower = 0;
  let mix = 1;
  let mixSeconds = 3;
  let shape = "scatter";
  let isText = false;
  let show = 0;
  let scan = 0;
  let spinUp = 0;
  let trickle = 0;
  const flatQuat = new THREE.Quaternion();
  const spinQuat = new THREE.Quaternion();
  const Y = new THREE.Vector3(0, 1, 0);

  const morph = (name, seconds = 2.8) => {
    const live = coreMat.uniforms.uMix.value;
    // settle where each point is now, so a morph can interrupt another
    for (let i = 0; i < CORE_COUNT; i++) {
      let m = clamp01(live * 1.7 - seeds[i * 4] * 0.7);
      m = m * m * (3 - 2 * m);
      for (let k = i * 3; k < i * 3 + 3; k++) from[k] += (to[k] - from[k]) * m;
    }
    const [kind, words] = name.startsWith("text:") ? ["text", name.slice(5)] : [name];
    SHAPES[kind](to, words);
    coreGeo.attributes.position.needsUpdate = true;
    coreGeo.attributes.aTo.needsUpdate = true;
    coreMat.uniforms.uMix.value = 0;
    mix = 0;
    mixSeconds = seconds;
    shape = name;
    isText = kind === "text";
  };

  const kick = (v) => (shared.uKick.value = Math.min(calm ? 0.25 : 1.1, shared.uKick.value + v));
  const lightTool = (text) => {
    const words = text.toLowerCase();
    return toolNodes.find((t) => words.includes(t.name.toLowerCase()) || words.includes(t.slug.replace(/-/g, " ")));
  };

  // One event from the org. `kind` decides what the light does.
  const event = (i, kind, text = "") => {
    const a = agents[i];
    const quiet = kind === "watch" || kind === "scout";
    a.heat = Math.min(1.6, a.heat + (quiet ? 0.55 : 1.1));
    const toCore = (size, then) => fire(a.pos, ORIGIN, a.color, { size, then });
    if (i === 1 && quiet) {
      scan = 0.001; // it walks the live pages, so the ring of tools lights in turn
      toolNodes.forEach((t, k) => (t.delay = 0.25 + k * 0.045));
      toCore(0.7);
    } else if (kind === "post") {
      for (let k = 0; k < 9; k++) {
        const far = new THREE.Vector3().randomDirection().multiplyScalar(26);
        far.y = Math.abs(far.y) + 5;
        fire(a.pos, far, a.color, { size: 0.9, seconds: rand(1.4, 2.2), lift: 3 });
      }
      wave(a.pos, a.color, 1.1);
    } else if (kind === "build" || kind === "fix" || kind === "plan") {
      for (const m of a.moons) {
        m.heat = 1;
        const at = m.moon.getWorldPosition(new THREE.Vector3());
        fire(a.pos, at, a.color, { size: 0.6, seconds: 0.5, lift: 0.2, then: () => fire(at, ORIGIN, a.color, { size: 0.9, seconds: 0.9, then: () => kick(0.03) }) });
      }
      toCore(1.2);
    } else if (kind === "gate" || kind === "merge") {
      for (let k = 0; k < 4; k++) fire(ORIGIN, a.pos, GOLD, { size: 0.7, seconds: 0.6 + k * 0.14 });
      toCore(1.3, () => kick(0.12));
      wave(a.pos, a.color, 0.7);
    } else toCore(0.9);
  };

  // Several changes can land in one moment: they share one flash and one ripple.
  let rippleAt = -9;
  const merge = (title = "") => {
    shared.uKick.value = Math.max(shared.uKick.value, calm ? 0.2 : 0.42);
    if (time - rippleAt > 0.7) {
      wave(ORIGIN, GOLD, 1.5);
      rippleAt = time;
    }
    const tool = lightTool(title);
    const targets = tool ? [tool] : [...toolNodes].sort(() => Math.random() - 0.5).slice(0, 5);
    for (const t of targets) {
      const top = t.pos.clone().setY(FLOOR_Y + t.height);
      fire(ORIGIN, top, GOLD, { size: 1.5, seconds: 1.2, lift: 4, then: () => ((t.heat = 1.6), (t.shipped = true), wave(t.pos, GOLD, 0.5)) });
    }
  };

  const update = (dt) => {
    time += dt;
    shared.uTime.value = time;
    const ease = (v, goal, k) => v + (goal - v) * (1 - Math.exp(-dt * k));
    level = ease(level, wantLevel, 14);
    shared.uLevel.value = level * (calm ? 0.4 : 1);
    power = ease(power, wantPower, 1.1);
    shared.uPower.value = power;
    shared.uKick.value *= Math.exp(-dt * 2.3);
    lens.uniforms.uGlitch.value *= Math.exp(-dt * 3.2);
    spinUp = ease(spinUp, 0, 0.9);

    if (mix < 1) {
      mix = Math.min(1, mix + dt / mixSeconds);
      coreMat.uniforms.uMix.value = easeInOut(mix);
    }
    const isOpen = shape === "sphere" || shape === "scatter";
    const isClose = cam.focus >= 0; // the agent is the star, so the core steps back
    const wantShow = isText || shape === "scatter" ? 0 : isClose ? 0.35 : 1;
    show = ease(show, wantShow, 1.6);
    coreMat.uniforms.uFlat.value = ease(coreMat.uniforms.uFlat.value, isText ? 1 : isOpen ? 0 : 0.97, 2.2);
    core.position.y = ease(core.position.y, isText ? 1.1 : 0, 2);
    sunMat.uniforms.uShow.value = show * (shape === "sphere" || shape === "tesseract" || shape === "galaxy" ? 1 : 0);
    net.material.uniforms.uShow.value = ease(net.material.uniforms.uShow.value, shape === "sphere" ? (isClose ? 0.3 : 1) : 0, 1.5);
    coreGlow.material.opacity = power * (0.07 + 0.09 * show + level * 0.2 + shared.uKick.value * 0.2);
    coreGlow.scale.setScalar(12 + level * 5 + shared.uKick.value * 9);

    // letters turn to face the room, everything else spins
    spinQuat.setFromAxisAngle(Y, time * 0.14);
    flatQuat.copy(camera.quaternion);
    core.quaternion.slerp(isText ? flatQuat : spinQuat, 1 - Math.exp(-dt * (isText ? 5 : 1.4)));
    net.quaternion.copy(core.quaternion);
    sun.rotation.y -= dt * 0.2;
    rings.forEach((r, i) => {
      r.m.rotation.z += dt * r.speed * (1 + spinUp * 9 + level * 2);
      if (r.tilt) {
        r.holder.rotation.y += dt * 0.05 * (i % 2 ? 1 : -1) * (1 + spinUp * 6);
        r.holder.rotation.x += dt * 0.03;
      }
      r.m.material.uniforms.uShow.value = (0.25 + 0.75 * show) * (r.tilt ? show * (shape === "sphere" ? 1 : 0.15) : 1) * 0.8;
      r.m.material.uniforms.uHeat.value = level + shared.uKick.value;
    });

    agents.forEach((a, i) => {
      a.angle += dt * 0.055 * (1 + spinUp * 5);
      a.pos.set(Math.cos(a.angle) * ORBIT_R, 0.35 + Math.sin(time * 0.35 + i * 2.1) * 0.55, Math.sin(a.angle) * ORBIT_R);
      a.heat = Math.max(a.live ? 0.75 + 0.25 * Math.sin(time * 5) : 0, a.heat * Math.exp(-dt * 0.9));
      const fast = 1 + a.heat * 3.5 + spinUp * 6;
      for (const [o, x, y, z] of a.spin) {
        o.rotation.x += x * dt * fast * 0.6;
        o.rotation.y += y * dt * fast * 0.6;
        o.rotation.z += z * dt * fast;
      }
      a.ringMats.forEach((m) => (m.uniforms.uHeat.value = a.heat));
      a.halo.material.opacity = power * (0.22 + a.heat * 0.42);
      a.halo.scale.setScalar(3.6 + a.heat * 2.2);
      // words get a clear sky: an agent passing behind them fades out
      const isBehind = isText && a.pos.dot(camera.position) < 0;
      a.size = ease(a.size, isBehind ? 0 : cam.focus === i ? 1.2 + i * 0.15 : 1, 2.2);
      a.link.visible = a.size > 0.5;
      a.group.scale.setScalar(a.size * (1.12 + a.heat * 0.16) * Math.min(1, power * 1.1 + 0.001));
      a.linkMat.uniforms.uHeat.value = a.heat * 0.6;
      for (const m of a.moons) {
        m.a += dt * (0.5 + m.heat * 1.6);
        m.heat *= Math.exp(-dt * 1.1);
        m.moon.position.set(Math.cos(m.a) * m.r, Math.sin(m.a) * m.r * Math.sin(m.tilt) * 0.7, Math.sin(m.a) * m.r * Math.cos(m.tilt));
        m.moon.rotation.y += dt * 2;
        m.moon.scale.setScalar(1 + m.heat * 0.9);
      }
      const line = { a: a.pos, b: ORIGIN, lift: 1.6, side: 0 };
      const arr = a.link.geometry.attributes.position;
      for (let k = 0; k < 64; k++) {
        arcPoint(line, (k / 63) * 0.72, tmp[1]);
        arr.setXYZ(k, tmp[1].x, tmp[1].y, tmp[1].z);
      }
      arr.needsUpdate = true;
    });

    // a light trickle of traffic keeps the links alive between events
    trickle -= dt * power;
    if (trickle < 0) {
      trickle = 0.34;
      const a = agents[Math.floor(Math.random() * 3)];
      if (Math.random() < 0.6) fire(a.pos, ORIGIN, a.color, { size: 0.32, seconds: 2 });
      else fire(ORIGIN, a.pos, GOLD, { size: 0.28, seconds: 2 });
    }

    if (scan > 0) scan = scan + dt / 2.6 > 1 ? 0 : scan + dt / 2.6;
    floorMat.uniforms.uScan.value = scan;

    toolNodes.forEach((t, i) => {
      if (t.delay !== undefined && (t.delay -= dt) <= 0) {
        t.heat = Math.max(t.heat, 0.8);
        t.delay = undefined;
      }
      t.heat *= Math.exp(-dt * 1.15);
      const h = t.height * power * (1 + t.heat * 0.5);
      toolColor.copy(t.shipped ? GOLD : colors[1]);
      if (t.heat < 0.08) t.shipped = false;
      const put = (mesh, y, sx, sy, ry, gain) => {
        dummy.position.set(t.pos.x, FLOOR_Y + y, t.pos.z);
        dummy.rotation.set(0, ry, 0);
        dummy.scale.set(sx, sy, sx);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.instanceColor.setXYZ(i, toolColor.r * gain, toolColor.g * gain, toolColor.b * gain);
      };
      put(pillars, 0, 1, h, 0, (0.28 + t.heat) * power);
      put(beams, 0, 1, h * (1 + t.heat * 1.6), 0, 0.28 + t.heat * 0.55);
      put(gems, h + 0.28 + Math.sin(time * 1.3 + i) * 0.06, 1 + t.heat * 0.9, 1 + t.heat * 0.9, time * 0.9 + i, (0.5 + t.heat * 0.7) * power);
      put(bases, 0.02, 1 + t.heat * 1.1, 1, 0, (0.4 + t.heat) * power);
    });
    for (const m of [pillars, beams, gems, bases]) {
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    }

    // pulses
    pulseCol.fill(0);
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i];
      p.t += dt / p.seconds;
      if (p.t > 1.28) {
        pulses.splice(i, 1);
        continue;
      }
      if (p.t >= 1 && p.then) {
        const then = p.then;
        p.then = undefined;
        then();
      }
    }
    pulses.forEach((p, i) => {
      for (let k = 0; k < TRAIL; k++) {
        const t = p.t - (k / TRAIL) * 0.26;
        const o = i * TRAIL + k;
        if (t < 0 || t > 1) continue;
        arcPoint(p, easeInOut(clamp01(t)) * 0.5 + t * 0.5, tmp[2]);
        pulsePos.set([tmp[2].x, tmp[2].y, tmp[2].z], o * 3);
        pulseCol.set([p.color.r, p.color.g, p.color.b, p.size * Math.pow(1 - k / TRAIL, 1.7)], o * 4);
      }
    });
    pulseGeo.attributes.position.needsUpdate = true;
    pulseGeo.attributes.aC.needsUpdate = true;

    // camera
    const s = shots[cam.shot];
    cam.sx = ease(cam.sx, cam.mx, 2);
    cam.sy = ease(cam.sy, cam.my, 2);
    let goalR = s.r;
    let goalEl = s.el;
    const look = tmp[3].set(0, s.look, 0);
    if (cam.focus >= 0) {
      const a = agents[cam.focus];
      // stand outside the orbit looking in, so the core burns behind the agent
      let want = a.angle + 0.5;
      while (want - cam.az > Math.PI) want -= TAU;
      while (want - cam.az < -Math.PI) want += TAU;
      cam.az = ease(cam.az, want, 1.5);
      goalR = 14.2;
      goalEl = 0.13;
      look.copy(a.pos).multiplyScalar(0.9);
      look.y -= 1;
    } else if (isText) {
      // words need a clear view: look in through the gap between two agents
      const gap = TAU / 3;
      const off = cam.az - agents[0].angle - gap / 2;
      cam.az = ease(cam.az, cam.az - (off - Math.round(off / gap) * gap), 2.4);
    } else cam.az += dt * s.spin * (calm ? 0.3 : 1) * (1 + spinUp * 4);
    cam.r = ease(cam.r, goalR, 0.9);
    cam.el = ease(cam.el, goalEl, 0.9);
    cam.target.lerp(look, 1 - Math.exp(-dt * 1.5));
    const el = cam.el - cam.sy * 0.07;
    const az = cam.az + cam.sx * 0.12;
    camera.position.set(Math.cos(az) * Math.cos(el) * cam.r, Math.max(FLOOR_Y + 0.7, Math.sin(el) * cam.r), Math.sin(az) * Math.cos(el) * cam.r);
    const jolt = calm ? 0 : shared.uKick.value * 0.07;
    camera.position.x += rand(-jolt, jolt);
    camera.position.y += rand(-jolt, jolt);
    camera.lookAt(cam.target);
    camera.updateMatrixWorld();
  };

  // Where a thing sits on the screen, 0 to 1. `front` is 1 near the camera.
  const project = (v) => {
    const p = tmp[4].copy(v).project(camera);
    return { x: p.x * 0.5 + 0.5, y: 0.5 - p.y * 0.5, visible: p.z < 1, depth: camera.position.distanceTo(v) };
  };
  const toolTop = new THREE.Vector3();

  return {
    update,
    render(dt) {
      composer.render(dt);
    },
    // Drop pixels while that makes frames faster. If a cut changes nothing, the
    // screen itself is slow (30 Hz, low power mode), so take it back and stop.
    tune(ms) {
      if (isTuned) return;
      frames.push(ms);
      if (frames.length < 90) return;
      const median = frames.sort((a, b) => a - b)[45];
      frames = [];
      if (before && median > before * 0.88) {
        quality /= 0.7;
        isTuned = true;
        resize();
      } else if (median > 24 && quality > 0.25) {
        // start from the pixels this screen really uses, or the first cut does nothing
        quality = Math.min(quality, (innerWidth * innerHeight * (devicePixelRatio || 1) ** 2) / 3.4e6);
        before = median;
        quality *= 0.7;
        resize();
      } else before = 0;
    },
    event,
    merge,
    morph,
    get shape() {
      return shape;
    },
    get isText() {
      return isText;
    },
    setLevel: (v) => (wantLevel = v),
    setPower: (v) => (wantPower = v),
    setLive: (i, on) => (agents[i].live = on),
    setShot: (name) => ((cam.shot = name), (cam.focus = -1)),
    focus: (i) => (cam.focus = i),
    get focused() {
      return cam.focus;
    },
    spin: (v) => (spinUp = Math.max(spinUp, v)),
    blast(strength = 1) {
      kick(strength);
      if (!calm) lens.uniforms.uGlitch.value = Math.min(1, strength);
      for (const c of colors) wave(ORIGIN, c, 1.6 * strength);
      toolNodes.forEach((t) => ((t.heat = 1.5), (t.shipped = true)));
      agents.forEach((a) => (a.heat = 1.6));
    },
    agentPoints: () => agents.map((a) => project(toolTop.copy(a.pos).setY(a.pos.y + 1.7))),
    toolPoints: () => toolNodes.map((t) => ({ ...project(toolTop.copy(t.pos).setY(FLOOR_Y + t.height + 0.75)), heat: t.heat, shipped: t.shipped })),
  };
}
