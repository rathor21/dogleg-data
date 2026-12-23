/*
 * The yardage-book ball flight: one or two shots seen from above or from the side, with number
 * tiles pinned to them. ES module, no dependencies. It knows nothing about any one tool.
 *
 *   drawFlight(el, data, { view })   draws into el (a <div class="picture">) and redraws when el changes
 *                                    size. The map fills the height that CSS gives el, or 460px. Returns
 *                                    update(data). update.fly(speed) flies the first shot along its path.
 *   flightSvg(data, { width, height, view })  the same picture as an SVG string. Works in node.
 *
 *   view: "map" (from above, the target straight up), "side" (height against distance, true angles) or
 *         "behind" (a small picture from behind the ball, height against left and right, with no words in it.
 *         Give each of a set the same data.frame = { far, wide, high } in yards and they share one scale)
 *
 *   data = {
 *     alt: "The ball starts 0.7 degrees left, ...",   what the picture says, in words. Required.
 *     shots: [{ x, y, z, t, color }],   yards downrange, yards right of the target line, yards high and
 *                                       seconds, as equal-length lists. The first shot is the one that flies.
 *                                       color: "red" the answer, "blue" a second shot, "last" a quiet dashed one.
 *     tiles: [{ at, value, label, color, shot }],   at: "start", "curve", "peak" or "finish". color: "red",
 *                                       "blue" or none for white. shot: which shot it is pinned to, 0 by
 *                                       default. A tile with a label and no value is one quiet line,
 *                                       left out when it fits nowhere.
 *     curve: true,                      map only: shades the gap between where shot 0 started and where it went
 *   }
 *
 * The map draws left and right up to twice as wide as long, so a curve shows, and says so in its corner.
 * It is drawn at real size, so text never shows under 14px. Colors come from dd.css.
 */

const PATH = { red: "var(--red)", blue: "var(--h20)", last: "var(--gd)" };
const FAIRWAY_YD = 34;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const n1 = (v) => v.toFixed(1);
const last = (a) => a[a.length - 1];
const poly = (pts) => "M" + pts.map((p) => `${n1(p[0])} ${n1(p[1])}`).join("L");
const text = (x, y, s, attrs = "") => `<text x="${n1(x)}" y="${n1(y)}" fill="var(--gd)" ${attrs}>${esc(s)}</text>`;

/** A shot as screen points, about 60 of them, the last one exact. */
function trace(s, at) {
  const step = Math.max(1, Math.floor(s.x.length / 60));
  const out = [];
  for (let i = 0; i < s.x.length - 1; i += step) out.push(at(s, i));
  out.push(at(s, s.x.length - 1));
  return out;
}

const indexAt = {
  start: (s) => s.x.findIndex((x) => x >= last(s.x) * 0.2),
  curve: (s) => s.x.findIndex((x) => x >= last(s.x) * 0.66),
  peak: (s) => s.z.indexOf(Math.max(...s.z)),
  finish: (s) => s.x.length - 1,
};

const type = (big) => (big ? { digits: 38, words: 16 } : { digits: 30, words: 14 });
function tileSize({ value, label }, big) {
  const { digits, words } = type(big);
  if (value === undefined) return { w: String(label).length * words * 0.56 + 14, h: words + 12 };
  return { w: Math.max(String(value).length * digits * 0.385, String(label).length * words * 0.53) + 20, h: digits + words + 14 };
}

/**
 * Tiles beside their pins: clear of each other, of every path and of the frame.
 * Later tiles give way to earlier ones, so list the one that matters most first. row fixes their places.
 */
function placeTiles(tiles, pins, paths, { W, H, big, row, solid = paths }) {
  const placed = [];
  const { digits, words } = type(big);
  const boxes = tiles.map((t, i) => {
    if (row) return row[i];
    const { w, h } = tileSize(t, big);
    const pin = pins[i];
    const spots = [];
    for (const gap of [24, 14, 44, 70, 104]) for (const dy of [0, -26, 26, -52, 52, -84, 84, -120, 120, -160, 160, 200]) for (const dir of pin.sides) {
      const x = dir > 0 ? pin.x + gap : pin.x - gap - w;
      spots.push([Math.abs(dy) > 40 ? clamp(x, 6, W - w - 6) : x, pin.y - h / 2 + dy]); // above or below its pin a tile may slide in from the edge
    }
    const inside = ([x, y]) => x >= 6 && y >= 6 && x + w <= W - 6 && y + h + 4 <= H - 6;
    const free = ([x, y]) => placed.every((b) => x > b.x + b.w + 6 || x + w + 6 < b.x || y > b.y + b.h + 9 || y + h + 9 < b.y);
    const clear = ([x, y], air = 9, all = paths) => all.every((pts) => pts.every(([px, py]) => px < x - air || px > x + w + air || py < y - air || py > y + h + air + 3));
    // When no spot is clear, the one that hides the least of the paths.
    const hidden = ([x, y]) => solid.reduce((n, pts) => n + pts.filter(([px, py]) => px > x - 4 && px < x + w + 4 && py > y - 4 && py < y + h + 8).length, free([x, y]) ? 0 : 1000);
    const leastHidden = (list) => list.reduce((best, s) => (hidden(s) < hidden(best) ? s : best));
    // The line to a tile crosses no other shot.
    const untangled = ([x, y]) => paths.every((pts, k) => k === (t.shot ?? 0) || Array.from({ length: 20 }, (_, i) => 0.2 + i * 0.042).every((f) => {
      const [lx, ly] = [pin.x + (clamp(pin.x, x, x + w) - pin.x) * f, pin.y + (clamp(pin.y, y, y + h) - pin.y) * f];
      return pts.every(([px, py]) => Math.hypot(px - lx, py - ly) > 7);
    }));
    const spot = spots.find((s) => inside(s) && free(s) && clear(s) && untangled(s))
      ?? spots.find((s) => inside(s) && free(s) && clear(s))
      ?? spots.find((s) => inside(s) && free(s) && clear(s, 4, solid)) // the dashed last shot may run under a tile
      ?? (t.value === undefined ? null : leastHidden(spots.map(([x, y]) => [clamp(x, 6, W - w - 6), clamp(y, 6, H - h - 10)])));
    if (!spot) return null; // a quiet line that fits nowhere is left out
    const box = { x: spot[0], y: spot[1], w, h };
    placed.push(box);
    return box;
  });

  const lines = tiles.map((t, i) => {
    if (t.value === undefined) return "";
    const b = boxes[i];
    return `<path class="pin-${t.at}" d="M${n1(pins[i].x)} ${n1(pins[i].y)}L${n1(clamp(pins[i].x, b.x + 8, b.x + b.w - 8))} ${n1(clamp(pins[i].y, b.y + 6, b.y + b.h - 6))}" stroke="var(--gd)" stroke-width="2.5"/>`;
  }).join("");
  const dots = tiles.map((t, i) => (t.value === undefined ? "" : `<circle class="pin-${t.at}" cx="${n1(pins[i].x)}" cy="${n1(pins[i].y)}" r="${t.at === "finish" ? 8 : 6}" fill="${t.color ? PATH[t.color] : "#fff"}" stroke="${t.color ? "#fff" : "var(--gd)"}" stroke-width="3"/>`)).join("");
  const cards = tiles.map((t, i) => {
    const b = boxes[i];
    if (!b) return "";
    const ink = t.color ? "#fff" : "var(--ink)";
    const mid = n1(b.w / 2);
    return `<g class="pin-${t.at}" data-tile transform="translate(${n1(b.x)} ${n1(b.y)})">`
      + (t.value === undefined ? "" : `<rect y="4" width="${n1(b.w)}" height="${b.h}" rx="4" fill="var(--gd)"/>`)
      + `<rect width="${n1(b.w)}" height="${b.h}" rx="4" fill="${t.color ? PATH[t.color] : "var(--tile)"}"/>`
      + (t.value === undefined ? "" : `<text class="digits" x="${mid}" y="${n1(digits * 0.98)}" text-anchor="middle" font-size="${digits}" fill="${ink}">${esc(t.value)}</text>`)
      + `<text x="${mid}" y="${n1(b.h - 9)}" text-anchor="middle" font-size="${words}" fill="${ink}">${esc(t.label)}</text></g>`;
  }).join("");
  return { boxes: boxes.filter(Boolean), svg: `<g class="flight-pins">${lines}${dots}${cards}</g>` };
}

/** Where a distance can be marked: every 25, 50 or 100 yards. */
const marks = (max) => {
  const step = max > 260 ? 100 : max > 110 ? 50 : 25;
  return Array.from({ length: Math.floor(max / step) }, (_, i) => (i + 1) * step);
};

const shotLines = (shots, traces, width = 7) => shots.map((s, i) => [s, traces[i], i]).reverse().map(([s, pts, i]) => (s.color === "last"
  ? `<path d="${poly(pts)}" fill="none" stroke="var(--gd)" stroke-width="3" stroke-dasharray="7 7" opacity=".7"/>`
  : `<path d="${poly(pts)}" fill="none" stroke="#fff" stroke-width="${width + 4}" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/>`
    + `<path ${i ? "" : "data-path"} d="${poly(pts)}" fill="none" stroke="${PATH[s.color]}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`)).join("");

function map(data, W, H) {
  const { shots } = data;
  const big = W >= 560 && H >= 380;
  const top = 40, y0 = H - 30, cx = W / 2;
  const far = Math.max(40, ...shots.map((s) => last(s.x))) * 1.04;
  const wide = Math.max(1, ...shots.map((s) => s.y.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
  const kx = Math.min(2 * (y0 - top) / far, (W / 2 - 26) / wide);
  const ky = Math.min((y0 - top) / far, kx); // a shot too wide for the frame shrinks both ways
  const at = (s, i) => [cx + s.y[i] * kx, y0 - s.x[i] * ky];
  const traces = shots.map((s) => trace(s, at));
  const seen = (y0 - 8) / ky; // yards that fit in the frame

  let curve = "";
  if (shots.length) {
    const s = shots[0];
    const i = Math.max(1, Math.floor(s.x.length * 0.04));
    const start = [cx + (s.y[i] / s.x[i]) * last(s.x) * kx, last(traces[0])[1]];
    if (data.curve) curve = `<path class="pin-curve" d="${poly([...traces[0], start])}Z" fill="var(--pink)" opacity=".7"/>`;
    if (data.curve || (shots.length === 1 && Math.abs(start[0] - cx) > 6)) curve += `<path d="M${cx} ${y0}L${n1(start[0])} ${n1(start[1])}" stroke="#fff" stroke-width="3" stroke-dasharray="9 7"/>`;
  }

  const pins = data.tiles.map((t) => {
    const s = shots[t.shot ?? 0];
    const [x, y] = at(s, indexAt[t.at](s));
    const way = last(s.y) < 0 ? -1 : 1;
    return { x, y, sides: t.at === "finish" ? [way, -way] : [-way, way] };
  });
  const tiles = placeTiles(data.tiles, pins, traces, { W, H, big, solid: traces.filter((t, i) => shots[i].color !== "last") });
  // A word gives way to a tile or a path that would cover it.
  const covered = (x, y, w) => tiles.boxes.some((b) => x < b.x + b.w + 4 && x + w > b.x - 4 && y - 14 < b.y + b.h + 6 && y + 4 > b.y - 2)
    || traces.some((pts) => pts.some(([px, py]) => px > x - 8 && px < x + w + 8 && py > y - 20 && py < y + 8));

  const half = Math.min(FAIRWAY_YD / 2 * kx, W / 2 - 10);
  const fair = [cx - half, cx + half].map(n1);
  const stretch = kx / ky;
  const note = stretch > 1.05 ? `Sideways ${n1(stretch).replace(".0", "")}x wider` : "";
  const note2 = note && W >= 560 ? "Left and right drawn " + (n1(stretch) === "2.0" ? "twice" : `${n1(stretch)} times`) + " as wide" : note;
  return svgTag(data, W, H, `<rect width="${W}" height="${H}" rx="6" fill="var(--semi)"/>`
    + `<rect x="${fair[0]}" y="0" width="${n1(2 * half)}" height="${n1(y0 - 34)}" rx="18" fill="var(--fair)"/>`
    + `<rect x="${fair[0]}" y="0" width="${n1(2 * half)}" height="30" fill="var(--fair)"/>`
    + `<rect x="${cx - 26}" y="${y0 - 13}" width="52" height="28" rx="4" fill="var(--grn)"/>`
    + marks(seen).map((d) => {
      const y = y0 - d * ky;
      if (y < 24) return "";
      return `<path d="M${fair[0]} ${n1(y)}H${fair[1]}" stroke="#fff" stroke-width="2" opacity=".55"/>` + (covered(10, y + 5, 56) ? "" : text(10, y + 5, `${d} yd`, 'font-size="14"'));
    }).join("")
    + `<path d="M${cx} ${y0}V22" stroke="var(--gd)" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>`
    + `<path d="M${cx} 24V6l16 6-16 6" fill="var(--gd)" stroke="var(--gd)" stroke-width="2.5" stroke-linejoin="round"/>`
    + (covered(cx + 22, 18, 50) ? "" : text(cx + 22, 18, "Target", 'font-size="14"'))
    + curve + shotLines(shots, traces)
    + `<circle data-ball cx="${cx}" cy="${y0}" r="6" fill="#fff" stroke="var(--gd)" stroke-width="2.5"/>`
    + (note2 && !covered(W - 8 - note2.length * 7.4, H - 10, note2.length * 7.4) ? text(W - 10, H - 10, note2, 'font-size="14" text-anchor="end"') : "")
    + tiles.svg);
}

function side(data, W) {
  const { shots, tiles } = data;
  const big = W >= 560;
  const x0 = 24;
  const sizes = tiles.map((t) => tileSize(t, big));
  const room = Math.max(0, ...sizes.map((b) => b.h)) + 26; // the tiles stand in a row above the flight
  const far = Math.max(40, ...shots.map((s) => last(s.x))) * 1.03;
  const high = Math.max(5, ...shots.map((s) => Math.max(...s.z)));
  const k = Math.min((W - x0 - 20) / far, 300 / high);
  const y0 = room + high * k;
  const H = Math.round(y0 + 30);
  const at = (s, i) => [x0 + s.x[i] * k, y0 - s.z[i] * k];
  const traces = shots.map((s) => trace(s, at));
  const pins = tiles.map((t) => {
    const s = shots[t.shot ?? 0];
    const [x, y] = at(s, t.at === "start" ? Math.max(1, Math.floor(s.x.length * 0.05)) : indexAt[t.at](s));
    return { x, y };
  });
  // Left to right in the order of their pins. Each moves right past the one before, then back in from the edge.
  const row = [];
  const order = pins.map((p, i) => i).sort((a, b) => pins[a].x - pins[b].x);
  let edge = 4;
  for (const i of order) { row[i] = { ...sizes[i], x: Math.max(edge, pins[i].x - sizes[i].w / 2), y: 4 }; edge = row[i].x + row[i].w + 6; }
  edge = W - 4;
  for (const i of [...order].reverse()) { row[i].x = Math.min(row[i].x, edge - row[i].w); edge = row[i].x - 6; }
  return svgTag(data, W, H, `<rect width="${W}" height="${n1(y0)}" rx="6" fill="var(--rough)"/><rect y="${n1(y0)}" width="${W}" height="${n1(H - y0)}" fill="var(--fair)"/>`
    + marks((W - x0 - 24) / k).map((d) => `<path d="M${n1(x0 + d * k)} ${n1(y0)}v7" stroke="var(--gd)" stroke-width="2"/>${text(x0 + d * k, y0 + 22, `${d} yd`, 'font-size="14" text-anchor="middle"')}`).join("")
    + shotLines(shots, traces)
    + `<circle data-ball cx="${x0}" cy="${n1(y0)}" r="6" fill="#fff" stroke="var(--gd)" stroke-width="2.5"/>`
    + placeTiles(tiles, pins, traces, { W, H, big, row }).svg);
}

function behind(data, W, H) {
  const { shots, frame } = data;
  const cx = W / 2, y0 = H - 12;
  const deep = H * 0.2; // how far up the picture the ground goes
  const kz = (y0 - deep * 0.7 - 12) / frame.high;
  const ky = (W / 2 - 14) / frame.wide;
  const at = (s, i) => [cx + s.y[i] * ky, y0 - (s.x[i] / frame.far) * deep - s.z[i] * kz];
  const traces = shots.map((s) => trace(s, at));
  const [ex, ey] = last(traces[0]);
  return svgTag(data, W, H, `<path d="M0 ${n1(y0 - deep - 6)}H${W}V${H}H0Z" fill="var(--fair)"/>`
    + `<path d="M${cx} ${y0}V${n1(y0 - deep - 6)}" stroke="#fff" stroke-width="2"/><path d="M${cx} ${n1(y0 - deep - 8)}V6" stroke="var(--gd)" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/>`
    + shotLines(shots, traces, H < 150 ? 4 : 6)
    + `<circle data-ball cx="${n1(ex)}" cy="${n1(ey)}" r="5" fill="#fff" stroke="var(--gd)" stroke-width="2.5"/>`);
}

const svgTag = (data, W, H, inner) => `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(data.alt)}">${inner}</svg>`;

export function flightSvg(data, { width = 690, height = 460, view = "map" } = {}) {
  if (!data.alt) throw new Error("flightSvg needs data.alt, the picture in words");
  if (view === "behind") return behind(data, Math.round(width), Math.round(height));
  return view === "side" ? side(data, Math.round(width)) : map(data, Math.round(width), Math.round(height));
}

export function drawFlight(el, data, { view = "map" } = {}) {
  let drawn = "";
  let frame = 0;
  const size = () => ({ width: el.clientWidth, height: el.clientHeight > (view === "map" ? 150 : 40) ? el.clientHeight : 460 });
  const draw = () => {
    cancelAnimationFrame(frame);
    const { width, height } = size();
    drawn = view === "side" ? `${width}` : `${width} ${height}`;
    if (width) el.innerHTML = flightSvg(data, { width, height, view });
  };
  new ResizeObserver(() => { const { width, height } = size(); if (drawn !== (view === "side" ? `${width}` : `${width} ${height}`)) draw(); }).observe(el);
  draw();

  const update = (next) => { data = next; draw(); };
  update.fly = (speed = 1) => {
    draw();
    const shot = data.shots[0];
    const path = el.querySelector("[data-path]");
    if (!shot?.t || !path || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ball = el.querySelector("[data-ball]");
    const late = el.querySelectorAll(".pin-curve, .pin-finish"); // these wait for the ball
    const total = last(shot.t);
    const length = path.getTotalLength();
    const halo = path.previousElementSibling;
    const nodes = shot.t.length;
    // Distance along the drawn line at each moment, so the ball slows down the way the shot does.
    const reach = [0];
    for (let i = 1; i < nodes; i++) reach.push(reach[i - 1] + Math.hypot(shot.x[i] - shot.x[i - 1], shot.y[i] - shot.y[i - 1]));
    const began = performance.now();
    for (const n of late) n.style.visibility = "hidden";
    let i = 0;
    const step = (now) => {
      const t = ((now - began) / 1000) * 2.5 * speed; // a 6 second flight takes 2.4 seconds
      while (i < nodes - 1 && shot.t[i] < t) i++;
      const done = t >= total;
      const along = done ? length : (reach[i] / last(reach)) * length;
      for (const p of [path, halo]) p.style.strokeDasharray = done ? "" : `${along} ${length}`;
      const spot = path.getPointAtLength(along);
      ball.setAttribute("cx", spot.x);
      ball.setAttribute("cy", spot.y);
      if (done) draw(); else frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };
  return update;
}
