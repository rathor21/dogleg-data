/*
 * The tee shot model: what a par 4 costs a golfer at each driving distance. No DOM.
 *
 *   const model = createTeeShot(data)     data is the "tool-data" JSON in tool.html. analysis/002-tee-shot-distance
 *                                         writes it, and build_outputs.py there explains each table.
 *   model.golfer(h)                       the tables for a handicap from 0 to 30. The study covers 0, 5, 10 ... 30.
 *                                         A handicap between two of those sits on the straight line between them.
 *   model.driver(g, hole, width)          { curve, benchmark, need, always, never } for that golfer on that hole.
 *                                         need is the shortest drive within data.margin strokes of the benchmark.
 *   model.score(g, club, hole, distance, width)   expected score with that club hit that far
 *   model.lies(g, club, width)            { fairway, rough, trouble } as shares of 1, bad mishits included
 *   model.extraOut(strokes)               how many driver holes for each extra ball out of bounds that cancel a lead
 *
 * Distances are in yards. tests/parity.mjs checks every input against the code this file replaced.
 */

// Standard normal CDF, Abramowitz and Stegun 7.1.26. Off by 1.5e-7 at most.
function erf(x) {
  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x);
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const t = 1 / (1 + p * x);
  return sign * (1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x));
}
const Phi = (z) => 0.5 * (1 + erf(z / Math.SQRT2));

// Straight line between two numbers, or between two tables of the same shape.
function blend(a, b, t) {
  if (typeof a === "number") return a + t * (b - a);
  if (Array.isArray(a)) return a.map((v, i) => blend(v, b[i], t));
  return Object.fromEntries(Object.keys(a).map((k) => [k, blend(a[k], b[k], t)]));
}

export function createTeeShot(data) {
  const { drives, holes, geometry: geo, clubs, margin } = data;
  const STUDIED = Object.keys(data.tiers).map(Number).sort((a, b) => a - b);
  const TABLES = ["benchmark", "base", "gap", "tc_pl", "tc_hz", "sd_lat", "mishit"];
  const [near, far] = [drives[0], drives.at(-1)];
  const row = (hole) => {
    const i = holes.indexOf(hole);
    if (i < 0) throw new Error(`no hole of ${hole} yards in the tables`);
    return i;
  };

  const known = new Map();
  function golfer(h) {
    if (!known.has(h)) {
      const i = Math.max(1, STUDIED.findIndex((s) => s >= h));
      const [lo, hi] = [STUDIED[i - 1], STUDIED[i]];
      const at = (key, s) => data[key][String(s)];
      const t = (h - lo) / (hi - lo);
      known.set(h, Object.fromEntries(TABLES.map((key) => [key, t === 0 || t === 1 ? at(key, t ? hi : lo) : blend(at(key, lo), at(key, hi), t)])));
    }
    return known.get(h);
  }

  // A fairway under the reference width has more trouble beside it, so more of the misses cost a full penalty.
  const hazardShare = (width) => (width >= geo.hazard_ref_width ? 0
    : Math.min(1, (geo.hazard_ref_width - width) / (geo.hazard_ref_width - geo.hazard_floor_width)));
  const troubleCost = (g, width) => { const s = hazardShare(width); return (1 - s) * g.tc_pl + s * g.tc_hz; };

  function odds(sd, width) {
    const half = width / 2;
    const edge = half + geo.rough_band * Math.min(width / geo.hazard_ref_width, 1);
    return { fairway: Phi(half / sd) - Phi(-half / sd), trouble: 2 * (1 - Phi(edge / sd)) };
  }

  function driver(g, hole, width) {
    const i = row(hole);
    const cost = troubleCost(g, width), p = odds(g.sd_lat.driver, width);
    const curve = g.base.driver[i].map((b, k) => b + p.fairway * g.gap.driver[i][k] + p.trouble * cost);
    const benchmark = g.benchmark[i];
    const limit = benchmark + margin;
    const first = curve.findIndex((v) => v <= limit);
    const always = curve.every((v) => v <= limit);
    let need = null;
    if (first === 0 && !always) need = near;
    if (first > 0) {
      const [x0, x1, y0, y1] = [drives[first - 1], drives[first], curve[first - 1], curve[first]];
      need = y0 === y1 ? x1 : x0 + (y0 - limit) * (x1 - x0) / (y0 - y1);
    }
    return { curve, benchmark, need, always, never: first < 0 };
  }

  // The tables run on driver distance, so a shorter club is read at the drive that goes with it.
  function score(g, club, hole, distance, width) {
    const i = row(hole);
    const x = Math.max(near, Math.min(far, distance / clubs[club].dist_ratio));
    const cost = troubleCost(g, width), p = odds(g.sd_lat[club], width);
    let k = 0;
    while (drives[k + 1] < x) k++;
    const t = (x - drives[k]) / (drives[k + 1] - drives[k]);
    const read = (table) => { const r = table[club][i]; return t === 0 ? r[k] : t === 1 ? r[k + 1] : r[k] + t * (r[k + 1] - r[k]); };
    return read(g.base) + p.fairway * read(g.gap) + p.trouble * cost;
  }

  function lies(g, club, width) {
    const p = odds(g.sd_lat[club], width);
    const fairway = (1 - g.mishit) * p.fairway, trouble = (1 - g.mishit) * p.trouble;
    return { fairway, trouble, rough: 1 - fairway - trouble };
  }

  function extraOut(strokes) {
    const holesEach = Math.round(data.ob_cost / strokes);
    return { share: strokes / data.ob_cost, holes: holesEach, rounds: holesEach / data.driver_holes_per_round };
  }

  return { data, golfer, driver, score, lies, extraOut };
}

/** The tables, read from the page's own HTML. For node: the browser reads the script tag. */
export const dataIn = (html) => JSON.parse(/<script type="application\/json" id="tool-data">(.*?)<\/script>/s.exec(html)[1]);
