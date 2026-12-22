/*
 * Tool 012: page state and every text the page prints, with no DOM.
 * app.js renders it; tests/parity.mjs checks it against analysis/012-putting-speed/results/published.json,
 * which export.py writes from the same logic in Python (page_view). Change one, change both.
 */

import {
  FT, IN, VC0, HOLE_D_M, LADDER_IN, HOLE_GRADE_GUIDE_PCT, MPS_TO_MPH, LENGTH_M, ROLL_M, OFFSET_M, CLAIMS,
  plan, maxRollPast,
} from "./putt.js";

export const MINUS = "\u2212";

// URL keys and their ranges, in URL units: stimp ft, length ft, grade %, roll-past in, offset mm.
export const RANGES = Object.freeze({ s: [6, 14], d: [1, 60], p: [-10, 10], r: [0, 96], o: [0, 54] });
export const DEFAULTS = Object.freeze({ s: 10, d: 10, p: 0, r: 17, o: 0 });

const RUNG_NOTE = Object.freeze({ 0: "dies at the hole", 17: "Pelz, a vendor claim", 18: "Grober's convention" });
const CLAIM_FIGURE = Object.freeze({ pelz: "17 in", broadie: "1.5 ft", hyvarinen: "0.5 m" });
const CLAIM_SRC = Object.freeze({ pelz: "S10", broadie: "S13", hyvarinen: "S11" });
const CLAIM_NOTE = Object.freeze({
  pelz: "Pelz Golf dates the figure to 1991 and shows no data, green speed, slope or putt length with it.",
  broadie: "Broadie's Tour putting model fixes the target at 1.5 ft past as an input. The model does not test it against data.",
  hyvarinen: "A self-published model with assumed start-line and speed errors gives 0.5 m past for a 3 m putt at stimp 10 on a 2% slope.",
});

// ------------------------------------------------------------------ number formats (export.py mirrors these)

function units(x, dp) {
  return Math.floor(Math.abs(x) * Math.pow(10, dp) + 0.5 + 1e-9);
}
export function fmtAbs(x, dp) {
  const k = units(x, dp);
  if (dp === 0) return String(k);
  const p = Math.pow(10, dp);
  return `${Math.floor(k / p)}.${String(k % p).padStart(dp, "0")}`;
}
export function fmt(x, dp) {
  return (x < 0 && units(x, dp) !== 0 ? MINUS : "") + fmtAbs(x, dp);
}
export function trim(x, dp) {
  let s = fmt(x, dp);
  if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
  return s;
}

const NUM_RE = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;
function num(v) {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  if (!NUM_RE.test(s)) return null;
  const x = Number(s);
  return Number.isFinite(x) ? x : null;
}
const clamp = (x, r) => Math.min(Math.max(x, r[0]), r[1]);

/** URL query (without "?") to page state. Out of range clamps; malformed or missing falls back to the default. */
export function parseQuery(q) {
  const p = new URLSearchParams(q || "");
  const get = (k) => (p.has(k) ? p.getAll(k).pop() : undefined);
  const st = {};
  for (const k of ["s", "d", "p", "r", "o"]) {
    const x = num(get(k));
    st[k] = x === null ? DEFAULTS[k] : clamp(x, RANGES[k]) + 0; // + 0 turns -0 into 0
  }
  st.m = get("m") === "1";
  st.mph = get("mph") === "1";
  return st;
}

/** Page state to a URL query, defaults left out. */
export function toQuery(st) {
  const p = [];
  for (const k of ["s", "d", "p", "r", "o"]) if (st[k] !== DEFAULTS[k]) p.push([k, st[k]]);
  if (st.m) p.push(["m", 1]);
  if (st.mph) p.push(["mph", 1]);
  return p.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join("&");
}

/** State in model units, clamped so float products never fall outside the model's ranges. */
export function modelArgs(st) {
  return {
    stimp: st.s,
    length_m: clamp(st.d * FT, LENGTH_M),
    slope_pct: st.p,
    roll_m: clamp(st.r * IN, ROLL_M),
    offset_m: clamp(st.o / 1000, OFFSET_M),
  };
}

// ------------------------------------------------------------------ unit texts

export const speedText = (v, mph) => (mph ? fmt(v * MPS_TO_MPH, 1) : fmt(v, 2));
/** A distance in metres: metres to 2 decimals, or whole inches under 48 in, else feet to 1 decimal. */
export function distText(m, metric) {
  if (metric) return `${fmt(m, 2)} m`;
  const k = units(m / IN, 0);
  if (k < 48) return `${k} in`;
  return `${trim(Math.abs(m) / FT, 1)} ft`;
}
/** A width in metres: cm to 1 decimal, inches in brackets when metric is off. */
export function widthText(m, metric) {
  return metric ? `${fmt(m * 100, 1)} cm` : `${fmt(m * 100, 1)} cm (${fmt(m / IN, 1)} in)`;
}
/** "a 4%" or "an 8%": the article a number or word takes, then the word. */
export function anA(word, capital = false) {
  const an = /^(8|11(?![\d.])|18(?![\d.]))/.test(word);
  const art = an ? "an" : "a";
  return `${capital ? art[0].toUpperCase() + art.slice(1) : art} ${word}`;
}
export const gradeText = (p) => `${trim(Math.abs(p), 1)}%`;
export function slopeWords(p) {
  if (units(p, 1) === 0) return "level";
  return `${gradeText(p)} ${p > 0 ? "uphill" : "downhill"}`;
}
/** Where a ball ends against the hole, from a roll-past in metres (negative: short). */
export function endText(rp, metric) {
  if (rp === null) return "does not stop";
  const zero = metric ? units(rp, 2) === 0 : units(rp / IN, 0) === 0;
  if (zero) return "dies at the hole";
  return rp < 0 ? `stops ${distText(-rp, metric)} short` : `${distText(rp, metric)} past`;
}

/** Everything the page prints for a state. */
export function pageView(st) {
  const metric = st.m, mph = st.mph;
  const su = mph ? "mph" : "m/s";
  const a = modelArgs(st);
  const pl = plan(a.stimp, a.length_m, a.roll_m, a.slope_pct, a.offset_m);
  const ok = pl.status === "ok";
  const spd = (v) => speedText(v, mph);
  const dist = (m) => distText(m, metric);
  const wid = (m) => widthText(m, metric);
  const sText = trim(st.s, 2);
  const lenText = dist(a.length_m);
  const rollText = dist(a.roll_m);
  const slope = slopeWords(st.p);
  const green = `stimp ${sText}`;
  const aSlope = anA(slope);
  const v = {
    status: pl.status,
    speed_unit: su,
    dist_unit: metric ? "m" : "ft",
    s_text: sText,
    d_field: metric ? fmt(a.length_m, 2) : trim(st.d, 2),
    p_field: trim(st.p, 1),
    r_field: metric ? fmt(a.roll_m, 2) : trim(st.r, 1),
    o_field: trim(st.o, 1),
    len_text: lenText,
    roll_text: rollText,
    slope_text: slope,
    offset_text: `${trim(st.o, 1)} mm`,
    off_center: st.o > 0,
    putt_text: `${lenText} putt, ${slope}, ${green}, ${rollText} past`,
    capture_text: spd(pl.capture_speed),
    limit_center_text: spd(VC0),
    hole_d_text: wid(HOLE_D_M),
    no_stop_grade_text: `${fmt(pl.no_stop_grade_pct, 1)}%`,
    steep: pl.steep_hole,
    steep_text: pl.steep_hole
      ? `${anA(gradeText(st.p), true)} grade is past the ${trim(HOLE_GRADE_GUIDE_PCT, 1)}% that USGA Green Section guidance, cited in S16, calls too steep for a hole at stimp 10.`
      : "",
    roll_note: st.r === 17 ? "17 in is the figure Pelz names, a vendor claim with no data shown (S10). No source measured a best roll-past."
      : st.r === 18 ? "18 in is Grober's calculation convention (S2). No source measured a best roll-past." : "",
  };

  const where = st.o > 0 ? `A ball ${v.offset_text} off center` : "A centered ball";
  if (ok) {
    v.hole_speed_text = spd(pl.hole_speed);
    v.launch_text = spd(pl.launch_speed);
    v.width_text = wid(pl.effective_width_m);
    v.captured = pl.captured;
    v.verdict_text = pl.captured ? "drops" : "lips out";
    let head = `To finish ${rollText} past from ${lenText} on ${aSlope} ${green} green, the ball reaches the hole at ${v.hole_speed_text} ${su} and leaves the putter at ${v.launch_text} ${su}.`;
    if (pl.effective_width_m > 0) head += ` At that speed the hole catches it across ${v.width_text} of its ${v.hole_d_text} width.`;
    else head += ` At that speed no part of the hole catches it.`;
    if (st.o > 0) {
      head += pl.captured
        ? ` ${where} drops up to ${v.capture_text} ${su}, so this one drops.`
        : ` ${where} drops up to ${v.capture_text} ${su}, so this one lips out.`;
    } else if (!pl.captured) head += ` It arrives above the ${v.limit_center_text} ${su} limit, so even a centered ball lips out.`;
    v.headline = head;
    v.reason_text = "";
  } else {
    v.hole_speed_text = "";
    v.launch_text = "";
    v.width_text = "";
    v.captured = null;
    v.verdict_text = "does not stop";
    v.headline = `On ${aSlope} grade at ${green}, the ball does not stop.`;
    v.reason_text = `From ${v.no_stop_grade_text} downhill on this green, the slope's pull beats the green's drag, so a putt keeps rolling past any hole.`;
  }

  // ladder
  const maxC = maxRollPast(a.stimp, a.slope_pct, 0);
  v.ladder = pl.ladder.map((x) => ({
    roll_in: x.roll_in,
    label: x.roll_in === 36 && !metric ? "3 ft" : x.roll_in === 72 && !metric ? "6 ft" : dist(x.roll_m),
    note: RUNG_NOTE[x.roll_in] || "",
    chosen: Math.abs(st.r - x.roll_in) < 1e-9,
    launch_text: ok ? spd(x.launch_speed) : "",
    hole_text: ok ? spd(x.hole_speed) : "",
    width_cm_text: ok ? fmt(x.effective_width_m * 100, 1) : "",
    captured: x.captured,
    verdict_text: !ok ? "does not stop" : x.captured ? "drops" : "lips out at this speed",
  }));
  if (ok) {
    let lim = `A centered ball reaches the ${v.limit_center_text} ${su} limit at ${dist(maxC)} past on this green and slope. Past that it lips out.`;
    if (st.o > 0) lim += ` At ${v.offset_text} off center the limit is ${v.capture_text} ${su}, reached at ${dist(pl.max_roll_past_m)} past.`;
    v.ladder_limit_text = lim;
  } else {
    v.ladder_limit_text = `The ball does not stop on ${aSlope} grade at ${green}, so no roll-past applies.`;
  }

  // same stroke, other greens
  if (ok) {
    v.greens_lead = `Your stroke for ${rollText} past at ${green} leaves the putter at ${v.launch_text} ${su}. The same stroke, ${slope}, on other greens:`;
    v.greens = pl.same_stroke.map((x) => ({
      stimp_text: trim(x.stimp, 1),
      yours: Math.abs(x.stimp - st.s) < 1e-9,
      end_text: endText(x.stops ? x.roll_past_m : null, metric),
      short: x.roll_past_m !== null && x.roll_past_m < 0,
    }));
  } else {
    v.greens_lead = `On ${aSlope} grade at ${green} the ball does not stop, so no stroke finishes near the hole to compare.`;
    v.greens = [];
  }

  // slope panel
  v.slope_lead = ok
    ? `${lenText} putt at ${green}. Speeds for ${rollText} past on each grade, and where your own ${v.launch_text} ${su} stroke ends.`
    : `${lenText} putt at ${green}. Speeds for ${rollText} past on each grade. Your own putt does not stop, so it has no stroke to carry across.`;
  v.slope_rows = pl.slope_panel.map((x) => ({
    grade_text: units(x.slope_pct, 1) === 0 ? "Level" : `${gradeText(x.slope_pct)} ${x.slope_pct > 0 ? "up" : "down"}`,
    yours: Math.abs(x.slope_pct - st.p) < 1e-9,
    launch_text: x.stops ? spd(x.launch_speed) : "does not stop",
    hole_text: x.stops ? spd(x.hole_speed) : "does not stop",
    same_text: ok ? endText(x.same_stroke_roll_past_m, metric) : "no stroke",
    beyond_guide: Math.abs(x.slope_pct) > HOLE_GRADE_GUIDE_PCT,
  }));
  v.no_stop_line = `On a stimp ${sText} green the ball does not stop on a downhill of ${v.no_stop_grade_text} or more (S1, eq. 18).`;

  // claims
  v.claims = CLAIMS.map((c) => {
    const x = ok ? plan(a.stimp, a.length_m, c.roll_m, a.slope_pct, a.offset_m) : null;
    return {
      key: c.key,
      who: c.who,
      kind: c.kind,
      src: CLAIM_SRC[c.key],
      figure_text: CLAIM_FIGURE[c.key],
      note: CLAIM_NOTE[c.key],
      yours_text: ok
        ? `On your putt: ${spd(x.hole_speed)} ${su} at the hole, ${wid(x.effective_width_m)} catch width.`
        : "On your putt: the ball does not stop.",
    };
  });

  // drill
  if (ok) {
    const lad = (k) => pl.ladder.find((x) => x.roll_in === k);
    const cmp = st.r < 36 ? lad(36) : lad(6);
    const cmpText = cmp.roll_in === 36 && !metric ? "3 ft" : dist(cmp.roll_m);
    const dead = lad(0);
    let deadLine = `A ball that dies at the hole from ${lenText} leaves the putter at ${spd(dead.launch_speed)} ${su}.`;
    if (Math.abs(st.d - st.s) < 1e-9 && units(st.p, 1) === 0) deadLine = `A ball that dies at the hole from ${lenText} leaves the putter at ${spd(dead.launch_speed)} ${su}, the Stimpmeter's own exit speed (S1), since the putt length equals the stimp.`;
    v.drill = [
      `Push a tee into the green ${rollText} past the hole, on the line of a straight ${slope} putt.`,
      `From ${lenText}, roll five balls to finish between the hole and the tee. Each leaves the putter at about ${v.launch_text} ${su} and reaches the hole near ${v.hole_speed_text} ${su}.`,
      `Move the tee to ${cmpText} past and roll five more. That stroke leaves the putter at ${spd(cmp.launch_speed)} ${su} and the hole catches it across ${wid(cmp.effective_width_m)}.`,
      deadLine,
    ];
  } else {
    v.drill = [
      `On ${aSlope} grade at ${green} the ball does not stop, so the drill needs a flatter line.`,
      `Pick a line under ${v.no_stop_grade_text} downhill on this green and the drill comes back.`,
    ];
  }
  return v;
}
