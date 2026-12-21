/*
 * Tool 008 model, the browser port of analysis/008-aim-sandbox/aim.py.
 * ES module for the browser, a Web Worker and node. Tables come from data/aim.json, written by
 * analysis/008-aim-sandbox/export.py from 003's data.py and aim.py; nothing here is hand-copied.
 *
 * Every formula keeps the Python's order of operations so both agree to 1e-9 on tables and
 * dispersion and 1e-6 on evaluations (tests/parity.mjs replays the Python fixture).
 * Frame: yards, origin at the green's center, x positive right, y positive long.
 */

export class ValueError extends Error {
  constructor(msg) {
    super(msg);
    this.name = "ValueError";
  }
}

const isNum = (x) => typeof x === "number" && Number.isFinite(x);

function num(x, name, lo, hi) {
  if (typeof x !== "number") throw new ValueError(`${name} must be a number, got ${x}`);
  if (!Number.isFinite(x)) throw new ValueError(`${name} must be finite, got ${x}`);
  if (lo !== undefined && lo !== null && x < lo) throw new ValueError(`${name} must be at least ${lo}, got ${x}`);
  if (hi !== undefined && hi !== null && x > hi) throw new ValueError(`${name} must be at most ${hi}, got ${x}`);
  return x;
}

// numpy.linspace(start, stop, n): i * step + start, last point exactly stop.
function linspace(start, stop, n) {
  const out = new Float64Array(n);
  const step = (stop - start) / (n - 1);
  for (let i = 0; i < n; i++) out[i] = i * step + start;
  out[n - 1] = stop;
  return out;
}

// 003 model._lerp_table: straight line between keys, flat outside. keys/vals are sorted arrays.
function lerp(keys, vals, x) {
  const n = keys.length;
  if (x <= keys[0]) return vals[0];
  if (x >= keys[n - 1]) return vals[n - 1];
  for (let i = 0; i + 1 < n; i++) {
    const lo = keys[i], hi = keys[i + 1];
    if (lo <= x && x <= hi) {
      const t = (x - lo) / (hi - lo);
      return vals[i] + t * (vals[i + 1] - vals[i]);
    }
  }
  return vals[n - 1];
}

export function createAim(data) {
  const [HLO, HHI] = data.handicap_range;
  const [DLO, DHI] = data.distance_range_yd;
  const [RLO, RHI] = data.ratio_range;
  const RATIO_DEFAULT = data.ratio_default;
  const TOSSUP = data.tossup_strokes;
  const FAILED = data.failed_up_and_down_strokes;
  const VERDICT_N_GRID = data.verdict_n_grid;
  const REGIONS = data.regions.slice();
  const TIERS = data.tiers.slice();
  const KAPPA = data.kappa_tier.slice();
  const MISHIT = data.mishit_pct.slice();
  const MISHIT_SHORT_FRAC = data.mishit_short_frac;
  const FT_PER_YD = data.ft_per_yd;
  const N_STD = data.n_std;
  const S6_REF = data.s6.ref_yd;
  const S6_SPAN = data.s6.ref_yd - data.s6.short_yd;
  const S6_PTS = data.s6.brackets.map((b) => [b.midpoint, b.p70_ft / b.p110_ft]).sort((a, b) => a[0] - b[0]);
  const S7 = new Map(data.s7.map((r) => [r.handicap, [r.rough, r.bunker]]));
  const S1 = data.s1;
  const PUTT = {};
  for (const t of TIERS) {
    const p = data.putting.tiers[String(t)];
    PUTT[t] = { mk: p.make.map((r) => r[0]), mv: p.make.map((r) => r[1]), scale: p.shape_scale };
  }
  const T3K = data.putting.tour_three_putt.map((r) => r[0]);
  const T3V = data.putting.tour_three_putt.map((r) => r[1]);
  const LIM = data.limits;
  const SEARCH = data.search;
  const PRESETS = data.presets;
  const tierIndex = new Map(TIERS.map((t, i) => [t, i]));
  const LAST = TIERS.length - 1;

  // ---------------------------------------------------------------- validation
  const handicapOk = (h) => num(h, "handicap", HLO, HHI);
  const distanceOk = (d) => num(d, "distance_yd", DLO, DHI);
  const ratioOk = (r) => num(r, "ratio", RLO, RHI);
  function nGridOk(n) {
    if (!(typeof n === "number" && Number.isInteger(n))) throw new ValueError(`n_grid must be an integer, got ${n}`);
    if (n < 11) throw new ValueError(`n_grid must be 11 or more, got ${n}`);
    return n;
  }
  function overrideOk(o) {
    if (o === null || o === undefined) return null;
    if (!Array.isArray(o) || o.length !== 2) throw new ValueError("override must be [lateral_sd, depth_sd]");
    return [num(o[0], "override lateral SD", LIM.override[0], LIM.override[1]), num(o[1], "override depth SD", LIM.override[0], LIM.override[1])];
  }
  function aimOk(a) {
    if (!Array.isArray(a) || a.length !== 2) throw new ValueError("aim must be [x, y]");
    return [num(a[0], "aim x"), num(a[1], "aim y")];
  }
  const waterExtraOk = (w) => num(w, "water_extra", LIM.water_extra[0], LIM.water_extra[1]);

  // ---------------------------------------------------------------- interpolation
  function bracket(h) {
    for (let i = 0; i + 1 < TIERS.length; i++) {
      const a = TIERS[i], b = TIERS[i + 1];
      if (h <= b) return [i, i + 1, (h - a) / (b - a)];
    }
    return [LAST - 1, LAST, 1.0];
  }
  function kappa(h) {
    if (h > TIERS[LAST]) {
      const k15 = KAPPA[LAST - 1], k20 = KAPPA[LAST];
      return k20 + ((k20 - k15) * (h - TIERS[LAST])) / (TIERS[LAST] - TIERS[LAST - 1]);
    }
    const [a, b, t] = bracket(h);
    if (t === 0) return KAPPA[a];
    return (1.0 - t) * KAPPA[a] + t * KAPPA[b];
  }
  function s6Ratio(h) {
    const pts = S6_PTS;
    if (h <= pts[0][0]) return pts[0][1];
    if (h >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      if (h <= x1) {
        const t = (h - x0) / (x1 - x0);
        return y0 + t * (y1 - y0);
      }
    }
    return pts[pts.length - 1][1];
  }
  function pMishit(h) {
    if (h >= TIERS[LAST]) return MISHIT[LAST];
    const [a, b, t] = bracket(h);
    if (t === 0) return MISHIT[a];
    return (1.0 - t) * MISHIT[a] + t * MISHIT[b];
  }

  // ---------------------------------------------------------------- dispersion
  function dispersion(handicap, distance, ratio = RATIO_DEFAULT) {
    const h = handicapOk(handicap), d = distanceOk(distance), r = ratioOk(ratio);
    const k = kappa(h);
    let iso;
    if (d >= S6_REF) iso = k * d;
    else iso = k * S6_REF * (1.0 - ((1.0 - s6Ratio(h)) * (S6_REF - d)) / S6_SPAN);
    const lat = iso * Math.sqrt(2.0 / (r * r + 1.0));
    const dep = r * lat;
    return {
      sigma_iso_yd: iso,
      sigma_depth_yd: dep,
      sigma_lateral_yd: lat,
      p_mishit: pMishit(h),
      mishit_short_yd: MISHIT_SHORT_FRAC * d,
      radial_basis: h <= 10 && d >= S6_REF ? "derived" : "modeled",
    };
  }

  function broadieLateral(handicap, distance) {
    const h = handicapOk(handicap), d = distanceOk(distance);
    const band = h < 10 ? "Am1" : h < 20 ? "Am2" : "Am3";
    const [deg, scores] = S1[band];
    return { band, score_range: scores, sigma_deg: deg, lateral_yd: d * Math.tan((deg * Math.PI) / 180) };
  }

  // ---------------------------------------------------------------- pricing
  function upAndDown(handicap) {
    const h = handicapOk(handicap);
    if (S7.has(h)) {
      const [r, b] = S7.get(h);
      return { rough: r, bunker: b, basis: "measured" };
    }
    if (h > TIERS[LAST]) {
      const [r15, b15] = S7.get(TIERS[LAST - 1]), [r20, b20] = S7.get(TIERS[LAST]);
      const f = (h - TIERS[LAST]) / (TIERS[LAST] - TIERS[LAST - 1]);
      return { rough: Math.max(0, r20 + (r20 - r15) * f), bunker: Math.max(0, b20 + (b20 - b15) * f), basis: "modeled" };
    }
    const [a, b, t] = bracket(h);
    const [ra, ba] = S7.get(TIERS[a]), [rb, bb] = S7.get(TIERS[b]);
    return { rough: Math.max(0, ra + t * (rb - ra)), bunker: Math.max(0, ba + t * (bb - ba)), basis: "interpolated" };
  }
  const missPrice = (u) => 2.0 * u + (1.0 - u) * FAILED;

  function puttTiers(h) {
    if (h >= TIERS[LAST]) return [[TIERS[LAST], 1.0]];
    const [a, b, t] = bracket(h);
    if (t === 0) return [[TIERS[a], 1.0]];
    return [[TIERS[a], 1.0 - t], [TIERS[b], t]];
  }
  // 003 model._green_strokes (putt_probabilities) for one tier.
  function greenStrokes(tier, ft) {
    const P = PUTT[tier];
    const p1 = lerp(P.mk, P.mv, ft);
    const shape = ft <= 5.0 ? 0.0 : lerp(T3K, T3V, ft);
    const p3raw = shape * P.scale;
    const p3 = Math.min(p3raw, Math.max(0.0, 1.0 - p1));
    const p2 = Math.max(0.0, 1.0 - p1 - p3);
    return p1 + 2.0 * p2 + 3.0 * p3;
  }
  function puttsFor(tw, ft) {
    if (tw.length === 1) return greenStrokes(tw[0][0], ft);
    return tw[0][1] * greenStrokes(tw[0][0], ft) + tw[1][1] * greenStrokes(tw[1][0], ft);
  }
  function expectedPutts(handicap, ft) {
    const h = handicapOk(handicap);
    num(ft, "distance_ft", 0);
    return puttsFor(puttTiers(h), ft);
  }

  // ---------------------------------------------------------------- geometry
  const onGreen = (w, d, x, y) => {
    const qx = x / (w / 2.0), qy = y / (d / 2.0);
    return qx * qx + qy * qy <= 1.0;
  };

  function makeHole(width, depth, pin, hazards = []) {
    const w = num(width, "green width", LIM.green_size[0], LIM.green_size[1]);
    const d = num(depth, "green depth", LIM.green_size[0], LIM.green_size[1]);
    const [px, py] = aimOk(pin);
    if (!onGreen(w, d, px, py)) throw new ValueError(`the pin (${px}, ${py}) is off the green`);
    hazards = hazards || [];
    if (hazards.length > LIM.max_hazards) throw new ValueError(`at most ${LIM.max_hazards} hazards`);
    const out = hazards.map((z) => {
      if (!z || typeof z !== "object") throw new ValueError("a hazard must be an object");
      if (!LIM.hazard_kinds.includes(z.kind)) throw new ValueError(`unknown hazard kind ${z.kind}`);
      if (!LIM.hazard_sides.includes(z.side)) throw new ValueError(`unknown hazard side ${z.side}`);
      const gap = num(z.gap_yd, "hazard gap", LIM.gap[0], LIM.gap[1]);
      const wid = num(z.width_yd, "hazard width", LIM.hazard_width[0], LIM.hazard_width[1]);
      let len = z.length_yd === undefined ? null : z.length_yd;
      if (len !== null) len = num(len, "hazard length", LIM.hazard_length[0], LIM.hazard_length[1]);
      return { kind: z.kind, side: z.side, gap_yd: gap, width_yd: wid, length_yd: len };
    });
    return { width_yd: w, depth_yd: d, pin: [px, py], hazards: out };
  }
  const checkHole = (h) => makeHole(h.width_yd, h.depth_yd, h.pin, h.hazards || []);
  const preset = (name) => {
    const p = PRESETS[name];
    if (!p) throw new ValueError(`unknown preset ${name}`);
    return makeHole(p.width_yd, p.depth_yd, p.pin, p.hazards);
  };

  // Hazards compiled to plain numbers, water first (water beats bunker beats green beats rough).
  function compile(hole) {
    const w = hole.width_yd, d = hole.depth_yd;
    const zs = [];
    for (const kind of ["water", "bunker"]) {
      for (const z of hole.hazards) {
        if (z.kind !== kind) continue;
        const lr = z.side === "left" || z.side === "right";
        const lo = (lr ? w : d) / 2.0 + z.gap_yd;
        zs.push({
          code: kind === "water" ? 3 : 2,
          onX: lr,
          sign: z.side === "right" || z.side === "long" ? 1 : -1,
          lo,
          hi: lo + z.width_yd,
          half: z.length_yd === null ? -1 : z.length_yd / 2.0,
        });
      }
    }
    return { w, d, hw: w / 2.0, hd: d / 2.0, zs, px: hole.pin[0], py: hole.pin[1] };
  }
  function regionCode(C, x, y) {
    const zs = C.zs;
    for (let k = 0; k < zs.length; k++) {
      const z = zs[k];
      let across, along;
      if (z.onX) {
        across = z.sign > 0 ? x : -x;
        along = y;
      } else {
        across = z.sign > 0 ? y : -y;
        along = x;
      }
      if (across >= z.lo && across <= z.hi && (z.half < 0 || Math.abs(along) <= z.half)) return z.code;
    }
    const qx = x / C.hw, qy = y / C.hd;
    return qx * qx + qy * qy <= 1.0 ? 0 : 1;
  }
  function regionAt(hole, x, y) {
    num(x, "x");
    num(y, "y");
    return REGIONS[regionCode(compile(hole), x, y)];
  }

  // ---------------------------------------------------------------- evaluation
  function components(h, d, r, ov) {
    if (ov) return [[1.0, ov[0], ov[1], 0.0]];
    const g = dispersion(h, d, r);
    const p = g.p_mishit;
    const c = [[1.0 - p, g.sigma_lateral_yd, g.sigma_depth_yd, 0.0]];
    if (p > 0) c.push([p, g.sigma_lateral_yd, g.sigma_depth_yd, -g.mishit_short_yd]);
    return c;
  }
  function axis(mean, sd, n) {
    const pts = linspace(mean - N_STD * sd, mean + N_STD * sd, n);
    const w = new Float64Array(n);
    let s = 0;
    for (let i = 0; i < n; i++) {
      const z = (pts[i] - mean) / sd;
      w[i] = Math.exp(-0.5 * (z * z));
      s += w[i];
    }
    for (let i = 0; i < n; i++) w[i] /= s;
    return [pts, w];
  }
  // Putts on the green for the tier mix tw, as one function of ft. When every tier shares the
  // make-table keys (003's tables do), the segment is found once per call instead of once per
  // tier and table; the arithmetic per value stays that of greenStrokes and puttsFor.
  function puttsFn(tw) {
    const Ps = tw.map(([t]) => PUTT[t]);
    const K = Ps[0].mk;
    const shared = Ps.every((P) => P.mk.length === K.length && P.mk.every((k, i) => k === K[i]));
    if (!shared) return (ft) => puttsFor(tw, ft);
    const nK = K.length, nT = T3K.length;
    const V0 = Ps[0].mv, s0 = Ps[0].scale, w0 = tw[0][1];
    const two = tw.length === 2;
    const V1 = two ? Ps[1].mv : null, s1 = two ? Ps[1].scale : 0, w1 = two ? tw[1][1] : 0;
    const g = (p1, shape, scale) => {
      const p3raw = shape * scale;
      const p3 = Math.min(p3raw, Math.max(0.0, 1.0 - p1));
      const p2 = Math.max(0.0, 1.0 - p1 - p3);
      return p1 + 2.0 * p2 + 3.0 * p3;
    };
    return (ft) => {
      let a, b;
      if (ft <= K[0]) {
        a = V0[0];
        b = two ? V1[0] : 0;
      } else if (ft >= K[nK - 1]) {
        a = V0[nK - 1];
        b = two ? V1[nK - 1] : 0;
      } else {
        let i = 0;
        while (!(K[i] <= ft && ft <= K[i + 1])) i++;
        const t = (ft - K[i]) / (K[i + 1] - K[i]);
        a = V0[i] + t * (V0[i + 1] - V0[i]);
        b = two ? V1[i] + t * (V1[i + 1] - V1[i]) : 0;
      }
      let shape;
      if (ft <= 5.0) shape = 0.0;
      else if (ft <= T3K[0]) shape = T3V[0];
      else if (ft >= T3K[nT - 1]) shape = T3V[nT - 1];
      else {
        let i = 0;
        while (!(T3K[i] <= ft && ft <= T3K[i + 1])) i++;
        const t = (ft - T3K[i]) / (T3K[i + 1] - T3K[i]);
        shape = T3V[i] + t * (T3V[i + 1] - T3V[i]);
      }
      if (!two) return g(a, shape, s0);
      return w0 * g(a, shape, s0) + w1 * g(b, shape, s1);
    };
  }
  // A prepared context: everything that does not depend on the aim.
  function context(hole, h, comps, we) {
    const u = upAndDown(h);
    const rough = missPrice(u.rough);
    const tw = puttTiers(h);
    const C = compile(hole);
    // Code of the first hazard set in a bit mask (bit k = hazard k), -1 for none.
    const first = new Int8Array(1 << C.zs.length).fill(-1);
    for (let m = 1; m < first.length; m++) {
      let k = 0;
      while (!(m & (1 << k))) k++;
      first[m] = C.zs[k].code;
    }
    return { C, h, comps, tw, putts: puttsFn(tw), first, price: [0, rough, missPrice(u.bunker), 1.0 + we + rough] };
  }
  // Per-axis hazard masks: bit k is set when hazard k's band test passes on that axis. A cell is
  // in hazard k when both its column and its row carry bit k; regionCode runs the same tests.
  function axisMasks(zs, vals, isX, out) {
    for (let i = 0; i < vals.length; i++) {
      const v = vals[i];
      let m = 0;
      for (let k = 0; k < zs.length; k++) {
        const z = zs[k];
        let ok;
        if (z.onX === isX) {
          const across = z.sign > 0 ? v : -v;
          ok = across >= z.lo && across <= z.hi;
        } else ok = z.half < 0 || Math.abs(v) <= z.half;
        if (ok) m |= 1 << k;
      }
      out[i] = m;
    }
  }
  function evalCore(ctx, ax, ay, n) {
    const { C, comps, price, putts, first } = ctx;
    const px = C.px, py = C.py, hw = C.hw, hd = C.hd, zs = C.zs;
    const colM = new Int32Array(n), rowM = new Int32Array(n);
    const qx2 = new Float64Array(n), dx2 = new Float64Array(n);
    let total = 0;
    const probs = [0, 0, 0, 0];
    for (const [cw, sl, sd, shift] of comps) {
      const [xs, wx] = axis(ax, sl, n);
      const [ys, wy] = axis(ay + shift, sd, n);
      axisMasks(zs, xs, true, colM);
      axisMasks(zs, ys, false, rowM);
      for (let i = 0; i < n; i++) {
        const qx = xs[i] / hw;
        qx2[i] = qx * qx;
        const dx = xs[i] - px;
        dx2[i] = dx * dx;
      }
      let t = 0, p0 = 0, p1 = 0, p2 = 0, p3 = 0;
      for (let j = 0; j < n; j++) {
        const y = ys[j], wyj = wy[j], rm = rowM[j];
        const dy = y - py;
        const dy2 = dy * dy;
        const qy = y / hd;
        const qy2 = qy * qy;
        for (let i = 0; i < n; i++) {
          const w = wyj * wx[i];
          const hz = rm & colM[i] ? first[rm & colM[i]] : -1;
          if (hz < 0 && qx2[i] + qy2 <= 1.0) {
            t += w * putts(FT_PER_YD * Math.sqrt(dx2[i] + dy2));
            p0 += w;
          } else {
            const code = hz < 0 ? 1 : hz;
            t += w * price[code];
            if (code === 1) p1 += w;
            else if (code === 2) p2 += w;
            else p3 += w;
          }
        }
      }
      total += cw * t;
      probs[0] += cw * p0;
      probs[1] += cw * p1;
      probs[2] += cw * p2;
      probs[3] += cw * p3;
    }
    return { expected: 1.0 + total, p_green: probs[0], p_rough: probs[1], p_bunker: probs[2], p_water: probs[3] };
  }

  function prep(hole, handicap, distance, opts = {}) {
    hole = checkHole(hole);
    const h = handicapOk(handicap), d = distanceOk(distance);
    const r = ratioOk(opts.ratio === undefined ? RATIO_DEFAULT : opts.ratio);
    const ov = overrideOk(opts.override);
    const we = waterExtraOk(opts.water_extra === undefined ? 0.0 : opts.water_extra);
    return { hole, ctx: context(hole, h, components(h, d, r, ov), we) };
  }

  function evaluate(hole, handicap, distance, aim, opts = {}) {
    const n = nGridOk(opts.n_grid === undefined ? VERDICT_N_GRID : opts.n_grid);
    const [ax, ay] = aimOk(aim);
    const { ctx } = prep(hole, handicap, distance, opts);
    return evalCore(ctx, ax, ay, n);
  }

  // ---------------------------------------------------------------- best aim
  const q = (v) => Math.floor(v * 1e12 + 0.5);
  function lattice(half, step) {
    const k = Math.ceil(half / step - 1e-9);
    const out = [];
    for (let i = 0; i < 2 * k + 1; i++) out.push((half * (i - k)) / k);
    return out;
  }
  const searchBox = (hole) => [hole.width_yd / 2.0 + SEARCH.margin_yd, hole.depth_yd / 2.0 + SEARCH.margin_yd];

  function coarseCore(hole, ctx) {
    const [bx, by] = searchBox(hole);
    const xs = lattice(bx, SEARCH.coarse_step_yd), ys = lattice(by, SEARCH.coarse_step_yd);
    const rows = ys.map((y) => xs.map((x) => evalCore(ctx, x, y, SEARCH.coarse_n_grid).expected));
    return { xs, ys, rows };
  }
  function coarseSurface(hole, handicap, distance, opts = {}) {
    const p = prep(hole, handicap, distance, opts);
    return coarseCore(p.hole, p.ctx);
  }

  function bestAim(hole, handicap, distance, opts = {}) {
    const n = nGridOk(opts.n_grid === undefined ? VERDICT_N_GRID : opts.n_grid);
    const p = prep(hole, handicap, distance, opts);
    hole = p.hole;
    const ctx = p.ctx;
    const [bx, by] = searchBox(hole);
    const memo = new Map();
    let evals = 0;
    const f = (x, y) => {
      const key = x + "," + y;
      let v = memo.get(key);
      if (v === undefined) {
        v = evalCore(ctx, x, y, n).expected;
        evals++;
        memo.set(key, v);
      }
      return v;
    };
    const coarse = opts.coarse || coarseCore(hole, ctx);
    const { xs, ys, rows } = coarse;
    const cells = [];
    for (let j = 0; j < ys.length; j++) for (let i = 0; i < xs.length; i++) cells.push([q(rows[j][i]), j, i]);
    cells.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    // Rescore the coarse basin at n_grid: the n_grid surface ripples and its optimum can sit on the box edge.
    const cut = q(rows[cells[0][1]][cells[0][2]] + SEARCH.basin_strokes);
    const basin = [];
    for (const [k, j, i] of cells.slice(0, SEARCH.basin_max)) if (k <= cut) basin.push([xs[i], ys[j]]);
    // Rank the basin at the cheaper mid grid, then rescore its leaders at n_grid.
    const mid = basin.map(([x, y], k) => [q(evalCore(ctx, x, y, SEARCH.mid_n_grid).expected), k, x, y]);
    mid.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const ranked = mid.slice(0, SEARCH.rescore).map(([, k, x, y]) => [q(f(x, y)), k, x, y]);
    ranked.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const leaders = (points, count) => {
      const out = [];
      for (const pt of points) {
        if (out.every((s) => Math.hypot(pt[0] - s[0], pt[1] - s[1]) >= SEARCH.min_sep_yd)) out.push(pt);
        if (out.length === count) break;
      }
      return out;
    };
    // Leaders at n_grid first, then the coarse lattice's own leaders, so the search never
    // does worse than refining the coarse surface alone.
    const starts = leaders(ranked.map((r) => [r[2], r[3]]), SEARCH.starts);
    for (const pt of leaders(cells.map(([, j, i]) => [xs[i], ys[j]]), SEARCH.coarse_starts)) {
      if (!starts.some((s) => s[0] === pt[0] && s[1] === pt[1])) starts.push(pt);
    }
    const clamp = (v, lim) => (v < -lim ? -lim : v > lim ? lim : v);
    let best = null;
    for (const [sx, sy] of starts) {
      let cx = sx, cy = sy, cv = f(cx, cy);
      for (const step of SEARCH.steps_yd) {
        for (;;) {
          let nb = null;
          for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
            const qx = clamp(cx + dx, bx), qy = clamp(cy + dy, by);
            if (qx === cx && qy === cy) continue;
            const v = f(qx, qy);
            if (q(v) < q(cv) && (nb === null || q(v) < q(nb[0]))) nb = [v, qx, qy];
          }
          if (nb === null) break;
          [cv, cx, cy] = nb;
        }
      }
      if (best === null || q(cv) < q(best[0])) best = [cv, cx, cy];
    }
    // The n_grid surface ripples at the 0.5 yd scale and a compass step can stall on a ripple,
    // so a 0.5 yd lattice around the best gets the last word.
    const polish = (best) => {
      const [, bx0, by0] = best;
      for (let j = -SEARCH.polish; j <= SEARCH.polish; j++) {
        for (let i = -SEARCH.polish; i <= SEARCH.polish; i++) {
          const qx = clamp(bx0 + i * 0.5, bx), qy = clamp(by0 + j * 0.5, by);
          const v = f(qx, qy);
          if (q(v) < q(best[0])) best = [v, qx, qy];
        }
      }
      return best;
    };
    best = polish(best);
    // The optimum can sit on the box edge by a few thousandths, where the interior search above
    // stops short of it. Search each edge (left, right, short, long) on its own: rank the coarse
    // basin's edge cells at the mid grid and rescore the best at n_grid. The edge surface ripples
    // at the 0.5 yd scale, so a 0.5 yd scan along the edge around every strong cell comes next,
    // then the compass along the edge. The fixed coordinate stays exactly on the edge.
    const nx = xs.length - 1, ny = ys.length - 1;
    const edges = [
      [(t) => [-bx, t], ys.map((t, j) => [j, 0, t]), by],
      [(t) => [bx, t], ys.map((t, j) => [j, nx, t]), by],
      [(t) => [t, -by], xs.map((t, i) => [0, i, t]), bx],
      [(t) => [t, by], xs.map((t, i) => [ny, i, t]), bx],
    ];
    for (const [pt, edgeCells, lim] of edges) {
      const cand = [];
      edgeCells.forEach(([j, i, t], k) => {
        if (q(rows[j][i]) <= cut) cand.push([t, k]);
      });
      if (cand.length === 0) continue;
      const emid = cand.map(([t, k]) => [q(evalCore(ctx, ...pt(t), SEARCH.mid_n_grid).expected), k, t]);
      emid.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const eranked = emid.slice(0, SEARCH.edge_rescore).map(([, k, t]) => [q(f(...pt(t))), k, t]);
      eranked.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const e0 = f(...pt(eranked[0][2]));
      if (q(e0) >= q(best[0] + SEARCH.edge_gate)) continue;
      let ev = e0, et = eranked[0][2];
      for (const [kq, , c] of eranked) {
        if (kq > q(e0 + SEARCH.edge_slack)) break;
        const k1 = Math.floor((c + SEARCH.edge_span_yd) / 0.5);
        for (let k = Math.ceil((c - SEARCH.edge_span_yd) / 0.5); k <= k1; k++) {
          const qt = clamp(k * 0.5, lim);
          const v = f(...pt(qt));
          if (q(v) < q(ev)) [ev, et] = [v, qt];
        }
      }
      for (const step of SEARCH.steps_yd) {
        for (;;) {
          let nb = null;
          for (const dt of [step, -step]) {
            const qt = clamp(et + dt, lim);
            if (qt === et) continue;
            const v = f(...pt(qt));
            if (q(v) < q(ev) && (nb === null || q(v) < q(nb[0]))) nb = [v, qt];
          }
          if (nb === null) break;
          [ev, et] = nb;
        }
      }
      if (q(ev) < q(best[0])) best = [ev, ...pt(et)];
    }
    // A new best from an edge gets the same polish, which may step back inside the box. When
    // the best did not change, every point of it is already scored.
    best = polish(best);
    const [px, py] = hole.pin;
    const flagE = f(px, py);
    const centerE = f(0.0, 0.0);
    for (const [v, x, y] of [[flagE, px, py], [centerE, 0.0, 0.0]]) if (q(v) < q(best[0])) best = [v, x, y];
    const [e, x, y] = best;
    const gain = flagE - e;
    const atEdge = Math.abs(Math.abs(x) - bx) < 1e-9 || Math.abs(Math.abs(y) - by) < 1e-9;
    return {
      aim: [x, y],
      expected: e,
      flag_expected: flagE,
      center_expected: centerE,
      gain,
      verdict: gain < TOSSUP ? "tossup" : "aim_off",
      at_edge: atEdge,
      evals,
      coarse,
    };
  }

  return {
    HANDICAP_RANGE: [HLO, HHI],
    DISTANCE_RANGE_YD: [DLO, DHI],
    RATIO_DEFAULT,
    RATIO_RANGE: [RLO, RHI],
    TOSSUP_STROKES: TOSSUP,
    VERDICT_N_GRID,
    REGIONS,
    PRESETS,
    LIMITS: LIM,
    S1,
    dispersion,
    broadieLateral,
    upAndDown,
    expectedPutts,
    makeHole,
    preset,
    regionAt,
    evaluate,
    coarseSurface,
    bestAim,
    searchBox,
    isNum,
  };
}
