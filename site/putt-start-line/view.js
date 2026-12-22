/*
 * Tool 017: page state and every text the page prints, with no DOM.
 * app.js renders it; tests/parity.mjs checks it against analysis/017-putt-start-line/results/published.json,
 * which export.py writes from the same logic in Python (page_view). Change one, change both.
 */

import {
  WF, WF_RANGE, IMPACT_DEG_PER_MM, RH, VS, FT, IN, SPEEDS, PRESETS, URL_M, LEN_FT, FACE, PATH, SD,
  DEFAULT_FT, DEFAULT_M, DEFAULT_PRESET, DEFAULT_SPEED, LADDER_M, LADDER_FT, S3_TOL,
  make, pMake, tolDeg, degText, pctText, missText, roundHalfUp,
} from "./startline.js";

export const MINUS = "\u2212";
// S2: Tour individual SDs, deg, face and path at impact. S10: 31 golfers.
export const S2_SD_FACE = 0.70;
export const S2_SD_PATH = 0.83;
export const S10_N = 31;
export const STIMP_FIRM = 10;

export const PRESET_INFO = Object.freeze({
  tour: Object.freeze({ name: "Tour top", src: "S1's fit", rel: "relative to your aim" }),
  elite: Object.freeze({ name: "Elite", src: "S1 Table I", rel: "relative to your aim" }),
  hcp10: Object.freeze({ name: "10 hcp", src: "S1's fit", rel: "relative to your aim" }),
  amateur: Object.freeze({ name: "Amateur average", src: "S10, derived", rel: "relative to the target, aim included" }),
});

// ------------------------------------------------------------------ number formats (export.py mirrors these)

const units = (x, dp) => Math.floor(Math.abs(x) * Math.pow(10, dp) + 0.5);
/** x rounded half up on its absolute value to dp places, with a typographic minus. */
export function fmt(x, dp) {
  const k = units(x, dp);
  const sign = x < 0 && k !== 0 ? MINUS : "";
  if (dp === 0) return `${sign}${k}`;
  const p = Math.pow(10, dp);
  return `${sign}${Math.floor(k / p)}.${String(k % p).padStart(dp, "0")}`;
}
const paren = (s) => (s.startsWith(MINUS) ? `(${s})` : s);

// ------------------------------------------------------------------ URL state

const NUM_RE = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;
function numOf(v) {
  if (v === null || v === undefined) return null;
  const s = v.trim();
  if (!NUM_RE.test(s)) return null;
  const x = Number(s);
  return Number.isFinite(x) ? x : null;
}
/** x rounded half up to its step when inside box, else null. Never -0. */
function step(x, box, dp) {
  if (x === null || !(box[0] <= x && x <= box[1])) return null;
  return roundHalfUp(x, dp) + 0;
}
export const presetSd = (key) => PRESETS.find(([k]) => k === key)[1];
const PRESET_KEYS = PRESETS.map(([k]) => k);

export function parseQuery(q) {
  const p = new URLSearchParams(q || "");
  const last = (k) => {
    const all = p.getAll(k);
    return all.length ? all[all.length - 1] : null;
  };
  const metric = last("m") === "1";
  let d = numOf(last("d"));
  if (metric) {
    const dd = step(d, URL_M, 1);
    d = dd !== null ? dd : DEFAULT_M;
  } else {
    const dd = step(d, LEN_FT, 0);
    d = dd !== null ? dd : DEFAULT_FT;
  }
  const f = step(numOf(last("f")), FACE, 1);
  const pa = step(numOf(last("p")), PATH, 1);
  const sd = step(numOf(last("sd")), SD, 2);
  const c = last("c");
  const v = last("v");
  return {
    d,
    f: f === null ? 0 : f,
    p: pa === null ? 0 : pa,
    c: PRESET_KEYS.includes(c) ? c : DEFAULT_PRESET,
    sd,
    v: v !== null && Object.prototype.hasOwnProperty.call(SPEEDS, v) ? v : DEFAULT_SPEED,
    m: metric,
  };
}

/** The share link and the address bar: every input. */
export function toQuery(st) {
  const parts = [`d=${st.m ? fmt(st.d, 1) : fmt(st.d, 0)}`];
  if (st.f !== 0) parts.push(`f=${st.f.toFixed(1)}`);
  if (st.p !== 0) parts.push(`p=${st.p.toFixed(1)}`);
  if (st.sd !== null) parts.push(`sd=${st.sd.toFixed(2)}`);
  else parts.push(`c=${st.c}`);
  parts.push(`v=${st.v}`);
  if (st.m) parts.push("m=1");
  return parts.join("&");
}

// ------------------------------------------------------------------ the page

export function pageView(st) {
  const metric = st.m;
  const unit = metric ? "m" : "ft";
  const dM = metric ? st.d : st.d * FT;
  const { f, p: pa, v } = st;
  const typed = st.sd !== null;
  const sd = typed ? st.sd : presetSd(st.c);
  const ln = (x) => (metric ? `${fmt(x, 1)} m` : `${fmt(x, 0)} ft`);
  const L = ln(st.d);
  const r = make(dM, f, pa, sd, v);
  const sdT = fmt(sd, 2);
  let spreadName, spreadShort, spreadNote;
  if (typed) {
    spreadName = `your own spread, ${sdT} deg (your number)`;
    spreadShort = `your number ${sdT} deg`;
    spreadNote = `${sdT} deg: your number. The presets come from S1, relative to your aim, and S10, relative to the target.`;
  } else {
    const info = PRESET_INFO[st.c];
    spreadName = `${st.c !== "hcp10" ? info.name.toLowerCase() : info.name} spread ${sdT} deg (${info.src})`;
    spreadShort = `${info.name} ${sdT} deg, ${info.src}`;
    spreadNote = `${info.name} ${sdT} deg: ${info.src}, ${info.rel}.`;
  }
  const startText = `Starts ${degText(r.start)}`;
  const unitMiss = metric ? "m" : "ft";
  const missWords = (x) => {
    const mt = missText(x.miss_m, unitMiss);
    return `misses ${mt.startsWith("0.0 ") ? `under 0.1 ${mt.split(" ")[1]}` : mt} ${x.side} of the edge`;
  };
  const resultText = r.drops ? "drops" : missWords(r);
  const sideWords = (x, pos, neg) => (x > 0 ? `right (${pos})` : x < 0 ? `left (${neg})` : "square");

  const vw = {
    unit, metric, d: st.d, d_m: dM, face: f, path: pa, sd, typed, preset: st.c, speed: v,
    len_text: L, len_field: metric ? fmt(st.d, 1) : fmt(st.d, 0),
    face_field: fmt(f, 1), path_field: fmt(pa, 1), sd_field: typed ? sdT : "",
    face_side: sideWords(f, "open", "closed"), path_side: sideWords(pa, "in-to-out", "out-to-in"),
    ans_label: `${L} putt \u00b7 ${v} speed \u00b7 ${spreadShort}`,
    start_text: startText, result_text: resultText, drops: r.drops,
    spread_note: spreadNote,
  };

  // the split
  vw.split = { wf: fmt(WF, 2), face: paren(fmt(f, 1)), wp: fmt(1 - WF, 2), path: paren(fmt(pa, 1)), sum: fmt(r.start, 2) };
  vw.split_range = `${fmt(WF_RANGE[0], 2)} to ${fmt(WF_RANGE[1], 2)}`;
  const adds = (x) => {
    const t = degText(x);
    return t === "straight" ? "nothing" : t;
  };
  vw.split_parts = `Face adds ${adds(r.from_face)}, path adds ${adds(r.from_path)}.`;

  // the make chance
  const chance = (p) => {
    const t = pctText(p);
    return /^\d/.test(t) ? `About ${t}` : t[0].toUpperCase() + t.slice(1);
  };
  vw.caution = "Start line alone. Read, speed and the green add misses on top.";
  vw.chance_text = `${chance(r.p)} from ${L}`;
  const inputs = `${L}, ${v}, face ${fmt(f, 1)}, path ${fmt(pa, 1)}`;
  vw.chance_ctx = `${inputs}. ${startText}, ${resultText}. ${spreadName[0].toUpperCase() + spreadName.slice(1)}.`;
  const rows = [];
  if (degText(r.start) !== "straight") rows.push({ who: "Your spread, starting straight", src: "", val: pctText(pMake(dM, 0, sd, v)) });
  for (const key of ["tour", "elite"].filter((k) => typed || k !== st.c)) {
    rows.push({ who: `${PRESET_INFO[key].name} ${fmt(presetSd(key), 2)} deg, your start`, src: "S1", val: pctText(pMake(dM, r.start, presetSd(key), v)) });
  }
  vw.chance_rows = rows;

  // the picture
  const hole = metric ? `${fmt(2 * RH * 100, 1)} cm` : `${fmt((2 * RH) / IN, 2)} in`;
  const catchT = missText(2 * r.w_m, unitMiss);
  const off = missText(Math.abs(r.offset_m), unitMiss);
  const atHole = r.side === "centre" || off.startsWith("0.0 ")
    ? "At the hole the start line runs through the centre."
    : `At the hole the start line sits ${off} ${r.side} of centre.`;
  vw.picture_readout = `${inputs}. ${startText}, so it ${resultText}. ${atHole}`;
  vw.picture_width = v === "dying"
    ? `The hole is ${hole} across, and a dying putt can use all of it.`
    : `The hole is ${hole} across; at firm speed the ball needs the middle ${catchT}.`;
  vw.picture_fan = `Fans: 1 and 2 SD around the start line, ${spreadName}.`;
  vw.catch_text = catchT;

  // the chart
  const [lo, hi] = metric ? [1.0, 6.0] : [3, 20];
  vw.chart_lo = Math.min(lo, st.d);
  vw.chart_hi = hi;
  vw.chart_ctx = `Make chance from start line alone against length, ${v} speed, ${L} marked.`;
  vw.chart_rows = [
    { key: "you", who: `Your start and spread (${degText(r.start)}, ${sdT} deg)`, val: pctText(r.p) },
    { key: "tour", who: `Tour top ${fmt(presetSd("tour"), 2)} deg, straight (S1)`, val: pctText(pMake(dM, 0, presetSd("tour"), v)) },
    { key: "elite", who: `Elite ${fmt(presetSd("elite"), 2)} deg, straight (S1)`, val: pctText(pMake(dM, 0, presetSd("elite"), v)) },
  ];
  vw.chart_at = `At ${L}:`;
  vw.chart_checks = "Dotted: real make rates from 015, all causes, Tour 2 to 20 ft and 15 hcp 2 to 14 ft.";

  // the ladder
  const s3 = new Map(S3_TOL.map(([ft, sdeg]) => [ft, sdeg]));
  vw.ladder = (metric ? LADDER_M : LADDER_FT).map((x) => {
    const dm = metric ? x : x * FT;
    const row = { len_text: ln(x), dying: fmt(tolDeg(dm, "dying"), 2), firm: fmt(tolDeg(dm, "firm"), 2), s3: "", mine: Math.abs(x - st.d) < 1e-9 };
    if (!metric) row.s3 = [3, 6, 10].includes(x) ? fmt(s3.get(x), 2) : x > 12 ? "past S3's 12 ft" : "";
    return row;
  });
  const s10 = S3_TOL[7];
  vw.ladder_s3_line = !metric ? ""
    : `S3's robot gives ${fmt(s10[1], 2)} deg at ${s10[0]} ft (${fmt(s10[0] * FT, 2)} m), no speed stated; the model gives ${fmt(tolDeg(s10[0] * FT, "dying"), 2)} deg dying.`;
  vw.ladder_you = degText(r.start) === "straight"
    ? `Your putt starts straight, inside the ${fmt(r.tol, 2)} deg at ${L}, ${v}: it ${resultText}.`
    : `Your putt starts ${degText(r.start)}, against ${fmt(r.tol, 2)} deg at ${L}, ${v}: it ${resultText}.`;

  // impact, speed, coach
  vw.impact_text = `A strike 5 mm off centre turns the start about ${fmt(5 * IMPACT_DEG_PER_MM, 2)} deg (S1). The sources do not say which way toe and heel turn it.`;
  const a = (VS * VS) / (2 * FT * STIMP_FIRM);
  const past = (SPEEDS.firm * SPEEDS.firm) / (2 * a);
  const pastT = metric ? `${fmt(past * 100, 0)} cm` : `${fmt(past / IN, 0)} in`;
  vw.speed_note = `Firm: ${fmt(SPEEDS.firm, 2)} m/s at the hole, about ${pastT} past at stimp ${STIMP_FIRM}. Dying: the ball just reaches the hole (S17).`;
  const one = (face, path) => {
    const x = make(dM, face, path, sd, v);
    return `starts ${degText(x.start)} and ${x.drops ? "drops" : missWords(x)}`;
  };
  vw.coach = [
    ["Fix the face first",
      `1 deg of face moves the start ${fmt(WF, 2)} deg; 1 deg of path moves it ${fmt(1 - WF, 2)} deg. On this ${L} putt at ${v} speed, a face 1.0 deg open alone ${one(1.0, 0.0)}. A path 1.0 deg out-to-in alone ${one(0.0, -1.0)}.`],
    ["Measure the face",
      "Read the face angle at impact, relative to the aim, from SAM PuttLab, Quintic or Trackman. Type it above with the path, and the page shows where the putt starts."],
    ["Why the face",
      `S2's Tour players vary the face ${fmt(S2_SD_FACE, 2)} deg and the path ${fmt(S2_SD_PATH, 2)} deg from putt to putt. Multiply each by its share: the face spreads the start ${fmt(WF * S2_SD_FACE, 2)} deg and the path ${fmt((1 - WF) * S2_SD_PATH, 2)} deg, so a steady face matters more.`],
    ["The spreads",
      `Tour top ${fmt(presetSd("tour"), 2)} and 10 hcp ${fmt(presetSd("hcp10"), 2)} deg come from S1's fit, elite ${fmt(presetSd("elite"), 2)} deg from S1's Table I. All three count the start relative to the player's own aim. Amateur average ${fmt(presetSd("amateur"), 2)} deg comes from S10's ${S10_N} golfers and counts it relative to the target, so aim error sits inside it.`],
    ["Try",
      "Type the student's face and path, then switch the spread from Amateur average to Tour top and watch the fan narrow."],
  ];
  return vw;
}
