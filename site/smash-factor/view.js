/*
 * Tool 011: page state and every text the page prints, with no DOM.
 * app.js renders it; tests/parity.mjs checks it against analysis/011-smash-factor/results/published.json,
 * which export.py writes from the same logic in Python (page_view). Change one, change both.
 */

import {
  CLUBS, GROUPS, RUNGS, TOUR_SMASH, CLUB_SPEED_MPH, SMASH_INPUT, MPH_TO_MS, ROBOT_CENTER_MPH, ROBOT_CLUB_SPEED_MPH,
  DEFAULT_CLUB, DEFAULT_GROUP, DEFAULT_RUNG_BY_GROUP,
} from "./smash.js";

export const MINUS = "\u2212";
export const YD_TO_M = 0.9144;
export const MONITORS = Object.freeze(["radar", "camera"]);
export const DEFAULTS = Object.freeze({ c: DEFAULT_CLUB, cs: 94, bs: 133, g: DEFAULT_GROUP, mon: "radar" });

export const CLUB_NAME = Object.freeze({
  driver: "driver", "3w": "3 wood", "5w": "5 wood", hybrid: "hybrid", "3i": "3 iron", "4i": "4 iron",
  "5i": "5 iron", "6i": "6 iron", "7i": "7 iron", "8i": "8 iron", "9i": "9 iron", pw: "pitching wedge",
});
const COLUMN_NAME = Object.freeze({
  scratch: "scratch or better", 5: "5 handicap", 10: "10 handicap", "14.5": "average golfer (14.5)",
  bogey: "bogey golfer", 15: "15 handicap",
});
export const WARN_TEXT = "Above every published average. Check the reading.";
export const NO_BENCHMARK_TEXT = "No published amateur benchmark exists for this club.";
export const RATIO_NOTE = "TrackMan's average golfer swings 94 mph and makes 133 mph of ball speed, a ratio of 1.415, yet "
  + "TrackMan lists the group's smash as 1.44. An average of ratios need not equal a ratio of averages.";
export const MONITOR_NOTE = Object.freeze({
  radar: "TrackMan, a radar unit, measures club speed at the head's geometric center. Camera units almost "
    + "always measure it at the face center, where their markers sit (S7). So the same strike can show a "
    + "different smash on another device: two radar units read one golfer's 7 iron at 1.33 and 1.29 (S8).",
  camera: "Camera units almost always measure club speed at the face center, where their markers sit. "
    + "TrackMan's radar measures it at the head's geometric center (S7). So your camera's smash need not "
    + "match a TrackMan column: even two radar units read one golfer's 7 iron at 1.33 and 1.29 (S8).",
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
const rungKeys = (g) => RUNGS[g].map((r) => r.key);

/** URL query (without "?") to page state. Bad or missing values fall back to the defaults. */
export function parseQuery(q) {
  const p = new URLSearchParams(q || "");
  const get = (k) => (p.has(k) ? p.getAll(k).pop() : undefined);
  const st = {};
  const c = get("c");
  st.c = CLUBS.includes(c) ? c : DEFAULTS.c;
  const cs = num(get("cs"));
  st.cs = inside(cs, CLUB_SPEED_MPH) ? cs : DEFAULTS.cs;
  const bs = num(get("bs"));
  const sf = num(get("sf"));
  st.sf_mode = false;
  if (bs !== null && bs > 0 && inside(bs / st.cs, SMASH_INPUT)) {
    st.bs = bs;
  } else if (inside(sf, SMASH_INPUT)) {
    st.bs = st.cs * sf;
    st.sf_mode = true;
    st.sf = sf;
  } else {
    const s0 = Math.min(Math.max(DEFAULTS.bs / st.cs, SMASH_INPUT[0]), SMASH_INPUT[1]);
    st.bs = st.cs * s0;
  }
  const g = get("g");
  st.g = GROUPS.includes(g) ? g : DEFAULTS.g;
  const h = get("h");
  st.h = rungKeys(st.g).includes(h) ? h : DEFAULT_RUNG_BY_GROUP[st.g];
  const mon = get("mon");
  st.mon = MONITORS.includes(mon) ? mon : DEFAULTS.mon;
  st.m = get("m") === "1";
  st.ms = get("ms") === "1";
  return st;
}

/** Page state to a URL query, defaults left out. sf replaces bs while the user drives the smash field. */
export function toQuery(st) {
  const p = [];
  if (st.c !== DEFAULTS.c) p.push(["c", st.c]);
  if (st.cs !== DEFAULTS.cs) p.push(["cs", st.cs]);
  if (st.sf_mode) p.push(["sf", st.sf]);
  else if (st.bs !== DEFAULTS.bs) p.push(["bs", st.bs]);
  if (st.g !== DEFAULTS.g) p.push(["g", st.g]);
  if (st.h !== DEFAULT_RUNG_BY_GROUP[st.g]) p.push(["h", st.h]);
  if (st.mon !== DEFAULTS.mon) p.push(["mon", st.mon]);
  if (st.m) p.push(["m", 1]);
  if (st.ms) p.push(["ms", 1]);
  return p.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join("&");
}

export const speedOf = (mph, ms) => (ms ? mph * MPH_TO_MS : mph);
export const distOf = (yd, m) => (m ? yd * YD_TO_M : yd);
/** Input speeds: m/s to 1 decimal, mph to 1 decimal with a trailing .0 dropped. */
export const speedText = (mph, ms) => (ms ? fmt(mph * MPH_TO_MS, 1) : trim(mph, 1));

/** Everything the page prints for a state. sm is createSmash(model, data). */
export function pageView(sm, st) {
  const ms = st.ms, m = st.m;
  const su = ms ? "m/s" : "mph";
  const du = m ? "m" : "yd";
  const club = st.c, g = st.g, cs = st.cs, bs = st.bs;
  const r = sm.price(club, cs, bs, g);
  const driver = club === "driver";
  const chosenKey = driver ? st.h : "tour";
  const v = {
    club,
    club_name: CLUB_NAME[club],
    group: g,
    rung: st.h,
    mon: st.mon,
    speed_unit: su,
    dist_unit: du,
    cs_text: speedText(cs, ms),
    bs_text: speedText(bs, ms),
    smash: r.smash,
    smash_text: fmt(r.smash, 3),
    amateur_benchmark: r.amateur_benchmark,
    above_published: r.above_published,
    warn_text: r.above_published ? WARN_TEXT : "",
    benchmark_note: driver ? "" : NO_BENCHMARK_TEXT,
    user_ball_text: fmt(speedOf(bs, ms), 1),
    user_carry: r.user.carry_yd,
    user_carry_text: fmt(distOf(r.user.carry_yd, m), 0),
    user_total_text: fmt(distOf(r.user.total_yd, m), 0),
    lab_smash_text: fmt(r.user.lab_smash, 3),
    monitor_note: MONITOR_NOTE[st.mon],
    ratio_note: RATIO_NOTE,
  };
  const rows = r.rungs.map((x) => ({
    key: x.key,
    label: x.label,
    smash: x.smash,
    smash_text: fmt(x.smash, 2),
    ball_text: fmt(speedOf(x.ball_speed_mph, ms), 1),
    ball_gain_text: signed(speedOf(x.ball_gain_mph, ms), 1),
    carry_text: fmt(distOf(x.carry_yd, m), 0),
    carry_gain_text: signed(distOf(x.carry_gain_yd, m), 1),
    carry_yd: x.carry_yd,
    chosen: x.key === chosenKey,
  }));
  v.rungs = rows;
  const ch = rows.find((x) => x.chosen);
  v.chosen_smash_text = ch.smash_text;
  v.chosen_label = ch.label;
  const head = `Your smash factor is ${v.smash_text}.`;
  const at = `At ${v.cs_text} ${su}`;
  if (driver) {
    const who = g === "women" ? "women's " : "";
    const name = `the ${who}${COLUMN_NAME[ch.key]} column`;
    const sc = rows[0];
    v.scratch_smash_text = sc.smash_text;
    v.headline = ch.key === "scratch"
      ? `${head} The ${who}${COLUMN_NAME.scratch} column shows ${sc.smash_text}.`
      : `${head} The ${who}${COLUMN_NAME[ch.key]} column shows ${ch.smash_text}; scratch shows ${sc.smash_text}.`;
    let gap = ch.ball_gain_text === signed(0, 1)
      ? `${at}, your ${v.smash_text} matches ${name}'s ${ch.smash_text}: ${ch.ball_text} ${su} of ball speed.`
      : `${at}, ${name}'s ${ch.smash_text} gives ${ch.ball_text} ${su} of ball speed (${ch.ball_gain_text} ${su}) and ${ch.carry_gain_text} ${du} of modeled carry.`;
    if (ch.key !== "scratch") gap += ` Scratch's ${sc.smash_text} gives ${sc.carry_gain_text} ${du}.`;
    v.gap_text = gap;
  } else {
    v.scratch_smash_text = "";
    v.headline = `${head} The PGA Tour average for the ${CLUB_NAME[club]} is ${ch.smash_text}.`;
    v.gap_text = ch.ball_gain_text === signed(0, 1)
      ? `${at}, your ${v.smash_text} matches the Tour ${CLUB_NAME[club]}'s ${ch.smash_text}: ${ch.ball_text} ${su} of ball speed.`
      : `${at}, the Tour ${CLUB_NAME[club]}'s ${ch.smash_text} gives ${ch.ball_text} ${su} of ball speed (${ch.ball_gain_text} ${su}) and ${ch.carry_gain_text} ${du} of modeled carry.`;
  }
  v.tour = CLUBS.map((c) => ({ club: c, club_name: CLUB_NAME[c], smash_text: fmt(TOUR_SMASH[c], 2), chosen: c === club }));
  v.strikes = sm.strikeLosses().map((x) => ({
    position: x.position,
    offset_mm: x.offset_mm,
    lost_mph: x.lost_mph,
    lost_text: fmt(Math.abs(speedOf(x.lost_mph, ms)), ms ? 2 : 1),
    gained: x.lost_mph < 0,
    lost_pct_text: fmt(Math.abs(x.lost_pct), 1),
    lab_pct_text: fmt(x.lab_pct, 1),
  }));
  const lab12 = v.strikes.find((x) => x.offset_mm === 12.7).lab_pct_text;
  const lab25 = v.strikes.find((x) => x.offset_mm === 25.4).lab_pct_text;
  v.lab_line = `The ball flight lab's off-center rule takes ${lab12}% off at 12.7 mm and ${lab25}% at 25.4 mm in any direction. The robot lost less, and more on the heel than the toe.`;
  v.robot_center_text = fmt(speedOf(ROBOT_CENTER_MPH, ms), 1);
  v.robot_cs_text = fmt(speedOf(ROBOT_CLUB_SPEED_MPH, ms), ms ? 1 : 0);
  return v;
}
