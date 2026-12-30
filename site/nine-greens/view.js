// Every sentence and number the page prints. No page access, so play.js, scripts/seo/prerender.mjs and
// tests/parity.mjs all print the same words. analysis/023-nine-greens/export.py mirrors screen().
import { FT, IN, LENGTHS, LEVELS, RH, STIMP, breakIn, countIn, countRead, dayEntry, expectedPutts, golfer, height, level, oneDecimal, onePuttPct, playsLikeFt, resultLine, sideWord, solve, stateFromUrl, threePuttPct } from "./greens.js";

const halfUp = (x) => Math.floor(x + 0.5);
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const LOADING = "Loading today's greens.";
export const EXAMPLE = "Example round. It does not count.";
export const NOT_AFFILIATED = "Not connected with any golf course.";
export const QUESTION = "What handicap do you putt like?";
export const FOR_FUN = "Our scale, made for fun. Luck decides a lot of one round.";
export const dayWords = (day) => `${MONTHS[+day.slice(4, 6) - 1]} ${+day.slice(6)}`;
/** Numbers stay beside their unit: "8 ft", "Stimp 10". */
export const keep = (html) => html.replace(/(\d|½) (ft|in|inches|feet|putts?|handicap|days?|rounds?|of 9)\b|Stimp \d+|30-plus/g, (m) => `<span class="nw">${m}</span>`);

// A streak of days opens a color for the ball and the flag. It never changes the putt.
export const TINTS = [
  { key: "white", name: "White ball, pink flag", days: 0, ball: "#ffffff", flag: "#f6b3c6" },
  { key: "yellow", name: "Yellow", days: 3, ball: "#ffe14d", flag: "#ffe14d" },
  { key: "blue", name: "Blue", days: 7, ball: "#4c9be0", flag: "#4c9be0" },
  { key: "purple", name: "Purple", days: 14, ball: "#a07be0", flag: "#a07be0" },
  { key: "black", name: "Black", days: 30, ball: "#2b2b2b", flag: "#2b2b2b" },
];

// ---------------------------------------------------------------- in play

export function where({ mode, file, course, day, today }) {
  if (mode === "practice") return "Practice: three putts that teach the read. Nothing counts.";
  const nine = file.endsWith("-back") ? "back nine" : "front nine", now = day === today;
  if (mode === "major") {
    const when = now ? "The Major" : `The Major, ${dayWords(day)}`;
    return course ? `${when}: the ${nine} at ${course}. Fast greens, no gimmes.` : `${when}: nine more greens from nine courses. Fast, no gimmes.`;
  }
  if (!course) return `${now ? "Today, the Saturday mix" : `${dayWords(day)}, a Saturday mix`}: nine greens from nine courses.`;
  return `${now ? "Today" : dayWords(day)}: the ${nine} at ${course}.`;
}

/** A putt with no rise can still break a foot or two, so "Level" alone would mislead. The Major keeps the side to itself. */
function levelWords(mode, ground, ball, cup, stimp) {
  const v = solve(ground, ball, cup, stimp), way = v && sideWord(breakIn(ball, cup, v));
  return !way ? "Level" : mode === "major" ? "Level, with break" : `Level, breaks ${way}`;
}

/** The putt to be hit. `ft` is the card's length for a first putt, null from any later lie. */
export function puttWords({ mode, ground, ball, cup, ft, label, number }) {
  const stimp = STIMP[mode] ?? STIMP.regular;
  const real = Math.hypot(cup[0] - ball[0], cup[1] - ball[1]) / FT, rise = (height(ground, ...cup) - height(ground, ...ball)) / IN;
  const inches = halfUp(Math.abs(rise));
  return {
    hole: `${mode === "practice" ? "Putt" : "Hole"} ${number}${label ? `, ${label}` : ""}`,
    length: `${ft ?? (real < 9.95 ? oneDecimal(real) : halfUp(real))} ft`,
    rise: inches ? `${rise > 0 ? "Uphill" : "Downhill"} ${inches} in` : levelWords(mode, ground, ball, cup, stimp),
    speed: `Green speed: Stimp ${stimp}`,
  };
}

/** The dot's own numbers: how far from the ball, and how far up or down. */
export function tagText(ft, riseIn) {
  const inches = halfUp(Math.abs(riseIn));
  return `${ft < 9.95 ? oneDecimal(ft) : halfUp(ft)} ft${inches ? ` ${riseIn > 0 ? "▲" : "▼"}${inches} in` : ", level"}`;
}

const INCHES = { 1: "an inch", 1.5: "an inch and a half", 2.5: "two and a half inches" }; // countIn(), in words

/** The line of help before a first putt. `ft` is the length on the card. */
export function tip({ mode, k, ft, keys, practiced }) {
  const how = keys ? "Drag back anywhere on the green and let go, or use the arrow keys and Enter." : "Pull back anywhere on the green, then let go.";
  if (mode === "major") return k ? "Pull back and let go. Read the slope from the map and the ground." : `${how} No grid, no numbers, no gimmes. Read the map.`;
  if (!k) return `${how} On level ground the ball reaches the red dot with a foot to spare. ${practiced ? "Aim for the slope." : "New here? Try Practice."}`;
  return `Count the sideways arrows from ball to cup, diagonal ones as half. From ${ft} feet, aim ${INCHES[countIn(ft)]} to the high side for each.`;
}

const half = (n) => String(n).replace("0.5", "½").replace(".5", "½");

/** Practice: what to do on each of the three putts. */
export function coach({ k, ground, ball, cup }) {
  const ft = Math.hypot(cup[0] - ball[0], cup[1] - ball[1]) / FT, rise = (height(ground, ...cup) - height(ground, ...ball)) / IN;
  const like = Math.max(1, halfUp(playsLikeFt(ft, rise, STIMP.regular))), pull = `Pull until the dot reads ${like} ft`;
  const read = countRead(ground, ball, cup), n = Math.abs(read.count);
  if (k < 2 || !n) {
    if (rise >= 1) return `Uphill. Each inch up costs about a foot of roll. ${pull}.`;
    if (rise <= -1) return `Downhill. Each inch down adds about a foot of roll. ${pull}.`;
    return `Close to level. ${pull}.`;
  }
  const toward = Math.sign(read.count), terms = read.squares.slice().reverse().map((s) => s * toward);
  const total = terms.map((s, i) => (i ? `${s < 0 ? "−" : "+"} ` : s < 0 ? "−" : "") + half(Math.abs(s))).join(" ");
  const way = toward > 0 ? ["right", "left"] : ["left", "right"], all = terms.every((s) => s >= 0) ? "all to the" : "to the";
  return `Count the arrows from ball to cup: ${total} = ${half(n)}, ${all} ${way[0]}. From ${halfUp(ft)} feet each is worth ${INCHES[countIn(ft)]}, so aim ${half(Math.abs(read.aim_in))} inches ${way[1]}, at the ring. ${pull}.`;
}

export function away(m) {
  const inches = halfUp(m / IN);
  return inches < 24 ? count(inches, "inch").replace("inchs", "inches") : `${Math.floor(inches / 12)} ft ${inches % 12} in`;
}

/** "low" when the ball went by on the side the ground falls to, "high" on the other. `aimIn` is where the putt that goes in starts. Null for a straight putt, a short one, or one that ran over the hole. */
export function missSide(path, ball, cup, aimIn) {
  const dx = cup[0] - ball[0], dy = cup[1] - ball[1], d = Math.hypot(dx, dy), way = sideWord(aimIn);
  const by = path.find((p) => ((p[0] - cup[0]) * dx + (p[1] - cup[1]) * dy) / d >= 0);
  if (!way || !by) return null;
  const right = ((by[0] - cup[0]) * dy - (by[1] - cup[1]) * dx) / d;
  return Math.abs(right) < RH ? null : right > 0 === (way === "right") ? "low" : "high";
}

/** The word over the view when a ball stops. */
export function call({ holed, gimme, first, short, left, ft, side }) {
  if (holed) return first && ft >= 20 ? "Bomb!" : "In the hole";
  if (gimme) return "Gimme";
  if (short) return left > 5 * FT ? "Way short" : "Short";
  return left > 6 * FT ? "Way by" : side ? `Missed ${side}` : "Missed";
}

/** Pace and aim, each against the putt that goes in. */
const graded = (grade) => (grade === "Pace: good. Aim: good." ? `${grade} It slid by the edge.` : grade);

const missed = (side, left) => `${side ? `Missed ${side}, ` : ""}${away(left)} away`;

export function afterMiss({ left, offGreen, grade, side }) {
  return `${missed(side, left)}. ${offGreen ? "Off the green, so you putt from the edge. " : ""}${grade ? `${graded(grade)} ` : ""}Putt again.`;
}

/** Over the next putt: the advice was for the last one, and this one is shorter. */
export function fromHere({ grade, ft }) {
  return `${grade ? `Your last putt. ${graded(grade)} ` : ""}From here, aim ${INCHES[countIn(ft)]} to the high side for each arrow.`;
}

/** After a hole: how it went and nothing else. The putts so far have their own place. */
export function afterHole({ mode, putts, gimme, picked, left, grade, last, side }) {
  const said = `${putts === 1 ? "One putt." : `${putts} putts.`}${gimme ? ` ${missed(side, left)}, picked up.` : ""}${grade ? ` ${graded(grade)}` : ""}`;
  if (picked) return `${said} Nine is the most for one hole.`;
  return mode === "practice" && last ? `${said} That is the whole read: count, aim, then pace.` : said;
}

export const soFar = (scores) => ({ putts: String(sum(scores)), word: `${sum(scores) === 1 ? "putt" : "putts"} so far` });

// ---------------------------------------------------------------- after a round

/** How far from the cup the first putts that missed finished, on average, in feet. Null when none did. */
export function missFeet(stops) {
  const missed = stops.filter((s) => !s.holed);
  return missed.length ? sum(missed.map((s) => Math.hypot(s.x, s.y))) / missed.length / FT : null;
}

/** The level as the red tile prints it. */
const tile = ({ key, number }) => (number ? String(number) : { tour: "Tour pro", scratch: "Scratch", "30+": "30+" }[key]);

/** `missFt` is null on an example round, which has no real first putts. */
export function result({ mode, scores, missFt, course }) {
  const putts = sum(scores), lv = level(mode, putts, missFt);
  return { tile: tile(lv), line: resultLine(mode, putts, missFt, course), name: lv.name, tagline: lv.tagline, putts: String(putts), ones: `${scores.filter((n) => n === 1).length} of 9` };
}

export function facts({ putts, ones, left }) {
  return `<li><b>${putts}</b>putts</li><li><b>${ones}</b>one-putts</li>` +
    `<li><b>${left === null ? "None" : `${oneDecimal(left)} ft`}</b>${left === null ? "missed first putts" : "average miss"}</li>`;
}

/** First putts that fit the digits of an example round. They were never hit, so they sit where the middle number does: 2.5 feet away on average. */
export function exampleStops(scores) {
  const near = [[-0.35, 0.42], [0.3, -0.5], [0.22, 0.6], [-0.2, -0.52], [0.5, 0.2], [-0.5, 0.3], [0.1, 0.58], [-0.4, -0.3], [0.35, 0.45]];
  const far = [[0.6, -1.7], [-0.5, 2], [0.9, 1.5], [-0.8, -1.9], [0.4, 2.2], [-1, 1.4], [0.2, -2.1], [0.8, 1.9], [-0.6, -1.6]];
  const stops = scores.map((n, k) => (n === 1 ? { holed: true, x: 0, y: 0 } : { holed: false, x: (n === 2 ? near : far)[k][0], y: (n === 2 ? near : far)[k][1] }));
  const f = 2.5 / (missFeet(stops) ?? 1);
  return stops.map((s) => ({ ...s, x: s.x * f, y: s.y * f }));
}

/** One line on the misses, from four missed first putts up. */
export function missLine(stops) {
  const missed = stops.filter((s) => !s.holed), short = missed.filter((s) => s.y < 0).length, long = missed.length - short;
  const low = missed.filter((s) => s.side === "low").length, high = missed.filter((s) => s.side === "high").length;
  if (missed.length < 4 || short === long) return "";
  if (short > long) return `${short} of your ${missed.length} missed first putts came up short. <a href="../putting-speed/">See how hard to hit a putt</a>`;
  const lab = '<a href="../putt-start-line/">See why putts miss left or right</a>';
  if (low > high && 2 * low >= long) return `${low} of your ${missed.length} missed first putts missed low. They broke more than you aimed for, so aim farther to the high side. ${lab}`;
  if (high > low && 2 * high >= long) return `${high} of your ${missed.length} missed first putts missed high. They broke less than you aimed for, so aim closer to the hole. ${lab}`;
  return `${long} of your ${missed.length} missed first putts went past or wide. ${lab}`;
}

/** One number for a level, so the best one can be kept: -1 for a Tour pro, 0 for scratch, 1 to 30, 31 past that. */
export function rank(mode, putts, missFt) {
  const { key, number } = level(mode, putts, missFt);
  return number ?? (key === "tour" ? -1 : 31);
}
const RANKED = { "-1": { key: "tour" }, 0: { key: "scratch" }, 31: { key: "30+" } };

export function averageLine({ average, streak }) {
  if (!average.rounds) return "";
  const best = golfer(RANKED[average.best] ?? { number: average.best });
  return `Your average: ${oneDecimal(average.putts / average.rounds)} putts over ${count(average.rounds, "round")}. Best: ${best}.${streak > 0 ? ` Your streak: ${count(streak, "day")}.` : ""}`;
}

export function unlockLine(tint) {
  return `${tint.days} days in a row. You opened the ${tint.name.toLowerCase()} ball and flag. Pick them under Ball and flag colors.`;
}

export const roundsLine = (n) => `${n.toLocaleString("en-US")} rounds so far.`;
export const STORED = "We store the nine scores and a random code.";
export const ONES_NOTE = "On the card, the last number under each hole is how many of 100 one-putted it today.";

// ---------------------------------------------------------------- tables

const td = (text) => `<td>${text}</td>`;

const range = (a, b) => (a === b ? a : `${a} to ${b}`);

/** The scale, beside what real golfers of each level take from the same nine distances. */
export function levelTable() {
  const row = ([most, key, first, name], i) => {
    const need = !i ? `${most} or fewer` : most === Infinity ? `${LEVELS[i - 1][0] + 1} or more` : most;
    const who = key === "tour" ? ["tour"] : key === "scratch" ? [0] : first ? [first, first + 4] : null;
    const real = who ? range(...[who[0], who[who.length - 1]].map((w) => oneDecimal(expectedPutts("regular", w)))) : "No data";
    const title = { tour: "Tour pro", scratch: "Scratch", "30+": "30+" }[key] ?? `${first} to ${first + 4}`;
    return `<tr><th scope="row">${title}${name.toLowerCase() === title.toLowerCase() ? "" : `<small>${name}</small>`}</th>${td(need)}${td(real)}</tr>`;
  };
  return `<thead><tr><th scope="col">Level</th><th scope="col">Putts here</th><th scope="col">Real golfers, estimate</th></tr></thead>\n<tbody>${LEVELS.map(row).join("\n")}</tbody>`;
}

/** Expected putts for the Tour and every handicap from 0 to 30. */
export function byHandicap() {
  const row = (name, who) => `<tr><th scope="row">${name}</th>${td(oneDecimal(expectedPutts("regular", who)))}${td(oneDecimal(expectedPutts("major", who)))}</tr>`;
  return `<thead><tr><th scope="col">Handicap</th><th scope="col">Regular nine</th><th scope="col">The Major</th></tr></thead>\n<tbody>${[row("Tour pros", "tour"), ...Array.from({ length: 31 }, (_, h) => row(h, h))].join("\n")}</tbody>`;
}

/** Putts from each distance of the regular nine, for four golfers. */
export function byLength() {
  const who = ["tour", 0, 15, 30], putts = (ft, w) => (2 - onePuttPct(ft, w) / 100 + threePuttPct(ft, w) / 100).toFixed(2);
  const rows = [...LENGTHS.regular].sort((a, b) => a - b).map((ft) => `<tr><th scope="row">${ft} ft</th>${who.map((w) => td(putts(ft, w))).join("")}</tr>`);
  return `<thead><tr><th scope="col">First putt</th><th scope="col">Tour</th><th scope="col">0</th><th scope="col">15</th><th scope="col">30</th></tr></thead>\n<tbody>${rows.join("\n")}</tbody>`;
}

/** The rows of results/count.csv. prerender.mjs writes them into the page. */
export function countTable(rows) {
  const line = (r) => `<tr><th scope="row">${r.lo_ft} to ${r.hi_ft} ft</th>${td(halfUp(Number(r.count_holed_pct)))}${td(halfUp(Number(r.straight_holed_pct)))}</tr>`;
  return `<thead><tr><th scope="col">Putt</th><th scope="col">Aimed by the count</th><th scope="col">Aimed at the cup</th></tr></thead>\n<tbody>${rows.map(line).join("\n")}</tbody>`;
}

const isoWords = (iso) => `${MONTHS[+iso.slice(5, 7) - 1]} ${+iso.slice(8)}, ${iso.slice(0, 4)}`;

/** Each course, its survey and the day it was flown. */
export function surveyTable(surveys) {
  const line = (s) => `<tr><th scope="row">${s.course}</th><td data-label="Survey" class="l">${s.dataset.replaceAll("_", " ")}</td><td data-label="Flown">${isoWords(s.flown)}</td></tr>`;
  return `<thead><tr><th scope="col">Course</th><th scope="col" class="l">Survey</th><th scope="col">Flown</th></tr></thead>\n<tbody>${surveys.map(line).join("\n")}</tbody>`;
}

// ---------------------------------------------------------------- the whole screen, for the checks

/** What the page prints for an address on a day. `nine` is the decoded file for its mode, or practice. */
export function screen({ query, launch, today, calendar, nine }) {
  const s = stateFromUrl(query, launch, today), entry = dayEntry(calendar, s.d), scores = [...s.r].map(Number);
  const practice = s.m === "practice", file = practice ? "practice" : entry[s.m], over = scores.length === 9;
  const out = {
    file, where: where({ mode: s.m, file, course: entry.course, day: s.d, today }),
    example: scores.length ? EXAMPLE : "", card: scores,
  };
  if (over) return { ...out, result: result({ mode: s.m, scores, missFt: null, course: entry.course }) };
  const h = nine.holes[scores.length], { ball, hole: cup } = h.putts[practice ? "regular" : s.m];
  const lengths = practice ? [8, 8, 12] : LENGTHS[s.m];
  const putt = puttWords({ mode: s.m, ground: h, ball, cup, ft: lengths[scores.length], label: entry.course || practice ? "" : h.course, number: practice ? scores.length + 1 : h.number });
  return { ...out, putt, coach: practice ? coach({ k: scores.length, ground: h, ball, cup }) : "" };
}
