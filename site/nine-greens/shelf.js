// The trophy room: the flame, the cabinet of medals, the album of golfers, the courses and the famous putts. HTML from what the page holds.
// No page access, and the look is trophy.css. The names of the medals come up on a tap, so the shelf is pictures and counts.
import { ballArt } from "./folds.js";
import { medalArt } from "./medals.js";
import { PEOPLE } from "./people.js";
import { TINTS, collections, dayWords } from "./record.js";
import { dayNumber } from "./greens.js";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const WEEKDAYS = ["Thursday", "Friday", "Saturday", "Sunday", "Monday", "Tuesday", "Wednesday"]; // day 0 was a Thursday
const CHECK = '<path d="M9 16.5l5 5 9.5-11" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>';
const bar = (have, need) => `<span class="prize-bar" aria-hidden="true"><i style="width:${Math.round(100 * have / need)}%"></i></span>`;

const FLAME = (lit) => `<svg viewBox="0 0 100 120" aria-hidden="true"><path d="M54 3C58 26 92 38 92 76A42 42 0 0 1 8 76C8 56 20 48 24 28C35 33 40 42 40 51C50 41 57 24 54 3Z" fill="${lit ? "#c8141e" : "none"}"${lit ? "" : ' stroke="#073a28" stroke-width="3.5" stroke-linejoin="round" stroke-dasharray="8 7"'}/>` +
  `${lit ? '<path d="M52 36C55 51 79 58 79 82A29 29 0 0 1 21 82C21 69 29 63 32 51C38 55 41 60 42 66C49 59 53 48 52 36Z" fill="#f2c14e"/>' : ""}</svg>`;

/** The flame and the last seven days. `s` is what stats() gave. A streak that ended goes unsaid. */
export function streakPanel(s, today) {
  const now = dayNumber(today), played = new Set(s.days), open = !played.has(now), week = Array.from({ length: 7 }, (_, i) => now - 6 + i);
  const line = !s.streak ? "Play today to light it." : s.saved ? "Saved your streak. One miss is free." : open ? `Play today to make it ${s.streak + 1}.` : s.streak === 1 ? "It's lit. See you tomorrow." : "See you tomorrow.";
  const on = week.filter((d) => played.has(d)).map((d) => WEEKDAYS[d % 7]);
  const dots = week.map((d) => `<span class="${played.has(d) ? "is-played" : ""}${d === now ? " is-today" : ""}"><svg viewBox="0 0 32 32">${played.has(d) ? `<circle cx="16" cy="16" r="15" fill="#0c5239"/>${CHECK}` : '<circle cx="16" cy="16" r="13.5" fill="#fff" stroke="#0c5239" stroke-width="2"/>'}</svg>${WEEKDAYS[d % 7].charAt(0)}</span>`).join("");
  return `<div class="streak-card"><p class="flame${s.streak ? "" : " is-out"}">${FLAME(s.streak > 0)}${s.streak ? `<b class="${s.streak > 99 ? "is-long" : ""}">${s.streak}</b>` : ""}</p>` +
    `<div><h3>${s.streak ? "Day streak" : "Start a streak"}</h3><p>${line}</p><div class="week" role="img" aria-label="The last seven days. Played: ${on.length ? on.join(", ") : "none"}.">${dots}</div></div></div>`;
}

/** The one prize to go for. `prize` is what nextPrize() gave. */
function nextUp(prize) {
  if (!prize) return '<p class="next-up">Every medal is yours. Dust them.</p>';
  const art = prize.kind === "color" ? ballArt(TINTS.find((t) => t.key === prize.id), true) : medalArt(prize.id, { earned: true });
  return `<div class="next-up"><span class="next-art is-${prize.kind}">${art}</span><div><p>Next up</p><h4>${esc(prize.name)}</h4>${prize.have ? bar(prize.have, prize.need) : ""}<p>${prize.line}</p></div></div>`;
}

const stands = (m) => (m.earned ? "Won" : m.have && m.need > 1 ? `${m.have} of ${m.need}` : "Not won yet");

/** The cabinet. Each medal is a button, and the page opens medalCard() for it. */
export function medalPanel(all, prize) {
  const medal = (m) => `<li><button type="button" data-feature="medal" data-medal="${m.id}" aria-label="${esc(m.name)}. ${stands(m)}." title="${esc(m.name)}">${medalArt(m.id, m)}</button>` +
    `<p aria-hidden="true"><b>${esc(m.name)}</b>${!m.earned && m.have && m.need > 1 ? `<span>${m.have}/${m.need}</span>` : ""}</p></li>`;
  return `<div class="cabinet"><div class="cabinet-top"><h3>Medals</h3><p><b>${all.filter((m) => m.earned).length}</b> of ${all.length}</p></div>${nextUp(prize)}<ul class="shelf">${all.map(medal).join("")}</ul></div>`;
}

/** What a tap on a medal shows. */
export function medalCard(m) {
  return `<div class="medal-big${m.earned ? " is-won" : ""}">${medalArt(m.id, m)}</div><h2 id="medal-name">${esc(m.name)}</h2><p>${esc(m.how)}</p>` +
    (m.earned ? '<p class="won">You won this one.</p>' : m.need > 1 ? `${bar(m.have, m.need)}<p>${m.have} of ${m.need}</p>` : "");
}

const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5l3.2 7 7.6.8-5.7 5.1 1.6 7.5L12 18l-6.7 3.9 1.6-7.5L1.2 9.3l7.6-.8z" fill="#c8141e"/></svg>'; // the best known names
const TILES = 8, FEW = 4; // tiles, and as many as a new player gets
/** "Scottie Scheffler" as a small first name over a big last one. */
function nameTile({ person, first }, today) {
  const words = person.name.split(" "), last = words.length > 1 ? words.slice(1).join(" ") : person.name;
  return `<li><span>${words.length > 1 ? esc(words[0]) : ""}</span> <b class="${last.length > 11 ? "is-long" : ""}">${esc(last)}</b>${first === today ? "<em>New</em>" : ""}${person.weight > 1 ? STAR : ""}</li>`;
}

/** The golfers met, the newest first, and a few blank tiles for the ones still out there. `met` is what album() gave. */
export function albumPanel(met, today) {
  const left = Math.max(0, PEOPLE.length - met.length), tiles = met.length < FEW ? FEW : TILES, shown = met.slice(0, left ? tiles - 1 : tiles), blanks = Math.min(left, tiles - shown.length);
  const all = met.length > shown.length ? `<details class="fold" data-feature="golfers-all"><summary>See all ${met.length}</summary><ul class="met">${met.map(({ person, first }) => `<li><b>${esc(person.name)}</b>${person.known_for ? `<span>${esc(person.known_for)}</span>` : ""}<time>${dayWords(first)}</time></li>`).join("")}</ul></details>` : "";
  return `<div class="album"><h3>Golfers you putted like</h3><p class="found"><b>${met.length}</b> found, ${left} still out there</p><ul class="names">${shown.map((g) => nameTile(g, today)).join("")}${'<li class="is-blank" aria-hidden="true">?</li>'.repeat(blanks)}</ul>${all}</div>`;
}

const pin = (on) => `<svg viewBox="0 0 20 28"><path d="M5 25V3" stroke="${on ? "#073a28" : "#8a968f"}" stroke-width="2.4" stroke-linecap="round"/><path d="M5 3l13 5-13 5z" fill="${on ? "#c8141e" : "#fff"}" stroke="${on ? "#c8141e" : "#8a968f"}" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="6" cy="26" rx="5" ry="1.6" fill="${on ? "#3f9c66" : "#cfd6d1"}"/></svg>`;
const cup = (on) => `<svg viewBox="0 0 20 20">${on ? '<circle cx="10" cy="10" r="9" fill="#073a28"/><circle cx="10" cy="10" r="5.5" fill="#fff"/>' : '<circle cx="10" cy="10" r="8" fill="#fff" stroke="#8a968f" stroke-width="1.8"/>'}</svg>`;

/** Courses played and famous putts holed in one: a row of flags, a row of cups, and each list in its fold. A half with nothing in it stays out.
 *  A famous putt is a surprise until its day, so the list holds only the ones met. */
export function collectionPanel(list, calendar, famous) {
  const got = collections(list, calendar, famous);
  const half = ({ have, of }, title, kind, marks, rows, left = 0) => (of ? `<details class="fold find" data-feature="collection"><summary><span class="find-name">${title}</span> <span class="find-count"><b>${have}</b> of ${of}</span><span class="marks is-${kind}" aria-hidden="true">${marks.join("")}</span></summary>` +
    `<ul class="met">${rows.map(({ name, line = "", state }) => `<li><b>${esc(name)}</b>${line && `<span>${esc(line)}</span>`}<em>${state}</em></li>`).join("")}</ul>${left ? `<p class="to-come">${left}${rows.length ? " more" : ""} to come. We're not saying who.</p>` : ""}</details>` : "");
  const { courses, famous: shots } = got, first = (xs, key) => [...xs].sort((a, b) => b[key] - a[key]);
  return `<div class="finds">${half(courses, "Courses", "pins", first(courses.list, "played").map((c) => pin(c.played)), courses.list.map((c) => ({ name: c.name, state: c.played ? "Played" : "Not yet" })))}` +
    `${half(shots, "Famous putts", "cups", first(shots.list, "holed").map((p) => cup(p.holed)), shots.list.filter((p) => p.tried).map((p) => ({ name: `${p.player}, ${p.year}`, line: `${p.ft} ft at ${p.course}`, state: p.holed ? "Holed" : "Tried" })), shots.list.filter((p) => !p.tried).length)}</div>`;
}
