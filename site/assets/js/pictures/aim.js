/*
 * A green or a landing area from above, with the trouble around it, the reader's shots and the aim point.
 * The reader can drag the aim, tap a new spot, or move it with the arrow keys.
 * ES module, no dependencies. It knows nothing about any one tool. Its look is in assets/css/aim.css.
 *
 *   drawAim(el, data, { onAim })     draws into el (a <div class="picture is-aim">) and redraws when el changes
 *                                    size. It fills the height that CSS gives el. Returns update(data).
 *                                    onAim([x, y], done) runs while the aim moves. done is false during a drag.
 *                                    Without onAim the picture does not move.
 *   aimSvg(data, { width, height })  the same picture as an SVG string. Works in node.
 *   shotPattern(count, spread)       shots around an aim at [0, 0] as [x, y] pairs, the same ones every time.
 *                                    spread = { side, deep, mishit: { share, short } }: one standard deviation
 *                                    each way, and the share of shots that come up that much shorter.
 *
 * Every place is [x, y] in yards. x is right of a line you pick and y is away from the golfer, so up.
 *
 *   data = {
 *     alt: "A green from above ...",      what the picture says, in words. Required.
 *     view: { left, right, front, back }, the yards that have to show. The picture adds room on the sides.
 *     limits: { x: [lo, hi], y: [lo, hi] },  where the aim may go
 *     shapes: [{ kind, points, round,     kind: "green", "water", "sand", "bank", "fairway" or
 *                                        "trees", "bridge" or "flowers". Drawn in order. Flowers grow along
 *                                        the line in points, on its left side. A bank takes fall, the way it
 *                                        runs down, in degrees from straight toward the golfer to the right.
 *                oval: [x, y, w, d],      points is a polygon, round cuts its corners by that many yards. Or an oval.
 *                label, labelAt, turn }], optional words, at the middle of what shows of the shape, or at labelAt
 *                                         and turned by that many degrees
 *     pin: [x, y],
 *     pins: [[x, y]],                     optional: other pins, drawn small
 *     shots: [[x, y, bad]],               where shots land. bad draws a dark dot.
 *     best: [x, y],                       optional: the best aim, a white ring when it is not where the aim is
 *     aim: [x, y],                        the red target
 *     tags: { best, aim },                each { value, label } or { label }, short
 *     handle: "Your aim, 9 yards left",   the aim in words, for a screen reader
 *     shade: { xs, ys, rows },            optional: a grid of costs. Darker costs more.
 *     scale: { yards: 10, label: "10 yd" },
 *     foot: "Tee",                        words at the bottom, with an arrow toward the golfer
 *   }
 */

const FILL = { green: "var(--grn)", water: "var(--water)", sand: "var(--sand)", bank: "#a3d199", fairway: "var(--fair)", trees: "#8fbf95", flowers: "var(--pink)", bridge: "var(--tile)" };
const EDGE = { water: "#5fa6c4", sand: "#c9b37f", bridge: "var(--gd)" };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const n = (v) => v.toFixed(1);

// ---------------------------------------------------------------- shots

const EDGE = 7; // px. A dot closer to the frame than this would be cut in half, so it is left out.

// The normal curve read backwards: the share of shots to the left of a spot, to the spot (Acklam).
function normal(p) {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  if (p < 0.02425 || p > 0.97575) {
    const q = Math.sqrt(-2 * Math.log(Math.min(p, 1 - p)));
    const z = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    return p < 0.5 ? z : -z;
  }
  const q = p - 0.5, r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

export function shotPattern(count, { side, deep, mishit = { share: 0, short: 0 } }) {
  const short = Math.round(count * mishit.share);
  const spread = (many, down) => Array.from({ length: many }, (_, i) => {
    // Evenly spaced shares on one axis and a golden-ratio step on the other leave no clumps.
    const [u, v] = [(i + 0.5) / many, (0.5 + (i + 1) * 0.6180339887498949) % 1];
    return [normal(v) * side, normal(u) * deep - down];
  });
  return [...spread(count - short, 0), ...spread(short, mishit.short)];
}

// ---------------------------------------------------------------- the drawing

function frame({ view }, W, H) {
  const edge = 15; // room for the target at the end of its range
  const s = Math.min((W - 2 * edge) / (view.left + view.right), (H - 2 * edge) / (view.front + view.back));
  const midX = (view.right - view.left) / 2;
  return { W, H, s, x: (yd) => W / 2 + (yd - midX) * s, y: (yd) => edge + (view.back - yd) * s, back: (px, py) => [(px - W / 2) / s + midX, view.back - (py - edge) / s] };
}

// A polygon with its real corners cut round. Points along a straight edge are not corners.
function outline(points, round, f) {
  if (!round) return `M${points.map((p) => `${n(f.x(p[0]))} ${n(f.y(p[1]))}`).join("L")}Z`;
  const turn = (a, b, c) => Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) / (Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]) || 1);
  const at = (k, list) => list[(k + list.length) % list.length];
  const corners = points.filter((p, i) => turn(at(i - 1, points), p, at(i + 1, points)) > 0.08);
  const put = (p) => `${n(f.x(p[0]))} ${n(f.y(p[1]))}`;
  return corners.map((p, i) => {
    const toward = (q) => { const far = Math.hypot(q[0] - p[0], q[1] - p[1]), t = Math.min(round, far * 0.48) / far; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
    return `${i ? "L" : "M"}${put(toward(at(i - 1, corners)))}Q${put(p)} ${put(toward(at(i + 1, corners)))}`;
  }).join("") + "Z";
}

// Bushes in two rows along a line, the same ones every time.
function flowersSvg({ points: [[x0, y0], [x1, y1]] }, f) {
  const long = Math.hypot(x1 - x0, y1 - y0), [ux, uy] = [(x1 - x0) / long, (y1 - y0) / long];
  const out = [];
  for (const row of [1, 0]) for (let i = 0; i * 3 < long; i++) {
    const [along, away, r] = [i * 3 + row * 1.4 + (i % 3) * 0.4, 1.6 + row * 2.2 + (i % 2) * 0.5, 1.6 + ((i * 7 + row * 3) % 5) * 0.14];
    const [x, y] = [f.x(x0 + ux * along - uy * away), f.y(y0 + uy * along + ux * away)];
    if (x > -20 && x < f.W + 20 && y > -20 && y < f.H + 20) out.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * f.s)}" fill="${["#efc9d2", "#f3dde1", "#e6b9c5"][(i * 5 + row) % 3]}"/>`);
  }
  return out.join("");
}

function shapeSvg(z, f) {
  if (z.kind === "flowers") return flowersSvg(z, f);
  const paint = `fill="${FILL[z.kind]}"${EDGE[z.kind] ? ` stroke="${EDGE[z.kind]}" stroke-width="2"` : ""}`;
  const path = z.oval
    ? (extra) => `<ellipse cx="${n(f.x(z.oval[0]))}" cy="${n(f.y(z.oval[1]))}" rx="${n(z.oval[2] / 2 * f.s)}" ry="${n(z.oval[3] / 2 * f.s)}" ${extra}/>`
    : (extra) => `<path d="${outline(z.points, z.round ?? 0, f)}" ${extra}/>`;
  if (z.kind === "bank") {
    // Short strokes down the slope say it is steep.
    const id = "dd-aim-slope";
    return `<pattern id="${id}" width="9" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(${-(z.fall ?? 0)})"><path d="M2 2V9M6.5 9V16" stroke="var(--g)" stroke-opacity=".34" stroke-width="1.4"/></pattern>` + path(paint) + path(`fill="url(#${id})"`);
  }
  if (z.kind !== "green") return path(paint);
  const collar = (yd, color) => path(`fill="${color}" stroke="${color}" stroke-width="${n(2 * yd * f.s)}" stroke-linejoin="round"`);
  return collar(2.2, "var(--fair)").replace(/^<(\w+)/, '<$1 class="collar"') + path(`class="surface" ${paint}`);
}

// Room for the words of a shape: the middle of the part that shows.
function labelSpot(z, f, size, dots) {
  const w = z.label.length * size * 0.56 + 6;
  let [cx, cy] = [0, 0], turn = 0;
  if (z.labelAt) [cx, cy, turn] = [f.x(z.labelAt[0]), f.y(z.labelAt[1]), z.turn ?? 0];
  else {
    const [xs, ys] = [z.points.map((p) => clamp(f.x(p[0]), 0, f.W)), z.points.map((p) => clamp(f.y(p[1]), 0, f.H))];
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    if (Math.min(x1 - x0, y1 - y0) < size + 4 || Math.max(x1 - x0, y1 - y0) < w) return null;
    turn = x1 - x0 < w ? -90 : 0;
    // Along the longer way, the first of these places with the fewest dots under the words.
    const upright = y1 - y0 > x1 - x0;
    const reach = (turn || !upright ? w : size + 6) / 2 + 4;
    const spots = (upright ? [0.24, 0.12, 0.36, 0.5, 0.62] : [0.5, 0.3, 0.7, 0.15, 0.85]).map((k) => (upright
      ? [(x0 + x1) / 2, clamp(y0 + (y1 - y0) * k, y0 + reach, y1 - reach)] : [clamp(x0 + (x1 - x0) * k, x0 + reach, x1 - reach), (y0 + y1) / 2]));
    const [hw, hh] = turn ? [size / 2 + 6, w / 2 + 3] : [w / 2 + 3, size / 2 + 6];
    const under = spots.map(([x, y]) => dots.filter((d) => Math.abs(d[0] - x) < hw && Math.abs(d[1] - y) < hh).length);
    [cx, cy] = spots[under.indexOf(Math.min(...under))];
  }
  const [cos, sin] = [Math.abs(Math.cos(turn * Math.PI / 180)), Math.abs(Math.sin(turn * Math.PI / 180))];
  const [bw, bh] = [w * cos + (size + 6) * sin, w * sin + (size + 6) * cos];
  return { cx, cy, turn, box: { x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh } };
}

const apart = (a, b, air) => a.x > b.x + b.w + air || a.x + a.w + air < b.x || a.y > b.y + b.h + air || a.y + a.h + air < b.y;

// Points every few pixels along the edge of a shape, the ones that show.
function edgeOf(z, f) {
  const corners = z.oval ? Array.from({ length: 90 }, (_, i) => [z.oval[0] + (z.oval[2] / 2) * Math.cos(i * Math.PI / 45), z.oval[1] + (z.oval[3] / 2) * Math.sin(i * Math.PI / 45)]) : z.points;
  const px = corners.map(([x, y]) => [f.x(x), f.y(y)]);
  const out = [];
  px.forEach((a, i) => {
    const b = px[(i + 1) % px.length];
    const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5));
    for (let k = 0; k < steps; k++) { const p = [a[0] + (b[0] - a[0]) * k / steps, a[1] + (b[1] - a[1]) * k / steps]; if (p[0] > -20 && p[0] < f.W + 20 && p[1] > -20 && p[1] < f.H + 20) out.push(p); }
  });
  return out;
}
const covers = (b, air) => ([x, y]) => x > b.x - air && x < b.x + b.w + air && y > b.y - air && y < b.y + b.h + 4 + air;
const holds = (points, [x, y]) => points.reduce((odd, [ax, ay], i) => { const [bx, by] = points[(i + 1) % points.length]; return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd; }, false);

/*
 * Puts each tag at the nearest spot in the open: off the green, the dots, the flags, the markers, the words and
 * each other. When a picture is too full, it gives up on the edges of the trouble first, then on the dots.
 * last holds the spots of the drawing before this one, so a tag stays put while the reader drags.
 */
function placeTags(tags, { blocks, dots, green, collar, edges, flag }, f, last) {
  const taken = [...blocks];
  let crowded = 0; // how many tags had to settle for less than clear ground
  const place = (t) => {
    const was = last[t.key];
    const near = (step) => {
      const spots = [];
      for (let x = 6; x + t.w <= f.W - 6; x += step) for (let y = 6; y + t.h + 4 <= f.H - 6; y += step) {
        const b = { x, y, w: t.w, h: t.h };
        const reach = Math.hypot(t.x - clamp(t.x, x, x + t.w), t.y - clamp(t.y, y, y + t.h));
        const side = Math.sign(x + t.w / 2 - t.x) === t.away ? 0 : 12;
        // A phone may cut the picture off below the target, so a tag goes under it last.
        spots.push({ b, cost: reach + side + Math.abs(y + t.h / 2 - t.y) * 0.15 + (y > t.y ? 60 : 0) + (was ? Math.hypot(was.x - x, was.y - y) * 0.6 : 0) });
      }
      return spots.sort((a, b) => a.cost - b.cost);
    };
    const crosses = (b, box) => { const [ex, ey] = [clamp(t.x, b.x, b.x + b.w), clamp(t.y, b.y, b.y + b.h)]; for (let k = 4; k <= 12; k++) if (covers(box, 1)([t.x + (ex - t.x) * k / 12, t.y + (ey - t.y) * k / 12])) return true; return false; };
    const open = (b) => taken.every((o) => apart(b, o, 6)) && !green.some(covers(b, collar)) && !holds(green, [b.x + b.w / 2, b.y + b.h / 2]) && !crosses(b, flag) && taken.slice(blocks.length).every((o) => !crosses(b, o));
    const clear = (b, air = 6) => !dots.some(covers(b, air));
    const calm = (b) => !edges.some(covers(b, 2));
    const wide = near(7);
    let good = wide.find(({ b }) => open(b) && clear(b) && calm(b)) ?? wide.find(({ b }) => open(b) && clear(b));
    if (!good) good = near(3).find(({ b }) => open(b) && clear(b, 3.7));
    if (!good) crowded++;
    const spot = good ?? wide.find(({ b }) => open(b)) ?? wide[0];
    taken.push(spot.b);
    return spot.b;
  };
  let boxes = tags.map(place);
  if (crowded && tags.length > 1) { // the other tag may leave more room when it goes first
    const first = crowded;
    [crowded, taken.length] = [0, blocks.length];
    const turned = [...tags].reverse().map(place).reverse();
    if (crowded < first) boxes = turned;
  }
  tags.forEach((t, i) => { last[t.key] = boxes[i]; });
  return boxes;
}

function shadeSvg({ xs, ys, rows }, f) {
  if (typeof document === "undefined") return "";
  const low = Math.min(...rows.flat());
  const canvas = Object.assign(document.createElement("canvas"), { width: xs.length, height: ys.length });
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(xs.length, ys.length);
  rows.forEach((row, j) => row.forEach((v, i) => img.data.set([7, 58, 40, 255 * 0.62 * clamp((v - low - 0.03) / 0.5, 0, 1)], ((ys.length - 1 - j) * xs.length + i) * 4)));
  ctx.putImageData(img, 0, 0);
  const [dx, dy] = [xs[1] - xs[0], ys[1] - ys[0]];
  return `<image class="shade" href="${canvas.toDataURL()}" preserveAspectRatio="none" x="${n(f.x(xs[0] - dx / 2))}" y="${n(f.y(ys.at(-1) + dy / 2))}" width="${n(dx * xs.length * f.s)}" height="${n(dy * ys.length * f.s)}"/>`;
}

export function aimSvg(data, { width = 690, height = 440, last = {} } = {}) {
  if (!data.alt) throw new Error("aimSvg needs data.alt, the picture in words");
  const f = frame(data, width, height);
  const big = width >= 560 && height >= 360;
  const [words, digits] = big ? [16, 38] : [14, 30];
  const at = ([x, y]) => [f.x(x), f.y(y)];
  const [px, py] = at(data.pin);
  const [ax, ay] = at(data.aim);
  const apartAims = data.best && Math.hypot(data.best[0] - data.aim[0], data.best[1] - data.aim[1]) > 0.05;
  // The flag stands behind the markers. Its pole grows, or its pennant turns, until the two are apart.
  const marked = [[ax, ay, 15], ...(apartAims ? [[...at(data.best), 13]] : [])];
  const cloth = big ? 44 : 36, pennant = cloth * 0.48;
  const free = (tall, dir) => marked.every(([x, y, r]) => apart({ x: dir > 0 ? px : px - pennant, y: py - tall, w: pennant, h: cloth * 0.36 }, { x: x - r, y: y - r, w: 2 * r, h: 2 * r }, 1));
  let [pole, left] = [cloth, false];
  search: for (let tall = cloth; tall < cloth + 90; tall += 3) for (const dir of [1, -1]) if (free(tall, dir)) { [pole, left] = [tall, dir < 0]; break search; }

  const seen = data.shots.map(at).filter(([x, y]) => x > EDGE && x < width - EDGE && y > EDGE && y < height - EDGE);
  const labels = data.shapes.filter((z) => z.label).map((z) => ({ z, spot: labelSpot(z, f, words, seen) })).filter((l) => l.spot);
  const marks = marked.map(([x, y, r]) => ({ x: x - r, y: y - r, w: 2 * r, h: 2 * r }));
  const flag = { x: px - (left ? pennant + 3 : 5), y: py - pole - 2, w: pennant + 8, h: pole + 8 };
  const outlines = data.shapes.filter((z) => z.kind !== "flowers").map((z) => ({ kind: z.kind, points: edgeOf(z, f) }));
  const edges = outlines.filter((o) => ["water", "sand"].includes(o.kind)).flatMap((o) => o.points);
  const green = outlines.filter((o) => o.kind === "green").flatMap((o) => o.points);
  // The nearest place to a bottom corner where a small plate crosses no edge and covers no dot.
  const plateAt = (w, h, fromLeft, other) => {
    let best = null;
    for (let k = 0; k * 6 + w < width - 12; k++) {
      const b = { x: fromLeft ? 6 + k * 6 : width - 6 - w - k * 6, y: height - 6 - h, w, h };
      const cost = k * 6 + (edges.some(covers(b, 2)) || green.some(covers(b, 2)) ? 900 : 0) + seen.filter(covers(b, 4)).length * 150 + (other && !apart(b, other, 6) ? 5000 : 0);
      if (!best || cost < best.cost) best = { cost, b };
    }
    return best.b;
  };
  const scaleBar = data.scale && { w: Math.max(data.scale.yards * f.s, data.scale.label.length * words * 0.56) };
  const corner = scaleBar ? [plateAt(scaleBar.w + 16, 34, false)] : [];
  const foot = data.foot ? [plateAt(data.foot.length * words * 0.56 + 34, 28, true, corner[0])] : [];
  const plate = (b) => `<rect class="plate" x="${n(b.x)}" y="${n(b.y)}" width="${n(b.w)}" height="${n(b.h)}" rx="4" fill="var(--rough)" fill-opacity=".88"/>`; // under words that may cross an edge

  const wanted = [["aim", data.aim], ["best", apartAims && data.best]].filter(([k, spot]) => spot && data.tags?.[k]).map(([k, spot]) => {
    const t = data.tags[k];
    const [x, y] = at(spot);
    const w = Math.max(String(t.label).length * words * 0.56, t.value ? String(t.value).length * digits * 0.385 : 0) + (big ? 20 : 12);
    return { ...t, key: k, x, y, w, h: t.value ? digits + words + 14 : words + (big ? 14 : 12), away: Math.sign(x - px) || -1 };
  });
  const small = (data.pins ?? []).map(at).map(([x, y]) => ({ x: x - 4, y: y - pole * 0.6 - 2, w: 22, h: pole * 0.6 + 6 }));
  const boxes = placeTags(wanted, { blocks: [flag, ...small, ...marks, ...labels.map((l) => l.spot.box), ...corner, ...foot], dots: seen, green, collar: 2.2 * f.s + 2, edges, flag }, f, last);
  const tags = wanted.map((t, i) => {
    const b = boxes[i];
    const [ex, ey] = [clamp(t.x, b.x, b.x + b.w), clamp(t.y, b.y, b.y + b.h)];
    return [`<path d="M${n(t.x)} ${n(t.y)}L${n(ex)} ${n(ey)}" stroke="var(--gd)" stroke-width="2.5"/>`,
      `<g class="tag" transform="translate(${n(b.x)} ${n(b.y)})"><rect y="4" width="${n(b.w)}" height="${n(b.h)}" rx="4" fill="var(--gd)"/><rect width="${n(b.w)}" height="${n(b.h)}" rx="4" fill="var(--tile)"/>` +
      (t.value ? `<text class="digits" x="${n(b.w / 2)}" y="${n(digits * 0.95)}" text-anchor="middle" font-size="${digits}" fill="var(--ink)">${esc(t.value)}</text>` : "") +
      `<text x="${n(b.w / 2)}" y="${n(b.h - (big ? 9 : 8))}" text-anchor="middle" font-size="${words}" fill="var(--ink)">${esc(t.label)}</text></g>`];
  });

  const flagSvg = ([x, y], tall, cls, dir = 1, size = tall) => `<g${cls}><ellipse cx="${n(x)}" cy="${n(y)}" rx="4.5" ry="3" fill="var(--gd)"/><path d="M${n(x)} ${n(y)}v-${tall}" stroke="var(--gd)" stroke-width="3"/><path class="pennant" d="M${n(x + dir)} ${n(y - tall)}l${n(size * 0.48 * dir)} ${n(size * 0.17)} ${n(-size * 0.48 * dir)} ${n(size * 0.18)}z" fill="var(--gd)"/></g>`;
  const dots = data.shots.map(([x, y, bad]) => [...at([x, y]), bad]).filter(([x, y]) => x > EDGE && x < width - EDGE && y > EDGE && y < height - EDGE)
    .map(([x, y, bad]) => `<circle cx="${n(x)}" cy="${n(y)}" r="${big ? 3.6 : 3}" ${bad ? 'fill="var(--ink)" stroke="#fff" stroke-width="1"' : 'fill="#fff" stroke="var(--gd)" stroke-width="1.2"'}/>`).join("");

  return `<svg viewBox="0 0 ${n(width)} ${n(height)}" width="${n(width)}" height="${n(height)}" role="img" aria-label="${esc(data.alt)}"><clipPath id="dd-aim-frame"><rect width="${n(width)}" height="${n(height)}" rx="6"/></clipPath><g clip-path="url(#dd-aim-frame)">` +
    `<rect width="${n(width)}" height="${n(height)}" fill="var(--semi)"/>` +
    data.shapes.map((z) => shapeSvg(z, f)).join("") + (data.shade ? shadeSvg(data.shade, f) : "") +
    `<g class="shots">${dots}</g>` +
    labels.map(({ z, spot }) => `<text class="name" x="${n(spot.cx)}" y="${n(spot.cy + words * 0.35)}" text-anchor="middle" font-size="${words}" fill="var(--gd)" stroke="${FILL[z.kind]}" stroke-width="5" stroke-linejoin="round" paint-order="stroke"${spot.turn ? ` transform="rotate(${spot.turn} ${n(spot.cx)} ${n(spot.cy)})"` : ""}>${esc(z.label)}</text>`).join("") +
    (data.foot ? `${plate(foot[0])}<path d="M${n(foot[0].x + 12)} ${n(foot[0].y + 8)}v13m-5-5l5 6 5-6" fill="none" stroke="var(--gd)" stroke-width="2.5"/><text x="${n(foot[0].x + 24)}" y="${n(foot[0].y + 20)}" font-size="${words}" fill="var(--gd)">${esc(data.foot)}</text>` : "") +
    (scaleBar ? `${plate(corner[0])}<path d="M${n(corner[0].x + (corner[0].w - data.scale.yards * f.s) / 2)} ${n(corner[0].y + 28)}h${n(data.scale.yards * f.s)}" stroke="var(--gd)" stroke-width="3"/><text x="${n(corner[0].x + corner[0].w / 2)}" y="${n(corner[0].y + 20)}" text-anchor="middle" font-size="${words}" fill="var(--gd)">${esc(data.scale.label)}</text>` : "") +
    (data.pins ?? []).map((p) => flagSvg(at(p), pole * 0.6, ' opacity=".55"')).join("") +
    tags.map((t) => t[0]).join("") +
    flagSvg([px, py], pole, ' class="flag"', left ? -1 : 1, cloth) +
    (apartAims ? (([x, y]) => `<circle class="best" cx="${n(x)}" cy="${n(y)}" r="9" fill="var(--grn)" stroke="var(--gd)" stroke-width="7"/><circle cx="${n(x)}" cy="${n(y)}" r="9" fill="none" stroke="#fff" stroke-width="3.5"/>`)(at(data.best)) : "") +
    `<g class="target" transform="translate(${n(ax)} ${n(ay)})"><circle r="14" fill="#fff"/><circle r="11.5" fill="var(--red)"/><path d="M-6 0H6M0-6V6" stroke="#fff" stroke-width="2.5"/></g>` +
    `<g class="tags">${tags.map((t) => t[1]).join("")}</g></g></svg>`;
}

// ---------------------------------------------------------------- on the page

export function drawAim(el, data, { onAim } = {}) {
  const art = document.createElement("div");
  art.className = "aim-art";
  el.replaceChildren(art);
  let size = "", f;
  const last = {};
  const handle = onAim && Object.assign(document.createElement("button"), { type: "button", className: "aim-handle needs-js" });
  if (handle) el.append(handle);

  const draw = () => {
    const [W, H] = [el.clientWidth, el.clientHeight];
    size = `${W}x${H}`;
    if (!W || !H) return;
    f = frame(data, W, H);
    art.innerHTML = aimSvg(data, { width: W, height: H, last });
    if (!handle) return;
    handle.style.left = `${n(f.x(data.aim[0]))}px`;
    handle.style.top = `${n(f.y(data.aim[1]))}px`;
    handle.setAttribute("aria-label", `${data.handle}. Use the arrow keys to move it a yard, or hold Shift for five.`);
  };
  new ResizeObserver(() => { if (`${el.clientWidth}x${el.clientHeight}` !== size) draw(); }).observe(el);
  draw();

  if (handle) {
    const inside = ([x, y]) => [clamp(x, ...data.limits.x), clamp(y, ...data.limits.y)].map((v) => Math.round(v * 10) / 10);
    let grip = [0, 0]; // from the middle of the target to the finger, so a tap on it moves nothing
    const spot = (e) => { const r = el.getBoundingClientRect(); return inside(f.back(e.clientX - r.left - grip[0], e.clientY - r.top - grip[1])); };
    let dragging = false, moved = false, waiting = null;
    handle.addEventListener("pointerdown", (e) => {
      const r = handle.getBoundingClientRect();
      grip = [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2];
      [dragging, moved] = [true, false];
      handle.setPointerCapture(e.pointerId);
      el.classList.add("is-dragging");
    });
    handle.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      // One redraw a frame, however fast the pointer moves.
      if (!waiting) requestAnimationFrame(() => { const at = waiting; waiting = null; if (at && dragging) onAim(at, false); });
      waiting = spot(e);
      moved = true;
    });
    const drop = (e) => {
      if (!dragging) return;
      dragging = false;
      waiting = null;
      el.classList.remove("is-dragging");
      if (moved) onAim(e.type === "pointerup" ? spot(e) : data.aim, true);
      grip = [0, 0];
    };
    handle.addEventListener("pointerup", drop);
    handle.addEventListener("pointercancel", drop);
    art.addEventListener("click", (e) => onAim(spot(e), true));
    handle.addEventListener("keydown", (e) => {
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
      if (!way) return;
      e.preventDefault();
      const step = e.shiftKey ? 5 : 1;
      onAim(inside([data.aim[0] + way[0] * step, data.aim[1] + way[1] * step]), true);
    });
  }
  return (next) => { data = next; draw(); };
}
