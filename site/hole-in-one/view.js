/*
 * Tool 016: page state and every text the page prints, with no DOM.
 * app.js renders it; tests/parity.mjs checks it against analysis/016-hole-in-one/results/published.json,
 * which export.py writes from the same logic in Python (page_view). Change one, change both.
 */

import {
  CLAIMS, COUNTS, S10_HCPS, S10_MID_YD, S7_MID_YD, YD_INPUT, YD_MODEL, HCP_INPUT, HCP_MODEL, STIMP, PAR3S,
  DEFAULT_YD, DEFAULT_HCP, DEFAULT_STIMP, LADDER_YD, RH, FT, make, ringFt, rmaxM, years, oddsText,
} from "./ace.js";

export const MINUS = "\u2212";
export const YD_M = 0.9144; // one yard in metres, by definition
export const FT_M = FT;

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
export const art = (h) => ([8, 11, 18].includes(h) ? "an" : "a");

// ------------------------------------------------------------------ URL state

const NUM_RE = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;
function numOf(v) {
  if (v === null || v === undefined) return null;
  const s = v.trim();
  if (!NUM_RE.test(s)) return null;
  const x = Number(s);
  return Number.isFinite(x) ? x : null;
}
const whole = (x, box) => x !== null && Number.isInteger(x) && x >= box[0] && x <= box[1];

export function parseQuery(q) {
  const p = new URLSearchParams(q || "");
  const last = (k) => {
    const all = p.getAll(k);
    return all.length ? all[all.length - 1] : null;
  };
  const y = numOf(last("y"));
  const h = numOf(last("h"));
  const s = numOf(last("s"));
  const n = numOf(last("n"));
  return {
    y: y !== null && y >= YD_INPUT[0] && y <= YD_INPUT[1] ? y : DEFAULT_YD,
    h: whole(h, HCP_INPUT) ? h : DEFAULT_HCP,
    s: whole(s, STIMP) ? s : DEFAULT_STIMP,
    n: whole(n, PAR3S) ? n : null,
    m: last("m") === "1",
  };
}

/** The share link and the address bar: every input. */
export function toQuery(st) {
  const parts = [`y=${Number(st.y.toFixed(6))}`, `h=${st.h}`, `s=${st.s}`];
  if (st.n !== null) parts.push(`n=${st.n}`);
  if (st.m) parts.push("m=1");
  return parts.join("&");
}

// ------------------------------------------------------------------ the page

const CLAIM_WHO = { average: "average player", low: "low handicapper", tour: "tour player" };
const CLAIM_SRC = { S1: "Registry", S2: "Insurer" };
const CLAIM_ORDER = [["S1", "average"], ["S1", "low"], ["S1", "tour"], ["S2", "average"], ["S2", "tour"]];

export function pageView(st) {
  const metric = st.m;
  const u = metric ? "m" : "yd";
  const lenNum = (yd) => (metric ? fmt(yd * YD_M, 0) : trim(yd, 1));
  const len = (yd) => `${lenNum(yd)} ${u}`;
  const ft = (x) => (metric ? `${fmt(x * FT_M, 1)} m` : `${fmt(x, 0)} ft`);
  const range = metric ? `${len(YD_MODEL[0])} to ${len(YD_MODEL[1])} (${YD_MODEL[0]} to ${YD_MODEL[1]} yd)` : `${YD_MODEL[0]} to ${YD_MODEL[1]} yd`;

  const { y, h, s, n } = st;
  const x = make(y, h, s);
  const state = x.state;
  const L = len(y);
  const est = h > S10_HCPS[S10_HCPS.length - 1]; // past Shot Scope's last row: an estimate
  const a = art(h);
  const who = `${a} ${h} handicap`;
  const scratch = h <= HCP_MODEL[1] ? null : make(y, 0, s);
  const s0 = state === "length_no_source" ? null : make(y, 0, s);
  const fair = x.s7.some((b) => b.id === "074");
  const tourSrc = fair ? "PGA Tour 2026 (S7), fairway shots, no par-3 tees" : "PGA Tour 2026 (S7)";

  const v = {
    unit: u, metric, state, extrap: x.extrap, yd: y, hcp: h, stimp: s, par3s: n,
    len_text: L, len_field: lenNum(y), hcp_field: String(h), stimp_field: String(s), n_field: n === null ? "" : String(n),
    ans_label: `${h} handicap from ${L}, stimp ${s}`,
    cautions: [], lead: "",
    hcp_text: state === "model" ? oddsText(x.hcp_n) : "",
    tour_text: state === "length_no_source" ? "" : oddsText(x.tour_n),
    note: "", misses: [], years_text: "",
  };
  if (state === "model") v.cautions = [est ? "ESTIMATE, past 25 handicap" : "MODELED", "upper bound", ...(x.extrap ? ["past the data, extended"] : [])];
  else if (state === "hcp_no_source") {
    v.lead = "No source covers handicaps above 30";
    v.cautions = x.extrap ? ["Tour MODELED", "upper bound", "past the data, extended"] : ["Tour MODELED", "upper bound"];
  } else v.lead = `The data cover par 3s from ${range}`;

  v.note = {
    model: "Upper bound: a rolling ball with the flagstick out, no bounce, spin or fly-in. Expect longer odds in real play.",
    hcp_no_source: `The par-3 misses stop at 30 handicap (S10), so the page prints no odds for ${who}. You still get the Tour figure.`,
    length_no_source: `No source gives par-3 misses for ${L}, so the page prints no odds, Tour included. Set a length from ${range}.`,
  }[state];
  if (state === "model") {
    const exact = S10_HCPS.filter((r) => r === h);
    const rows = exact.length ? exact : est ? S10_HCPS.slice(-2) : [Math.max(...S10_HCPS.filter((r) => r < h)), Math.min(...S10_HCPS.filter((r) => r > h))];
    const trace = rows.length === 1 ? `${rows[0]} hcp row` : `${rows[0]} and ${rows[1]} hcp rows${est ? ", line run on" : ""}`;
    v.misses.push({ who: "Your mean miss", value: ft(x.hcp_ft), src: `Shot Scope (S10), ${trace}` });
  }
  if (state !== "length_no_source") v.misses.push({ who: "Tour mean miss", value: ft(x.tour_ft), src: tourSrc });

  if (n === null) v.years_text = state === "model" ? "Type your par 3s a year to see the years to an ace." : "";
  else if (state === "model") {
    const yr = years(x.hcp_n, n);
    v.years_text = `About ${yr >= 10 ? fmt(yr, 0) : fmt(yr, 1)} years at ${n} par 3s a year, if every par 3 you play is ${L}.`;
  } else if (state === "hcp_no_source") v.years_text = `No years to an ace for ${who}: no source covers it.`;
  else v.years_text = `Set a length from ${range} for the years to an ace.`;

  v.claims = CLAIM_ORDER.map(([src, k]) => {
    const c = CLAIMS.find(([cs, ck]) => cs === src && ck === k);
    return { who: `${CLAIM_SRC[src]}, ${CLAIM_WHO[k]}`, odds: `${fmt(c[2], 0)} to 1`, src };
  });
  v.counts = COUNTS.map(([src, tour, season, aces]) => ({ who: `${tour}, ${season}`, aces: `${aces} aces`, src, note: season === 1994 ? "most since 1983" : "" }));

  // the pattern picture: the reader's pattern, or Tour's above 30 handicap
  const pFt = state === "model" ? x.hcp_ft : state === "hcp_no_source" ? x.tour_ft : null;
  v.pattern_ft = pFt;
  v.pattern_who = state === "model" ? `${h} hcp` : "Tour";
  if (pFt === null) {
    v.pattern_readout = `Set a length from ${range} to draw the pattern.`;
    v.ring_50 = "";
    v.ring_90 = "";
  } else {
    v.ring_50 = ft(ringFt(pFt, 0.5));
    v.ring_90 = ft(ringFt(pFt, 0.9));
    v.pattern_readout = state === "model"
      ? `${h} handicap from ${L}: mean miss ${ft(pFt)}, Shot Scope (S10).`
      : `No source covers ${who}, so this is Tour's pattern from ${L}: mean miss ${ft(pFt)}, PGA Tour 2026 (S7).`;
  }
  const rm = rmaxM(s);
  const areaM2 = x.area_ft2 * FT * FT;
  v.catch_text = `The cup, ${metric ? `${fmt(2 * RH * 100, 1)} cm` : "4\u00bc in"} across, and its catch zone: at stimp ${s} a rolling ball that would stop up to ${metric ? `${fmt(rm, 1)} m` : `${fmt(rm / FT, 1)} ft`} past the hole still drops. `
    + `Area ${metric ? `${fmt(areaM2, 3)} m\u00b2` : `${fmt(x.area_ft2, 2)} ft\u00b2`}, about ${fmt(areaM2 / (Math.PI * RH * RH), 0)} times the cup.`;

  // the chart
  v.chart_hcp = h <= HCP_MODEL[1];
  v.chart_readout = state === "model" ? `At ${L}${x.extrap ? ", past the data, extended" : ""}: ${h} hcp ${v.hcp_text} (${est ? "ESTIMATE" : "MODELED"}), Tour ${v.tour_text}.`
    : state === "hcp_no_source" ? `At ${L}${x.extrap ? ", past the data, extended" : ""}: Tour ${v.tour_text}. No source covers ${who}.`
      : `${L} sits outside the data. Set ${range} to mark it.`;
  v.legend = {
    hcp: v.chart_hcp ? `${h} hcp, ${est ? "ESTIMATE" : "MODELED"} from Shot Scope (S10)` : "",
    tour: "Tour, MODELED from PGA Tour 2026 (S7)",
    flat: `Dotted: held flat under the first band midpoint, ${len(S10_MID_YD[0])} (Tour ${len(S7_MID_YD[0])})`,
    ext: `Shaded: past ${len(S10_MID_YD[2])}, extended past the data`,
  };

  // the ladder
  v.ladder_tag = `${h} handicap, stimp ${s}`;
  v.ladder_hcp_head = `${h} hcp`;
  v.ladder = LADDER_YD.map((ly) => {
    const r = make(ly, h, s);
    return {
      yd: ly, len_text: len(ly),
      hcp_text: r.state === "model" ? oddsText(r.hcp_n) : "no source above 30",
      tour_text: oddsText(r.tour_n),
      note: ly < S10_MID_YD[0] ? "held flat" : "",
      mine: Math.abs(ly - y) < 1e-9,
    };
  });

  // what a tighter pattern buys
  if (state === "length_no_source") v.tighter = `Set a length from ${range} to see what a tighter pattern buys.`;
  else if (state === "hcp_no_source") {
    v.tighter = `No source covers ${who}. For scale, from ${L} a scratch golfer's ${ft(scratch.hcp_ft)} mean miss (S10) gives ${oddsText(scratch.hcp_n)}, and Tour's ${ft(x.tour_ft)} (S7) gives ${v.tour_text}.`;
  } else if (h === 0) {
    v.tighter = `From ${L} your ${ft(x.hcp_ft)} mean miss (S10) gives ${v.hcp_text}. Tour's ${ft(x.tour_ft)} (PGA Tour 2026, S7) gives ${v.tour_text}.`;
  } else {
    v.tighter = `If your mean miss from ${L} shrank from ${ft(x.hcp_ft)} to ${ft(s0.hcp_ft)} (a scratch golfer's, S10), your odds would go from ${v.hcp_text} to ${oddsText(s0.hcp_n)}.`;
  }

  // the coach card
  const cm = state === "model" ? { who, ft: x.hcp_ft, n: x.hcp_n } : state === "hcp_no_source" ? { who: "a Tour player", ft: x.tour_ft, n: x.tour_n } : null;
  const shortWho = h <= HCP_MODEL[1] ? who : "a Tour player";
  const near = make(S10_MID_YD[0], Math.min(h, HCP_MODEL[1]), s);
  const far = make(200, Math.min(h, HCP_MODEL[1]), s);
  const nearN = h <= HCP_MODEL[1] ? near.hcp_n : near.tour_n;
  const farN = h <= HCP_MODEL[1] ? far.hcp_n : far.tour_n;
  v.coach = [
    ["Pattern", cm === null ? `Set a length from ${range} to see the pattern.`
      : `From ${L} ${cm.who} misses by ${ft(cm.ft)} on average. Half the tee shots stop inside ${ft(ringFt(cm.ft, 0.5))}, nine in ten inside ${ft(ringFt(cm.ft, 0.9))}. The odds follow the area of that pattern.`],
    ["Halve the miss", cm === null ? "Halving the mean miss makes an ace four times as likely: the odds follow the pattern's area."
      : `Halve the ${ft(cm.ft)} miss and an ace becomes four times as likely: ${oddsText(cm.n / 4)} against ${oddsText(cm.n)}.`],
    ["Short par 3s", `From ${len(S10_MID_YD[0])} ${shortWho} gets ${oddsText(nearN)}; from ${len(200)}, ${oddsText(farN)}. The pattern widens with length, so short holes give the best chance.`],
    ["Try", `Set the student's handicap, then step the length from ${len(125)} to ${len(200)} and watch the rings grow on the green.`],
  ];
  return v;
}
