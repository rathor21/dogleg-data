// One green in five steps, 0 to 4: survey heights, lines of equal height, slope colors, our ball and hole, and the view in the game.
// Between two steps the picture shows the way from one to the next. The ground and the last view come from the game's own files.
import { height, onGreen } from "../nine-greens/greens.js";
import { STEEPER, behindBall, onGround } from "../nine-greens/camera.js";
import { paintGround } from "../nine-greens/terrain.js";
import { arrowShapes, netRows, squareArrows } from "../nine-greens/scene.js";
import { ARROW, ARROW_EDGE } from "../nine-greens/slopes.js";

const DARK = "#073a28", TILE = "#fbfbf6", RED = "#c8141e", PINK = "#f6b3c6";
const LINE_M = 0.1; // a contour for each 10 cm, 4 inches, as in the game
const FADE = [1, 0.5, 0.28]; // the arrows, from the line of the putt out

const clamp = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const unit = (v) => { const m = Math.hypot(...v); return v.map((x) => x / m); };

/** The heights on the green, one for each meter, as the survey has them. */
export function surveyDots(hole) {
  const out = [];
  for (let j = 0; j < hole.ny; j += 2) for (let i = 0; i < hole.nx; i += 2) {
    const x = hole.x0 + i * hole.step, y = hole.y0 + j * hole.step;
    if (onGreen(hole, x, y)) out.push([x, y, hole.z_mm[j * hole.nx + i]]);
  }
  return out;
}

/** Pieces of the lines of equal height on the green, each as two points. */
function contours(hole) {
  const { x0, y0, step, nx, ny, z_mm } = hole, out = [];
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const x = x0 + i * step, y = y0 + j * step;
    if (!onGreen(hole, x + step / 2, y + step / 2)) continue;
    const at = [[x, y], [x + step, y], [x + step, y + step], [x, y + step]], k = j * nx + i, z = [z_mm[k], z_mm[k + 1], z_mm[k + nx + 1], z_mm[k + nx]].map((v) => v / 1000);
    for (let n = Math.ceil(Math.min(...z) / LINE_M); n * LINE_M < Math.max(...z); n++) {
      const level = n * LINE_M, ends = [];
      for (let a = 0; a < 4; a++) {
        const b = (a + 1) % 4;
        if ((z[a] > level) !== (z[b] > level)) ends.push(mix(at[a], at[b], (level - z[a]) / (z[b] - z[a])));
      }
      if (ends.length > 1) out.push([ends[0], ends[1]]);
    }
  }
  return out;
}

/** A camera like the game's, from an eye, a direction and a zoom. */
function camera(ground, eye, way, k, W, H, line) {
  const f = unit(way), r = unit([f[1], -f[0], 0]), u = [r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  return { ground, eye, f, r, u, k, W, H, ...line };
}

/** From high behind the ball, with the whole green in the picture. */
function above(hole, { ux, uy }, W, H) {
  const mid = [0, 0, height(hole, 0, 0) * STEEPER], R = hole.reach, eye = [-ux * R * 2.2, -uy * R * 2.2, mid[2] + R * 2.6];
  const cam = camera(hole, eye, mid.map((v, i) => v - eye[i]), 1, W, H, { L: 1, ux, uy }), at = hole.outline.map(([x, y]) => onGround(cam, x, y));
  const wide = Math.max(...at.map((p) => Math.abs(p[0] - W / 2))), tall = Math.max(...at.map((p) => Math.abs(p[1] - H * 0.52)));
  return { ...cam, k: 0.9 * Math.min(W / 2 / wide, H * 0.48 / tall) };
}

export function createPicture(canvas) {
  const c = canvas.getContext("2d");
  let W = 0, H = 0, now = null, p = 0, painted = {};

  function measure() {
    const r = Math.min(2, devicePixelRatio || 1);
    [W, H] = [canvas.clientWidth, canvas.clientHeight];
    canvas.width = Math.round(W * r);
    canvas.height = Math.round(H * r);
    c.setTransform(r, 0, 0, r, 0, 0);
    painted = {};
    if (!now || !W || !H) return;
    now.near = behindBall(now.hole, now.ball, now.cup, W, H);
    now.far = above(now.hole, now.near, W, H);
  }

  /** The ground as the game paints it. Once for each of the two cameras, when it is first wanted. */
  const ground = (name) => (painted[name] ??= paintGround(now.hole, now[name], { scale: Math.min(2, devicePixelRatio || 1), plain: false, bare: false }));

  function fade(alpha, paint) {
    if (alpha <= 0) return;
    c.globalAlpha = alpha;
    paint();
    c.globalAlpha = 1;
  }

  function wire(cam, dots, lines) {
    const size = (q) => Math.max(1.1, Math.min(5, cam.k / q[2] * 0.16));
    now.dots.forEach(([x, y, z]) => {
      const q = onGround(cam, x, y), t = (z - now.low) / (now.high - now.low || 1);
      if (!q) return;
      c.globalAlpha = dots;
      c.fillStyle = `rgb(${mix([63, 156, 102], [251, 251, 246], t).map(Math.round)})`;
      c.beginPath();
      c.arc(q[0], q[1], size(q), 0, 7);
      c.fill();
    });
    fade(lines, () => {
      c.strokeStyle = "#fff";
      c.lineWidth = 1.3;
      c.beginPath();
      for (const [a, b] of now.lines) {
        const u = onGround(cam, ...a), v = onGround(cam, ...b);
        if (!u || !v) continue;
        c.moveTo(u[0], u[1]);
        c.lineTo(v[0], v[1]);
      }
      c.stroke();
    });
    c.globalAlpha = 1;
  }

  /** A word in clear space over the spot, with a line down to it. */
  function label(cam, [x, y], words) {
    const q = onGround(cam, x, y);
    if (!q) return;
    c.font = '600 16px "Libre Franklin", sans-serif';
    const wide = c.measureText(words).width + 16, left = Math.max(6, Math.min(W - wide - 6, q[0] - wide / 2)), top = Math.max(6, q[1] - 62);
    c.strokeStyle = TILE;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(q[0], top + 26);
    c.lineTo(q[0], q[1]);
    c.stroke();
    c.fillStyle = TILE;
    c.fillRect(left, top, wide, 28);
    c.fillStyle = "#141414";
    c.textBaseline = "middle";
    c.fillText(words, left + 8, top + 15);
  }

  function putt(cam, line) {
    const B = onGround(cam, ...now.ball), C = onGround(cam, ...now.cup);
    if (!B || !C) return;
    if (line) {
      c.strokeStyle = DARK;
      c.lineWidth = 2;
      c.setLineDash([4, 4]);
      c.beginPath();
      c.moveTo(B[0], B[1]);
      c.lineTo(C[0], C[1]);
      c.stroke();
      c.setLineDash([]);
    }
    const tall = Math.max(30, cam.k / C[2] * 2.1), wide = Math.max(16, cam.k / C[2] * 0.55), hole = Math.max(4, cam.k / C[2] * 0.054);
    c.fillStyle = "#06291d";
    c.strokeStyle = "#fff";
    c.lineWidth = 1.3;
    c.beginPath();
    c.ellipse(C[0], C[1], hole, hole / 2, 0, 0, 7);
    c.fill();
    c.stroke();
    for (const [color, width] of [[DARK, 4], [TILE, 2.2]]) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(C[0], C[1]);
      c.lineTo(C[0], C[1] - tall);
      c.stroke();
    }
    c.fillStyle = PINK;
    c.strokeStyle = DARK;
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(C[0] + 1, C[1] - tall);
    c.lineTo(C[0] + wide, C[1] - tall + wide * 0.34);
    c.lineTo(C[0] + 1, C[1] - tall + wide * 0.68);
    c.closePath();
    c.fill();
    c.stroke();
    const r = Math.max(5.5, cam.k / B[2] * 0.0426);
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(B[0], B[1] - r * 0.7, r, 0, 7);
    c.fill();
    c.stroke();
  }

  function arrows(cam) {
    c.lineCap = c.lineJoin = "round";
    for (const a of netRows(cam.L)) for (let b = -2; b <= 2; b++) {
      if (a > cam.L && !b) continue; // behind the flagpole
      const r = b * 0.9144, mid = [now.ball[0] + cam.ux * a + cam.uy * r, now.ball[1] + cam.uy * a - cam.ux * r];
      const mark = onGreen(now.hole, ...mid) && squareArrows(now.hole, now.ball, cam, a, r);
      if (!mark) continue;
      const shows = FADE[Math.abs(b)] * now.show;
      let wide = 0;
      c.beginPath();
      for (const shape of arrowShapes(mark, 0.5)) {
        const q = shape.map((s) => onGround(cam, ...s));
        if (q.some((s) => !s)) continue;
        wide = Math.max(1.6, Math.min(4.5, cam.k / q[1][2] * 0.045));
        q.forEach((s, k) => (k ? c.lineTo(s[0], s[1]) : c.moveTo(s[0], s[1])));
      }
      for (const [color, more, alpha] of [[ARROW_EDGE, Math.min(2.4, wide * 0.8), shows ** 3], [ARROW[mark.n], 0, shows]]) { // as scene.js draws them
        c.globalAlpha = alpha;
        c.strokeStyle = color;
        c.lineWidth = wide + more;
        c.stroke();
      }
    }
    c.globalAlpha = 1;
  }

  function draw() {
    if (!now || !W || !H) return;
    const { far, near } = now, go = p - 3, t = ease(clamp((go - 0.2) / 0.55)), down = clamp((go - 0.8) / 0.2);
    const cam = t <= 0 ? far : t >= 1 ? near : camera(now.hole, mix(far.eye, near.eye, t), mix(far.f, near.f, t), far.k + (near.k - far.k) * t, W, H, { L: near.L, ux: near.ux, uy: near.uy });
    const color = clamp(p - 1) * (1 - clamp(go / 0.2));
    c.fillStyle = DARK;
    c.fillRect(0, 0, W, H);
    if (color < 1 && down < 1) wire(cam, 1 - 0.65 * clamp(p), clamp(p));
    fade(color, () => c.drawImage(ground("far"), 0, 0, W, H));
    fade(1 - clamp(p / 0.3), () => { label(far, now.top, "High"); label(far, now.bottom, "Low"); });
    fade(down, () => c.drawImage(ground("near"), 0, 0, W, H));
    now.show = down;
    if (down) arrows(near);
    fade(clamp((p - 2) * 1.5), () => putt(cam, go < 0.2));
  }

  return {
    /** Takes a hole from course.js, with its putt. */
    show(hole) {
      const { ball, hole: cup } = hole.putts.regular, dots = surveyDots(hole), by = dots.toSorted((a, b) => a[2] - b[2]);
      now = { hole, ball, cup, dots, lines: contours(hole), low: by[0][2], high: by.at(-1)[2], bottom: by[0], top: by.at(-1), show: 0 };
      measure();
      draw();
    },
    resize() { measure(); draw(); },
    /** `at` runs from 0 to 4. */
    step(at) { if (at !== p) { p = at; draw(); } },
    get at() { return p; },
  };
}
