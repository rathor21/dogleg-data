/*
 * What the tee height page says, as text and HTML, from the model in tee.js. No DOM, so
 * scripts/seo/prerender.mjs writes the same words into index.html that app.js puts on screen.
 * view.js holds the address keys and the numbers tests/parity.mjs checks against the Python.
 */

import { TESTED_RANGE_IN } from "./tee.js";
import { fmtAbs, pageView, parseQuery, teeText } from "./view.js";

const US_OPEN = { lo: 0.881, hi: 1.669, mean: 1.3 };
/** The four data sets, as the page names them. */
export const SET_NAMES = {
  men_p1_all: "9 men, some shots off turf", men_p1_driver: "3 men, driver only",
  men_p2: "7 men, driver and 3-wood", women_p2: "7 women, driver and 3-wood",
};
const SET_NOTES = {
  men_p1_all: "Men Phase I in the report, 9 players with a driver. Six of the nine slopes include shots off turf.",
  men_p1_driver: "Men Phase I, driver only, 3 players (n = 3) and no turf shots.",
  men_p2: "Men Phase II, 7 players. The test mixed the driver and a 3-wood, so tee height and club change together.",
  women_p2: "Women Phase II, 7 players. The test mixed the driver and a 3-wood, so tee height and club change together.",
};
const KEYS = ["cs", "u", "t", "a", "sh", "set", "fh", "mm", "m"];
const FIRST_VISIT_IN = 1.6; // inside the tested heights, and it shows what a new tee does

/** The address to a state. With none of the page's keys it opens on a new tee of 1.6 inches. Any key keeps the two equal
 * tees the old links had. */
export function readState(query) {
  const st = parseQuery(query);
  const keys = new URLSearchParams(query);
  if (!KEYS.some((k) => keys.has(k))) st.t = FIRST_VISIT_IN;
  return st;
}

const degrees = (text) => (/[1-9]/.test(text) ? `${text.replace("\u2212", "")}\u00b0 ${text.startsWith("\u2212") ? "down" : "up"}` : "level");

/** tee is createTee(model, data), st the state from view.js. */
export function words(tee, st) {
  const v = pageView(tee, st);
  const [du, unit] = st.m ? ["m", "meters"] : ["yd", "yards"];
  const tu = v.tee_unit;
  const inch = (x) => `${teeText(x, st.mm)}\u00a0${tu}`;
  const from = `${v.u_text}\u00a0${tu}`, to = `${v.t_text}\u00a0${tu}`;
  const range = `${inch(TESTED_RANGE_IN[0])} to ${st.mm ? inch(TESTED_RANGE_IN[1]) : "1.669\u00a0in"}`;
  const untested = [...new Set([!v.u_tested && from, !v.t_tested && to].filter(Boolean))];

  function answer() {
    const facts = (...list) => `<ul class="facts">${list.map(([n, t]) => `<li><b>${n}</b>${t}</li>`).join("")}</ul>`;
    const warn = untested.length ? `<p><b>${untested.join(" and ")} ${untested.length > 1 ? "are" : "is"} outside the heights the tests cover,</b> ${range}.</p>` : "";
    const source = `<p class="source">Height is from the ground to the bottom of the ball. An estimate from our flight model and an R&amp;A and USGA test.</p>`;
    if (v.equal) {
      return `<div class="tile is-red">${v.carry_usual_text}</div><p class="unit">${unit} of carry from a ${from} tee, an estimate</p>`
        + facts([v.total_usual_text, `${unit} with the roll, estimate`], [inch(US_OPEN.mean), "average tee, 2021 US Open"])
        + warn + `<p><b>No single tee height wins.</b> In the test, a golfer's usual height did not predict distance. Move the new tee to see what it changes for you.</p>${source}`;
    }
    if (!v.model_ok) {
      return `<div class="tile is-red is-words">No data</div><p class="unit">for a move from ${from} to ${to}</p>`
        + facts([v.carry_usual_text, `${unit} from ${from}, estimate`])
        + `<p>That tee moves the strike too far from the center of the face for our model. Bring the two heights closer.</p>${warn}${source}`;
    }
    const way = v.lower ? "lower" : "higher";
    return `<div class="tile is-red">${v.change_text}</div><p class="unit">${unit} of carry with the ${way} tee, an estimate</p>`
      + facts([v.carry_usual_text, `${unit} from ${from}`], [v.carry_new_text, `${unit} from ${to}`], [`${v.strike_change_text} mm`, `${way} on the face`])
      + warn + `<p>${v.lower ? "A lower tee moves the strike down the face and makes you swing more down." : "A higher tee moves the strike up the face and makes you swing more up."} <b>No single tee height wins.</b></p>${source}`;
  }

  const attack = v.equal ? `Attack angle: ${degrees(v.attack_usual_text)}` : `Attack angle: ${degrees(v.attack_new_text)}, was ${degrees(v.attack_usual_text)}`;
  function picture() {
    const strike = { at: v.strike_new_mm };
    if (v.equal) Object.assign(strike, Math.abs(st.sh ?? 0) < 0.05 ? { value: "Center", label: "strike" } : { value: `${fmtAbs(v.strike_usual_mm, 1)} mm`, label: `${v.strike_usual_mm > 0 ? "above" : "below"} center` });
    else Object.assign(strike, { was: v.strike_usual_mm, value: `${v.strike_change_text} mm`, label: v.lower ? "lower strike" : "higher strike" });
    if (!v.model_ok) { strike.at = v.strike_usual_mm; delete strike.was; strike.value = ""; }
    return {
      alt: `A driver meets a ball teed ${to} high, from the side.${v.equal ? ` The strike is ${v.strike_usual_text}.` : ` The usual tee is ${from}. The strike moves from ${v.strike_usual_text} to ${v.strike_new_text}.`} ${attack}.`,
      face: st.fh, strike, tee: { at: st.t, value: to, label: v.equal ? "your tee" : "new tee" },
      ...(!v.equal && { usual: { at: st.u, value: from, label: "usual tee" } }),
      notes: [v.model_ok ? attack : "Outside the model's range", "Tee height is to the bottom of the ball"],
    };
  }

  const nothing = v.equal ? "Move the new tee to split the change into its two causes." : v.model_ok ? "" : "Our model has no result for this change, because it moves the strike or the attack angle too far.";
  function levers() {
    if (nothing) return "";
    const way = v.lower ? "down" : "up";
    const rows = [
      ["Strike height", `${v.strike_change_text} mm ${way} the face, to ${v.strike_new_text}`, v.strike_part_text],
      ["Attack angle", `from ${degrees(v.attack_usual_text)} to ${degrees(v.attack_new_text)}`, v.attack_part_text],
      ["Where they overlap", "", v.overlap_text],
      ["Both together", `carry ${v.carry_usual_text} to ${v.carry_new_text} ${du}`, v.change_text],
    ];
    return `<thead><tr><th scope="col">Cause</th><th scope="col">Carry, ${du}</th></tr></thead>\n<tbody>`
      + rows.map(([a, b, c], i) => `<tr${i === 3 ? ' class="is-on"' : ""}><th scope="row">${a}${b ? `<small>${b}</small>` : ""}</th><td>${c}</td></tr>`).join("\n") + "</tbody>";
  }
  const leversLine = () => nothing || `${v.cs_text} mph, from ${from} to ${to}. Every number is an estimate. With the roll, the total goes from ${v.total_usual_text} to ${v.total_new_text} ${unit} (${v.total_change_text}).`
    + (!v.lower && v.strike_part < 0 ? " The strike moves up the face and still costs you carry, because the model takes the same speed off above the center as below it." : "");

  const check = () => `<li><b>${v.per_inch_ok ? v.per_inch_modeled_text : "No data"}</b>${unit} per inch<br>in our model, estimate</li><li><b>${v.per_inch_measured_text}</b>${unit} per inch<br>in the test, measured</li>`;
  const checkLine = () => (!v.per_inch_ok ? "Our model has no result here, because an inch of tee moves the strike or the attack angle too far."
    : `${v.per_inch_larger === "measured" ? "The test found more than our model gives." : "Our model gives more than the test found."} Both are the carry gained for each inch you raise the tee, from half an inch below ${from} to half an inch above it, at ${v.cs_text} mph.`);

  const mine = (h) => (h < US_OPEN.lo ? "below" : h > US_OPEN.hi ? "above" : "inside");
  const usOpen = () => `Your ${v.equal ? "" : "usual "}${from} is ${mine(st.u)} that range${v.equal ? "." : `, and the new ${to} is ${mine(st.t)} it.`}`;

  return {
    v, answer, picture, levers, leversLine, check, checkLine, usOpen,
    setNote: () => SET_NOTES[st.set],
    clubNote: () => v.club_note.replace(/\s*\(sd ([\d.]+, )?larger than the mean\)/, ", and the spread between players was larger than that").replace(/\s*\(sd ([\d.]+)\)/, ", with a spread of $1"),
    thumbText: () => `${v.thumb_text}\u00a0${tu}`,
    thumbPicture: () => ({
      alt: `A driver with a ${v.fh_text} mm face sits on the ground. Half the ball sits above the top of the club, so its bottom is ${v.thumb_text} ${tu} off the ground.`,
      face: st.fh, faceText: v.fh_text, soled: true, tee: { at: v.thumb_in, value: `${v.thumb_text}\u00a0${tu}`, label: "rule of thumb" }, notes: ["Tee height is to the bottom of the ball"],
    }),
  };
}
