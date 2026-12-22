/*
 * Tool 014 model, browser port of analysis/014-range-ball/rangeball.py. Contract: analysis/014-range-ball/CONTRACT.md.
 * Ratio tests S1, S2, S4; the S3 robot yard gaps; the S1 and S2 launch rows flown through the 004 ball flight model
 * (site/ball-flight/flight.js, read only; flightCheck and speedAlone take its model).
 * tests/parity.mjs replays the Python fixture against this file.
 */

export class ValueError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValueError";
  }
}

const freezeAll = (rows) => Object.freeze(rows.map((r) => Object.freeze(r)));
const TEST_KEYS = ["id", "source", "group", "club", "premium_yd", "range_yd", "method", "shots"];

export const TESTS = freezeAll([
  ["S1-driver", "S1", "driver", "driver", 284, 254, "monitor", null],
  ["S2-driver", "S2", "driver", "driver", 298, 280, "monitor", null],
  ["S4-driver", "S4", "driver", "driver", 290.1, 284.2, "monitor", 10],
  ["S1-7i", "S1", "mid", "7i", 177, 165, "monitor", null],
  ["S2-6i", "S2", "mid", "6i", 190.75, 181.5, "monitor", null],
  ["S1-pw", "S1", "wedge", "pw", 132, 128, "monitor", null],
  ["S4-50", "S4", "wedge", "50", 128.1, 124.8, "monitor", 10],
].map((t) => Object.fromEntries(TEST_KEYS.map((k, i) => [k, t[i]])))); // S1, S2, S4
export const OFFSETS = Object.freeze({ driver: 12, mid: 8, wedge: -4 }); // S3, premium minus range carry, yd
export const LAUNCH = freezeAll([
  ["S1", "driver", "premium", 163, 13.1, 2239, 284],
  ["S1", "driver", "range", 154, 14.5, 3364, 254],
  ["S1", "7i", "premium", 124, 18.9, 6430, 177],
  ["S1", "7i", "range", 121, 21.1, 7495, 165],
  ["S1", "pw", "premium", 102, 24.4, 9129, 132],
  ["S1", "pw", "range", 101, 25.7, 10569, 128],
  ["S2", "driver", "premium", 168.7, 11.7, 2470, 298],
  ["S2", "driver", "range", 162.7, 10.23, 2628, 280],
  ["S2", "6i", "premium", 131.5, 15.83, 6347, 190.75],
  ["S2", "6i", "range", 126.5, 15.0, 6606, 181.5],
]); // S1, S2
export const GROUPS = Object.freeze(["driver", "mid", "wedge"]);
export const BALLS = Object.freeze(["standard", "limited", "unsure"]);
export const CONVERTS = Object.freeze(["yes", "no", "unsure"]);
export const CARRY_INPUT = Object.freeze([30.0, 320.0]);
export const DEFAULT_CARRY_YD = 165;
export const DEFAULT_GROUP = "mid";
export const SPEED_DROP = 0.98; // S5
export const FLAG_PCT = 5.0;
export const S1_CLUB = Object.freeze({ driver: "driver", mid: "7i", wedge: "pw" });

// ---------------------------------------------------------------- validation

function key(x, allowed, name) {
  if (typeof x !== "string" || !allowed.includes(x)) throw new ValueError(`${name} must be one of ${allowed.join(", ")}, got ${x}`);
  return x;
}
function carryOf(c) {
  if (typeof c !== "number") throw new ValueError(`carry must be a number, got ${c}`);
  if (!Number.isFinite(c)) throw new ValueError(`carry must be finite, got ${c}`);
  if (!(c >= CARRY_INPUT[0] && c <= CARRY_INPUT[1])) throw new ValueError(`carry ${c} is outside ${CARRY_INPUT[0]} to ${CARRY_INPUT[1]}`);
  return c;
}

// ---------------------------------------------------------------- model

export function ratios(group) {
  const g = key(group, GROUPS, "group");
  return TESTS.filter((t) => t.group === g).map((t) => ({
    id: t.id, source: t.source, club: t.club,
    ratio: t.premium_yd / t.range_yd,
    gap_pct: ((t.premium_yd - t.range_yd) / t.premium_yd) * 100,
  }));
}

export function band(group, carry) {
  const rs = ratios(group);
  const c = carryOf(carry);
  const points = rs.map((r) => ({ id: r.id, source: r.source, club: r.club, carry_yd: c * r.ratio }));
  const ys = points.map((p) => p.carry_yd);
  return { lo_yd: Math.min(...ys), hi_yd: Math.max(...ys), n_tests: points.length, points, s3_yd: c + OFFSETS[group] };
}

function disagree(group) {
  const off = OFFSETS[group];
  const rs = ratios(group).map((r) => r.ratio);
  return (rs.some((r) => r > 1) && off < 0) || (rs.some((r) => r < 1) && off > 0);
}

export function convert(group, carry, ball = "unsure", converts = "unsure") {
  const b = band(group, carry);
  key(ball, BALLS, "ball");
  key(converts, CONVERTS, "converts");
  const dis = disagree(group);
  if (converts === "yes") return { state: "no_correction", band: b, course_yd: carry, disagree: dis };
  if (ball === "limited") return { state: "limited", band: null, course_yd: null, disagree: dis };
  return { state: "band", band: b, course_yd: null, disagree: dis };
}

const fly = (model, speed, launch, spin) => model.simulate(speed, launch, 0.0, spin, 0.0).carry;

/** Every printed S1 and S2 row flown through the 004 model from its own launch numbers (MODELED). */
export function flightCheck(model) {
  return LAUNCH.map(([source, club, ball, v, la, sp, carry]) => {
    const m = fly(model, v, la, sp);
    const d = m - carry;
    const pct = (d / carry) * 100;
    return { source, club, ball, printed_yd: carry, modeled_yd: m, diff_yd: d, diff_pct: pct, flagged: Math.abs(pct) > FLAG_PCT };
  });
}

/** The group's S1 premium row flown as printed and with ball speed times SPEED_DROP (MODELED). */
export function speedAlone(model, group) {
  const g = key(group, GROUPS, "group");
  const club = S1_CLUB[g];
  const row = LAUNCH.find((r) => r[0] === "S1" && r[1] === club && r[2] === "premium");
  const base = fly(model, row[3], row[4], row[5]);
  const slow = fly(model, row[3] * SPEED_DROP, row[4], row[5]);
  return { club, base_yd: base, slow_yd: slow, loss_yd: base - slow, ratio: slow / base };
}
