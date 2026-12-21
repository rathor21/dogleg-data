/*
 * Tool 010: page state and every text the page prints, with no DOM.
 * app.js renders it; tests/parity.mjs checks it against analysis/010-tee-height/results/published.json,
 * which export.py writes from the same logic in Python (page_view). Change one, change both.
 */

import {
  SETS, DEFAULT_SET, TEE_INPUT_IN, TESTED_RANGE_IN, CLUB_SPEED_MPH, ATTACK_DEG, STRIKE_UP_MM, FACE_HEIGHT_MM,
  DEFAULT_FACE_HEIGHT_MM, MM_PER_IN, YD_TO_M, shift, inTestedRange, ruleOfThumbIn,
} from "./tee.js";

export const MINUS = "\u2212";
export const DEFAULTS = Object.freeze({ cs: 95, u: 1.3, fh: DEFAULT_FACE_HEIGHT_MM, set: DEFAULT_SET });

// Measured carry per inch as the source prints it (S6); the derived men Phase I value to one decimal.
export const MEASURED_TEXT = Object.freeze({ men_p1_all: "12.2", men_p1_driver: "5.94", men_p2: "12.8", women_p2: "27.2" });
// Club speed per inch and its spread, as S6 gives them.
export const CLUB_NOTE = Object.freeze({
  men_p1_all: "The test saw club speed change by 0.4 mph per inch (sd larger than the mean). The model holds your club speed.",
  men_p1_driver: "The test saw club speed change by 0.021 mph per inch (sd 0.339, larger than the mean). The model holds your club speed.",
  men_p2: "The test saw club speed change by 0.58 mph per inch (sd 0.73, larger than the mean). The model holds your club speed.",
  women_p2: "The test saw club speed change by 1.3 mph per inch (sd 0.8). The model holds your club speed.",
});
export const SET_NAME = Object.freeze({
  men_p1_all: "Men Phase I, all 9",
  men_p1_driver: "Men Phase I, driver only",
  men_p2: "Men Phase II",
  women_p2: "Women Phase II",
});
export const SET_SAMPLE = Object.freeze({
  men_p1_all: "9 men, driver; 6 of the 9 slopes include shots off turf",
  men_p1_driver: "n = 3 men, driver only, no turf shots",
  men_p2: "7 men, driver and 3-wood mixed",
  women_p2: "7 players, driver and 3-wood mixed",
});

// ------------------------------------------------------------------ number formats (export.py mirrors these)

function units(x, dp) {
  return Math.floor(Math.abs(x) * Math.pow(10, dp) + 0.5 + 1e-9);
}
/** abs(x) to dp decimals, half away from zero. */
export function fmtAbs(x, dp) {
  const k = units(x, dp);
  if (dp === 0) return String(k);
  const p = Math.pow(10, dp);
  return `${Math.floor(k / p)}.${String(k % p).padStart(dp, "0")}`;
}
export function fmt(x, dp) {
  return (x < 0 && units(x, dp) !== 0 ? MINUS : "") + fmtAbs(x, dp);
}
export function signed(x, dp) {
  if (units(x, dp) === 0) return fmtAbs(0, dp);
  return (x > 0 ? "+" : MINUS) + fmtAbs(x, dp);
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
const inside = (x, r) => x !== null && r[0] <= x && x <= r[1];

/** URL query (without "?") to page state. Bad or missing values fall back to the defaults. */
export function parseQuery(q) {
  const p = new URLSearchParams(q || "");
  const get = (k) => (p.has(k) ? p.getAll(k).pop() : undefined);
  const cs = num(get("cs"));
  const u = num(get("u"));
  const t = num(get("t"));
  const a = num(get("a"));
  const sh = num(get("sh"));
  const fh = num(get("fh"));
  const set = get("set");
  const st = {};
  st.cs = inside(cs, CLUB_SPEED_MPH) ? cs : DEFAULTS.cs;
  st.u = inside(u, TEE_INPUT_IN) ? u : DEFAULTS.u;
  st.t = inside(t, TEE_INPUT_IN) ? t : st.u;
  st.a = inside(a, ATTACK_DEG) ? a : null;
  st.sh = inside(sh, STRIKE_UP_MM) ? sh : null;
  st.set = typeof set === "string" && Object.prototype.hasOwnProperty.call(SETS, set) ? set : DEFAULTS.set;
  st.fh = inside(fh, FACE_HEIGHT_MM) ? fh : DEFAULTS.fh;
  st.mm = get("mm") === "1";
  st.m = get("m") === "1";
  return st;
}

/** Page state to a URL query, defaults left out. */
export function toQuery(st) {
  const p = [];
  if (st.cs !== DEFAULTS.cs) p.push(["cs", st.cs]);
  if (st.u !== DEFAULTS.u) p.push(["u", st.u]);
  if (st.t !== st.u) p.push(["t", st.t]);
  if (st.a !== null) p.push(["a", st.a]);
  if (st.sh !== null) p.push(["sh", st.sh]);
  if (st.set !== DEFAULTS.set) p.push(["set", st.set]);
  if (st.fh !== DEFAULTS.fh) p.push(["fh", st.fh]);
  if (st.mm) p.push(["mm", 1]);
  if (st.m) p.push(["m", 1]);
  return p.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join("&");
}

/** Tee height text: whole mm, or inches to 2 decimals with one trailing zero dropped (1.3, 1.0, 0.85). */
export function teeText(inches, mm) {
  if (mm) return fmt(inches * MM_PER_IN, 0);
  const s = fmt(inches, 2);
  return s.endsWith("0") ? s.slice(0, -1) : s;
}
export const distOf = (yd, m) => (m ? yd * YD_TO_M : yd);
export function strikePosText(mmUp) {
  if (units(mmUp, 1) === 0) return "at center";
  return `${fmtAbs(mmUp, 1)} mm ${mmUp > 0 ? "above" : "below"} center`;
}

/**
 * Everything the page prints for a state. tee is createTee(model, data). Raw values sit beside
 * the texts so the side view can draw them.
 */
export function pageView(tee, st) {
  const tu = st.mm ? "mm" : "in";
  const du = st.m ? "m" : "yd";
  const S = SETS[st.set];
  const opts = { attack: st.a, strikeUp: st.sh === null ? 0.0 : st.sh, set: st.set };
  const b = tee.baseDelivery(st.cs, st.a);
  const s = shift(st.u, st.t, st.set);
  const up0 = opts.strikeUp;
  const v = {
    tee_unit: tu,
    dist_unit: du,
    cs_text: trim(st.cs, 1),
    u_text: teeText(st.u, st.mm),
    t_text: teeText(st.t, st.mm),
    a_text: st.a === null ? "" : (st.a > 0 ? "+" : "") + trim(st.a, 1),
    a_default_text: fmt(b.attack, 1),
    sh_text: st.sh === null ? "" : (st.sh > 0 ? "+" : "") + trim(st.sh, 1),
    fh_text: trim(st.fh, 2),
    set: st.set,
    set_name: SET_NAME[st.set],
    set_sample: SET_SAMPLE[st.set],
    set_n: S.n,
    set_mixed: st.set === "men_p2" || st.set === "women_p2",
    set_turf: st.set === "men_p1_all",
    equal: units(st.t - st.u, 6) === 0,
    lower: st.t < st.u,
    strike_change_text: fmtAbs(s.strike_mm, 1),
    attack_change_text: fmtAbs(s.attack_deg, 1),
    strike_usual_mm: up0,
    strike_new_mm: up0 + s.strike_mm,
    strike_usual_text: strikePosText(up0),
    strike_new_text: strikePosText(up0 + s.strike_mm),
    attack_usual_text: fmt(b.attack, 1),
    attack_new_text: fmt(b.attack + s.attack_deg, 1),
    u_tested: inTestedRange(st.u),
    t_tested: inTestedRange(st.t),
    thumb_in: ruleOfThumbIn(st.fh),
  };
  v.thumb_text = teeText(v.thumb_in, st.mm);
  const usual = tee.teeShot(st.cs, st.u, st.u, opts);
  v.carry_usual = usual.carry_yd;
  v.carry_usual_text = fmt(distOf(usual.carry_yd, st.m), 0);
  v.total_usual_text = fmt(distOf(usual.total_yd, st.m), 0);
  let c = null;
  try {
    c = tee.compare(st.cs, st.u, st.t, opts);
  } catch (e) {
    if (!(e && e.name === "ValueError")) throw e;
  }
  v.model_ok = c !== null;
  if (c) {
    v.carry_new_text = fmt(distOf(c.new.carry_yd, st.m), 0);
    v.total_new_text = fmt(distOf(c.new.total_yd, st.m), 0);
    v.change_text = signed(distOf(c.carry_change_yd, st.m), 1);
    v.total_change_text = signed(distOf(c.total_change_yd, st.m), 1);
    v.strike_part_text = signed(distOf(c.strike_part_yd, st.m), 1);
    v.attack_part_text = signed(distOf(c.attack_part_yd, st.m), 1);
    v.overlap_text = signed(distOf(c.interaction_yd, st.m), 1);
    v.strike_part = c.strike_part_yd;
    v.attack_part = c.attack_part_yd;
    v.carry_change = c.carry_change_yd;
  }
  const from = `${v.u_text} ${tu}`;
  const to = `${v.t_text} ${tu}`;
  if (v.equal) {
    v.headline = `At ${from}, the model carries a ${v.cs_text} mph drive ${v.carry_usual_text} ${du}. Drag the new tee height to see what a change does.`;
  } else {
    const dir = v.lower ? "down" : "up";
    const lead = `${v.lower ? "Lowering" : "Raising"} your tee from ${from} to ${to} moves your strike about ${v.strike_change_text} mm ${dir} the face and your attack angle about ${v.attack_change_text} deg ${dir}.`;
    v.headline = v.model_ok
      ? `${lead} Modeled carry: ${v.carry_usual_text} to ${v.carry_new_text} ${du}.`
      : `${lead} The ball flight model has no result for this change.`;
  }
  // per inch check
  let perInch = null;
  try {
    perInch = tee.modeledCarryPerInch(st.cs, st.u, opts);
  } catch (e) {
    if (!(e && e.name === "ValueError")) throw e;
  }
  v.per_inch_ok = perInch !== null;
  v.per_inch_modeled = perInch;
  v.per_inch_modeled_text = perInch === null ? "" : fmt(distOf(perInch, st.m), 1);
  v.per_inch_measured_text = st.m ? fmt(S.carry_yd_per_in * YD_TO_M, 1) : MEASURED_TEXT[st.set];
  v.per_inch_larger = perInch === null ? "" : (S.carry_yd_per_in > perInch ? "measured" : "modeled");
  v.club_note = CLUB_NOTE[st.set];
  return v;
}

export { SETS, DEFAULT_SET, TESTED_RANGE_IN, MM_PER_IN };
