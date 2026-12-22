/*
 * Tool 017 model, browser port of analysis/017-putt-start-line/startline.py. Contract:
 * analysis/017-putt-start-line/CONTRACT.md. Start direction 0.83 face + 0.17 path (S1, S5); a normal spread of
 * starts (S1, S10); the hole's effective width at the hole speed (012 S6, here S17).
 * tests/parity.mjs replays the Python fixture against this file.
 */

export class ValueError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValueError";
  }
}

const freezeAll = (rows) => Object.freeze(rows.map((r) => Object.freeze(r)));

// S1, S5: face and path share; S2 to S6 give 0.80 to 0.92. S1: impact point, deg per mm.
export const WF = 0.83;
export const WF_RANGE = Object.freeze([0.8, 0.92]);
export const IMPACT_DEG_PER_MM = 0.034;

// 012 S1, S6, S9 and S16: hole radius, capture speed, Stimpmeter exit speed; one foot and one inch in metres
export const RH = 0.054;
export const VC = 1.63;
export const VS = 1.83;
export const FT = 0.3048;
export const IN = 0.0254;

export const SPEEDS = Object.freeze({ dying: 0.0, firm: 0.69 });
export const PRESETS = freezeAll([["tour", 0.39, "S1"], ["elite", 0.59, "S1"], ["hcp10", 0.81, "S1"], ["amateur", 0.87, "S10"]]);

export const LEN_M = Object.freeze([0.5, 6.1]);
export const URL_M = Object.freeze([0.5, 6.0]);
export const LEN_FT = Object.freeze([2, 20]);
export const FACE = Object.freeze([-3.0, 3.0]);
export const PATH = Object.freeze([-5.0, 5.0]);
export const SD = Object.freeze([0.2, 2.0]);
export const DEFAULT_FT = 10;
export const DEFAULT_M = 3.0;
export const DEFAULT_PRESET = "amateur";
export const DEFAULT_SPEED = "firm";
export const LADDER_M = Object.freeze([1, 2, 3, 4, 6]);
export const LADDER_FT = Object.freeze([3, 6, 10, 15, 20]);

// S3: robot table, [ft, largest start angle that holes, face angle at 92%]
export const S3_TOL = freezeAll([[3, 2.8, 2.6], [4, 2.2, 2.02], [5, 1.9, 1.75], [6, 1.6, 1.47], [7, 1.4, 1.29],
  [8, 1.2, 1.1], [9, 1.0, 0.92], [10, 0.9, 0.83], [12, 0.75, 0.69]]);

// ------------------------------------------------------------------ checks

function num(x, name) {
  if (typeof x !== "number") throw new ValueError(`${name} must be a number, got ${String(x)}`);
  if (!Number.isFinite(x)) throw new ValueError(`${name} must be finite, got ${x}`);
  return x;
}
function within(x, box, name) {
  num(x, name);
  if (!(box[0] <= x && x <= box[1])) throw new ValueError(`${name} ${x} outside ${box[0]} to ${box[1]}`);
  return x;
}
function speedOf(speed) {
  if (typeof speed !== "string" || !Object.prototype.hasOwnProperty.call(SPEEDS, speed)) {
    throw new ValueError(`speed must be dying or firm, got ${String(speed)}`);
  }
  return SPEEDS[speed];
}

// ------------------------------------------------------------------ normal tail

/** erfc to double precision: a positive-term series for erf below 2.5, Lentz's continued fraction above. */
export function erfc(x) {
  if (Number.isNaN(x)) return NaN;
  if (x < 0) return 2 - erfc(-x);
  if (x < 2.5) {
    const x2 = x * x;
    let term = x, sum = x;
    for (let n = 1; n < 200; n++) {
      term *= (2 * x2) / (2 * n + 1);
      sum += term;
      if (term < sum * 1e-17) break;
    }
    return 1 - (2 / Math.sqrt(Math.PI)) * Math.exp(-x2) * sum;
  }
  const tiny = 1e-300;
  let f = x, C = x, D = 0;
  for (let k = 1; k < 500; k++) {
    const a = k / 2;
    D = x + a * D;
    D = Math.abs(D) < tiny ? 1 / tiny : 1 / D;
    C = x + a / C;
    if (Math.abs(C) < tiny) C = tiny;
    const delta = C * D;
    f *= delta;
    if (Math.abs(delta - 1) < 1e-16) break;
  }
  return Math.exp(-x * x) / Math.sqrt(Math.PI) / f;
}
/** The upper tail of the standard normal past x. */
const tail = (x) => 0.5 * erfc(x / Math.SQRT2);

// ------------------------------------------------------------------ model

export function startDeg(face, path) {
  within(face, FACE, "face");
  within(path, PATH, "path");
  return WF * face + (1 - WF) * path;
}

export function halfWidthM(speed) {
  return RH * Math.sqrt(1 - speedOf(speed) / VC);
}

export function tolDeg(d, speed) {
  within(d, LEN_M, "d");
  return Math.atan(halfWidthM(speed) / d) * (180 / Math.PI);
}

export function pMake(d, mu, sd, speed) {
  const t = tolDeg(d, speed);
  const m = Math.abs(num(mu, "mu"));
  within(sd, SD, "sd");
  const a = (t - m) / sd;
  const b = (t + m) / sd;
  if (a <= 0) return tail(-a) - tail(b);
  return 1 - tail(a) - tail(b);
}

export function make(d, face, path, sd, speed = "firm") {
  within(d, LEN_M, "d");
  within(face, FACE, "face");
  within(path, PATH, "path");
  within(sd, SD, "sd");
  const w = halfWidthM(speed);
  const start = startDeg(face, path);
  const offset = d * Math.tan(start * (Math.PI / 180));
  return {
    start,
    from_face: WF * face,
    from_path: (1 - WF) * path,
    w_m: w,
    tol: tolDeg(d, speed),
    offset_m: offset,
    miss_m: Math.max(0, Math.abs(offset) - w),
    drops: Math.abs(offset) <= w,
    side: start > 0 ? "right" : start < 0 ? "left" : "centre",
    p: pMake(d, start, sd, speed),
  };
}

// ------------------------------------------------------------------ texts

export function roundHalfUp(x, dp) {
  num(x, "x");
  const k = Math.pow(10, dp);
  const r = Math.floor(Math.abs(x) * k + 0.5) / k;
  return x < 0 ? -r : r;
}
const units = (x, dp) => Math.floor(Math.abs(x) * Math.pow(10, dp) + 0.5);

export function degText(x) {
  num(x, "x");
  const k = units(x, 2);
  if (k === 0) return "straight";
  return `${Math.floor(k / 100)}.${String(k % 100).padStart(2, "0")} deg ${x > 0 ? "right" : "left"}`;
}

export function pctText(p) {
  num(p, "p");
  if (!(p >= 0 && p <= 1)) throw new ValueError(`p ${p} outside 0 to 1`);
  const n = Math.floor(100 * p + 0.5);
  if (n >= 100) return "more than 99 in 100";
  if (n <= 0) return "fewer than 1 in 100";
  return `${n} in 100`;
}

export function missText(m, unit) {
  num(m, "m");
  if (m < 0) throw new ValueError(`m ${m} must not be negative`);
  let k, u;
  if (unit === "m") [k, u] = [units(m * 100, 1), "cm"];
  else if (unit === "ft") [k, u] = [units(m / IN, 1), "in"];
  else throw new ValueError(`unit must be m or ft, got ${String(unit)}`);
  return `${Math.floor(k / 10)}.${k % 10} ${u}`;
}
