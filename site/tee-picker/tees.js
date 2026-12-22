/*
 * Tool 013 model, browser port of analysis/013-tee-picker/tees.py. Contract: analysis/013-tee-picker/CONTRACT.md.
 * Tee It Forward bands (S1), Longleaf roll and club carry (S5), R&A drive averages (S7).
 * Course Handicap comes from tool 009's module, imported read only.
 * tests/parity.mjs replays the Python fixture against this file.
 */

import { ValueError, courseHandicap, roundHandicap } from "../shots-received/shots.js";

export { ValueError };

const freezeRows = (rows) => Object.freeze(rows.map((r) => Object.freeze(r)));

export const CHART = freezeRows([
  [100, 2100, 2300], [125, 2800, 3000], [150, 3500, 3700], [175, 4400, 4600],
  [200, 5200, 5400], [225, 5800, 6000], [250, 6200, 6400], [275, 6700, 6900],
]); // S1
export const ROLL = freezeRows([[100, 25], [125, 25], [150, 23], [175, 23], [200, 20], [225, 20], [250, 15], [275, 15]]); // S5
export const CLUBS = freezeRows([
  ["driver", 100], ["3w", 90], ["3h", 84], ["4i", 79], ["5i", 74], ["6i", 69], ["7i", 64],
  ["8i", 59], ["9i", 54], ["pw", 50], ["gw", 46], ["sw", 42], ["lw", 39],
]); // S5
export const RA_DRIVE_YD = Object.freeze({
  men: Object.freeze({ u6: 239.2, "6-12": 219.8, "13-20": 200.0, "21+": 176.6 }),
  women: Object.freeze({ u6: 196.7, "6-12": 177.5, "13-20": 155.0, "21-28": 141.5, "29+": 119.8 }),
}); // S7
export const DEFAULT_SETS = freezeRows([["Tips", 6800], ["Back", 6000], ["Middle", 5200], ["Forward", 4400], ["Family", 3600]]); // S4
export const DEFAULT_DRIVE_YD = 225;
export const DRIVE_INPUT = Object.freeze([100.0, 300.0]);
export const SET_YARDS = Object.freeze([1500.0, 8000.0]);
export const PAR4_INPUT = Object.freeze([150.0, 600.0]);
export const MAX_SETS = 6;
export const PAR4_SCALE = 361 / 5618; // S5
const ROW_EPS = 1e-9;
const TIE_YD = 1e-6;
const CLUB_EPS = 1e-9;

// ---------------------------------------------------------------- validation

function num(x, name) {
  if (typeof x !== "number") throw new ValueError(`${name} must be a number, got ${x}`);
  if (!Number.isFinite(x)) throw new ValueError(`${name} must be finite, got ${x}`);
  return x;
}
function within(x, rng, name) {
  x = num(x, name);
  if (!(x >= rng[0] && x <= rng[1])) throw new ValueError(`${name} ${x} is outside ${rng[0]} to ${rng[1]}`);
  return x;
}
const drive = (d) => within(d, DRIVE_INPUT, "drive");

// ---------------------------------------------------------------- model

const lerp = (x, x0, x1, a, b) => a + ((x - x0) / (x1 - x0)) * (b - a);

export function band(d) {
  d = drive(d);
  const top = CHART[CHART.length - 1];
  let lo = null, hi = null, exact = false, clamped = null;
  if (d > top[0]) {
    [lo, hi, exact, clamped] = [top[1], top[2], true, "high"];
  } else {
    const row = CHART.find((r) => Math.abs(d - r[0]) <= ROW_EPS);
    if (row) [lo, hi, exact] = [row[1], row[2], true];
    else {
      for (let i = 0; i + 1 < CHART.length; i++) {
        const r0 = CHART[i], r1 = CHART[i + 1];
        if (r0[0] < d && d < r1[0]) {
          lo = lerp(d, r0[0], r1[0], r0[1], r1[1]);
          hi = lerp(d, r0[0], r1[0], r0[2], r1[2]);
          break;
        }
      }
    }
  }
  return { drive_yd: d, lo_yd: lo, hi_yd: hi, mid_yd: (lo + hi) / 2, exact, clamped };
}

export function verdict(yards, b) {
  const y = num(yards, "set length");
  if (y < b.lo_yd) return { status: "short", gap_yd: b.lo_yd - y };
  if (y > b.hi_yd) return { status: "long", gap_yd: y - b.hi_yd };
  return { status: "in", gap_yd: 0 };
}

export function rollAt(carry) {
  const c = num(carry, "carry");
  if (c <= ROLL[0][0]) return ROLL[0][1];
  if (c >= ROLL[ROLL.length - 1][0]) return ROLL[ROLL.length - 1][1];
  for (let i = 0; i + 1 < ROLL.length; i++) {
    const [c0, r0] = ROLL[i], [c1, r1] = ROLL[i + 1];
    if (c0 <= c && c <= c1) return c === c1 ? r1 : lerp(c, c0, c1, r0, r1);
  }
  throw new Error("unreachable");
}

export function carryFromTotal(total) {
  const t = drive(total);
  const g = ROLL.map(([c, r]) => [c, c + r]);
  if (t <= g[0][1]) return t - ROLL[0][1];
  if (t >= g[g.length - 1][1]) return t - ROLL[ROLL.length - 1][1];
  for (let i = 0; i + 1 < g.length; i++) {
    const [c0, t0] = g[i], [c1, t1] = g[i + 1];
    if (t0 <= t && t <= t1) return t === t1 ? c1 : lerp(t, t0, t1, c0, c1);
  }
  throw new Error("unreachable");
}

export function defaultPar4(yards) {
  const y = within(yards, SET_YARDS, "set length");
  const p = Math.floor((y * 361) / 5618 + 0.5);
  return Math.min(Math.max(p, PAR4_INPUT[0]), PAR4_INPUT[1]);
}

export function approach(total, par4) {
  const t = drive(total);
  const p = within(par4, PAR4_INPUT, "par 4");
  const carry = carryFromTotal(t);
  const left = p - t;
  const out = { carry_yd: carry, left_yd: left, state: "club", club: null, club_carry_yd: null, partial: false };
  if (left <= 0) {
    out.state = "reach";
    return out;
  }
  if (left > (CLUBS[1][1] / 100) * carry) {
    out.state = "beyond";
    return out;
  }
  const options = CLUBS.slice(1).map(([k, pct]) => [k, (pct / 100) * carry]);
  const best = Math.min(...options.map(([, c]) => Math.abs(c - left)));
  for (const [k, c] of options) {
    if (Math.abs(c - left) <= best + CLUB_EPS) {
      out.club = k;
      out.club_carry_yd = c;
      break;
    }
  }
  out.partial = left < (CLUBS[CLUBS.length - 1][1] / 100) * carry - CLUB_EPS;
  return out;
}

function oneSet(s, i) {
  let name, yards, par4;
  if (Array.isArray(s) && (s.length === 2 || s.length === 3)) [name, yards, par4] = s;
  else if (s && typeof s === "object" && "name" in s && "yards" in s) ({ name, yards, par4 } = s);
  else throw new ValueError(`set ${i} needs a name and yards`);
  yards = within(yards, SET_YARDS, "set length");
  if (par4 !== undefined && par4 !== null) par4 = within(par4, PAR4_INPUT, "par 4");
  else par4 = null;
  return [name, yards, par4];
}

export function plan(d, sets) {
  const b = band(d);
  if (!Array.isArray(sets)) throw new ValueError("sets must be a list");
  if (sets.length < 1 || sets.length > MAX_SETS) throw new ValueError(`need 1 to ${MAX_SETS} sets, got ${sets.length}`);
  const rows = sets.map((s, i) => {
    const [name, yards, par4] = oneSet(s, i);
    const v = verdict(yards, b);
    const p4 = par4 !== null ? par4 : defaultPar4(yards);
    return { name, yards, status: v.status, gap_yd: v.gap_yd, par4_yd: p4, par4_default: par4 === null, approach: approach(b.drive_yd, p4) };
  });
  const ins = rows.map((r, i) => (r.status === "in" ? i : -1)).filter((i) => i >= 0);
  const pool = ins.length ? ins : rows.map((_, i) => i);
  const key = (i) => (ins.length ? Math.abs(rows[i].yards - b.mid_yd) : rows[i].gap_yd);
  let pick = pool[0];
  for (const i of pool.slice(1)) {
    const k = key(i), kb = key(pick);
    if (k < kb - TIE_YD || (Math.abs(k - kb) <= TIE_YD && rows[i].yards < rows[pick].yards)) pick = i;
  }
  return { band: b, sets: rows, pick };
}

export function driveForBand(group, key) {
  if (typeof group !== "string" || !Object.prototype.hasOwnProperty.call(RA_DRIVE_YD, group)) throw new ValueError(`unknown group ${group}`);
  if (typeof key !== "string" || !Object.prototype.hasOwnProperty.call(RA_DRIVE_YD[group], key)) throw new ValueError(`unknown band ${key} for ${group}`);
  return RA_DRIVE_YD[group][key];
}

function tee(t, name) {
  if (!t || typeof t !== "object" || !["cr", "slope", "par"].every((k) => k in t)) throw new ValueError(`${name} needs cr, slope and par`);
  return t;
}

export function compareSets(index, a, b) {
  a = tee(a, "set a");
  b = tee(b, "set b");
  const chA = courseHandicap(index, a.cr, a.slope, a.par);
  const chB = courseHandicap(index, b.cr, b.slope, b.par);
  return { ch_a: chA, ch_b: chB, ch_a_round: roundHandicap(chA), ch_b_round: roundHandicap(chB), change: chB - chA, par_diff: b.par - a.par };
}
