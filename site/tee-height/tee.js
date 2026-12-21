/*
 * Tool 010, tee height lab: browser port of analysis/010-tee-height/tee.py.
 * One ES module, no dependencies. The ball flight comes from the 004 lab's model
 * (site/ball-flight/flight.js and its data), used read only through createTee(model, data).
 *
 *   tee.py               tee.js
 *   SETS, constants      SETS, BALL_RADIUS_IN, MM_PER_IN, TEE_INPUT_IN, TESTED_RANGE_IN, ...
 *   shift()              shift(usualIn, newIn, set)              (no model needed)
 *   in_tested_range()    inTestedRange(teeIn)                     (no model needed)
 *   rule_of_thumb_in()   ruleOfThumbIn(faceHeightMm)              (no model needed)
 *   base_delivery()      createTee(model, data).baseDelivery(cs, attack)
 *   tee_shot()           createTee(model, data).teeShot(cs, u, n, {attack, strikeUp, set, levers})
 *   compare()            createTee(model, data).compare(cs, u, n, {attack, strikeUp, set})
 *   modeled_carry_per_inch()  createTee(model, data).modeledCarryPerInch(cs, u, {attack, strikeUp, set})
 *
 * Result fields keep Python's snake_case names so the parity fixture compares key for key.
 * Sensitivities per inch of tee LOWERED come from R22-08 Tables 3, 5 and 6 (SOURCES.md S6).
 * Club speed is held (CONTRACT.md decision 3): shift() reports its slope, nothing applies it.
 */

export class ValueError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValueError";
  }
}

export const BALL_RADIUS_IN = 0.84; // S2
export const MM_PER_IN = 25.4;
export const YD_TO_M = 0.9144;
export const TEE_INPUT_IN = Object.freeze([0.25, 2.5]);
export const TESTED_RANGE_IN = Object.freeze([0.6, 1.669]); // S8 lowest robot height, S4 highest US Open estimate
export const TEE_LENGTH_MAX_IN = 4.0; // S15
export const CLUB_SPEED_MPH = Object.freeze([60.0, 130.0]);
export const ATTACK_DEG = Object.freeze([-5.0, 6.0]);
export const STRIKE_UP_MM = Object.freeze([-10.0, 10.0]);
export const FACE_HEIGHT_MM = Object.freeze([40.0, 71.12]); // S16 caps sole to crown at 71.12 mm
export const DEFAULT_FACE_HEIGHT_MM = 53.0; // S17
const SHIFTED_STRIKE_MM = [-15.0, 15.0];
const SHIFTED_ATTACK_DEG = [-10.0, 10.0];
export const LEVERS = Object.freeze(["both", "strike", "attack", "none"]);
export const DEFAULT_SET = "men_p1_all";

const freeze = (o) => {
  Object.values(o).forEach((v) => Object.freeze(v));
  return Object.freeze(o);
};

export const SETS = freeze({
  men_p1_all: {
    strike_mm_per_in: 4.2,
    attack_deg_per_in: (6 * 1.847 + 3 * 1.69) / 9,
    club_speed_mph_per_in: (6 * 0.630 + 3 * -0.021) / 9,
    carry_yd_per_in: (6 * 15.4 + 3 * 5.94) / 9,
    total_yd_per_in: (6 * 6.57 + 3 * -1.39) / 9,
    n: 9,
    driver_only: false,
    label: "Men Phase I, all 9 (driver; 6 of the 9 slopes include shots off turf)",
    source: "R22-08 Table 3, p.17, 6:3 weighted mean; strike 4.2 mm stated on p.13 (S6)",
  },
  men_p1_driver: {
    strike_mm_per_in: 3.65,
    attack_deg_per_in: 1.69,
    club_speed_mph_per_in: -0.021,
    carry_yd_per_in: 5.94,
    total_yd_per_in: -1.39,
    n: 3,
    driver_only: true,
    label: "Men Phase I, driver only, no turf shots (3 players)",
    source: "R22-08 Table 3, p.17, no-turf group (S6)",
  },
  men_p2: {
    strike_mm_per_in: 2.2,
    attack_deg_per_in: 1.78,
    club_speed_mph_per_in: 0.58,
    carry_yd_per_in: 12.8,
    total_yd_per_in: 6.2,
    n: 7,
    driver_only: false,
    label: "Men Phase II (7 players, driver and 3-wood mixed)",
    source: "R22-08 Table 5, p.21 (S6)",
  },
  women_p2: {
    strike_mm_per_in: 1.6,
    attack_deg_per_in: 1.8,
    club_speed_mph_per_in: 1.3,
    carry_yd_per_in: 27.2,
    total_yd_per_in: 13.0,
    n: 7,
    driver_only: false,
    label: "Women Phase II (7 players, driver and 3-wood mixed)",
    source: "R22-08 Table 6, p.25 (S6)",
  },
});

function num(name, v, lo, hi) {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new ValueError(`${name} must be a finite number, got ${v}`);
  if (lo !== undefined && !(lo <= v && v <= hi)) throw new ValueError(`${name} must be within ${lo} to ${hi}, got ${v}`);
  return v;
}

function setOf(key) {
  if (typeof key !== "string" || !Object.prototype.hasOwnProperty.call(SETS, key)) {
    throw new ValueError(`set must be one of ${Object.keys(SETS).join(", ")}, got ${key}`);
  }
  return SETS[key];
}

/** Change in strike (mm), attack (deg) and club speed (mph) for a tee move. Lowering gives negatives. */
export function shift(usualIn, newIn, set = DEFAULT_SET) {
  const u = num("usual_in", usualIn, TEE_INPUT_IN[0], TEE_INPUT_IN[1]);
  const n = num("new_in", newIn, TEE_INPUT_IN[0], TEE_INPUT_IN[1]);
  const s = setOf(set);
  const d = n - u;
  return {
    delta_in: d,
    strike_mm: s.strike_mm_per_in * d,
    attack_deg: s.attack_deg_per_in * d,
    club_speed_mph: s.club_speed_mph_per_in * d,
  };
}

/** True inside 0.6 to 1.669 in. */
export function inTestedRange(teeIn) {
  const h = num("tee_in", teeIn);
  return TESTED_RANGE_IN[0] <= h && h <= TESTED_RANGE_IN[1];
}

/** Half the ball above the crown (S18), in inches to the bottom of the ball. ASSUMED crown at face height. */
export function ruleOfThumbIn(faceHeightMm = DEFAULT_FACE_HEIGHT_MM) {
  const f = num("face_height_mm", faceHeightMm, FACE_HEIGHT_MM[0], FACE_HEIGHT_MM[1]);
  return f / MM_PER_IN - BALL_RADIUS_IN;
}

function checkShifted(attack, strike) {
  if (!(SHIFTED_ATTACK_DEG[0] <= attack && attack <= SHIFTED_ATTACK_DEG[1])) {
    throw new ValueError(`the tee change moves the attack angle to ${attack} deg, outside the model's range`);
  }
  if (!(SHIFTED_STRIKE_MM[0] <= strike && strike <= SHIFTED_STRIKE_MM[1])) {
    throw new ValueError(`the tee change moves the strike to ${strike} mm, outside the model's range`);
  }
}

/**
 * The tee arithmetic plus the lab's driver flight, from a flight.js Model and data/tee.json
 * (written by export.py). tee.json carries the amateur driver preset at full precision: the
 * lab's presets.json rounds spin_trim to 6 digits, which would move spin by about 1e-7.
 */
export function createTee(model, teeData) {
  const base = model.preset("driver", "amateur");
  const dp = teeData && teeData.driver_preset;
  const P = dp
    ? { ...base, clubSpeed: dp.club_speed, attack: dp.attack, dynLoft: dp.dyn_loft, spinTrim: dp.spin_trim, club: dp.club }
    : base;
  const OFFSET = P.dynLoft - model.optimalLoft(P.clubSpeed, P.attack).dynLoft;
  // launch.clamp_loft is effectiveLoft with a square face and path (coupling term 0).
  const dynLoft = (cs, attack) => model.effectiveLoft(model.optimalLoft(cs, attack).dynLoft + OFFSET, 0.0, 0.0, attack, "driver");

  function baseDelivery(clubSpeed, attack) {
    const cs = num("club_speed", clubSpeed, CLUB_SPEED_MPH[0], CLUB_SPEED_MPH[1]);
    const a = attack === undefined || attack === null ? P.attack : num("attack", attack, ATTACK_DEG[0], ATTACK_DEG[1]);
    return { club_speed: cs, attack: a, dyn_loft: dynLoft(cs, a), spin_trim: P.spinTrim };
  }

  function fly(cs, attack, strike) {
    const s = model.shot({ clubSpeed: cs, attack, path: 0.0, face: 0.0, dynLoft: dynLoft(cs, attack), club: P.club,
      spinTrim: P.spinTrim, strikeUp: strike });
    return {
      carry_yd: s.flight.carry,
      total_yd: s.total,
      ball_speed_mph: s.launch.ballSpeedMph,
      launch_deg: s.launch.launchDeg,
      spin_rpm: s.launch.spinRpm,
      descent_deg: s.flight.landAngle,
      dyn_loft_deg: s.launch.dynLoftDeg,
      attack_deg: attack,
      strike_mm: strike,
    };
  }

  function teeShot(clubSpeed, usualIn, newIn, opts = {}) {
    const levers = opts.levers === undefined ? "both" : opts.levers;
    if (!LEVERS.includes(levers)) throw new ValueError(`levers must be one of ${LEVERS.join(", ")}, got ${levers}`);
    const b = baseDelivery(clubSpeed, opts.attack);
    const up = num("strike_up", opts.strikeUp === undefined ? 0.0 : opts.strikeUp, STRIKE_UP_MM[0], STRIKE_UP_MM[1]);
    const s = shift(usualIn, newIn, opts.set === undefined ? DEFAULT_SET : opts.set);
    const a = b.attack + (levers === "both" || levers === "attack" ? s.attack_deg : 0.0);
    const st = up + (levers === "both" || levers === "strike" ? s.strike_mm : 0.0);
    checkShifted(b.attack + s.attack_deg, up + s.strike_mm);
    return fly(b.club_speed, a, st);
  }

  function compare(clubSpeed, usualIn, newIn, opts = {}) {
    const o = { attack: opts.attack, strikeUp: opts.strikeUp, set: opts.set };
    const usual = teeShot(clubSpeed, usualIn, newIn, { ...o, levers: "none" });
    const neu = teeShot(clubSpeed, usualIn, newIn, { ...o, levers: "both" });
    const strikeOnly = teeShot(clubSpeed, usualIn, newIn, { ...o, levers: "strike" });
    const attackOnly = teeShot(clubSpeed, usualIn, newIn, { ...o, levers: "attack" });
    const change = neu.carry_yd - usual.carry_yd;
    const sp = strikeOnly.carry_yd - usual.carry_yd;
    const ap = attackOnly.carry_yd - usual.carry_yd;
    return {
      usual, new: neu, strike_only: strikeOnly, attack_only: attackOnly,
      carry_change_yd: change, strike_part_yd: sp, attack_part_yd: ap,
      interaction_yd: change - sp - ap,
      total_change_yd: neu.total_yd - usual.total_yd,
    };
  }

  function modeledCarryPerInch(clubSpeed, usualIn, opts = {}) {
    const b = baseDelivery(clubSpeed, opts.attack);
    const up = num("strike_up", opts.strikeUp === undefined ? 0.0 : opts.strikeUp, STRIKE_UP_MM[0], STRIKE_UP_MM[1]);
    num("usual_in", usualIn, TEE_INPUT_IN[0], TEE_INPUT_IN[1]);
    const s = setOf(opts.set === undefined ? DEFAULT_SET : opts.set);
    const ka = s.attack_deg_per_in, ks = s.strike_mm_per_in;
    const hiA = b.attack + ka / 2, hiS = up + ks / 2, loA = b.attack - ka / 2, loS = up - ks / 2;
    checkShifted(hiA, hiS);
    checkShifted(loA, loS);
    return fly(b.club_speed, hiA, hiS).carry_yd - fly(b.club_speed, loA, loS).carry_yd;
  }

  return { baseDelivery, teeShot, compare, modeledCarryPerInch, preset: P };
}
