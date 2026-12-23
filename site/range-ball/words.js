/*
 * What the range ball page says, as text and HTML, from the model in rangeball.js. No DOM, so
 * scripts/seo/prerender.mjs writes the same words into index.html that app.js puts on screen.
 * view.js keeps the address keys and the numbers that tests/parity.mjs checks against the Python.
 */

import { CARRY_INPUT, band, ratios } from "./rangeball.js";
import { YD_M, fmt, pageView } from "./view.js";

export const CLUBS = { driver: "Driver", mid: "Mid iron", wedge: "Wedge" };
export const BALLS = { unsure: "Not sure", standard: "Standard", limited: "Limited flight" };
export const SCREEN = { unsure: "Not sure", no: "No", yes: "Yes" };
const TESTER = { S1: "Golf Monthly", S2: "GOLF.com", S3: "GOLF.com robot", S4: "Golf Digest" };
const CLUB_NAME = { driver: "Driver", "7-iron": "7-iron", "6-iron": "6-iron", PW: "Wedge (PW)", "50\u00b0 wedge": "50\u00b0 wedge" };
const list = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

/** The limits of the box, in the unit on screen. */
export const limits = (metric) => (metric ? [Math.ceil(CARRY_INPUT[0] * YD_M), Math.floor(CARRY_INPUT[1] * YD_M)] : [...CARRY_INPUT]);

/** Everything the page says for one shot. model is the ball flight model from flight.js. */
export function words(st, model) {
  const v = pageView(st, model);
  const { g, c, m: metric } = st;
  const unit = metric ? "m" : "yd", units = metric ? "meters" : "yards", per = metric ? YD_M : 1;
  const n = (yd) => fmt(yd * per, 0);
  const span = (lo, hi) => (lo === hi ? lo : `${lo} to ${hi}`);
  const club = CLUBS[g].toLowerCase();
  const b = band(g, c);
  const gaps = ratios(g).map((r) => r.gap_pct), pct = span(fmt(Math.min(...gaps), 0), fmt(Math.max(...gaps), 0));
  const lost = span(n(b.lo_yd - c), n(b.hi_yd - c));
  const testers = list(v.points.map((p) => TESTER[p.source]));
  const wedge = g === "wedge";
  const mine = `${v.carry_text}-${units.slice(0, -1)} ${club}`;

  // ---------------------------------------------------------------- the answer

  const facts = `<ul class="facts is-three"><li><b>${lost}</b>${lost === "1" ? units.slice(0, -1) : units} lost on the range</li><li><b>${pct}%</b>shorter in ${v.points.length} tests</li><li><b>${v.s3.carry_text}</b>${units} by a robot test</li></ul>`;
  const source = (text) => `<p class="source">${text}</p>`;
  function answer() {
    if (v.state === "limited") {
      return `<div class="tile is-red is-words">No number</div><p class="unit">for your ${mine}, because no test has measured a limited flight ball</p>` +
        `<p>It flies shorter than a standard range ball. Use your range session for direction, and trust your on-course distances.</p>${source("From TrackMan's list of range balls. A seller's claim about the distance is in the fold on ball types.")}`;
    }
    if (v.state === "no_correction") {
      return `<div class="tile is-red">${v.carry_text}</div><p class="unit">${units}, the same as your ${club} on the screen</p>` +
        `<p>Your screen already turns range ball numbers into real ball numbers. Use what it shows.</p>${source("From TrackMan's notes on how its ranges convert.")}`;
    }
    const split = `<p class="msg">Wedge tests disagree. A robot hit range balls ${n(4)} ${units} farther.</p>`;
    const says = wedge ? "Two tests say a little shorter and one says longer. With a wedge, trust the distances you see on the course."
      : g === "driver" ? "Your driver goes farther on the course than the range shows, and the tests differ on how much." : "Your irons go farther on the course than the range shows, so do not pick clubs off range numbers.";
    return `${wedge ? split : ""}<div class="tile is-red is-words is-range">${v.band_text}</div><p class="unit">${units} with a real ball, from a ${mine} on range balls</p>${facts}` +
      `<p>${says}</p>${source(`From tests by ${testers}.${st.b === "unsure" ? " We assume a standard practice ball. A limited flight ball flies shorter still." : ""}`)}`;
  }

  // ---------------------------------------------------------------- the picture

  function picture() {
    const ticks = [50, 100, 150, 200, 250, 300, 350].map((t) => ({ at: t / per, label: t === 50 ? `50 ${unit}` : String(t) }));
    const carry = `${v.carry_text} ${unit}`;
    if (v.state === "no_correction") return { alt: `A driving range from above. Your ${club} lands at ${v.carry_text} ${units}, and the screen has already converted it.`, ticks, real: { from: c, to: c, value: carry, label: "real ball" } };
    const range = { at: c, value: carry, label: "range ball" };
    if (v.state === "limited") return { alt: `A driving range from above. Your limited flight ball lands at ${v.carry_text} ${units}. No test says where a real ball would land.`, ticks, range };
    return { alt: `A driving range from above. The range ball lands at ${v.carry_text} ${units}, and a real ball lands at ${v.band_text}.`, ticks, range, real: { from: b.lo_yd, to: b.hi_yd, value: "Real ball", label: "lands here" } };
  }
  const pictureNote = v.state === "limited" ? "Your range from above. We have no landing spot for a real ball."
    : v.state === "no_correction" ? "Your range from above, to scale." : "Your range from above, to scale. The red strip is where the tests put a real ball.";

  // ---------------------------------------------------------------- folds

  const testsTitle = v.state === "no_correction" ? "If your screen did not convert" : `Your ${mine} with a real ball, by each test`;
  function tests() {
    if (v.state === "limited") return "";
    const link = (ref) => `<a href="#${ref.toLowerCase()}">${ref}</a>`;
    const rows = v.points.map((p) => [TESTER[p.source], p.source, CLUB_NAME[p.club_text] ?? p.club_text, [p.method_text === "camera monitor" ? "Camera launch monitor" : "Monitor not named", p.shots_text && "10 shots a ball"].filter(Boolean).join(", "), p.carry_text]);
    rows.push([TESTER.S3, "S3", { driver: "Driver, 95 and 105 mph", mid: "5-iron, 85 mph", wedge: "Wedge (PW), 80 mph" }[g], `Swing robot, ${v.s3.gap_text}`, v.s3.carry_text]);
    return `<thead><tr><th scope="col">Test</th><th scope="col">Club</th><th scope="col" class="l">How</th><th scope="col">Carry, ${unit}</th></tr></thead>\n<tbody>` +
      `<tr class="is-on"><th scope="row">Your range ball</th><td data-label="Club">${CLUBS[g]}</td><td class="l" data-label="How">From your screen</td><td data-label="Carry, ${unit}">${v.carry_text}</td></tr>\n` +
      rows.map(([who, ref, a, how, yd]) => `<tr><th scope="row"><span>${who} (${link(ref)})</span></th><td data-label="Club">${a}</td><td class="l" data-label="How">${how}</td><td data-label="Carry, ${unit}">${yd}</td></tr>`).join("\n") + "</tbody>";
  }
  const testsNote = v.state === "limited" ? "No test here measured a limited flight ball. Pick another ball at the top to see each test."
    : "Each test hit both balls. We take its real ball carry over its range ball carry, and multiply your number by that. The red range runs from the smallest to the largest. The robot test printed yards and no carry, so we add its yards and keep it out of the range.";

  function why() {
    return `<thead><tr><th scope="col">Test and ball</th><th scope="col">Ball speed, mph</th><th scope="col">Launch</th><th scope="col">Spin, rpm</th><th scope="col">Measured carry, ${unit}</th><th scope="col">Our model, ${unit}</th><th scope="col">Model misses by</th></tr></thead>\n<tbody>` +
      v.why_rows.map((r) => `<tr${r.mine ? ' class="is-on"' : ""}><th scope="row">${TESTER[r.source]}, ${CLUB_NAME[r.club_text].toLowerCase().replace("(pw)", "(PW)")}<small>${r.ball_text === "Premium" ? "Real ball" : "Range ball"}</small></th><td>${r.speed_text}</td><td>${r.launch_text}\u00b0</td><td>${r.spin_text}</td><td>${r.printed_text}</td><td>${r.modeled_text} <small>estimate</small></td><td>${r.diff_text}${r.flagged ? " <small>over 5%</small>" : ""}</td></tr>`).join("\n") + "</tbody>";
  }
  const plain = (s) => s.replace(/\bS1 PW premium row\b/, "Golf Monthly wedge with a real ball").replace(/\bS1 (\S+) premium row\b/, "Golf Monthly $1 with a real ball").replace(/ yd\b/g, " yards").replace(/ m\b/g, " meters");
  const speedText = plain(v.speed_text);
  const pcts = /row ([\d.]+) to ([\d.]+) percent/.exec(v.why_lead), pair = /gap is ([\d.]+) \w+ against ([\d.]+)/.exec(v.why_lead);
  const whyText = `Our model lands every row ${pcts[1]} to ${pcts[2]} percent short, and it misses two rows by more than 5 percent. Both balls move together, so the gap holds up better: ${pair[1]} ${units} in our model and ${pair[2]} measured, for the Golf Monthly ${{ driver: "driver", mid: "7-iron", wedge: "wedge" }[g]}.`;

  function coach() {
    const caution = { driver: `The tests run from ${pct.replace(" to ", " to ")} percent shorter. Golf Digest put most of its gap down to mishits.`, mid: `Both tests had the range ball ${pct} percent shorter.`, wedge: `The tests disagree. The robot hit the range ball ${n(4)} ${units} farther.` }[g];
    const course = { band: `${v.band_text} ${units} with a real ball.`, no_correction: `${v.carry_text} ${units}. The screen already converts.`, limited: "No number for a limited flight ball." }[v.state];
    return [["Club.", `${CLUBS[g]}${v.group_clubs ? `, ${v.group_clubs}` : ""}.`], ["On the range.", `${v.carry_text} ${units} with a range ball.`], ["The caution.", caution], ["On the course.", course], ["Ask.", "Which number will you play on the course?"]]
      .map(([a, t]) => `<li><b>${a}</b> ${t}</li>`).join("\n");
  }
  return { v, b, answer, picture, pictureNote, tests, testsTitle, testsNote, why, whyText, speedText, coach, unit, units, lost, pct, testers };
}
