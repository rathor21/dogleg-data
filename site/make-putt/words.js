/*
 * What the make-putt page says, as text and HTML, from the model in makeputt.js. No DOM, so
 * scripts/seo/prerender.mjs writes the same words into index.html that app.js puts on screen.
 * view.js keeps the address keys and the number formats that tests/parity.mjs checks against the Python.
 */

import { AMATEUR_FT, HCPS, LENGTH_FT, S11, fit, halfFt, make } from "./makeputt.js";
import { FT_M, HALF_ROWS, LADDER_FT, art, fmt, pageView, trim } from "./view.js";

const TOP = HCPS[HCPS.length - 1]; // Arccos' last handicap
const golfer = (h) => (h === 0 ? "a scratch golfer" : `${art(h)} ${h} handicap`);
const capital = (s) => s[0].toUpperCase() + s.slice(1);
const pct = (x) => `${fmt(x, 0)}%`;

// Rings in the reader's unit. The near set fits a 20-foot green, the far set a longer one.
const NEAR = { feet: [3, 5, 8, 10, 15, 20], meters: [1, 1.5, 2.5, 3, 4.5, 6] };
const FAR = { feet: [5, 10, 20, 30], meters: [1.5, 3, 6, 9] };
const GREEN_FT = 20;

// What a percent feels like, in tens.
function tens(p) {
  const k = Math.round(p / 10);
  if (p >= 95) return "Almost every one goes in.";
  if (p >= 55) return `About ${k} in 10 go in, so expect to make it.`;
  if (p >= 45) return "About half go in. A miss from here is as normal as a make.";
  if (p >= 35) return `About ${k} in 10 go in, so you miss more than you make.`;
  return `About ${k} in 10 ${k === 1 ? "goes" : "go"} in, so missing from here is normal.`;
}

/** Everything the page says for one putt. d in feet, hidden while the reader guesses, guess in percent or null. */
export function words({ d, h, metric = false, hidden = false, guess = null }) {
  const v = pageView({ d, h, m: metric, v: !hidden, g: guess });
  const x = make(d, h);
  const has = x.state === "model";
  const estimate = h > TOP;
  const who = golfer(h);
  const unit = metric ? "meters" : "feet";
  const num = (ft) => (metric ? fmt(ft * FT_M, 1) : trim(ft, 1));
  const short = (ft) => `${num(ft)} ${metric ? "m" : "ft"}`;
  const long = (ft) => `${num(ft)} ${unit}`;
  const putts = `<span style="white-space:nowrap">${num(d)}-${metric ? "meter" : "foot"}</span> putts`;
  const stop = metric ? "14 feet, or 4.27 meters" : "14 feet";
  const bandText = (lo, hi) => (lo === 0 ? `Under ${short(hi)}` : hi === null ? `Over ${short(lo)}` : `${num(lo)} to ${short(hi)}`);

  // How far a guess sits from our number, when there is one to check it against.
  function guessGap() {
    const gap = guess - x.hcp_pct;
    const k = fmt(Math.abs(gap), 0);
    return k === "0" ? "within a point" : `${k} ${k === "1" ? "point" : "points"} ${gap > 0 ? "high" : "low"}`;
  }

  // The guess as a sentence, in plain text.
  function guessText() {
    if (guess === null) return "";
    const said = `You guessed ${trim(guess, 1)}%.`;
    return has ? `${said} Our estimate is ${v.hcp_text}, so your guess is ${guessGap()}.`
      : `${said} We have no number for ${who} from here to check it against.`;
  }

  // The guess as a highlighted number for the facts list, in HTML.
  const guessFact = () => guess !== null && [`${trim(guess, 1)}%`, `your guess,<br>${guessGap()}`];

  function answer() {
    const p = (...lines) => lines.filter(Boolean).map((l) => `<p>${l}</p>`).join("");
    const source = (text) => `<p class="source">${text}</p>`;
    const line = `<p class="unit">of ${putts} for ${who}${hidden ? "" : ", an estimate"}</p>`;
    const facts = (...pairs) => `<ul class="facts">${pairs.filter(Boolean).map(([n, label]) => `<li><b>${n}</b>${label}</li>`).join("")}</ul>`;
    const tour = [v.tour_text, "Tour pros<br>make"];
    if (hidden) {
      return `<div class="tile is-red">?</div>${line}${facts(tour)}${p("What is your guess?")}` +
        `<div class="btns after"><button class="btn is-green" type="button" data-answer="show">Show the answer</button><a class="btn is-plain" href="#guess">Type a guess</a></div>`;
    }
    if (!has) {
      return `<h2>No number for you past 14 feet</h2>${p(`The averages we have for a 0 to 30 handicap stop at ${stop}.`,
        `Tour pros make about ${v.tour_text} of ${putts}. Most of these miss, so roll it close and take two.`, guessText())}` +
        source("The Tour number is an estimate from PGA Tour shot data.");
    }
    return `<div class="tile is-red">${v.hcp_text}</div>${line}${facts(tour, guessFact())}${p(tens(x.hcp_pct))}` +
      source(`Estimates from Arccos and PGA Tour shot data. Our handicap averages stop at ${stop}.${estimate ? ` Arccos stops at a ${TOP} handicap, and Shot Scope averages set the drop past it.` : ""}`);
  }

  function green() {
    const span = Math.max(GREEN_FT, d);
    const u = metric ? FT_M : 1;
    const rings = (d > GREEN_FT + 1 ? FAR : NEAR)[unit].map((r) => ({ at: r / u, r }))
      .filter(({ at }) => at <= span && Math.abs(at - d) >= span / 40) // a ring under the red one says the same thing
      .map(({ at, r }) => {
        const m = make(at, h);
        return { at, label: `${r} ${metric ? "m" : "ft"}`, ...(!hidden && m.hcp_pct !== null && { value: pct(m.hcp_pct) }) };
      });
    const mine = hidden ? { value: "?", label: short(d) } : has ? { value: v.hcp_text, label: short(d) } : { value: num(d), label: metric ? "m away" : "feet away" };
    const list = rings.filter((r) => r.value).map((r) => `${r.value} from ${r.label}`).join(", ");
    return {
      alt: `A putting green from above with a ball ${long(d)} from the hole.` +
        (hidden ? " The answer is hidden while you guess." : ` ${has ? `${capital(who)} makes ${v.hcp_text} from there.` : "We have no number from there."} Other lengths: ${list}.`),
      span, rings, answer: { at: d, ...mine },
    };
  }

  function ladder() {
    const rows = LADDER_FT.map((ft) => ({ ft, on: Math.abs(ft - d) < 1e-9 }));
    if (!rows.some((r) => r.on)) rows.push({ ft: d, on: true });
    const body = rows.sort((a, b) => a.ft - b.ft).map(({ ft, on }) => {
      const m = make(ft, h);
      return `<tr${on ? ' class="is-on"' : ""}><th scope="row">${short(ft)}${on ? " <small>your putt</small>" : ""}</th>` +
        (hidden ? "" : `<td>${m.hcp_pct === null ? "No data" : pct(m.hcp_pct)}</td>`) + `<td>${pct(m.tour_pct)}</td></tr>`;
    }).join("\n");
    return `<thead><tr><th scope="col">Putt length</th>${hidden ? "" : `<th scope="col">You, ${h}</th>`}<th scope="col">Tour pros</th></tr></thead>\n<tbody>${body}</tbody>`;
  }

  // What Arccos and the PGA Tour counted in the bands that hold this length.
  function counted() {
    const arccos = hidden ? [] : x.s6.flatMap((b) => b.values.map(([hcp, val]) => [`Arccos, ${hcp} handicap`, bandText(b.lo_ft, b.hi_ft), `${val}%`, "Not given"]));
    const tour = x.s2.map((b) => ["PGA Tour, 2026", bandText(b.lo_ft, b.hi_ft), b.pct > 99 ? "Over 99%" : pct(b.pct), fmt(b.attempts, 0)]);
    return `<thead><tr><th scope="col">Who</th><th scope="col">Putts from</th><th scope="col">Made</th><th scope="col">Putts counted</th></tr></thead>\n<tbody>` +
      [...arccos, ...tour].map(([a, b, c, e]) => `<tr><th scope="row">${a}</th><td data-label="Putts from">${b}</td><td data-label="Made">${c}</td><td data-label="Putts counted">${e}</td></tr>`).join("\n") + "</tbody>";
  }

  function half() {
    const one = (ft) => (ft === null ? "No data" : `${fmt(metric ? ft * FT_M : ft, 1)} ${metric ? "m" : "ft"}`);
    const names = ["Tour pros, 2003 to 2010", "Shoot 90", "Pros, shoot 64 to 79", "Shoot 70 to 83", "Shoot 84 to 97", "Shoot 97 to 120"];
    const rows = [
      ...(hidden ? [] : [[`You, ${h}`, one(halfFt(h)), "Our estimate", true]]),
      ["Tour pros", one(halfFt()), "Our estimate"],
      ...HALF_ROWS.map(([, ft, src], i) => [names[i], one(ft), src === "S1" ? "Broadie, 2012" : "Broadie, 2008"]),
    ];
    return `<thead><tr><th scope="col">Golfers</th><th scope="col">Half go in from</th><th scope="col">Source</th></tr></thead>\n<tbody>` +
      rows.map(([a, b, c, on]) => `<tr${on ? ' class="is-on"' : ""}><th scope="row">${a}</th><td data-label="Half go in from">${b}</td><td data-label="Source">${c}</td></tr>`).join("\n") + "</tbody>";
  }

  function three() {
    return `<thead><tr><th scope="col">First putt from</th><th scope="col">Three-putts</th><th scope="col">Three-putts and tries</th></tr></thead>\n<tbody>` +
      v.three.map((r, i) => `<tr><th scope="row">${bandText(...[[0, 5], [5, 10], [10, 15], [15, 20], [20, 25], [25, null]][i])}</th><td>${r.value}</td><td>${r.count}</td></tr>`).join("\n") + "</tbody>";
  }

  function drill() {
    const made = has ? Number(fmt(x.hcp_pct, 0)) : null;
    const tour = Number(fmt(x.tour_pct, 0));
    const steps = [
      ["Set the putt.", `This one is ${long(d)} for ${who}. Hide the answer before the student looks.`],
      ["Ask.", `Out of 100 putts from here, how many does ${who} make? Write the guess down.`],
      ["Show.", hidden ? `Tap "Show the answer", or type the guess in <a href="#guess">Test your guess</a>.` : has ? `It is about ${made} of 100, an estimate from Arccos${estimate ? " and Shot Scope" : ""} averages. Tour pros make about ${tour}, an estimate from PGA Tour shot data.` : `We have no number for ${who} past ${stop}. Tour pros make about ${tour} of 100, an estimate from PGA Tour shot data.`],
      ["Talk about the gap.", `${hidden || guess === null ? "" : `${guessText()} `}A student who guesses high counts normal misses as bad putts.`],
      ["Practice the pace.", `${hidden || !has ? `Even a Tour pro misses about ${100 - tour} of 100 from here.` : `${capital(who)} misses about ${100 - made} of 100 from here.`} Roll each putt to stop no more than ${long(2)} past the hole, so a miss leaves a tap-in.`],
    ];
    return steps.map(([a, b]) => `<li><b>${a}</b> ${b}</li>`).join("\n");
  }

  const chartTitle = hidden ? `From ${long(d)}, Tour pros make ${v.tour_text}. Your line shows after you guess.`
    : has ? `From ${long(d)}, Tour pros make ${v.tour_text} and ${who} makes ${v.hcp_text}`
      : `From ${long(d)}, Tour pros make ${v.tour_text}. Your line stops at ${stop}.`;
  const chartNote = `The black line is Tour pros, an estimate. Gray steps are putts the PGA Tour counted in 2026.` +
    (hidden ? "" : ` The red line is you, ${estimate ? "an estimate past the Arccos data" : "an estimate too"}.`) +
    (v.s6_hcps.length ? ` Red steps are Arccos averages for a ${v.s6_hcps.join(" and a ")} handicap.`.replace(/\ba (8|11|18)\b/g, "an $1") : "") +
    " Short putts get more room on the bottom scale.";

  return { v, has, long, answer, green, ladder, counted, half, three, drill, guessText, chartTitle, chartNote, steps: v.s6_hcps };
}

/** Three-putts by handicap, Arccos 2017. */
export const threeByHandicap = () => `<thead><tr><th scope="col">Handicap</th><th scope="col">Three-putts</th></tr></thead>\n<tbody>` +
  Object.entries(S11).map(([k, p]) => `<tr><th scope="row">${k === "15+" ? "15 and up" : k.replace("-", " to ")}</th><td>${p}%</td></tr>`).join("\n") + "</tbody>";

/** The furthest our curve sits from an Arccos band, in whole points. */
export const worstMiss = () => Math.ceil(Math.max(...fit().flatMap((f) => f.bands.map((b) => Math.abs(b.modeled_pct - b.s6_pct)))));

export { AMATEUR_FT, FT_M, LENGTH_FT };
