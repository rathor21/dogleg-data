// The player against everyone today, and against a friend. Also the time to the next nine. No page access.
// Both drawings bring their own white card, so they sit on the green band or on white. They need record.css.

const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const count = (n, word) => `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;
const SLOTS = 19; // bars that fit a phone. 9 to 27 putts covers all but a few rounds, and the last bar holds the rest

// ---------------------------------------------------------------- you vs. everyone

/** Everyone's putts today as bars, the player's red and named. `totals` maps a total to its rounds, the player's among them. "" when there is nothing to draw. */
export function crowd(totals, putts) {
  const given = Object.entries(totals ?? {}).map(([t, c]) => [Number(t), c]).filter(([t, c]) => Number.isInteger(t) && t > 0 && Number.isInteger(c) && c > 0);
  if (!given.length || !Number.isInteger(putts) || putts < 1) return "";
  const seen = [putts, ...given.map(([t]) => t)], lo = Math.max(1, Math.min(Math.min(...seen), Math.max(...seen) - 6)), hi = Math.max(lo + 6, Math.min(Math.max(...seen), lo + SLOTS - 1)), rest = Math.max(...seen) > hi;
  const slot = (t) => Math.min(t, hi) - lo, bars = Array(hi - lo + 1).fill(0), mine = slot(putts);
  for (const [t, c] of given) bars[slot(t)] += c;
  const top = Math.max(...bars), every = bars.length > 10 ? 2 : 1, end = bars.length - 1, name = (i) => `${lo + i}${rest && i === end ? "+" : ""}`, said = (i) => `${name(i)} ${lo + i === 1 ? "putt" : "putts"}`;
  // Every other number shows on a wide row, counted from the player's own, which always shows. "27+" pushes out its neighbor.
  const shows = (i) => i === mine || (rest && i === end && mine !== end - 1) || ((i - mine) % every === 0 && !(rest && i === end - 1));
  const same = given.find(([t]) => t === putts)?.[1] ?? 0;
  const line = same > 1 ? `You and ${count(same - 1, "other")} took ${count(putts, "putt")}.` : `You are the only one with ${count(putts, "putt")}.`;
  const bar = (n, i) => `<li class="${i === mine ? "is-you" : ""}"><span class="sr-only">${said(i)}: ${count(n, "round")}${i === mine ? ", yours among them" : ""}</span>` +
    `<span class="crowd-bar" aria-hidden="true">${i === mine ? `<b class="${i < 2 ? "is-start" : i > end - 2 ? "is-end" : ""}">You, ${putts}</b>` : ""}<i style="height:${n ? Math.max(1.5, 100 * n / top).toFixed(1) : 0}%"></i><span class="crowd-tip${i < 4 ? " is-start" : i > end - 4 ? " is-end" : ""}">${said(i)}: ${count(n, "round")}</span></span>` +
    `<span class="crowd-putts" aria-hidden="true">${shows(i) ? name(i) : ""}</span></li>`;
  return `<section class="crowd"><h3>Everyone's putts today</h3><p>${line}</p><ol style="--n:${bars.length}">${bars.map(bar).join("")}</ol><p class="crowd-unit" aria-hidden="true">Putts. A taller bar is more players.</p></section>`;
}

const TH = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th"];
const FIRST = 50; // rounds before a share of the day's players means something, as in rankLine()

/** For a player with no rank to show: the green they one-putted that the fewest others did. With no one-putt, the field's average,
 *  in putts when the day's `totals` are given and in one-putts when not. "" under 50 rounds. */
export function rarest(scores, rounds, one_putts, totals = null) {
  if (!Number.isInteger(rounds) || rounds < FIRST || !readCard(scores) || !Array.isArray(one_putts) || one_putts.length !== scores.length || !one_putts.every(Number.isInteger)) return "";
  const mine = scores.flatMap((n, i) => (n === 1 ? [i] : []));
  if (mine.length) {
    const hole = mine.reduce((a, b) => (one_putts[b] < one_putts[a] ? b : a)), share = Math.min(100, Math.max(1, Math.floor(100 * one_putts[hole] / rounds + 0.5)));
    return `You ${scores.length === 1 ? "holed it in one" : `one-putted the ${TH[hole]}`}. ${share <= 25 ? "Only " : ""}${share} of 100 did.`;
  }
  const field = Object.entries(totals ?? {}), n = sum(field.map(([, c]) => c));
  if (n) return `Today's average: ${(sum(field.map(([t, c]) => t * c)) / n).toFixed(1)} putts.`;
  return `The average player one-putted ${(sum(one_putts) / rounds).toFixed(1)} greens today.`;
}

// ---------------------------------------------------------------- a friend's link

/** A card from the address or from a round, as putts on each hole: nine, or one for a famous putt. Null when it is neither. */
export function readCard(card) {
  const s = typeof card === "string" ? (/^[1-9]+$/.test(card) ? [...card].map(Number) : []) : Array.isArray(card) ? card : [];
  return (s.length === 9 || s.length === 1) && s.every((n) => Number.isInteger(n) && n >= 1 && n <= 9) ? s : null;
}

/** The line before play, for a friend's digits. "" when the digits are bad. */
export function duelIntro(digits) {
  const s = readCard(digits);
  if (!s) return "";
  const putts = sum(s);
  if (putts === s.length) return s.length === 1 ? "A friend holed this in one. Match that." : `A friend took ${putts} putts here, one on every hole. Match that.`;
  return `A friend took ${putts} putts here. Beat that.`;
}

/** Two cards from the same day, hole by hole. Fewer putts wins, and level totals are a tie however the holes fell. Null when the cards do not match up. */
export function duel(mine, theirs) {
  const a = readCard(mine), b = readCard(theirs);
  if (!a || !b || a.length !== b.length) return null;
  const [you, friend] = [sum(a), sum(b)], by = Math.abs(you - friend), winner = you < friend ? "you" : you > friend ? "friend" : "tie";
  const won = a.filter((n, i) => n < b[i]).length, lost = a.filter((n, i) => n > b[i]).length, even = a.length - won - lost;
  const line = winner === "tie" ? `All square at ${count(you, "putt")}` : `${winner === "you" ? "You won" : "Your friend won"} by ${count(by, "putt")}`;
  return { winner, by, you, friend, won, lost, even, line, html: duelHtml({ a, b, you, friend, won, lost, even, line, winner }) };
}

function duelHtml({ a, b, you, friend, won, lost, even, line, winner }) {
  if (a.length === 1) return `<section class="duel"><h3>${line}</h3>${winner === "tie" ? "" : `<p>You took ${you}. Your friend took ${friend}.</p>`}</section>`;
  const row = (name, kind, s, other, total) => `<tr class="${kind}"><th scope="row">${name}</th>${s.map((n, i) => `<td${n < other[i] ? ' class="is-won"' : ""}>${n}${n < other[i] ? '<span class="sr-only">, won the hole</span>' : ""}</td>`).join("")}<td class="duel-total">${total}</td></tr>`;
  return `<section class="duel"><h3>${line}</h3><table><caption class="sr-only">Putts on each hole, you and your friend</caption><thead><tr><th scope="col">Hole</th>${a.map((_, i) => `<th scope="col">${i + 1}</th>`).join("")}<th scope="col">All</th></tr></thead>` +
    `<tbody>${row("You", "is-you", a, b, you)}${row("Friend", "is-friend", b, a, friend)}</tbody></table><p>A filled square won the hole. You won ${won}, your friend won ${lost}, and ${even} ${even === 1 ? "was" : "were"} even.</p></section>`;
}

// ---------------------------------------------------------------- the next nine

/** Time from `now` to local midnight: "7 h 42 min". Minutes round up, so it never says 0. A day that changes the clocks is 23 or 25 hours long. */
export function nextIn(now) {
  const left = Math.max(1, Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 6e4));
  const h = Math.floor(left / 60), min = left % 60;
  return [h ? `${h} h` : "", min ? `${min} min` : ""].filter(Boolean).join(" ");
}

/** The words of the card that brings a player back: a promise, what is on tomorrow and the time left. `entry` is tomorrow's from the calendar, `place` its row in places.js.
 *  `putt` is tomorrow's famous putt, after a famous putt. `open` is true once midnight has passed. */
export function comeBack({ entry, place, putt = null, now, open = false }) {
  if (open) return { head: putt ? "The new putt is open" : "The new course is open" };
  const course = entry?.course, left = nextIn(now);
  if (putt) return { head: "A new putt every day", what: `Tomorrow: ${putt.player}, ${putt.year} ${putt.event}`, where: `And a new nine ${course ? `at ${course}` : "from nine courses"}.`, left };
  return { head: "A new course every day", what: entry ? `Tomorrow: ${course ?? "nine greens from nine courses"}` : "", where: (course && place?.city) || "", left };
}
