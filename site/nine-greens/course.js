// Course files: loads what is played on a day and prepares its holes for drawing.
import { LENGTHS, decodeNine, famousShift } from "./greens.js";
import { LENGTHS as MATCH_LENGTHS } from "./match.js";
import { LADDER, deal, ninesOf } from "./sudden.js";

const loaded = new Map();

export async function loadJson(name) {
  const res = await fetch(new URL(`./data/${name}.json`, import.meta.url));
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  return res.json();
}

/** A nine by its file name. A failed load is forgotten, so the next try asks again. */
function loadNine(name) {
  if (!loaded.has(name)) {
    const nine = loadJson(name).then(decodeNine).then((d) => ({ ...d, holes: d.holes.map(prepare) }));
    nine.catch(() => loaded.delete(name));
    loaded.set(name, nine);
  }
  return loaded.get(name);
}

const PRACTICE_FT = [8, 8, 12];

/** The one green of a famous putt. `row` is its line in famous.json. */
async function famousHole(row) {
  const { holes: [hole] } = await loadNine(`famous-${row.id}`);
  return { ...hole, famous: row };
}

/**
 * What a game plays on a day: { holes, lengths, shift, famous }. `entry` is the day in the calendar, `rows` the famous putts by id.
 * The regular nine ends on the day's famous putt, and on its own 9th when that will not load. `shot` is what a round under way has
 * putted there, { id, ft }: it comes back to the same hole or not at all.
 */
export async function loadGame(mode, entry, rows, shot, over = false) {
  if (mode === "practice") return { holes: (await loadNine("practice")).holes, lengths: PRACTICE_FT, shift: 0, famous: null };
  if (mode === "major") return { holes: (await loadNine(entry.major)).holes, lengths: LENGTHS.major, shift: 0, famous: null };
  const id = shot ? shot.id : entry[mode === "famous" ? "famous" : "ninth"], row = rows.get(id);
  if (mode === "famous") {
    if (!row) throw new Error("no famous putt");
    return { holes: [await famousHole(row)], lengths: [row.ft], shift: 0, famous: row };
  }
  const [nine, last] = await Promise.all([loadNine(entry.regular), row ? famousHole(row).catch(() => null) : null]);
  if (id && shot && !last && !over) throw new Error(`famous-${id}: the round is on it`);
  const ft = last ? row.ft : id && shot ? shot.ft : null;
  return {
    holes: last ? [...nine.holes.slice(0, 8), { ...last, card: nine.holes[8].number }] : nine.holes, lengths: ft === null ? LENGTHS.regular : [...LENGTHS.regular.slice(0, 8), ft],
    shift: ft === null ? 0 : famousShift(ft), famous: last ? row : null,
  };
}

/** A match, as loadRun gives a run. `deal` is what deals its putts from the greens of the day. */
export async function loadMatch(entry, deal) {
  const nines = await Promise.all(ninesOf(entry).map(loadNine)), spots = deal(nines.flatMap((n) => n.holes));
  return { holes: spots.map((s) => s.hole), spots, lengths: MATCH_LENGTHS, shift: 0, famous: null };
}

/** A run of Sudden Death, as loadGame gives a game. `spots` has the ball and the cup of each putt, since they are not the greens' own. */
export async function loadRun(entry, seed) {
  const nines = await Promise.all(ninesOf(entry).map(loadNine)), spots = deal(nines.flatMap((n) => n.holes), seed);
  return { holes: spots.map((s) => s.hole), spots, lengths: LADDER, shift: 0, famous: null };
}

export function inside(points, x, y) {
  let c = false, [x1, y1] = points[points.length - 1];
  for (const [x2, y2] of points) {
    if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) c = !c;
    x1 = x2;
    y1 = y2;
  }
  return c;
}

/** Where an outline crosses a line of latitude, west to east. */
function crossings(points, y) {
  const xs = [];
  let [x1, y1] = points[points.length - 1];
  for (const [x2, y2] of points) {
    if ((y1 > y) !== (y2 > y)) xs.push((x2 - x1) * (y - y1) / (y2 - y1) + x1);
    x1 = x2;
    y1 = y2;
  }
  return xs.sort((a, b) => a - b);
}

/** Cuts each corner once, so a mapped outline reads as a curve. */
function soften(points) {
  const p = points.slice(), [first, last] = [p[0], p[p.length - 1]];
  if (Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.3) p.pop();
  return p.flatMap((a, k) => {
    const b = p[(k + 1) % p.length];
    return [[a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]];
  });
}

const box = (p) => {
  const xs = p.map((v) => v[0]), ys = p.map((v) => v[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

// The order shapes lie on each other, lowest first.
const ORDER = ["wood", "fairway", "tee", "water", "bunker", "green"];

function prepare(h) {
  const shapes = h.feat.map(([kind, ...steps]) => {
    let x = 0, y = 0;
    const points = [];
    for (let k = 0; k < steps.length; k += 2) points.push([(x += steps[k]) / 10, (y += steps[k + 1]) / 10]);
    const outline = soften(points);
    return { kind, points, outline, box: box(outline) };
  }).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  const outline = soften(h.green);
  const hole = {
    number: h.number, course: h.course, par: h.par, yards: h.yards, line: h.line, putts: h.putts, green: h.green, outline, shapes,
    x0: h.x0, y0: h.y0, step: h.step, nx: h.nx, ny: h.ny, z_mm: Int32Array.from(h.z_mm),
    reach: Math.max(...h.green.map((p) => Math.hypot(...p))),
  };
  let cover, trees;
  return {
    ...hole,
    get cover() { return (cover ??= coverOf(hole)); },
    get trees() { return (trees ??= treesOf(hole)); },
  };
}

/** The part of a shape inside a square. */
export function cutTo(points, x0, y0, x1, y1) {
  let p = points;
  for (const [axis, wall, side] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) {
    const out = [];
    let a = p[p.length - 1];
    for (const b of p) {
      const da = (a?.[axis] - wall) * side, db = (b[axis] - wall) * side;
      if ((da >= 0) !== (db >= 0)) out.push([a[0] + (b[0] - a[0]) * da / (da - db), a[1] + (b[1] - a[1]) * da / (da - db)]);
      if (db >= 0) out.push(b);
      a = b;
    }
    p = out;
  }
  return p;
}

/**
 * What lies on each square of the survey grid. `layers` are the shapes near the green, with the green last.
 * `on[cell]` lists the shapes to draw there, lowest first: [layer] where it covers the square, [layer, points] for a part.
 */
function coverOf({ shapes, outline, x0, y0, step, nx, ny }) {
  const x1 = x0 + (nx - 1) * step, y1 = y0 + (ny - 1) * step;
  // The map holds this green too. Its own outline stands in for it.
  const own = (s) => s.kind === "green" && inside(outline, (s.box[0] + s.box[2]) / 2, (s.box[1] + s.box[3]) / 2);
  const layers = shapes.filter((s) => s.kind !== "wood" && !own(s) && s.box[0] < x1 && s.box[2] > x0 && s.box[1] < y1 && s.box[3] > y0);
  layers.push({ kind: "putting", outline, box: box(outline) });
  const wide = nx - 1, on = new Array(wide * (ny - 1)), over = 0.012; // a hair past the square, so no seam shows
  layers.forEach((layer, id) => {
    const [bx0, by0, bx1, by1] = layer.box, crossed = new Set(), at = (v, from) => Math.floor((v - from) / step);
    // The squares the outline runs through hold a part of the shape. Between them it covers whole squares.
    layer.outline.forEach((a, k) => {
      const b = layer.outline[(k + 1) % layer.outline.length], parts = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (step / 4)) || 1;
      for (let n = 0; n < parts; n++) crossed.add(`${at(a[0] + (b[0] - a[0]) * n / parts, x0)},${at(a[1] + (b[1] - a[1]) * n / parts, y0)}`);
    });
    const i0 = Math.max(0, at(bx0, x0)), i1 = Math.min(wide - 1, at(bx1, x0));
    for (let j = Math.max(0, at(by0, y0)); j <= Math.min(ny - 2, at(by1, y0)); j++) {
      const xs = crossings(layer.outline, y0 + (j + 0.5) * step), y = y0 + j * step;
      let band = null; // the outline near this row, cut once
      for (let i = i0; i <= i1; i++) {
        const x = x0 + i * step, cell = j * wide + i;
        if (crossed.has(`${i},${j}`)) {
          band ??= cutTo(layer.outline, bx0 - 1, y - over, bx1 + 1, y + step + over);
          const part = cutTo(band, x - over, y - over, x + step + over, y + step + over);
          if (part.length > 2) (on[cell] ??= []).push([id, part]);
        } else if (xs.filter((v) => v < x + step / 2).length % 2) on[cell] = [[id]]; // it hides what lies under it
      }
    }
  });
  return { layers, on };
}

/** Trees in the mapped woods within 150 m, the same ones each time. */
function treesOf({ shapes, number, reach }) {
  let seed = number * 977;
  const next = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const out = [], far = 150;
  for (const { kind, points, box: [ax, ay, bx, by] } of shapes) {
    if (kind !== "wood") continue;
    for (let x = Math.max(-far, ax); x < Math.min(far, bx); x += 7) for (let y = Math.max(-far, ay); y < Math.min(far, by); y += 7) {
      const u = x + next() * 6, v = y + next() * 6, tall = 6 + next() * 6, shade = Math.floor(next() * 3);
      if (Math.hypot(u, v) > reach + 6 && inside(points, u, v)) out.push({ x: u, y: v, tall, shade });
    }
  }
  return out;
}
