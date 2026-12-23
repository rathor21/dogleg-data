/*
 * Tool 007 model, the browser port of analysis/007-strokes-benchmark/benchmark.py.
 * ES module for the browser and node. Tables come from data/benchmark.json, written by
 * analysis/007-strokes-benchmark/export.py; nothing here is hand-copied.
 *
 * Every formula keeps the Python's order of operations so both agree to 1e-9 or better
 * (tests/parity.mjs replays the Python fixture).
 */

export class ValueError extends Error {
  constructor(msg) {
    super(msg);
    this.name = "ValueError";
  }
}

const isNum = (x) => typeof x === "number" && Number.isFinite(x);

export function createBenchmark(data) {
  const STATS = data.stats.slice();
  const CATEGORIES = data.categories.slice();
  const CATEGORY_STAT = { ...data.category_stat };
  const LADDERS = data.ladders;
  const LADDER_END = data.ladder_end; // each ladder's modeled point at 30
  const STAT_RANGE = data.stat_range;
  const S2 = data.share_s2;
  const S1 = data.share_s1;
  const [BLO, BHI] = data.blend;
  const [HLO, HHI] = data.handicap_range;
  const TIE = data.tie_tol;
  const HOLES = data.holes;

  function checkHandicap(h, name = "handicap") {
    if (!(isNum(h) && HLO <= h && h <= HHI)) throw new ValueError(`${name} must be a finite number within ${HLO} to ${HHI}, got ${h}`);
  }
  function checkStat(stat) {
    if (!Object.prototype.hasOwnProperty.call(LADDERS, stat)) throw new ValueError(`unknown stat ${stat}`);
  }
  function checkCategory(c) {
    if (!Object.prototype.hasOwnProperty.call(CATEGORY_STAT, c)) throw new ValueError(`unknown category ${c}`);
  }
  function checkPair(h, t) {
    checkHandicap(h);
    checkHandicap(t, "target");
    if (!(t < h)) throw new ValueError(`target must be below the handicap, got target ${t} and handicap ${h}`);
  }
  function checkValue(stat, v) {
    const [lo, hi] = STAT_RANGE[stat];
    if (!(isNum(v) && lo <= v && v <= hi)) throw new ValueError(`${stat} must be a finite number within ${lo} to ${hi}, got ${v}`);
  }

  const src = (a, b) => (a === b ? a : `${a},${b}`);
  const line = (p0, p1, h) => p0[1] + ((p1[1] - p0[1]) * (h - p0[0])) / (p1[0] - p0[0]);

  function benchmark(stat, handicap) {
    checkStat(stat);
    checkHandicap(handicap);
    const pts = LADDERS[stat];
    for (const [h, v, s] of pts) if (handicap === h) return { value: v, basis: "measured", source: s };
    for (let i = 0; i + 1 < pts.length; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      if (p0[0] < handicap && handicap < p1[0]) return { value: line(p0, p1, handicap), basis: "interpolated", source: src(p0[2], p1[2]) };
    }
    const end = LADDER_END[stat];
    const value = handicap === end[0] ? end[1] : line(pts[pts.length - 1], end, handicap);
    return { value, basis: "modeled", source: end[2] };
  }

  function categoryHandicap(category, value) {
    checkCategory(category);
    const stat = CATEGORY_STAT[category];
    checkValue(stat, value);
    const pts = [...LADDERS[stat], LADDER_END[stat]];
    const falling = pts[pts.length - 1][1] < pts[0][1];
    const better = falling ? (a, b) => a >= b : (a, b) => a <= b;
    if (better(value, pts[0][1])) return HLO;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [h0, v0] = pts[i];
      const [h1, v1] = pts[i + 1];
      if (better(value, v1)) return Math.min(HHI, h0 + ((value - v0) * (h1 - h0)) / (v1 - v0));
    }
    return HHI;
  }

  function share(handicap) {
    checkHandicap(handicap);
    if (handicap <= BLO) return { ...S2 };
    if (handicap >= BHI) return { ...S1 };
    const f = (handicap - BLO) / (BHI - BLO);
    const out = {};
    for (const c of CATEGORIES) out[c] = S2[c] + (S1[c] - S2[c]) * f;
    return out;
  }

  function shareIntegral(c, lo, hi) {
    const s2 = S2[c];
    const s1 = S1[c];
    let total = 0;
    let a = lo;
    let b = Math.min(hi, BLO);
    if (b > a) total += s2 * (b - a);
    a = Math.max(lo, BLO);
    b = Math.min(hi, BHI);
    if (b > a) {
      const w = BHI - BLO;
      const da = a - BLO;
      const db = b - BLO;
      total += s2 * (b - a) + ((s1 - s2) * (db * db - da * da)) / (2 * w);
    }
    a = Math.max(lo, BHI);
    b = hi;
    if (b > a) total += s1 * (b - a);
    return total;
  }

  function gapSplit(handicap, target) {
    checkPair(handicap, target);
    const out = {};
    for (const c of CATEGORIES) out[c] = shareIntegral(c, target, handicap);
    return out;
  }

  function cmpRows(a, b) {
    const d = a.strokes - b.strokes;
    if (Math.abs(d) <= TIE) return CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category);
    return d > 0 ? -1 : 1;
  }
  // Insertion sort, the same algorithm as benchmark.sort_rows, so ties land the same way.
  function sortRows(rows) {
    const ordered = rows.slice().sort((x, y) => CATEGORIES.indexOf(x.category) - CATEGORIES.indexOf(y.category));
    const out = [];
    for (const r of ordered) {
      let i = out.length;
      while (i > 0 && cmpRows(out[i - 1], r) > 0) i--;
      out.splice(i, 0, r);
    }
    return out;
  }

  function strokesToTarget(stats, handicap, target) {
    checkPair(handicap, target);
    if (stats === null || typeof stats !== "object" || Array.isArray(stats)) throw new ValueError("stats must be an object");
    const scored = new Set(Object.values(CATEGORY_STAT));
    for (const k of Object.keys(stats)) if (!scored.has(k)) throw new ValueError(`stats key ${k} is not a scored stat`);
    const rows = [];
    for (const c of CATEGORIES) {
      const stat = CATEGORY_STAT[c];
      let v = stats[stat];
      if (v === null || v === undefined) v = benchmark(stat, handicap).value;
      else checkValue(stat, v);
      const ch = categoryHandicap(c, v);
      const strokes = ch > target ? shareIntegral(c, target, ch) : 0;
      rows.push({ category: c, stat, value: v, categoryHandicap: ch, strokes });
    }
    return sortRows(rows);
  }

  function biggest(split) {
    return sortRows(CATEGORIES.map((c) => ({ category: c, strokes: split[c] })))[0].category;
  }

  const perRound = (pct) => (pct * HOLES) / 100;

  return {
    STATS, CATEGORIES, CATEGORY_STAT, STAT_RANGE,
    SHOWN_RANGE: data.shown_range,
    ARCCOS: data.arccos_gir_per_round,
    LADDERS, BLEND: [BLO, BHI], HANDICAP_RANGE: [HLO, HHI],
    LADDER_END,
    MEASURED_TOP: data.measured_top,
    SHARE_TOP: data.share_top,
    TABLE_HANDICAPS: data.table_handicaps,
    YD_TO_M: data.yd_to_m,
    benchmark, categoryHandicap, share, gapSplit, strokesToTarget, biggest, perRound,
  };
}
