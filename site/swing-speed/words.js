/*
 * What the swing speed page says, as text and HTML, from the model in speed.js. No DOM, so
 * scripts/seo/prerender.mjs writes the same words into index.html that app.js puts on screen.
 * view.js holds the texts tests/parity.mjs checks against the Python.
 */

import { TOUR_FROM_MPH, answer as solve, smashText } from "./speed.js";
import { pageView } from "./view.js";

const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `\u2212${-n}` : "0");
const strokesWord = (s) => (s === "1.0" ? "stroke" : "strokes");

export function words(st) {
  const a = solve(st.speed, st.gain, st.smash, st.kind, st.units);
  const v = pageView(st);
  const meters = st.units === "m";
  const [u, unit, one] = meters ? ["m", "meters", "meter"] : ["yd", "yards", "yard"];

  const answer = () => `<div class="tile is-red">${signed(a.total_gain)}</div>`
    + `<p class="unit">${a.total_gain === 1 ? one : unit} longer off the tee with ${st.gain} more mph, an estimate</p>`
    + `<ul class="facts"><li><b>${a.strokes_round}</b>${strokesWord(a.strokes_round)}<br>a round</li><li><b>${signed(a.carry_gain)}</b>${a.carry_gain === 1 ? one : unit}<br>of carry</li><li><b>${a.per_mph_total}</b>${a.per_mph_total === "1.0" ? one : unit}<br>per mph</li></ul>`
    + `<p>${a.carry_gain > a.total_gain ? "Faster drives fly higher and land steeper, so you gain more in the air than you do after the roll." : "You gain about as much in the air as you do after the roll."}</p>`
    + `<p class="source">The yards come from our ball flight model. The strokes are an average from amateur rounds in an R&amp;A and USGA study.</p>`;

  const strip = () => {
    const rows = [["Now", v.strip.now], [`${st.gain} mph more`, v.strip.after], ["Gain", v.strip.gain]];
    return `<thead><tr><th scope="col">Driver</th><th scope="col">Club speed, mph</th><th scope="col">Ball speed, mph</th><th scope="col">Carry, ${u}</th><th scope="col">Total, ${u}</th></tr></thead>\n<tbody>`
      + rows.map(([name, cells], i) => `<tr${i === 2 ? ' class="is-on"' : ""}><th scope="row">${name}</th>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("\n") + "</tbody>";
  };

  const ladder = () => `<thead><tr><th scope="col">Driver, fastest first</th><th scope="col">Club speed, mph</th><th scope="col">Ball speed, mph</th></tr></thead>\n<tbody>`
    + v.ladder.map((r) => {
      const name = r.key === "you-now" ? "You now" : r.key === "you-after" ? `You with ${st.gain} more` : r.label;
      return `<tr${r.group === "you" ? ' class="is-on"' : ""}><th scope="row">${name}</th><td>${r.club}</td><td>${r.ball}</td></tr>`;
    }).join("\n") + "</tbody>";

  const own = () => `<li><b>${a.per_mph_total}</b>${unit} of total<br>per mph</li><li><b>${a.per_mph_carry}</b>${unit} of carry<br>per mph</li>`;

  // The sums behind the first screen, in one paragraph.
  const math = () => (st.kind === "ball" ? `You set a ball speed of ${a.ball_now} mph. At a smash factor of ${smashText(st.smash)} that is ${a.club_now} mph of club speed. ` : `Ball speed is your club speed times a smash factor of ${smashText(st.smash)}. `)
    + (meters ? `The strokes are ${a.total_gain} meters at 0.107 strokes a meter, which gives about ${a.strokes_round} a round.` : `The strokes are ${a.total_gain_yd} yards times 0.098 strokes a yard, which gives ${a.strokes_round} a round.`);
  const tour = () => (a.strokes_round_tour === null ? `From ${TOUR_FROM_MPH} mph this line also shows what the yards are worth on the PGA Tour.`
    : `On the PGA Tour the same ${unit} are worth about ${a.strokes_round_tour} ${strokesWord(a.strokes_round_tour)} a round.`);

  /** Two drives for pictures/landing.js. model is the ball flight model from ../ball-flight/flight.js. */
  const picture = (model) => {
    const drive = (mph, end) => {
      const p = model.scaleSpeed(model.preset("driver", "amateur"), mph);
      const ln = model.deliver(p.clubSpeed, p.attack, p.path, p.face, p.dynLoft, p.club, { spinTrim: p.spinTrim });
      const f = model.simulate(ln.ballSpeedMph, ln.launchDeg, ln.launchDirDeg, ln.spinRpm, ln.spinAxisDeg);
      return { x: f.x, z: f.z, end: model.roll(f), value: `${end} ${u}` };
    };
    return {
      alt: `Two drives from the side, and a close-up of where they stop. Now: ${a.total_now} ${unit} in total. With ${st.gain} more mph: ${a.total_after} ${unit}.`,
      from: { ...drive(a.club_now, a.total_now), label: "Now" },
      to: { ...drive(a.club_after, a.total_after), label: `${st.gain} mph more` },
      gap: `${a.total_gain} ${a.total_gain === 1 ? one : unit} longer`, unit: u, per: meters ? 0.9144 : 1, closeUp: "Where they stop",
    };
  };

  return { a, answer, strip, ladder, own, math, tour, picture };
}
