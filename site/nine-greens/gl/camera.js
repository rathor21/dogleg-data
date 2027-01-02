// Where the 3D view stands while a putt rolls: a plan made once, at release, from the path of the ball. No clock, no DOM and no GPU in
// here, so every kind of putt can be tested in node.
//
// Four spots, blended by how far the putt has come:
//   aim    the view the player aimed from, to the last digit
//   chase  low behind the ball, off to one side of the bend and over to the other
//   drop   over the lip, looking into the cup (a ball that comes to it, in or out)
//   stop   the ball and the cup in one picture (a putt that stays out, once past)
import { DT } from "../greens.js";
import { nearCup } from "../rolling.js";

const KEYS = 121; // spots worked out along the path
const UP = 0.46, AHEAD = 1.05, AWAY = 2.15, SWING = 0.16; // the chase: meters over the ball, to the spot it looks at, from there to the eye, and radians to the side
const SHORT = 1.4, LONG = 4; // meters: a putt this short has no chase, this long all of it
const LIP_FROM = 1.7, STOP_FROM = 2.4; // meters left to roll when the slide over the lip begins, and the move to the picture of a miss
const LEAVES = 0.8; // seconds from there to the picture of a miss
const LIP = { up: 0.6, down: 1.05, zoom: 1.2 }; // meters over the cup, radians down, and how much nearer the lens
const NEAR_CUP = 4, FAR_OUT = 5.5, STOP_DOWN = 0.5; // meters: a miss up to the first shows the cup too, past the second the ball alone. And radians down
const CLEAR = 0.3; // the eye, over the ground
const TURN = 2 * Math.PI, MOST_TURN = 1.3; // radians. The view never turns farther from where the player aimed
const POLE = 0.4; // and from the flagpole
const GLIDE_MS = 520, TURN_MS = 600; // back to the aiming view, and more for a half turn

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const seg = (v, a, b) => ease(clamp((v - a) / (b - a)));
export const mix = (a, b, t) => a + (b - a) * t;

/** Fills `cam` with a camera at `eye` that looks at `to`, with the horizon level. */
export function aimAt(cam, ex, ey, ez, tx, ty, tz, k) {
  const dx = tx - ex, dy = ty - ey, dz = tz - ez, m = Math.hypot(dx, dy, dz), h = Math.hypot(dx, dy) || 1e-9;
  const { eye, f, r, u } = cam;
  eye[0] = ex; eye[1] = ey; eye[2] = ez;
  f[0] = dx / m; f[1] = dy / m; f[2] = dz / m;
  r[0] = dy / h; r[1] = -dx / h; r[2] = 0;
  u[0] = r[1] * f[2]; u[1] = -r[0] * f[2]; u[2] = r[0] * f[1] - r[1] * f[0];
  cam.k = k;
  return cam;
}
export const freshCam = () => ({ eye: [0, 0, 0], f: [0, 1, 0], r: [1, 0, 0], u: [0, 0, 1], k: 1 });
export function copyCam(to, from) {
  for (let i = 0; i < 3; i++) {
    to.eye[i] = from.eye[i];
    to.f[i] = from.f[i];
    to.r[i] = from.r[i];
    to.u[i] = from.u[i];
  }
  to.k = from.k;
  return to;
}

/** The highest ground within a hand of a spot. */
const over = (ground, x, y) => Math.max(ground(x, y), ground(x + 0.25, y), ground(x - 0.25, y), ground(x, y + 0.25), ground(x, y - 0.25));

/** The least the eye must rise to stand clear of the ground and see the ball at (bx, by, bz). */
function rise(ground, ex, ey, ez, bx, by, bz) {
  let need = over(ground, ex, ey) + CLEAR;
  for (let j = 1; j < 9; j++) {
    const t = j / 10;
    need = Math.max(need, (ground(mix(ex, bx, t), mix(ey, by, t)) + 0.05 * (1 - t) - bz * t) / (1 - t));
  }
  return Math.max(0, need - ez);
}

/** Runs `v` through the widest value of its neighbors and then their mean. The result is never under `v`. */
function smoothOver(v, reach) {
  const top = v.map((_, i) => {
    let m = 0;
    for (let j = Math.max(0, i - reach); j <= Math.min(v.length - 1, i + reach); j++) m = Math.max(m, v[j]);
    return m;
  });
  return smooth(top, reach);
}
function smooth(v, reach) {
  return v.map((_, i) => {
    let sum = 0, all = 0;
    for (let j = -reach; j <= reach; j++) {
      const w = 1 + Math.cos(Math.PI * j / (reach + 1));
      sum += w * v[clamp(i + j, 0, v.length - 1)];
      all += w;
    }
    return sum / all;
  });
}

/** The way a view faces as its angle, how far it looks down, the spot it turns around and how far that is. Blending these never flips the view. */
function poseOf(cam, spot) {
  const away = Math.max(0.6, spot.reduce((s, v, i) => s + (v - cam.eye[i]) * cam.f[i], 0)); // how deep the spot is in the picture
  return [...cam.eye.map((v, i) => v + cam.f[i] * away), Math.atan2(cam.f[1], cam.f[0]), Math.asin(cam.f[2]), away, cam.k];
}
/** The eye of a pose, as [x, y, z]. */
const eyeOf = ([x, y, z, yaw, pitch, away]) => [x - Math.cos(yaw) * Math.cos(pitch) * away, y - Math.sin(yaw) * Math.cos(pitch) * away, z - Math.sin(pitch) * away];
const round = (a) => ((a % TURN) + TURN * 1.5) % TURN - TURN / 2;

/** The picture of a missed putt: the ball and the cup, from high and far enough to see both. `both` is 0.5, or less for a ball that ends too far out. */
function stopPose(ground, [x, y], cup, yaw, both, { k, W, H }) {
  const gx = cup[0] - x, gy = cup[1] - y, wx = Math.cos(yaw), wy = Math.sin(yaw), across = both * Math.abs(gx * wy - gy * wx), along = both * Math.abs(gx * wx + gy * wy);
  const wide = 0.85 * W / 2 / k, low = Math.tan(STOP_DOWN + 0.85 * Math.atan(0.48 * H / k)), c = Math.cos(STOP_DOWN);
  const away = 0.25 + Math.max(1.75, along * low / (low * c - Math.sin(STOP_DOWN)), (across / wide + along) / c);
  return [x + gx * both, y + gy * both, mix(ground(x, y), ground(...cup), both), yaw, -STOP_DOWN, away, k];
}

/** Over the lip, `left` meters before the ball gets there: the eye closes in on the ball and the look down steepens. */
function lipPose(ground, cup, yaw, left, k) {
  const near = clamp(left * left / (left + 0.25) / LIP_FROM), down = mix(LIP.down, 0.3, near * (2 - near)), up = mix(LIP.up, UP, near);
  const eye = left * left / (left + 0.06) + mix(LIP.up / Math.tan(LIP.down), AWAY - AHEAD, near), at = eye - up / Math.tan(down); // meters before the cup.
  const x = cup[0] - Math.cos(yaw) * at, y = cup[1] - Math.sin(yaw) * at;
  return [x, y, ground(...cup), yaw, -down, up / Math.sin(down), k * mix(LIP.zoom, 1, near)];
}

/** Where the ball is at step `q` of its path. A step between two spots counts. */
function spotOn(path, q) {
  const at = clamp(q, 0, path.length - 1), i = Math.min(path.length - 2, Math.floor(at)), t = at - i;
  return [mix(path[i][0], path[i + 1][0], t), mix(path[i][1], path[i + 1][1], t)];
}

/** The way the ball heads at each step, as an angle, over a second or so. A ball that rolls back down a slope does not turn the view around. */
function headings(path, steps, start) {
  let turn = 0;
  const turns = steps.map((q) => {
    const a = spotOn(path, q - 0.3 / DT), b = spotOn(path, q + 0.7 / DT), dx = b[0] - a[0], dy = b[1] - a[1], off = round(Math.atan2(dy, dx) - start);
    if (Math.abs(off) < TURN / 3) turn = mix(turn, clamp(off, -MOST_TURN, MOST_TURN), clamp(Math.hypot(dx, dy) / 0.5) * (q ? 0.35 : 1));
    return turn;
  });
  return smooth(turns, 8).map((v) => v + start);
}

/** The camera for one putt: { n, keys } for follow(). `ground` is the height as drawn, `path` a spot each DT, `from` the camera the player aimed with. */
export function planRoll({ ground, cup, path, holed, from }) {
  const n = path.length - 1, seconds = n * DT, spot = (q) => spotOn(path, q);
  const far = new Float64Array(n + 1); // meters rolled
  for (let j = 1; j <= n; j++) far[j] = far[j - 1] + Math.hypot(path[j][0] - path[j - 1][0], path[j][1] - path[j - 1][1]);
  if (holed) far[n] = far[n - 1]; // the last step is the ball let into the cup
  const total = far[n], chase = clamp((total - SHORT) / (LONG - SHORT)), steps = Array.from({ length: KEYS }, (_, i) => i / (KEYS - 1) * n);

  const near = nearCup(path, cup, holed), lip = near && far[near.past] + near.off; // how far the ball rolls to the cup
  const aim = poseOf(from, [...path[0], ground(...path[0])]), yaws = headings(path, steps, aim[3]), last = yaws[KEYS - 1], head = near ? yaws[Math.round(near.past / n * (KEYS - 1))] : last;
  const swing = SWING * Math.tanh(round(head - yaws[0]) * 4), into = [Math.cos(last), Math.sin(last)];
  const both = 0.5 * seg(Math.hypot(path[n][0] - cup[0], path[n][1] - cup[1]), FAR_OUT, NEAR_CUP);
  const goes = Math.min(1.5, Math.max(0.55, seconds * 0.36)); // seconds from the aiming view to the chase
  const moved = seg(seconds, 0.2, 1.5); // a ball that is tapped a foot leaves the view about where it was

  const blend = (a, b, w) => a.map((v, j) => mix(v, b[j], w)), aside = new Array(KEYS);
  const cols = Array.from({ length: 7 }, () => new Array(KEYS)); // the eye, the spot it looks at, the lens
  steps.forEach((q, i) => {
    const [bx, by] = spot(q), bz = ground(bx, by), yaw = yaws[i], way = mix(far[Math.floor(q)], far[Math.ceil(q)], q % 1);
    const tx = bx + Math.cos(yaw) * AHEAD, ty = by + Math.sin(yaw) * AHEAD, tz = mix(bz, ground(tx, ty), 0.6);
    const chased = [tx, ty, tz, yaw + swing * mix(1, -1, ease(q / n)), -Math.asin(clamp((bz + UP - tz) / AWAY, -0.1, 0.5)), AWAY, from.k];
    const go = seg(q * DT, 0, goes) * chase, on = blend(aim, chased, go), gone = near ? seg((q - near.past) * DT, 0, LEAVES) : 1;
    const stops = () => blend(on, stopPose(ground, spot(q), cup, last, both, from), seg(1 - (total - way) / Math.min(STOP_FROM, total * 0.92), 0, 1) * moved);
    // A ball at the cup has one view, in or out, until it is past.
    const to = near && Math.max(lip - way, near.off), drops = () => blend(on, lipPose(ground, cup, head, to, from.k), seg(1 - to / Math.min(LIP_FROM, lip * 0.92), 0, 1));
    const pose = !gone ? drops() : gone < 1 ? blend(drops(), stops(), gone) : stops();
    aside[i] = Math.min(1, 3 * gone);
    [...eyeOf(pose), pose[0], pose[1], pose[2], pose[6]].forEach((v, j) => { cols[j][i] = v; });
  });

  passPole(cols, cup, into, aside);
  // Over every hump, a hand over the grass at least. The aiming view is clear, so the first moments stay.
  const lift = smoothOver(steps.map((q, i) => rise(ground, cols[0][i], cols[1][i], cols[2][i], ...spot(q), ground(...spot(q)) + 0.03)), 6);
  lift.forEach((v, i) => { cols[2][i] += v * seg(steps[i] * DT, 0, 0.25); });
  return { n, keys: cols.map((c) => Float64Array.from(c)) };
}

/** Moves the eye aside where it would run into the flagpole, `share` of it at each key. */
function passPole(cols, cup, way, share) {
  const away = cols[0].map((x, i) => [x - cup[0], cols[1][i] - cup[1]]), across = away.map(([x, y]) => x * way[1] - y * way[0]);
  const nearest = away.reduce((best, p, i) => (Math.hypot(...p) < Math.hypot(...away[best]) ? i : best), 0), side = across[nearest] < 0 ? -1 : 1;
  const push = smoothOver(away.map(([x, y], i) => {
    const along = x * way[0] + y * way[1], room = POLE * POLE - along * along;
    return room > 0 ? Math.max(0, Math.sqrt(room) - across[i] * side) : 0;
  }), 9);
  push.forEach((v, i) => {
    const w = v * side * Math.min(1, i / 9) * share[i];
    cols[0][i] += way[1] * w;
    cols[1][i] -= way[0] * w;
  });
}

/** Four neighbors to a smooth line through the middle two. */
function curve(c, x) {
  const i = Math.min(c.length - 2, Math.floor(x)), t = x - i, b = c[i], d = c[i + 1], a = i ? c[i - 1] : 2 * b - d, e = i + 2 < c.length ? c[i + 2] : 2 * d - b;
  return b + t * (d - a) / 2 + t * t * (a - 2.5 * b + 2 * d - e / 2) + t * t * t * ((e - a) / 2 + 1.5 * (b - d));
}

/** The camera at step `q` of the path. `fall` is 0 to 1 while the ball drops, and leans in a little. */
export function follow({ n, keys }, q, fall, cam) {
  const x = clamp(q / n) * (KEYS - 1), lean = 0.06 * ease(clamp(fall)), tx = curve(keys[3], x), ty = curve(keys[4], x), tz = curve(keys[5], x);
  return aimAt(cam, mix(curve(keys[0], x), tx, lean), mix(curve(keys[1], x), ty, lean), mix(curve(keys[2], x), tz, lean), tx, ty, tz, curve(keys[6], x));
}

/** The way back to the aiming view after a miss: a turn around the ball. `glide()` fills `cam` for a share `t` of the way. */
export function planGlide({ ground, ball, from, to }) {
  const pivot = [...ball, ground(...ball)], a = poseOf(from, pivot), b = poseOf(to, pivot);
  b[3] = a[3] + round(b[3] - a[3]);
  return { ground, a, b, to, ms: GLIDE_MS + TURN_MS * Math.abs(b[3] - a[3]) / Math.PI };
}
export function glide({ ground, a, b, to }, t, cam) {
  if (t >= 1) return copyCam(cam, to);
  const w = ease(clamp(t)), pose = a.map((v, i) => mix(v, b[i], w)), [ex, ey, ez] = eyeOf(pose);
  return aimAt(cam, ex, ey, Math.max(ez, over(ground, ex, ey) + CLEAR), pose[0], pose[1], pose[2], pose[6]);
}

/** How far the eye is from the flagpole, over the ground. The flag fades as this gets small. */
export const poleGap = ({ eye }, cup) => Math.hypot(eye[0] - cup[0], eye[1] - cup[1]);
