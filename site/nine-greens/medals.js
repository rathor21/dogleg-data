// The medals: what there is to win, what is won, and which prize is closest. No page access, and nothing about a medal is stored:
// each one is worked out from what the browser keeps. emblems.js draws them.
import { album, metIn } from "./album.js";
import { draw } from "./emblems.js";
import { collections, entryOn, readList, stats } from "./record.js";

const LONG_HOLE = 7; // the 35-footer, counted from 0
const NEAR = 7; // rounds. A prize farther off than this is not near

const plural = (one, many = `${one}s`) => (n) => `${n} more ${n === 1 ? one : many}.`;
const ROUNDS = plural("round"), DAYS = plural("day in a row", "days in a row"), ROW = plural("in a row", "in a row"), ONES = plural("one-putt in a nine", "one-putts in a nine"), GOLFERS = plural("famous golfer");

// In order of how hard they are. `got` counts toward `need`. `each` is how many rounds one more of it takes a regular player, a guess from
// eval/nine-greens/players.mjs, and `skill` marks one that time alone does not bring. `more` says what is left. Most count rounds, so a missed day never costs one.
const MEDALS = [
  { id: "first-tee", tier: "easy", name: "First Tee Jitters", how: "Finish today's nine for a score that counts.", got: (s) => s.rounds, need: 1, each: 1 },
  { id: "clean-card", tier: "easy", name: "Clean Card", how: "Finish a nine with no three-putts. Frame it.", got: (s) => s.clean, need: 1, each: 1 },
  { id: "warm-up", tier: "easy", name: "Warming Up", how: "One-putt three greens in a nine. Coffee's working.", got: (s) => s.ones, need: 3, each: 2, more: ONES },
  { id: "made-the-cut", tier: "easy", name: "Made the Cut", how: "Finish The Major. Bring a towel.", got: (s) => s.majors, need: 1, each: 1 },
  { id: "hat-trick", tier: "easy", name: "Hat Trick", how: "Play all three games in one day. Cancel your meetings.", got: (s) => s.games, need: 3, each: 1.5, more: plural("game in one day", "games in one day") },
  { id: "road-trip", tier: "easy", name: "Road Trip", how: "Play three of the courses.", got: (s) => s.courses.have, need: (s) => s.courses.of && 3, each: 1, more: plural("course") },
  { id: "well-traveled", tier: "easy", name: "Well Traveled", how: "Play every course. No lost luggage.", got: (s) => s.courses.have, need: (s) => s.courses.of, each: 1, more: plural("course") },
  { id: "pro-am", tier: "easy", name: "Pro-Am", how: "Putt like 5 famous golfers. Act normal.", got: (s) => s.golfers, need: 5, each: 1, more: GOLFERS },
  { id: "full-week", tier: "easy", name: "Full Week", how: "Keep a 7-day streak. Somebody's hooked.", got: (s) => s.longest, need: 7, each: 1, streak: true, more: DAYS },
  { id: "regular", tier: "easy", name: "The Regular", how: "Play today's nine on 10 days. The starter knows your name.", got: (s) => s.rounds, need: 10, each: 1, more: ROUNDS },
  { id: "still-breathing", tier: "easy", name: "Still Breathing", how: "Hole 5 in a row in Sudden Death.", got: (s) => s.sudden, need: 5, each: 2, more: ROW },
  { id: "ninth", tier: "hard", name: "Where Were You?", how: "Hole the famous putt on the 9th in one.", got: (s) => s.ninth, need: 1, each: 3, skill: true },
  { id: "high-five", tier: "hard", name: "High Five", how: "One-putt five greens in a nine. Slap something.", got: (s) => s.ones, need: 5, each: 4, skill: true, more: ONES },
  { id: "heater", tier: "hard", name: "On a Heater", how: "One-putt three greens in a row.", got: (s) => s.row, need: 3, each: 6, skill: true, more: ROW },
  { id: "scratch-that", tier: "hard", name: "Scratch That", how: "Putt better than a scratch golfer.", got: (s) => s.best < 0, need: 1, each: 8, skill: true },
  { id: "snake-charmer", tier: "hard", name: "Snake Charmer", how: "Hole the 35-footer in one putt.", got: (s) => s.long, need: 1, each: 16, skill: true },
  { id: "highlight-reel", tier: "hard", name: "Highlight Reel", how: "Hole 5 famous putts in one. Roll the tape.", got: (s) => s.famous.have, need: (s) => s.famous.of && 5, each: 2, more: plural("famous putt") },
  { id: "name-dropper", tier: "hard", name: "Name Dropper", how: "Putt like 15 famous golfers. Bring it up constantly.", got: (s) => s.golfers, need: 15, each: 1.5, more: GOLFERS },
  { id: "creature", tier: "hard", name: "Creature of Habit", how: "Keep a 30-day streak. Your plants miss you.", got: (s) => s.longest, need: 30, each: 1, streak: true, more: DAYS },
  { id: "season-ticket", tier: "hard", name: "Season Ticket", how: "Play today's nine on 50 days. They gave you a locker.", got: (s) => s.rounds, need: 50, each: 1, more: ROUNDS },
  { id: "ice-veins", tier: "hard", name: "Ice in the Veins", how: "Hole 10 in a row in Sudden Death.", got: (s) => s.sudden, need: 10, each: 15, skill: true, more: ROW },
  { id: "major-champion", tier: "rare", name: "Major Champion", how: "Beat a scratch golfer in The Major. Cry a little.", got: (s) => s.majorBest < 0, need: 1, each: 14, skill: true },
  { id: "day-job", tier: "rare", name: "Quit Your Day Job", how: "Putt like a Tour pro: a handicap of +4 or better.", got: (s) => s.best <= -4, need: 1, each: 30, skill: true },
  { id: "everybody", tier: "rare", name: "Knows Everybody", how: "Putt like 40 famous golfers. Hire an assistant.", got: (s) => s.golfers, need: 40, each: 3, more: GOLFERS },
  { id: "fixture", tier: "rare", name: "Part of the Furniture", how: "Play today's nine on 100 days. The crew mows around you.", got: (s) => s.rounds, need: 100, each: 1, more: ROUNDS },
  { id: "lifer", tier: "rare", name: "Lifer", how: "Play today's nine on 365 days. See some sunlight.", got: (s) => s.rounds, need: 365, each: 1, more: ROUNDS },
  { id: "nine-for-nine", tier: "rare", name: "Nine for Nine", how: "One-putt every green. Nobody will believe you.", got: (s) => s.ones, need: 9, each: 50, skill: true, more: ONES },
  { id: "unkillable", tier: "rare", name: "Unkillable", how: "Hole 15 in a row in Sudden Death.", got: (s) => s.sudden, need: 15, each: 60, skill: true, more: ROW },
];
/** The honor for the rest of the shelf. It counts medals, so it is worked out after them and stands last until it is won. */
const JACKET = { id: "green-jacket", tier: "rare", name: "Green Jacket", how: "Win 20 medals and it is yours. Dry clean only.", need: 20, each: 3, more: plural("medal") };
const ROWS = new Map([...MEDALS, JACKET].map((m) => [m.id, m])), RANK = { easy: 0, hard: 1, rare: 2 };

const most = (xs) => Math.max(0, ...xs);
const inARow = (s) => most(s.join("").split(/[^1]/).map((r) => r.length));
const least = (xs) => Math.min(...xs.filter(Number.isInteger));

/** What the medals count, from everything the browser keeps. */
function count({ list, before = null, calendar = null, famous = null, met = null, sudden = 0, today = "" }) {
  const rounds = readList(list), s = stats(rounds, today, before), { courses, famous: shots } = collections(rounds, calendar, famous);
  const nines = rounds.filter((e) => e.m !== "famous"), regular = nines.filter((e) => e.m === "regular");
  const games = most([...new Set(rounds.map((e) => e.d))].map((d) => rounds.filter((e) => e.d === d).length));
  return {
    rounds: s.rounds, majors: s.majors, longest: s.longest, best: least([s.best]), majorBest: least([before?.major?.best, ...nines.filter((e) => e.m === "major").map((e) => e.h)]),
    clean: nines.some((e) => e.s.every((n) => n < 3)), ones: most(nines.map((e) => e.s.filter((n) => n === 1).length)), row: most(nines.map((e) => inARow(e.s))),
    long: regular.some((e) => e.s[LONG_HOLE] === 1), ninth: regular.some((e) => e.s[8] === 1 && entryOn(calendar, e.d)?.ninth),
    games, courses, famous: shots, golfers: album(rounds, met).length, sudden,
  };
}

/**
 * Every medal as { id, tier, name, how, earned, have, need }, in the order shown: the won ones first, the rarest in front, then the rest from easy to rare.
 * The argument is what the page holds: the list of rounds, `before`, the calendar, the famous putts, the golfers met, the best run of Sudden Death and the day.
 */
export function medals(state) {
  const s = count(state);
  const all = MEDALS.map(({ id, tier, name, how, got, need }) => {
    const of = typeof need === "function" ? need(s) : need, have = Math.min(Number(got(s)), of);
    return { id, tier, name, how, earned: of > 0 && have >= of, have, need: of };
  }).filter((m) => m.need > 0);
  const won = all.filter((m) => m.earned).length, { id, tier, name, how, need } = JACKET;
  all.push({ id, tier, name, how, earned: won >= need, have: Math.min(won, need), need });
  return [...all.filter((m) => m.earned).sort((a, b) => (b.id === JACKET.id) - (a.id === JACKET.id) || RANK[b.tier] - RANK[a.tier]), ...all.filter((m) => !m.earned)];
}

/** The state as it was before the round of a day and a game, to find what that round won. */
export function stateBefore(state, { d, m }) {
  const [met] = metIn(state.list.filter((e) => e.d === d && e.m === m));
  return { ...state, list: state.list.filter((e) => e.d !== d || e.m !== m), met: state.met?.filter((g) => g.id !== met?.id || g.d !== d) ?? null };
}

/** The medals won between two calls of medals(). */
export function wonBy(before, after) {
  const had = new Set(before.filter((m) => m.earned).map((m) => m.id));
  return after.filter((m) => m.earned && !had.has(m.id));
}

/** The medal as an <svg>. It is decoration: the name stands beside it or on the button round it. */
export const medalArt = (id, { earned }) => draw(id, ROWS.get(id).tier, earned);

/**
 * The one prize that likely takes the fewest rounds, as { kind: "medal" | "color", id, name, line, have, need }, or null with everything won.
 * `medals` is what medals() gave, `streak` the days of the streak that stands, `tint` what nextTint() gave. One that hangs on skill, or has nothing
 * toward it yet, comes up only when no other is near.
 */
export function nextPrize({ medals: all, streak = 0, tint = null }) {
  const prizes = all.filter((m) => !m.earned).map((m) => ({ ...m, row: ROWS.get(m.id) })).filter(({ row, have }) => !row.streak || streak >= have).map(({ row, id, name, how, have, need }) => ({
    kind: "medal", id, name, line: need === 1 ? how : row.more(need - have), have, need, rounds: (need - have) * row.each, easy: !row.skill && have > 0,
  }));
  if (tint) prizes.unshift({ kind: "color", id: tint.key, name: `${tint.name} ball`, line: ROUNDS(tint.need - tint.have), have: tint.have, need: tint.need, rounds: tint.need - tint.have, easy: tint.have > 0 });
  const near = prizes.filter((p) => p.easy && p.rounds <= NEAR);
  const best = (near.length ? near : prizes).sort((a, b) => a.rounds - b.rounds || b.have / b.need - a.have / a.need)[0];
  if (!best) return null;
  const { rounds, easy, ...prize } = best;
  return prize;
}
