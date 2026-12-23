/*
 * What the hole-in-one page says, as text and HTML, from the model in ace.js. No DOM, so
 * scripts/seo/prerender.mjs writes the same words into index.html that app.js puts on screen.
 * view.js keeps the address keys and the numbers that tests/parity.mjs checks against the Python.
 */

import { CLAIMS, COUNTS, FT, LADDER_YD, PAR3S, S10_HCPS, S10_MID_YD, S7_MID_YD, STIMP, YD_INPUT, YD_MODEL, make, oddsText, ringFt, round3, sigmaFt, years } from "./ace.js";
import { YD_M, art, fmt, pageView, trim } from "./view.js";

export const LIMITS = { y: YD_INPUT, s: STIMP, n: [0, PAR3S[1]] };
export const START_PAR3S = 60; // 15 rounds with four par 3s in each, for a first visit
const TOP = S10_HCPS.at(-1); // Shot Scope's last handicap
const GREEN_FT = 45; // a green 30 yards across, for the picture

const golfer = (h) => (h === 0 ? "a scratch golfer" : `${art(h)} ${h} handicap`);
const nowrap = (s) => `<span style="white-space:nowrap">${s}</span>`;

/** Everything the page says for one hole. n is par 3s a year, or null when the reader has not set it. */
export function words(st) {
  const v = pageView(st);
  const { y, h, s, n, m: metric } = st;
  const x = make(y, h, s);
  const has = x.state === "model";
  const units = metric ? "meters" : "yards";
  const len = (yd) => (metric ? fmt(yd * YD_M, 0) : trim(yd, 1));
  const long = (yd) => `${len(yd)} ${units}`;
  const feet = (ft) => (metric ? `${fmt(ft * FT, 1)} m` : `${fmt(ft, 0)} ft`);
  const span = `${len(YD_MODEL[0])} to ${long(YD_MODEL[1])}`;
  const who = golfer(h);
  const past = h > TOP;
  const yearly = has && n ? years(x.hcp_n, n) : null;
  const yearText = yearly === null ? null : fmt(yearly >= 1000 ? round3(yearly) : yearly, yearly >= 10 ? 0 : 1);

  // ---------------------------------------------------------------- the answer

  function answer() {
    if (!has) {
      return `<div class="tile is-red is-words">No odds</div><p class="unit">for a hole of ${long(y)}, because our data covers par 3s from ${span}</p><p>Move the hole length to see your odds.</p>` +
        `<p class="source">Average misses from Shot Scope and the PGA Tour.</p>`;
    }
    const facts = [
      ...(yearText === null ? [] : [[yearText, `${yearText === "1.0" ? "year" : "years"} at ${n} par 3${n === 1 ? "" : "s"} a year`]]),
      [feet(x.hcp_ft), "your average miss"], [nowrap(v.tour_text), "for a Tour pro"],
    ];
    const says = `${y > S10_MID_YD[0] ? "Shorter holes give you a better chance. " : "This is about as good as your odds get. "}Real odds are longer than this, because we leave out bounce and spin.`;
    const source = past ? `Shot Scope's average misses stop at a ${TOP} handicap, and we carried the line on.` : "Based on Shot Scope's average miss for your handicap.";
    return `<div class="tile is-red is-words is-odds">${v.hcp_text}</div><p class="unit">for one tee shot from ${nowrap(long(y))} ${h === 0 ? "at scratch" : `with ${who}`}, an estimate</p>` +
      `<ul class="facts is-three">${facts.map(([k, label]) => `<li><b>${k}</b>${label}</li>`).join("")}</ul><p>${says}</p>` +
      `<p class="source">${source}${x.extrap ? ` Past ${long(S10_MID_YD[2])} we have no data and carried the line on.` : ""}</p>`;
  }

  // ---------------------------------------------------------------- the picture

  function picture() {
    if (!has) return null;
    const half = ringFt(x.hcp_ft, 0.5), most = ringFt(x.hcp_ft, 0.9);
    return {
      alt: `A green from above with 100 tee shots from ${long(y)} for ${who}. Half stop within ${feet(half)} of the hole and 9 in 10 within ${feet(most)}.`,
      sigma: sigmaFt(x.hcp_ft), green: GREEN_FT,
      half: { at: half, value: feet(half), label: "half stop inside" }, most: { at: most, value: feet(most), label: "9 in 10 inside" },
    };
  }
  const pictureNote = has ? `100 of your tee shots from ${long(y)}, an estimate. The green is ${metric ? "27 meters" : "30 yards"} across and to scale.` : "";
  const patternText = has ? `From ${long(y)} ${who} misses the hole by ${feet(x.hcp_ft)} on average, by Shot Scope's count${past ? " carried past its last handicap" : ""}. We spread tee shots in a round pattern with that average.` : `Set a length from ${span} to see the pattern.`;
  const area = x.area_ft2, cup = Math.PI * (4.25 / 24) ** 2;
  const catchText = `Then we ask how much ground a ball could stop on and still have rolled over the hole slow enough to drop. On a green at ${s} on the stimp that is ${metric ? `${fmt(area * FT * FT, 3)} square meters` : `${fmt(area, 2)} square feet`}, about ${/about (\d+) times/.exec(v.catch_text)?.[1] ?? fmt(area / cup, 0)} times the size of the hole. The odds are the share of your shots that would stop there.`;

  // ---------------------------------------------------------------- folds

  function chart() {
    const log = Math.log10;
    const line = (key, lo, hi) => Array.from({ length: 41 }, (_, i) => { const yd = lo + ((hi - lo) * i) / 40; return [metric ? yd * YD_M : yd, log(make(yd, h, s)[key])]; });
    const pair = (key, first, name, color, width) => [
      { points: line(key, ...YD_MODEL), name, color, width, dash: "3 6" }, // the stretches with no data show through as dots
      { points: line(key, first, S10_MID_YD[2]), name: "", color, width },
    ];
    const u = (yd) => (metric ? yd * YD_M : yd);
    return {
      alt: `Tee shots for one ace by hole length, for ${who} and for Tour pros. ${chartTitle}.`,
      x: { min: u(YD_MODEL[0]), max: u(YD_MODEL[1]), ticks: metric ? [100, 125, 150, 175, 200, 225] : [100, 125, 150, 175, 200, 225, 250], title: `Hole length, ${units}` },
      y: { min: log(500), max: log(200000), ticks: [500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000].map(log), text: (t) => fmt(10 ** t, 0), title: "Tee shots for one ace. Higher is harder." },
      lines: [...pair("tour_n", S7_MID_YD[0], "Tour", "var(--tour)", 3), ...pair("hcp_n", S10_MID_YD[0], h === 0 ? "Scratch" : `You, ${h}`, "var(--you)", 4)],
      dots: has ? [{ x: u(y), y: log(x.tour_n), color: "var(--tour)" }, { x: u(y), y: log(x.hcp_n), color: "var(--you)" }] : [],
      ...(has && { mark: u(y) }),
    };
  }
  const chartTitle = has ? `From ${long(y)} you need ${v.hcp_text.slice(5)} tee shots for an ace, and a Tour pro ${v.tour_text.slice(5)}` : `Your odds and a Tour pro's from ${span}`;
  const chartNote = `Both lines are estimates. Each step up the side is about double. The dots are stretches with no data: under ${long(S10_MID_YD[0])} we hold your odds flat (${long(S7_MID_YD[0])} for Tour pros), and past ${long(S10_MID_YD[2])} we carry the line on.`;

  function ladder() {
    const rows = [...LADDER_YD];
    if (has && !rows.some((yd) => Math.abs(yd - y) < 1e-9)) rows.push(y);
    return `<thead><tr><th scope="col">Hole</th><th scope="col">${h === 0 ? "Scratch" : `You, ${h}`}</th><th scope="col">Tour pros</th></tr></thead>\n<tbody>` + rows.sort((a, b) => a - b).map((yd) => {
      const r = make(yd, h, s);
      return `<tr${Math.abs(yd - y) < 1e-9 ? ' class="is-on"' : ""}><th scope="row">${long(yd)}${Math.abs(yd - y) < 1e-9 ? " <small>this hole</small>" : ""}</th><td>${oddsText(r.hcp_n)}</td><td>${oddsText(r.tour_n)}</td></tr>`;
    }).join("\n") + "</tbody>";
  }
  const ladderNote = `One tee shot on a green at ${s} on the stimp. Every number is an estimate. Under ${long(S10_MID_YD[0])} we have no data, so your odds stay at the ${len(S10_MID_YD[0])}-${units.slice(0, -1)} number.`;
  const better = has ? (h === 0 ? { ft: x.tour_ft, n: x.tour_n, who: "a Tour pro" } : { ft: make(y, 0, s).hcp_ft, n: make(y, 0, s).hcp_n, who: "a scratch golfer" }) : null;
  const tighter = has ? `Cut your average miss from ${long(y)} from ${feet(x.hcp_ft)} to ${feet(better.ft)}, as good as ${better.who}, and your odds go from ${v.hcp_text} to ${oddsText(better.n)}. The odds follow the area of the pattern: halve the miss and an ace is four times as likely.`
    : `Set a length from ${span} to see what a smaller miss does.`;

  function claims() {
    const NAME = { average: "Average player", low: "Low handicap", tour: "Tour pro" };
    return `<thead><tr><th scope="col">Who says it</th><th scope="col">For</th><th scope="col">Odds</th></tr></thead>\n<tbody>` +
      CLAIMS.map(([src, k, odds]) => `<tr><th scope="row">${src === "S1" ? "Hole in One Registry" : "Prize insurer"} (<a href="#${src.toLowerCase()}">${src}</a>)</th><td>${NAME[k]}</td><td>${fmt(odds, 0)} to 1</td></tr>`).join("\n") + "</tbody>";
  }
  function counts() {
    return `<thead><tr><th scope="col">Tour</th><th scope="col">Season</th><th scope="col">Aces</th></tr></thead>\n<tbody>` +
      COUNTS.map(([src, tour, season, aces]) => `<tr><th scope="row">${tour} (<a href="#${src.toLowerCase()}">${src}</a>)</th><td>${season}${season === 1994 ? " <small>most since 1983</small>" : ""}</td><td>${aces}</td></tr>`).join("\n") + "</tbody>";
  }

  function coach() {
    const near = make(S10_MID_YD[0], h, s), far = make(200, h, s);
    return [
      ["The pattern.", has ? `From ${long(y)} ${who} misses by ${feet(x.hcp_ft)} on average. Half the tee shots stop inside ${feet(ringFt(x.hcp_ft, 0.5))} and 9 in 10 inside ${feet(ringFt(x.hcp_ft, 0.9))}.` : `Set a length from ${span} to see the pattern.`],
      ["Halve the miss.", has ? `Cut ${feet(x.hcp_ft)} in half and an ace is four times as likely: ${oddsText(x.hcp_n / 4)} instead of ${oddsText(x.hcp_n)}.` : "Halve the average miss and an ace is four times as likely."],
      ["Short par 3s.", `From ${long(S10_MID_YD[0])} ${who} makes ${oddsText(near.hcp_n)}, and from ${long(200)} ${oddsText(far.hcp_n)}. The pattern spreads out with length.`],
      ["Try it.", `Set your student's handicap, then slide the length from ${len(S10_MID_YD[0])} to ${long(200)} and watch the rings grow.`],
    ].map(([a, b]) => `<li><b>${a}</b> ${b}</li>`).join("\n");
  }
  return { v, x, has, answer, picture, pictureNote, patternText, catchText, chart, chartTitle, chartNote, ladder, ladderNote, tighter, claims, counts, coach, yearText, long, units,
    text: { y: (yd) => ({ value: `${len(yd)} ${metric ? "m" : "yd"}`, say: long(yd) }), s: (t) => ({ value: String(t), note: "stimp" }), n: (k) => ({ value: k ? String(k) : "Not set" }) } };
}
