/*
 * Tool 015: page state and every text the page prints, with no DOM.
 * app.js renders it; tests/parity.mjs checks it against analysis/015-make-putt/results/published.json,
 * which export.py writes from the same logic in Python (page_view). Change one, change both.
 */

import { S2, S3, HCPS, LENGTH_FT, HCP_INPUT, HCP_MODEL, AMATEUR_FT, DEFAULT_FT, DEFAULT_HCP, make, guessGap, halfFt } from "./makeputt.js";

export const MINUS = "\u2212";
export const FT_M = 0.3048; // one foot in metres, by definition
export const LADDER_FT = Object.freeze([3, 4, 5, 6, 8, 10, 12, 14, 20, 30]);
// [who, 50 percent one-putt length ft, source]: S1 and S5 as printed
export const HALF_ROWS = Object.freeze([
  ["Tour, ShotLink 2003 to 2010", 8, "S1"],
  ["Golfers who shoot 90", 5, "S1"],
  ["Pros, rounds of 64 to 79", 8.2, "S5"],
  ["Amateurs, rounds of 70 to 83", 5.8, "S5"],
  ["Amateurs, rounds of 84 to 97", 5.1, "S5"],
  ["Amateurs, rounds of 97 to 120", 3.8, "S5"],
]);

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
/** "an 8 handicap", "an 11 handicap", "a 15 handicap". */
export const art = (h) => ([8, 11, 18].includes(h) || (h >= 80 && h < 90) ? "an" : "a");

// ------------------------------------------------------------------ URL state

const NUM_RE = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;
function numOf(v) {
  if (v === null || v === undefined) return null;
  const s = v.trim();
  if (!NUM_RE.test(s)) return null;
  const x = Number(s);
  return Number.isFinite(x) ? x : null;
}

export function parseQuery(q) {
  const p = new URLSearchParams(q || "");
  const last = (k) => {
    const all = p.getAll(k);
    return all.length ? all[all.length - 1] : null;
  };
  const d = numOf(last("d"));
  const h = numOf(last("h"));
  const g = numOf(last("g"));
  return {
    d: d !== null && d >= LENGTH_FT[0] && d <= LENGTH_FT[1] ? d : DEFAULT_FT,
    h: h !== null && Number.isInteger(h) && h >= HCP_INPUT[0] && h <= HCP_INPUT[1] ? h : DEFAULT_HCP,
    m: last("m") === "1",
    v: last("v") === "1",
    g: g !== null && g >= 0 && g <= 100 ? g : null,
  };
}

/** The share link and the address bar: every input but the guess (g is read, never written). */
export function toQuery(st) {
  const parts = [`d=${Number(st.d.toFixed(6))}`, `h=${st.h}`];
  if (st.m) parts.push("m=1");
  if (st.v || st.g !== null) parts.push("v=1");
  return parts.join("&");
}

// ------------------------------------------------------------------ the page

export function pageView(st) {
  const metric = st.m;
  const u = metric ? "m" : "ft";
  const lenNum = (ft) => (metric ? fmt(ft * FT_M, 1) : trim(ft, 1));
  const len = (ft) => `${lenNum(ft)} ${u}`;
  const len1 = (ft) => `${fmt(metric ? ft * FT_M : ft, 1)} ${u}`;
  const band = (lo, hi) => (lo === 0 ? `under ${len(hi)}` : hi === null ? `over ${len(lo)}` : `${lenNum(lo)}-${lenNum(hi)} ${u}`);
  const pct = (x) => `${fmt(x, 0)}%`;

  const { d, h } = st;
  const x = make(d, h);
  const revealed = st.v || st.g !== null;
  const state = x.state;
  const est = x.basis === "modeled"; // past Arccos' last handicap: an estimate
  const TOP = HCPS[HCPS.length - 1];
  const L = len(d);
  const a = art(h);
  const tp = fmt(x.tour_pct, 0);
  const hp = state === "model" ? fmt(x.hcp_pct, 0) : "";
  const stop = metric ? `${len(AMATEUR_FT[1])} (14 ft)` : len(AMATEUR_FT[1]);

  const v = {
    unit: u, metric, revealed, state, ft: d, hcp: h,
    len_text: L, len_field: lenNum(d), hcp_field: String(h),
    tour_line_note: metric ? `8 ft is ${len(8)}.` : "",
    tour_text: `${tp}%`,
    hcp_text: hp ? `${hp}%` : "",
    ans_label: `${h} handicap from ${L}`,
    caution: { model: est ? "ESTIMATE, past the Arccos data" : "MODELED from Arccos bands", hcp_no_source: "No source covers handicaps above 30", past_data: `The handicap data stop at ${stop}` }[state],
    note: {
      model: est ? `No Arccos band covers ${a} ${h} handicap. The page widens the 20 handicap curve by how much Shot Scope's 3 to 6 ft make percent falls past 20.` : "",
      hcp_no_source: `The putting data stop at 30 handicap, so the page prints no number for ${a} ${h} handicap. Tour still shows.`,
      past_data: `Past ${stop} the fitted curve runs at about half of what Arccos and Shot Scope print, so the page shows Tour alone.`,
    }[state],
    prompt: revealed ? "" : `Type a guess for ${a} ${h} handicap from ${L}, or tap Show me.`,
  };
  v.headline = !revealed ? ""
    : state === "model" ? `From ${L} ${a} ${h} handicap makes about ${hp} percent of putts. A Tour player makes about ${tp}.`
      : `From ${L} a Tour player makes about ${tp} percent of putts.`;

  let gapWords = "";
  v.guess_text = "";
  if (st.g !== null) {
    const G = trim(st.g, 1);
    const gap = guessGap(st.g, d, h);
    if (gap === null) v.guess_text = `You guessed ${G} percent. The page has no number for ${a} ${h} handicap to check it against.`;
    else {
      const k = fmt(Math.abs(gap), 0);
      gapWords = k === "0" ? "within a point" : `${k} ${k === "1" ? "point" : "points"} ${gap > 0 ? "high" : "low"}`;
      v.guess_text = k === "0" ? `You guessed ${G} percent, within a point of the model's ${hp}.`
        : `You guessed ${G} percent. The model says ${hp}, so your guess sits ${gapWords}.`;
      gapWords = `Guess ${G}: ${gapWords}.`;
    }
  }

  v.s6_pills = revealed ? x.s6.flatMap((b) => b.values.map(([hh, val]) => ({ src: "Arccos", band: band(b.lo_ft, b.hi_ft), who: `${hh} hcp`, value: `${val}%` }))) : [];
  v.s2_pills = revealed ? x.s2.map((b) => ({ src: "PGA Tour 2026", band: band(b.lo_ft, b.hi_ft), value: `${fmt(b.pct, 2)}%`, attempts: `${fmt(b.attempts, 0)} putts` })) : [];

  // the curve
  const showHcp = revealed && h <= HCP_MODEL[1];
  v.curve_hcp = showHcp;
  v.readout = !revealed ? `At ${L}: Tour ${tp}%. Your handicap curve shows once you guess or tap Show me.`
    : state === "model" ? `At ${L}: Tour ${tp}%, ${h} hcp ${hp}% (${est ? "ESTIMATE" : "MODELED"}).`
      : state === "past_data" ? `At ${L}: Tour ${tp}%. ${h} hcp: no data past ${stop}.`
        : `At ${L}: Tour ${tp}%. No source covers ${a} ${h} handicap.`;
  const s6h = h <= TOP ? (HCPS.includes(h) ? [h] : [HCPS.filter((k) => k < h).pop(), HCPS.find((k) => k > h)]) : [];
  v.legend = {
    tour: "Tour, Broadie model (S1)",
    hcp: showHcp ? `${h} hcp, ${h <= TOP ? "MODELED" : "ESTIMATE"}, ${len(AMATEUR_FT[0])} to ${len(AMATEUR_FT[1])}` : "",
    s2: "PGA Tour 2026 bands (S2)",
    s6: showHcp && s6h.length ? `Arccos ${s6h.join(" and ")} hcp bands (S6)` : "",
  };
  v.s6_hcps = showHcp ? s6h : [];
  v.axis_unit = u;

  // the ladder
  v.ladder_head = `${h} hcp, ${h <= TOP ? "MODELED" : "ESTIMATE"}`;
  v.ladder_note = revealed ? "" : `The ${h} handicap column fills once you guess or tap Show me at the top.`;
  v.ladder = LADDER_FT.map((ft) => {
    const r = make(ft, h);
    const cell = !revealed ? "" : r.state === "hcp_no_source" ? "no source above 30" : r.state === "past_data" ? `no data past ${len(14)}` : pct(r.hcp_pct);
    return { ft, len_text: len(ft), tour_text: pct(r.tour_pct), hcp_text: cell, mine: Math.abs(ft - d) < 1e-9 };
  });

  // the 50 percent length
  const hh = h <= HCP_MODEL[1] ? halfFt(h) : null;
  v.half = [
    ...HALF_ROWS.map(([who, ft, src]) => ({ who, len_text: len1(ft), src, modeled: false })),
    { who: "Tour, this page's model", len_text: len1(halfFt()), src: "S1", modeled: true },
    { who: `${h} handicap, this page's model`, len_text: hh === null ? "no source above 30" : len1(hh), src: "S6", modeled: true },
  ];

  // three-putts by first-putt band, Tour 2026
  v.three = S3.map(([id, lo, hi, p, n3, n]) => ({ id, band: band(lo, hi), value: `${fmt(p, 2)}%`, count: `${fmt(n3, 0)} of ${fmt(n, 0)}` }));

  // the drill card
  const reveal = !revealed ? "Tap Show me at the top, or type the student's guess there."
    : state === "model" ? `${hp} of 100, ${est ? "an estimate past Arccos (S6), from Shot Scope (S15, S16)" : "MODELED from Arccos (S6)"}. Tour: ${tp} of 100 (S1).`
      : state === "past_data" ? `The handicap data stop at ${stop}. Tour: ${tp} of 100 (S1).`
        : `No source covers ${a} ${h} handicap. Tour: ${tp} of 100 (S1).`;
  const lag = revealed && state === "model"
    ? `From ${L} ${a} ${h} handicap misses about ${fmt(100 - x.hcp_pct, 0)} of 100. Practice pace: roll each putt to finish no more than ${len(2)} past the hole, the window in Broadie's model (S1), so the miss leaves a tap-in.`
    : `From ${L} a Tour player misses about ${fmt(100 - x.tour_pct, 0)} of 100. Practice pace: roll each putt to finish no more than ${len(2)} past the hole, the window in Broadie's model (S1), so the miss leaves a tap-in.`;
  v.drill = [
    ["Set", `${L}, ${h} handicap`],
    ["Ask", `Out of 100 putts from here, how many does ${a} ${h} handicap hole? Write the guess down.`],
    ["Reveal", reveal],
    ["The gap", gapWords || "Type the guess at the top to see the gap in points."],
    ["Lag practice", lag],
  ];
  return v;
}
