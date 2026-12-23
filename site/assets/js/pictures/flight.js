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
 *         "thumb" (a small map with no words in it and a bar for the peak height. Give each of a set the
 *         same data.frame = { far, wide, high } in yards and they share one scale)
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
 * The map draws left and right twice as wide as long, or up to 7 times for a small curve, and says so in its corner.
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

// Tile sizes: 0 is one line, for a crowded picture. 1 is a phone, 2 a laptop, 3 a TV. flat: the label sits before the number.
export const TILE_TYPE = [{ digits: 26, words: 14, flat: true }, { digits: 30, words: 14, pad: 14 }, { digits: 38, words: 16, pad: 14 }, { digits: 60, words: 22, pad: 24 }];
export const tileLevel = (W, H) => (W >= 700 && H >= 440 ? 3 : W >= 560 && H >= 380 ? 2 : 1);
function tileSize({ value, label }, { digits, words, flat, pad }) {
  if (value === undefined) return { w: String(label).length * words * 0.56 + 14, h: words + 12 };
  const [num, name] = [String(value).length * digits * 0.385, String(label).length * words * 0.53];
  return flat ? { w: num + name + 30, h: digits + 9 } : { w: Math.max(num, name) + 20, h: digits + words + pad };
}

/**
 * Places for a set of tiles: clear of each other, of the frame, of every path and of the dashed lines, each
 * as near its pin as that allows. Also used by the driving range in ball-flight/range.js.
 *
 *   items: [{ w, h, pin: { x, y, sides }, shot, optional }]   sides: [1, -1] tries the right first. shot: the
 *          path its leader line may touch. An optional item is left out (null) when it fits nowhere.
 *   Returns { boxes, good }. good is false when a tile had to touch something it should not.
 *   paths: point lists, quiet: the numbers of the paths a tile may cover if it has to, lines: point lists.
 */
function placeAll(items, { W, H, paths: full, quiet = [], lines: dashed = [] }) {
  // A slider moves this on every step, so the paths are thinned to a point every 5px and each spot is tested once.
  const thin = (pts) => pts.filter(function (p, i) {
    if (i && i < pts.length - 1 && Math.hypot(p[0] - this.p[0], p[1] - this.p[1]) < 5) return false;
    this.p = p;
    return true;
  }, {});
  const [paths, lines] = [full.map(thin), dashed.map(thin)];
  const solid = paths.filter((_, i) => !quiet.includes(i));
  const near = (pts, [x, y], { w, h }, air) => pts.some(([px, py]) => px > x - air && px < x + w + air && py > y - air && py < y + h + air + 4);
  const spots = items.map(({ w, h, pin }) => {
    const out = [];
    for (const gap of [24, 14, 44, 70, 104, 140, 180, 230, 290]) for (const dy of [0, 26, 52, 84, 120, 160, 200, 250]) for (const up of [-1, 1]) for (const dir of pin.sides) {
      const x = dir > 0 ? pin.x + gap : pin.x - gap - w;
      const at = [dy > 40 ? clamp(x, 6, W - w - 6) : x, pin.y - h / 2 + dy * up]; // above or below its pin a tile may slide in from the edge
      const reach = Math.hypot(pin.x - clamp(pin.x, at[0], at[0] + w), pin.y - clamp(pin.y, at[1], at[1] + h));
      out.push({ at, cost: reach + dy * 0.4 + (dir === pin.sides[0] ? 0 : 30) });
    }
    return out.sort((a, b) => a.cost - b.cost).map((s) => s.at).filter(([x, y]) => x >= 6 && y >= 6 && x + w <= W - 6 && y + h + 4 <= H - 6);
  });
  const known = items.map(() => new Map());
  // How clear a spot is of the paths and the lines: 0 is clear, 3 covers a dashed line, 4 covers a path.
  function grade(i, at) {
    if (known[i].has(at)) return known[i].get(at);
    const clear = (list, air) => !list.some((pts) => near(pts, at, items[i], air));
    const g = !clear(solid, 4) ? 4 : !clear(lines, 1) ? 3 : !clear(solid, 5) || !clear(lines, 3) ? 2 : !clear(paths, 9) || !clear(lines, 6) ? 1 : 0;
    known[i].set(at, g);
    return g;
  }

  // Points along the leader line from a pin to its tile.
  const leader = (i, [x, y]) => {
    const { w, h, pin } = items[i];
    const [dx, dy] = [clamp(pin.x, x, x + w) - pin.x, clamp(pin.y, y, y + h) - pin.y];
    const n = Math.max(2, Math.ceil(Math.hypot(dx, dy) / 6));
    return Array.from({ length: n }, (_, k) => { const f = 0.2 + (0.8 * k) / n; return [pin.x + dx * f, pin.y + dy * f, f]; });
  };
  const crossed = items.map(() => new Map());
  // Whether a leader line crosses a shot. It starts on its own shot, so that end does not count.
  function crosses(i, at) {
    if (!crossed[i].has(at)) {
      const own = items[i].shot ?? 0;
      crossed[i].set(at, leader(i, at).some(([x, y, f]) => paths.some((pts, k) => (k !== own || f > 0.4) && pts.some(([px, py]) => Math.hypot(px - x, py - y) <= (k === own ? 3 : 7)))));
    }
    return crossed[i].get(at);
  }

  function attempt(order) {
    const boxes = items.map(() => null);
    let cost = 0;
    let worst = 0;
    for (const i of order) {
      const { w, h, optional } = items[i];
      const placed = boxes.filter(Boolean);
      const free = ([x, y]) => placed.every((b) => x > b.x + b.w + 6 || x + w + 6 < b.x || y > b.y + b.h + 9 || y + h + 9 < b.y);
      // The leader line crosses no other tile either.
      const untangled = (at) => !crosses(i, at) && (!placed.length || leader(i, at).every(([x, y]) => placed.every((b) => x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h)));
      const rules = [
        (at) => free(at) && grade(i, at) < 1 && untangled(at),
        (at) => free(at) && grade(i, at) < 2 && untangled(at),
        (at) => free(at) && grade(i, at) < 3,
        (at) => free(at) && grade(i, at) < 4,
      ].slice(0, optional ? 2 : 4);
      let at = null;
      let n = 0;
      for (const rule of rules) { at = spots[i].find(rule); if (at) break; n++; }
      cost += optional ? n : 10 ** n - 1;
      if (!optional) worst = Math.max(worst, n);
      if (!at && optional) continue;
      // Nowhere is clear, so the spot that hides the least of the paths.
      const hides = ([x, y]) => solid.reduce((n, pts) => n + pts.filter((p) => near([p], [x, y], { w, h }, 4)).length, free([x, y]) ? 0 : 1000);
      if (!at) {
        let least = Infinity;
        at = [6, 6];
        for (const spot of spots[i]) { const n = hides(spot); if (n < least) [least, at] = [n, spot]; }
      }
      boxes[i] = { x: at[0], y: at[1], w, h };
    }
    return { boxes, cost, good: worst < 2 };
  }

  // Tiles go in the order given. When one ends up in a poor spot, another order may leave it room.
  const orders = items.length < 2 ? [[0]] : items.flatMap((_, a) => items.map((__, b) => [a, b, ...items.keys()].filter((v, n, all) => all.indexOf(v) === n))).filter((o, n, all) => all.findIndex((p) => p.join() === o.join()) === n);
  let best = null;
  for (const order of [[...items.keys()], ...orders]) {
    const got = attempt(order.filter((i) => i < items.length));
    if (!best || got.cost < best.cost) best = got;
    if (best.cost < 9) break; // every number is clear. At most a word was left out.
  }
  return best;
}

/** The largest tiles that have a clear place each. itemsAt(type) gives the items at one of the TILE_TYPEs. */
export function fitTiles(level, itemsAt, room) {
  let best = null;
  for (let n = level; n >= 0; n--) {
    const got = { ...placeAll(itemsAt(TILE_TYPE[n]), room), type: TILE_TYPE[n] };
    if (got.good) return got;
    if (!best || got.cost < best.cost) best = got;
  }
  return best;
}

/** Tiles beside their pins, with a dot and a leader line each. row fixes their places. */
function placeTiles(tiles, pins, paths, { W, H, level, row, quiet, lines }) {
  if (!tiles.length) return { boxes: [], svg: "" };
  const { boxes, type } = row ? { boxes: row, type: TILE_TYPE[level] }
    : fitTiles(level, (t) => tiles.map((tile, i) => ({ ...tileSize(tile, t), pin: pins[i], shot: tile.shot, optional: tile.value === undefined })), { W, H, paths, quiet, lines });
  const { digits, words, flat } = type;

  const leaders = tiles.map((t, i) => {
    if (t.value === undefined) return "";
    const b = boxes[i];
    return `<path class="pin-${t.at}" data-leader="${t.shot ?? 0}" d="M${n1(pins[i].x)} ${n1(pins[i].y)}L${n1(clamp(pins[i].x, b.x + 8, b.x + b.w - 8))} ${n1(clamp(pins[i].y, b.y + 6, b.y + b.h - 6))}" stroke="var(--gd)" stroke-width="2.5"/>`;
  }).join("");
  const dots = tiles.map((t, i) => (t.value === undefined ? "" : `<circle class="pin-${t.at}" cx="${n1(pins[i].x)}" cy="${n1(pins[i].y)}" r="${t.at === "finish" ? 8 : 6}" fill="${t.color ? PATH[t.color] : "#fff"}" stroke="${t.color ? "#fff" : "var(--gd)"}" stroke-width="3"/>`)).join("");
  const cards = tiles.map((t, i) => {
    const b = boxes[i];
    if (!b) return "";
    const ink = t.color ? "#fff" : "var(--ink)";
    const mid = n1(b.w / 2);
    const line = flat && t.value !== undefined;
    return `<g class="pin-${t.at}" data-tile transform="translate(${n1(b.x)} ${n1(b.y)})">`
      + (t.value === undefined ? "" : `<rect y="4" width="${n1(b.w)}" height="${b.h}" rx="4" fill="var(--gd)"/>`)
      + `<rect width="${n1(b.w)}" height="${b.h}" rx="4" fill="${t.color ? PATH[t.color] : "var(--tile)"}"/>`
      + (t.value === undefined ? "" : `<text class="digits" x="${line ? n1(b.w - 9) : mid}" y="${n1(line ? b.h - 8 : digits * 0.98)}" text-anchor="${line ? "end" : "middle"}" font-size="${digits}" fill="${ink}">${esc(t.value)}</text>`)
      + `<text x="${line ? 9 : mid}" y="${n1(b.h - (line ? 12 : 9))}" text-anchor="${line ? "start" : "middle"}" font-size="${words}" fill="${ink}">${esc(t.label)}</text></g>`;
  }).join("");
  return { boxes: boxes.filter(Boolean), svg: `<g class="flight-pins">${leaders}${dots}${cards}</g>` };
}

/** Where a distance can be marked: every 25, 50 or 100 yards. */
const marks = (max) => {
  const step = max > 260 ? 100 : max > 110 ? 50 : 25;
  return Array.from({ length: Math.floor(max / step) }, (_, i) => (i + 1) * step);
};

const shotLines = (shots, traces, width = 7) => shots.map((s, i) => [s, traces[i], i]).reverse().map(([s, pts, i]) => (s.color === "last"
  ? `<path d="${poly(pts)}" fill="none" stroke="var(--gd)" stroke-width="3" stroke-dasharray="7 7" opacity=".7"/>`
  : `<path d="${poly(pts)}" fill="none" stroke="#fff" stroke-width="${width + 4}" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/>`
    + `<path data-shot="${i}" ${i ? "" : "data-path"} d="${poly(pts)}" fill="none" stroke="${PATH[s.color]}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`)).join("");

/** The direction the ball leaves on, yards right for each yard forward. */
export const early = (s) => { const i = Math.max(1, Math.floor(s.x.length * 0.04)); return s.y[i] / s.x[i]; };
const between = ([x1, y1], [x2, y2]) => Array.from({ length: 50 }, (_, i) => [x1 + ((x2 - x1) * i) / 49, y1 + ((y2 - y1) * i) / 49]);

function map(data, W, H) {
  const { shots } = data;
  const level = tileLevel(W, H);
  const top = W < 560 && H > 240 && shots.some((s) => s.color === "blue") ? 104 : 40, // on a phone the tags of two shots go above them
    y0 = H - 30, cx = W / 2;
  const far = Math.max(40, ...shots.map((s) => last(s.x))) * 1.04;
  const wide = Math.max(1, ...shots.map((s) => s.y.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
  // Twice as wide as long, or up to 7 times when that is what it takes to see the ball bend.
  const bend = Math.max(0, ...shots.map((s) => Math.abs(last(s.y) - early(s) * last(s.x))));
  const plain = (y0 - top) / far;
  const wanted = bend < 0.5 ? 2 : clamp(Math.ceil((40 + H * 0.03) / (bend * plain)), 2, 7);
  const kx = Math.min(Math.max(2, Math.min(wanted, Math.floor((W / 2 - 60) / wide / plain))) * plain, (W / 2 - 26) / wide);
  const ky = Math.min((y0 - top) / far, kx); // a shot too wide for the frame shrinks both ways
  const at = (s, i) => [cx + s.y[i] * kx, y0 - s.x[i] * ky];
  const traces = shots.map((s) => trace(s, at));
  const seen = (y0 - 8) / ky; // yards that fit in the frame

  let curve = "";
  const lines = [between([cx, y0], [cx, 22])]; // the dashed lines that tiles stay off
  if (shots.length) {
    const s = shots[0];
    const start = [cx + early(s) * last(s.x) * kx, last(traces[0])[1]];
    if (data.curve) curve = `<path class="pin-curve" d="${poly([...traces[0], start])}Z" fill="var(--pink)" opacity=".85"/>`;
    if (data.curve || (shots.length === 1 && Math.abs(start[0] - cx) > 6)) {
      lines.push(between([cx, y0], start));
      curve += `<path data-line d="M${cx} ${y0}L${n1(start[0])} ${n1(start[1])}" stroke="#fff" stroke-width="3" stroke-dasharray="9 7"/>`;
    }
  }

  const pins = data.tiles.map((t) => {
    const s = shots[t.shot ?? 0];
    const [x, y] = at(s, indexAt[t.at](s));
    const way = last(s.y) < 0 ? -1 : 1;
    return { x, y, sides: t.at === "finish" ? [way, -way] : [-way, way] };
  });
  const tiles = placeTiles(data.tiles, pins, traces, { W, H, level, lines, quiet: shots.flatMap((s, i) => (s.color === "last" ? i : [])) });
  // A word gives way to a tile or a path that would cover it.
  const covered = (x, y, w) => tiles.boxes.some((b) => x < b.x + b.w + 4 && x + w > b.x - 4 && y - 14 < b.y + b.h + 6 && y + 4 > b.y - 2)
    || traces.some((pts) => pts.some(([px, py]) => px > x - 8 && px < x + w + 8 && py > y - 20 && py < y + 8));

  const half = Math.min(FAIRWAY_YD / 2 * kx, W / 2 - 10);
  const fair = [cx - half, cx + half].map(n1);
  const stretch = kx / ky;
  const note = stretch > 1.05 ? `Sideways ${n1(stretch).replace(".0", "")}x wider` : "";
  const note2 = note && W >= 560 ? "Left and right drawn " + (n1(stretch) === "2.0" ? "twice" : `${n1(stretch).replace(".0", "")} times`) + " as wide" : note;
  return svgTag(data, W, H, `<rect width="${W}" height="${H}" rx="6" fill="var(--semi)"/>`
    + `<rect x="${fair[0]}" y="0" width="${n1(2 * half)}" height="${n1(y0 - 34)}" rx="18" fill="var(--fair)"/>`
    + `<rect x="${fair[0]}" y="0" width="${n1(2 * half)}" height="30" fill="var(--fair)"/>`
    + `<rect x="${cx - 26}" y="${y0 - 13}" width="52" height="28" rx="4" fill="var(--grn)"/>`
    + marks(seen).map((d) => {
      const y = y0 - d * ky;
      if (y < 24) return "";
      const label = !covered(10, y + 5, 48);
      const from = label ? Math.max(fair[0], 62) : fair[0]; // the line starts past its own label
      return `<path d="M${from} ${n1(y)}H${fair[1]}" stroke="#fff" stroke-width="2" opacity=".55"/>` + (label ? text(10, y + 5, `${d} yd`, 'font-size="14"') : "");
    }).join("")
    + `<path data-line d="M${cx} ${y0}V22" stroke="var(--gd)" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>`
    + `<path d="M${cx} 24V6l16 6-16 6" fill="var(--gd)" stroke="var(--gd)" stroke-width="2.5" stroke-linejoin="round"/>`
    + (covered(cx + 22, 18, 50) ? "" : text(cx + 22, 18, "Target", 'font-size="14"'))
    + curve + shotLines(shots, traces)
    + `<circle data-ball cx="${cx}" cy="${y0}" r="6" fill="#fff" stroke="var(--gd)" stroke-width="2.5"/>`
    + (note2 && !covered(W - 8 - note2.length * 7.4, H - 10, note2.length * 7.4) ? text(W - 10, H - 10, note2, 'font-size="14" text-anchor="end"') : "")
    + tiles.svg);
}

function side(data, W) {
  const { shots, tiles } = data;
  const level = W >= 560 ? 2 : 1;
  const x0 = 24;
  const sizes = tiles.map((t) => tileSize(t, TILE_TYPE[level]));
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
    + placeTiles(tiles, pins, traces, { W, H, level, row }).svg);
}

/** A small map with a bar for the peak height, both on the scale of data.frame. */
function thumb(data, W, H) {
  const { shots, frame } = data;
  const bar = clamp(W * 0.08, 7, 16);
  const cx = (W + bar + 12) / 2, y0 = H - 11, top = 12;
  const ky = (y0 - top) / frame.far;
  const kx = (W - bar - 12) * 0.4 / frame.wide;
  const at = (s, i) => [cx + s.y[i] * kx, y0 - s.x[i] * ky];
  const traces = shots.map((s) => trace(s, at));
  const [ex, ey] = last(traces[0]);
  const high = (Math.max(...shots[0].z) / frame.high) * (H - 12);
  return svgTag(data, W, H, `<rect width="${W}" height="${H}" fill="var(--fair)"/>`
    + `<rect width="${n1(bar + 10)}" height="${H}" fill="var(--rough)"/><rect x="5" y="${n1(H - 6 - high)}" width="${n1(bar)}" height="${n1(high)}" rx="2" fill="var(--gd)"/>`
    + `<path d="M${n1(cx)} ${y0}V8" stroke="#fff" stroke-width="2.5" stroke-dasharray="6 5"/>`
    + shotLines(shots, traces, W > 150 ? 7 : 5)
    + `<circle cx="${n1(cx)}" cy="${y0}" r="3.5" fill="var(--gd)"/><circle data-ball cx="${n1(ex)}" cy="${n1(ey)}" r="${W > 150 ? 7 : 5}" fill="#fff" stroke="var(--gd)" stroke-width="2.5"/>`);
}

const svgTag = (data, W, H, inner) => `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(data.alt)}">${inner}</svg>`;

export function flightSvg(data, { width = 690, height = 460, view = "map" } = {}) {
  if (!data.alt) throw new Error("flightSvg needs data.alt, the picture in words");
  if (view === "thumb") return thumb(data, Math.round(width), Math.round(height));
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
