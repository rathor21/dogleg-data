// Nine Greens: the card, the words, the roll and the read. Port of analysis/023-nine-greens/greens.py.
// Both take the same steps in the same order; tests/parity.mjs checks them at 1e-9.
import { make, S3 } from "../make-putt/makeputt.js";
import { decelLevel, FT, G, IN, RH, VC0 } from "../putting-speed/putt.js";

export { FT, IN, RH };
const EASIER_FROM = "20261231"; // the first day of the easier rules. greens.py has the same lines
const SUM_FROM = "20270101"; // the first day a level is putts plus the average miss
export const LENGTHS = { regular: [8, 14, 5, 25, 10, 4, 12, 35, 6], major: [10, 20, 6, 30, 14, 8, 25, 12, 40] };
export const STIMP = { regular: 10, major: 12 }; // of the first rules, as are the two below: RULES has today's
export const GIMME_FT = 2;
const MOST = 9; // putts on one hole
export const COUNT_IN = 1.5; // inches of aim for each sideways arrow, on a putt of 8 to 14 ft
const COUNT_TO = [7.95, 14.5]; // feet: an arrow is worth more on a longer putt, which breaks more
export const SQUARE = 3 * FT;
export const DT = 1 / 200;

const KG = 5 / 7 * G;
const CUP_IN = 2.125;
const PAST_FT = 1;
const WILD_DEG = 45; // past this, the advice gives no inches
const SOLVE_PAST = 18 * IN;
const OFF_GREEN = 3;
const SHORT = 8 * FT; // a cup that catches from farther out does it in full up to here, and less and less past it
const MAX_STEPS = 12000;
const S7_LONG = [[25, 12], [Infinity, 6]];
const S11_HCP = [3, 8, 13];
const S11_THREE = [[25, [9.43, 15.08, 16.2]], [Infinity, [19.61, 25.59, 26.9]]];
const SHORT_THREE = 2;
// The names on the scale: best and worst number of the group, key, name, tagline. Null is past 30. Below 0 is a plus handicap.
export const LEVELS = [
  [-10, -8, "better", "The Cheat Code", "Check that putter for magnets."],
  [-7, -4, "tour", "Tour Pro", "Quit your job. Tell your boss we said so."],
  [-3, -1, "plus", "The Ringer", "Nobody believes you play twice a month."],
  [0, 0, "scratch", "Scratch", "Your friends have stopped betting you."],
  [1, 5, "1-5", "The Stick", "Nobody in your group offers you strokes."],
  [6, 10, "6-10", "The Sandbagger", "And that's the handicap you're telling people?"],
  [11, 15, "11-15", "The Weekend Warrior", "Dangerous on Saturday. Missing by Sunday."],
  [16, 20, "16-20", "The Bogey Machine", "Reliable. In the worst way."],
  [21, 25, "21-25", "The Hack", "The putter says it was you."],
  [26, 30, "26-30", "The Certified Hack", "Somebody yelled fore. On a putt."],
  [null, null, "30+", "The Lawn Mower", "You covered more grass than the greens crew."],
];
const BEST = -10, WORST = 30;
const TOUR_HCP = -5.4; // what the average Tour pro's rounds would make, an estimate (S43)
const STRETCH = [[17.6, 20], [18.6, 25], [19.5, 30]]; // past 15 real golfers sit too close to tell apart, so the scale is ours
const MAJOR_EXTRA = 2; // putts: real golfers take about one more from The Major's distances, and it has no grid to count
const MISS_BEST = 0.9, MISS_SPAN = 1.2, MISS_WORTH = 0.9; // feet, feet, putts. The middle, 1.5 ft, is a typical miss here (tune.mjs). Under one putt, so a miss never outweighs a putt
export const TOP_SHOWN = 25; // percent: a better rank than this is worth bragging about
const NINTH_FT = 6; // what hole 9 of the regular nine is when no famous putt stands in for it
const SITE = "https://doglegdata.com/nine-greens/";
const SUM = { scratch: 15, each: 3, missMost: 6, missUnknown: 1.5 }; // row 3: putts plus feet of average miss. CONTRACT.md, "The level", has the reasons

const halfUp = (x) => Math.floor(x + 0.5);
const hyp = (x, y) => Math.sqrt(x * x + y * y);

function checkWho(who) {
  if (who !== "tour" && !(typeof who === "number" && who >= 0 && who <= 30)) throw new RangeError(`handicap ${who}`);
  return who;
}
function checkMode(mode) {
  if (!Object.hasOwn(LENGTHS, mode)) throw new RangeError(`mode ${mode}`);
  return mode;
}

// ---------------------------------------------------------------- expected putts
export function onePuttPct(ft, who) {
  checkWho(who);
  if (who === "tour") return make(ft, 15).tour_pct;
  if (ft <= 14) return make(ft, who).hcp_pct;
  return Math.min(S7_LONG.find(([top]) => ft < top)[1], make(14, who).hcp_pct);
}
export function threePuttPct(ft, who) {
  checkWho(who);
  if (who === "tour") return S3.find((r) => r[2] === null || ft < r[2])[3];
  if (ft <= 14) return SHORT_THREE;
  const v = S11_THREE.find(([top]) => ft < top)[1];
  if (who <= S11_HCP[0]) return v[0];
  for (let k = 1; k < 3; k++) {
    const [a, b] = [S11_HCP[k - 1], S11_HCP[k]];
    if (who <= b) return v[k - 1] + (v[k] - v[k - 1]) * (who - a) / (b - a);
  }
  return v[2];
}
export function expectedPutts(mode, who) {
  checkWho(who);
  let total = 0;
  for (const ft of LENGTHS[checkMode(mode)]) total += 2 - onePuttPct(ft, who) / 100 + threePuttPct(ft, who) / 100;
  return total;
}
/** Rows of putts and handicap. To 15 they are what real golfers take from the regular nine. */
const CURVE = [[9, BEST], ...["tour", 0, 5, 10, 15].map((who) => [expectedPutts("regular", who), who === "tour" ? TOUR_HCP : who]), ...STRETCH];

function freeze(v) {
  if (v !== null && typeof v === "object") Object.values(Object.freeze(v)).forEach(freeze);
  return v;
}
const EASIER = { plays: 2, stimp: { regular: 9, major: 12 }, gimmeFt: { regular: 3, major: 0 }, cup: { regular: 1.3, major: 1 }, countIn: [1, 1.5, 2] };
/**
 * What makes a putt easy or hard, by day: each row holds from its first day until the next row's. Only this game uses them.
 * `cup` is how many times the real hole's radius takes a ball from inside 8 feet: see catches(). `gimmeFt` is how near the next putt is given.
 * `countIn` is inches of aim for each arrow, by length. `plays` is the key of the first row whose putts are as hard, so rows that share it compare putt for putt.
 * The level comes from `curve`, a scale of putts and handicap, or from `sum`, where putts plus feet of average miss over `scratch` cost `each` a point.
 * Row 1 is the first release. Row 2 was picked with analysis/023-nine-greens/tune.mjs, and tuning/rules.csv has the steps. Row 3 is row 2 with a new level.
 */
export const RULES = freeze([
  { key: 1, from: "20261230", plays: 1, stimp: STIMP, gimmeFt: { regular: GIMME_FT, major: 0 }, cup: { regular: 1, major: 1 }, countIn: [1, COUNT_IN, 2.5], curve: CURVE },
  { key: 2, from: EASIER_FROM, ...EASIER, curve: [[9, BEST], [12, -5], [13, 0], [19, 30]] },
  { key: 3, from: SUM_FROM, ...EASIER, sum: SUM },
]);
/** The row a day is played by, or the row named by `key`: a round keeps the rules it began with. */
export const rulesFor = (day, key = null) => RULES.find((r) => r.key === key) ?? RULES.findLast((r) => r.from <= day) ?? RULES[0];
/** The row's values for one game: { key, stimp, gimmeFt, cup }. Famous putts and Practice play by the regular nine's. */
export function gameRules(rules, mode) {
  const m = mode === "major" ? mode : "regular";
  return { key: rules.key, stimp: rules.stimp[m], gimmeFt: rules.gimmeFt[m], cup: rules.cup[m] };
}

/** The curve at `x` putts, in straight lines. Outside the rows the end lines run on. */
function handicap(curve, x) {
  let k = 1;
  while (k < curve.length - 1 && x > curve[k][0]) k++;
  const [a, p] = curve[k - 1], [b, q] = curve[k];
  return p + (q - p) * (x - a) / (b - a);
}

/** Rows 1 and 2: the putts set the handicap, and the misses move it by less than one putt. */
function onCurve(mode, putts, missFt, shift, curve) {
  const t = missFt === null ? 0.5 : Math.max(0, Math.min(1, (missFt - MISS_BEST) / MISS_SPAN));
  return handicap(curve, putts - (mode === "major" ? MAJOR_EXTRA : 0) - shift + MISS_WORTH * (t - 0.5));
}

/** How far from the hole the first putts that missed stopped, on average, in feet, or null when none did. Row 3 counts no miss past `missMost`. */
export function averageMiss(feet, rules = RULES[0]) {
  const most = rules.sum?.missMost ?? Infinity;
  return feet.length ? feet.reduce((a, ft) => a + Math.min(most, ft), 0) / feet.length : null;
}

/** Row 3's score in tenths: putts plus the average miss as the page prints it, so a player can add it up. The Major's two putts stay in. */
const scoreTenths = (putts, missFt, { sum }) => 10 * putts + halfUp(10 * (missFt ?? sum.missUnknown));
/** The score of a scratch golfer under row 3. */
export const scratchScore = (mode, rules) => rules.sum.scratch + (checkMode(mode) === "major" ? MAJOR_EXTRA : 0);

/** The putts and the average distance left by the first putts that missed make the number. The number picks the name.
 *  `missFt` is `averageMiss`, null when unknown. `shift` is `famousShift` of the putt on hole 9, and row 3 has no use for it: everyone putts the same nine.
 *  `rules` is the row the round was played by. */
export function level(mode, putts, missFt = null, shift = 0, rules = RULES[0]) {
  checkMode(mode);
  let number = Math.max(BEST, halfUp(rules.sum ? rules.sum.each * (scoreTenths(putts, missFt, rules) - 10 * scratchScore(mode, rules)) / 10 : onCurve(mode, putts, missFt, shift, rules.curve)));
  if (number > WORST) number = null;
  const [, , key, name, tagline] = number === null ? LEVELS.at(-1) : LEVELS.find(([, worst]) => number <= worst);
  return { key, number, name, tagline };
}

/** Putts a famous putt of this length costs over the 6-footer it stands in for, for a 15 handicap. */
export function famousShift(ft) {
  const cost = (d) => 2 - onePuttPct(d, 15) / 100 + threePuttPct(d, 15) / 100;
  return cost(ft) - cost(NINTH_FT);
}

/** The fewest and most putts that can land in each group, over any misses. For the table on the page. */
export function bandPutts(mode, rules = RULES[0]) {
  return LEVELS.map(([lo, hi, key]) => {
    const fits = [];
    for (let n = 9; n <= 9 * MOST; n++) {
      const [a, b] = (rules.sum ? [0, rules.sum.missMost] : [MISS_BEST, MISS_BEST + MISS_SPAN]).map((ft) => level(mode, n, ft, 0, rules).number);
      if (lo === null ? b === null : a !== null && a <= hi && (b === null || b >= lo)) fits.push(n);
    }
    return { key, fewest: fits[0], most: fits.at(-1) };
  });
}

// ---------------------------------------------------------------- words
/** How a round's number adds up, under row 3: "17 putts + 2.3 ft = 19.3. Scratch is 15, and each point over it is 3 more." "" under an older row. */
export function sumLine(mode, putts, missFt, rules) {
  if (!rules.sum) return "";
  const tenths = scoreTenths(putts, missFt, rules), base = scratchScore(mode, rules), over = tenths >= 10 * base;
  return `${putts} putts + ${oneDecimal(tenths / 10 - putts)} ft = ${oneDecimal(tenths / 10)}. Scratch is ${base}, and each point ${over ? "over" : "under"} it is ${rules.sum.each} ${over ? "more" : "better"}.`;
}
export const oneDecimal = (x) => (halfUp(x * 10) / 10).toFixed(1);

/** The number as the page prints it. A handicap better than 0 takes a plus. */
export const tile = (number) => (number === null ? "30+" : number === 0 ? "Scratch" : number < 0 ? `+${-number}` : String(number));

/** "a 12 handicap", "a +3 handicap", "a scratch golfer". */
export function golfer({ number }) {
  if (number === null) return "a 30-plus handicap";
  return number === 0 ? "a scratch golfer" : `${[8, 11, 18].includes(number) ? "an" : "a"} ${tile(number)} handicap`;
}
export function resultLine(mode, putts, missFt = null, course = null, shift = 0, rules = RULES[0]) {
  return `You putted like ${golfer(level(mode, putts, missFt, shift, rules))} ${course ? `at ${course}.` : "on today's mix."}`;
}
/** One famous putt, beside the golfer who hit it. */
export function famousLine(putts, player, took = 1) {
  const you = putts === 1 ? "You holed it in 1" : `You took ${putts}`;
  return putts === took ? `${you}, same as ${player}.` : `${you}. ${player} took ${took}.`;
}
/** The scores with a page of their own under beat/, so the chat itself says what to beat: [name in the address, fewest, most]. scripts/seo/beat-pages.mjs makes them. */
export const BEAT = { putts: ["", 9, 30], famous: ["famous-", 1, 9], sudden: ["sudden-", 1, 28] };
/** The page of a score, which goes on to the game. A score without one gets the game itself. */
export function beatLink(kind, made) {
  const [name, fewest, most] = BEAT[kind];
  return fewest <= made && made <= most ? `${SITE}beat/${name}${made}/` : SITE;
}
/** The address a friend gets. `c` is the sender's card. */
export const shareLink = (mode, day, scores) => `${beatLink(mode === "famous" ? mode : "putts", scores.reduce((a, b) => a + b, 0))}?d=${day}${mode === "regular" ? "" : `&m=${mode}`}&c=${scores.join("")}`;

/** Five lines, words before the squares. `person` is the known golfer at this level, and past 30 the nickname stands instead. `top` is topShare.
 *  `famous` is the row of famous.json: the putt itself in Famous putts, the 9th in the regular nine. Holing that 9th adds a line. */
export function shareText(mode, scores, day, missFt = null, course = null, shift = 0, person = null, top = null, famous = null, rules = RULES[0]) {
  const squares = scores.map((s) => (s === 1 ? "⛳" : s === 2 ? "🟢" : "⚪")).join("");
  let what, said, dare = "Beat that:";
  if (mode === "famous") {
    const [n] = scores;
    what = `${famous.player}'s ${famous.ft}-footer, ${famous.year} ${famous.event}`;
    said = n === 1 ? "I holed it in 1." : `I took ${n}.`;
    if (n === 1) dare = "Match that:";
  } else {
    const major = checkMode(mode) === "major", putts = scores.reduce((a, b) => a + b, 0), lv = level(mode, putts, missFt, shift, rules);
    const where = course ? `${major ? ", The Major" : ""} at ${course}` : major ? ", The Major on the Saturday mix" : ", the Saturday mix";
    what = `Nine Greens${where}: ${putts} putts`;
    said = `I putted like ${golfer(lv)}.${person && lv.number !== null ? ` Like ${person}.` : lv.key === "scratch" ? "" : ` ${lv.name}.`}`;
    if (mode === "regular" && famous && scores[8] === 1) said += `\nI holed ${famous.player}'s ${famous.ft}-footer.`;
  }
  const rank = top !== null && top <= TOP_SHOWN ? `Top ${top}% today. ` : "";
  return [what, said, squares, rank + dare, shareLink(mode, day, scores)].join("\n");
}

/** Today's rounds: how many there are, how many took this many putts or fewer, and how many took this many or more. */
function field(putts, totals) {
  let n = 0, fewer = 0, more = 0;
  for (const [t, c] of Object.entries(totals)) {
    n += c;
    if (Number(t) <= putts) fewer += c;
    if (Number(t) >= putts) more += c;
  }
  return { n, fewer, more };
}
/** The N of "top N%", ties counted in full and rounded up, so the claim holds in a crowd of ties. Null until 50 have played. */
export function topShare(putts, totals) {
  const { n, fewer } = field(putts, totals);
  return n < 50 ? null : Math.max(1, Math.ceil(100 * fewer / n));
}
/** Null below the middle: a low rank makes people try less. */
export function rankLine(putts, totals) {
  const top = topShare(putts, totals);
  if (top === null) return "You are one of the first 50 today.";
  if (top <= TOP_SHOWN) return `Top ${top}% of players today`;
  const { n, more } = field(putts, totals), level = Math.floor(100 * more / n);
  return level >= 50 ? `Level with or better than ${level}% of players today` : null;
}

// ---------------------------------------------------------------- help and coaching
export const arrows = (slopePct) => (slopePct < 0.5 ? 0 : Math.min(4, halfUp(slopePct)));
export const sideValue = (deg) => (deg < 22.5 ? 0 : deg < 67.5 ? 0.5 : 1);
export const playsLikeFt = (ft, riseIn, stimp) => ft + riseIn * KG * IN / decelLevel(stimp) / FT;
export const dotSpeed = (dotFt, stimp) => Math.sqrt(2 * decelLevel(stimp) * (dotFt + PAST_FT) * FT);

/** Pace and aim, each against the putt that goes in. Degrees count up to the left. The words give inches at the hole.
 *  `offIn` is how far the aim has to move there, plus is left, 0 when it was good and null when it was far off. */
export function grade(holeFt, pullFt, pullDeg, rightFt, rightDeg, reached) {
  const pull = `pull to ${halfUp(rightFt)} ft`;
  let pace = "good", said = "good", aim = "good", turn = "good";
  if (!reached && pullFt < rightFt) {
    pace = "short";
    said = `short, ${halfUp(pullFt) === halfUp(rightFt) ? "a touch firmer" : pull}`;
  } else if (pullFt - rightFt > Math.max(1.5, rightFt / 10)) {
    pace = "long";
    said = `long, ${pull}`;
  }
  const d = rightDeg - pullDeg, off = Math.abs(d) < WILD_DEG ? Math.tan(Math.abs(d) * Math.PI / 180) * holeFt * 12 : Infinity; // inches, at the hole
  if (off >= CUP_IN) {
    aim = d > 0 ? "left" : "right";
    turn = `${off === Infinity ? "far" : `${halfUp(off)} in`} more ${aim}`;
  }
  const paceText = `Pace: ${said}.`;
  return { pace, aim, text: `${paceText} Aim: ${turn}.`, paceText, offIn: aim === "good" ? 0 : off === Infinity ? null : aim === "left" ? off : -off };
}

// ---------------------------------------------------------------- the ground
export function height(g, x, y) {
  const { nx, ny, z_mm: z } = g;
  let u = (x - g.x0) / g.step, v = (y - g.y0) / g.step;
  u = u < 0 ? 0 : u > nx - 1 ? nx - 1 : u;
  v = v < 0 ? 0 : v > ny - 1 ? ny - 1 : v;
  const i = Math.min(Math.trunc(u), nx - 2), j = Math.min(Math.trunc(v), ny - 2);
  const a = u - i, b = v - j, k = j * nx + i;
  return ((z[k] * (1 - a) + z[k + 1] * a) * (1 - b) + (z[k + nx] * (1 - a) + z[k + nx + 1] * a) * b) / 1000;
}
export const slope = (g, x, y) => [height(g, x + 0.5, y) - height(g, x - 0.5, y), height(g, x, y + 0.5) - height(g, x, y - 0.5)];

export function onGreen(g, x, y) {
  const p = g.green;
  let c = false, [x1, y1] = p[p.length - 1];
  for (const [x2, y2] of p) {
    if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) c = !c;
    x1 = x2;
    y1 = y2;
  }
  return c;
}

/** How far from the middle of the hole a ball from `d` meters away can still drop. `cup` holds in full to 8 feet and fades with the square of the
 *  distance: a short putt is easier than a real one, and a bomb stays a bomb. */
const catches = (d, cup) => RH * (1 + (cup - 1) * (d <= SHORT ? 1 : (SHORT / d) * (SHORT / d)));

/** The ball from `ball` at velocity `v`, m/s, to a stop or the cup. Path rows are t, x, y, speed. */
export function roll(ground, ball, v, hole = null, stimp = 10, cup = 1) {
  const dec = decelLevel(stimp), R = hole ? catches(hyp(hole[0] - ball[0], hole[1] - ball[1]), cup) : 0;
  let [x, y] = ball, [vx, vy] = v, t = 0, on = true, lie = null, holed = false;
  const path = [[t, x, y, hyp(vx, vy)]];
  for (let n = 0; n < MAX_STEPS; n++) {
    const sp = hyp(vx, vy);
    const mx = x + vx * DT / 2, my = y + vy * DT / 2;
    const [gx, gy] = slope(ground, mx, my);
    const now = onGreen(ground, mx, my);
    if (on && !now) lie = [x, y];
    on = now;
    const f = on ? dec : dec * OFF_GREEN;
    let ax = -KG * gx, ay = -KG * gy;
    if (sp <= (f + hyp(ax, ay)) * DT && hyp(ax, ay) <= f) {
      path.push([t + DT, x, y, 0]);
      break;
    }
    if (sp > 0) {
      ax -= f * vx / sp;
      ay -= f * vy / sp;
    }
    const nx = x + vx * DT + ax * DT * DT / 2, ny = y + vy * DT + ay * DT * DT / 2;
    if (hole) {
      const dx = nx - x, dy = ny - y;
      let q = dx * dx + dy * dy;
      q = q === 0 ? 0 : ((hole[0] - x) * dx + (hole[1] - y) * dy) / q;
      q = q < 0 ? 0 : q > 1 ? 1 : q;
      const off = hyp(x + q * dx - hole[0], y + q * dy - hole[1]);
      if (off < R && sp <= VC0 * (1 - (off / R) * (off / R))) {
        holed = true;
        [x, y] = hole;
        path.push([t + DT, x, y, 0]);
        break;
      }
    }
    x = nx;
    y = ny;
    vx += ax * DT;
    vy += ay * DT;
    t += DT;
    path.push([t, x, y, hyp(vx, vy)]);
  }
  const offGreen = !holed && !onGreen(ground, x, y);
  if (!offGreen || lie === null) lie = [x, y];
  return { holed, end: [x, y], path, off_green: offGreen, lie };
}

function miss(path, hole) {
  let best = Infinity, side = 0;
  for (let n = 1; n < path.length; n++) {
    const a = path[n - 1], b = path[n], dx = b[1] - a[1], dy = b[2] - a[2], q = dx * dx + dy * dy;
    if (q === 0) continue;
    let w = ((hole[0] - a[1]) * dx + (hole[1] - a[2]) * dy) / q;
    w = w < 0 ? 0 : w > 1 ? 1 : w;
    const d = hyp(a[1] + w * dx - hole[0], a[2] + w * dy - hole[1]);
    if (d < best) {
      best = d;
      side = dy * (hole[0] - a[1]) - dx * (hole[1] - a[2]);
    }
  }
  return side > 0 ? best : -best;
}

function lineUp(ground, ball, hole, stimp, v, start) {
  const at = (a) => {
    const r = roll(ground, ball, [v * Math.cos(a), v * Math.sin(a)], null, stimp);
    return [miss(r.path, hole), r];
  };
  const d = hyp(hole[0] - ball[0], hole[1] - ball[1]);
  let a0 = start, [m0, r0] = at(a0), a1 = a0 - m0 / d;
  for (let n = 0; n < 12; n++) {
    if (Math.abs(m0) < 0.003) return [a0, r0];
    const [m1, r1] = at(a1);
    if (m1 === m0) return null;
    const step = Math.max(-0.15, Math.min(0.15, -m1 * (a1 - a0) / (m1 - m0)));
    [a0, m0, r0] = [a1, m1, r1];
    a1 += step;
  }
  return Math.abs(m0) < 0.01 ? [a0, r0] : null;
}

/** The launch velocity that goes in near the middle and would finish 18 in past an open hole. Null if none does. */
export function solve(ground, ball, hole, stimp, cup = 1) {
  const dx = hole[0] - ball[0], dy = hole[1] - ball[1], d = hyp(dx, dy);
  const rise = (height(ground, hole[0], hole[1]) - height(ground, ball[0], ball[1])) / IN;
  let level = Math.max((playsLikeFt(d / FT, rise, stimp) + SOLVE_PAST / FT) * FT, d / 4);
  const dec = decelLevel(stimp), line = Math.atan2(dy, dx);
  let best = null, lo = 0, hi = Infinity;
  for (let n = 0; n < 14; n++) {
    const v = Math.sqrt(2 * dec * level);
    const got = lineUp(ground, ball, hole, stimp, v, best ? best[1] : line);
    if (!got) {
      lo = level;
      level = hi === Infinity ? level * 1.15 : (lo + hi) / 2;
      continue;
    }
    const [a, r] = got, past = hyp(r.end[0] - hole[0], r.end[1] - hole[1]);
    if (roll(ground, ball, [v * Math.cos(a), v * Math.sin(a)], hole, stimp, cup).holed) {
      if (!best || Math.abs(past - SOLVE_PAST) < best[0]) best = [Math.abs(past - SOLVE_PAST), a, v];
      if (best[0] < 0.05) break;
    }
    if (past > SOLVE_PAST) hi = level;
    else lo = level;
    const guess = level - (past - SOLVE_PAST) * 0.8;
    level = lo < guess && guess < hi ? guess : hi < Infinity ? (lo + hi) / 2 : level * 1.15;
  }
  return best && [best[2] * Math.cos(best[1]), best[2] * Math.sin(best[1])];
}

/** The average slope of one 3-foot square, `along` the line and `right` of it. */
export function squareSlope(ground, ball, ux, uy, along, right) {
  let gx = 0, gy = 0;
  for (const [i, j] of [[0, 0], [-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) {
    const a = along + i * SQUARE, b = right + j * SQUARE;
    const [sx, sy] = slope(ground, ball[0] + ux * a + uy * b, ball[1] + uy * a - ux * b);
    gx += sx / 5;
    gy += sy / 5;
  }
  return [gx, gy];
}

/** Inches of aim for each sideways arrow, on a putt this long. */
export const countIn = (ft, rules = RULES[0]) => rules.countIn[COUNT_TO.filter((to) => ft >= to).length];

/** Inches left of the hole that the start line `v` points at. Minus is right of it. */
export function breakIn(ball, hole, v) {
  const dx = hole[0] - ball[0], dy = hole[1] - ball[1], turn = Math.atan2(dx * v[1] - dy * v[0], dx * v[0] + dy * v[1]);
  return hyp(dx, dy) * Math.tan(turn) / IN;
}

/** Which way a putt breaks when it has to start `aimIn` inches left of the hole. Null when the line stays inside the hole. */
export const sideWord = (aimIn) => (Math.abs(aimIn) < CUP_IN ? null : aimIn > 0 ? "right" : "left");

/** The lesson: arrows in the squares from the cup's back to the ball's. Plus means aim left. */
export function countRead(ground, ball, hole, rules = RULES[0]) {
  const dx = hole[0] - ball[0], dy = hole[1] - ball[1], d = hyp(dx, dy), ux = dx / d, uy = dy / d;
  const squares = [];
  for (let c = d; c + SQUARE / 2 > 0; c -= SQUARE) {
    const [gx, gy] = squareSlope(ground, ball, ux, uy, c, 0);
    const across = gy * ux - gx * uy, along = gx * ux + gy * uy;
    const s = arrows(100 * hyp(gx, gy)) * sideValue(Math.atan2(Math.abs(across), Math.abs(along)) * 180 / Math.PI);
    squares.push(across > 0 || s === 0 ? s : -s);
  }
  const count = squares.reduce((a, b) => a + b, 0);
  return { squares, count, aim_in: count * countIn(d / FT, rules) };
}

// ---------------------------------------------------------------- the day and the address
/** Days since 1970 for YYYYMMDD, or null when it is no date. */
export function dayNumber(s) {
  if (!/^[0-9]{8}$/.test(s)) return null;
  const y = +s.slice(0, 4), m = +s.slice(4, 6), d = +s.slice(6), t = new Date(0);
  t.setUTCFullYear(y, m - 1, d);
  return y > 0 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.getTime() / 864e5 : null;
}
/** The day back from its number: YYYYMMDD. */
export const dayName = (n) => new Date(n * 864e5).toISOString().slice(0, 10).replaceAll("-", "");
export function dayEntry(calendar, day) {
  const { days } = calendar, n = dayNumber(day) - dayNumber(days[0].date);
  return n < 0 ? null : days[n % days.length];
}
/** `r` is an example round, one digit a hole. `c` is a friend's card, every hole. */
/** Nothing typed into the address leaves here: each value is one of ours, or built again from numbers. */
export function stateFromUrl(qs, launch, today) {
  const q = new URLSearchParams(qs), get = (k) => q.get(k) ?? "";
  const m = ["major", "practice", "famous"].find((name) => name === get("m")) ?? "regular", most = { practice: 0, famous: 1 }[m] ?? 9;
  const n = dayNumber(get("d")), d = n === null ? "" : dayName(n);
  const digits = (k) => (/^[1-9]+$/.test(get(k)) ? Array.from(get(k), Number) : []);
  const r = digits("r"), c = digits("c");
  return { d: d && launch <= d && d <= today ? d : today, m, r: r.length <= most ? r.join("") : "", c: most && c.length === most ? c.join("") : "" };
}

// ---------------------------------------------------------------- the course files
/** Heights from a file: deflated zigzag steps from a flat guess (left + below - below left), whole millimeters. */
export async function unpackHeights(s, nx) {
  const stream = new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("deflate"));
  const raw = new Uint8Array(await new Response(stream).arrayBuffer());
  const z = [];
  let e = 0, shift = 0;
  for (const b of raw) {
    e |= (b & 127) << shift;
    if (b > 127) {
      shift += 7;
      continue;
    }
    const k = z.length, edge = k % nx === 0;
    const left = !edge ? z[k - 1] : k >= nx ? z[k - nx] : 0;
    const guess = k < nx || edge ? left : left + z[k - nx] - z[k - nx - 1];
    z.push(guess + (e & 1 ? -((e + 1) >> 1) : e >> 1));
    e = shift = 0;
  }
  return z;
}
export async function decodeNine(d) {
  for (const h of d.holes) {
    h.z_mm = await unpackHeights(h.z, h.nx);
    delete h.z;
  }
  return d;
}
