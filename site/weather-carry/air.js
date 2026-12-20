/*
 * Air for release 005, browser port of analysis/005-weather-carry/air.py, line
 * for line. Density from CIPM-2007 with Z = 1 (S1 to S5), saturation vapor
 * pressure from CIPM-81/91 (S4), standard pressure from the ICAO base values and
 * the exponent g Ma / (R L) (S10, S10d), altimeter to station pressure (S8),
 * viscosity from Sutherland's law (S12). S-numbers refer to
 * analysis/005-weather-carry/SOURCES.md.
 *
 * Python name                        -> JS name
 *   saturation_vapor_pressure(T)     -> saturationVaporPressure(tempK)
 *   density(t_c, p, rh)              -> density(tempC, pressurePa, rh)
 *   standard_pressure(elev_m)        -> standardPressure(elevM)
 *   station_pressure_from_altimeter  -> stationPressureFromAltimeter(altimeterInHg, elevFt)
 *   viscosity(T)                     -> viscosity(tempK)
 *   course_pressure(...)             -> coursePressure(elevFt, stationPa, altimeterInHg)
 *   conditions(...)                  -> conditions({tempF, elevFt, rh, stationPa, altimeterInHg})
 *                                       returns {density, viscosity, pressurePa, tempF, elevFt, rh}
 *   STANDARD_DAY                     -> STANDARD_DAY
 */

// S2, S5
export const MA_KG_MOL = 28.96546e-3;
export const MV_KG_MOL = 18.01528e-3;
export const R_J_MOL_K = 8.314462618;
// S3
const F_A = 1.00062, F_B = 3.14e-8, F_C = 5.6e-7;
// S4
const PSV_A = 1.2378847e-5, PSV_B = -1.9121316e-2, PSV_C = 33.93711047, PSV_D = -6.3431645e3;
// S10, S10d
export const P0_PA = 101325.0;
const T0_K = 288.15;
const LAPSE_K_M = 0.0065;
const G0 = 9.80665;
const BARO_EXP = (G0 * MA_KG_MOL) / (R_J_MOL_K * LAPSE_K_M);
export const P0_INHG = 29.92126;
export const INHG_PA = P0_PA / P0_INHG;
// S8
const NWS_T0_K = 288.0;
const NWS_EXP = 5.2561;
// S12
const SUTH_B = 1.458e-6;
const SUTH_S_K = 110.4;

export const FT_TO_M = 0.3048;
const C_TO_K = 273.15;

export const TEMP_F_RANGE = [20.0, 110.0];
export const ELEV_FT_RANGE = [-100.0, 10000.0];
export const STANDARD_TEMP_F = 70.0;
export const STANDARD_RH = 0.5;

export class AirError extends Error {
  constructor(msg) {
    super(msg);
    this.name = "ValueError";
  }
}

export const fToC = (f) => ((f - 32.0) * 5.0) / 9.0;

export function saturationVaporPressure(tempK) {
  return Math.exp(PSV_A * tempK * tempK + PSV_B * tempK + PSV_C + PSV_D / tempK);
}

export function density(tempC, pressurePa, rh) {
  const tK = tempC + C_TO_K;
  const f = F_A + F_B * pressurePa + F_C * tempC * tempC;
  const xv = (rh * f * saturationVaporPressure(tK)) / pressurePa;
  return ((pressurePa * MA_KG_MOL) / (R_J_MOL_K * tK)) * (1.0 - xv * (1.0 - MV_KG_MOL / MA_KG_MOL));
}

export function standardPressure(elevM) {
  return P0_PA * Math.pow(1.0 - (LAPSE_K_M * elevM) / T0_K, BARO_EXP);
}

export function stationPressureFromAltimeter(altimeterInHg, elevFt) {
  const hm = FT_TO_M * elevFt;
  return altimeterInHg * Math.pow((NWS_T0_K - LAPSE_K_M * hm) / NWS_T0_K, NWS_EXP);
}

export function viscosity(tempK) {
  return (SUTH_B * Math.pow(tempK, 1.5)) / (tempK + SUTH_S_K);
}

const has = (v) => v !== undefined && v !== null;

function check(name, value, range) {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new AirError(`${name} must be a finite number, got ${value}`);
  if (range && !(range[0] <= value && value <= range[1])) {
    throw new AirError(`${name} must be within ${range[0]} to ${range[1]}, got ${value}`);
  }
}

function checkPressure(name, value) {
  if (!has(value)) return;
  check(name, value);
  if (value <= 0.0) throw new AirError(`${name} must be positive, got ${value}`);
}

export function coursePressure(elevFt, stationPa, altimeterInHg) {
  if (has(stationPa)) return stationPa;
  if (has(altimeterInHg)) return stationPressureFromAltimeter(altimeterInHg, elevFt) * INHG_PA;
  return standardPressure(FT_TO_M * elevFt);
}

/** air.py conditions. Throws AirError (name "ValueError") on the same inputs Python rejects. */
export function conditions({ tempF, elevFt, rh = STANDARD_RH, stationPa = null, altimeterInHg = null }) {
  check("temp_f", tempF, TEMP_F_RANGE);
  check("elev_ft", elevFt, ELEV_FT_RANGE);
  check("rh", rh, [0.0, 1.0]);
  checkPressure("station_pa", stationPa);
  checkPressure("altimeter_inhg", altimeterInHg);
  if (has(stationPa) && has(altimeterInHg)) throw new AirError("give station_pa or altimeter_inhg, not both");
  const p = coursePressure(elevFt, stationPa, altimeterInHg);
  const tC = fToC(tempF);
  return { density: density(tC, p, rh), viscosity: viscosity(tC + C_TO_K), pressurePa: p, tempF, elevFt, rh };
}

export const STANDARD_DAY = Object.freeze(conditions({ tempF: STANDARD_TEMP_F, elevFt: 0.0 }));
