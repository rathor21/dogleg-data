// The putt from above and from the side, and the picture of where the first putts stopped.
import { FT, SQUARE, height, slope, squareSlope } from "./greens.js";
import { inside } from "./course.js";
import { GROUND, stepOf } from "./slopes.js";

const DARK = "#073a28";
const COLOR = { wood: "#7db57f", fairway: "#86c589", tee: "#5fb27c", water: "#6fbfe0", bunker: "#f3e7cd", green: "#4fae74" };

function sheet(canvas, W, H, color) {
  const r = Math.min(3, devicePixelRatio || 1), c = canvas.getContext("2d");
  canvas.width = Math.round(W * r);
  canvas.height = Math.round(H * r);
  c.scale(r, r);
  c.fillStyle = color;
  c.fillRect(0, 0, W, H);
  return c;
}
const trace = (c, points, P) => {
  c.beginPath();
  points.forEach((p, k) => (k ? c.lineTo(...P(...p)) : c.moveTo(...P(...p))));
};

/** What turns the ground so that the putt runs up the map. */
function turned(ball, cup) {
  const L = Math.hypot(cup[0] - ball[0], cup[1] - ball[1]), ux = (cup[0] - ball[0]) / L, uy = (cup[1] - ball[1]) / L;
  return { L, ux, uy, spin: (x, y) => [x * uy - y * ux, x * ux + y * uy] };
}

/** The ground around the green, and the green in five steps of slope, in blocks of `block` pixels. `P` puts a spot on the sheet, `back` takes one from it. */
function paintGreen(c, W, H, hole, P, back, block) {
  for (const s of hole.shapes) {
    trace(c, s.outline, P);
    c.fillStyle = COLOR[s.kind];
    c.fill();
  }
  c.save();
  trace(c, hole.outline, P);
  c.clip();
  for (let a = 0; a < W; a += block) for (let b = 0; b < H; b += block) {
    const [x, y] = back(a + block / 2, b + block / 2);
    if (Math.abs(x) > hole.reach + 1 || Math.abs(y) > hole.reach + 1) continue;
    c.fillStyle = GROUND[stepOf(100 * Math.hypot(...slope(hole, x, y)))];
    c.fillRect(a, b, block + 0.5, block + 0.5);
  }
  c.restore();
}

const TOP = 30, FOOT = 15; // pixels kept free over the cup, for its flag, and under the ball
const LEAST_M = 4.2; // the map never shows less than this from top to bottom, so a tap-in looks short

/** The putt from above, as large as the map allows: the ball at the foot, the cup at the top, and the arrows of the 3-foot squares on the
 *  green. The corner shows where on the green that is. The small one is for the corner of the view, `bare` leaves out its arrows. */
function drawPuttMap(canvas, W, H, { hole, ball, cup, tint, bare }, small = false) {
  const c = sheet(canvas, W, H, "#a9d59c"), { L, ux, uy, spin } = turned(ball, cup);
  const room = H - TOP - FOOT, k = Math.min(room / L, (H - 20) / LEAST_M), [u0, v0] = spin(...ball), foot = H - FOOT - (room - L * k) / 2;
  const P = (x, y) => {
    const [u, v] = spin(x, y);
    return [W / 2 + (u - u0) * k, foot - (v - v0) * k];
  };
  const back = (a, b) => {
    const along = (foot - b) / k, right = (a - W / 2) / k;
    return [ball[0] + ux * along + uy * right, ball[1] + uy * along - ux * right];
  };
  paintGreen(c, W, H, hole, P, back, small ? 2 : 3);
  const A = P(...ball), B = P(...cup);
  c.strokeStyle = "rgba(7,58,40,.4)";
  c.lineWidth = small ? 1.5 : 2;
  c.setLineDash([3, 4]);
  c.beginPath();
  c.moveTo(...A);
  c.lineTo(...B);
  c.stroke();
  c.setLineDash([]);
  if (!(small && bare)) {
    const skip = Math.ceil((small ? 13 : 23) / (SQUARE * k)), cell = skip * SQUARE * k, cols = Math.ceil(W / 2 / cell);
    for (let row = -Math.ceil(B[1] / cell); L - row * skip * SQUARE > -FOOT / k; row++) for (let col = -cols; col <= cols; col++) {
      if (!row && !col) continue; // the cup and its flag stand here
      const along = L - row * skip * SQUARE, right = col * skip * SQUARE, at = back(W / 2 + right * k, foot - along * k);
      if (inside(hole.outline, ...at)) arrow(c, hole, ball, { ux, uy, along, right }, [W / 2 + right * k, foot - along * k], Math.min(cell, 44));
    }
  }
  marks(c, A, B, tint, small);
  if (!small) whereOnGreen(c, W, H, hole, { spin, back });
}

/** One arrow, downhill, longer and heavier for each step of slope. Flat ground has none. In one piece, so no part of it is darker. */
function arrow(c, hole, ball, { ux, uy, along, right }, [x, y], cell) {
  const [gx, gy] = squareSlope(hole, ball, ux, uy, along, right), m = Math.hypot(gx, gy), n = stepOf(100 * m);
  if (!n) return;
  const u = -(gx * uy - gy * ux) / m, v = (gx * ux + gy * uy) / m; // on the sheet, where down is plus
  const long = cell * (0.34 + 0.13 * n), half = cell * (0.022 + 0.014 * n), head = cell * (0.1 + 0.04 * n), at = (s, t) => [x + u * s - v * t, y + v * s + u * t];
  const neck = long / 2 - head * 1.25;
  c.fillStyle = "rgba(7,58,40,.8)";
  trace(c, [[-long / 2, -half], [neck, -half], [neck, -head], [long / 2, 0], [neck, head], [neck, half], [-long / 2, half]], at);
  c.fill();
}

function marks(c, A, B, tint, small) {
  const pole = small ? 15 : 22, flag = small ? 10 : 15;
  c.strokeStyle = DARK;
  c.lineWidth = 2;
  c.fillStyle = DARK;
  c.beginPath();
  c.arc(...B, small ? 2.5 : 4, 0, 7);
  c.fill();
  c.beginPath();
  c.moveTo(...B);
  c.lineTo(B[0], B[1] - pole);
  c.stroke();
  c.fillStyle = tint.flag;
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(B[0], B[1] - pole);
  c.lineTo(B[0] + flag, B[1] - pole + flag * 0.35);
  c.lineTo(B[0], B[1] - pole + flag * 0.7);
  c.closePath();
  c.fill();
  c.stroke();
  c.lineWidth = 2;
  c.fillStyle = tint.ball;
  c.beginPath();
  c.arc(...A, small ? 4 : 6, 0, 7);
  c.fill();
  c.stroke();
}

/** The whole green, small in the corner, with a frame around what the map shows. */
function whereOnGreen(c, W, H, hole, { spin, back }) {
  const size = Math.round(Math.max(56, Math.min(104, Math.min(W, H) * 0.32))), rim = hole.outline.map((p) => spin(...p)), xs = rim.map((p) => p[0]), ys = rim.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], k = (size - 12) / Math.max(x1 - x0, y1 - y0);
  const P = (x, y) => {
    const [u, v] = spin(x, y);
    return [size / 2 + (u - (x0 + x1) / 2) * k, size / 2 - (v - (y0 + y1) / 2) * k];
  };
  c.save();
  c.translate(W - size - 5, H - size - 5);
  c.fillStyle = "#fbfbf6";
  c.fillRect(-3, -3, size + 6, size + 6);
  c.beginPath();
  c.rect(0, 0, size, size);
  c.clip();
  c.fillStyle = COLOR.fairway;
  c.fillRect(0, 0, size, size);
  trace(c, hole.outline, P);
  c.closePath();
  c.fillStyle = "#e6f5de";
  c.fill();
  c.strokeStyle = DARK;
  c.lineWidth = 1.5;
  c.stroke();
  trace(c, [[0, 0], [W, 0], [W, H], [0, H]].map((p) => back(...p)), P);
  c.closePath();
  c.fillStyle = "rgba(246,179,198,.45)";
  c.fill();
  c.lineWidth = 2;
  c.stroke();
  c.restore();
}

const TALLER = 6; // how many times as tall as it is the ground is drawn from the side, where the picture has the room

/** The putt from the side, ball on the left and cup on the right, with a dashed level line from the ball. The grass has the color of how steep it climbs or falls there. */
function drawSide(canvas, W, H, { hole, ball, cup, tint }) {
  const c = sheet(canvas, W, H, "#d9eef6"), { L, ux, uy } = turned(ball, cup), EDGE = 30, k = (W - 2 * EDGE) / L, over = EDGE / k;
  const z = (a) => height(hole, ball[0] + ux * a, ball[1] + uy * a) - height(hole, ...ball), STEPS = 90;
  const spots = Array.from({ length: STEPS + 1 }, (_, i) => { const a = -over + (L + 2 * over) * i / STEPS; return [a, z(a)]; });
  const ups = spots.map((p) => p[1]), low = Math.min(...ups), high = Math.max(...ups), tall = Math.min(k * TALLER, (H - 62) / (high - low || 1e-9));
  const y0 = (H + 34) / 2 + (high + low) / 2 * tall, P = (a, up) => [EDGE + a * k, y0 - up * tall];
  trace(c, [[-over, low - H / tall], ...spots, [L + over, low - H / tall]], P);
  c.fillStyle = COLOR.green;
  c.fill();
  c.strokeStyle = "rgba(7,58,40,.55)";
  c.lineWidth = 2;
  c.setLineDash([5, 5]);
  trace(c, [[0, 0], [L + over, 0]], P);
  c.stroke();
  c.setLineDash([]);
  c.lineCap = c.lineJoin = "round";
  c.strokeStyle = DARK;
  c.lineWidth = 10;
  trace(c, spots, P);
  c.stroke();
  c.lineCap = "butt";
  c.lineWidth = 7;
  for (let i = 0; i < STEPS; i++) {
    const [a, up] = spots[i], [b, to] = spots[i + 1];
    c.strokeStyle = GROUND[stepOf(100 * Math.abs(to - up) / (b - a))];
    trace(c, [[a - 0.1 / k, up], [b + 0.6 / k, to]], P);
    c.stroke();
  }
  marks(c, P(0, 0).map((v, i) => v - 9 * i), P(L, z(L)).map((v, i) => v - 4 * i), tint, false);
}

let waiting = 0;
/** Both pictures and the small map, one at a time once the view is up, so a new hole never waits for them. `now` draws them at once. */
export function drawMaps(putt, now = false) {
  clearTimeout(waiting);
  const left = [["mini-map", (...a) => drawPuttMap(...a, true)], ["green-map", drawPuttMap], ["side-map", drawSide]];
  const next = () => {
    const [id, draw] = left.shift(), c = document.getElementById(id);
    if (c.clientWidth && c.clientHeight) draw(c, c.clientWidth, c.clientHeight, putt);
    if (!left.length) return;
    if (now) next();
    else waiting = setTimeout(next, 30);
  };
  if (now) next();
  else waiting = setTimeout(next, 30);
}

/** Where the nine first putts stopped around one hole, to scale. Up is past the hole. Text stays 14 px or more. */
export function stopsPicture(stops, W, H, tint) {
  const missed = stops.filter((s) => !s.holed), far = Math.max(3 * FT, ...missed.map((s) => Math.hypot(s.x, s.y)));
  const R = H / 2 - 32, k = R / far, mark = far / FT > 25 ? 30 : far / FT > 12 ? 15 : far / FT > 7 ? 10 : 6;
  const cx = Math.min(W - R - 12, Math.max(W / 2, R + 130)), cy = H / 2 + 8; // the words keep the left side
  const rings = [3, mark].filter((ft) => ft * FT <= far * 1.05).map((ft) => {
    const r = ft * FT * k;
    return `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="none" stroke="#fff" stroke-width="2"/>` +
      (r > 26 ? `<text x="${(cx + r * 0.71 + 6).toFixed(1)}" y="${(cy + r * 0.71 + 12).toFixed(1)}">${ft} ft</text>` : "");
  }).join("");
  const balls = missed.map((s) => `<circle cx="${(cx + s.x * k).toFixed(1)}" cy="${(cy - s.y * k).toFixed(1)}" r="6.5" fill="${tint.ball}" stroke="${DARK}" stroke-width="2"/>`).join("");
  const made = stops.length - missed.length;
  const say = `Where your first putts stopped: ${made} in the hole, ${missed.filter((s) => s.y >= 0).length} past it and ${missed.filter((s) => s.y < 0).length} short.`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${say}" font-size="15" fill="${DARK}">` +
    `<rect width="${W}" height="${H}" rx="5" fill="#bfe0b4"/>${rings}` +
    `<text x="14" y="26" font-size="16" font-weight="800">${W < 270 ? "Your first putts" : "Where your first putts stopped"}</text>` +
    `<text x="14" y="${H - 58}">Up is past</text><text x="14" y="${H - 38}">the hole.</text><text x="14" y="${H - 14}">${made} went in.</text>` +
    `<circle cx="${cx}" cy="${cy}" r="8" fill="#06291d"/>${balls}</svg>`;
}
