/*
 * What the start line page says, as text and HTML, from the model in startline.js. No DOM, so
 * scripts/seo/prerender.mjs writes the same words into index.html that app.js puts on screen.
 * view.js keeps the address keys and the number texts that tests/parity.mjs checks against the Python.
 */

import { RH, WF, degText, make, missText, pMake, pctText } from "./startline.js";
import { fmt, pageView, parseQuery, presetSd } from "./view.js";

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
// view.js writes "deg" and "centre" because the Python does. The page says degrees and center.
const plain = (s) => s.replace(/\b1 deg\b/g, "1 degree").replace(/\bdeg\b/g, "degrees").replace(/\bcentre\b/g, "center").replace(/ hcp\b/g, " handicap");
const nowrap = (s) => s.replace(/(\d[\d.]* (?:degrees?(?: (?:right|left))?|in 100|cm|mm|in|ft|m))(?![\w/])/g, '<span class="nw">$1</span>');
const text = (s) => nowrap(plain(esc(s)).replace(/\bS(\d{1,2})\b/g, '<a href="#s$1">S$1</a>'));
const head = (...names) => `<thead><tr>${names.map((x) => `<th scope="col">${x}</th>`).join("")}</tr></thead>\n`;

// "62 in 100" as a number for a tile or a column that says "of 100".
const ofHundred = (t) => t.replace("more than 99", "99+").replace("fewer than", "Under").replace(" in 100", "");

/** The four spreads: the name in a sentence, and what the source measured it against. */
export const SPREADS = {
  tour: { name: "Top Tour pros", who: "a top Tour pro", from: "S1", aim: true },
  elite: { name: "Elite golfers", who: "an elite golfer", from: "S1", aim: true },
  hcp10: { name: "10 handicap", who: "a 10 handicap", from: "S1", aim: true },
  amateur: { name: "Average amateur", who: "an average amateur", from: "S10", aim: false },
};
export const faceWord = (x) => (x > 0 ? "open" : x < 0 ? "closed" : "square");
export const pathWord = (x) => (x > 0 ? "in-to-out" : x < 0 ? "out-to-in" : "straight");

/** The address to a state. With none of the page's keys it opens on a face 1 degree open, which misses. Any key keeps
 * the straight putt the old links had. */
export function readState(query) {
  const st = parseQuery(query);
  const keys = new URLSearchParams(query);
  if (!["d", "f", "p", "c", "sd", "v", "m"].some((k) => keys.has(k))) st.f = 1;
  return st;
}

/** Everything the page says for one state from readState(). */
export function words(st) {
  const v = pageView(st);
  const r = make(v.d_m, st.f, st.p, v.sd, st.v);
  const unit = st.m ? "m" : "ft";
  const straight = degText(r.start) === "straight";
  const side = r.start > 0 ? "right" : "left";
  const deg = `${fmt(Math.abs(r.start), 2)}\u00b0`;
  const size = straight ? "0\u00b0" : deg;
  const miss = missText(r.miss_m, unit).replace(/^0\.0 /, "under 0.1 ");
  const inside = missText(Math.max(0, r.w_m - Math.abs(r.offset_m)), unit).replace(/^0\.0 /, "<0.1 ");
  const s = SPREADS[st.c];
  const who = v.typed ? "you" : s.who;
  const relative = v.typed ? "" : s.aim ? "counted from each golfer's own aim" : "counted from the target, so aim errors are in it";
  const open = missText(2 * r.w_m, unit);

  function meaning() {
    const face = Math.abs(r.from_face), path = Math.abs(r.from_path);
    if (st.f === 0 && st.p === 0) return "A square face and a straight path start the ball on your aim. Turn the face 1 degree and it misses from here.";
    if (straight) return "Your face and your path cancel out, so the ball starts on your aim.";
    const against = st.f * st.p < 0;
    if (face >= path) return `Your face sends it ${side}.${against ? " Your path pulls some of that back." : st.p === 0 ? "" : " Your path adds a little."}`;
    return `Your path sends it ${side}.${against ? " Your face pulls some of that back." : st.f === 0 ? " The same error in the face moves the ball almost five times as far." : " Your face adds to it."}`;
  }

  function answer() {
    const facts = [
      r.drops ? [inside, "inside<br>the edge"] : [miss.replace("under ", "<"), "past<br>the edge"],
      [`${fmt(r.tol, 2)}\u00b0`, "is the most<br>that drops"],
      [`${fmt(100 * WF, 0)}%`, "the face's<br>share"],
    ];
    return `<h2>${r.drops ? "Drops" : `Misses ${side}`}</h2><div class="tile is-red">${size}</div>` +
      `<p class="unit">${straight ? "off your aim at the start, an estimate" : `${side} of your aim at the start, an estimate`}</p>` +
      `<ul class="facts is-three">${facts.map(([n, l]) => `<li><b>${n}</b>${l}</li>`).join("")}</ul><p>${meaning()}</p>` +
      `<p class="source">Estimates, from Karlsen's putting study and SAM PuttLab. A straight, flat putt by a right-handed golfer.</p>`;
  }

  const picture = () => ({
    alt: `A ${v.len_text} putt from above. ${straight ? "It starts straight" : `It starts ${deg.replace("\u00b0", " degrees")} ${side}`} and ${r.drops ? "drops" : `misses ${miss} ${side} of the edge`}. The hole is ${missText(2 * RH, unit)} wide and ${open} of it catches a ${st.v} putt. A fan shows where ${who === "you" ? "your putts" : `${who}'s putts`} start.`,
    length: v.d_m, start: r.start, spread: v.sd, hole: RH, open: r.w_m,
    startTile: { value: straight ? "Straight" : `${deg} ${side}`, label: "starts" },
    holeTile: r.drops ? { value: "Drops", label: `from ${v.len_text}` } : { value: miss.replace("under ", "<"), label: `${side} of the edge` },
    openTile: { value: open, label: "catches it" },
  });
  const caption = `Light fan: where about 2 in 3 putts start for ${who}, a ${fmt(v.sd, 2)}\u00b0 spread. Faint fan: about 19 in 20.`;

  // Where the start comes from.
  const sum = () => {
    const part = (x) => fmt(x, 2).replace(/^-/, "\u2212");
    return `<table class="data is-compact"><thead><tr><th scope="col">Part</th><th scope="col">Your number</th><th scope="col">Share</th><th scope="col">Turns the ball</th></tr></thead>\n<tbody>` +
      [["Face", st.f, WF, r.from_face], ["Path", st.p, 1 - WF, r.from_path]].map(([k, x, w, y]) => `<tr><th scope="row">${k}</th><td>${fmt(x, 1)}\u00b0</td><td>${fmt(w, 2)}</td><td>${part(y)}\u00b0</td></tr>`).join("\n") +
      `\n<tr class="is-on"><th scope="row">Start</th><td></td><td></td><td>${part(r.start)}\u00b0</td></tr></tbody></table>`;
  };

  // The chance of a make from the start line alone.
  const chance = () => {
    const num = pctText(r.p).replace("more than 99", "99+").replace("fewer than 1", "Under 1");
    const rows = [
      [v.typed ? "Your spread" : s.name, v.sd, r.p, true],
      ...(straight ? [] : [["Same spread, straight start", v.sd, pMake(v.d_m, 0, v.sd, st.v), false]]),
      ...["tour", "elite"].filter((k) => v.typed || k !== st.c).map((k) => [`${SPREADS[k].name}, your start`, presetSd(k), pMake(v.d_m, r.start, presetSd(k), st.v), false]),
    ];
    return `<ul class="facts"><li><b>${num}</b>drop from ${v.len_text},<br>an estimate</li></ul>` +
      `<table class="data is-compact">${head("Whose starts", "Spread", "Drop, of 100")}<tbody>` + rows.map(([a, sd, p, on]) => `<tr${on ? ' class="is-on"' : ""}><th scope="row">${a}</th><td>${fmt(sd, 2)}\u00b0</td><td>${ofHundred(pctText(p))}</td></tr>`).join("\n") + "</tbody></table>" +
      `<p class="source">${v.typed ? "The spread is your own number." : `The ${fmt(v.sd, 2)}\u00b0 spread is ${relative} (<a href="#${s.from.toLowerCase()}">${s.from}</a>).`} The Tour and elite spreads are counted from each golfer's own aim (<a href="#s1">S1</a>).</p>`;
  };
  const chanceLead = `${v.len_text}, ${st.v} speed, face ${fmt(st.f, 1)}\u00b0 and path ${fmt(st.p, 1)}\u00b0.`;

  const ladder = () => {
    const names = [["Length"], ["Dying"], ["Firm"], ...(st.m ? [] : [["Robot test"]])];
    const rows = v.ladder.map((x) => ({ ...x, n: Number(x.len_text.split(" ")[0]) }));
    if (!rows.some((x) => x.mine)) rows.push({ n: st.d, mine: true, len_text: v.len_text, dying: fmt(make(v.d_m, 0, 0, 1, "dying").tol, 2), firm: fmt(make(v.d_m, 0, 0, 1, "firm").tol, 2), s3: "" });
    const robot = (x) => (/^\d/.test(x.s3) ? `${x.s3}\u00b0` : x.s3 ? "Stops at 12 ft" : "Not shown");
    return head(...names) + "<tbody>" + rows.sort((a, b) => a.n - b.n).map((x) =>
      `<tr${x.mine ? ' class="is-on"' : ""}><th scope="row">${x.len_text}${x.mine ? "<small>your putt</small>" : ""}</th><td>${x.dying}\u00b0</td><td>${x.firm}\u00b0</td>${st.m ? "" : `<td>${robot(x)}</td>`}</tr>`).join("\n") + "</tbody>";
  };

  return {
    v, r, answer, picture, caption, sum, chance, chanceLead, ladder,
    ladderYou: text(v.ladder_you), ladderRobot: text(v.ladder_s3_line),
    impact: text(v.impact_text), speed: text(v.speed_note),
    readout: text(v.picture_readout.replace(/^.*?\. (Starts)/, "$1")), widthNote: text(v.picture_width),
    coach: v.coach.map(([k, t]) => `<li><b>${k}.</b> ${text(k === "Try" ? "Type the student's face and path, then switch the spread from Average amateur to Top Tour pros and watch the fan narrow." : t.replace("S2's Tour players", "Tour players in one study (S2)").replace("Type it above", "Set it at the top").replace("Tour top 0.39", "Top Tour pros at 0.39").replace("Amateur average", "The average amateur at").replace("On this ", "An estimate: on this "))}</li>`).join("\n"),
    chart: {
      facts: v.chart_rows.map((x, i) => `<li><b>${ofHundred(x.val)}</b>${["your start<br>and spread", "top Tour pros,<br>straight", "elite golfers,<br>straight"][i]}</li>`).join(""),
      title: `From ${v.len_text}, ${who === "you" ? "you drop" : `${who} drops`} ${pctText(r.p)} on start line alone`,
      note: "The red line has your start and the spread you picked. The solid lines count the start line alone. The dotted lines are make rates from our make-putt tool, which count every kind of miss, so they sit lower.",
    },
    spreadNote: v.typed ? `The fan and the chances use your own number, ${fmt(v.sd, 2)}\u00b0.` : `${s.name}: ${fmt(v.sd, 2)}\u00b0, ${relative} (<a href="#${s.from.toLowerCase()}">${s.from}</a>).`,
  };
}
