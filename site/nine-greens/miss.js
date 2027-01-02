// The player's miss: what the first putts of the last rounds say, in one picture and one line, for the trophy room and the result. No page access.
// It reads the `f` of record.js off the list of counted rounds and stores nothing. The look is trophy.css.
// The limits come from players made up in analysis/023-nine-greens/miss-sim.mjs. Run it after a change to one of them.
import { IN, breakIn, dayNumber, sideWord } from "./greens.js";
import { FAR_IN, readList } from "./record.js";

const ROUNDS = 5, LEAST = 3, WEEK = 7; // the rounds in the picture, the fewest that say something, and days
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

// ---------------------------------------------------------------- what a round keeps

/** The side of a putt that the ground falls to: 1 right, -1 left, 0 when it does not break. `v` is what solve() gave, null for a putt that nothing holes. */
export const lowSide = (ball, cup, v) => ({ right: 1, left: -1 })[v && sideWord(breakIn(ball, cup, v))] ?? 0;

const inches = (m) => Math.max(-FAR_IN, Math.min(FAR_IN, Math.round(m / IN))) + 0; // no minus zero
/** The `f` of a round from its stops, or null when one of them does not know its low side: a round begun before the page kept it says nothing. */
export const firstPutts = (stops) => (stops.every((s) => s.holed || [-1, 0, 1].includes(s.low)) ? stops.map((s) => (s.holed ? 0 : [inches(s.low * s.x), inches(s.y)])) : null);

// ---------------------------------------------------------------- what they say

// Each line with the misses that speak for it. A good putt that stays out runs on past the hole and turns downhill on the way, so the middle of
// its misses lies about 17 inches past and 2 to 5 inches low, and not at the hole.
const MISSES = [
  { line: "You leave it short.", alt: "stop short of the hole", is: ([, past]) => past < 0 },
  { line: "You hammer it.", alt: "run well past the hole", is: ([, past]) => past > 30 },
  { line: "You miss low.", alt: "finish on the downhill side of the hole", is: ([low]) => low > 7 },
  { line: "You miss high.", alt: "finish on the uphill side of the hole", is: ([low]) => low !== 0 && low < 3 }, // 0 is a putt with no side
];
const NONE = { line: "No pattern. Nice.", alt: "finish on no side more than another" };
const FEWEST = 6, USUAL = 0.35, SURE = 1.2; // misses before any of them counts, the share of one kind that chance alone gives, and how far past it, for the root of their number, a habit has to be

/** The last rounds of today's nine with their first putts on them. */
const lastRounds = (list) => readList(list).filter((e) => e.f).slice(-ROUNDS);
/** The strongest thing these rounds show, a row of MISSES or NONE. Null before there are enough of them. */
function read(rounds) {
  if (rounds.length < LEAST) return null;
  const misses = rounds.flatMap((e) => e.f).filter(Boolean), n = misses.length, lean = ({ is }) => (misses.filter(is).length - USUAL * n) / Math.sqrt(n);
  const most = MISSES.reduce((a, b) => (lean(b) > lean(a) ? b : a));
  return n >= FEWEST && lean(most) >= SURE ? most : NONE;
}

/** The line on the player's miss, or "" before there is one. */
export const missLineOf = (list) => read(lastRounds(list))?.line ?? "";

/** The line when the round of `today` changed it, or "". */
export function newMissLine(list, today) {
  const line = missLineOf(list);
  return line === missLineOf(list.filter((e) => e.d !== today)) ? "" : line;
}

/** True when the first putts of the last seven days finished a tenth closer than those of the seven before, or more. One in the hole is no distance away. */
export function closerThanLastWeek(list, today) {
  const now = dayNumber(today), rounds = readList(list).filter((e) => e.f);
  const [week, before] = [0, WEEK].map((ago) => rounds.filter((e) => { const days = now - ago - dayNumber(e.d); return days >= 0 && days < WEEK; }));
  const away = (es) => sum(es.flatMap((e) => e.f.map((p) => (p ? Math.hypot(...p) : 0)))) / es.length;
  return week.length >= LEAST && before.length >= LEAST && away(week) <= 0.9 * away(before);
}

// ---------------------------------------------------------------- the picture

const W = 280, H = 236, HOLE = [140, 100], BALL = [140, 194]; // the ball comes from the foot, as on the map of a putt
const EDGE = 70, SPOT = 24; // px from the hole that no miss goes past, and the size of one spot
/** Px for inches: the first `half` of them go half the way to the edge. So the far ones stay on the green, and the near ones can be told apart. */
const along = (v, half) => EDGE * v / (Math.abs(v) + half);
const spot = ([low, past]) => `<circle cx="${(HOLE[0] + along(low, 10)).toFixed(1)}" cy="${(HOLE[1] - along(past, 24)).toFixed(1)}" r="${SPOT}"/>`;
const arrow = (x, y) => `<path d="M${x} ${y - 2.5}h22v-6l14 8.5-14 8.5v-6h-22z"/>`; // the arrow of the maps, downhill

function picture(misses, alt) {
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${alt}"><defs><radialGradient id="miss-spot"><stop offset="0" stop-color="#c8141e" stop-opacity=".28"/><stop offset="1" stop-color="#c8141e" stop-opacity="0"/></radialGradient></defs>` +
    `<rect width="${W}" height="${H}" rx="6" fill="#a9d59c"/><path d="M140 8C212 4 265 46 266 102C267 160 218 209 146 210C66 211 15 166 14 106C13 50 66 12 140 8Z" fill="#e6f5de"/>` +
    `<path d="M${BALL.join(" ")}L${HOLE.join(" ")}" stroke="#073a28" stroke-opacity=".4" stroke-width="2" stroke-dasharray="3 4"/><g fill="url(#miss-spot)">${misses.map(spot).join("")}</g>` +
    `<path d="M140 100V76l15 5-15 5" fill="#f6b3c6" stroke="#073a28" stroke-width="1.6" stroke-linejoin="round"/><circle cx="${HOLE[0]}" cy="${HOLE[1]}" r="6" fill="#06291d"/><circle cx="${BALL[0]}" cy="${BALL[1]}" r="6.5" fill="#fff" stroke="#073a28" stroke-width="2"/>` +
    `<g fill="#073a28">${arrow(234, 221)}<text x="228" y="226" text-anchor="end" font-size="15" font-weight="600">Downhill</text></g></svg>`;
}

/** The top of "Your stats": the line, the picture under it, and the good news about the week. */
export function missPanel(list, today) {
  const rounds = lastRounds(list), says = read(rounds);
  if (!says) return `<div class="your-miss"><h3>Play 3 rounds and we'll tell you your miss.</h3>${picture([], "A green from above, with the hole and no putts yet.")}</div>`;
  return `<div class="your-miss"><h3>${says.line}</h3>${picture(rounds.flatMap((e) => e.f).filter(Boolean), `A green from above: your missed first putts ${says.alt}.`)}${closerThanLastWeek(list, today) ? "<p>Closer than last week.</p>" : ""}</div>`;
}
