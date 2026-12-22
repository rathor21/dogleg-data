/*
 * Tool 018 model, browser port of analysis/018-uphill-yardage/elevation.py. Contract:
 * analysis/018-uphill-yardage/CONTRACT.md.
 *
 * The 004 model (../ball-flight/flight.js, imported read-only) flies each club's preset launch and gives the peak
 * height (simulate().maxHeight). The launches come from data/launch.json, which export.py writes from 004's
 * presets.preset and launch.deliver (005's carry.preset_launch) at full precision: flight.js's presets.json rounds
 * the preset deliveries to six figures, which moves a carry by about 1e-6. flight.js keeps its RK4 step inside
 * simulate(), which stops at launch height, so the step itself is ported here from flight.py (_make_deriv, _rk4)
 * line for line, with the constants read from the same model.json. Only the stop differs: the flight ends where
 * the ball comes down through the target's height. tests/parity.mjs replays the Python fixture against this file
 * and checks carryTo(h = 0) against flight.js's own carry.
 */

export class ValueError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValueError";
  }
}

export const YD = 0.9144; // metres per yard
export const FT_PER_YD = 3;
export const MINUS = "\u2212";

export const PLAYERS = Object.freeze(["pga", "lpga", "amateur"]);
export const DEFAULT_PLAYER = "amateur";
export const D_YD = Object.freeze([50, 300]);
export const H_FT = Object.freeze([-100, 100]);
export const D_M = Object.freeze([45, 275]);
export const H_M = Object.freeze([-30, 30]);
export const DEFAULT_D_YD = 150;
export const DEFAULT_H_FT = 30;
export const DEFAULT_D_M = 137;
export const DEFAULT_H_M = 9;
export const D_BOX_YD = Object.freeze([45 / YD, 275 / YD]);
export const H_BOX_YD = Object.freeze([-100 / 3, 100 / 3]);
export const TABLE_H_YD = Object.freeze([-30, -20, -10, 10, 20, 30]);
export const TABLE_H_M = Object.freeze([-30, -20, -10, 10, 20, 30]);

export const CLUB_NAMES = Object.freeze({
  driver: "Driver", "3w": "3 wood", "5w": "5 wood", hybrid: "Hybrid", "3i": "3 iron", "4i": "4 iron",
  "5i": "5 iron", "6i": "6 iron", "7i": "7 iron", "8i": "8 iron", "9i": "9 iron", pw: "PW",
});
const CLUBS_004 = Object.freeze(["driver", "3w", "5w", "hybrid", "3i", "4i", "5i", "6i", "7i", "8i", "9i", "pw"]);

const Z_FLOOR_M = H_BOX_YD[0] * YD - 1.0;
const RAD = Math.PI / 180.0;

// ------------------------------------------------------------------ checks

const pyRepr = (x) => (typeof x === "string" ? `'${x}'` : String(x));
function num(name, x) {
  if (typeof x !== "number" || !Number.isFinite(x)) throw new ValueError(`${name} must be a finite number, got ${pyRepr(x)}`);
  return x;
}
function inBox(name, x, box) {
  num(name, x);
  if (!(box[0] <= x && x <= box[1])) throw new ValueError(`${name} must be within ${box[0]} to ${box[1]}, got ${pyRepr(x)}`);
  return x;
}
function checkPlayer(player) {
  if (typeof player !== "string" || !PLAYERS.includes(player)) throw new ValueError(`player must be one of ${PLAYERS.join(", ")}, got ${pyRepr(player)}`);
  return player;
}
function checkUnit(unit) {
  if (unit !== "yd" && unit !== "m") throw new ValueError(`unit must be 'yd' or 'm', got ${pyRepr(unit)}`);
  return unit;
}

/** The player's clubs, longest first: 004's clubs, without the 3 iron for Tour women (S2 has none). */
export function clubs(player) {
  checkPlayer(player);
  return CLUBS_004.filter((c) => !(player === "lpga" && c === "3i"));
}
export function clubName(club) {
  if (!Object.prototype.hasOwnProperty.call(CLUB_NAMES, club)) throw new ValueError(`club must be one of ${CLUBS_004.join(", ")}, got ${pyRepr(club)}`);
  return CLUB_NAMES[club];
}

// ------------------------------------------------------------------ texts

export function roundHalfUp(x, dp = 0) {
  num("x", x);
  const p = Math.pow(10, dp);
  const k = Math.floor(Math.abs(x) * p + 0.5) / p;
  return x < 0 ? -k : k;
}
function whole(x) {
  const k = Math.floor(Math.abs(x) + 0.5);
  return [k === 0 ? 0 : x > 0 ? 1 : -1, k];
}
export function distText(yd, unit) {
  num("yd", yd);
  checkUnit(unit);
  const [sign, k] = whole(unit === "yd" ? yd : yd * YD);
  return `${sign < 0 ? MINUS : ""}${k} ${unit}`;
}
/** The plays-like change, -changeYd, signed: "+15 yd", "−9 yd", "0 m". */
export function changeText(changeYd, unit) {
  num("change_yd", changeYd);
  checkUnit(unit);
  const [sign, k] = whole(unit === "yd" ? -changeYd : -changeYd * YD);
  return `${sign > 0 ? "+" : sign < 0 ? MINUS : ""}${k} ${unit}`;
}
export function heightText(hYd, unit) {
  num("h_yd", hYd);
  checkUnit(unit);
  const [sign, k] = whole(unit === "yd" ? hYd * FT_PER_YD : hYd * YD);
  if (sign === 0) return "level";
  return `${k} ${unit === "yd" ? "ft" : "m"} ${sign > 0 ? "up" : "down"}`;
}
export function losYd(dYd, hYd) {
  return Math.hypot(num("d_yd", dYd), num("h_yd", hYd));
}

// ------------------------------------------------------------------ the model

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit3 = (a) => {
  const n = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
  return [a[0] / n, a[1] / n, a[2] / n];
};
/** flight.py _lift_dir_launch. */
function liftDirLaunch(vhat, spinAxisDeg) {
  const n = cross(vhat, [0.0, 0.0, 1.0]);
  const a0 = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) < 1e-12 ? [0.0, -1.0, 0.0] : unit3(n);
  const l0 = cross(a0, vhat);
  const th = spinAxisDeg * RAD;
  const c = Math.cos(th), s = Math.sin(th);
  return [c * l0[0] + s * a0[0], c * l0[1] + s * a0[1], c * l0[2] + s * a0[2]];
}

/** Build the 018 model on a 004 model from flight.js (createModel or loadModel) and data/launch.json. */
export function createElevation(model, launchData) {
  const LAUNCH = launchData.launch;
  const M = model.data.model;
  const U = M.units;
  const Q = M.aero.quad;
  const BALL_R = M.ball.radius_m;
  const area = Math.PI * BALL_R * BALL_R;
  const kf = (0.5 * M.air.density_kg_m3 * area) / M.ball.mass_kg;
  const rePerV = (M.air.density_kg_m3 * M.ball.diameter_m) / M.air.viscosity_pa_s / M.aero.re_unit;
  const RE_PIVOT = M.aero.re_pivot;
  const DECAY = M.aero.spin_decay_coef;
  const G = U.g;
  const V_FLOOR = M.flight.v_floor_ms;
  const MAX_S = M.flight.max_flight_s;

  function checkClub(club, player) {
    if (typeof club !== "string" || !clubs(player).includes(club)) throw new ValueError(`club must be one of ${clubs(player).join(", ")}, got ${pyRepr(club)}`);
    return club;
  }

  /** 005's carry.preset_launch, as export.py wrote it. */
  function launchOf(club, player) {
    const l = LAUNCH[player][club];
    return { ballSpeedMph: l.ball_speed_mph, launchDeg: l.launch_deg, launchDirDeg: l.launch_dir_deg, spinRpm: l.spin_rpm, spinAxisDeg: l.spin_axis_deg };
  }

  const flatCache = new Map();
  function flat(club, player) {
    const key = `${club}|${player}`;
    if (!flatCache.has(key)) {
      const ln = launchOf(club, player);
      flatCache.set(key, model.simulate(ln.ballSpeedMph, ln.launchDeg, ln.launchDirDeg, ln.spinRpm, ln.spinAxisDeg));
    }
    return flatCache.get(key);
  }

  const pathCache = new Map();
  /** x and z, metres, at every RK4 step from 004's start state until the ball falls below the box. */
  function path(club, player) {
    const key = `${club}|${player}`;
    if (pathCache.has(key)) return pathCache.get(key);
    const ln = launchOf(club, player);
    const v0 = ln.ballSpeedMph * U.mph_to_ms;
    const gam = ln.launchDeg * RAD;
    const psi = ln.launchDirDeg * RAD;
    const vhat = [Math.cos(gam) * Math.cos(psi), -Math.cos(gam) * Math.sin(psi), Math.sin(gam)];
    const oh = cross(vhat, liftDirLaunch(vhat, ln.spinAxisDeg));
    const deriv = (s) => {
      const vx = s[3], vy = s[4], vz = s[5], w = s[6];
      const v = Math.max(Math.sqrt(vx * vx + vy * vy + vz * vz), V_FLOOR);
      const spin = (BALL_R * w) / v;
      const re = rePerV * v;
      const cd = Q.d0 + Q.d1 * spin + Q.d2 * spin * spin + Q.d3 * (re - RE_PIVOT);
      const cl = Q.l0 + Q.l1 * spin + Q.l2 * spin * spin;
      const vh = [vx / v, vy / v, vz / v];
      const [lx, ly, lz] = unit3(cross(oh, vh));
      const ad = kf * cd * v;
      const al = kf * cl * v * v;
      return [vx, vy, vz, -ad * vx + al * lx, -ad * vy + al * ly, -ad * vz + al * lz - G, (-DECAY * v * w) / BALL_R];
    };
    const dt = M.flight.dt;
    const rk4 = (s) => {
      const k1 = deriv(s);
      const k2 = deriv(s.map((x, i) => x + 0.5 * dt * k1[i]));
      const k3 = deriv(s.map((x, i) => x + 0.5 * dt * k2[i]));
      const k4 = deriv(s.map((x, i) => x + dt * k3[i]));
      return s.map((x, i) => x + (dt / 6.0) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    };
    let s = [0.0, 0.0, 0.0, v0 * vhat[0], v0 * vhat[1], v0 * vhat[2], ln.spinRpm * U.rpm_to_rads];
    const xs = [s[0]], zs = [s[2]];
    const steps = Math.trunc(MAX_S / dt);
    let done = false;
    for (let i = 0; i < steps; i++) {
      s = rk4(s);
      xs.push(s[0]);
      zs.push(s[2]);
      if (s[2] < Z_FLOOR_M) {
        done = true;
        break;
      }
    }
    if (!done) throw new Error("ball did not fall below the box");
    const out = Object.freeze({ xs: Object.freeze(xs), zs: Object.freeze(zs) });
    pathCache.set(key, out);
    return out;
  }

  function crossing(club, player, hYd) {
    const { xs, zs } = path(club, player);
    const H = hYd * U.yd_to_m;
    for (let i = 0; i < zs.length - 1; i++) {
      const z0 = zs[i], z1 = zs[i + 1];
      if (z0 >= H && H > z1) return { i, f: (z0 - H) / (z0 - z1) };
      if (z1 < z0 && z0 < H) return null;
    }
    return null;
  }

  /** Carry, yd, to where the ball comes down through hYd, or null when it never gets that high. */
  function carryTo(club, player, hYd) {
    checkPlayer(player);
    checkClub(club, player);
    inBox("h_yd", hYd, H_BOX_YD);
    const c = crossing(club, player, hYd);
    if (c === null) return null;
    const { xs } = path(club, player);
    return (xs[c.i] + c.f * (xs[c.i + 1] - xs[c.i])) * (1.0 / U.yd_to_m);
  }

  function peakYd(club, player) {
    checkPlayer(player);
    checkClub(club, player);
    return flat(club, player).maxHeight;
  }

  function changeYd(club, player, hYd) {
    const c = carryTo(club, player, hYd);
    return c === null ? null : c - carryTo(club, player, 0);
  }

  function shot(dYd, hYd, player) {
    const d = inBox("d_yd", dYd, D_BOX_YD);
    const h = inBox("h_yd", hYd, H_BOX_YD);
    checkPlayer(player);
    const cs = clubs(player);
    const carries = Object.fromEntries(cs.map((c) => [c, carryTo(c, player, h)]));
    const got = cs.filter((c) => carries[c] !== null);
    const reach = got.length > 0;
    const fits = got.filter((c) => carries[c] >= d);
    const pick = (list, better) => list.reduce((a, c) => (a === null || better(carries[c], carries[a]) ? c : a), null);
    const club = fits.length ? pick(fits, (x, y) => x < y) : null;
    const beyond = reach && club === null;
    const ref = club !== null ? club : beyond ? pick(got, (x, y) => x > y) : null;
    const ch = ref === null ? null : carries[ref] - carryTo(ref, player, 0);
    return {
      reach,
      club,
      carry_h: club === null ? null : carries[club],
      margin_yd: club === null ? null : carries[club] - d,
      beyond,
      ref_club: ref,
      change_yd: ch,
      plays_like_yd: ch === null ? null : d - ch,
      per_yd: h !== 0 && ch !== null ? -ch / h : null,
      max_peak_yd: Math.max(...cs.map((c) => peakYd(c, player))),
      los_yd: Math.hypot(d, h),
    };
  }

  function table(player) {
    checkPlayer(player);
    return clubs(player).map((c) => ({
      club: c, flat_yd: carryTo(c, player, 0), peak_yd: peakYd(c, player),
      changes: TABLE_H_YD.map((h) => changeYd(c, player, h)),
    }));
  }

  /** The flight as points in yd, launch to where it comes down through hYd; to launch height when it never
   * gets that high. For the picture. */
  function trace(club, player, hYd) {
    const { xs, zs } = path(club, player);
    const c = crossing(club, player, hYd) || crossing(club, player, 0);
    const k = 1.0 / U.yd_to_m;
    const pts = [];
    for (let i = 0; i <= c.i; i++) pts.push([xs[i] * k, zs[i] * k]);
    pts.push([(xs[c.i] + c.f * (xs[c.i + 1] - xs[c.i])) * k, (zs[c.i] + c.f * (zs[c.i + 1] - zs[c.i])) * k]);
    return pts;
  }

  return { clubs, clubName, carryTo, peakYd, changeYd, shot, table, losYd, trace, flatCarry: (c, p) => flat(c, p).carry };
}
