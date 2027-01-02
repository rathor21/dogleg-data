// Friends who play the same nine on the same day: what the score service says about a group, who leads, and the words for it. No page access.
// A name is text that somebody else typed. Every function here that gives HTML or a line for the page has the names escaped already.
import { dayName, dayNumber } from "./greens.js";
import { goodCode } from "./memory.js";
import { nextIn } from "./versus.js";

const LINK = "https://doglegdata.com/nine-greens/?g=";
export const MOST_MEMBERS = 100, MOST_GROUPS = 10; // the service holds both
const DAYS = 7;
const COUNT = ["", "one", "two", "three", "four", "five", "six", "seven"];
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

const total = (card) => sum([...card].map(Number));
const before = (day, n) => dayName(dayNumber(day) - n);

/** The members with the fewest putts on a day. None until two have played: nobody wins alone. */
function winners(members, day) {
  const played = members.filter((m) => m.cards[day]), best = Math.min(...played.map((m) => total(m.cards[day])));
  return played.length < 2 ? [] : played.filter((m) => total(m.cards[day]) === best);
}

/** Monday is 0. Day 0 of dayNumber, 1 January 1970, was a Thursday. */
const weekday = (day) => (dayNumber(day) + 3) % DAYS;

/** The first `over` days of the week from `monday`: who won each day, how many each has, and who is on top. Level on days, the fewest putts
 *  decide, on the days that everyone still level has played. */
function weekOf(members, monday, over = DAYS) {
  const days = Array.from({ length: over }, (_, i) => before(monday, -i)), won = days.map((d) => winners(members, d));
  const wins = (m) => won.filter((w) => w.includes(m)).length, most = Math.max(0, ...members.map(wins));
  let top = most ? members.filter((m) => wins(m) === most) : [];
  for (let level = 0; level !== top.length;) { // one who drops out may free a day that the others share
    level = top.length;
    const shared = days.filter((d) => top.every((m) => m.cards[d])), putted = (m) => sum(shared.map((d) => total(m.cards[d]))), best = Math.min(...top.map(putted));
    top = top.filter((m) => putted(m) === best);
  }
  return { won, wins, top };
}

/** Names a member in a crown. The service sends no id, so two friends with one name go by the order they joined. */
const tag = (m, members) => (m.you ? "/you" : `${m.name}/${members.filter((o) => o.name === m.name).indexOf(m)}`);

/** Who won last week, as { week, who }, or null. The cards hold all of that week on a Monday only, so from Tuesday on it is the crown this browser
 *  kept. */
export function lastWeek({ members }, today, kept = null) {
  const week = before(today, weekday(today) + DAYS);
  if (weekday(today)) return kept?.week === week ? kept : null;
  const { top } = weekOf(members, week);
  return top.length ? { week, who: top.map((m) => tag(m, members)) } : null;
}

/** The board of a day: the members who have played, fewest putts first, then the rest in the order they joined. `mine` is the player's own card
 *  from this browser, or null. It stands in until the service has one, and puts a player on the board who has not joined yet. `closed` is true once the
 *  day is over. `crown` is what lastWeek gave. */
export function standings(group, today, mine = null, closed = false, crown = null) {
  const members = group.members.map((m) => (m.you && mine && !m.cards[today] ? { ...m, cards: { ...m.cards, [today]: mine.join("") } } : m));
  const settled = closed || members.every((m) => m.cards[today]), week = weekOf(members, before(today, weekday(today)), weekday(today) + settled);
  const rows = members.map((m) => {
    const card = m.cards[today] ?? "";
    return { name: m.name, you: m.you, guest: false, card, putts: card ? total(card) : null, won: Array.from({ length: DAYS }, (_, i) => Boolean(week.won[i]?.includes(m))), wins: week.wins(m), top: week.top.includes(m), crowned: Boolean(crown?.who.includes(tag(m, members))) };
  });
  const friends = [...rows];
  if (!group.joined && mine && rows.length) rows.push({ name: "You", you: true, guest: true, card: mine.join(""), putts: sum(mine) });
  const played = rows.filter((r) => r.putts !== null).sort((a, b) => a.putts - b.putts || b.you - a.you), waiting = rows.filter((r) => r.putts === null);
  return { rows: [...played.map((r) => ({ ...r, place: 1 + played.filter((p) => p.putts < r.putts).length })), ...waiting.map((r) => ({ ...r, place: null }))], played, waiting, closed, over: (closed || !waiting.length) && played.length > 1, friends, settled };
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

const CROWN = '<svg class="crown" viewBox="0 0 22 17" aria-hidden="true"><path d="M3 15h16l2-10-5.5 3.5L11 2 6.5 8.5 1 5z"/></svg>';
const crowned = (r) => (r.crowned ? `${CROWN}<span class="sr-only">Last week's winner, </span>` : "");

/** The week in one line: who won the last one on a Monday, how close this one is on a Sunday, and the days won in between. "" before anyone has won. */
function weekLine({ friends, settled }, today) {
  const at = weekday(today), last = friends.filter((r) => r.crowned), top = friends.filter((r) => r.top), who = capital(names(top));
  if (!at && last.length) return `${CROWN}${capital(names(last))} won last week`;
  if (!top.length) return "";
  if (at < DAYS - 1) return `This week: ${friends.filter((r) => r.wins).sort((a, b) => b.wins - a.wins || b.top - a.top || b.you - a.you).filter((r, i) => i < 3 || r.you).map((r) => `${crowned(r)}${names([r])} ${r.wins}`).join(", ")}`;
  if (settled) return `${who} won the week`;
  if (top.length > 1) return `Last day. ${who} are level`;
  const lead = top[0].wins - Math.max(0, ...friends.filter((r) => !r.top).map((r) => r.wins));
  return `Last day. ${who} ${top[0].you ? "lead" : "leads"} the week by ${lead ? COUNT[lead] : "a hair"}`;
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

const dots = (r) => `<span class="dots" aria-hidden="true">${r.won.map((w) => (w ? '<i class="is-on"></i>' : "<i></i>")).join("")}</span><span class="sr-only">${r.wins} won</span>`;
const row = (r) => `<tr class="${r.you ? "is-you" : ""}${r.place === 1 ? " is-first" : ""}"><td class="group-place">${r.place ?? ""}</td><th scope="row">${crowned(r)}<b>${r.guest ? "You" : safe(r.name)}</b>${r.you && !r.guest ? " <span>(you)</span>" : ""}` +
  `<small>${r.card ? [...r.card].join(" ") : "Still to play"}</small></th><td class="group-won">${r.guest ? "" : dots(r)}</td><td class="group-putts">${r.putts ?? "–"}</td></tr>`;
const table = (rows) => `<table><thead><tr><th scope="col"><span class="sr-only">Place</span></th><th scope="col"><span class="sr-only">Player</span></th><th scope="col">This week</th><th scope="col">Putts</th></tr></thead><tbody>${rows.map(row).join("")}</tbody></table>`;

/** What the fold opens with: who is still to play and the time left. */
function open({ waiting, rows, closed }, now) {
  const left = nextIn(now), others = waiting.filter((r) => !r.you);
  return closed ? "This nine has closed." : rows.length === 1 && rows[0].you ? "Send the link to a friend or a group chat. They play the nine you just played."
    : others.length ? `Still to play: ${names(others)}. This nine closes in ${left}.` : `Everyone has played. The next nine opens in ${left}.`;
}

const isOver = (today, now) => now >= new Date(+today.slice(0, 4), today.slice(4, 6) - 1, +today.slice(6) + 1);

/** One group as a strip that says who leads, today and this week, and folds its board away. `kept` is the crown this browser has for it.
 *  `unseen` is true when the player's own score stays in this browser. `buttons` is the HTML of the buttons in the fold, `main` that of the one a player has to see. */
export function groupHtml(group, { today, mine, now, kept = null, unseen = false, buttons = "", main = "" }) {
  const board = standings(group, today, mine, isOver(today, now), lastWeek(group, today, kept)), { rows } = board, week = weekLine(board, today), near = rows.length > SHOWN + 1 ? rows.filter((r, i) => i < SHOWN || r.you) : rows, rest = rows.filter((r) => !near.includes(r));
  return `<section class="group${board.played.length > 1 && board.played[0].you ? " is-won" : ""}"><details data-feature="group-open" id="group-${group.code}"><summary><h3>${headline(board)}</h3>${week && `<span class="group-week">${week}</span>`}</summary>${[open(board, now), ...(unseen ? ["<b>Your friends do not see your score.</b> Open More and untick Leave my score out to send it."] : [])].map((l) => `<p>${l}</p>`).join("")}${table(near)}` +
    `${rest.length ? `<details data-feature="group-more"><summary>Show ${rest.length} more</summary>${table(rest)}</details>` : ""}${buttons && `<div class="btns">${buttons}</div>`}</details>${main}</section>`;
}
