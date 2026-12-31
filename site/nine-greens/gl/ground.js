// The shape of a green as numbers for the GPU: the survey as triangles, the land past its edge, and what lies where.
// Plain arrays in, plain arrays out. No GPU and no canvas in here.
//
// The survey is a grid with half a meter to a step. Between its points the game reads heights in straight lines, so each square is a
// slightly twisted sheet. On the green each square is cut into four triangles that meet in its middle, which follow the sheet to a
// few millimeters. Other squares are two. The sides of a square are the same line in both cuts, so no gap can open between them.
import { height } from "../greens.js";
import { STEEPER } from "../camera.js";

export const FLOATS = 4; // of a point: x, y, height as drawn, and the slope both ways in two halves
const CLOSE = [2, 5, 10], FAR = [18, 34, 60, 120, 280, 900]; // meters past the edge of the survey: rings with a point for each on the edge, and with one for six
const KEEPS = 10, LEVEL_BY = 70; // the ground goes on as the game reads it for this far, and runs level from there on
const REACH = { near: 0.625, far: 2.5 }; // meters: how far from an edge the masks still count. Whole in binary, since maskOf() looks for them in a Float32Array
export const MASK = 512; // points to a side
const FAR_BOX = 170; // meters from the middle of the green to the side of the far mask

const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Lowest and highest point of the green, meters. */
export function levelsOf(hole) {
  let low = Infinity, high = -Infinity;
  for (const [x, y] of hole.outline) {
    const z = height(hole, x, y);
    low = Math.min(low, z);
    high = Math.max(high, z);
  }
  return { low, rise: high - low || 1 };
}

/** A list of points that packs the slope of each into its last four bytes. */
function pointList(size) {
  const data = new Float32Array(size * FLOATS), halves = new Int16Array(data.buffer);
  let n = 0;
  return {
    data, count: () => n,
    add(x, y, z, gx, gy) {
      const at = n * FLOATS, half = (g) => Math.round(Math.max(-1, Math.min(1, g / 2)) * 32767);
      data[at] = x;
      data[at + 1] = y;
      data[at + 2] = z;
      halves[at * 2 + 6] = half(gx);
      halves[at * 2 + 7] = half(gy);
      return n++;
    },
  };
}

/** The survey as triangles: { points, index }. */
export function surveyMesh(hole) {
  const { x0, y0, step, nx, ny, z_mm: mm, cover: { layers, on } } = hole, green = layers.length - 1, cells = (nx - 1) * (ny - 1);
  const isGreen = (cell) => Boolean(on[cell]?.some(([id]) => id === green));
  let fans = 0;
  for (let c = 0; c < cells; c++) if (isGreen(c)) fans++;
  const list = pointList(nx * ny + fans), index = new Uint16Array(((cells - fans) * 2 + fans * 4) * 3), slopes = new Float32Array(nx * ny * 2);
  const at = (i, j) => mm[Math.max(0, Math.min(ny - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))] / 1000;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, gx = at(i + 1, j) - at(i - 1, j), gy = at(i, j + 1) - at(i, j - 1); // across one meter, as the game reads a slope
    slopes[2 * k] = gx;
    slopes[2 * k + 1] = gy;
    list.add(x0 + i * step, y0 + j * step, at(i, j) * STEEPER, gx, gy);
  }
  let n = 0;
  const tri = (a, b, c) => { index[n++] = a; index[n++] = b; index[n++] = c; };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    if (!isGreen(j * (nx - 1) + i)) {
      tri(a, b, c);
      tri(b, d, c);
      continue;
    }
    const mean = (k) => (slopes[2 * a + k] + slopes[2 * b + k] + slopes[2 * c + k] + slopes[2 * d + k]) / 4;
    const m = list.add(x0 + (i + 0.5) * step, y0 + (j + 0.5) * step, (mm[a] + mm[b] + mm[c] + mm[d]) / 4000 * STEEPER, mean(0), mean(1));
    tri(a, b, m);
    tri(b, d, m);
    tri(d, c, m);
    tri(c, a, m);
  }
  return { points: list.data, index };
}

const levels = new WeakMap();
/** The mean height of the edge of the survey, as drawn. The land runs out to it. */
function levelAround({ z_mm: mm, nx, ny }) {
  if (!levels.has(mm)) {
    let sum = 0;
    for (let i = 0; i < nx; i++) sum += mm[i] + mm[(ny - 1) * nx + i];
    for (let j = 0; j < ny; j++) sum += mm[j * nx] + mm[j * nx + nx - 1];
    levels.set(mm, sum / (2 * (nx + ny)) / 1000 * STEEPER);
  }
  return levels.get(mm);
}

/** The height of the drawn ground at any spot, in the survey and past it: (x, y) => z. The ball, the lines, the trees and the camera all stand on it. */
export function surfaceOf(hole) {
  const { x0, y0 } = hole, x1 = x0 + (hole.nx - 1) * hole.step, y1 = y0 + (hole.ny - 1) * hole.step, level = levelAround(hole);
  return (x, y) => {
    const z = height(hole, x, y) * STEEPER, dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0, dy = y < y0 ? y0 - y : y > y1 ? y - y1 : 0;
    return dx || dy ? mix(z, level, smooth((Math.hypot(dx, dy) - KEEPS) / LEVEL_BY)) : z;
  };
}

/** The land past the survey: rings that start on its edge, point for point, and run out to the horizon. */
export function landMesh(hole) {
  const { x0, y0, step, nx, ny, z_mm: mm } = hole, rim = [], surface = surfaceOf(hole);
  for (let i = 0; i < nx - 1; i++) rim.push([i, 0]);
  for (let j = 0; j < ny - 1; j++) rim.push([nx - 1, j]);
  for (let i = nx - 1; i > 0; i--) rim.push([i, ny - 1]);
  for (let j = ny - 1; j > 0; j--) rim.push([0, j]);
  const mx = x0 + (nx - 1) * step / 2, my = y0 + (ny - 1) * step / 2, some = rim.filter((_, k) => k % 6 === 0), N = rim.length, M = some.length, C = CLOSE.length, F = FAR.length;
  const list = pointList(N * (C + 1) + M * F), index = new Uint16Array((N * C * 2 + N + M + (F - 1) * M * 2) * 3);
  const put = ([i, j], away) => {
    const px = x0 + i * step, py = y0 + j * step;
    if (!away) return list.add(px, py, mm[j * nx + i] / 1000 * STEEPER, 0, 0); // to the last digit, or a gap could show
    const s = 1 + away / Math.hypot(px - mx, py - my), x = mx + (px - mx) * s, y = my + (py - my) * s;
    return list.add(x, y, surface(x, y), 0, 0);
  };
  for (const away of [0, ...CLOSE]) for (const p of rim) put(p, away);
  for (const away of FAR) for (const p of some) put(p, away);
  let n = 0;
  const tri = (a, b, c) => { index[n++] = a; index[n++] = b; index[n++] = c; };
  const band = (from, size) => {
    for (let k = 0; k < size; k++) {
      const a = from + k, b = from + (k + 1) % size;
      tri(a, a + size, b);
      tri(b, a + size, b + size);
    }
  };
  for (let r = 0; r < C; r++) band(r * N, N);
  // From every point of the last close ring to the first far one, which has one point for six of them.
  const near = C * N, far = near + N;
  let at = 0;
  for (let k = 0; k < N; k++) {
    const next = (k + 1) % N, want = next ? Math.min(M - 1, Math.floor((k + 4) / 6)) : M;
    tri(near + k, far + at % M, near + next);
    for (; at < want; at++) tri(near + next, far + at % M, far + (at + 1) % M);
  }
  for (let r = 0; r < F - 1; r++) band(far + r * M, M);
  return { points: list.data, index };
}

// ---------------------------------------------------------------- what lies where

const LAYER = { putting: 0, bunker: 1, fairway: 2, tee: 2, green: 2, water: 3 }; // the four colors of a mask. Tees and other greens are mown like a fairway

/** Where an outline crosses row `y`, west to east. */
function crossings(outline, y) {
  const xs = [];
  let [x1, y1] = outline[outline.length - 1];
  for (const [x2, y2] of outline) {
    if ((y1 > y) !== (y2 > y)) xs.push((x2 - x1) * (y - y1) / (y2 - y1) + x1);
    x1 = x2;
    y1 = y2;
  }
  return xs.sort((a, b) => a - b);
}

/**
 * A picture that holds, for each point, how far it is inside or outside each kind of ground: 0 far outside, 255 far inside, 127.5 on the
 * edge. Read between its points it gives an edge that is sharp at any distance, from a small picture.
 */
export function maskOf(shapes, [x0, y0, x1, y1], size, reach) {
  const out = new Uint8Array(size * size * 4), sx = (x1 - x0) / size, sy = (y1 - y0) / size, near = new Float32Array(size * size), touched = [];
  near.fill(reach);
  for (const { kind, outline, box } of shapes) {
    const layer = LAYER[kind];
    if (layer === undefined || box[0] > x1 + reach || box[2] < x0 - reach || box[1] > y1 + reach || box[3] < y0 - reach) continue;
    const col = (x) => (x - x0) / sx - 0.5, row = (y) => (y - y0) / sy - 0.5;
    // The distance to the outline, for the points within reach of it.
    let [ax, ay] = outline[outline.length - 1];
    for (const [bx, by] of outline) {
      const dx = bx - ax, dy = by - ay, q = dx * dx + dy * dy || 1e-9;
      const i0 = Math.max(0, Math.ceil(col(Math.min(ax, bx) - reach))), i1 = Math.min(size - 1, Math.floor(col(Math.max(ax, bx) + reach)));
      const j0 = Math.max(0, Math.ceil(row(Math.min(ay, by) - reach))), j1 = Math.min(size - 1, Math.floor(row(Math.max(ay, by) + reach)));
      for (let j = j0; j <= j1; j++) {
        const py = y0 + (j + 0.5) * sy - ay;
        for (let i = i0; i <= i1; i++) {
          const px = x0 + (i + 0.5) * sx - ax, t = Math.max(0, Math.min(1, (px * dx + py * dy) / q)), ex = px - dx * t, ey = py - dy * t, d = Math.sqrt(ex * ex + ey * ey), k = j * size + i;
          if (d < near[k]) {
            if (near[k] === reach) touched.push(k);
            near[k] = d;
          }
        }
      }
      ax = bx;
      ay = by;
    }
    const set = (k, d) => {
      const v = Math.round((d / reach * 0.5 + 0.5) * 255), at = k * 4 + layer;
      if (v > out[at]) out[at] = v;
    };
    // Inside, row by row. Then the points outside that the edge reaches.
    for (let j = Math.max(0, Math.ceil(row(box[1]))); j <= Math.min(size - 1, Math.floor(row(box[3]))); j++) {
      const xs = crossings(outline, y0 + (j + 0.5) * sy);
      for (let n = 0; n + 1 < xs.length; n += 2) {
        for (let i = Math.max(0, Math.ceil(col(xs[n]))); i <= Math.min(size - 1, Math.floor(col(xs[n + 1]))); i++) {
          const k = j * size + i;
          set(k, near[k]);
          near[k] = -reach; // spoken for
        }
      }
      for (let i = 0; i < size; i++) if (near[j * size + i] === -reach) touched.push(j * size + i);
    }
    for (const k of touched) {
      if (near[k] > 0) set(k, -near[k]);
      near[k] = reach;
    }
    touched.length = 0;
  }
  return out;
}

/** The two masks of a hole: the survey, and the land around it. `box` is [x0, y0, x1, y1] in meters. */
export function nearMask(hole) {
  const box = [hole.x0, hole.y0, hole.x0 + (hole.nx - 1) * hole.step, hole.y0 + (hole.ny - 1) * hole.step];
  return { box, reach: REACH.near, data: maskOf(hole.cover.layers, box, MASK, REACH.near) };
}
export function farMask(hole) {
  const mx = hole.x0 + (hole.nx - 1) * hole.step / 2, my = hole.y0 + (hole.ny - 1) * hole.step / 2, box = [mx - FAR_BOX, my - FAR_BOX, mx + FAR_BOX, my + FAR_BOX];
  // The green itself is in the survey. Its twin on the map of the course is not drawn a second time.
  return { box, reach: REACH.far, data: maskOf(hole.shapes.filter((s) => s.kind !== "wood"), box, MASK, REACH.far) };
}
