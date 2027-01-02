// Friends who play the same nine on the same day: what the score service says about a group, who leads, and the words for it. No page access.
// A name is text that somebody else typed. Every function here that gives HTML or a line for the page has the names escaped already.
import { dayName, dayNumber } from "./greens.js";
import { goodCode } from "./memory.js";
import { nextIn } from "./versus.js";

const LINK = "https://doglegdata.com/nine-greens/?g=";
export const MOST_MEMBERS = 100, MOST_GROUPS = 10; // the service holds both
const PAST_DAYS = 7;
const SHOWN = 6; // rows before the rest of a big group goes in a fold

const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const putts = (n) => `${n} putt${n === 1 ? "" : "s"}`;
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const safe = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ---------------------------------------------------------------- what comes in

const LETTERS = "abcdefghijklmnopqrstuvwxyz0123456789";
/** A byte of 252 or more would make the first letters come up more often, so it is skipped. */
export function newCode(random = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  let code = "";
  while (code.length < 12) for (const byte of random(24)) if (byte < 252 && code.length < 12) code += LETTERS[byte % 36];
  return code;
}

/** What the player typed as the service stores it, or "" when it takes no such name. */
export function goodName(text) {
  const name = text.normalize("NFC").trim().replace(/\s+/g, " ");
  return /^(?:(?!\p{Default_Ignorable_Code_Point})[\p{L}\p{M}\p{Nd} .'’-]){1,16}$/u.test(name) && /[\p{L}\p{Nd}]/u.test(name) ? name : "";
}

/** The groups in an answer, or null when any of it makes no sense. */
export function readGroups(got) {
  const cards = (c) => isObject(c) && Object.entries(c).every(([d, s]) => dayNumber(d) !== null && typeof s === "string" && /^[1-9]{9}$/.test(s));
  const member = (m) => isObject(m) && typeof m.name === "string" && m.name !== "" && typeof m.you === "boolean" && cards(m.cards);
  const group = (g) => isObject(g) && goodCode(g.code) && typeof g.joined === "boolean" && Array.isArray(g.members) && g.members.every(member);
  return Array.isArray(got?.groups) && got.groups.every(group) ? got.groups : null;
}

// ---------------------------------------------------------------- who leads

/** The names with the fewest putts on a day, and how many that was. Null until two have played: nobody wins alone. */
function winners(members, day) {
  const played = members.filter((m) => m.cards[day]).map((m) => ({ m, n: sum([...m.cards[day]].map(Number)) }));
  if (played.length < 2) return null;
  const best = Math.min(...played.map((p) => p.n));
  return { best, members: played.filter((p) => p.n === best).map((p) => p.m) };
}

const before = (day, n) => dayName(dayNumber(day) - n);

/** The board of a day: the members who have played, fewest putts first, then the rest in the order they joined. `mine` is the player's own card
 *  from this browser, or null. It stands in until the service has one, and puts a player on the board who has not joined yet. `closed` is true once the
 *  day is over. */
export function standings(group, today, mine = null, closed = false) {
  const won = Array.from({ length: PAST_DAYS }, (_, i) => winners(group.members, before(today, i + 1))).flatMap((w) => w?.members ?? []);
  const rows = group.members.map((m) => {
    const card = m.cards[today] || (m.you && mine?.join("")) || "";
    return { name: m.name, you: m.you, guest: false, card, putts: card ? sum([...card].map(Number)) : null, won: won.filter((w) => w === m).length };
  });
  if (!group.joined && mine && rows.length) rows.push({ name: "You", you: true, guest: true, card: mine.join(""), putts: sum(mine), won: 0 });
  const played = rows.filter((r) => r.putts !== null).sort((a, b) => a.putts - b.putts || b.you - a.you), waiting = rows.filter((r) => r.putts === null);
  return { rows: [...played.map((r) => ({ ...r, place: 1 + played.filter((p) => p.putts < r.putts).length })), ...waiting.map((r) => ({ ...r, place: null }))], played, waiting, closed, over: (closed || !waiting.length) && played.length > 1 };
}

/** "Mike", "Mike and Jo", "Mike, Jo and 3 more". */
function names(list) {
  const all = list.map((r) => (r.you ? "you" : safe(r.name)));
  if (all.length > 3) all.splice(2, Infinity, `${all.length - 2} more`);
  return all.length > 1 ? `${all.slice(0, -1).join(", ")} and ${all.at(-1)}` : all.join("");
}
const capital = (line) => line.replace(/^you\b/, "You");

/** Who leads or who won, in one line. */
function headline({ rows, played, over }) {
  if (rows.length === 1 && rows[0].you) return "Nobody else is here yet";
  if (!played.length) return "Nobody has played today";
  const best = played[0].putts, top = played.filter((r) => r.putts === best), you = played.find((r) => r.you), next = played.find((r) => r.putts > best);
  const one = top.length === 1 && !top[0].you, who = capital(names(top)), leads = over ? "won" : one ? "leads" : "lead";
  if (played.length === 1) return `${who} ${one ? "is" : "are"} first in with ${putts(best)}`;
  if (top.length > 1) return over && top.length === played.length ? `All square at ${putts(best)}` : `${who} ${over ? "tied for the win" : "lead"} with ${putts(best)}`;
  // The margin is over second place, as the table shows it. A player farther back reads their own gap.
  return you && you.putts > next.putts ? `${who} ${leads}. You ${over ? "were" : "are"} ${you.putts - best} back` : `${who} ${leads} by ${putts(next.putts - best)}`;
}

/** Who to beat today, { name, card }: the leader of the group whose link was opened, else of the first group with a score in. Null with none.
 *  The name is as its owner typed it, so it goes on the page as text and never as HTML. */
export function rival(groups, today, code = "") {
  const asked = groups.find((g) => g.code === code);
  const first = (asked ? [asked] : groups).map((g) => standings(g, today).played.find((r) => !r.you)).find(Boolean);
  return first ? { name: first.name, card: first.card } : null;
}

/** The line over the first putt for a guest whose friends have yet to play. "" when there is none. */
export function awaited(groups, today, code = "") {
  const g = groups.find((one) => one.code === code);
  return g && !g.joined && g.members.length && !rival(groups, today, code) ? `${names(g.members)} ${g.members.length === 1 ? "is" : "are"} waiting for your score.` : "";
}

// ---------------------------------------------------------------- what goes out

export const groupLink = (code) => LINK + code;
/** The words for a message. The link stands alone on the last line, so a chat makes a card of it. */
export const inviteText = (code, { course, putts: n }) => `Play me at Nine Greens. ${course ? `${course} today` : "Nine courses today"}, the same nine for everyone.\n${n ? `I took ${putts(n)}. ` : ""}Fewest putts wins.\n${groupLink(code)}`;

const row = (r) => `<tr class="${r.you ? "is-you" : ""}${r.place === 1 ? " is-first" : ""}"><td class="group-place">${r.place ?? ""}</td><th scope="row"><b>${r.guest ? "You" : safe(r.name)}</b>${r.you && !r.guest ? " <span>(you)</span>" : ""}` +
  `<small>${r.card ? [...r.card].join(" ") : "Still to play"}</small></th><td class="group-won">${r.guest ? "" : r.won}</td><td class="group-putts">${r.putts ?? "–"}</td></tr>`;
const table = (rows) => `<table><thead><tr><th scope="col"><span class="sr-only">Place</span></th><th scope="col"><span class="sr-only">Player</span></th><th scope="col">Wins, ${PAST_DAYS}&nbsp;days</th><th scope="col">Putts</th></tr></thead><tbody>${rows.map(row).join("")}</tbody></table>`;

/** What stands under the headline: who is still to play and the time left, then who won yesterday. */
function lines(group, { waiting, rows, closed }, today, now) {
  const left = nextIn(now), last = winners(group.members, before(today, 1)), others = waiting.filter((r) => !r.you);
  const open = closed ? "This nine has closed." : rows.length === 1 && rows[0].you ? "Send the link to a friend or a group chat. They play the nine you just played."
    : others.length ? `Still to play: ${names(others)}. This nine closes in ${left}.` : `Everyone has played. The next nine opens in ${left}.`;
  return [open, last ? `Yesterday: ${names(last.members)} won with ${putts(last.best)}.` : ""].filter(Boolean);
}

const isOver = (today, now) => now >= new Date(+today.slice(0, 4), today.slice(4, 6) - 1, +today.slice(6) + 1);

/** One group as a strip that says who leads and folds its board away. `unseen` is true when the player's own score stays in this browser.
 *  `buttons` is the HTML of the buttons in the fold, `main` that of the one a player has to see. */
export function groupHtml(group, { today, mine, now, unseen = false, buttons = "", main = "" }) {
  const board = standings(group, today, mine, isOver(today, now)), { rows } = board, near = rows.length > SHOWN + 1 ? rows.filter((r, i) => i < SHOWN || r.you) : rows, rest = rows.filter((r) => !near.includes(r));
  return `<section class="group${board.played.length > 1 && board.played[0].you ? " is-won" : ""}"><details id="group-${group.code}"><summary><h3>${headline(board)}</h3></summary>${[...lines(group, board, today, now), ...(unseen ? ["<b>Your friends do not see your score.</b> Open More and untick Leave my score out to send it."] : [])].map((l) => `<p>${l}</p>`).join("")}${table(near)}` +
    `${rest.length ? `<details><summary>Show ${rest.length} more</summary>${table(rest)}</details>` : ""}${buttons && `<div class="btns">${buttons}</div>`}</details>${main}</section>`;
}
