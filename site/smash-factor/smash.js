/*
 * Tool 011, smash factor check: browser port of analysis/011-smash-factor/smash.py.
 * One ES module, no dependencies. The ball flight comes from the 004 lab's model
 * (site/ball-flight/flight.js and its data), used read only through createSmash(model, data).
 *
 *   smash.py            smash.js
 *   constants           RUNGS, TOUR_SMASH, CLUB_SPEED_MPH, SMASH_INPUT, ROBOT_LOST, ...
 *   smash_factor()      smashFactor(clubSpeed, ballSpeed)          (no model needed)
 *   ball_speed()        ballSpeed(clubSpeed, smash)                (no model needed)
 *   ladder()            ladder(club, group)                         (no model needed)
 *   shot()              createSmash(model, data).shot(club, cs, smash)
 *   price()             createSmash(model, data).price(club, cs, bs, group)
 *   strike_losses()     createSmash(model, data).strikeLosses()
 *
 * Result fields keep Python's snake_case names so the parity fixture compares key for key.
 * The forced smash (CONTRACT.md decision 2) keeps the lab's launch angle, launch direction and
 * spin axis, sets ball speed to club speed x smash and scales spin by smash / lab smash.
 */

export class ValueError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValueError";
  }
}

export const CLUBS = Object.freeze(["driver", "3w", "5w", "hybrid", "3i", "4i", "5i", "6i", "7i", "8i", "9i", "pw"]);
export const GROUPS = Object.freeze(["men", "women"]);
export const DEFAULT_CLUB = "driver";
export const DEFAULT_GROUP = "men";
export const DEFAULT_RUNG = "14.5";
export const DEFAULT_RUNG_BY_GROUP = Object.freeze({ men: "14.5", women: "15" });

const S1 = "S1 (TrackMan Combine averages; sample size not published); speeds S2, S3";
const rung = (key, label, smash, cs, bs) =>
  Object.freeze({ key, label, smash, club_speed_mph: cs, ball_speed_mph: bs, source: S1 });

// S1 smash, S2 club speed, S3 ball speed, scratch first.
export const RUNGS = Object.freeze({
  men: Object.freeze([
    rung("scratch", "Scratch or better", 1.49, 110, 161),
    rung("5", "5 handicap", 1.45, 101, 147),
    rung("10", "10 handicap", 1.45, 95, 138),
    rung("14.5", "Average golfer (14.5)", 1.44, 94, 133),
    rung("bogey", "Bogey golfer", 1.43, 92, 131),
  ]),
  women: Object.freeze([
    rung("scratch", "Scratch or better", 1.46, 90, 131),
    rung("5", "5 handicap", 1.45, 87, 125),
    rung("10", "10 handicap", 1.44, 83, 119),
    rung("15", "15 handicap", 1.41, 79, 111),
  ]),
});

// S5, PGA Tour 2023 averages by club.
export const TOUR_SMASH = Object.freeze({
  driver: 1.49, "3w": 1.47, "5w": 1.47, hybrid: 1.47, "3i": 1.46, "4i": 1.44,
  "5i": 1.41, "6i": 1.39, "7i": 1.34, "8i": 1.33, "9i": 1.29, pw: 1.24,
});
export const TOUR_SOURCE = "S5 (PGA Tour, TrackMan 2023 averages)";
export const TOUR_LABEL = "PGA Tour average";

export const CLUB_SPEED_MPH = Object.freeze([60.0, 130.0]);
export const SMASH_INPUT = Object.freeze([1.0, 1.6]);
export const SMASH_WARN_ABOVE = 1.5;

// S19, R&A robot face mapping, modern 457 cc driver at 109 mph. Ball speed lost against center, mph.
export const ROBOT_CENTER_MPH = 158.4;
export const ROBOT_CLUB_SPEED_MPH = 109.0;
export const ROBOT_LOST = Object.freeze([
  Object.freeze(["toe", 12.7, -0.7]),
  Object.freeze(["toe", 25.4, 2.5]),
  Object.freeze(["heel", 12.7, 3.4]),
  Object.freeze(["heel", 25.4, 10.7]),
  Object.freeze(["high", 12.7, 4.5]),
  Object.freeze(["low", 12.7, 3.0]),
]);

export const CT_LIMIT_US = 239; // S11
export const CT_TOLERANCE_US = 18;
export const COR_LIMIT = 0.822; // S14
export const COR_TOLERANCE = 0.008;
export const MPH_TO_MS = 0.44704;

function num(name, v, lo, hi) {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new ValueError(`${name} must be a finite number, got ${v}`);
  if (lo !== undefined && !(lo <= v && v <= hi)) throw new ValueError(`${name} must be within ${lo} to ${hi}, got ${v}`);
  return v;
}
function clubOf(club) {
  if (typeof club !== "string" || !CLUBS.includes(club)) throw new ValueError(`club must be one of ${CLUBS.join(", ")}, got ${club}`);
  return club;
}
function groupOf(group) {
  if (typeof group !== "string" || !GROUPS.includes(group)) throw new ValueError(`group must be one of ${GROUPS.join(", ")}, got ${group}`);
  return group;
}

/** Ball speed over club speed. ValueError outside the input box. */
export function smashFactor(clubSpeed, ballSpeed) {
  const cs = num("club_speed", clubSpeed, CLUB_SPEED_MPH[0], CLUB_SPEED_MPH[1]);
  const bs = num("ball_speed", ballSpeed);
  if (bs <= 0) throw new ValueError(`ball_speed must be positive, got ${ballSpeed}`);
  const s = bs / cs;
  if (!(SMASH_INPUT[0] <= s && s <= SMASH_INPUT[1])) throw new ValueError(`smash factor ${s.toFixed(4)} is outside ${SMASH_INPUT[0]} to ${SMASH_INPUT[1]}`);
  return s;
}

/** Club speed times smash. */
export function ballSpeed(clubSpeed, smash) {
  const cs = num("club_speed", clubSpeed, CLUB_SPEED_MPH[0], CLUB_SPEED_MPH[1]);
  const s = num("smash", smash, SMASH_INPUT[0], SMASH_INPUT[1]);
  return cs * s;
}

/** Benchmark rungs: the group's S1 rungs for the driver, one S5 Tour rung for any other club. */
export function ladder(club, group = DEFAULT_GROUP) {
  clubOf(club);
  groupOf(group);
  if (club === "driver") return RUNGS[group].map((r) => ({ key: r.key, label: r.label, smash: r.smash, source: r.source }));
  return [{ key: "tour", label: TOUR_LABEL, smash: TOUR_SMASH[club], source: TOUR_SOURCE }];
}

/**
 * The flight half, from a flight.js Model and data/smash.json (written by export.py). smash.json
 * carries the lab's amateur presets at full precision: the lab's presets.json rounds spin trim,
 * dynamic loft and one attack angle, which would move spin by about 1e-7.
 */
export function createSmash(model, smashData) {
  const full = (smashData && smashData.amateur_presets) || {};
  const P = {};
  for (const c of CLUBS) {
    const base = model.preset(c, "amateur");
    const f = full[c];
    P[c] = f ? { ...base, attack: f.attack, dynLoft: f.dyn_loft, spinTrim: f.spin_trim, club: f.club } : base;
  }
  const LOSS = model.data.model.strike.smash_loss_per_mm2;

  function center(club, cs) {
    const p = model.scaleSpeed(P[club], cs);
    return model.deliver(cs, p.attack, 0.0, 0.0, p.dynLoft, p.club, { spinTrim: p.spinTrim });
  }

  function shot(club, clubSpeed, smash) {
    clubOf(club);
    const cs = num("club_speed", clubSpeed, CLUB_SPEED_MPH[0], CLUB_SPEED_MPH[1]);
    const s = num("smash", smash, SMASH_INPUT[0], SMASH_INPUT[1]);
    const ln = center(club, cs);
    const spin = ln.spinRpm * (s / ln.smash);
    const f = model.simulate(cs * s, ln.launchDeg, ln.launchDirDeg, spin, ln.spinAxisDeg);
    return {
      carry_yd: f.carry,
      total_yd: model.roll(f),
      ball_speed_mph: cs * s,
      launch_deg: ln.launchDeg,
      spin_rpm: spin,
      descent_deg: f.landAngle,
      lab_smash: ln.smash,
    };
  }

  function price(club, clubSpeed, ballSpeedMph, group = DEFAULT_GROUP) {
    clubOf(club);
    groupOf(group);
    const s = smashFactor(clubSpeed, ballSpeedMph);
    const cs = clubSpeed, bs = ballSpeedMph;
    const user = shot(club, cs, s);
    const rungs = ladder(club, group).map((r) => {
      const rs = shot(club, cs, r.smash);
      return {
        key: r.key, label: r.label, smash: r.smash, source: r.source,
        ball_speed_mph: cs * r.smash,
        ball_gain_mph: cs * r.smash - bs,
        carry_yd: rs.carry_yd,
        total_yd: rs.total_yd,
        carry_gain_yd: rs.carry_yd - user.carry_yd,
      };
    });
    return { smash: s, user, rungs, amateur_benchmark: club === "driver", above_published: s > SMASH_WARN_ABOVE };
  }

  function strikeLosses() {
    return ROBOT_LOST.map(([position, mm, lost]) => ({
      position,
      offset_mm: mm,
      lost_mph: lost,
      lost_pct: (100 * lost) / ROBOT_CENTER_MPH,
      lab_pct: 100 * (1 - (1.0 - LOSS * (mm * mm + 0.0 * 0.0))),
    }));
  }

  return { shot, price, strikeLosses, ladder, smashFactor, ballSpeed };
}
