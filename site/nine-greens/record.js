// A player's record: the numbers, the chart, the month, the collections and the badges, all worked out from one list of
// counted rounds. No page access. The panels are HTML for a white background and need record.css.
// An entry is { d: "20261230", m: "regular" | "major" | "famous", s: [1, 2, ...], h: 12 }. h is -10 to 30, 31 past that, null when unknown.
// `sent: true` marks one the score service has.
// `before` holds what the first release kept as totals only: { regular: { rounds, putts, best }, major, streak: { last, days, best } }.
import { FT, LENGTHS, RULES, averageMiss, dayEntry, dayNumber, level, oneDecimal, tile as levelName } from "./greens.js";
import { ICONS } from "./trophies.js";

export const HOLES = { regular: 9, major: 9, famous: 1 };
const GAMES = { regular: "Today's nine", major: "The Major", famous: "Famous putt" };
const CHART_ROUNDS = 30;
const LONGEST_FT = Math.max(...LENGTHS.regular), LONGEST = LENGTHS.regular.indexOf(LONGEST_FT);

const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const mean = (xs) => (xs.length ? sum(xs) / xs.length : null);
const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const say = (d, form) => new Date(dayNumber(d) * 864e5).toLocaleDateString("en-US", { timeZone: "UTC", ...form });
const dayWords = (d) => say(d, { month: "long", day: "numeric" });
const monthWords = (month) => say(`${month}01`, { month: "long", year: "numeric" });
const putts = (e) => sum(e.s);
/** A level as a tile prints it. */
const levelTile = (h) => (h === null ? "" : levelName(h === 31 ? null : h));

// A streak opens a color for the ball and the flag. It never changes the putt.
export const TINTS = [
  { key: "white", name: "White ball, pink flag", days: 0, ball: "#ffffff", flag: "#f6b3c6" },
  { key: "yellow", name: "Yellow", days: 3, ball: "#ffe14d", flag: "#ffe14d" },
  { key: "blue", name: "Blue", days: 7, ball: "#4c9be0", flag: "#4c9be0" },
  { key: "purple", name: "Purple", days: 14, ball: "#a07be0", flag: "#a07be0" },
  { key: "black", name: "Black", days: 30, ball: "#2b2b2b", flag: "#2b2b2b" },
];

/** How far from the cup the first putts that missed finished, on average, in feet. Null when none did. */
export const missFeet = (stops, rules = RULES[0]) => averageMiss(stops.filter((s) => !s.holed).map((s) => Math.hypot(s.x, s.y) / FT), rules);

// ---------------------------------------------------------------- the list

function good(e) {
  if (e === null || typeof e !== "object" || typeof e.d !== "string" || dayNumber(e.d) === null || !Object.hasOwn(HOLES, e.m)) return null;
  if (!Array.isArray(e.s) || e.s.length !== HOLES[e.m] || !e.s.every((n) => Number.isInteger(n) && n >= 1 && n <= 9)) return null;
  return { d: e.d, m: e.m, s: [...e.s], h: e.m !== "famous" && Number.isInteger(e.h) && e.h >= -10 && e.h <= 31 ? e.h : null, ...(e.sent === true && { sent: true }) };
}

/** The entries that make sense, oldest first, the first one standing for each day and mode. */
export function readList(list) {
  const kept = new Map();
  for (const e of (Array.isArray(list) ? list : []).map(good)) if (e && !kept.has(e.d + e.m)) kept.set(e.d + e.m, e);
  return [...kept.values()].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
}

/** The browser's list and the server's ["20261230", "regular", "121221241"] rows as one. The server's score wins. It holds no level, so ours stays when the scores agree. */
export function mergeHistory(local, serverRows) {
  const ours = readList(local), had = new Map(ours.map((e) => [e.d + e.m, e]));
  const theirs = (Array.isArray(serverRows) ? serverRows : []).filter((r) => Array.isArray(r) && typeof r[2] === "string")
    .map(([d, m, digits]) => ({ d, m, s: [...digits].map(Number), h: had.get(`${d}${m}`)?.s.join("") === digits ? had.get(`${d}${m}`).h : null, sent: true }));
  return readList([...theirs, ...ours]);
}

// ---------------------------------------------------------------- the numbers

/** Days played in the longest run that ends at days[end]. One missed day in any seven is forgiven and not counted. */
function runTo(days, end) {
  let n = 1, missed = Infinity;
  for (let i = end; i > 0; i--, n++) {
    const gap = days[i] - days[i - 1];
    if (gap > 2 || (gap === 2 && missed - (days[i] - 1) < 7)) break;
    if (gap === 2) missed = days[i] - 1;
  }
  return n;
}

/** The current run is the one a round today would add to, so it stands for as long as today can still save it. */
function streaks(days, today) {
  const now = dayNumber(String(today)), last = days.at(-1), waiting = last < now, open = waiting ? [...days, now] : days;
  return { streak: days.length && now !== null ? runTo(open, open.length - 1) - (waiting ? 1 : 0) : 0, longest: Math.max(0, ...days.map((_, i) => runTo(days, i))) };
}

const span = (last, days) => Array.from({ length: days }, (_, i) => dayNumber(last) - days + 1 + i);
const least = (xs) => (xs.length ? Math.min(...xs) : null);

/** Rounds, average, one-putts, three-putts and streaks are from "Today's nine". The best level is from either nine. Null where there is nothing to say. */
export function stats(list, today, before = null) {
  const all = readList(list), of = (mode) => all.filter((e) => e.m === mode);
  const regular = of("regular"), major = of("major"), holes = regular.flatMap((e) => e.s), old = before?.streak;
  const game = (rounds, was) => {
    const n = rounds.length + (was?.rounds ?? 0);
    return { n, average: n ? (sum(rounds.map(putts)) + (was?.putts ?? 0)) / n : null };
  };
  const nines = game(regular, before?.regular), majors = game(major, before?.major);
  const days = [...new Set([...regular.map((e) => dayNumber(e.d)), ...(old ? span(old.last, old.days) : [])])].sort((a, b) => a - b), run = streaks(days, today);
  return {
    rounds: nines.n, average: nines.average, low: least(regular.map(putts)),
    best: least([...all.map((e) => e.h), before?.regular?.best, before?.major?.best].filter(Number.isInteger)),
    holes: holes.length, onePutts: holes.length ? holes.filter((n) => n === 1).length / holes.length : null, threePutts: holes.filter((n) => n >= 3).length,
    streak: run.streak, longest: Math.max(run.longest, old?.best ?? 0),
    majors: majors.n, majorAverage: majors.average, famous: of("famous").length,
  };
}

/**
 * True when `entry` took fewer putts than every round of its game before it. An easier game gives lower scores, so a round needs an earlier one
 * as hard as itself to beat, and the rounds under other rules too. `plays` is that of its row in RULES, `playsOf(e)` that of an earlier entry's.
 * Rounds the first release kept as sums count by their best level, on the scale they had.
 */
export function newBest(list, entry, plays, playsOf, before = null) {
  const earlier = readList(list).filter((e) => e.m === entry.m && e.d < entry.d), n = putts(entry), old = before?.[entry.m]?.best;
  if (Number.isInteger(old) && (level(entry.m, n).number ?? 31) >= old) return false;
  return earlier.some((e) => playsOf(e) === plays) && earlier.every((e) => n < putts(e));
}

// ---------------------------------------------------------------- the collections

const entryOn = (calendar, d) => (calendar?.days?.length ? dayEntry(calendar, d) : null);

/** The calendar's courses a round was played on. A mix names none, so it counts by its own `courses: { regular, major }`,
 *  or as every course when the calendar has nine and each hole was on one. A famous 9th takes a course out of the mix. */
function coursesOf(entry, mode, all) {
  if (!entry || mode === "famous") return [];
  if (entry.course) return [entry.course];
  return entry.courses?.[mode] ?? (all.length === 9 && !(mode === "regular" && entry.ninth) ? all : []);
}

/** Courses played and famous putts holed in one, of all there are. A famous putt counts from its own mode and from the 9th hole. */
export function collections(list, calendar, famous) {
  const rounds = readList(list), names = [...new Set((calendar?.days ?? []).map((e) => e.course).filter(Boolean))].sort();
  const been = new Set(), tried = new Set(), holed = new Set();
  for (const { d, m, s } of rounds) {
    const entry = entryOn(calendar, d);
    for (const c of coursesOf(entry, m, names)) been.add(c);
    const [id, n] = m === "famous" ? [entry?.famous, s[0]] : m === "regular" ? [entry?.ninth, s[8]] : [];
    if (id) tried.add(id);
    if (id && n === 1) holed.add(id);
  }
  const courses = names.map((name) => ({ name, played: been.has(name) }));
  const shots = (famous?.putts ?? []).map((p) => ({ ...p, tried: tried.has(p.id), holed: holed.has(p.id) }));
  return {
    courses: { have: courses.filter((c) => c.played).length, of: courses.length, list: courses },
    famous: { have: shots.filter((p) => p.holed).length, of: shots.length, list: shots },
  };
}

// ---------------------------------------------------------------- the badges

const JACKET = "green-jacket";

/** Every badge, with how far along it is. Worked out from the list each time, so nothing about a badge is stored.
 *  Most are for rounds and courses played, so a missed day never costs one. The Green Jacket comes last and counts the others on offer. */
export function badges(list, { calendar = null, before = null } = {}) {
  const rounds = readList(list), regular = rounds.filter((e) => e.m === "regular"), nines = rounds.filter((e) => e.m !== "famous");
  const n = regular.length + (before?.regular?.rounds ?? 0), { have, of } = collections(rounds, calendar, null).courses;
  const offered = [
    ["first-tee", "First Tee Jitters", "Finish today's nine for a score that counts.", n, 1],
    ["hat-trick", "Hat Trick", "Play today's nine, the famous putt and The Major in one day. Cancel your meetings.", Math.max(0, ...[...new Set(rounds.map((e) => e.d))].map((d) => rounds.filter((e) => e.d === d).length)), 3],
    ["regular", "The Regular", "Play today's nine on 10 days. The starter knows your name.", n, 10],
    ["season-ticket", "Season Ticket", "Play today's nine on 50 days. They gave you a locker.", n, 50],
    ["fixture", "Part of the Furniture", "Play today's nine on 100 days. The crew mows around you.", n, 100],
    ["road-trip", "Road Trip", "Play three of the courses.", have, of && 3],
    ["well-traveled", "Well Traveled", "Play every course. No lost luggage.", have, of],
    ["snake-charmer", "Snake Charmer", `Hole the ${LONGEST_FT}-footer in one putt.`, regular.filter((e) => e.s[LONGEST] === 1).length, 1],
    ["clean-card", "Clean Card", "Finish a nine with no three-putts. Frame it.", nines.filter((e) => e.s.every((p) => p < 3)).length, 1],
  ].filter(([, , , , need]) => need > 0).map(([id, name, how, got, need]) => ({ id, name, how, earned: got >= need, have: Math.min(got, need), need }));
  const won = offered.filter((b) => b.earned).length;
  return [...offered, { id: JACKET, name: "Green Jacket", how: "Earn every other badge and it is yours. Dry clean only.", earned: won === offered.length, have: won, need: offered.length }];
}

/** The badges earned by a round: what badges() gave with it, less what it gave before. */
export function newBadges(before, after) {
  const had = new Set(before.filter((b) => b.earned).map((b) => b.id));
  return after.filter((b) => b.earned && !had.has(b.id));
}

// ---------------------------------------------------------------- the panels

const tile = (big, label) => `<li><b>${big}</b>${label}</li>`;

const facts = (items) => (items.some(Boolean) ? `<ul class="facts record-facts">${items.join("")}</ul>` : "");
const bestTile = (s) => (s.best === null ? "" : tile(levelTile(s.best), "best level"));

/** Today's nine. */
const ownTiles = (s) => facts([
  tile(s.rounds, s.rounds === 1 ? "round" : "rounds"),
  tile(oneDecimal(s.average), "putts a round"),
  s.low === null ? "" : tile(s.low, "fewest putts"),
  bestTile(s),
  s.streak > 1 ? tile(s.streak, "day streak") : "", // after a break the rounds lead, and the lost streak goes unsaid
  s.longest > 1 ? tile(s.longest, "longest streak") : "",
  s.holes ? tile(`${Math.round(100 * s.onePutts)}%`, "one-putts") : "",
  s.holes ? tile(s.threePutts, s.threePutts === 1 ? "three-putt" : "three-putts") : "",
]);

/** The games beside it, each from its first round on. The best level stands here until today's nine has a round. */
const otherTiles = (s, sudden) => facts([
  s.majors ? tile(s.majors, `${s.majors === 1 ? "round" : "rounds"} of The Major`) : "",
  s.majors ? tile(oneDecimal(s.majorAverage), "putts a round, The Major") : "",
  s.rounds ? "" : bestTile(s),
  s.famous ? tile(s.famous, `Famous putt ${s.famous === 1 ? "round" : "rounds"}`) : "",
  sudden > 0 ? tile(sudden, "best run, Sudden Death") : "",
]);

/** Whole-number ticks, six at most. */
function ticks(lo, hi) {
  const step = [1, 2, 5, 10, 20].find((s) => Math.floor(hi / s) - Math.ceil(lo / s) < 6);
  return Array.from({ length: Math.floor(hi / step) - Math.ceil(lo / step) + 1 }, (_, i) => (Math.ceil(lo / step) + i) * step);
}

// The chart is boxes placed by percent over a stretched line, not pictures/lines.js: that one needs its width in pixels, and this file never sees the page.
function chart(regular) {
  const rounds = regular.slice(-CHART_ROUNDS), all = rounds.map(putts), low = Math.min(...all), high = Math.max(...all), last = rounds.length - 1;
  if (last < 1) return `<p class="msg">Play another day and your line starts here.</p>`;
  const at = all.lastIndexOf(low), room = Math.max(2, 0.2 * (high - low)), lo = low - room, hi = Math.max(high + 1, lo + 6);
  const X = (i) => +(100 * i / last).toFixed(2), Y = (v) => +(100 * (v - lo) / (hi - lo)).toFixed(2);
  const side = (i) => (X(i) < 25 ? " is-start" : X(i) > 75 ? " is-end" : "");
  const recent = mean(all.slice(-5)), before = mean(all.slice(-10, -5));
  const title = rounds.length < 10 ? `Your best so far: ${count(low, "putt")}` : `Your last 5 rounds averaged ${oneDecimal(recent)} putts. The 5 before: ${oneDecimal(before)}.`;
  const alt = `Putts in your last ${rounds.length} rounds, from ${all[0]} on ${dayWords(rounds[0].d)} to ${all[last]} on ${dayWords(rounds[last].d)}. Best: ${low} on ${dayWords(rounds[at].d)}.`;
  const tip = (e, i) => `<span class="record-hit" style="left:${X(i)}%"><i style="bottom:${Y(all[i])}%"></i><span class="record-tip${side(i)}">${dayWords(e.d)}: ${count(all[i], "putt")}${e.h === null ? "" : `, level ${levelTile(e.h)}`}</span></span>`;
  const mark = (i, kind, text) => `<i class="record-dot ${kind}" style="left:${X(i)}%;bottom:${Y(all[i])}%"></i><b class="record-name ${kind}${side(i)}" style="left:${X(i)}%;bottom:${Y(all[i])}%">${text}</b>`;
  const row = (e) => `<tr><th scope="row">${say(e.d, { month: "short", day: "numeric", year: "numeric" })}</th><td>${putts(e)}</td><td>${levelTile(e.h) || "Not kept"}</td></tr>`;
  return `<figure class="record-chart">
<h3>${title}</h3>
<p class="record-unit">Putts on today's nine, last ${count(rounds.length, "round")}. Fewer is better.</p>
<div class="record-plot" role="img" aria-label="${alt}" style="--n:${last}">
${ticks(lo, hi).map((t) => `<span class="record-line" style="bottom:${Y(t)}%"><span>${t}</span></span>`).join("")}
<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${all.map((v, i) => `${X(i)},${+(100 - Y(v)).toFixed(2)}`).join(" ")}" vector-effect="non-scaling-stroke"/></svg>
${mark(at, "is-best", `Best: ${low}`)}${at === last ? "" : mark(last, "is-last", all[last])}
${rounds.map(tip).join("")}
</div>
<div class="record-ends"><span>${dayWords(rounds[0].d)}</span><span>${dayWords(rounds[last].d)}</span></div>
</figure>
<details class="fold record-table" data-feature="record-table"><summary>See these rounds in a table</summary><table class="data is-compact"><thead><tr><th scope="col">Day</th><th scope="col">Putts</th><th scope="col">Level</th></tr></thead><tbody>${rounds.slice().reverse().map(row).join("")}</tbody></table></details>`;
}

const FLAG = '<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M2 14V1l9 3.5L2 8" fill="var(--g)" stroke="var(--g)" stroke-width="1.6"/></svg>';
const step = (month, by) => {
  const n = +month.slice(0, 4) * 12 + +month.slice(4) - 1 + by;
  return `${String(Math.floor(n / 12)).padStart(4, "0")}${String((n % 12) + 1).padStart(2, "0")}`;
};

/** One month as a table of days. The two buttons carry `data-month`; the page draws that month in place of this one when one is tapped. */
export function monthPanel(list, today, month = today.slice(0, 6)) {
  const rounds = readList(list), first = dayNumber(`${month}01`), days = dayNumber(`${step(month, 1)}01`) - first, blanks = (first + 4) % 7; // day 0 was a Thursday
  const button = (to, open, mark) => `<button type="button" data-feature="record-month" data-month="${to}" aria-label="Show ${monthWords(to)}"${open ? "" : " hidden"}>${mark}</button>`;
  const cell = (i) => {
    if (i < 1 || i > days) return "<td></td>";
    const d = `${month}${String(i).padStart(2, "0")}`, on = rounds.filter((e) => e.d === d), regular = on.find((e) => e.m === "regular"), other = on.filter((e) => e !== regular);
    const said = on.map((e) => `${GAMES[e.m]}, ${count(putts(e), "putt")}`).join(". ");
    return `<td class="${on.length ? "is-played" : ""}${d === today ? " is-today" : ""}"${d === today ? ' aria-current="date"' : ""}><span class="record-day">${i}</span>${on.length ? `<span class="sr-only">${said}</span>` : ""}` +
      `${regular ? `<b aria-hidden="true">${putts(regular)}</b>` : ""}${other.length ? FLAG : ""}</td>`;
  };
  const weeks = Array.from({ length: Math.ceil((blanks + days) / 7) }, (_, w) => `<tr>${Array.from({ length: 7 }, (_, k) => cell(w * 7 + k + 1 - blanks)).join("")}</tr>`);
  const shown = rounds.filter((e) => e.d.startsWith(month)), played = new Set(shown.map((e) => e.d)).size, flags = shown.some((e) => e.m !== "regular");
  return `<div class="record-month" data-shows="${month}">
<div class="record-head">${button(step(month, -1), rounds.length && rounds[0].d.slice(0, 6) < month, "&lsaquo;")}<h3>${monthWords(month)}</h3>${button(step(month, 1), month < today.slice(0, 6), "&rsaquo;")}</div>
<table><caption class="sr-only">Your rounds in ${monthWords(month)}</caption><thead><tr>${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((n) => `<th scope="col" abbr="${n}">${n.slice(0, 1)}<span class="sr-only">${n.slice(1)}</span></th>`).join("")}</tr></thead><tbody>${weeks.join("")}</tbody></table>
<p>${played ? `${count(played, "day")} played. The big number is your putts that day.${flags ? ` ${FLAG} The Major or a famous putt.` : ""}` : "No rounds this month yet."}</p>
</div>`;
}

/** The line for the result screen. After a break it gives the rounds played and leaves the lost streak out. */
export function streakLine(list, today, before) {
  const { streak, rounds } = stats(list, today, before);
  return streak > 1 ? `Your streak: ${streak} days.` : rounds ? `${count(rounds, "round")} played.` : "";
}

/** The next color a streak opens, and how near it is. "" once every color is open, and until today's nine is in: today would still count. */
export function nextColorLine(list, today, before) {
  const { streak, longest } = stats(list, today, before), next = TINTS.find((t) => t.days > longest);
  if (!next || !streak || !readList(list).some((e) => e.d === today && e.m === "regular")) return "";
  const days = next.days - streak, prize = `the ${next.name.toLowerCase()} ball and flag`;
  return days === 1 ? `Play tomorrow to open ${prize}.` : `Play ${days} more days in a row to open ${prize}.`;
}

/** The "Your record" block. `month` is "202612" and starts at this month. `sudden` is the most putts holed in a row in Sudden Death. */
export function recordPanel(list, today, month, before, { sudden = 0 } = {}) {
  const s = stats(list, today, before), regular = readList(list).filter((e) => e.m === "regular"), others = otherTiles(s, sudden);
  const top = s.rounds ? `${ownTiles(s)}${s.streak > 1 ? '<p class="note">One missed day in any seven does not end a streak.</p>' : ""}` : `<p class="msg">Finish today's nine to start your record. One a day counts.</p>`;
  return `<section class="record" aria-labelledby="record-title"><h2 id="record-title">Your record</h2>${top}${others && `<h3>Your other games</h3>${others}`}<div class="record-duo">${regular.length ? `<div>${chart(regular)}</div>` : ""}${monthPanel(list, today, month)}</div></section>`;
}

const DISC = { true: '<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="13" fill="var(--g)"/><path d="M8 14.5l4 4 8-9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  false: '<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="12" fill="none" stroke="var(--soft)" stroke-width="2"/></svg>' };

/** Rows with a filled disc and a check for what is done, an open ring for what is left. */
const rows = (items) => `<ul class="record-list">${items.map(({ done, name, line, state }) => `<li>${DISC[Boolean(done)]}<div><b>${esc(name)}</b>${line ? `<span>${esc(line)}</span>` : ""}</div><em>${state}</em></li>`).join("")}</ul>`;

/** Courses played and famous putts holed, each with its list. A famous putt is a surprise until its day, so the ones to come are a number and no name.
 *  A collection with nothing in it leaves its half out. */
export function collectionPanel(list, calendar, famous) {
  const got = collections(list, calendar, famous), met = got.famous.list.filter((p) => p.tried), left = got.famous.of - met.length;
  const courses = got.courses.list.map((c) => ({ done: c.played, name: c.name, state: c.played ? "Played" : "Not yet" }));
  const shots = met.map((p) => ({ done: p.holed, name: `${p.player}, ${p.year}`, line: `${p.ft} ft at ${p.course}, ${p.event}`, state: p.holed ? "Holed" : "Tried" }));
  const fold = (words, items) => (items.length ? `<details class="fold" data-feature="collection"><summary>${words}</summary>${rows(items)}</details>` : "");
  const half = (h, title, rest) => (h.of ? `<div><h3>${title}</h3><p class="record-tally"><b>${h.have}</b> of ${h.of}</p>${rest}</div>` : "");
  return `<section class="record" aria-labelledby="collection-title"><h2 id="collection-title">Your collection</h2><div class="record-duo">${half(got.courses, "Courses played", fold("See them all", courses))}` +
    `${half(got.famous, "Famous putts holed in one", fold("See the ones you have played", shots) + (left ? `<p class="note">${left}${met.length ? " more" : ""} to come. We are not saying which.</p>` : ""))}</div></section>`;
}

/** The badges: the Green Jacket in a band of its own, then the rest as pictures. `all` is what badges() gave. */
export function badgePanel(all) {
  const jacket = all.find((b) => b.id === JACKET), rest = all.filter((b) => b !== jacket), won = rest.filter((b) => b.earned).length, left = rest.length - won;
  const picture = (b) => `<span class="badge-art">${ICONS[b.id]}${b.earned ? DISC.true : ""}</span>`;
  const bar = (b) => (b.earned || b.need < 2 ? "" : `<i class="badge-bar" style="--at:${Math.round(100 * b.have / b.need)}%"></i>`);
  const state = (b) => (b.earned ? "Earned" : b === jacket ? `${count(left, "badge")} to go` : b.need > 1 ? `${b.have} of ${b.need}` : "Not yet");
  const body = (b, tag) => `${picture(b)}<div><${tag}>${esc(b.name)}</${tag}><span>${esc(b.how)}</span><em>${state(b)}</em>${bar(b)}</div>`, look = (b) => (b.earned ? "is-earned" : "is-left");
  return `<section class="record" aria-labelledby="badge-title"><h2 id="badge-title">Badges</h2><p class="record-tally"><b>${won}</b> of ${rest.length} earned</p>${jacket ? `<div class="badge-jacket ${look(jacket)}">${body(jacket, "h3")}</div>` : ""}` +
    `<ul class="badge-grid">${rest.map((b) => `<li class="${look(b)}">${body(b, "b")}</li>`).join("")}</ul></section>`;
}
