// A ball on a run of one-putts: gold, then red and gold, then on fire. play.js says how hot it is when the player comes to the putt, and
// both views draw it from the looks here. The heat holds from the aim to the end of the roll, so it never tells how the putt ends.
import { DT } from "./greens.js";

const STEPS = { regular: [2, 3, 4], major: [2, 3, 4], sudden: [5, 8, 11] }; // one-putts in a row. Sudden Death is all one-putts, so there a run starts to count later. No other game heats the ball
export const FIRE = 3;
/** 0 for a cold ball, 1 for gold, 2 for red and gold, FIRE for one in flames. */
export const heatOf = (run, mode) => (STEPS[mode] ?? []).filter((n) => run >= n).length;

const GOLD = "#ffc629", RED = "#c8141e", DARK = "#2e1a04";
/** One line on the ground. `half` is half its width in meters, `least` the least of it in pixels, which is how wide the 2D view draws it. */
const ink = (css, alpha, half, least) => ({ css, half, least, rgba: Float32Array.of(...[1, 3, 5].map((i) => parseInt(css.slice(i, i + 2), 16) / 255), alpha) });
/** The two lines of the 3D view that never heat up: the putt that goes in, and the ring a gimme counts in. */
export const RIGHT = ink("#f6b3c6", 0.95, 0.008, 2), RING = ink("#ffffff", 0.85, 0.006, 0.8);
/** The trail for each heat, drawn in this order. The dark or red line under the gold shows it on a yellow slope. */
export const TRAILS = [
  [ink("#ffffff", 0.95, 0.009, 2)],
  [ink(DARK, 0.9, 0.019, 4), ink(GOLD, 1, 0.011, 2.4)],
  [ink(RED, 1, 0.023, 5.5), ink(GOLD, 1, 0.01, 2.4)],
  [ink(DARK, 0.9, 0.023, 5.5), ink("#ff8a14", 1, 0.011, 2.6)], // burnt grass, so the flame stands out from it
];
export const FLAME = ink("#ffe27a", 1, 0, 8); // next to the ball. It is red at its edge and its end
const BALLS = [null, "#ffcb3d", "#dc1c26", "#ff3a12"];
/** The colors of the ball and the flag, with a hot ball in place of the player's own. */
export const hotTint = (tint, heat) => (heat ? { ...tint, ball: BALLS[heat] } : tint);

const LONGEST_M = 0.6, SECONDS = 0.35; // the flame is as long as the way the ball rolls in this time
/** How long the flame behind the ball is, in meters. It shrinks as the ball slows, and goes out as it drops. `f` is a frame as rolling.js draws it. */
export function flameOf(heat, { phase, trail, step, drop }) {
  if (heat < FIRE || (phase !== "roll" && phase !== "cup")) return 0;
  const i = Math.min(trail.length - 2, Math.floor(step)), a = trail[i], b = trail[i + 1];
  return Math.min(LONGEST_M, Math.hypot(b[0] - a[0], b[1] - a[1]) / DT * SECONDS) * (1 - (drop ?? 0));
}

const LICKS = [[RED, 1.7, 1], ["#ff8a14", 1.2, 0.78], [FLAME.css, 0.7, 0.5]]; // color, width in balls, and share of the length
/** The flame of the 2D view. `spots` go from the ball back along its way, each [x, y, depth] on screen, and `r` is the ball's radius there. */
export function drawFlame(c, spots, r) {
  const n = spots.length - 1;
  if (n < 2) return;
  for (const [color, wide, long] of LICKS) {
    const last = Math.max(2, Math.round(n * long));
    c.beginPath();
    for (const side of [1, -1]) for (let j = 0; j <= last; j++) {
      const i = side > 0 ? j : last - j, t = i / last, [x, y, q] = spots[i], a = spots[Math.max(0, i - 1)], b = spots[Math.min(n, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
      const half = wide * r * spots[0][2] / q * Math.min(1, 0.6 + 4 * t) * (1 - t), sway = Math.sin((spots.length + i) * 0.35) * t * (1 - t) * r;
      c.lineTo(x + (dy * side * half + dy * sway) / m, y - (dx * side * half + dx * sway) / m);
    }
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
}
