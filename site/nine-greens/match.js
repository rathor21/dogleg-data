// A match: one putt each from the same spot, closest wins the hole. Five holes, then one more at a time until somebody wins.
// Which putts a match has, who won what, whose turn it is, and the words. No page access. A strike may come from a thumb on this phone or from
// anywhere else: the state is worked out from the strikes alone, so a page can be rebuilt from nothing.
import { FT, dotSpeed, roll } from "./greens.js";
import { trackOf } from "./beside.js";
import { deal } from "./sudden.js";
import { unpack } from "./theirs.js";
import { away } from "./view.js";

const FIVE = [6, 10, 15, 20, 30], EXTRA_FT = 20;
export const HOLES = FIVE.length, MOST_HOLES = 30; // a match still level after 30 ends level
/** Feet of each putt, the extra holes too. */
export const LENGTHS = Object.freeze(Array.from({ length: MOST_HOLES }, (_, h) => FIVE[h] ?? EXTRA_FT));
export const MOST_HERE = 4; // players with one phone
const LINK = "https://doglegdata.com/nine-greens/?m=match";

/** A player is a ball color with its name and its letter, so color never stands alone. By seat. */
export const PLAYERS = Object.freeze([
  { name: "Red", ball: "#e5303a", ink: "#fff" }, { name: "Blue", ball: "#2f86e5", ink: "#fff" }, { name: "Yellow", ball: "#ffe14d", ink: "#141414" }, { name: "White", ball: "#ffffff", ink: "#141414" },
  { name: "Orange", ball: "#f59331", ink: "#141414" }, { name: "Pink", ball: "#f6b3c6", ink: "#141414" }, { name: "Lilac", ball: "#b79bea", ink: "#141414" }, { name: "Gray", ball: "#9aa5ae", ink: "#141414" },
].map((p) => Object.freeze({ ...p, letter: p.name[0] })));
const nameOf = (seat) => PLAYERS[seat].name;

/** The putts of a match, the same for a seed in every browser. */
export const dealMatch = (holes, seed) => deal(holes, seed, LENGTHS);

/** A strike as theirs.js packs it, rolled from its spot: { p, r, path, track, at, holed, left }, or null for one no hand can hit. `left` is meters from the cup, and `track` the path as beside.js draws it. */
export function rolled(p, { hole, ball, cup }, { stimp, cup: wide }) {
  const aim = unpack(p, ball, cup);
  if (!aim) return null;
  const v = dotSpeed(aim.m / FT, stimp), r = roll(hole, ball, [v * Math.cos(aim.a), v * Math.sin(aim.a)], cup, stimp, wide);
  const path = r.path.map((q) => [q[1], q[2]]);
  return { p, r, path, track: trackOf(path, hole), at: r.end, holed: r.holed, left: r.holed ? 0 : Math.hypot(r.end[0] - cup[0], r.end[1] - cup[1]) };
}

// ---------------------------------------------------------------- who won what

/** In whole inches, as the page says them: two balls that read the same are level. */
const inches = (putt) => (putt.holed ? -1 : Math.round(putt.left / (FT / 12)));

/** The seats that win a hole: everyone holed, else everyone nearest. A seat with null skipped the hole and wins nothing. */
export function winners(putts) {
  const struck = [...putts].filter(([, putt]) => putt), best = Math.min(...struck.map(([, putt]) => inches(putt)));
  return struck.filter(([, putt]) => inches(putt) === best).map(([seat]) => seat);
}

/**
 * The match `no` (from 0) of these seats. take() books a strike, and everything else follows from what was taken.
 * state() gives { h, over, playing, missing, points, rows, top }: the hole in play, who putts on it, who has not yet, points by seat,
 * { playing, putts, won } for each hole that is over, and the seats in front.
 */
export function createMatch({ seats, no = 0 }) {
  const holes = [];
  return {
    seats, no,
    /** The first strike of a seat on a hole stands. `putt` is what rolled() gave, or null for a seat that was skipped. */
    take(seat, h, putt) {
      const row = (holes[h] ??= new Map());
      if (!seats.includes(seat) || h >= MOST_HOLES || row.has(seat)) return false;
      row.set(seat, putt);
      return true;
    },
    /** What a seat did on a hole: a putt, null for skipped, or undefined. */
    at: (seat, h) => holes[h]?.get(seat),
    state() {
      const points = new Map(seats.map((s) => [s, 0])), rows = [];
      let playing = seats, top = seats;
      for (let h = 0; ; h++) {
        const row = holes[h] ?? new Map(), missing = playing.filter((s) => !row.has(s));
        if (missing.length) return { h, over: false, playing, missing, points, rows, top };
        const putts = new Map(playing.map((s) => [s, row.get(s)])), won = winners(putts);
        for (const s of won) points.set(s, points.get(s) + 1);
        rows.push({ playing, putts, won });
        const most = Math.max(...points.values());
        top = seats.filter((s) => points.get(s) === most);
        if (h + 1 >= HOLES && (top.length === 1 || h + 1 === MOST_HOLES)) return { h, over: true, playing, missing, points, rows, top };
        playing = h + 1 < HOLES ? seats : top; // extra holes are for the seats in front
      }
    },
    /** With one phone: the seat whose turn it is. Who putts first moves on by one each hole and each match, since the last to putt has seen the others. */
    turn() {
      const { h, missing } = this.state(), n = seats.length, first = (h + no) % n;
      return [...seats.slice(first), ...seats.slice(0, first)].find((s) => missing.includes(s)) ?? null;
    },
  };
}

// ---------------------------------------------------------------- the words

export const turnOf = (seat) => `${nameOf(seat)}'s turn`;

/** The line of help in a live match: what the others are up to, and never how their putts went. `struck` and `waits` are seats. */
export function liveLine({ struck, waits, mine }) {
  if (mine) return waits.length ? `${names(waits.map(nameOf))} ${waits.length > 1 ? "are" : "is"} lining up.` : "";
  return struck.length ? `${names(struck.map(nameOf))} ${struck.length > 1 ? "have" : "has"} putted.` : "Closest wins.";
}

/** What a player has to beat, from the putts in so far. It says how close and never on which side, so it gives no read away. */
export function toBeat(putts) {
  const best = putts.filter(Boolean).sort((a, b) => inches(a) - inches(b))[0];
  return !best ? "Closest wins." : best.holed ? "Hole it to tie." : inches(best) === 0 ? "Hole it to win." : `Beat ${away(best.left)}.`;
}

/** "Red", "Red and Blue", "Red, Blue and White". */
export const names = (list) => (list.length < 3 ? list.join(" and ") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`);

const far = (putt) => (putt.holed ? "In the hole." : inches(putt) ? `${away(putt.left)} away.` : "On the lip.");

/** What goes up when one ball stops, before the hole is settled: how close, and no word on who wins. `close` is what closeCall() gave. */
export const puttCall = (putt, close) => (putt.holed ? { text: "In!", sub: "", tier: 2 } : { text: inches(putt) ? away(putt.left) : "On the lip", sub: close === "lip" ? "Lipped out!" : close === "near" ? "So close!" : "", tier: 0 });

/** The winner's moment: { text, sub, tier }, as V.call gives one. `me` is the seat of this screen in a live match, or null with one phone. */
export function holeCall({ putts, won, playing }, me = null) {
  if (!won.length) return { text: "No putts", sub: "", tier: 0 };
  const putt = putts.get(won[0]), sub = far(putt);
  if (won.length > 1) return { text: won.length === playing.length ? "Level" : `${names(won.map(nameOf))} win`, sub, tier: putt.holed ? 1 : 0 };
  return { text: won[0] === me ? "Your hole!" : `${nameOf(won[0])} wins it`, sub, tier: me !== null && won[0] !== me ? 0 : putt.holed ? 3 : 2 };
}

const scoreOf = (points, seats) => seats.map((s) => points.get(s)).sort((a, b) => b - a).join("-");

/** The heading of the end: "Blue wins 3-2", or in a live match "You beat Blue 3-2". */
export function endLine({ points, top }, seats, me = null) {
  const score = scoreOf(points, seats);
  if (top.length > 1) return `All level, ${score}`;
  if (me === null) return `${nameOf(top[0])} wins ${score}`;
  if (seats.length > 2) return `${top[0] === me ? "You win" : `${nameOf(top[0])} wins`} ${score}`;
  return top[0] === me ? `You beat ${nameOf(seats.find((s) => s !== me))} ${score}` : `${nameOf(top[0])} beat you ${score}`;
}

/**
 * One thing somebody who lost did better than the winner, or "": the longest putt holed, else the closest one, else the last hole they won.
 * In a live match it is about the player of this screen, `me`, and only when they lost.
 */
export function consolation({ rows, top }, seats, me = null) {
  const lost = seats.filter((s) => !top.includes(s) && (me === null || s === me)), all = rows.flatMap((r, h) => [...r.putts].filter(([, putt]) => putt).map(([seat, putt]) => ({ seat, putt, ft: LENGTHS[h] })));
  if (top.length > 1 || !lost.length) return "";
  const who = (seat) => (me === null ? nameOf(seat) : "You"), alone = (best) => best.length && best.every((b) => b.seat === best[0].seat) && lost.includes(best[0].seat);
  const holed = all.filter((a) => a.putt.holed), longest = Math.max(...holed.map((a) => a.ft)), far = holed.filter((a) => a.ft === longest);
  if (alone(far)) return `${who(far[0].seat)} holed the longest one, ${longest} feet.`;
  const least = Math.min(...all.map((a) => inches(a.putt))), close = all.filter((a) => inches(a.putt) === least);
  if (!holed.length && alone(close)) return `${who(close[0].seat)} had the closest putt.`;
  const h = rows.findLastIndex((r) => r.won.length === 1 && lost.includes(r.won[0]));
  return h < 0 ? "" : `${who(rows[h].won[0])} won hole ${h + 1}.`;
}

/** One line to send, and the game's address. */
export function shareText(state, seats) {
  const score = scoreOf(state.points, seats), [first] = state.top, rest = seats.filter((s) => s !== first).map(nameOf);
  return `${state.top.length > 1 ? `We finished level, ${score}` : `${nameOf(first)} beat ${names(rest)} ${score}`} on Nine Greens. One putt each, closest wins.\n${LINK}`;
}

/** What a tile of the board says: how close, short enough for a phone. */
export const closeness = (putt) => (!putt ? "–" : putt.holed ? "In" : inches(putt) < 24 ? `${inches(putt)}"` : `${Math.round(inches(putt) / 12)}'`);
