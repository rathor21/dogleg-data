// Sudden Death: hole a putt and the next one is a foot longer, miss and the run is over. The first run of a day is the same for everybody.
// Which putts a run has, what real golfers would hole from the same lengths, the link that dares a friend, and the words. No page access. play.js runs it and run.js shows how it ended.
import { rematch } from "./answer.js";
import { FT, beatLink, dayName, dayNumber, onePuttPct } from "./greens.js";
import { readPulls } from "./theirs.js";

export const FIRST_FT = 3, LAST_FT = 30;
/** Feet of each putt. Holing the last one ends the run, and nobody is expected to. */
export const LADDER = Object.freeze(Array.from({ length: LAST_FT - FIRST_FT + 1 }, (_, k) => FIRST_FT + k));
export const MOST_SEED = 999999;

/** mulberry32: the same seed deals the same run in every browser. */
function dice(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const newSeed = (random = Math.random) => 1 + Math.floor(random() * MOST_SEED);

// ---------------------------------------------------------------- today's run

/** What deals the first run of a day, in every browser. */
export const daySeed = (day) => newSeed(dice(dayNumber(day)));

/** Whether today's run still waits. `kept` is memory.js's { d, made, out }, the first run of the latest day it was played, or null. One kept for a later day means the clock went back, and that day's first try stands. */
export const waits = (kept, today) => !kept || kept.d < today || (kept.d === today && !kept.out);

/**
 * The run that opens: { d, seed, made, daily }, from the greens of `d`, with `made` putts in already. A friend's comes first, then today's while it waits,
 * then any. A friend's link to today's run is today's run: on any other terms it would be free practice on the same putts.
 * The run that sets the number of a rematch is a dare too, so it leaves today's waiting.
 */
export function nextRun({ dare, kept, today }) {
  const first = daySeed(today), daily = waits(kept, today) && !rematch() && (!dare || (dare.d === today && dare.seed === first));
  return { d: dare?.d ?? today, seed: dare?.seed ?? (daily ? first : newSeed()), made: daily && kept?.d === today ? kept.made : 0, daily };
}

// ---------------------------------------------------------------- the putts

/** The course files a run is dealt from: both nines of the day. */
export const ninesOf = (entry) => [...new Set([entry.regular, entry.major])];

/**
 * The putts of a run: [{ hole, ball, cup }], one for each of `lengths` in feet. Every green has two putts of its own, the regular one and The Major's.
 * A run takes one that is long enough and moves the ball up along its line, so the ball is on the green and a putt goes in.
 * No green comes twice in a row.
 */
export function deal(holes, seed, lengths = LADDER) {
  const random = dice(seed), lines = holes.flatMap((hole) => ["regular", "major"].map((mode) => {
    const { ball, hole: cup } = hole.putts[mode];
    return { hole, ball, cup, m: Math.hypot(ball[0] - cup[0], ball[1] - cup[1]) };
  }));
  let last = null;
  return lengths.map((ft) => {
    const long = lines.filter((l) => l.m >= (ft - 0.1) * FT && l.hole !== last), { hole, ball, cup, m } = long[Math.floor(random() * long.length)], part = ft * FT / m;
    last = hole;
    return { hole, cup, ball: [cup[0] + (ball[0] - cup[0]) * part, cup[1] + (ball[1] - cup[1]) * part] };
  });
}

/** How many of these putts in a row a real golfer holes on average: the chance to reach each one, added up. `who` is "tour" or a handicap. An estimate. */
export function inARow(who) {
  let reach = 1, total = 0;
  for (const ft of LADDER) total += reach *= onePuttPct(ft, who) / 100;
  return total;
}

// ---------------------------------------------------------------- a dare

/** The run in a friend's link, { d, seed, made }, or null. With `pull`, the putt they missed as theirs.js packs it, when the link has one. A friend to the east may be a day ahead. Nothing typed into the address leaves here: each value is a number in range or a day of ours. */
export function readDare(search, launch, today) {
  const q = new URLSearchParams(search), number = (k, most) => (/^\d{1,6}$/.test(q.get(k) ?? "") && +q.get(k) >= 1 && +q.get(k) <= most ? +q.get(k) : null);
  const n = dayNumber(q.get("d") ?? ""), d = n === null ? "" : dayName(n), seed = number("s", MOST_SEED), made = number("b", LADDER.length), pull = readPulls(search, 1);
  return q.get("m") === "sudden" && d >= launch && n <= dayNumber(today) + 1 && seed && made ? { d, seed, made, ...(pull && { pull }) } : null;
}

export const dareLink = ({ d, seed, made, pull = "" }) => `${beatLink("sudden", made)}?m=sudden${made ? `&d=${d}&s=${seed}&b=${made}${pull && `&p=${pull}`}` : ""}`;

/** What the button shares. A run of none dares nobody, so its link only opens the game, and there today's run waits for a friend as well. */
export function dareText(run) {
  const { made, daily } = run, pro = inARow("tour");
  if (daily) return `Today's Sudden Death: ${made ? inRow(made) : `I missed the first one, from ${FIRST_FT} feet`}.\nSame putts for everyone. Your turn:\n${dareLink(run)}`;
  const line = made > pro ? PRO : "Each putt is a foot longer. Miss and you're out.";
  return `Sudden Death on Nine Greens: ${made ? `I holed ${made} in a row` : "I missed the first one, from 3 feet"}.\n${line}\n${made ? "Same putts, your turn:" : "Your turn:"}\n${dareLink(run)}`;
}

/** A friend's run against the player's own. */
export function versus(made, theirs) {
  const by = Math.abs(made - theirs);
  return by === 0 ? `Level with your friend at ${made}. Somebody has to miss first.` : made > theirs ? `You beat your friend by ${by}.` : `Your friend holed ${theirs}. You were ${by} short.`;
}

// ---------------------------------------------------------------- the words

export const status = (dare) => (dare ? `<b>A friend holed ${dare.made} in a row.</b> Beat that.` : rematch() ? "<b>Rematch.</b> Your friend gets these same putts." : "");
export const inRow = (n) => `${n} in a row`;
export const outFrom = (k) => `Out from ${LADDER[k]} feet.`;
/** How far a Tour pro gets, in whole putts either side of inARow(). */
export const PRO = `A Tour pro makes ${Math.floor(inARow("tour"))} or ${Math.ceil(inARow("tour"))}.`;
export const PERFECT = `Every putt from ${FIRST_FT} to ${LAST_FT} feet. There are no more.`;

/** The line for a run: the last row the run has reached. */
const SAID = [
  [0, "Three feet. Three."], [1, "One and done."], [2, "You outlasted a 15 handicap."], [3, "One more beats a Tour pro."], [4, "You outlasted a Tour pro."],
  [7, "The hole looks like a bucket."], [10, "Nobody is giving you strokes."], [15, "We counted twice."], [LADDER.length, "We are out of putts."],
];
export const said = (made) => SAID.findLast(([from]) => made >= from)[1];
