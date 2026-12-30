// The two maps from above, and the picture of where the first putts stopped.
import { FT, slope } from "./greens.js";
import { inside } from "./course.js";

const DARK = "#073a28", RED = "#c8141e";
const COLOR = { wood: "#7db57f", fairway: "#86c589", tee: "#5fb27c", water: "#6fbfe0", bunker: "#f3e7cd", green: "#4fae74" };
const STEPS = [[1.5, "#d8efcf"], [3, "#a5d79a"], [5, "#f2cf63"], [Infinity, "#e58a4e"]]; // percent of slope, pale to orange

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

/** The green, turned so the putt runs up the map. Colors for slope, arrows downhill. The small one has no room for arrows. */
function drawGreenMap(canvas, W, H, { hole, ball, cup, tint }, small = false) {
  const c = sheet(canvas, W, H, "#a9d59c");
  const turn = Math.atan2(cup[0] - ball[0], cup[1] - ball[1]), cos = Math.cos(turn), sin = Math.sin(turn);
  const spin = (x, y) => [x * cos - y * sin, x * sin + y * cos];
  // The green fills the map, whatever its shape.
  const rim = hole.outline.map((p) => spin(...p)), xs = rim.map((p) => p[0]), ys = rim.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min(W / (x1 - x0 + 7), H / (y1 - y0 + 7));
  const P = (x, y) => {
    const [u, v] = spin(x, y);
    return [W / 2 + (u - (x0 + x1) / 2) * k, H / 2 - (v - (y0 + y1) / 2) * k];
  };
  for (const s of hole.shapes) {
    trace(c, s.outline, P);
    c.fillStyle = COLOR[s.kind];
    c.fill();
  }
  c.save();
  trace(c, hole.outline, P);
  c.clip();
  const step = 0.6, R = hole.reach + 1;
  for (let x = -R; x < R; x += step) for (let y = -R; y < R; y += step) {
    const pct = 100 * Math.hypot(...slope(hole, x, y)), [a, b] = P(x, y);
    c.fillStyle = STEPS.find(([top]) => pct < top)[1];
    c.fillRect(a - step * k * 0.75, b - step * k * 0.75, step * k * 1.5, step * k * 1.5);
  }
  c.restore();
  if (!small) downhill(c, hole, P, R, Math.max(2.6, 17 / k)); // not clipped: an arrow at the edge keeps its head
  const A = P(...ball), B = P(...cup), tight = Math.min(W, H) < 150, pole = tight ? 13 : 18, flag = tight ? 9 : 13; // a short map keeps its arrows clear
  c.strokeStyle = DARK;
  c.lineWidth = 2;
  c.setLineDash([3, 3]);
  c.beginPath();
  c.moveTo(...A);
  c.lineTo(...B);
  c.stroke();
  c.setLineDash([]);
  c.fillStyle = tint.ball;
  c.beginPath();
  c.arc(...A, tight ? 4 : 5.5, 0, 7);
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(...B);
  c.lineTo(B[0], B[1] - pole);
  c.stroke();
  c.fillStyle = tint.flag;
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(B[0], B[1] - pole);
  c.lineTo(B[0] + flag, B[1] - pole + 4.5);
  c.lineTo(B[0], B[1] - pole + 9);
  c.closePath();
  c.fill();
  c.stroke();
}

function downhill(c, hole, P, R, gap) {
  c.strokeStyle = c.fillStyle = "rgba(7,58,40,.75)";
  c.lineWidth = 1.3;
  for (let x = -R; x < R; x += gap) for (let y = -R; y < R; y += gap) {
    const [gx, gy] = slope(hole, x, y), m = Math.hypot(gx, gy);
    if (m < 0.004 || !inside(hole.outline, x, y)) continue;
    const [a, b] = P(x, y), [d, e] = P(x - gx / m, y - gy / m), l = Math.hypot(d - a, e - b), u = (d - a) / l, v = (e - b) / l;
    const n = Math.min(11, 4 + m * 130) / 2, tx = a + u * n, ty = b + v * n;
    c.beginPath();
    c.moveTo(a - u * n, b - v * n);
    c.lineTo(tx, ty);
    c.stroke();
    c.beginPath();
    c.moveTo(tx + u * 3, ty + v * 3);
    c.lineTo(tx - v * 3, ty + u * 3);
    c.lineTo(tx + v * 3, ty - u * 3);
    c.fill();
  }
}

/** The whole hole, tee at the bottom and green at the top, with a red ring on the green. */
function drawHoleMap(canvas, W, H, { hole }) {
  const c = sheet(canvas, W, H, "#bfe0b4"), L = hole.line, from = L[0], to = L[L.length - 1];
  const turn = Math.atan2(to[0] - from[0], to[1] - from[1]), cos = Math.cos(turn), sin = Math.sin(turn);
  const spin = ([x, y]) => [x * cos - y * sin, x * sin + y * cos];
  const q = L.map(spin), xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min((H - 50) / (y1 - y0), (W - 70) / (x1 - x0 + 1));
  const P = (x, y) => {
    const [u, v] = spin([x, y]);
    return [W / 2 + (u - (x0 + x1) / 2) * k, 28 + (y1 - v) * k];
  };
  for (const s of hole.shapes) {
    trace(c, s.points, P);
    c.closePath();
    c.fillStyle = s.kind === "bunker" ? "#fff3d2" : COLOR[s.kind];
    c.fill();
    if (s.kind !== "bunker") continue;
    c.strokeStyle = "#b9a26a";
    c.lineWidth = 0.8;
    c.stroke();
  }
  c.strokeStyle = "#fff";
  c.lineWidth = 2;
  c.setLineDash([2, 5]);
  trace(c, L, P);
  c.stroke();
  c.setLineDash([]);
  c.strokeStyle = RED;
  c.lineWidth = 3;
  c.beginPath();
  c.arc(...P(0, 0), Math.max(13, hole.reach * k), 0, 7);
  c.stroke();
}

let waiting = 0;
/** Both maps and the small one, one at a time once the view is up, so a new hole never waits for them. `now` draws them at once. */
export function drawMaps(putt, now = false) {
  clearTimeout(waiting);
  const left = [["mini-map", (...a) => drawGreenMap(...a, true)], ["green-map", drawGreenMap], ["hole-map", drawHoleMap]];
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
