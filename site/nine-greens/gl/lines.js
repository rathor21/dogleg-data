// Lines that lie on the ground as ribbons: the way the ball came, the putt that goes in, and the ring a gimme counts in.
import { STEEPER } from "../camera.js";
import { height } from "../greens.js";

export const POINTS = 900, FLOATS = 7; // of a point on each side: x, y, z, meters along the line, the way across, and which side
const LEAST = 0.025; // meters from one point to the next

export function createRibbon() {
  const data = new Float32Array(POINTS * 2 * FLOATS);
  let n = 0, all = 0;
  function put(hole, x, y, dx, dy, along) {
    const z = height(hole, x, y) * STEEPER, m = Math.hypot(dx, dy) || 1;
    for (const side of [-1, 1]) data.set([x, y, z, along, -dy / m, dx / m, side], (2 * n + (side + 1) / 2) * FLOATS);
    n++;
  }
  return {
    data,
    get count() { return n * 2; },
    get length() { return all; },
    /** Lays the ribbon along `points`. Points too close to matter are left out. */
    lay(hole, points) {
      let total = 0;
      for (let k = 1; k < points.length; k++) total += Math.hypot(points[k][0] - points[k - 1][0], points[k][1] - points[k - 1][1]);
      const step = Math.max(LEAST, total / (POINTS - 4)), last = points.length - 1;
      let along = 0, laid = -Infinity, [px, py] = points[0];
      n = 0;
      points.forEach(([x, y], k) => {
        along += Math.hypot(x - px, y - py);
        [px, py] = [x, y];
        if (along - laid < step && k < last) return;
        laid = along;
        const near = last > 300 ? 6 : 1, a = points[Math.max(0, k - near)], b = points[Math.min(last, k + near)];
        put(hole, x, y, b[0] - a[0], b[1] - a[1], along);
      });
      all = along;
    },
  };
}

/** A circle on the ground, closed. */
export const circle = ([x, y], r, parts = 96) => Array.from({ length: parts + 1 }, (_, k) => [x + r * Math.cos(k * 2 * Math.PI / parts), y + r * Math.sin(k * 2 * Math.PI / parts)]);
