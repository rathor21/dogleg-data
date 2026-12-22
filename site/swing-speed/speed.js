/*
 * Tool 021, swing speed gain calculator: browser port of analysis/021-swing-speed/speed.py. Driver club speed now
 * and a gain in mph, the carry and total from the 004 ball flight model (amateur driver preset, MODELED, S8) read
 * through table.js, the gains as the page prints them, yards per mph, strokes a round (S16) and the URL state.
 * tests/parity.mjs replays export.py's fixture against this file to 1e-9. Change one, change both.
 */

import { TABLE } from "./table.js";

export const SPEED_MPH = Object.freeze([75, 125]);
export const GAIN_MPH = Object.freeze([1, 15]);
export const TABLE_MPH = Object.freeze([75, 140]);
export const SMASH_RANGE = Object.freeze([1.3, 1.52]);
export const KINDS = Object.freeze(["club", "ball"]);
export const UNITS = Object.freeze(["yd", "m"]);
export const DEFAULT_SPEED = 94;
export const DEFAULT_GAIN = 5;
export const DEFAULT_SMASH = 1.44;
export const DEFAULT_KIND = "club";
export const DEFAULT_UNITS = "yd";
export const GAIN_PRESETS = Object.freeze([2, 5, 10]);
export const STROKES_PER_YD_HOLE = Object.freeze({ amateur: 0.007, tour: 0.005 });
export const DRIVES_PER_ROUND = 14;
export const TOUR_FROM_MPH = 110;
export const YD_M = 0.9144;

const row = (...r) => Object.freeze(r);
export const LADDER = Object.freeze([
  row("men-scratch", "Men scratch or better", 110, 161, "S9"),
  row("men-5", "Men 5 handicap", 101, 147, "S9"),
  row("men-10", "Men 10 handicap", 95, 138, "S9"),
  row("men-avg", "Men average (14.5)", 94, 133, "S9"),
  row("men-bogey", "Men bogey", 92, 131, "S9"),
  row("women-scratch", "Women scratch or better", 90, 131, "S9"),
  row("women-5", "Women 5 handicap", 87, 125, "S9"),
  row("women-10", "Women 10 handicap", 83, 119, "S9"),
  row("women-15", "Women 15 handicap", 79, 111, "S9"),
  row("pga", "PGA Tour", 115, 171, "S10"),
  row("lpga", "LPGA Tour", 96, 143, "S10"),
]);

export class ValueError extends Error {
  constructor(msg) {
    super(msg);
    this.name = "ValueError";
  }
}

// ------------------------------------------------------------------ checks

function real(x, name) {
  if (typeof x !== "number") throw new ValueError(`${name} must be a number, got ${String(x)}`);
  if (!Number.isFinite(x)) throw new ValueError(`${name} must be finite, got ${x}`);
  return x;
}
function whole(x, name, lo, hi) {
  real(x, name);
  if (!Number.isInteger(x)) throw new ValueError(`${name} must be a whole number, got ${x}`);
  if (!(lo <= x && x <= hi)) throw new ValueError(`${name} ${x} mph is outside ${lo} to ${hi} mph`);
  return x;
}
function smash_(s) {
  real(s, "smash");
  if (!(SMASH_RANGE[0] <= s && s <= SMASH_RANGE[1])) throw new ValueError(`smash ${s} is outside 1.30 to 1.52`);
  return s;
}
function choice(v, allowed, name) {
  if (typeof v !== "string" || !allowed.includes(v)) throw new ValueError(`unknown ${name} ${String(v)}`);
  return v;
}

// ------------------------------------------------------------------ rounding

/** abs(x) rounded to 9 decimals, then half up to dp decimals, as a whole number of 10^-dp units (speed.py _scaled). */
function scaled(x, dp) {
  const [w, frac] = Math.abs(x).toFixed(9).split(".");
  const n = Number(w) * 1e9 + Number(frac);
  const unit = 10 ** (9 - dp);
  const a = n + Math.floor(unit / 2);
  return (a - (a % unit)) / unit;
}

export function roundHalfUp(x, dp = 0) {
  real(x, "x");
  if (typeof dp !== "number" || !Number.isInteger(dp) || dp < 0 || dp > 9) throw new ValueError(`dp must be a whole number from 0 to 9, got ${dp}`);
  const k = scaled(x, dp);
  if (k === 0) return 0;
  const v = k / 10 ** dp;
  return x < 0 ? -v : v;
}

/** x half up to one decimal, as text: "2.0". */
const text1 = (x) => {
  const k = scaled(x, 1);
  return `${Math.floor(k / 10)}.${k % 10}`;
};

// ------------------------------------------------------------------ the model

const BY_MPH = new Map(TABLE.map((r) => [r[0], r]));

/** Carry and total in yards for the 004 amateur driver at a whole club speed in TABLE_MPH. MODELED (S8). */
export function model(clubMph) {
  whole(clubMph, "club speed", TABLE_MPH[0], TABLE_MPH[1]);
  const r = BY_MPH.get(clubMph);
  return { carry_yd: r[1], total_yd: r[2] };
}

export function ballFromClub(clubMph, smash) {
  whole(clubMph, "club speed", TABLE_MPH[0], TABLE_MPH[1]);
  return roundHalfUp(clubMph * smash_(smash));
}

export function clubFromBall(ballMph, smash) {
  real(ballMph, "ball speed");
  if (!Number.isInteger(ballMph) || ballMph < 0) throw new ValueError(`ball speed must be a whole number, got ${ballMph}`);
  const cs = roundHalfUp(ballMph / smash_(smash));
  if (!(SPEED_MPH[0] <= cs && cs <= SPEED_MPH[1])) throw new ValueError(`${ballMph} mph ball speed at smash ${smash} is ${cs} mph club speed, outside ${SPEED_MPH[0]} to ${SPEED_MPH[1]} mph`);
  return cs;
}

/** The whole ball speeds that convert to a club speed inside SPEED_MPH at this smash, as [lo, hi]. */
export function ballRange(smash) {
  const s = smash_(smash);
  let lo = Math.floor(SPEED_MPH[0] * s) - 2;
  while (roundHalfUp(lo / s) < SPEED_MPH[0]) lo++;
  let hi = Math.ceil(SPEED_MPH[1] * s) + 2;
  while (roundHalfUp(hi / s) > SPEED_MPH[1]) hi--;
  return [lo, hi];
}

const dist = (yd, units) => (units === "m" ? roundHalfUp(yd * YD_M) : roundHalfUp(yd));

export function answer(speed, gain, smash = DEFAULT_SMASH, kind = DEFAULT_KIND, units = DEFAULT_UNITS) {
  choice(kind, KINDS, "kind");
  choice(units, UNITS, "units");
  const s = smash_(smash);
  const g = whole(gain, "gain", GAIN_MPH[0], GAIN_MPH[1]);
  let clubNow, ballNow, ballAfter;
  if (kind === "club") {
    clubNow = whole(speed, "club speed", SPEED_MPH[0], SPEED_MPH[1]);
    ballNow = ballFromClub(clubNow, s);
    ballAfter = ballFromClub(clubNow + g, s);
  } else {
    clubNow = clubFromBall(speed, s);
    ballNow = speed;
    ballAfter = roundHalfUp(ballNow + g * s);
  }
  const clubAfter = clubNow + g;
  const now = model(clubNow), after = model(clubAfter);
  const carryNow = dist(now.carry_yd, units), carryAfter = dist(after.carry_yd, units);
  const totalNow = dist(now.total_yd, units), totalAfter = dist(after.total_yd, units);
  const carryGain = carryAfter - carryNow, totalGain = totalAfter - totalNow;
  const totalGainYd = roundHalfUp(after.total_yd) - roundHalfUp(now.total_yd);
  const strokes = text1(totalGainYd * (STROKES_PER_YD_HOLE.amateur * DRIVES_PER_ROUND));
  const tour = clubNow >= TOUR_FROM_MPH ? text1(totalGainYd * (STROKES_PER_YD_HOLE.tour * DRIVES_PER_ROUND)) : null;
  const word = strokes === "1.0" ? "stroke" : "strokes";
  return {
    club_now: clubNow, club_after: clubAfter, ball_now: ballNow, ball_after: ballAfter,
    carry_now: carryNow, carry_after: carryAfter, carry_gain: carryGain,
    total_now: totalNow, total_after: totalAfter, total_gain: totalGain,
    total_gain_yd: totalGainYd,
    per_mph_carry: text1(carryGain / g), per_mph_total: text1(totalGain / g),
    strokes_round: strokes, strokes_round_tour: tour,
    headline: `+${g} mph: about ${totalGain} ${units} longer, worth about ${strokes} ${word} a round`,
  };
}

// ------------------------------------------------------------------ URL state

const DIGITS = /^[0-9]+$/;
const SMASH_TEXT = /^[0-9]\.[0-9]{1,2}$/;

/** First value of each key, decoded by URLSearchParams: "+" is a space, percent escapes decode as UTF-8. */
function query(qs) {
  const out = new Map();
  for (const [k, v] of new URLSearchParams(typeof qs === "string" ? qs : "")) if (!out.has(k)) out.set(k, v);
  return out;
}
/** A whole number from ASCII digits (leading zeros allowed), else null. */
const int = (v) => (v !== undefined && DIGITS.test(v) ? Number(v) : null);

export function stateFromUrl(qs) {
  const q = query(qs);
  const kind = KINDS.includes(q.get("k")) ? q.get("k") : DEFAULT_KIND;
  const units = UNITS.includes(q.get("u")) ? q.get("u") : DEFAULT_UNITS;
  let smash = DEFAULT_SMASH;
  const st = q.get("s");
  if (st !== undefined && SMASH_TEXT.test(st) && SMASH_RANGE[0] <= Number(st) && Number(st) <= SMASH_RANGE[1]) smash = Number(st);
  const v = int(q.get("v"));
  let speed;
  if (kind === "club") speed = v !== null && SPEED_MPH[0] <= v && v <= SPEED_MPH[1] ? v : DEFAULT_SPEED;
  else {
    speed = roundHalfUp(DEFAULT_SPEED * smash);
    if (v !== null && v <= 1e6) {
      try {
        clubFromBall(v, smash);
        speed = v;
      } catch (e) {
        if (!(e instanceof ValueError)) throw e;
      }
    }
  }
  const g = int(q.get("g"));
  const gain = g !== null && GAIN_MPH[0] <= g && g <= GAIN_MPH[1] ? g : DEFAULT_GAIN;
  return { kind, units, smash, speed, gain };
}

/** Smash as the page and the share link print it: two decimals. */
export function smashText(smash) {
  const k = scaled(smash_(smash), 2);
  return `${Math.floor(k / 100)}.${String(k % 100).padStart(2, "0")}`;
}

/** The share link's query string: every input, in a fixed key order. */
export const urlFromState = (st) => `k=${st.kind}&v=${st.speed}&g=${st.gain}&s=${smashText(st.smash)}&u=${st.units}`;
