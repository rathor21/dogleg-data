// Every sentence and number the page prints. No page access, so play.js, scripts/seo/prerender.mjs and
// tests/parity.mjs all print the same words. analysis/023-nine-greens/export.py mirrors screen().
import { FT, IN, LENGTHS, LEVELS, RH, RULES, TOP_SHOWN, breakIn, countRead, dayEntry, dayNumber, expectedPutts, famousLine, famousShift, height, level, oneDecimal, onePuttPct, playsLikeFt, resultLine, rulesFor, sideWord, slope, stateFromUrl, threePuttPct, tile, topShare } from "./greens.js";
import { missFeet } from "./record.js";
import { aimWords } from "./cups.js";

const halfUp = (x) => Math.floor(x + 0.5);
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Thursday", "Friday", "Saturday", "Sunday", "Monday", "Tuesday", "Wednesday"]; // day 0 was a Thursday

export const LOADING = "Loading today's greens.";
export const EXAMPLE = "Example round. It does not count.";
export const dayWords = (day) => `${MONTHS[+day.slice(4, 6) - 1]} ${+day.slice(6)}`;
export const nth = (n) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;
/** Numbers stay beside their unit: "8 ft", "Stimp 10". */
export const keep = (html) => html.replace(/(\d|½) (ft|in|inches|feet|cups?|putts?|handicap|days?|rounds?|of 9|h|min)\b|Stimp \d+|30-plus/g, (m) => `<span class="nw">${m}</span>`);

// ---------------------------------------------------------------- in play

/** News about the round, over the sign: a friend who waits, a replay, another day, an example. "" for the day's own round, which needs no words.
 *  `standing` is the putts of the round that already counts, `friend` the line about friends. */
export function status({ mode, day, today, standing = null, friend = "", example = false }) {
  if (example) return EXAMPLE;
  if (mode === "practice") return "";
  const dare = friend ? `<b>${friend}</b>` : "", more = (text) => `${dare}${dare && " "}${text}`;
  if (day > today) return more(`This ${mode === "famous" ? "putt" : "nine"} opens on ${dayWords(day)}. Until then it is just for fun.`);
  if (day < today) {
    const ago = dayNumber(today) - dayNumber(day), when = ago === 1 ? "yesterday" : ago < 7 ? WEEKDAYS[dayNumber(day) % 7] : dayWords(day);
    return more(`From ${when}, just for fun. <a href="./${mode === "regular" ? "" : `?m=${mode}`}">Play today's</a>`);
  }
  return standing === null ? dare : more(`<b>Replay.</b> Your score is in: ${count(standing, "putt")}.`);
}

/** What the button of a game says: the state picks its look, the words say it too. `putts` is today's finished round or null, `holes` and `strokes`
 *  how far one under way has come. Sudden Death has `best`, the longest run, and `daily`, today's run as memory.js keeps it, or null before its first putt. */
export function gameState({ mode, on, over = false, putts = null, holes = 0, strokes = 0, locked = false, example = false, best = 0, daily = null }) {
  const run = daily?.out ? `Today: ${daily.made}` : best ? `Best: ${best}` : "";
  if (locked) return { state: "locked", words: "Locked" };
  if (on && example) return { state: "on", words: "Example" };
  if (putts !== null) return { state: "done", words: count(putts, "putt") };
  if (on) return { state: "on", words: (over && run) || "Playing" };
  if (mode === "practice") return { state: "play", words: "Learn" };
  if (daily && !daily.out) return { state: "play", words: `Putt ${daily.made + 1}` };
  if (run) return { state: "play", words: run };
  return { state: "play", words: holes ? `Hole ${holes + 1}` : strokes ? "Go on" : "Play" };
}

/** How far the day has come, for a screen reader. Three dots show it. */
export const dayLine = (played, of) => `${played} of ${of} played today.`;
/** The heading over the next games once each of today's has a score. */
export const allDone = (of, putts) => `All ${of} played: ${count(putts, "putt")}`;

/** An older nine, for a player with no game left today. */
export const pastNine = (day, today) => `${dayNumber(today) - dayNumber(day) === 1 ? "Yesterday" : WEEKDAYS[dayNumber(day) % 7]}'s nine`;

/** A hole's number on the card. A famous putt keeps the place of the hole it stands in for: `number` is the hole it was hit on, `card` the one here. */
export const onCard = (hole) => hole.card ?? hole.number;

/** The sign over the view: which hole, on which course. The tutorial numbers its putts. */
export const sign = ({ mode, k, hole }) => ({ word: mode === "practice" || mode === "sudden" ? "Putt" : "Hole", number: String(mode === "practice" || mode === "sudden" || mode === "match" ? k + 1 : onCard(hole)), course: mode === "practice" ? "Tutorial" : hole.famous?.course ?? hole.course });

/** The putt to be hit: its length, its rise for the eye and the same for the ear. `ft` is the card's length for a first putt, null from any later lie. */
export function puttWords({ ground, ball, cup, ft }) {
  const run = Math.hypot(cup[0] - ball[0], cup[1] - ball[1]), real = run / FT, rise = (height(ground, ...cup) - height(ground, ...ball)) / IN, inches = halfUp(Math.abs(rise));
  const level = Math.abs(across(ground, ball, cup)) >= TILTS ? "Sidehill" : "Flat";
  return {
    length: `${ft ?? (real < 9.95 ? oneDecimal(real) : halfUp(real))} ft`,
    rise: inches ? `${rise > 0 ? "▲" : "▼"} ${inches} in` : level, // it never says which way the ball turns
    said: inches ? `${rise > 0 ? "Uphill" : "Downhill"} ${count(inches, "inch").replace("inchs", "inches")}` : level,
  };
}

const TILTS = 0.01; // of slope across the line, from where a putt that ends as high as it starts is no flat one
/** The slope across the line of a putt, rise per meter, as the mean of five spots on the way. */
function across(ground, ball, cup) {
  const dx = cup[0] - ball[0], dy = cup[1] - ball[1], L = Math.hypot(dx, dy) || 1;
  return [0.1, 0.3, 0.5, 0.7, 0.9].reduce((sum, t) => { const [gx, gy] = slope(ground, ball[0] + t * dx, ball[1] + t * dy); return sum + (gx * dy - gy * dx) / L; }, 0) / 5;
}

/** The dot's own numbers: `aim` is where the line points, from cups.js, then how far the dot is from the ball. */
export const tagText = (ft, aim) => [aim, `${ft < 9.95 ? oneDecimal(ft) : halfUp(ft)} ft`];

/** How steep the climb or the fall is, by the steps of slopes.js. It says nothing of how far to hit it or where to aim. */
export const STEEP = ["", "Gentle", "Medium", "Steep", "Severe"];

/** The words with the picture from the side. `up` is meters from the ball to the cup. */
export function sideWords(up) {
  const inches = halfUp(Math.abs(up) / IN);
  return `From the side. The hole is ${inches ? `${inches} in ${up > 0 ? "above" : "below"}` : "level with"} the ball.`;
}

export const WALKING = "Drag to look along the putt.";

/** Where the line points, for a player who cannot see it. */
export function aimSaid({ a, m }, ball, cup, unit) {
  const way = [Math.cos(a), Math.sin(a)], dx = cup[0] - ball[0], dy = cup[1] - ball[1];
  const at = way[0] * dx + way[1] * dy < 0.5 * Math.hypot(dx, dy) ? "well away from the hole" : aimWords(breakIn(ball, cup, way), unit).replace(" in ", " inches ");
  return `${(m / FT).toFixed(1)} ft, ${at[0].toLowerCase()}${at.slice(1)}`;
}

export const majorWhy = (now) => `The Major opens when you finish ${now ? "today's nine" : "that day's nine"}.`;
export const notOpen = (mode) => `Your friend's ${mode === "famous" ? "putt" : "nine"} is not open here yet. This is today's.`;
export const noSuchDay = (mode) => `We have no such day. This is today's ${mode === "famous" ? "putt" : "nine"}.`;
/** After midnight, for a player who comes back to a round left halfway. */
export const leftOver = (mode, yesterday) => `A new ${mode === "famous" ? "putt" : "nine"} today. <a href="?d=${yesterday}${mode === "regular" ? "" : `&m=${mode}`}">Finish yesterday's</a>`;

/** What a caddie says over a putt of `ft` feet that climbs `riseIn` inches. None of it says which way the putt breaks or where to aim: working that out is the game. */
function caddie(ft, riseIn) {
  if (ft >= 30) return "Long one. Cozy it up there.";
  if (riseIn >= 4) return "Uphill. Give it some.";
  if (riseIn <= -4) return "Downhill. Easy does it.";
  return ft <= 5 ? "Short one. Knock it in." : "Read the arrows. Roll it.";
}

/** The line under a putt. A new player learns the pull and nothing else. `keys` is a player with a mouse, who may have no thumb to pull with. `daily` is today's run of Sudden Death, and only this line says so in play. */
export function tip({ mode, k, keys, ft = 10, riseIn = 0, fresh = false, famous = null, forBest = false, daily = false }) {
  const out = `<b>${daily ? "Today's run. " : ""}Miss and you're out.</b>`, how = keys ? "Drag back and let go. Arrow keys and Enter work too." : "Pull back. Let go.";
  if (fresh) return mode === "sudden" ? `${how} ${out}` : how;
  if (mode === "major") return k ? "Fast greens. Read the map." : "Fast greens. No arrows, no gimmes.";
  if (forBest) return "<b>Hole this for your best run yet.</b>";
  if (famous) return `${surname(famous.player)} made it. Your turn.`;
  if (mode === "sudden" && k === 0) return out;
  return caddie(ft, riseIn);
}

/** The story before a famous putt: who, where, and the one line on why it mattered. `now` is false for the putt of another day. */
export const tale = (row, { mode, now }) => ({
  when: mode === "famous" ? (now ? "Today's famous putt" : "A famous putt") : "Last hole. Famous putt.", who: row.player, event: `${row.year} ${row.event}`,
  what: `${row.ft} feet for ${row.for} on the ${nth(row.hole)}, ${row.course}.`, why: row.why,
});

const UNCLEAR = ["Green", "Pak", "Rose", "Scott", "Vu"]; // alone, these read as a word, a first name or nobody
/** "Spaun" for J.J. Spaun, "Love" for Davis Love III, and all of Hannah Green. */
const surname = (name) => {
  const last = name.replace(/,? (Jr\.?|Sr\.?|I{2,3}|IV)$/, "").split(" ").pop();
  return UNCLEAR.includes(last) ? name : last;
};
/** The tutorial: one thing to learn on each of its three putts. The first two run straight. The third, and any putt after a miss, aims at the ring that scene.js draws. */
export function coach({ k, ground, ball, cup, rules = RULES[0] }) {
  const ft = Math.hypot(cup[0] - ball[0], cup[1] - ball[1]) / FT, rise = (height(ground, ...cup) - height(ground, ...ball)) / IN;
  const pull = `Pull until the red dot reads ${Math.max(1, halfUp(playsLikeFt(ft, rise, rules.stimp.regular)))} ft.`;
  const { aim_in: aim } = countRead(ground, ball, cup, rules), low = aim > 0 ? "right" : "left"; // a pull works like a slingshot: the thumb goes to the low side, the line to the high one
  if (aim) return `<b>The slope turns it ${low}.</b> Slide ${low} to aim ${low === "left" ? "right" : "left"}, at the pink ring. ${pull}`;
  const slope = halfUp(Math.abs(rise)) < 1 ? "" : rise > 0 ? "<b>Uphill takes more.</b> " : "<b>Downhill takes less.</b> ";
  return `${slope}${pull}${k ? "" : " Let go."}`;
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

const NEAR_IN = 2, LIP_IN = 0.84; // inches from the edge of the hole to the middle of the ball: close enough to groan at, and close enough to touch
/** How near a putt that stayed out came. `off` is the closest the ball passed by the middle of the hole and `left` how far from it the ball lies, in meters. */
export const closeCall = (off, left) => (off <= RH + LIP_IN * IN && left <= 6 * FT ? "lip" : off <= RH + NEAR_IN * IN || left <= FT ? "near" : null);

const HOW_MANY = ["", "One putt", "Two putts", "Three putts", "Four putts", "Five putts", "Six putts", "Seven putts", "Eight putts", "Nine putts"];
/** For three putts and worse. About the putter, the cup and the grass, never about the player. */
const JOKES = ["Nobody saw that.", "The cup moved.", "Blame the putter.", "Somebody coughed.", "Tell them it was two.", "That green has a reputation.", "It looked good early.",
  "The group behind is waving.", "We'll call it practice.", "New putter. That's the answer.", "Happens on Tour. Less often.", "Your caddie is studying his shoes.", "Good news: new hole."];
/** The same joke for the same hole of the same day, and no joke twice in a round. */
export const joke = (day, k) => JOKES[((dayNumber(day) ?? 0) + 5 * k) % JOKES.length];

/**
 * What goes up over the green when a ball stops: { text, sub, tier }. The tier says how big a show it gets: 0 for a miss and for most holes,
 * 1 to 4 for a one-putt, by its length and by the one-putts before it, 5 for a famous one.
 * `close` is what closeCall() gave, `run` the one-putts in a row with this one.
 */
export function call({ holed, down, putts, ft, run = 0, short, left, close, gimme = 0, picked = false, famous = null, day = "", k = 0 }) {
  const near = close === "lip" ? "Lipped out!" : close === "near" ? "So close!" : "";
  if (!down) return { text: near || (short ? (left > 5 * FT ? "Way short" : "Short") : left > 6 * FT ? "Too hard" : "Missed"), sub: "", tier: 0 };
  if (picked) return { text: "Pick it up", sub: "Nine is the most.", tier: 0 };
  if (putts === 1) {
    const streak = run > 3 ? "On fire" : run === 3 ? "Heating up" : run === 2 ? "Two in a row" : "", bomb = ft >= 20;
    if (famous) return { text: "You made it!", sub: `So did ${surname(famous.player)}.`, tier: 5 };
    return { text: bomb ? "Bomb!" : streak || "One putt!", sub: bomb ? [`${ft} feet.`, streak && `${streak}.`].filter(Boolean).join(" ") : run > 2 ? `${run} in a row.` : ft >= 10 ? `${ft} feet.` : "", tier: Math.max(bomb ? 4 : ft >= 10 ? 2 : 1, Math.min(4, run)) };
  }
  if (putts === 2 && ft >= 25 && !near && left <= 3 * FT) return { text: "Nice lag!", sub: `Two putts from ${ft} feet.`, tier: 0 };
  if (putts > 2) return { text: HOW_MANY[putts], sub: joke(day, k), tier: 0 };
  return { text: near || (gimme || left <= 3 * FT ? "Tap-in" : "Two putts"), sub: near ? "Tap-in." : "", tier: 0 };
}

const lower = (text) => text[0].toLowerCase() + text.slice(1);
/**
 * How to fix the putt just hit, in a fan's words: "Hit it harder. More to the right." `grade` is what grade() in greens.js gave, `times` how hard the putt was
 * hit against the one that goes in. `slope` is for a new player whose ball went by on the low side: that is the moment the arrows mean something.
 */
export function fix({ pace, aim, offIn }, times, slope = false) {
  if (slope) return "The slope took it. The arrows point downhill.";
  const off = Math.abs(times - 1), far = Math.abs(offIn ?? Infinity), side = aim === "good" ? "" : `to the ${aim}`;
  const hit = pace === "good" ? "" : `Hit it ${off < 0.12 ? "a touch " : off > 0.4 ? "a lot " : ""}${pace === "short" ? "harder" : "softer"}.`;
  return [hit, side && `${far < 6 ? "A touch more" : far > 18 ? "A lot more" : "More"} ${side}.`].filter(Boolean).join(" ") || "Good putt. It just slid by.";
}
/** The same over the next putt and after the hole. It says which putt it means, so it is no help with the one to come. */
export const lastPutt = (fixed) => (fixed.startsWith("The slope") ? fixed : `Last putt: ${lower(fixed.replace("Hit it a ", "A "))}`);

export const forEars = (text) => `<span class="sr-only">${text}</span> `;
/** The line under a miss. The ear gets what the eye sees on the green. */
export const afterMiss = ({ called, left, offGreen, fixed }) => `${forEars(`${called.text}${/!$/.test(called.text) ? "" : "."} ${away(left)} away.`)}${offGreen ? "Off the green. You putt from the edge." : fixed ? lastPutt(fixed) : ""}`;

/** The line after a hole. `gimme` is how near one is given in feet, or 0 for a putt that was not. `explain` shows a new player why a putt was added. `theirs` is where a friend's ball ended. */
export function afterHole({ mode, called, putts, gimme, fixed, last, explain = false, theirs = "" }) {
  const rule = gimme ? `Gimme: inside ${gimme} feet, so we add one putt.` : "", words = [called.text, called.sub, count(putts, "putt")].map((s) => s && (/[.!]$/.test(s) ? s : `${s}.`)).filter(Boolean).join(" ");
  if (mode === "practice" && last) return `${forEars(`${words} ${rule}`)}Pull for distance, aim to the high side. That is the game.`;
  return explain && rule && !fixed.startsWith("The slope") ? `${forEars(words)}${rule}` : `${forEars(`${words} ${rule}`)}${theirs || (fixed ? lastPutt(fixed) : "")}`;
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

/** The nickname and the joke after a famous putt. The joke is on the player's putts, never on the golfer. */
export function legend(putts) {
  if (putts === 1) return { name: "Legend stuff", tagline: "Same putt. Same result." };
  return putts === 2 ? { name: "So close", tagline: "Nobody builds a statue for two." } : { name: "Easier on TV", tagline: "Now you know why it's famous." };
}

/** A name to be read first, under two or three small words. One heading, so a screen reader hears "You putted like Kevin Hart". */
export const bigName = (words, name) => `<small>${words}</small> <span>${name}</span>`;

/** Who the golfer is and their handicap: "Comedian. A 12 handicap." A guess or a number from an earlier year says "about". */
export function whoLine({ kind, known_for, hcp, basis, as_of }) {
  const n = Math.round(hcp), about = as_of.slice(0, 4) < "2026" || (basis === "estimate" && kind !== "tour"), who = known_for ?? (kind === "tour" ? "Tour pro" : "");
  const words = n ? `${[8, 11, 18].includes(n) ? "an" : "a"} ${tile(n)} handicap` : "a scratch golfer";
  return `${who ? `${who}. ` : ""}<span class="nw">${about ? `About ${words}` : `A${words.slice(1)}`}.</span>`;
}

/** Good news about the day in a few words, or "". A low rank makes people try less, so it goes unsaid. */
export function rankChip(putts, totals) {
  const top = topShare(putts, totals);
  return top === null ? "First 50 in today" : top <= TOP_SHOWN ? `Top ${top}% today` : "";
}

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

export const streakChip = (days) => `${days} days in a row`;

/** Why a finished round does not count, over the board. `standing` is the putts of the one that does, `kept` when this browser can show it. */
export function notCounted({ mode, day, today, standing, kept }) {
  if (day !== today) return `An older ${mode === "famous" ? "putt" : "nine"}, just for fun.`;
  return standing === null ? "" : `Just for fun. Today's score is ${count(standing, "putt")}.${kept ? ` <a href="./${mode === "regular" ? "" : `?m=${mode}`}">See that round</a>` : ""}`;
}

export const roundsLine = (n) => `${n.toLocaleString("en-US")} rounds so far.`;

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

// ---------------------------------------------------------------- the whole screen, for the checks

/** What the page prints for an address on a day. `nine` holds the nine holes played, the famous 9th among them. `rows` are the famous putts by id. */
export function screen({ query, launch, today, calendar, nine, rows }) {
  const s = stateFromUrl(query, launch, today), entry = dayEntry(calendar, s.d), rules = rulesFor(s.d), scores = [...s.r].map(Number), k = scores.length;
  const mode = s.m, practice = mode === "practice", famous = mode === "famous" ? rows.get(entry.famous) : null, last = mode === "regular" ? rows.get(entry.ninth) : null;
  const out = {
    file: practice ? "practice" : famous ? `famous-${famous.id}` : entry[mode], card: scores,
    status: status({ mode, day: s.d, today, friend: s.c ? "friend" : "", example: k > 0 }),
  };
  if (k === (famous ? 1 : 9)) return { ...out, result: result({ mode, scores, missFt: null, course: entry.course, shift: last ? famousShift(last.ft) : 0, famous, rules }) };
  const h = nine.holes[k], { ball, hole: cup } = h.putts[mode === "major" ? "major" : "regular"];
  const ft = practice ? [8, 8, 12][k] : famous ? famous.ft : k === 8 && last ? last.ft : LENGTHS[mode][k];
  return { ...out, sign: sign({ mode, k, hole: h }), putt: puttWords({ ground: h, ball, cup, ft }), coach: practice ? coach({ k, ground: h, ball, cup, rules }) : "" };
}
