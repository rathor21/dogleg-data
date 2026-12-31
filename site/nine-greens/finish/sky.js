// The fireworks over the 3D green: one draw call that needs no buffer and no texture, since the GPU works out each spark from its number.
// The view leans back from the cup to the sky, and each shell lights the green.
import { aimAt, freshCam, copyCam, glide, planGlide } from "../gl/camera.js";
import { surfaceOf } from "../gl/ground.js";
import { HEAD, PLACE } from "../gl/shaders.js";
import { FLIGHT, LIFE, RISE, SHELLS, SHOW_MS, glow, palette } from "./sparks.js";

const EACH = 150, PIECES = 4, N = SHELLS.length; // sparks of a shell, and how many pieces a streak bends in
const BACK = 6.2, EYE = 1.4, AWAY = 17, LEAN_MS = 900; // meters: the eye before the cup and over it, the shells past it. And how long the view takes to get there
const vivid = (c) => c.map((v) => (v / Math.max(...c)) ** 3); // light adds up to white, so it starts out deeper than the paint
const LIT = 0.34; // how much of a shell's color falls on the green

const V = `${HEAD}${PLACE}${FLIGHT}
uniform vec4 uAt[${N}], uHue[${N}]; uniform vec3 uCore[${N}]; uniform float uT; // place and time of a shell, its color and size in meters, the color of its middle, and the time
out vec3 vC; out vec2 vU; flat out float vRound;
float r(uint n) { uint h = (uint(gl_InstanceID) * 8u + n) * 747796405u + 2891336453u; h = ((h >> ((h >> 28u) + 4u)) ^ h) * 277803737u; return float((h >> 22u) ^ h) / 4294967296.; }
void main() {
  int shell = gl_InstanceID / ${EACH}, i = gl_InstanceID - shell * ${EACH}; vec4 at = uAt[shell], hue = uHue[shell];
  float row = float(gl_VertexID >> 1) / ${PIECES}., side = float(gl_VertexID & 1) * 2. - 1., s = uT - at.w, R = hue.w, q = max(.1, dot(at.xyz - eye.xyz, fwd.xyz)), px = q / eye.w;
  vU = vec2(side, 0.); vRound = 0.; vC = vec3(0.); gl_Position = vec4(2., 2., 2., 1.);
  if (i == 0) { // the glow in the air around it
    if (s < 0. || s > ${LIFE}) return;
    vec2 c = vec2(side, row * 2. - 1.); vRound = 1.; vU = c;
    vC = hue.rgb * (.95 * exp(-11. * s) + .16 * exp(-2.2 * s)) * (1. - s / ${LIFE});
    gl_Position = place(at.xyz + (rgt.xyz * c.x + upw.xyz * c.y) * R * 1.25); return;
  }
  vec3 a, b; float wide = max(R * .011, 1.0 * px), lit;
  if (s < 0.) { // the climb
    if (i > 1 || s < -${RISE}) return;
    float p = 1. + s / ${RISE}, h = 1. - pow(1. - p, 1.7), k = max(0., h - .10 * row); lit = p * pow(1. - row, 1.5) * .9;
    a = at.xyz - vec3(0., 0., (1. - k) * (at.z - cup.z)); b = a - vec3(0., 0., .1); vC = vec3(1., .86, .6) * lit;
  } else {
    float n = float(i) - .5, y = 1. - 2. * n / ${EACH - 1}., f = n * 2.39996 + at.w * 9.; bool core = i % 4 == 0;
    vec3 d = normalize(vec3(cos(f) * sqrt(max(0., 1. - y * y)), y, sin(f) * sqrt(max(0., 1. - y * y))) + (vec3(r(1u), r(2u), r(3u)) - .5) * .17);
    float life = ${LIFE} * (.70 + .30 * r(4u)), e = s / life; if (e > 1.) return;
    float fast = (.84 + .18 * r(5u)) * (core ? .58 : 1.) * R, x = max(0., s - (.20 + .20 * e) * row), x2 = max(0., x - .03);
    a = at.xyz + d * flown(x) * fast - vec3(0., 0., fallen(x) * R); b = at.xyz + d * flown(x2) * fast - vec3(0., 0., fallen(x2) * R);
    float twinkle = e > .5 ? .6 + .4 * sin(uT * 38. + r(6u) * 40.) : 1.;
    lit = (1.4 * exp(-2.4 * e) + .95 * (1. - e)) * (1. - e * e * e) * twinkle * pow(1. - row, 1.5);
    vec3 c = core ? uCore[shell] : hue.rgb; vC = mix(c, vec3(1.), .75 * exp(-6. * s)) * lit; wide *= 1. - .5 * row;
  }
  vec3 across = cross(a - b, a - eye.xyz); a += across / max(1e-6, length(across)) * side * wide * 2.2;
  gl_Position = place(a);
}`;
const F = `#version 300 es
precision highp float; in vec3 vC; in vec2 vU; flat in float vRound; out vec4 o;
void main() { float r = dot(vU, vU); o = vec4(vC * (vRound > .5 ? pow(max(0., 1. - r), 2.5) : exp(-7. * r) + .22 * max(0., 1. - r)), 1.); }`;

/** Builds the program on a 3D view, a step at a time. After that `deep.sky()` gives the show for `deep.play()`. */
export function* buildSky(deep) {
  const { kit: { gl, program }, slot, cam } = deep, built = program([V, F]);
  while (!built.ready()) yield "wait";
  built.finish();
  const at = new Float32Array(N * 4), hue = new Float32Array(N * 4), core = new Float32Array(N * 3), lamp = new Float32Array(3);
  const { uT, "uAt[0]": uAt, "uHue[0]": uHue, "uCore[0]": uCore } = built.at;

  /** `flag` is the color of the player's flag, and `done()` runs when the last spark is out. */
  deep.sky = (hole, flag, done) => {
    const colors = palette(flag).map(vivid), { cup, fwd, rgt, eye, amb } = slot, m = Math.hypot(fwd[0], fwd[1]) || 1, wx = fwd[0] / m, wy = fwd[1] / m, W = fwd[3], H = rgt[3], k = eye[3] * 0.92;
    const from = copyCam(freshCam(), cam), to = freshCam(), ground = surfaceOf(hole);
    const ex = cup[0] - wx * BACK, ey = cup[1] - wy * BACK, ez = Math.max(cup[2], ground(ex, ey)) + EYE, far = AWAY + BACK;
    const up = Math.max(0.03, Math.min(0.3, Math.atan(0.37 * H / k) - Math.atan2(ez - cup[2], BACK))); // the cup stays in the picture, near its foot, and the sky gets the rest
    aimAt(to, ex, ey, ez, cup[0], cup[1], ez + BACK * Math.tan(up), k);
    const lean = planGlide({ ground, ball: [cup[0], cup[1]], from, to }), low = ez + far * 0.03, high = ez + far * Math.tan(up + Math.atan(0.46 * H / k)), share = Math.min(W, H) / k * far;
    SHELLS.forEach(({ t, x, y, size, color, core: inner }, i) => {
      const out = x * W / 2 / k * far;
      at.set([cup[0] + wx * AWAY + wy * out, cup[1] + wy * AWAY - wx * out, low + (high - low) * y, t], i * 4);
      hue.set([...colors[color], size * share], i * 4);
      core.set(colors[inner], i * 3);
    });
    const base = [amb[0], amb[1], amb[2]];
    let began = null, t = 0;
    return {
      step(now, view) {
        began ??= now;
        t = (now - began) / 1000;
        glide(lean, Math.min(1, t * 1000 / LEAN_MS), view);
        lamp.fill(0);
        for (let i = 0; i < N; i++) {
          const g = glow(t - at[i * 4 + 3]);
          for (let j = 0; j < 3; j++) lamp[j] += g * hue[i * 4 + j] * LIT;
        }
        for (let j = 0; j < 3; j++) amb[j] = base[j] + lamp[j];
        if (t * 1000 < SHOW_MS) return true;
        done();
        return false;
      },
      paint(paint, none) {
        gl.useProgram(built.p);
        gl.uniform4fv(uAt, at);
        gl.uniform4fv(uHue, hue);
        gl.uniform3fv(uCore, core);
        gl.uniform1f(uT, t);
        gl.blendFunc(gl.ONE, gl.ONE);
        paint(none, gl.TRIANGLE_STRIP, PIECES * 2 + 2, N * EACH);
      },
    };
  };
}
