// The ways a putt misses. Each gives the ball's place at any time t, in cm from the middle of the hole, z up. Drawn by hand, not by the game's physics.
import { R, BALL } from "../deposition-story/world.js";

const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (k) => k * k * (3 - 2 * k);
const turn = ([x, y, z], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];

/** From one place to another, slowing down all the way, with a bend of `bow` cm in the middle. It stops at `stop`. */
export const miss = ({ from, to, bow = 0, start = -.6, stop }) => (t) => {
  const g = 1 - (1 - clamp((t - start) / (stop - start))) ** 2, d = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const n = [-(to[1] - from[1]) / d, (to[0] - from[0]) / d], b = 4 * bow * g * (1 - g);
  return [from[0] + (to[0] - from[0]) * g + n[0] * b, from[1] + (to[1] - from[1]) * g + n[1] * b, BALL];
};

/** It reaches the edge at `at`, goes `arc` radians around it, and comes out. `side` is the edge it catches; `angle` turns the whole putt. */
export const lipOut = ({ start = 0, at, v0, v1, arc = 3.62, side = 1, angle = 0, r = 3.75, rim = 16, out = .9, leave = 16 }) => (t) => {
  const T = at - start, s = clamp((t - start) / T) * T, u = t - at, ARC = r * arc / rim;
  let p;
  if (u <= 0) p = [r, (v0 + v1) / 2 * T - v0 * s + (v0 - v1) * s * s / (2 * T), BALL];
  else {
    const a = -arc * clamp(u / ARC), c = Math.cos(a), n = Math.sin(a), k = clamp((u - ARC) / out), run = leave * out * (k - k * k / 2);
    const dip = (BALL - Math.sqrt(BALL ** 2 - (R - r) ** 2)) * ease(clamp(u / .1)) * ease(clamp((ARC - u) / .1)) * (1 + .12 * Math.sin(u * 40));
    p = [r * c + n * run, r * n - c * run, BALL - dip];
  }
  return turn([p[0] * side, p[1], p[2]], angle);
};

/** The turn of a ball that rolls that path without slipping, as a lookup by time. */
export function spinOf(path, end, step = 1 / 240) {
  let m = [1, 0, 0, 0, 1, 0, 0, 0, 1], last = path(0);
  const spins = [];
  for (let i = 0; i <= end / step; i++) {
    const p = path(i * step), dx = p[0] - last[0], dy = p[1] - last[1], d = Math.hypot(dx, dy);
    if (d > 1e-7) {
      const a = -d / BALL, x = -dy / d, y = dx / d, c = Math.cos(a), s = Math.sin(a), k = 1 - c;
      const r = [c + x * x * k, x * y * k, -y * s, x * y * k, c + y * y * k, x * s, y * s, -x * s, c];
      m = [0, 1, 2].flatMap((j) => [0, 1, 2].map((n) => m[n] * r[j * 3] + m[3 + n] * r[j * 3 + 1] + m[6 + n] * r[j * 3 + 2]));
    }
    spins.push(m); last = p;
  }
  return (t) => spins[Math.min(spins.length - 1, Math.max(0, Math.round(t / step)))];
}
