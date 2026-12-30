// Nine Greens: the card, the words, the roll and the read. Port of analysis/023-nine-greens/greens.py.
// Both take the same steps in the same order; tests/parity.mjs checks them at 1e-9.
import { make, S3 } from "../make-putt/makeputt.js";
import { decelLevel, FT, G, IN, RH, VC0 } from "../putting-speed/putt.js";

export { FT, IN, RH };
export const LENGTHS = { regular: [8, 14, 5, 25, 10, 4, 12, 35, 6], major: [10, 20, 6, 30, 14, 8, 25, 12, 40] };
export const STIMP = { regular: 10, major: 12 };
export const GIMME_FT = 2;
export const COUNT_IN = 1.5; // inches of aim for each sideways arrow, on a putt of 8 to 14 ft
const COUNT_STEPS = [[7.95, 1], [14.5, COUNT_IN], [Infinity, 2.5]]; // below this many feet, inches an arrow: a longer putt breaks more
export const SQUARE = 3 * FT;
export const DT = 1 / 200;

const KG = 5 / 7 * G;
const CUP_IN = 2.125;
const PAST_FT = 1;
const WILD_DEG = 45; // past this, the advice gives no inches
const SOLVE_PAST = 18 * IN;
const OFF_GREEN = 3;
const MAX_STEPS = 12000;
const S7_LONG = [[25, 12], [Infinity, 6]];
const S11_HCP = [3, 8, 13];
const S11_THREE = [[25, [9.43, 15.08, 16.2]], [Infinity, [19.61, 25.59, 26.9]]];
const SHORT_THREE = 2;
// The level a round was putted at: most putts, key, first handicap of the group, name, tagline. A scale of our own, for fun.
export const LEVELS = [
  [12, "tour", null, "Tour Pro", "Quit your job. Tell your boss we said so."],
  [13, "scratch", 0, "Scratch", "Your friends have stopped betting you."],
  [14, "1-5", 1, "The Stick", "Nobody in your group offers you strokes."],
  [15, "6-10", 6, "The Sandbagger", "And that's the handicap you're telling people?"],
  [16, "11-15", 11, "The Weekend Warrior", "Dangerous on Saturday. Missing by Sunday."],
  [17, "16-20", 16, "The Bogey Machine", "Reliable. In the worst way."],
  [18, "21-25", 21, "The Hack", "The putter says it was you."],
  [19, "26-30", 26, "The Certified Hack", "Somebody yelled fore. On a putt."],
  [Infinity, "30+", null, "The Lawn Mower", "You covered more grass than the greens crew."],
];
const MAJOR_EXTRA = 2; // putts: real golfers take about one more from The Major's distances, and it has no grid to count
const MISS_BEST = 1.4, MISS_SPAN = 2.2; // feet: this close gives the best number of a group, this much farther the worst
const SITE = "doglegdata.com/nine-greens/";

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
/** The putts set the group. The average distance left by the first putts that missed picks the number inside it. */
export function level(mode, putts, missFt = null) {
  const n = putts - (checkMode(mode) === "major" ? MAJOR_EXTRA : 0);
  const [, key, first, name, tagline] = LEVELS.find(([most]) => n <= most);
  const step = missFt === null ? 2 : Math.max(0, Math.min(4, Math.floor(5 * (missFt - MISS_BEST) / MISS_SPAN)));
  return { key, number: first ? first + step : first, name, tagline };
}

// ---------------------------------------------------------------- words
export const oneDecimal = (x) => (halfUp(x * 10) / 10).toFixed(1);

/** "a 12 handicap", "a Tour pro". */
export function golfer({ key, number }) {
  if (number) return `${[8, 11, 18].includes(number) ? "an" : "a"} ${number} handicap`;
  return { tour: "a Tour pro", scratch: "a scratch golfer", "30+": "a 30-plus handicap" }[key];
}
export function resultLine(mode, putts, missFt = null, course = null) {
  return `You putted like ${golfer(level(mode, putts, missFt))} ${course ? `at ${course}.` : "on today's mix."}`;
}
export function shareText(mode, scores, day, missFt = null, course = null) {
  const major = checkMode(mode) === "major", putts = scores.reduce((a, b) => a + b, 0), lv = level(mode, putts, missFt);
  const name = major ? "Nine Greens, The Major" : "Nine Greens";
  const where = course ? `${name} at ${course}` : major ? `${name} on the Saturday mix` : `${name}, the Saturday mix`;
  const dots = scores.map((s) => (s === 1 ? "🔴" : s === 2 ? "🟢" : "⚪")).join("");
  const nick = lv.key === "tour" || lv.key === "scratch" ? "" : `: ${lv.name}`;
  return `${where}: ${putts} putts\n${dots}\nI putted like ${golfer(lv)}${nick}. Your turn.\n${SITE}?d=${day}${major ? "&m=major" : ""}`;
}
export function rankLine(putts, totals) {
  let n = 0, worse = 0, same = 0;
  for (const [t, c] of Object.entries(totals)) {
    n += c;
    if (Number(t) > putts) worse += c;
    if (Number(t) === putts) same += c;
  }
  if (n < 50) return "You are one of the first 50 today.";
  return `Better than ${Math.min(99, Math.floor((200 * worse + 100 * same + n) / (2 * n)))} of 100 players today`;
}

// ---------------------------------------------------------------- help and coaching
export const arrows = (slopePct) => (slopePct < 0.5 ? 0 : Math.min(4, halfUp(slopePct)));
export const sideValue = (deg) => (deg < 22.5 ? 0 : deg < 67.5 ? 0.5 : 1);
export const playsLikeFt = (ft, riseIn, stimp) => ft + riseIn * KG * IN / decelLevel(stimp) / FT;
export const dotSpeed = (dotFt, stimp) => Math.sqrt(2 * decelLevel(stimp) * (dotFt + PAST_FT) * FT);

/** Pace and aim, each against the putt that goes in. Degrees count up to the left. The words give inches at the hole. */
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
  return { pace, aim, text: `Pace: ${said}. Aim: ${turn}.` };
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

/** The ball from `ball` at velocity `v`, m/s, to a stop or the cup. Path rows are t, x, y, speed. */
export function roll(ground, ball, v, hole = null, stimp = 10) {
  const dec = decelLevel(stimp);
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
      if (off < RH && sp <= VC0 * (1 - (off / RH) * (off / RH))) {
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
export function solve(ground, ball, hole, stimp) {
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
    if (roll(ground, ball, [v * Math.cos(a), v * Math.sin(a)], hole, stimp).holed) {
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
export const countIn = (ft) => COUNT_STEPS.find(([below]) => ft < below)[1];

/** Inches left of the hole that the start line `v` points at. Minus is right of it. */
export function breakIn(ball, hole, v) {
  const dx = hole[0] - ball[0], dy = hole[1] - ball[1], turn = Math.atan2(dx * v[1] - dy * v[0], dx * v[0] + dy * v[1]);
  return hyp(dx, dy) * Math.tan(turn) / IN;
}

/** Which way a putt breaks when it has to start `aimIn` inches left of the hole. Null when the line stays inside the hole. */
export const sideWord = (aimIn) => (Math.abs(aimIn) < CUP_IN ? null : aimIn > 0 ? "right" : "left");

/** The lesson: arrows in the squares from the cup's back to the ball's. Plus means aim left. */
export function countRead(ground, ball, hole) {
  const dx = hole[0] - ball[0], dy = hole[1] - ball[1], d = hyp(dx, dy), ux = dx / d, uy = dy / d;
  const squares = [];
  for (let c = d; c + SQUARE / 2 > 0; c -= SQUARE) {
    const [gx, gy] = squareSlope(ground, ball, ux, uy, c, 0);
    const across = gy * ux - gx * uy, along = gx * ux + gy * uy;
    const s = arrows(100 * hyp(gx, gy)) * sideValue(Math.atan2(Math.abs(across), Math.abs(along)) * 180 / Math.PI);
    squares.push(across > 0 || s === 0 ? s : -s);
  }
  const count = squares.reduce((a, b) => a + b, 0);
  return { squares, count, aim_in: count * countIn(d / FT) };
}

// ---------------------------------------------------------------- the day and the address
/** Days since 1970 for YYYYMMDD, or null when it is no date. */
export function dayNumber(s) {
  if (!/^[0-9]{8}$/.test(s)) return null;
  const y = +s.slice(0, 4), m = +s.slice(4, 6), d = +s.slice(6), t = new Date(0);
  t.setUTCFullYear(y, m - 1, d);
  return y > 0 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.getTime() / 864e5 : null;
}
export function dayEntry(calendar, day) {
  const { days } = calendar, n = dayNumber(day) - dayNumber(days[0].date);
  return n < 0 ? null : days[n % days.length];
}
export function stateFromUrl(qs, launch, today) {
  const q = new URLSearchParams(qs), get = (k) => q.get(k) ?? "";
  const s = { d: today, m: "regular", r: "" };
  if (dayNumber(get("d")) !== null && launch <= get("d") && get("d") <= today) s.d = get("d");
  if (["major", "practice"].includes(get("m"))) s.m = get("m");
  if (s.m !== "practice" && /^[1-9]{1,9}$/.test(get("r"))) s.r = get("r");
  return s;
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
