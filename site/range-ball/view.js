/*
 * Tool 014: page state and every text the page prints, with no DOM.
 * app.js renders it; tests/parity.mjs checks it against analysis/014-range-ball/results/published.json,
 * which export.py writes from the same logic in Python (page_view). Change one, change both.
 */

import {
  TESTS, OFFSETS, LAUNCH, GROUPS, BALLS, CONVERTS, CARRY_INPUT, DEFAULT_CARRY_YD, DEFAULT_GROUP, FLAG_PCT, S1_CLUB,
  ratios, band, convert, flightCheck, speedAlone,
} from "./rangeball.js";

export const MINUS = "\u2212";
export const YD_M = 0.9144; // one yard in metres, by definition

export const GROUP_LABEL = Object.freeze({ driver: "Driver", mid: "Mid iron", wedge: "Wedge" });
export const GROUP_CLUBS = Object.freeze({ driver: "", mid: "5- to 7-iron", wedge: "PW and 50\u00b0" });
const GROUP_NOUN = { driver: "driver", mid: "mid iron", wedge: "wedge" };
export const CLUB_TEXT = Object.freeze({ driver: "driver", "7i": "7-iron", "6i": "6-iron", pw: "PW", 50: "50\u00b0 wedge" });
const METHOD_TEXT = { S1: "camera monitor", S2: "camera monitor", S4: "monitor not named" };
const CAMERA = ["S1", "S2"];
const S3_CLUB = { driver: "driver, 95 and 105 mph", mid: "5-iron, 85 mph", wedge: "PW, 80 mph" };
export const BALL_LABEL = Object.freeze({ standard: "Standard practice ball", limited: "Limited flight", unsure: "Not sure" });
export const CONVERTS_LABEL = Object.freeze({ yes: "Yes", no: "No", unsure: "Not sure" });
const COUNT_WORD = { 1: "One", 2: "Two", 3: "Three" };

// ------------------------------------------------------------------ number formats (export.py mirrors these)

function units(x, dp) {
  return Math.floor(Math.abs(x) * Math.pow(10, dp) + 0.5 + 1e-9);
}
const group3 = (k) => String(k).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
export function fmt(x, dp) {
  const k = units(x, dp);
  const sign = x < 0 && k !== 0 ? MINUS : "";
  if (dp === 0) return sign + group3(k);
  const p = Math.pow(10, dp);
  return `${sign}${group3(Math.floor(k / p))}.${String(k % p).padStart(dp, "0")}`;
}
export function trim(x, dp) {
  let s = fmt(x, dp);
  if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
  return s;
}
function signed(x, dp) {
  const s = fmt(x, dp);
  return s.startsWith(MINUS) || units(x, dp) === 0 ? s : `+${s}`;
}

const NUM_RE = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;
function num(v) {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  if (!NUM_RE.test(s)) return null;
  const x = Number(s);
  return Number.isFinite(x) ? x : null;
}

// ------------------------------------------------------------------ URL state

/** URL query (without "?") to page state. A bad or missing value falls back to its default. */
export function parseQuery(q) {
  const p = new URLSearchParams(q || "");
  const get = (k) => (p.has(k) ? p.getAll(k).pop() : undefined);
  const c = num(get("c"));
  return {
    g: GROUPS.includes(get("g")) ? get("g") : DEFAULT_GROUP,
    c: c !== null && c >= CARRY_INPUT[0] && c <= CARRY_INPUT[1] ? c : DEFAULT_CARRY_YD,
    b: BALLS.includes(get("b")) ? get("b") : "unsure",
    s: CONVERTS.includes(get("s")) ? get("s") : "unsure",
    m: get("m") === "1",
  };
}

/** Page state to a URL query: defaults left out, carry in yards. */
export function toQuery(st) {
  const p = [];
  if (st.g !== DEFAULT_GROUP) p.push(`g=${st.g}`);
  if (st.c !== DEFAULT_CARRY_YD) p.push(`c=${Number(st.c.toFixed(6))}`);
  if (st.b !== "unsure") p.push(`b=${st.b}`);
  if (st.s !== "unsure") p.push(`s=${st.s}`);
  if (st.m) p.push("m=1");
  return p.join("&");
}

// The flight rows do not depend on the inputs: fly them once per model.
const flown = new WeakMap();
function flights(model) {
  if (!flown.has(model)) {
    flown.set(model, { rows: flightCheck(model), speed: Object.fromEntries(GROUPS.map((g) => [g, speedAlone(model, g)])) });
  }
  return flown.get(model);
}

// ------------------------------------------------------------------ the page

/** Everything the page prints for a state. model: the 004 ball flight model (flight.js). */
export function pageView(st, model) {
  const metric = st.m;
  const u = metric ? "m" : "yd";
  const uWord = metric ? "metre" : "yard";
  const uWords = metric ? "metres" : "yards";
  const conv = (yd) => (metric ? yd * YD_M : yd);
  const ln = (yd) => fmt(conv(yd), 0);

  const g = st.g, c = st.c;
  const x = convert(g, c, st.b, st.s);
  const state = x.state;
  const b = band(g, c);
  const lo = ln(b.lo_yd), hi = ln(b.hi_yd);
  const bandText = lo === hi ? lo : `${lo} to ${hi}`;
  const cText = metric ? fmt(conv(c), 0) : trim(c, 1);
  const noun = GROUP_NOUN[g];
  const v = {
    unit: u, metric, group: g, ball: st.b, converts: st.s, state, disagree: x.disagree, carry_yd: c,
    carry_text: cText, carry_field: cText, group_label: GROUP_LABEL[g], group_clubs: GROUP_CLUBS[g],
    ball_label: BALL_LABEL[st.b], converts_label: CONVERTS_LABEL[st.s], band_text: bandText,
  };

  const pts = b.points;
  const srcs = pts.map((p) => p.source);
  const n = pts.length;
  const how = srcs.every((s) => CAMERA.includes(s)) ? "camera launch monitors" : "launch monitors";
  const count = `${COUNT_WORD[n]} tests, ${n === 2 ? "both" : "all"} on ${how} (${srcs.join(", ")}).`;
  if (state === "band") {
    v.big_label = "Course carry, premium ball";
    v.big_text = bandText;
    v.big_unit = u;
    v.headline = `A ${cText}-${uWord} range carry with a ${noun} works out to about ${bandText} ${uWords} with a premium ball. ${count}`;
  } else if (state === "no_correction") {
    v.big_label = "Course carry, no correction needed";
    v.big_text = cText;
    v.big_unit = u;
    v.headline = `Your bay screen already converts to a premium ball, so your ${cText}-${uWord} ${noun} carry is your course carry (S5 to S7).`;
  } else {
    v.big_label = "Limited flight ball";
    v.big_text = "No number";
    v.big_unit = "";
    v.headline = `No test measured a limited flight ball, so the tool gives no course carry for your ${cText}-${uWord} range ${noun} shot.`;
  }
  v.limited_note = state === "limited"
    ? "TrackMan puts a limited flight ball at 2 percent or more less ball speed than a premium ball (S5). One seller claims about 30 percent less distance (S10, a seller claim with no test method)."
    : "";
  v.ball_note = state === "band" && st.b === "unsure"
    ? "Not sure of the ball? The band assumes a standard practice ball. A limited flight ball flies shorter still, by an amount no test measured."
    : "";

  const off = OFFSETS[g];
  const offText = `${ln(Math.abs(off))} ${u}`;
  v.warning = x.disagree
    ? `Tests disagree on direction. The S3 robot had the range ball ${offText} longer with a PW; S1 and S4 had it shorter. Spin split too: the S1 range ball spun more, the S3 one half as much, the S4 one about 400 rpm less.`
    : "";

  const shots = Object.fromEntries(TESTS.map((t) => [t.id, t.shots]));
  v.points = pts.map((p) => ({
    id: p.id, source: p.source, club_text: CLUB_TEXT[p.club], method_text: METHOD_TEXT[p.source],
    shots_text: shots[p.id] === null ? "" : `${shots[p.id]} shots per ball`,
    carry_text: ln(p.carry_yd),
  }));
  v.s3 = { carry_text: ln(b.s3_yd), club_text: S3_CLUB[g], gap_text: `range ball ${offText} ${off > 0 ? "shorter" : "longer"}` };
  v.strip_label = { band: "Course carry by test, for your range carry", no_correction: "If your screen did not convert", limited: "No test covers limited flight" }[state];
  v.strip_empty = state === "limited"
    ? "Pick standard practice ball or not sure above to see each test. No test here measured a limited flight ball."
    : "";
  v.strip_band = `Band ${bandText} ${u}, ${COUNT_WORD[n].toLowerCase()} tests`;

  // why: the launch table and the flight check
  const fl = flights(model);
  const fc = fl.rows;
  const inGroup = { driver: ["driver"], mid: ["7i", "6i"], wedge: ["pw"] }[g];
  v.why_rows = fc.map((r, i) => {
    const row = LAUNCH[i];
    return {
      source: r.source, club_text: CLUB_TEXT[r.club], ball_text: r.ball === "premium" ? "Premium" : "Range",
      speed_text: fmt(row[3], 1), launch_text: fmt(row[4], 1), spin_text: fmt(row[5], 0),
      printed_text: fmt(conv(r.printed_yd), 0),
      modeled_text: ln(r.modeled_yd), diff_text: `${signed(r.diff_pct, 1)}%`,
      flagged: r.flagged, mine: inGroup.includes(r.club),
    };
  });
  const pcts = fc.map((r) => Math.abs(r.diff_pct));
  const club = S1_CLUB[g];
  const s1 = fc.filter((r) => r.source === "S1" && r.club === club);
  const modGap = s1[0].modeled_yd - s1[1].modeled_yd, prnGap = s1[0].printed_yd - s1[1].printed_yd;
  v.why_lead = `The lab model flies every printed row ${fmt(Math.min(...pcts), 1)} to ${fmt(Math.max(...pcts), 1)} percent short. `
    + `Both balls move together, so with the S1 ${CLUB_TEXT[club]} the modeled gap is ${fmt(conv(modGap), 1)} ${u} against ${fmt(conv(prnGap), 1)} ${u} printed.`;
  const nFlag = fc.filter((r) => r.flagged).length;
  v.why_flag = `Flagged: the model misses ${nFlag} rows by more than ${trim(FLAG_PCT, 1)} percent of the printed carry.`;
  const sa = fl.speed[g];
  v.speed_text = `The S1 ${CLUB_TEXT[club]} premium row flies ${ln(sa.base_yd)} ${u} in the model. With 2 percent less ball speed and the same launch and spin, it flies ${ln(sa.slow_yd)} ${u}, ${fmt(conv(sa.loss_yd), 1)} ${u} shorter.`;

  // coach card
  const gaps = ratios(g).map((r) => r.gap_pct);
  const gLo = fmt(Math.min(...gaps), 0), gHi = fmt(Math.max(...gaps), 0);
  const caution = {
    driver: `Tests split from ${gLo} to ${gHi} percent shorter. S4 traced most of its gap to mishits.`,
    mid: `Both tests had the range ball ${gLo} to ${gHi} percent shorter.`,
    wedge: `Tests disagree on direction: the S3 robot had the range ball ${offText} longer.`,
  }[g];
  const course = { band: `${bandText} ${u}, premium ball`, no_correction: `${cText} ${u}, the screen converts`, limited: "No number for limited flight" }[state];
  const groupFull = GROUP_CLUBS[g] ? `${GROUP_LABEL[g]} (${GROUP_CLUBS[g]})` : GROUP_LABEL[g];
  v.group_full = groupFull;
  // The caution comes before the course carry, as the wedge warning comes before the band.
  v.coach = [["Club group", groupFull], ["Range carry", `${cText} ${u}, range ball`], ["Caution", caution], ["Course carry", course]];
  return v;
}
