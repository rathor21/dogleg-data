// The drawing itself. One pass, no loops in anything that runs each frame, and at most four texture reads for a point on the ground.
// Colors are worked out squared, so light adds up as it should, and the root is taken at the end.
import { RH } from "../greens.js";
import { STEEPER } from "../camera.js";

const f = (x, n = 4) => Number(x).toFixed(n);

/** The numbers every shader shares, sent once a frame. view3d.js fills them in this order. */
export const FRAME = ["eye", "fwd", "rgt", "upw", "sun", "cup", "ball", "line", "opt", "rel", "key", "amb", "haze", "zen", "wind", "pool"];
const HEAD = `#version 300 es
precision highp float; precision highp int; precision mediump sampler2D;
float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); } // smoothstep that may also run downhill
layout(std140) uniform Frame { vec4 ${FRAME.join(", ")}; };
`;
// eye: place, pixels to a meter at one meter. fwd: way it looks, width. rgt: height. sun: way to it, night 0 or 1. cup: place, radius.
// ball: place, radius. line: a spot on the line of the first putt and its way. opt: blades 0 to 2, shadows, share of slope color, contours.
// rel: how strong the relief is, lowest ground, 1 / rise, dark edges. key, amb: light of the sun and of the sky. haze, zen: the sky low and high.
// wind: way the flag points, its lift, how much of it shows. pool: middle and size of the floodlight at night, the wave of the flag.
const PLACE = `
vec4 place(vec3 p) {
  vec3 d = p - eye.xyz; float q = dot(d, fwd.xyz);
  return vec4(2. * eye.w * dot(d, rgt.xyz) / fwd.w, 2. * eye.w * dot(d, upw.xyz) / rgt.w - .04 * q, q * 1.000133 - .16001, q);
}
`; // the same picture as project() in camera.js, from 8 cm to 1200 m
const LIGHT = `
vec3 sq(vec3 c) { return c * c; }
/* The light at a spot: the sun by day, the pool of the floodlight at night. */
vec3 lit(vec3 p, float d, float shade) {
  float far = length((p.xy - pool.xy) / pool.z), pooled = mix(1., 1. / (1. + far * far * far), sun.w);
  return key.rgb * d * pooled * shade + amb.rgb;
}
vec3 finish(vec3 c, float dist) {
  float h = (1. - exp(-dist * dist * haze.w)) * mix(.52, 1., sun.w); // the last of the land is never lost in the air
  c = mix(c, haze.rgb, h);
  vec2 v = gl_FragCoord.xy / vec2(fwd.w, rgt.w) / zen.w - .5;
  c *= 1. - rel.w * ss(.16, .62, dot(v, v) * 1.25);
  return sqrt(max(c, 0.));
}
`;

// ---------------------------------------------------------------- the ground

export const GROUND_V = `${HEAD}${PLACE}
layout(location = 0) in vec3 aP; layout(location = 1) in vec2 aG;
out vec3 vP; out vec2 vG;
void main() { vP = aP; vG = aG * 2.; gl_Position = place(aP); }`;

export const GROUND_F = `${HEAD}${LIGHT}
in vec3 vP; in vec2 vG; out vec4 o;
uniform sampler2D uMask, uGrass; uniform vec4 uBox; uniform vec2 uReach; // meters the mask reaches, and 1 for the land past the survey
vec3 ramp(float p) {
  vec3 c = mix(vec3(.66, .90, .60), vec3(.50, .82, .42), ss(0., 1.5, p));
  c = mix(c, vec3(.72, .85, .30), ss(1.5, 3., p));
  c = mix(c, vec3(1., .82, .27), ss(3., 4.2, p));
  c = mix(c, vec3(.98, .56, .22), ss(4.2, 6., p));
  return mix(c, vec3(.90, .38, .16), ss(6., 9., p));
}
float edge(float d, float soft) { float w = max(fwidth(d), soft); return ss(-w, w, d); }
void main() {
  vec3 d = vP - eye.xyz; float dist = length(d), px = dist / eye.w; vec3 rd = d / dist;
  vec4 m = (texture(uMask, (vP.xy - uBox.xy) * uBox.zw) - .5) * 2. * uReach.x;
  float putt = edge(m.r, .02) * (1. - uReach.y), sand = edge(m.g, .03) * (1. - putt), mown = edge(m.b, .06), wet = edge(m.a, .05) * (1. - putt) * (1. - sand);
  float collar = edge(m.r + .42, .04) * (1. - uReach.y);

  // Grass: blades up close, soft patches far off.
  float patch_ = texture(uGrass, vP.xy * .043).a * .6 + texture(uGrass, vP.yx * .21 + .37).a * .4 - .5;
  vec3 g = vec3(.5); float long_ = 1. - max(putt, max(collar, mown));
  if (opt.x > .5) {
    g = texture(uGrass, vP.xy * 4.).rgb;
    if (opt.x > 1.5) g = mix(g, texture(uGrass, vec2(vP.x * .8 - vP.y * .6, vP.x * .6 + vP.y * .8) * 1.55 + .2).rgb, mix(.24, .85, long_)); // a second layer hides that the first repeats, and is the tall grass of the rough
  }
  float blade = (g.r - .437) * 2.2;
  vec2 tilt = (g.gb - .5) * 2.;

  // What the ground is made of.
  float pct = 100. * length(vG), side = dot(vP.xy - line.xy, vec2(line.w, -line.z)) / 2.3, sw = fwidth(side) + .004;
  float stripe = ss(.25 - sw, .25 + sw, abs(fract(side) - .5)) - .5;
  vec3 c = vec3(.40, .60, .30) + patch_ * vec3(.16, .13, .08);
  c = mix(c, vec3(.44, .70, .36) + patch_ * .06, mown);
  c = mix(c, vec3(.37, .66, .36), collar);
  vec3 green = mix(vec3(.35, .71, .40), ramp(pct), opt.z * mix(.55, 1., ss(1., 3., dist))); // under the player's nose it is grass first. The aiming view is all past that
  green *= 1. + stripe * .055 * ss(.6, .2, sw);
  c = mix(c, green + patch_ * .035, putt);
  float grassy = (1. - sand) * (1. - wet);
  c *= 1. + blade * grassy * mix(.34, .5, long_);
  vec3 grain = vec3(.95, .89, .76) * (1. + patch_ * .07 + blade * .05);
  c = mix(c, grain * (1. - .28 * ss(.5, .0, m.g) * (1. - uReach.y)), sand);

  // Relief, by the same rule as the 2D picture: light from the southeast, and high ground a little brighter.
  float l = (-vG.x * .75 + vG.y * .66) * mix(2.4, rel.x, putt);
  l += putt * ((vP.z - rel.y) * rel.z - .5) * .26;
  l = clamp(l, -.42, .4) * (1. - wet);
  c = mix(c, l > 0. ? vec3(1., 1., .86) : vec3(.03, .17, .10), abs(l) * mix(1., .85, putt));

  // A line for every 10 cm of height, on the green.
  float z = vP.z * ${f(10 / STEEPER)}, w = fwidth(z) + 1e-5, near = abs(fract(z + .5) - .5);
  c = mix(c, vec3(.03, .23, .16), opt.w * putt * step(.12, m.r) * .5 * (1. - ss(w * .45 * zen.w, w * (.45 * zen.w + .8), near)) * ss(.5, .16, w));
  c = sq(c);

  // Shadows: the ball, the pole and the flag stand in the way of the sun.
  float shade = 1.; vec3 b = ball.xyz - vP; float up = dot(b, sun.xyz);
  float core = length(b.xy) / ball.w;
  if (opt.y > .5) {
    shade -= .72 * ss(ball.w * 1.12, ball.w * .74, length(b - sun.xyz * up)) * step(0., up);
    vec2 q = vP.xy - cup.xy;
    if (dot(q, q) < 30. && wind.w > 0.) {
      vec2 s = sun.xy / sun.z; float t = clamp(-dot(q, s) / dot(s, s), 0., 2.1), soft = .004 + px * .8 + t * .006;
      float pole = ss(.011 + soft, .011 - soft * .3, length(q + s * t));
      vec2 n = vec2(-wind.y, wind.x); float k = dot(sun.xy, n), at = -dot(q, n) / (abs(k) < .05 ? .05 : k), x = dot(q + sun.xy * at, wind.xy) / .55, y = (cup.z + 2.1 - vP.z - sun.z * at) / .374;
      float cloth = ss(0., .06, x) * ss(0., .12, .5 - .5 * x - abs(y - .5)) * step(0., at);
      shade -= .6 * wind.w * max(pole, cloth);
    }
  }
  float touch = ss(1.7, .3, core) * ss(ball.w * 2.6, ball.w, b.z) * step(-.5, b.z);

  vec3 n = normalize(vec3(tilt * .5 * grassy, 1.));
  float sunny = max(0., dot(n, sun.xyz)) / sun.z;
  c *= lit(vP, sunny, shade) * (1. - .5 * touch);
  // Sheen where the light runs along the grass, and the sky in the water.
  vec3 h = normalize(sun.xyz - rd); float glance = 1. - max(0., -rd.z);
  c += key.rgb * grassy * (.012 + .03 * putt) * pow(max(0., dot(n, h)), 18.) * shade * (1. + blade);
  if (wet > 0.) {
    vec2 r = (texture(uGrass, vP.xy * .09 + .11).ga - texture(uGrass, vP.yx * .13).ga) * ss(80., 6., dist);
    vec3 wn = normalize(vec3(r * .10, 1.)); float fr = .12 + .88 * pow(1. - max(0., dot(wn, -rd)), 4.);
    vec3 pond = mix(vec3(.05, .22, .30) * (amb.rgb + key.rgb * .6), mix(haze.rgb, zen.rgb, .55), fr) + key.rgb * pow(max(0., dot(wn, h)), 220.) * .8;
    c = mix(c, pond, wet);
  }
  o = vec4(finish(c, dist), 1.);
}`;

// ---------------------------------------------------------------- the sky, with a line of far trees

export const SKY_V = `${HEAD}
out vec2 vN;
void main() { vN = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(vN, 1., 1.); }`;
export const SKY_F = `${HEAD}${LIGHT}
in vec2 vN; out vec4 o; uniform sampler2D uGrass;
float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
void main() {
  vec3 rd = normalize(fwd.xyz * eye.w + rgt.xyz * vN.x * fwd.w * .5 + upw.xyz * (vN.y + .04) * rgt.w * .5);
  float el = rd.z, az = atan(rd.y, rd.x) / 6.2832;
  vec3 c = mix(haze.rgb, zen.rgb, ss(0., mix(.32, .42, sun.w), el));
  float cloud = texture(uGrass, vec2(az * 3., el * 2.2 + .1)).a * .6 + texture(uGrass, vec2(az * 8., el * 6.)).a * .4;
  c = mix(c, vec3(1.), ss(.50, .78, cloud) * ss(.02, .16, el) * .55 * (1. - sun.w));
  if (sun.w > .5 && el > .03) {
    vec2 s = vec2(az * 440., asin(el) * 70.), id = floor(s); float r = hash(id + 3.7), dd = length(fract(s) - vec2(hash(id + 1.3), hash(id + 8.1)) * .7 - .15);
    c += vec3(.5, .56, .54) * ss(.09, 0., dd) * step(.87, r) * ss(.03, .15, el);
  }
  float tree = .007 + .017 * texture(uGrass, vec2(az * 5., .3)).a + .010 * texture(uGrass, vec2(az * 23., .7)).a + .003 * texture(uGrass, vec2(az * 60., .1)).r, aw = fwidth(el) + 1e-5;
  vec3 wood = mix(haze.rgb, mix(sq(vec3(.38, .54, .29)), vec3(.0025, .012, .009), sun.w), mix(.50, .93, sun.w)); // the far land, as thick with air as the last of the ground
  wood = mix(wood, mix(haze.rgb, vec3(.07, .15, .08), .60), ss(-.002, .006, el) * (1. - sun.w));
  c = mix(wood, c, ss(-aw, aw, el - tree));
  o = vec4(finish(c, 0.), 1.);
}`;

// ---------------------------------------------------------------- trees: pictures that turn to the eye

export const TREE_V = `${HEAD}${PLACE}
layout(location = 0) in vec4 aT; layout(location = 1) in float aS; // place, height, and which picture
out vec2 vU; out float vD; flat out float vS;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); vS = aS;
  vec3 p = aT.xyz + rgt.xyz * (c.x - .5) * aT.w * .86 + vec3(0., 0., c.y * aT.w * 1.02 - .15);
  vU = vec2((c.x + floor(aS)) * .25, c.y); vD = length(p - eye.xyz); gl_Position = place(p);
}`;
export const TREE_F = `${HEAD}${LIGHT}
in vec2 vU; in float vD; flat in float vS; out vec4 o; uniform sampler2D uTree;
void main() {
  vec4 t = texture(uTree, vU); if (t.a < .03) discard;
  vec3 c = sq(mix(vec3(.13, .27, .14), vec3(.50, .66, .30), t.r / max(t.a, .01)) * (.86 + .28 * fract(vS)));
  o = vec4(finish(c * (amb.rgb + key.rgb * mix(.8, .10, sun.w)), vD) * t.a, t.a);
}`;

// ---------------------------------------------------------------- the cup: a flat patch on the ground, with the hole worked out behind it

export const CUP_V = `${HEAD}${PLACE}
out vec3 vP; uniform vec2 uTilt;
void main() {
  vec2 c = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * (cup.w * 1.2 + 3. * distance(cup.xyz, eye.xyz) / eye.w);
  vP = cup.xyz + vec3(c, dot(c, uTilt)); gl_Position = place(vP + vec3(0., 0., .004)); gl_Position.z -= .02;
}`;
export const CUP_F = `${HEAD}${LIGHT}
in vec3 vP; out vec4 o; uniform vec2 uIn; // how far the ball is in, and 1 when it is there
const float DEEP = ${f(0.112)};
void main() {
  vec3 d = vP - eye.xyz; float dist = length(d), R = cup.w, px = dist / eye.w; vec3 rd = d / dist; vec2 p = vP.xy - cup.xy; float r = length(p), aw = fwidth(r);
  float a = dot(rd.xy, rd.xy) + 1e-6, b = dot(p, rd.xy), t = (-b + sqrt(max(0., b * b - a * (dot(p, p) - R * R)))) / a, down = -rd.z * t, grow = R / ${f(RH, 5)};
  bool bed = down > DEEP * grow; if (bed) { t = DEEP * grow / max(1e-4, -rd.z); down = DEEP * grow; }
  vec3 q = vP + rd * t; vec2 e = (q.xy - cup.xy) / R; vec3 n = bed ? vec3(0., 0., 1.) : vec3(-e, 0.); down /= grow;
  vec3 c = bed ? vec3(.40) : mix(vec3(.13, .085, .045), vec3(.80, .81, .77), ss(.0155, .0175, down));
  vec2 way = q.xy - cup.xy + sun.xy / sun.z * down; float open = ss(R * 1.06, R * .94, length(way));
  vec3 bp = ball.xyz - q; float al = dot(bp, sun.xyz), hid = uIn.y * ss(ball.w * 1.15, ball.w * .7, length(bp - sun.xyz * al)) * step(0., al);
  float dim = exp(-down * 13.), near = 1. - .55 * uIn.y * ss(ball.w * 2., ball.w * .9, length(bp));
  c *= (key.rgb * max(0., dot(n, sun.xyz)) * open * (1. - .8 * hid) + (amb.rgb + key.rgb * .28) * dim) * near;
  // The cut lip, never thinner than a line the eye can find from 60 feet.
  float rim = max(R * .10, 1.4 * px); vec3 lip = vec3(.86, .88, .84) * (amb.rgb + key.rgb * .75);
  c = mix(c, lip, ss(R - aw, R + aw, r));
  o = vec4(finish(c, dist), 1. - ss(R + rim - aw, R + rim + aw, r));
}`;

// ---------------------------------------------------------------- the ball: a ray against a sphere

export const BALL_V = `${HEAD}${PLACE}
out vec3 vP;
void main() {
  vec2 c = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * (ball.w * 1.35 + 2. * distance(ball.xyz, eye.xyz) / eye.w);
  vP = ball.xyz + rgt.xyz * c.x + upw.xyz * c.y - fwd.xyz * ball.w; gl_Position = place(vP); gl_Position.z -= .08; // the rough land past the survey must not swallow it
}`;
export const BALL_F = `${HEAD}${LIGHT}
in vec3 vP; out vec4 o; uniform mat3 uRot; uniform sampler2D uSkin; uniform vec3 uTint; uniform vec3 uIn; // how much of the skin shows, 1 in the cup, light down there
vec2 fold(vec3 p) { p /= abs(p.x) + abs(p.y) + abs(p.z); vec2 q = p.z >= 0. ? p.xy : (1. - abs(p.yx)) * vec2(p.x >= 0. ? 1. : -1., p.y >= 0. ? 1. : -1.); return q * .5 + .5; }
void main() {
  vec3 rd = vP - eye.xyz; float far = length(rd); rd /= far;
  vec3 to = ball.xyz - eye.xyz; float mid = dot(to, rd), miss = length(to - rd * mid), px = far / eye.w / zen.w, R = ball.w;
  float a = ss(R + px * .6, R - px * .6, miss); if (a <= 0.) discard;
  vec3 P = eye.xyz + rd * (mid - sqrt(max(0., R * R - miss * miss))), s = normalize(P - ball.xyz), skin = s * uRot; // the skin turns with the ball
  vec4 t = texture(uSkin, fold(skin)); vec3 n = normalize(mix(s, uRot * normalize(t.xyz * 2. - 1.), uIn.x));
  vec3 c = uTint * mix(1., .25, ss(.35, .65, 1. - t.a) * uIn.x);
  float d = max(0., dot(n, sun.xyz) * .62 + .38), sky = .5 + .5 * n.z;
  vec3 up = vec3(.10, .20, .07) * (key.rgb * .8 + amb.rgb) * max(0., .6 - n.z);
  vec3 light = lit(P, d, 1. - uIn.y * .75) * 1.0 + amb.rgb * sky * .7 + up;
  vec3 h = normalize(sun.xyz - rd);
  c = c * light * uIn.z + key.rgb * pow(max(0., dot(n, h)), 60.) * .30 * uIn.z * (1. - uIn.y);
  c *= 1. - .35 * ss(R * .86, R, miss) * (1. - uIn.y);
  if (uIn.y > .5) { // under the rim only what the mouth of the cup shows
    float t2 = (cup.z - eye.z) / min(-1e-4, rd.z); vec2 m = eye.xy + rd.xy * t2 - cup.xy; float under = ss(cup.z + .002, cup.z - .002, P.z);
    a *= mix(1., ss(cup.w + px, cup.w - px, length(m)), under);
  }
  o = vec4(finish(c, far) , a);
}`;

// ---------------------------------------------------------------- the pole and the flag

export const FLAG_V = `${HEAD}${PLACE}
layout(location = 0) in vec3 aU; // across, up, and 1 for the cloth
uniform vec3 uSize; // the height of the pole, the length of the cloth, and the least half width of the pole, meters
out vec3 vU; out vec3 vN; out vec3 vP;
void main() {
  vec3 foot = cup.xyz + vec3(0., 0., wind.z), p; vU = aU;
  if (aU.z < .5) {
    vec3 s = normalize(cross(fwd.xyz, vec3(0., 0., 1.)));
    p = foot + vec3(0., 0., mix(-.02 * step(wind.z, 0.), 1., aU.y) * uSize.x) + s * aU.x * uSize.z * 1.5; vN = s;
  } else {
    vec2 w = wind.xy, s = vec2(-w.y, w.x); float x = aU.x, a = x * 5.2 - pool.w, sway = (sin(a) * .07 + sin(a * 1.8) * .02) * x * uSize.y;
    p = foot + vec3(w * x * uSize.y + s * sway, uSize.x - aU.y * uSize.y * .68); vN = normalize(vec3(s - w * cos(a) * .36 * x, .15));
  }
  vP = p; gl_Position = place(p);
}`;
export const FLAG_F = `${HEAD}${LIGHT}
in vec3 vU; in vec3 vN; in vec3 vP; out vec4 o; uniform vec3 uTint;
void main() {
  vec3 rd = normalize(vP - eye.xyz); float dist = distance(vP, eye.xyz), a; vec3 c;
  if (vU.z < .5) {
    float x = vU.x * 1.5, aw = fwidth(x); a = ss(1. + aw, 1. - aw * .2, abs(x)); vec3 n = normalize(vN * x - fwd.xyz * sqrt(max(.05, 1. - x * x)));
    c = vec3(.86, .87, .83) * (key.rgb * (max(0., dot(n, sun.xyz)) * .45 + .5) + amb.rgb);
  } else {
    float in_ = .5 - .5 * vU.x - abs(vU.y - .5), aw = fwidth(in_); a = ss(-aw * .2, aw, in_);
    vec3 n = normalize(vN); if (dot(n, rd) > 0.) n = -n;
    c = uTint * (key.rgb * (.80 + .22 * dot(n, sun.xyz)) + amb.rgb) * (1. - .45 * ss(aw * 2.2, aw * .8, in_));
  }
  o = vec4(finish(c, dist), a * wind.w); if (o.a < .01) discard;
}`;

// ---------------------------------------------------------------- lines that lie on the ground

export const LINE_V = `${HEAD}${PLACE}
layout(location = 0) in vec4 aP; layout(location = 1) in vec3 aN; // a spot, meters along the line, the way across, and which side
uniform vec4 uInk, uWide; // color. Half the width in meters, the least of it in pixels, the length of a dash, and how many meters of it show
out float vS; out float vL;
void main() {
  float q = max(.05, dot(aP.xyz - eye.xyz, fwd.xyz)), w = max(uWide.x, uWide.y * q / eye.w), pad = 1. + 1.2 * q / eye.w / w;
  vS = aN.z * pad; vL = aP.w; gl_Position = place(aP.xyz + vec3(aN.xy * aN.z * w * pad, .004)); gl_Position.z -= .035;
}`;
export const LINE_F = `${HEAD}
in float vS; in float vL; out vec4 o; uniform vec4 uInk, uWide;
void main() {
  if (vL > uWide.w) discard;
  float aw = fwidth(vS), a = ss(1. + aw * .5, 1. - aw * .5, abs(vS));
  if (uWide.z > 0.) { float t = vL / uWide.z, tw = fwidth(t); a *= ss(.27 + tw, .27 - tw, abs(fract(t) - .5)); }
  o = vec4(uInk.rgb, uInk.a * a);
}`;

// ---------------------------------------------------------------- textures, each drawn once

const FILL_V = `#version 300 es
precision highp float; out vec2 v;
void main() { v = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.); gl_Position = vec4(v * 2. - 1., 0., 1.); }`;
const NOISE = `#version 300 es
precision highp float; precision highp int; in vec2 v; out vec4 o;
float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float soft(vec2 p, float n) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 k = mod(vec4(i, i + 1.), n); return mix(mix(hash(k.xy), hash(k.zy), f.x), mix(hash(k.xw), hash(k.zw), f.x), f.y); }
`;
/** Soft patches in the last color of the grass texture. They meet at the sides. */
export const PATCH = [FILL_V, `${NOISE}
void main() { float n = soft(v * 6., 6.) * .5 + soft(v * 13. + 3., 13.) * .28 + soft(v * 29. + 7., 29.) * .22; o = vec4(.20, .5, .5, clamp((n - .5) * 1.7 + .5, 0., 1.)); }`];
/** Blades: thin bent leaves laid over each other, light ones last. Red is how light, green and blue are the lean. */
export const BLADE = [`#version 300 es
precision highp float; precision highp int; out vec3 vC; out float vS;
float r(uint n) { uint h = (uint(gl_InstanceID) * 8u + n) * 747796405u + 2891336453u; h = ((h >> ((h >> 28u) + 4u)) ^ h) * 277803737u; return float((h >> 22u) ^ h) / 4294967296.; } // whole numbers, so every GPU lays the same blades
uniform float uCount; uniform vec2 uShift; // how many there are, and a whole step aside so blades that cross a side come back in on the other
void main() {
  float a = r(1u) * 6.2832, len = .020 + r(2u) * .036, t = float(gl_VertexID >> 1) / 3., s = float(gl_VertexID & 1) * 2. - 1., up = float(gl_InstanceID) / uCount;
  vec2 at = vec2(r(3u), r(4u));
  vec2 w = vec2(cos(a), sin(a)), n = vec2(-w.y, w.x);
  vec2 p = at + w * (t - .5) * len + n * (t * t - t) * (r(5u) - .5) * .04 + n * s * (.0024 + r(6u) * .0016) * (1. - t * t * .8);
  p = fract(at) + (p - at); vS = s;
  float shade = .24 + up * .40 + (r(7u) - .5) * .28;
  vC = vec3(shade * (.82 + .3 * t), .5 - w.y * .36, .5 + w.x * .36);
  gl_Position = vec4((p + uShift) * 2. - 1., 0., 1.);
}`, `#version 300 es
precision highp float; in vec3 vC; in float vS; out vec4 o; void main() { o = vec4(vC * vec3(1. - .22 * vS, 1., 1.), 1.); }`];
/** The skin of the ball, folded out flat: the way each spot faces, with 332 dimples. The last color is ink: one thin line around it. */
export const SKIN = [FILL_V, `${NOISE}
const float PHI = 1.61803398875, PI = 3.14159265359, N = 332.;
vec3 unfold(vec2 u) { u = u * 2. - 1.; vec3 p = vec3(u, 1. - abs(u.x) - abs(u.y)); if (p.z < 0.) p.xy = (1. - abs(p.yx)) * vec2(p.x >= 0. ? 1. : -1., p.y >= 0. ? 1. : -1.); return normalize(p); }
float dimple(vec3 p) { float best = 8.; for (float i = 0.; i < N; i++) { float t = 1. - (2. * i + 1.) / N, s = sqrt(1. - t * t), a = 2. * PI * fract(i * (PHI - 1.)); vec3 q = vec3(cos(a) * s, sin(a) * s, t) - p; best = min(best, dot(q, q)); } return sqrt(best); }
float bump(vec3 p) { float d = min(1., dimple(p) / .082), e = 1. - d * d; return -e * (.55 + .45 * ss(0., .35, e)) * .021; }
void main() {
  vec3 p = unfold(v), a = normalize(cross(p, abs(p.z) < .9 ? vec3(0., 0., 1.) : vec3(1., 0., 0.))), b = cross(p, a); float e = .014, at = bump(p);
  vec3 n = normalize(p - (a * (bump(normalize(p + a * e)) - at) + b * (bump(normalize(p + b * e)) - at)) / e);
  o = vec4(n * .5 + .5, 1. - .8 * ss(.034, .020, abs(p.x)) * step(.25, abs(p.y)));
}`];
/** Four trees side by side: how light, and where there is any tree at all. */
export const TREES = [FILL_V, `${NOISE}
void main() {
  float k = floor(v.x * 4.); vec2 p = vec2(fract(v.x * 4.) - .5, v.y); float a = 0., light = 0., tall = k == 3. ? 1. : 0.;
  a = ss(.022, .012, abs(p.x + sin(p.y * 9. + k) * .006)) * step(p.y, .5); light = .10;
  for (float i = 0.; i < 26.; i++) {
    float r = hash(vec2(i, k + .5)), s = hash(vec2(i + 7.3, k)), up = i / 26.;
    vec2 c = tall > .5 ? vec2((r - .5) * .46 * (1. - up), .16 + up * .78) : vec2((r - .5) * .62 * sqrt(1. - pow(abs(up * 2. - .9), 2.) * .8), .30 + up * .52 + (s - .5) * .1);
    float R = tall > .5 ? .13 * (1.1 - up) + .02 : .10 + .07 * s; vec2 q = p - c;
    float leaf = soft(v * vec2(190., 48.) + i, 997.) * .5 + soft(v * vec2(420., 110.) + i, 997.) * .5, d = length(q * vec2(1., 1.12)) - R * (.72 + .5 * leaf);
    float in_ = ss(.012, -.012, d), lit_ = clamp(.42 + dot(q / R, vec2(-.30, .42)) + (leaf - .5) * .55 + (c.y - .5) * .35, 0., 1.);
    light = mix(light, lit_, in_); a = max(a, in_);
  }
  a *= step(abs(p.x), .485) * step(.004, v.y) * step(v.y, .99);
  o = vec4(vec3(light) * a, a);
}`];
