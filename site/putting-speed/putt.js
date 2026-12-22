/*
 * Tool 012, putting speed lab: browser port of analysis/012-putting-speed/putt.py.
 * One ES module, no dependencies. Same names in camelCase; result fields keep Python's
 * snake_case so the parity fixture compares key for key. null stands for Python's None.
 *
 *   putt.py               putt.js
 *   decel_level()         decelLevel(stimp)
 *   rho_g()               rhoG(stimp)
 *   decel()               decel(stimp, slopePct)
 *   stops()               stops(stimp, slopePct)
 *   no_stop_grade_pct()   noStopGradePct(stimp)
 *   no_stop_slope_deg()   noStopSlopeDeg(stimp)
 *   launch_speed()        launchSpeed(stimp, lengthM, rollM, slopePct)
 *   hole_speed()          holeSpeed(stimp, rollM, slopePct)
 *   capture_speed()       captureSpeed(offsetM)
 *   effective_width()     effectiveWidth(v)
 *   max_roll_past()       maxRollPast(stimp, slopePct, offsetM)
 *   roll_past()           rollPast(stimp, lengthM, v0, slopePct)
 *   plan()                plan(stimp, lengthM, rollM, slopePct, offsetM)
 */

export class ValueError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValueError";
  }
}

export const VS = 1.83; // m/s, Stimpmeter exit speed, calculated (S1, S2)
export const G = 9.81;
export const FT = 0.3048;
export const IN = 0.0254;
export const VC0 = 1.63; // m/s, capture speed at center, flagstick out (S6, S7)
export const RH = 0.054; // m, hole radius (S6, S7, S9)
export const BALL_D_M = 0.04267; // S8
export const HOLE_D_M = 0.108; // S9

export const STIMP = Object.freeze([6.0, 14.0]);
export const LENGTH_M = Object.freeze([0.3048, 18.288]);
export const SLOPE_PCT = Object.freeze([-10.0, 10.0]);
export const ROLL_M = Object.freeze([0.0, 2.4384]);
export const OFFSET_M = Object.freeze([0.0, RH]);
export const SPEED_MPS = Object.freeze([0.0, 10.0]);

export const DEFAULTS = Object.freeze({ stimp: 10.0, length_m: 3.048, slope_pct: 0.0, roll_m: 0.4318, offset_m: 0.0 });
export const LADDER_IN = Object.freeze([0, 6, 17, 18, 36, 72]);
export const STROKE_STIMPS = Object.freeze([8.0, 10.0, 12.0]);
export const SLOPE_PANEL_PCT = Object.freeze([-4.0, -2.0, 0.0, 2.0, 4.0]);
export const HOLE_GRADE_GUIDE_PCT = 3.0; // S16

export const CLAIMS = Object.freeze([
  Object.freeze({ key: "pelz", roll_m: 0.4318, who: "Dave Pelz", kind: "vendor claim",
    source: "S10 (Pelz Golf, 17 in past the hole; no data shown)" }),
  Object.freeze({ key: "broadie", roll_m: 0.4572, who: "Mark Broadie", kind: "model assumption",
    source: "S13 (Broadie's Tour model fixes the target at 1.5 ft past)" }),
  Object.freeze({ key: "hyvarinen", roll_m: 0.5, who: "Martin Hyvärinen", kind: "model output",
    source: "S11 (3 m putt, stimp 10, 2% slope: 0.5 m past)" }),
]);

export const MPS_TO_MPH = 1 / 0.44704;

const ROLL_FACTOR = 5 / 7;

// ------------------------------------------------------------------ input checks

function num(x, name, lo, hi) {
  if (typeof x !== "number") throw new ValueError(`${name} must be a number, got ${String(x)}`);
  if (!Number.isFinite(x)) throw new ValueError(`${name} must be finite, got ${x}`);
  if (x < lo || x > hi) throw new ValueError(`${name} ${x} is outside ${lo} to ${hi}`);
  return x;
}
const chkStimp = (s) => num(s, "stimp", STIMP[0], STIMP[1]);
const chkSlope = (p) => num(p, "slope_pct", SLOPE_PCT[0], SLOPE_PCT[1]);
const chkLength = (d) => num(d, "length_m", LENGTH_M[0], LENGTH_M[1]);
const chkRoll = (r) => num(r, "roll_m", ROLL_M[0], ROLL_M[1]);
const chkOffset = (o) => num(o, "offset_m", OFFSET_M[0], OFFSET_M[1]);
const chkSpeed = (v, name) => num(v, name, SPEED_MPS[0], SPEED_MPS[1]);

// ------------------------------------------------------------------ deceleration

export function decelLevel(stimp) {
  const s = chkStimp(stimp);
  return VS ** 2 / (2 * FT * s);
}

export function rhoG(stimp) {
  return decelLevel(stimp) / (ROLL_FACTOR * G);
}

function rawDecel(s, p) {
  const phi = Math.atan(p / 100);
  return ROLL_FACTOR * G * (rhoG(s) * Math.cos(phi) + Math.sin(phi));
}

export function decel(stimp, slopePct = 0) {
  const s = chkStimp(stimp), p = chkSlope(slopePct);
  return rawDecel(s, p);
}

export function stops(stimp, slopePct = 0) {
  return decel(stimp, slopePct) > 0;
}

export function noStopGradePct(stimp) {
  return 100 * rhoG(stimp);
}

export function noStopSlopeDeg(stimp) {
  return (Math.atan(rhoG(stimp)) * 180) / Math.PI;
}

// ------------------------------------------------------------------ speeds

export function launchSpeed(stimp, lengthM, rollM, slopePct = 0) {
  const s = chkStimp(stimp), d = chkLength(lengthM), r = chkRoll(rollM), p = chkSlope(slopePct);
  const a = rawDecel(s, p);
  if (!(a > 0)) return null;
  return Math.sqrt(2 * a * (d + r));
}

export function holeSpeed(stimp, rollM, slopePct = 0) {
  const s = chkStimp(stimp), r = chkRoll(rollM), p = chkSlope(slopePct);
  const a = rawDecel(s, p);
  if (!(a > 0)) return null;
  return Math.sqrt(2 * a * r);
}

export function captureSpeed(offsetM = 0) {
  const o = chkOffset(offsetM);
  return VC0 * (1 - (o / RH) ** 2);
}

export function effectiveWidth(v) {
  const x = chkSpeed(v, "v");
  if (x < VC0) return 2 * RH * Math.sqrt(1 - x / VC0);
  return 0.0;
}

export function maxRollPast(stimp, slopePct = 0, offsetM = 0) {
  const s = chkStimp(stimp), p = chkSlope(slopePct);
  const vc = captureSpeed(offsetM);
  const a = rawDecel(s, p);
  if (!(a > 0)) return null;
  return vc ** 2 / (2 * a);
}

export function rollPast(stimp, lengthM, v0, slopePct = 0) {
  const s = chkStimp(stimp), d = chkLength(lengthM), p = chkSlope(slopePct);
  const v = chkSpeed(v0, "v0");
  const a = rawDecel(s, p);
  if (!(a > 0)) return null;
  return v ** 2 / (2 * a) - d;
}

// ------------------------------------------------------------------ plan

export function plan(stimp, lengthM, rollM, slopePct = 0, offsetM = 0) {
  const s = chkStimp(stimp), d = chkLength(lengthM), r = chkRoll(rollM), p = chkSlope(slopePct), o = chkOffset(offsetM);
  const vc = captureSpeed(o);
  const ok = stops(s, p);
  const out = {
    status: ok ? "ok" : "no_stop",
    decel: decel(s, p),
    rho_g: rhoG(s),
    no_stop_grade_pct: noStopGradePct(s),
    capture_speed: vc,
    steep_hole: Math.abs(p) > HOLE_GRADE_GUIDE_PCT,
  };
  let v0 = null;
  if (ok) {
    v0 = launchSpeed(s, d, r, p);
    const vh = holeSpeed(s, r, p);
    Object.assign(out, {
      launch_speed: v0,
      hole_speed: vh,
      max_roll_past_m: maxRollPast(s, p, o),
      captured: vh <= vc,
      effective_width_m: effectiveWidth(vh),
    });
  } else {
    Object.assign(out, { launch_speed: null, hole_speed: null, max_roll_past_m: null, captured: null, effective_width_m: null });
  }

  out.ladder = LADDER_IN.map((k) => {
    const rm = k * IN;
    if (!ok) return { roll_in: k, roll_m: rm, launch_speed: null, hole_speed: null, effective_width_m: null, captured: null };
    const lvh = holeSpeed(s, rm, p);
    return { roll_in: k, roll_m: rm, launch_speed: launchSpeed(s, d, rm, p), hole_speed: lvh,
      effective_width_m: effectiveWidth(lvh), captured: lvh <= vc };
  });

  out.same_stroke = ok
    ? STROKE_STIMPS.map((gs) => ({ stimp: gs, stops: stops(gs, p), roll_past_m: rollPast(gs, d, v0, p) }))
    : [];

  out.slope_panel = SLOPE_PANEL_PCT.map((gp) => ({
    slope_pct: gp,
    stops: stops(s, gp),
    launch_speed: launchSpeed(s, d, r, gp),
    hole_speed: holeSpeed(s, r, gp),
    same_stroke_roll_past_m: ok ? rollPast(s, d, v0, gp) : null,
  }));
  return out;
}
