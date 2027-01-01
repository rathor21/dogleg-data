// What thumb.mjs and tune.mjs share: the greens, a fixed-seed random number, and the players who putt on them.
// The players are guesses about people. No real thumb was measured.
import { readFileSync, readdirSync } from "node:fs";
import { FT, IN, averageMiss, breakIn, decodeNine, dotSpeed, famousShift, gameRules, height, playsLikeFt, roll, solve } from "../../site/nine-greens/greens.js";
import { pullAim } from "../../site/nine-greens/pull.js";

const DATA = new URL("../../site/nine-greens/data/", import.meta.url);
export const read = (name) => JSON.parse(readFileSync(new URL(`${name}.json`, DATA), "utf8"));
const nines = {};
export const nine = async (name) => (nines[name] ??= await decodeNine(read(name)));
/** Every nine with nine holes: 18 from nine courses, 10 mixes. */
export const allNines = () => readdirSync(DATA).filter((f) => /-(front|back)\.json$/.test(f)).map((f) => f.slice(0, -5)).sort();

export const VIEW_H = 398; // the view on a 390 x 844 phone, CSS px

// ---------------------------------------------------------------- chance

let state = 1;
export const seed = (n) => { state = n; };
export function random() {
  state = (state + 0x6D2B79F5) >>> 0;
  let t = Math.imul(state ^ (state >>> 15), state | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const normal = () => Math.sqrt(-2 * Math.log(random() + 1e-12)) * Math.cos(2 * Math.PI * random());

export const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;

// ---------------------------------------------------------------- one putt

/** The cup to ask roll() for. `everywhere` undoes its fade, so tune.mjs can try a cup that is as kind to a long putt as to a short one. */
const cupFrom = (L, { cup, everywhere }) => (everywhere && L > 8 * FT ? 1 + (cup - 1) * (L / (8 * FT)) ** 2 : cup);

/** The numbers of a putt: length in meters, the line to the cup, the dot that suits the rise, and the break of the putt that goes in. */
export function facts(h, ball, cup, rules) {
  const { stimp } = rules;
  const dx = cup[0] - ball[0], dy = cup[1] - ball[1], L = Math.hypot(dx, dy), rise = (height(h, ...cup) - height(h, ...ball)) / IN;
  const v = solve(h, ball, cup, stimp, cupFrom(L, rules));
  return { L, ft: L / FT, rise, like: playsLikeFt(L / FT, rise, stimp), line: Math.atan2(dy, dx), breaks: v ? breakIn(ball, cup, v) : 0, best: v };
}

/** The ball hit with this aim: `a` is the angle left of the line to the cup, `m` the meters to the dot. */
export function hit(h, ball, cup, rules, line, { a, m }) {
  const { stimp } = rules, s = dotSpeed(m / FT, stimp), wide = cupFrom(Math.hypot(cup[0] - ball[0], cup[1] - ball[1]), rules);
  return roll(h, ball, [s * Math.cos(line + a), s * Math.sin(line + a)], cup, stimp, wide);
}

/** Where the thumb has to be for an aim: pullAim() turned round, by Newton's method. */
export function thumbFor({ a, m }, v, pull = pullAim) {
  let right = 0, back = v.height * 0.25;
  for (let n = 0; n < 40; n++) {
    const at = (r, b) => pull({ ...v, right: r, back: b }), p = at(right, back), e = 0.01;
    if (!p) { back += 5; continue; }
    const da = p.a - a, dm = p.m - m;
    if (Math.abs(da) < 1e-9 && Math.abs(dm) < 1e-9) break;
    const pr = at(right + e, back) ?? p, pb = at(right, back + e) ?? p;
    const ar = (pr.a - p.a) / e, mr = (pr.m - p.m) / e, ab = (pb.a - p.a) / e, mb = (pb.m - p.m) / e, det = ar * mb - ab * mr;
    if (!det) break;
    const step = [-(da * mb - ab * dm) / det, -(ar * dm - mr * da) / det].map((s) => Math.max(-60, Math.min(60, s)));
    right += step[0];
    back = Math.max(6, back + step[1]);
  }
  return { right, back };
}

// ---------------------------------------------------------------- the players

// The share of the break and of the rise a player sees, the pace error as a share of the dot, and the thumb's wobble at release in CSS px.
export const PLAYERS = [
  { name: "First-timer", breaks: [0.5, 0.25], rise: 0.5, pace: 0.08, wobble: 3 },
  { name: "Regular", breaks: [0.75, 0.2], rise: 0.8, pace: 0.06, wobble: 2 },
  { name: "Good reader", breaks: [0.95, 0.1], rise: 1, pace: 0.04, wobble: 1.5 },
  { name: "Perfect read, shaky thumb", breaks: [1, 0], rise: 1, pace: 0, wobble: 2 },
];

/** The aim a player means to hit. Read once a putt. */
export function meant(p, f, stimp) {
  const share = p.breaks[0] + p.breaks[1] * normal(), dot = Math.max(1, playsLikeFt(f.ft, p.rise * f.rise, stimp)) * (1 + p.pace * normal());
  return { a: Math.atan(share * f.breaks * IN / f.L), m: Math.max(0.3, dot * FT) };
}

/** What leaves the phone: the thumb at the right place, plus its wobble. */
export function release(want, p, f, rules, pull = pullAim) {
  const v = { height: VIEW_H, L: f.L, rules }, at = thumbFor(want, v, pull);
  return pull({ ...v, right: at.right + p.wobble * normal(), back: at.back + p.wobble * normal() }) ?? want;
}

const known = new WeakMap(); // the facts of a first putt, which every round asks for again
function firstFacts(h, spot, r) {
  const key = `${r.stimp} ${r.cup} ${r.everywhere}`, got = known.get(spot) ?? known.set(spot, {}).get(spot);
  return (got[key] ??= facts(h, spot.ball, spot.hole, r));
}

/** Putts on each hole, and how far the first putts that missed finished on average, in feet. `rules` is a row of RULES. */
export function playRound(holes, mode, p, rules, pull = pullAim) {
  const left = [], card = [], r = { ...gameRules(rules, mode), everywhere: rules.everywhere };
  for (const h of holes) {
    const spot = h.putts[mode], cup = spot.hole;
    let ball = spot.ball;
    for (let n = 1; ; n++) {
      const f = n === 1 ? firstFacts(h, spot, r) : facts(h, ball, cup, r);
      const putt = hit(h, ball, cup, r, f.line, release(meant(p, f, r.stimp), p, f, r, pull)), feet = (at) => Math.hypot(at[0] - cup[0], at[1] - cup[1]) / FT;
      if (n === 1 && !putt.holed) left.push(feet(putt.end));
      const gimme = !putt.holed && feet(putt.lie) <= r.gimmeFt;
      if (putt.holed || gimme || n === 9) { card.push(Math.min(9, n + (gimme ? 1 : 0))); break; }
      ball = putt.lie;
    }
  }
  return { card, putts: card.reduce((a, b) => a + b, 0), missFt: averageMiss(left, rules), left };
}

/** Each nine of the calendar once, with how many days it is played. Hole 9 of the regular nine is that day's famous putt. */
export async function calendarNines(mode) {
  const famous = new Map(read("famous").putts.map((p) => [p.id, p])), seen = new Map();
  for (const d of read("days").days) {
    const putt = mode === "regular" ? famous.get(d.ninth) : null, holes = (await nine(d[mode])).holes, key = `${d[mode]} ${putt?.id}`;
    if (!seen.has(key)) seen.set(key, putt ? { days: 0, holes: [...holes.slice(0, 8), (await nine(`famous-${putt.id}`)).holes[0]], shift: famousShift(putt.ft) } : { days: 0, holes, shift: 0 });
    seen.get(key).days++;
  }
  return [...seen.values()];
}
