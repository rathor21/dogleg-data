// The screen after a round: the red tile, the golfer, sharing, what to play next, and how the round did against a friend and against everyone.
// docs/design/game-rules.md, "The result screen", says what may stand on it. The rest goes in the More fold.
import { golferFor } from "./album.js";
import { answerTo, askRematch } from "./answer.js";
import { RULES, dayEntry, rankLine, rulesFor, shareLink, shareText, topShare } from "./greens.js";
import { setClip } from "./clip.js";
import { stopsPicture } from "./maps.js";
import { stateBefore } from "./medals.js";
import { newMissLine } from "./miss.js";
import { prizeOf } from "./prize.js";
import { PLACES } from "./places.js";
import { missFeet, stats } from "./record.js";
import { reveal } from "./reveal.js";
import { setShare } from "./share.js";
import { crowd, duel, comeBack, rarest } from "./versus.js";
import { pullsOf } from "./theirs.js";
import * as V from "./view.js";

const $ = (id) => document.getElementById(id);
const ENOUGH = 50; // rounds before the day's numbers say something
/** The first day of easier putts: some of its scores come from the old ones, so the page compares nobody. */
const mixedDay = (day) => RULES.some((r) => r.key > 1 && r.key === r.plays && r.from === day);
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

const drawn = new Map(); // what fill() wrote last, so the same words written again keep the keyboard's place and do not start a move over
function fill(id, html) {
  if (drawn.get(id) !== html) $(id).innerHTML = html;
  drawn.set(id, html);
  $(id).hidden = !html;
}

/** A name as big as its row allows, on one row. result.css has the sizes. */
const fit = (id, name) => $(id).style.setProperty("--letters", name.length);

/** The one line over the board: why this round does not count, or why a game stays shut. "" takes it away. */
export const showNote = (html) => fill("counted", V.keep(html));

const holes = (scores) => scores.map((n, i) => `<li style="--i:${i}"${n === 1 ? ' class="is-one"' : ""}><span class="sr-only">Hole ${i + 1}, ${n} ${n === 1 ? "putt" : "putts"}</span><b aria-hidden="true">${n}</b></li>`).join("");

/**
 * The part that stands as soon as the last putt drops.
 * round: the finished round. nine: what loadGame gave. standing: the entry that counts when this round does not, else null, with its `holes` when this browser has them. friend: a friend's card or "".
 * rules: the row of RULES the round was played by. A standing entry comes with its own. best: the fewest putts so far.
 */
export function showResult({ mode, day, course, nine, round, example, standing, note, friend, tint, rules, best }) {
  const scores = round.holes.map((h) => h.n), putts = sum(scores), famous = mode === "famous" ? nine.famous : null, missFt = example ? null : missFeet(round.holes, rules);
  const r = V.result({ mode, scores, missFt, course, shift: nine.shift, famous, rules }), said = famous ? V.legend(putts) : r;
  $("level").textContent = r.tile;
  $("level").className = `tile is-red${r.tile.length > 3 ? " is-long" : r.tile.length > 2 ? " is-wide" : ""}`;
  fill("unit", famous ? (putts === 1 ? "putt" : "putts") : r.number === 0 ? "golfer" : "handicap"); // "Scratch golfer"
  fill("nickname", said.name.toLowerCase() === r.tile.toLowerCase() ? "" : said.name); // "Scratch" on the tile says it, so the tagline takes the big type
  fill("tagline", said.tagline);
  fit("nickname", said.name);
  $("holes").hidden = Boolean(famous);
  fill("card-after", famous ? "" : holes(scores));
  fill("total", famous ? "" : `<b>${putts}</b><span>putts</span>`);
  const person = famous ? null : golferFor(r.number, day, mode, scores);
  fill("like-name", famous ? V.bigName(putts === 1 ? "You matched" : "Up against", famous.player) : V.bigName("You putted like", person.name));
  fit("like-name", famous?.player ?? person.name);
  fill("like-how", famous ? V.keep(`Holed it from ${famous.ft} feet. ${famous.year} ${famous.event}.`) : V.whoLine(person));
  showNote(note);
  $("best").hidden = !best;
  const match = friend && duel(standing?.s ?? scores, friend); // the round that counts meets the friend's
  fill("duel-line", match ? match.line : "");
  $("duel-line").classList.toggle("is-won", match?.winner === "you");
  fill("duel", match?.html ?? "");
  fill("story", famous?.story ?? PLACES[course]?.fact ?? "");
  fill("misses", famous ? "" : V.missLine(round.holes));
  $("stops-box").hidden = Boolean(famous);
  drawStops(round, tint);
  // A round that does not count never goes out as today's score.
  const sent = standing ? { scores: standing.s, missFt: standing.missFt, rules: standing.rules } : { scores, missFt, rules };
  const told = V.result({ mode, scores: sent.scores, missFt: sent.missFt, course, shift: nine.shift, famous, rules: sent.rules });
  const like = famous ? null : golferFor(told.number, day, mode, sent.scores);
  // A friend's nine gets an answer, when the round is today's and counts. One famous putt is too short for one: the link may be the player's own.
  const answer = match && !famous && !note && !round.again ? answerTo(match, { mode, day: V.dayWords(day) }) : null;
  askRematch("");
  $("share").textContent = answer ? answer.button : standing ? `Share today's score: ${sum(sent.scores)}` : "Share my score";
  const top = standing || !round.rank || mixedDay(day) ? null : topShare(putts, round.rank.totals);
  // A friend's page rolls these by the rules of the day.
  const pulls = example || sent.rules.plays !== rulesFor(day).plays ? "" : pullsOf(standing ? standing.holes ?? [] : round.holes);
  const offer = {
    card: { mode, day: V.dayWords(day), course: famous?.course ?? course, scores: sent.scores, ...told, top, famous: nine.famous, greens: nine.holes, like: like?.name ?? null },
    text: shareText(mode, sent.scores, day, sent.missFt, course, nine.shift, like?.name ?? null, top, nine.famous, sent.rules) + pulls, // the link is its last line
    link: shareLink(mode, day, sent.scores) + pulls,
  };
  setShare(offer, answer && (answer.rematch ? () => startRematch(answer.rematch) : { card: { ...offer.card, won: answer.picture }, text: `${answer.text}\n${offer.link}`, link: offer.link }));
  setClip({ mode, nine, holes: example ? [] : standing ? standing.holes ?? [] : round.holes, rules: sent.rules, day: V.dayWords(day), tint, link: shareLink(mode, day, sent.scores) + pulls });
}

/** Off to the run that sets the number, as if the player had tapped Sudden Death in the row of games. */
function startRematch(words) {
  askRematch(words);
  $("onward").querySelector('[data-mode="sudden"]').click();
}

/** The result on screen arrives in beats. `landed` runs with the red tile. */
export function revealResult(round, landed) {
  const scores = round.holes.map((h) => h.n);
  reveal($("result"), { counter: $("total").querySelector("b"), sums: scores.map((_, i) => sum(scores.slice(0, i + 1))), landed });
}

export function drawStops(round, tint) {
  const box = $("stops");
  if (!box) return; // the share cards keep the score board and drop the rest
  const W = Math.round(box.clientWidth), H = Math.round(box.clientHeight);
  if (W && H) box.innerHTML = stopsPicture(round.holes, W, H, tint); // in a closed fold it has no size. play.js watches it open
}

/**
 * How the round did today, from the score service. `sent` is true once this browser has sent it a round, and `named` for a player in a group.
 * Good news gets a chip on the board. The numbers wait in the fold. Without an answer nothing shows.
 */
export function showField(round, { day, lengths, leaveOut, sent, named }) {
  const got = round.again ? null : round.rank, rank = mixedDay(day) ? null : got, scores = round.holes.map((h) => h.n), putts = sum(scores), one = scores.length === 1;
  const enough = Boolean(rank) && rank.rounds >= ENOUGH, share = enough ? rank.one_putts.map((n) => Math.min(100, Math.round(100 * n / rank.rounds))) : null;
  fill("rank-line", rank ? V.rankChip(putts, rank.totals) : "");
  fill("crowd", enough ? crowd(rank.totals, putts) : "");
  const line = !enough ? "" : one ? (scores[0] === 1 ? "" : `${share[0]} of 100 holed it in one today.`) : rankLine(putts, rank.totals)?.concat(".") ?? "";
  fill("rank-more", enough ? `${line || rarest(scores, rank.rounds, rank.one_putts, rank.totals)} ${V.roundsLine(rank.rounds)}` : "");
  fill("ones", enough && !one ? `<h3>One-putts today, of 100 players</h3><ol class="nine">${share.map((n, i) => `<li><b>${n}</b><span>${lengths[i]}<span class="sr-only"> feet</span><span aria-hidden="true">′</span></span></li>`).join("")}</ol>` : "");
  $("sent").hidden = !got && !leaveOut;
  $("stored").textContent = leaveOut ? (sent ? "We send no more rounds. The ones we have stay until you press Delete my scores." : "Your scores stay in this browser.") : `We keep your putts under a random id. ${named ? "Your group sees the name you gave it." : "No name."}`;
}

const dayOf = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;

/** When the games change: the time left over the next games, and under them what is on tomorrow. After a famous putt it is tomorrow's putt. Past midnight it opens the new one. */
export function tick({ calendar, rows, today, mode }) {
  const now = new Date(), next = dayEntry(calendar, dayOf(new Date(+today.slice(0, 4), today.slice(4, 6) - 1, +today.slice(6) + 1)));
  const putt = mode === "famous" ? rows.get(next?.famous) : null, open = dayOf(now) > today, { head, left } = comeBack({ entry: next, putt, now, open });
  fill("daily", open ? `${CLOCK}<a data-feature="new-course" href="./">A new course is open</a>` : `${CLOCK}<b>New course in ${V.keep(left)}</b><span>Updates daily</span>`);
  fill("tomorrow", `<h2>${head}</h2>${open ? `<a class="btn is-pink" href="./${putt ? "?m=famous" : ""}">Play it now</a>` : "<p>Opens at midnight</p>"}`);
}

// In the order they are offered. Each picture is drawn in the color of its button.
const draw = (path) => `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
const CLOCK = draw('<circle cx="24" cy="24" r="18"/><path d="M24 13v11l8 5"/>');
const MEDAL = draw('<path d="M16 4l8 14 8-14"/><circle cx="24" cy="31" r="12"/>');
const FLAG = draw('<path d="M19 38V7l17 8-17 8" fill="currentColor"/><ellipse cx="21" cy="40" rx="14" ry="4"/>');
/** The streak on the board, as in the trophy room and on the home page. */
const FLAME = '<svg viewBox="0 0 100 120" aria-hidden="true"><path d="M54 3C58 26 92 38 92 76A42 42 0 0 1 8 76C8 56 20 48 24 28C35 33 40 42 40 51C50 41 57 24 54 3Z" fill="#f6b3c6"/><path d="M52 36C55 51 79 58 79 82A29 29 0 0 1 21 82C21 69 29 63 32 51C38 55 41 60 42 66C49 59 53 48 52 36Z" fill="#fff"/></svg>';
const GAMES = {
  regular: { name: "Today's nine", href: "./", art: FLAG },
  famous: { name: "Famous putt", href: "?m=famous", art: draw('<path d="M24 5l5.7 12.2 13.3 1.7-9.8 9.2 2.5 13.2L24 34.8l-11.7 6.5 2.5-13.2L5 18.9l13.3-1.7z" fill="currentColor"/>') },
  major: { name: "The Major", href: "?m=major", art: draw('<path d="M14 7h20v11a10 10 0 0 1-20 0z" fill="currentColor"/><path d="M14 11H6c0 7 3 11 9 11M34 11h8c0 7-3 11-9 11M24 28v7M15 41h18M19 41c0-4 2-6 5-6s5 2 5 6"/>') },
  sudden: { name: "Sudden Death", href: "?m=sudden", art: draw('<path d="M27 4L10 27h12l-3 17 19-25H25z" fill="currentColor"/>') },
};
const TODAY = ["regular", "famous", "major"];

const PAST_DAYS = 2; // as far back as the browser keeps what was played

/** The newest nine of the last days with no score here, or null. It never counts, so it is for a player with no game left today. */
function catchUp(memory, calendar, today) {
  const day = Array.from({ length: PAST_DAYS }, (_, i) => dayOf(new Date(+today.slice(0, 4), today.slice(4, 6) - 1, +today.slice(6) - 1 - i))).find((d) => d >= calendar.days[0].date && memory.done(d, "regular") === null);
  return day ?? null;
}

/** What comes next: each of today's games that is open and has no score yet, then the prize, tomorrow's course and the streak.
 *  `news` is false while the service may still send older rounds, which could have earned a medal before. */
export function showNext({ memory, calendar, famous, rows, mode, day, today, example, news, round }) {
  const now = day === today && !example, { list, before } = memory;
  if (now) tick({ calendar, rows, today, mode });
  else fill("daily", "");
  const { streak } = stats(list, today, before);
  fill("streak", now && streak > 1 ? `${FLAME}<b>${streak}</b><span class="sr-only">${V.streakChip(streak)}</span>` : "");
  $("come-back").hidden = !now;

  const state = { list, before, calendar, famous, met: memory.met, sudden: memory.settings.sudden, today };
  const was = news && !round.again ? stateBefore(state, { d: day, m: mode }) : null;
  const { html, news: won, count } = now ? prizeOf({ state, was }) : { html: "", news: "" };
  fill("prize", html);
  fill("won", won && !$("duel-line").hidden ? `${MEDAL}<span aria-hidden="true">+${count}</span><span class="sr-only">${won}</span>` : won); // the line over the board has the words there
  const miss = now && mode === "regular" && !round.again ? newMissLine(list, today) : ""; // what the trophy room says of the last rounds, on the day it changes
  fill("new-miss", miss && `These days: <b>${miss}</b>`);

  const all = TODAY.filter((m) => m !== "famous" || rows.get(dayEntry(calendar, today)?.famous)), todo = all.filter((m) => memory.done(today, m) === null), majorOpen = memory.done(today, "regular") !== null;
  const left = todo.filter((m) => !(now && m === mode) && (m !== "major" || majorOpen)), next = now || left.length ? left : ["regular"]; // another day's result always has a way back
  const past = todo.length ? null : catchUp(memory, calendar, today), fresh = now && mode === "regular"; // today's nine has just opened The Major
  const link = ({ name, href, art }, m, tag = "") => `<a href="${href}" data-feature="play-next"${m ? ` data-mode="${m}"` : ""}>${tag}${art}<b>${name}</b></a>`;
  const links = next.map((m) => link(GAMES[m], now ? m : "", fresh && m === "major" ? "<i>New</i>" : ""));
  if (past) links.push(link({ name: V.pastNine(past, today), href: `?d=${past}`, art: FLAG }));
  if (now) links.push(link(GAMES.sudden, "sudden"));
  const pips = now ? `<p class="pips"><span class="sr-only">${V.dayLine(all.length - todo.length, all.length)}</span>${all.map((m) => `<i${todo.includes(m) ? "" : ' class="is-done"'}></i>`).join("")}</p>` : "";
  fill("onward", `<div class="head"><h2>${now && !todo.length ? V.allDone(all.length, sum(all.map((m) => memory.done(today, m)))) : "Play next"}</h2>${pips}</div>${links.join("")}`);
  $("other-day").classList.toggle("is-spare", Boolean(past)); // the button above goes there
  $("again").hidden = example;
  $("again").textContent = mode === "famous" ? "Replay it, for fun" : "Replay these, for fun";
}
