// Where the player stands and what they see. World units are meters: x east, y north, z up.
// The ground is drawn STEEPER times as steep as it is, so a level shows on a phone.
import { height } from "./greens.js";

export const STEEPER = 2.5;
const BACK = 3, UP = 2.4, DOWN = 0.35; // the eye behind a putt: meters behind the ball and over it, and how far it looks down
const NEAR = 0.3; // shapes are cut this far in front of the eye
const FLOOR = 0.12; // and never drawn nearer than this, so the cut follows the ground at the foot of the picture

const unit = (v) => {
  const m = Math.hypot(...v);
  return v.map((x) => x / m);
};

/** A camera at `eye` looking at `target`. `k` is pixels per meter at one meter. */
function look(ground, eye, target, k, W, H, line) {
  const f = unit(target.map((v, i) => v - eye[i]));
  const r = unit([f[1], -f[0], 0]);
  const u = [r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  return { ground, eye, f, r, u, k, W, H, ...line };
}

/**
 * Behind the ball, on the line to the cup, in the same spot for every putt: the ball stays put on screen and the cup sits
 * higher and smaller the farther it is, so the eye can judge the length. A camera that steps back on a long putt makes
 * 10 feet and 20 look alike. It leans with the line from ball to cup, so a climb does not pass for extra feet.
 */
export function behindBall(ground, ball, cup, W, H) {
  const dx = cup[0] - ball[0], dy = cup[1] - ball[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
  const z = height(ground, ball[0], ball[1]) * STEEPER, climb = height(ground, cup[0], cup[1]) * STEEPER - z;
  const on = unit([dx, dy, climb]), up = [-ux * on[2], -uy * on[2], Math.hypot(on[0], on[1])];
  const from = (p, along, above) => p.map((v, i) => v + on[i] * along + up[i] * above);
  const eye = from([ball[0], ball[1], z], -BACK, UP);
  return look(ground, eye, from(eye, 1, -DOWN), Math.min(H * 1.18, W * 1.55), W, H, { L, ux, uy });
}

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const WALK_STOP = 1.3; // meters before the cup, where the walk along a putt ends

/** The same view from farther along the line: `s` runs from 0, at the ball, to 1, a step before the cup. */
export function onTheWay(ground, ball, cup, s, W, H) {
  const L = Math.hypot(cup[0] - ball[0], cup[1] - ball[1]), t = clamp(s) * Math.max(0, 1 - WALK_STOP / L);
  return { ...behindBall(ground, ball.map((v, i) => v + (cup[i] - v) * t), cup, W, H), L };
}

/** Half a meter from the cup, looking the way the ball rolls. */
export function overCup(ground, cup, [ux, uy], W, H) {
  const z = height(ground, cup[0], cup[1]) * STEEPER;
  const eye = [cup[0] - ux * 0.66, cup[1] - uy * 0.66, z + 0.46];
  return look(ground, eye, [cup[0] + ux * 0.06, cup[1] + uy * 0.06, z], Math.min(H * 1.18, W * 1.4), W, H, { L: 1, ux, uy, close: true });
}

export const BALL = 0.0213; // radius, m
/** The radius a ball is drawn with, `q` meters from the eye: its real size up close, twice that from the aiming view, and never under `least` px. */
export const ballSize = (q, k, least = 4) => Math.max(BALL * clamp(1 + (q - 1.3) / 2.4, 1, 2), least * q / k);

export const depthOf = ({ eye, f }, x, y, z) => (x - eye[0]) * f[0] + (y - eye[1]) * f[1] + (z - eye[2]) * f[2];

/** Screen x, y and depth, or null behind the eye. A `floor` holds the depth there and always gives a point. */
export function project(cam, x, y, z, floor = 0) {
  const { eye, r, u, k, W, H } = cam;
  let q = depthOf(cam, x, y, z);
  if (floor) q = Math.max(floor, q);
  else if (q < 0.25) return null;
  const dx = x - eye[0], dy = y - eye[1], dz = z - eye[2];
  return [W / 2 + k * (dx * r[0] + dy * r[1]) / q, H * 0.52 - k * (dx * u[0] + dy * u[1] + dz * u[2]) / q, q];
}

/** A point on the ground, `lift` meters above it on screen. */
export const onGround = (cam, x, y, lift = 0, floor = 0) => project(cam, x, y, height(cam.ground, x, y) * STEEPER + lift, floor);

const tops = new WeakMap(); // a ground's heights to the highest of them, as drawn
export function topOf({ z_mm }) {
  if (!tops.has(z_mm)) tops.set(z_mm, z_mm.reduce((a, b) => Math.max(a, b), -Infinity) / 1000 * STEEPER);
  return tops.get(z_mm);
}

/** Can the eye see this spot, or does a hump hide it? Walks the line of sight over the ground, as far as there is ground that high. */
export function canSee(cam, x, y) {
  const { eye, ground } = cam, z = height(ground, x, y) * STEEPER + 0.05, top = topOf(ground);
  const steps = Math.min(60, Math.ceil(Math.hypot(x - eye[0], y - eye[1]) / 0.4));
  for (let n = 1; n < steps; n++) {
    const t = n / steps;
    if (eye[2] > z && z + (eye[2] - z) * t > top) return true;
    if (height(ground, x + (eye[0] - x) * t, y + (eye[1] - y) * t) * STEEPER > z + (eye[2] - z) * t) return false;
  }
  return true;
}

/** Points along a line no more than `step` apart. */
export function walk(points, step, closed = false) {
  const out = [], n = points.length;
  for (let k = 0; k < (closed ? n : n - 1); k++) {
    const [ax, ay] = points[k], [bx, by] = points[(k + 1) % n];
    const parts = Math.max(1, Math.min(400, Math.ceil(Math.hypot(bx - ax, by - ay) / step)));
    for (let j = 0; j < parts; j++) out.push([ax + (bx - ax) * j / parts, ay + (by - ay) * j / parts]);
  }
  if (!closed) out.push(points[n - 1]);
  return out;
}

/** A shape on the ground as a screen path, cut where it passes behind the eye. */
export function shapePath(cam, polygon, step) {
  const pts = walk(polygon, step, true);
  const front = pts.map(([x, y]) => depthOf(cam, x, y, height(cam.ground, x, y) * STEEPER) - NEAR);
  const cut = [];
  pts.forEach(([ax, ay], k) => {
    const m = (k + 1) % pts.length, [bx, by] = pts[m], a = front[k], b = front[m];
    if (a >= 0) cut.push([ax, ay, false]);
    if ((a >= 0) !== (b >= 0)) {
      const t = a / (a - b);
      cut.push([ax + (bx - ax) * t, ay + (by - ay) * t, a >= 0]);
    }
  });
  const path = new Path2D();
  let started = false;
  const add = (x, y) => {
    const s = onGround(cam, x, y, 0, FLOOR);
    if (started) path.lineTo(s[0], s[1]);
    else path.moveTo(s[0], s[1]);
    started = true;
  };
  cut.forEach(([x, y, leaves], k) => {
    add(x, y);
    if (!leaves) return;
    // Between leaving and coming back, follow the ground. A straight cut leaves a dark wedge over a dip.
    const [bx, by] = cut[(k + 1) % cut.length];
    for (let j = 1; j < 24; j++) add(x + (bx - x) * j / 24, y + (by - y) * j / 24);
  });
  path.closePath();
  return path;
}
