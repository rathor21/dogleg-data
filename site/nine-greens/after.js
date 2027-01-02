// The screen after a round: the red tile, the golfer, the numbers, sharing, and how the round did against a friend and against everyone.
import { RULES, dayEntry, rankLine, rulesFor, shareLink, shareText, topShare } from "./greens.js";
import { setClip } from "./clip.js";
import { stopsPicture } from "./maps.js";
import { likeLine, matchLine, playedLike } from "./people.js";
import { PLACES } from "./places.js";
import { TINTS, badges, missFeet, newBadges, nextColorLine, stats, streakLine } from "./record.js";
import { setShare } from "./share.js";
import { crowd, duel, comeBack, rarest } from "./versus.js";
import { pullsOf } from "./theirs.js";
import * as V from "./view.js";

const $ = (id) => document.getElementById(id);
const ENOUGH = 50; // rounds before the day's numbers say something
/** The first day of easier putts: some of its scores come from the old ones, so the page compares nobody. */
const mixedDay = (day) => RULES.some((r) => r.key > 1 && r.key === r.plays && r.from === day);
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const fill = (id, html) => {
  $(id).innerHTML = html;
  $(id).hidden = !html;
};

/** The golfer for a level on a day. The scores are in the seed, so the same round names the same golfer. */
const golferFor = (number, day, mode, scores) => playedLike(number, `${day}${mode}${scores.join("")}`);

/**
 * The part that stands as soon as the last putt drops.
 * round: the finished round. nine: what loadGame gave. standing: the entry that counts when this round does not, else null, with its `holes` when this browser has them. friend: a friend's card or "".
 * rules: the row of RULES the round was played by. A standing entry comes with its own.
 */
export function showResult({ mode, day, course, nine, round, example, standing, note, friend, tint, rules }) {
  const scores = round.holes.map((h) => h.n), famous = mode === "famous" ? nine.famous : null, left = missFeet(round.holes, rules), missFt = example ? null : left;
  const r = V.result({ mode, scores, missFt, course, shift: nine.shift, famous, rules });
  $("level").textContent = r.tile;
  $("level").classList.toggle("is-long", r.tile.length > 3);
  fill("unit", famous ? r.line.replace(famous.player, '<span class="nw">$&</span>').replace(/took \d+\.$/, '<span class="nw">$&</span>') : V.keep(r.line));
  fill("nickname", r.name.toLowerCase() === r.tile.toLowerCase() ? "" : r.name); // "Scratch" on the tile says it, so the tagline takes the big type
  fill("tagline", r.tagline);
  if (famous) {
    fill("like-name", `${famous.player}, ${famous.year} ${famous.event}`);
    fill("like-how", famous.story);
  } else {
    const person = golferFor(r.number, day, mode, scores);
    fill("like-name", likeLine(person));
    fill("like-how", `${person.known_for ? `<b>${person.known_for}.</b> ` : ""}${matchLine(person)}`);
  }
  $("facts").innerHTML = famous ? V.famousFacts(famous) : V.facts({ ...r, left });
  fill("adds-up", famous ? "" : V.addsUp(mode, sum(scores), left, rules));
  fill("misses", famous ? "" : V.missLine(round.holes));
  fill("counted", V.keep(note));
  const match = friend && duel(standing?.s ?? scores, friend); // the round that counts meets the friend's
  fill("duel-line", match ? `${match.line}.` : "");
  fill("duel", match?.html ?? "");
  $("stops-box").hidden = Boolean(famous);
  drawStops(round, tint);
  // A round that does not count never goes out as today's score.
  const sent = standing ? { scores: standing.s, missFt: standing.missFt, rules: standing.rules } : { scores, missFt, rules };
  const told = V.result({ mode, scores: sent.scores, missFt: sent.missFt, course, shift: nine.shift, famous, rules: sent.rules });
  const person = famous ? null : golferFor(told.number, day, mode, sent.scores);
  $("share").textContent = standing ? `Share today's score: ${sum(sent.scores)}` : "Share my score";
  const top = standing || !round.rank || mixedDay(day) ? null : topShare(sum(scores), round.rank.totals);
  // A friend's page rolls these by the rules of the day.
  const pulls = example || sent.rules.plays !== rulesFor(day).plays ? "" : pullsOf(standing ? standing.holes ?? [] : round.holes);
  setShare({
    card: { mode, day: V.dayWords(day), course: famous?.course ?? course, scores: sent.scores, ...told, top, famous: nine.famous, greens: nine.holes },
    text: shareText(mode, sent.scores, day, sent.missFt, course, nine.shift, person?.name ?? null, top, nine.famous, sent.rules) + pulls, // the link is its last line
    link: shareLink(mode, day, sent.scores) + pulls,
  });
  setClip({ mode, nine, holes: example ? [] : standing ? standing.holes ?? [] : round.holes, rules: sent.rules, day: V.dayWords(day), tint, link: shareLink(mode, day, sent.scores) + pulls });
}

export function drawStops(round, tint) {
  const box = $("stops");
  if (!box) return; // the share cards keep the score board and drop the rest
  const W = Math.round(box.clientWidth), H = Math.round(box.clientHeight);
  if (W && H) box.innerHTML = stopsPicture(round.holes, W, H, tint);
}

/**
 * How the round did today, from the score service. `sent` is true once this browser has sent it a round, and `named` for a player in a group. While the answer is on its way its line keeps its place. Without an answer nothing shows.
 * Returns how many of 100 one-putted each hole, for the card, or null.
 */
export function showField(round, { day, waiting, leaveOut, sent, named }) {
  const mixed = mixedDay(day), got = round.again ? null : round.rank, rank = mixed ? null : got, scores = round.holes.map((h) => h.n), putts = sum(scores), enough = Boolean(rank) && rank.rounds >= ENOUGH;
  const one = scores.length === 1, share = enough ? rank.one_putts.map((n) => Math.min(100, Math.round(100 * n / rank.rounds))) : null;
  let line = "";
  if (rank && !enough) line = rankLine(putts, rank.totals);
  else if (enough && one) line = scores[0] === 1 ? rarest(scores, rank.rounds, rank.one_putts, rank.totals) : `${share[0]} of 100 holed it in one today.`;
  else if (enough) line = rankLine(putts, rank.totals)?.concat(".") ?? rarest(scores, rank.rounds, rank.one_putts, rank.totals);
  fill("rank-line", line);
  $("rank-line").classList.toggle("is-waiting", waiting && !mixed && !line);
  if (waiting && !mixed && !line) $("rank-line").hidden = false;
  fill("crowd", enough ? crowd(rank.totals, putts) : "");
  fill("rank-more", enough ? `${V.roundsLine(rank.rounds)}${one ? "" : ` ${V.ONES_NOTE}`}` : "");
  $("sent").hidden = !got && !leaveOut;
  $("stored").textContent = leaveOut ? (sent ? "We send no more rounds. The ones we have stay until you press Delete my scores." : "Your scores stay in this browser.") : `We keep your putts under a random id. ${named ? "Your group sees the name you gave it." : "No name."}`;
  return one ? null : share;
}

const dayOf = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;

/** The card that says to come back: a new course every day, tomorrow's and the time left. After a famous putt it is tomorrow's putt. Past midnight it opens the new one. */
export function tick({ calendar, rows, today, mode }) {
  const now = new Date(), next = dayEntry(calendar, dayOf(new Date(+today.slice(0, 4), today.slice(4, 6) - 1, +today.slice(6) + 1)));
  const putt = mode === "famous" ? rows.get(next?.famous) : null, open = dayOf(now) > today, { head, what, where, left } = comeBack({ entry: next, place: PLACES[next?.course], putt, now, open });
  const html = `<h2>${head}</h2>` + (open ? `<a class="btn is-pink" href="./${putt ? "?m=famous" : ""}">Play it now</a>`
    : `<p>${what ? `<b>${what}</b>` : ""}${where ? `<span>${where}</span>` : ""}</p><p class="opens"><b class="tile">${left}</b><span>until it opens</span></p>`);
  if (html !== $("tomorrow").innerHTML) $("tomorrow").innerHTML = html; // the same button keeps the keyboard's place
}

// In the order they are offered.
const GAMES = { regular: ["Today's nine", "./"], famous: ["Famous putt", "?m=famous"], major: ["The Major", "?m=major"] };

const PAST_DAYS = 2; // as far back as the browser keeps what was played

/** The newest nine of the last days with no score here, or null. It never counts, so it is for a player with no game left today. */
function catchUp(memory, calendar, today) {
  const day = Array.from({ length: PAST_DAYS }, (_, i) => dayOf(new Date(+today.slice(0, 4), today.slice(4, 6) - 1, +today.slice(6) - 1 - i))).find((d) => d >= calendar.days[0].date && memory.done(d, "regular") === null);
  return day && { day, course: dayEntry(calendar, day)?.course ?? "Nine courses" };
}

/** What comes next: each of today's games that is open and has no score yet, then a replay, tomorrow's course, the streak and what the round opened.
 *  `best` is true for the fewest putts so far. `news` is false while the service may still send older rounds, which could have earned the badges before. */
export function showNext({ memory, calendar, rows, mode, day, today, example, news, best }) {
  const now = day === today && !example, { list, before } = memory;
  if (now) tick({ calendar, rows, today, mode });
  $("tomorrow").hidden = !now;
  fill("streak", now ? V.keep(streakLine(list, today, before)) : "");
  fill("next-color", now ? V.keep(nextColorLine(list, today, before)) : "");
  const [had, has] = [list.filter((e) => e.d !== day || e.m !== mode), list].map((l) => ({ badges: badges(l, { calendar, before }), days: stats(l, today, before).longest }));
  const tint = TINTS.findLast((t) => t.days > had.days && t.days <= has.days), won = newBadges(had.badges, has.badges);
  fill("opened", news && now ? [best ? V.BEST : "", won.length ? V.badgeLine(won) : "", tint ? V.unlockLine(tint) : ""].filter(Boolean).map((l) => `<span>${l}</span>`).join("") : "");
  const entry = dayEntry(calendar, today), putt = rows.get(entry?.famous), open = { regular: true, famous: Boolean(putt), major: memory.done(today, "regular") !== null };
  const about = { regular: entry?.course ?? "Nine greens, nine courses", famous: putt && V.keep(V.puttLine(putt)), major: "Faster greens" };
  const left = Object.keys(GAMES).filter((m) => !(now && m === mode) && open[m] && memory.done(today, m) === null), next = now || left.length ? left : ["regular"]; // another day's result always has a way back
  const all = Object.keys(GAMES).filter((m) => m !== "famous" || putt), todo = all.filter((m) => memory.done(today, m) === null), past = todo.length ? null : catchUp(memory, calendar, today);
  const links = next.map((m) => `<a href="${GAMES[m][1]}"${now ? ` data-mode="${m}"` : ""}><b>${GAMES[m][0]}</b><span>${about[m]}</span></a>`);
  if (past) links.push(`<a href="?d=${past.day}"><b>${V.pastNine(past.day, today)}</b><span>${past.course}, for fun</span></a>`);
  if (now) links.push('<a href="?m=sudden" data-mode="sudden"><b>Sudden Death</b><span>As often as you like</span></a>'); // the heading counts the games of the day, and this one has no day
  const line = now ? V.keep(V.dayLine({ left: todo.length, of: all.length, opened: mode === "regular" && todo.includes("major"), locked: todo.includes("major") && !open.major, putts: sum(all.map((m) => memory.done(today, m) ?? 0)) })) : "";
  const pips = now ? `<span class="pips" aria-hidden="true">${all.map((m) => `<i${todo.includes(m) ? "" : ' class="is-done"'}></i>`).join("")}</span>` : "";
  const html = (now && todo.length ? `<h2>${V.moreGames(todo.length)}</h2>` : "") + (line && `<p>${pips}<span>${line}</span></p>`) + links.join("");
  $("other-day").classList.toggle("is-spare", Boolean(past)); // the button above goes there
  if (html !== $("onward").innerHTML) fill("onward", html); // the same buttons keep the keyboard's place
  $("again").hidden = example;
  $("again").textContent = mode === "famous" ? "Replay it, for fun" : "Replay these, for fun";
}
