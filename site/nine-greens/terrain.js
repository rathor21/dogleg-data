// The still picture of a green: sky, course shapes, ground colored by slope, contour lines and trees.
// Painted once for each lie, far to near, so a hump hides what lies behind it. scene.js moves things over it.
import { height, slope } from "./greens.js";
import { canSee, onGround, shapePath, walk } from "./camera.js";
import { cutTo } from "./course.js";

const FLAT = "#a9d59c"; // the far rough
const COLOR = {
  rough: [169, 213, 156], fairway: [134, 197, 137], tee: [95, 178, 124], water: [111, 191, 224],
  bunker: [243, 231, 205], green: [79, 174, 116], putting: [82, 178, 120],
};
const SUN = [255, 255, 225], SHADE = [3, 40, 30];
export const TREES = ["#2d6b45", "#37794d", "#255c3c"];
// Percent of slope to color: pale green, yellow, orange. No red: red is the reader's line.
const RAMP = [[0, [214, 240, 200]], [1.5, [176, 224, 150]], [3, [196, 222, 104]], [4.2, [250, 214, 78]], [6, [243, 146, 60]], [9, [226, 98, 44]]];

const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
function ramp(pct) {
  for (let k = 1; k < RAMP.length; k++) if (pct < RAMP[k][0]) return mix(RAMP[k - 1][1], RAMP[k][1], (pct - RAMP[k - 1][0]) / (RAMP[k][0] - RAMP[k - 1][0]));
  return RAMP[RAMP.length - 1][1];
}
const shaded = (color, light) => mix(color, light > 0 ? SUN : SHADE, Math.abs(light)).map(Math.round);
const lit = (color, light) => `rgb(${shaded(color, light)})`;
/** The same color as one number, as the pixels of a picture hold it. */
export const packed = (color, light) => { const [r, g, b] = shaded(color, light); return (255 << 24 | b << 16 | g << 8 | r) >>> 0; };

/** The picture as a canvas, `scale` pixels for each CSS pixel. `plain` leaves out slope colors, `bare` the contour lines. */
export function paintGround(hole, cam, { scale, plain, bare }) {
  const { W, H } = cam;
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(W * scale), height: Math.round(H * scale) });
  const c = canvas.getContext("2d", { alpha: false }); // the sky and the rough cover all of it, so it is laid down without a blend
  c.scale(scale, scale);
  backdrop(c, hole, cam);
  ground(c, hole, cam, plain, bare);
  edge(c, cam, hole.outline, "#8fd3a0", cam.close ? 4 : 3);
  for (const s of hole.cover.layers) if (s.kind === "bunker") edge(c, cam, s.outline, "#c9b78a", 1.5);
  if (!cam.close) stripes(c, hole, cam);
  if (!bare) contours(c, hole, cam);
  return canvas;
}

export function backdrop(c, hole, cam) {
  const { W, H, k, f } = cam, horizon = H * 0.52 + k * f[2] / Math.hypot(f[0], f[1]);
  const sky = c.createLinearGradient(0, 0, 0, Math.max(40, horizon));
  sky.addColorStop(0, "#8fcbe6");
  sky.addColorStop(1, "#e4f3f6");
  c.fillStyle = sky;
  c.fillRect(0, 0, W + 1, H + 1); // past the last pixel, which a size that is not whole covers in part
  c.fillStyle = FLAT;
  c.fillRect(0, horizon, W + 1, H);
  if (cam.close) return;
  for (const s of hole.shapes) {
    if (s.kind === "wood" || !s.points.some((p) => Math.hypot(...p) < 130)) continue;
    c.fillStyle = `rgb(${COLOR[s.kind]})`;
    c.fill(shapePath(cam, s.outline, 0.8));
  }
}

/** The squares of the grid in view, far to near, with the trees that stand among them. */
function inView(hole, cam) {
  const { eye, f, k, W, H } = cam, { x0, y0, step, nx, ny } = hole, items = [];
  const behind = cam.close ? -0.8 : 0.3;
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const x = x0 + (i + 0.5) * step - eye[0], y = y0 + (j + 0.5) * step - eye[1], away = x * f[0] + y * f[1];
    if (away <= behind) continue;
    const s = onGround(cam, x + eye[0], y + eye[1], 0, 0.1), near = 0.5 * k / s[2];
    if (s[1] > H + near || s[0] < -near || s[0] > W + near) continue;
    items.push({ away, i, j });
  }
  if (!cam.close) for (const t of hole.trees) {
    const s = onGround(cam, t.x, t.y);
    if (s && s[2] > 12 && s[0] > -60 && s[0] < W + 60) items.push({ away: (t.x - eye[0]) * f[0] + (t.y - eye[1]) * f[1], tree: t, s });
  }
  return items.sort((a, b) => b.away - a.away);
}

/** The slope over a whole square. Halfway between two survey steps one spot reads flatter, which shows as a check pattern. */
function evenSlope(hole, x, y) {
  const four = [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]].map(([a, b]) => slope(hole, x + a, y + b));
  return [0, 1].map((k) => four.reduce((sum, g) => sum + g[k], 0) / 4);
}

/** The color of a square of ground: what it is, its slope on a green, and its light, as `paint` writes it. */
export function colors(hole, plain, major, paint = lit) {
  const { layers } = hole.cover, green = layers.length - 1;
  const levels = hole.outline.map(([x, y]) => height(hole, x, y)), low = Math.min(...levels), rise = Math.max(...levels) - low || 1;
  return (id, x, y, g) => {
    const putting = id === green, base = id < 0 ? COLOR.rough : COLOR[layers[id].kind];
    let light = (-g[0] * 0.75 + g[1] * 0.66) * (putting ? (major ? 7 : 4.5) : 2.4);
    if (putting) light += ((height(hole, x, y) - low) / rise - 0.5) * 0.26;
    return paint(putting && !plain ? mix(base, ramp(100 * Math.hypot(...g)), 0.68) : base, Math.max(-0.42, Math.min(0.4, light)));
  };
}

/** One square, whole or cut in `parts` by `parts`, as shapes on the ground with their colors. `part` is the piece a shape covers, when it is not all of it. */
export function* pieces(hole, color, { i, j }, id, part, parts) {
  const e = hole.step / parts, x = hole.x0 + i * hole.step, y = hole.y0 + j * hole.step, gap = 0.012; // squares overlap a hair, so no seam shows
  for (let b = 0; b < parts; b++) for (let a = 0; a < parts; a++) {
    const box = [x + a * e - gap, y + b * e - gap, x + (a + 1) * e + gap, y + (b + 1) * e + gap], [x0, y0, x1, y1] = box;
    const piece = !part ? [[x0, y1], [x1, y1], [x1, y0], [x0, y0]] : parts === 1 ? part : cutTo(part, ...box);
    if (piece.length < 3) continue;
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    yield [piece, color(id, mx, my, parts > 1 ? slope(hole, mx, my) : evenSlope(hole, mx, my))];
  }
}

function ground(c, hole, cam, plain, major) {
  const { on } = hole.cover, fine = cam.L * 1.1 + 4, color = colors(hole, plain, major);
  /** One square, in ninths when it is near. */
  const square = (it, id, part) => {
    for (const [piece, fill] of pieces(hole, color, it, id, part, it.away < fine ? 3 : 1)) {
      const q = piece.map((p) => onGround(cam, p[0], p[1], 0, cam.close ? 0.1 : 0));
      if (q.some((v) => !v) || (cam.close && behind(q))) continue;
      c.fillStyle = fill;
      c.beginPath();
      q.forEach((v, k) => (k ? c.lineTo(v[0], v[1]) : c.moveTo(v[0], v[1])));
      c.fill();
    }
  };
  // Far to near, every square solid, so each hump covers what lies behind it, its own far side too.
  for (const it of inView(hole, cam)) {
    if (it.tree) {
      tree(c, cam, it);
      continue;
    }
    const here = on[it.j * (hole.nx - 1) + it.i];
    if (!here || here[0].length > 1) square(it, -1);
    for (const [id, part] of here ?? []) square(it, id, part);
  }
}

/** Over the cup, a square beside the eye is held at the nearest depth and can come out inside out. */
const behind = (q) => q.every((v) => v[2] <= 0.1) || (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) < (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]);

function tree(c, cam, { tree: { tall, shade }, s: [x, y, away] }) {
  const k = cam.k / away, w = k * tall * 0.36, top = y - k * tall * 0.5;
  const oval = (cx, cy, rx, ry, color) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(cx, cy, rx, ry, 0, 0, 7);
    c.fill();
  };
  c.fillStyle = "#4c3b2a";
  c.fillRect(x - k * 0.18, y - k * tall * 0.3, k * 0.36, k * tall * 0.3);
  oval(x, top, w, k * tall * 0.42, TREES[shade]);
  oval(x - w * 0.25, top - k * tall * 0.12, w * 0.55, k * tall * 0.22, "rgba(255,255,220,.12)");
}

/** The rim of a shape, where the eye can see it. */
export function edge(c, cam, outline, color, width) {
  const pts = walk(outline, 0.5, true);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineJoin = c.lineCap = "round";
  c.beginPath();
  let last = null;
  for (const [x, y] of [...pts, pts[0]]) {
    const s = onGround(cam, x, y), seen = s && (s[0] > -50 && s[0] < cam.W + 50) && canSee(cam, x, y) ? s : null;
    if (seen && last) c.lineTo(s[0], s[1]);
    else if (seen) c.moveTo(s[0], s[1]);
    last = seen;
  }
  c.stroke();
}

/** Mowing stripes along the line of the putt, in short pieces so a hump hides the ones behind it. */
function stripes(c, hole, cam) {
  const wide = 1.15, long = 1, { ux, uy, eye } = cam;
  const back = ([along, right]) => [eye[0] + ux * along + uy * right, eye[1] + uy * along - ux * right];
  const green = hole.outline.map(([x, y]) => [(x - eye[0]) * ux + (y - eye[1]) * uy, (x - eye[0]) * uy - (y - eye[1]) * ux]);
  const along = green.map((p) => p[0]), far = Math.max(...along), side = Math.max(...green.map((p) => Math.abs(p[1])));
  c.fillStyle = "rgba(255,255,255,.075)";
  c.beginPath();
  for (let n = -2 * Math.ceil(side / wide / 2); n * wide < side; n += 2) {
    const strip = cutTo(green, 0.3, n * wide, far, (n + 1) * wide);
    if (strip.length > 2) for (let a = 0; a < far; a += long) {
      const piece = cutTo(strip, a, -side, a + long, side);
      if (piece.length < 3 || !canSee(cam, ...back([a + long / 2, (n + 0.5) * wide]))) continue;
      const q = piece.map((p) => onGround(cam, ...back(p)));
      if (q.some((s) => !s)) continue;
      q.forEach((s, k) => (k ? c.lineTo(s[0], s[1]) : c.moveTo(s[0], s[1])));
      c.closePath();
    }
  }
  c.fill();
}

/** A line for every 10 cm of height, as pairs of spots on the ground. */
export function* levelLines(hole) {
  const { x0, y0, step, nx, ny, cover: { layers, on } } = hole, green = layers.length - 1;
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const here = on[j * (nx - 1) + i];
    if (here?.[0][0] !== green || here[0].length > 1) continue;
    const x = x0 + i * step, y = y0 + j * step;
    const corners = [[x, y], [x + step, y], [x + step, y + step], [x, y + step]], z = corners.map((p) => height(hole, p[0], p[1]));
    for (let level = Math.ceil(Math.min(...z) * 10) / 10; level < Math.max(...z); level += 0.1) {
      const ends = [];
      for (let k = 0; k < 4; k++) {
        const a = z[k], b = z[(k + 1) % 4], t = (level - a) / (b - a), A = corners[k], B = corners[(k + 1) % 4];
        if ((a > level) !== (b > level)) ends.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]);
      }
      if (ends.length > 1) yield ends;
    }
  }
}

export function contours(c, hole, cam, lines = levelLines(hole)) {
  c.strokeStyle = "rgba(7,58,40,.45)";
  c.lineWidth = 1.3;
  c.beginPath();
  for (const ends of lines) {
    const [p, q] = ends.map((e) => onGround(cam, e[0], e[1]));
    if (!p || !q || (p[0] < 0 && q[0] < 0) || (p[0] > cam.W && q[0] > cam.W) || !canSee(cam, ...ends[0])) continue;
    c.moveTo(p[0], p[1]);
    c.lineTo(q[0], q[1]);
  }
  c.stroke();
}
