// Every sentence and number the page prints. No page access, so play.js, scripts/seo/prerender.mjs and
// tests/parity.mjs all print the same words. analysis/023-nine-greens/export.py mirrors screen().
import { FT, IN, LENGTHS, LEVELS, RH, RULES, breakIn, countRead, dayEntry, dayNumber, expectedPutts, famousLine, famousShift, gameRules, height, level, oneDecimal, onePuttPct, playsLikeFt, resultLine, rulesFor, sideWord, stateFromUrl, sumLine, threePuttPct, tile } from "./greens.js";
import { missFeet } from "./record.js";
import { aimWords, moveWords } from "./cups.js";

const halfUp = (x) => Math.floor(x + 0.5);
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Thursday", "Friday", "Saturday", "Sunday", "Monday", "Tuesday", "Wednesday"]; // day 0 was a Thursday

export const LOADING = "Loading today's greens.";
export const EXAMPLE = "Example round. It does not count.";
export const QUESTION = "What handicap do you putt like?";
export const dayWords = (day) => `${MONTHS[+day.slice(4, 6) - 1]} ${+day.slice(6)}`;
export const nth = (n) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;
/** Numbers stay beside their unit: "8 ft", "Stimp 10". */
export const keep = (html) => html.replace(/(\d|½) (ft|in|inches|feet|cups?|putts?|handicap|days?|rounds?|of 9|h|min)\b|Stimp \d+|30-plus/g, (m) => `<span class="nw">${m}</span>`);

// ---------------------------------------------------------------- in play

/** What the round on screen is worth, over the sign. `standing` is the putts of the round that already counts, `friend` the line from a friend's link. */
export function status({ mode, course, day, today, standing = null, friend = "", example = false }) {
  if (example) return EXAMPLE;
  if (mode === "practice") return "<b>Tutorial.</b> Three putts. Nothing counts.";
  const dare = friend ? `<b>${friend}</b> ` : "", famous = mode === "famous";
  if (day > today) return `${dare}This nine opens on ${dayWords(day)}. Until then nothing counts.`;
  if (day < today) {
    const ago = dayNumber(today) - dayNumber(day), when = ago === 1 ? "yesterday" : ago < 7 ? WEEKDAYS[dayNumber(day) % 7] : dayWords(day);
    return `${dare}This ${famous ? "putt" : "nine"} is from ${when}, so it does not count. <a href="./${mode === "regular" ? "" : `?m=${mode}`}">Play today's</a>`;
  }
  if (standing !== null) return `${dare}<b>Replay.</b> Today's score is in: ${famous ? count(standing, "putt") : standing}.`;
  const what = famous ? "One famous putt, one try a day." : mode === "major" ? "The Major: fast greens, no gimmes." : course ? "The same nine for everyone." : "Saturday mix: nine courses.";
  return `${dare}<b>This one counts.</b>${friend ? "" : ` ${what}`}`;
}

/** What the button of a game says: the state picks its look, the words say it too. `putts` is today's finished round or null, `holes` and `strokes`
 *  how far one under way has come. */
export function gameState({ mode, on, putts = null, holes = 0, strokes = 0, locked = false, example = false, best = 0 }) {
  if (locked) return { state: "locked", words: "Locked" };
  if (on && example) return { state: "on", words: "Example" };
  if (putts !== null) return { state: "done", words: count(putts, "putt") };
  if (on) return { state: "on", words: "Playing" };
  if (mode === "practice") return { state: "play", words: "Learn" };
  if (best) return { state: "play", words: `Best: ${best}` };
  return { state: "play", words: holes ? `Hole ${holes + 1}` : strokes ? "Go on" : "Play" };
}

/** The heading over the buttons to the next games. */
export const moreGames = (left) => `${left} more ${left === 1 ? "game" : "games"} today`;

/** The line under it. `left` counts today's games with no score yet, of `of`. `opened` is true when today's nine has just opened The Major, `locked` while it waits for the nine. */
export function dayLine({ left, of, opened = false, locked = false, putts = 0 }) {
  if (!left) return `<b>All ${of} played today:</b> ${count(putts, "putt")}.`;
  return `<b>${of - left} of ${of} played.</b>${opened ? " You opened The Major." : locked ? " Today's nine opens The Major." : ""}`;
}

/** An older nine, for a player with no game left today. */
export const pastNine = (day, today) => `${dayNumber(today) - dayNumber(day) === 1 ? "Yesterday" : WEEKDAYS[dayNumber(day) % 7]}'s nine`;

/** A hole's number on the card. A famous putt keeps the place of the hole it stands in for: `number` is the hole it was hit on, `card` the one here. */
export const onCard = (hole) => hole.card ?? hole.number;

/** The sign over the view: which hole, on which course. The tutorial numbers its putts. */
export const sign = ({ mode, k, hole }) => ({ word: mode === "practice" || mode === "sudden" ? "Putt" : "Hole", number: String(mode === "practice" || mode === "sudden" ? k + 1 : onCard(hole)), course: hole.famous?.course ?? hole.course });

/** The putt to be hit. `ft` is the card's length for a first putt, null from any later lie. `rules` is the row of RULES the round is played by. */
export function puttWords({ mode, ground, ball, cup, ft, rules = RULES[0] }) {
  const { stimp } = gameRules(rules, mode);
  const real = Math.hypot(cup[0] - ball[0], cup[1] - ball[1]) / FT, rise = (height(ground, ...cup) - height(ground, ...ball)) / IN;
  const inches = halfUp(Math.abs(rise));
  return {
    length: `${ft ?? (real < 9.95 ? oneDecimal(real) : halfUp(real))} ft`,
    rise: inches ? `${rise > 0 ? "Uphill" : "Downhill"} ${inches} in` : "Level with the cup", // the height alone: a level putt can still break a foot or two
    speed: `Green speed: Stimp ${stimp}`,
  };
}

/** How steep the climb or the fall is, by the steps of slopes.js. It says nothing of how far to hit it or where to aim. */
export const STEEP = ["", "Gentle", "Medium", "Steep", "Severe"];

/** The words with the picture from the side. `up` is meters from the ball to the cup. */
export function sideWords(up) {
  const inches = halfUp(Math.abs(up) / IN);
  return `From the side, with the hill drawn taller. The hole is ${inches ? `${inches} in ${up > 0 ? "above" : "below"}` : "level with"} the ball.`;
}

/** The dot's own numbers: `aim` is where the line points, from cups.js, then how far the dot is from the ball and how far up or down. */
export function tagText(ft, riseIn, aim) {
  const inches = halfUp(Math.abs(riseIn));
  return [aim, `${ft < 9.95 ? oneDecimal(ft) : halfUp(ft)} ft${inches ? ` ${riseIn > 0 ? "▲" : "▼"}${inches} in` : ", level"}`];
}

const HOW = (keys) => (keys ? "Drag back anywhere on the green and let go, or use the arrow keys and Enter." : "Pull back anywhere, then let go.");

const ARROWS = "The arrows point downhill.";
/** The help over a putt. It never says which way the putt breaks or where to aim: working that out is the game. */
const READ = "Arrows point downhill, and orange is steep. Pull back and let go.";

export const WALKING = "Drag up or down to look along the putt. Go back to the ball to hit it.";

/** Where the line points, for a player who cannot see it. */
export function aimSaid({ a, m }, ball, cup, unit) {
  const way = [Math.cos(a), Math.sin(a)], dx = cup[0] - ball[0], dy = cup[1] - ball[1];
  const at = way[0] * dx + way[1] * dy < 0.5 * Math.hypot(dx, dy) ? "well away from the hole" : aimWords(breakIn(ball, cup, way), unit).replace(" in ", " inches ");
  return `${(m / FT).toFixed(1)} ft, ${at[0].toLowerCase()}${at.slice(1)}`;
}

export const majorWhy = (now) => `The Major opens when you finish ${now ? "today's nine" : "that day's nine"}.`;
export const notOpen = (mode) => `Your friend's ${mode === "famous" ? "putt" : "nine"} is not open here yet. This is today's.`;
export const noSuchDay = (mode) => `That link names no day we have, so this is today's ${mode === "famous" ? "putt" : "nine"}.`;
/** After midnight, for a player who comes back to a round left halfway. */
export const leftOver = (mode, yesterday) => `A new day, a new ${mode === "famous" ? "putt" : "nine"}. <a href="?d=${yesterday}${mode === "regular" ? "" : `&m=${mode}`}">Finish yesterday's</a> for fun.`;

/** The line of help before a putt. A new player learns the pull first. */
export function tip({ mode, k, keys, fresh = false, famous = null, forBest = false }) {
  if (mode === "major") return k ? "Pull back and let go. Read the slope from the map and the ground." : `${HOW(keys)} No grid, no numbers, no gimmes. Read the map.`;
  if (fresh) return `${HOW(keys)} ${ARROWS}`;
  if (forBest) return `<b>Hole this for your best run yet.</b> ${READ}`;
  if (mode === "sudden" && k === 0) return `No gimmes. ${READ}`;
  if (famous) return `<b>${famous.player}<span class="wide">, ${famous.year} ${famous.event}</span>.</b> ${READ}`;
  return READ;
}

/** The story before a famous putt. `now` is false for the putt of another day. */
export function tale(row, { mode, now }) {
  return {
    when: mode === "famous" ? (now ? "Today's famous putt" : "A famous putt") : "Your last hole is a famous putt", who: row.player, event: `${row.year} ${row.event}`,
    what: `${row.ft} feet for ${row.for} on the ${nth(row.hole)} at ${row.course}.`, story: row.story,
  };
}

const UNCLEAR = ["Green", "Pak", "Rose", "Scott", "Vu"]; // alone, these read as a word, a first name or nobody
/** "Spaun" for J.J. Spaun, "Love" for Davis Love III, and all of Hannah Green. */
const surname = (name) => {
  const last = name.replace(/,? (Jr\.?|Sr\.?|I{2,3}|IV)$/, "").split(" ").pop();
  return UNCLEAR.includes(last) ? name : last;
};
/** What the golfer did beside what the player did. Every putt in famous.json went in. */
export const beside = (row, putts) => `${surname(row.player)} holed it. ${putts === 1 ? "So did you" : `You took ${putts}`}.`;

/** A famous putt in a few words, for the button that opens it. */
export const puttLine = (row) => `${surname(row.player)}, ${row.ft} feet`;

/** The tutorial: one thing to learn on each of its three putts, then what to do. The first two run straight. The third, and any putt after a miss, aims at the ring that scene.js draws. */
export function coach({ k, ground, ball, cup, keys = false, rules = RULES[0] }) {
  const ft = Math.hypot(cup[0] - ball[0], cup[1] - ball[1]) / FT, rise = (height(ground, ...cup) - height(ground, ...ball)) / IN;
  const pull = `Pull until the red dot reads ${Math.max(1, halfUp(playsLikeFt(ft, rise, rules.stimp.regular)))} ft.`;
  const { aim_in: aim } = countRead(ground, ball, cup, rules), low = aim > 0 ? "right" : "left"; // a pull works like a slingshot: the thumb goes to the low side, the line to the high one
  if (aim) return `<b>Aim to the high side.</b> The arrows turn the ball ${low}. Slide ${low} to aim ${low === "left" ? "right" : "left"}, at the pink ring. ${pull}`;
  const slope = halfUp(Math.abs(rise)) < 1 ? "Close to level" : rise > 0 ? "Uphill takes more" : "Downhill takes less";
  return k === 0 ? `<b>${keys ? "Drag back and let go, or use the arrow keys and Enter" : "Pull back, then let go"}.</b> ${slope}. ${pull}` : `<b>${slope}.</b> ${pull}`;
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

/** Pace and aim, each against the putt that goes in. `grade` is what grade() in greens.js gave. */
export const gradeWords = ({ paceText, aim, offIn }, unit) => `${paceText} Aim: ${moveWords(offIn, unit)}${offIn === null ? ` more ${aim}` : ""}.`;
const graded = (grade) => (grade === "Pace: good. Aim: good." ? `${grade} It slid by the edge.` : grade);

const missed = (side, left) => `${side ? `Missed ${side}, ` : ""}${away(left)} away`;

export function afterMiss({ left, offGreen, grade, side }) {
  return `${missed(side, left)}. ${offGreen ? "Off the green, so you putt from the edge. " : ""}${grade ? `${graded(grade)} ` : ""}Putt again.`;
}

/** Over the next putt: how the last one went. */
export const fromHere = (grade) => `${grade ? `Your last putt. ${graded(grade)} ` : ""}${READ}`;

/** After a hole: how it went and nothing else. The putts so far have their own place. `gimme` is how near one is given in feet, or 0 for a putt that was not. */
export function afterHole({ mode, putts, gimme, picked, grade, last, famous = null }) {
  const said = `${famous ? `<b>${beside(famous, putts)}</b>` : putts === 1 ? "One putt." : `${putts} putts.`}${gimme ? ` Gimme: inside ${gimme} feet, so we add one putt.` : ""}${grade ? ` ${graded(grade)}` : ""}`;
  if (picked) return `${said} Nine is the most for one hole.`;
  return mode === "practice" && last ? `${said} Pull for distance, aim to the high side. That is the game.` : said;
}

export const soFar = (scores) => ({ putts: String(sum(scores)), word: sum(scores) === 1 ? "putt" : "putts" });

// ---------------------------------------------------------------- after a round

/** `missFt` is null on an example round, which has no real first putts. `shift` is for a famous putt on hole 9. `rules` is the row the round was played by. */
export function result({ mode, scores, missFt, course, shift = 0, famous = null, rules = RULES[0] }) {
  const putts = sum(scores);
  if (mode === "famous") return { tile: String(putts), line: famousLine(putts, famous.player), name: "", tagline: "", number: null, putts: String(putts), ones: "" };
  const lv = level(mode, putts, missFt, shift, rules);
  return { tile: tile(lv.number), line: resultLine(mode, putts, missFt, course, shift, rules), name: lv.name, tagline: lv.tagline, number: lv.number, putts: String(putts), ones: `${scores.filter((n) => n === 1).length} of 9` };
}

export function facts({ putts, ones, left }) {
  return `<li><b>${putts}</b>putts</li><li><b>${ones}</b>one-putts</li>` +
    `<li><b>${left === null ? "None" : `${oneDecimal(left)} ft`}</b>${left === null ? "missed first putts" : "average miss"}</li>`;
}
/** The sum behind the level. `left` is null when every first putt went in. */
export const addsUp = (mode, putts, left, rules) => keep(sumLine(mode, putts, left ?? 0, rules));
export const famousFacts = (row) => `<li><b>${row.ft} ft</b>for ${row.for}</li><li><b>${nth(row.hole)}</b>at ${row.course}</li>`;

/** First putts that fit the digits of an example round. They were never hit, so they sit where the middle number does: 1.5 feet away on average. */
function exampleStops(scores) {
  const near = [[-0.35, 0.42], [0.3, -0.5], [0.22, 0.6], [-0.2, -0.52], [0.5, 0.2], [-0.5, 0.3], [0.1, 0.58], [-0.4, -0.3], [0.35, 0.45]];
  const far = [[0.6, -1.7], [-0.5, 2], [0.9, 1.5], [-0.8, -1.9], [0.4, 2.2], [-1, 1.4], [0.2, -2.1], [0.8, 1.9], [-0.6, -1.6]];
  const stops = scores.map((n, k) => (n === 1 ? { holed: true, x: 0, y: 0 } : { holed: false, x: (n === 2 ? near : far)[k][0], y: (n === 2 ? near : far)[k][1] }));
  const f = 1.5 / (missFeet(stops) ?? 1);
  return stops.map((s) => ({ ...s, x: s.x * f, y: s.y * f }));
}

/** The holes of an example round, finished or not, from the digits in r=. */
export function exampleHoles(digits) {
  const scores = [...digits].map(Number), stops = exampleStops(scores);
  return scores.map((n, i) => ({ ...stops[i], n }));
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

export const BEST = "Your fewest putts yet."; // in this game, under these rules
export const unlockLine = (tint) => `You opened the ${tint.name.toLowerCase()} ball and flag. <a href="#tint-fold">Pick your color</a>`;
export const badgeLine = (badges) => `New ${badges.length > 1 ? "badges" : "badge"}: ${badges.map((b) => b.name).join(", ")}. <a href="#badge-panel">See your badges</a>`;

/** Why a finished round does not count, beside the result. `standing` is the putts of the one that does, `kept` when this browser can show it. */
export function notCounted({ mode, day, today, standing, kept }) {
  const nine = mode === "famous" ? "putt" : "nine";
  if (day !== today) return `Only today's ${nine} counts, so this ${mode === "famous" ? "try" : "round"} does not.`;
  return standing === null ? "" : `A replay does not count. Today's score was already in: ${count(standing, "putt")}.${kept ? ` <a href="./${mode === "regular" ? "" : `?m=${mode}`}">See that round</a>` : ""}`;
}

export const roundsLine = (n) => `${n.toLocaleString("en-US")} rounds so far.`;
export const ONES_NOTE = "On the card, the last number under each hole is how many of 100 one-putted it today.";

// ---------------------------------------------------------------- tables

const td = (text) => `<td>${text}</td>`;

const range = (a, b) => (a === b ? a : `${a} to ${b}`);

const LEVEL_NAME = { scratch: "Scratch", "30+": "30+" };

/** The scores that give each level in the regular nine, putts plus feet of average miss: key -> { low, high }, in tenths. */
export function levelScores(rules = RULES.at(-1)) {
  const got = new Map(LEVELS.map(([, , key]) => [key, null]));
  for (let t = 90; t <= 400; t++) {
    const { key } = level("regular", 9, (t - 90) / 10, 0, rules);
    got.set(key, { low: got.get(key)?.low ?? t, high: t });
  }
  return got;
}

/** The scale, beside the putts real golfers of each level take from our first eight distances and a 6-footer. */
export function levelTable() {
  const scores = levelScores(), tenths = (t) => oneDecimal(t / 10);
  const row = ([best, worst, key, name], i) => {
    const { low, high } = scores.get(key), need = !i ? `${tenths(high)} or less` : worst === null ? `${tenths(low)} or more` : range(tenths(low), tenths(high));
    const who = key === "tour" ? ["tour"] : best !== null && best >= 0 ? [best, worst] : null;
    const real = who ? range(...[who[0], who.at(-1)].map((w) => oneDecimal(expectedPutts("regular", w)))) : "No data";
    const title = LEVEL_NAME[key] ?? range(tile(best), tile(worst));
    return `<tr><th scope="row">${title}${name === title ? "" : `<small>${name}</small>`}</th>${td(need)}${td(real)}</tr>`;
  };
  return `<thead><tr><th scope="col">Level</th><th scope="col">Your score</th><th scope="col">Real putts, estimate</th></tr></thead>\n<tbody>${LEVELS.map(row).join("\n")}</tbody>`;
}

/** Expected putts for the Tour and every handicap from 0 to 30. */
export function byHandicap() {
  const row = (name, who) => `<tr><th scope="row">${name}</th>${td(oneDecimal(expectedPutts("regular", who)))}${td(oneDecimal(expectedPutts("major", who)))}</tr>`;
  return `<thead><tr><th scope="col">Handicap</th><th scope="col">Today's nine</th><th scope="col">The Major</th></tr></thead>\n<tbody>${[row("Tour pros", "tour"), ...Array.from({ length: 31 }, (_, h) => row(h, h))].join("\n")}</tbody>`;
}

/** Putts from each distance of today's nine, for four golfers. */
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

const linked = (url, text) => `<a href="${url}">${text}</a>`;
const site = (url) => new URL(url).hostname.replace(/^www\./, "");

/** The golfers in people.js, best first, each with a source and a date. */
export function golferTable(people) {
  const source = (p) => `${linked(p.source, p.by === p.name ? "Own word" : p.by ?? "Ours, from DataGolf")}, ${MONTHS[+p.as_of.slice(5, 7) - 1].slice(0, 3)} ${p.as_of.slice(0, 4)}`;
  const line = (p) => `<tr><th scope="row">${p.name}${p.known_for ? `<small>${p.known_for}</small>` : ""}</th>${td(`${p.basis === "estimate" ? "about " : ""}${p.hcp ? tile(p.hcp) : 0}<small>${source(p)}</small>`)}</tr>`;
  return `<thead><tr><th scope="col">Golfer</th><th scope="col">Handicap, and who says so</th></tr></thead>\n<tbody>${[...people].sort((a, b) => a.hcp - b.hcp || a.name.localeCompare(b.name)).map(line).join("\n")}</tbody>`;
}

/** The famous putts, newest first: what we know, what we chose, when the green was surveyed, and who reported it. */
export function famousList(putts, flown) {
  const line = (p) => `<li><b>${p.player}, ${p.year} ${p.event}.</b> ${p.ft} feet for ${p.for} on the ${nth(p.hole)} at ${p.course}. ${p.placed} Survey flown ${isoWords(flown.get(p.id))}. Sources: ${p.sources.map((s) => linked(s.url, site(s.url))).join(", ")}.</li>`;
  return [...putts].sort((a, b) => b.year - a.year || a.player.localeCompare(b.player)).map(line).join("\n");
}

// ---------------------------------------------------------------- the whole screen, for the checks

/** What the page prints for an address on a day. `nine` holds the nine holes played, the famous 9th among them. `rows` are the famous putts by id. */
export function screen({ query, launch, today, calendar, nine, rows }) {
  const s = stateFromUrl(query, launch, today), entry = dayEntry(calendar, s.d), rules = rulesFor(s.d), scores = [...s.r].map(Number), k = scores.length;
  const mode = s.m, practice = mode === "practice", famous = mode === "famous" ? rows.get(entry.famous) : null, last = mode === "regular" ? rows.get(entry.ninth) : null;
  const out = {
    file: practice ? "practice" : famous ? `famous-${famous.id}` : entry[mode], card: scores,
    status: status({ mode, course: entry.course, day: s.d, today, friend: s.c ? "friend" : "", example: k > 0 }),
  };
  if (k === (famous ? 1 : 9)) return { ...out, result: result({ mode, scores, missFt: null, course: entry.course, shift: last ? famousShift(last.ft) : 0, famous, rules }) };
  const h = nine.holes[k], { ball, hole: cup } = h.putts[mode === "major" ? "major" : "regular"];
  const ft = practice ? [8, 8, 12][k] : famous ? famous.ft : k === 8 && last ? last.ft : LENGTHS[mode][k];
  return { ...out, sign: sign({ mode, k, hole: h }), putt: puttWords({ mode, ground: h, ball, cup, ft, rules }), coach: practice ? coach({ k, ground: h, ball, cup, rules }) : "" };
}
