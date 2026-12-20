"""Air for release 005: density, pressure and viscosity from the day's weather.

    conditions(temp_f, elev_ft, rh=0.5, station_pa=None, altimeter_inhg=None) -> flight.Air

Sources (SOURCES.md):
  density      CIPM-2007 equation of state with Z = 1 (S1 to S3), molar masses
               S2, R from 2022 CODATA (S5). rho = p Ma / (R T) * (1 - xv (1 - Mv/Ma)).
  psv          CIPM-81/91 saturation vapor pressure (S4). Buck (S24) is not used.
  pressure     station pressure if given; else an altimeter setting converted
               with the NWS formula (S8); else the barometric formula with the
               ICAO base values (S10: 101325 Pa, 288.15 K, 0.0065 K/m) and the
               exponent g Ma / (R L) (S10d, 5.2560).
  viscosity    Sutherland's law, b = 1.458e-6, S = 110.4 K (S12).

The temperature the user enters is the air temperature at the course. The lapse
rate sets only the standard pressure, never the air temperature (SPEC step 2).
The JS port is site/weather-carry/air.js, line for line.
"""

import os
import sys
from math import exp, isfinite

_MODEL_004 = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "004-ball-flight-laws"))
if _MODEL_004 not in sys.path:
    sys.path.append(_MODEL_004)  # the 004 model (flight.Air, flight.simulate)

import flight  # noqa: E402

# S2, S5
MA_KG_MOL = 28.96546e-3  # dry air, xCO2 = 0.0004
MV_KG_MOL = 18.01528e-3  # water vapor
R_J_MOL_K = 8.314462618  # molar gas constant, exact (2022 CODATA)
# S3: enhancement factor f = F_A + F_B p + F_C t^2 (p in Pa, t in C)
F_A, F_B, F_C = 1.00062, 3.14e-8, 5.6e-7
# S4: psv = exp(A T^2 + B T + C + D / T), Pa, T in K
PSV_A, PSV_B, PSV_C, PSV_D = 1.2378847e-5, -1.9121316e-2, 33.93711047, -6.3431645e3
# S10: ICAO standard atmosphere base values below 11 km
P0_PA = 101325.0
T0_K = 288.15
LAPSE_K_M = 0.0065
G0 = 9.80665
BARO_EXP = G0 * MA_KG_MOL / (R_J_MOL_K * LAPSE_K_M)  # S10d, 5.2560
P0_INHG = 29.92126  # S10, 101325 Pa
INHG_PA = P0_PA / P0_INHG  # 3386.39 Pa per inHg
# S8: NWS station pressure from altimeter setting
NWS_T0_K = 288.0
NWS_EXP = 5.2561
# S12: Sutherland's law
SUTH_B = 1.458e-6
SUTH_S_K = 110.4

FT_TO_M = 0.3048
C_TO_K = 273.15

# Input range the tool accepts (CONTRACT.md, SPEC inputs)
TEMP_F_RANGE = (20.0, 110.0)
ELEV_FT_RANGE = (-100.0, 10000.0)
STANDARD_TEMP_F = 70.0
STANDARD_RH = 0.5


def f_to_c(temp_f):
    return (temp_f - 32.0) * 5.0 / 9.0


def saturation_vapor_pressure(temp_k):
    """Saturation vapor pressure over water, Pa (S4, CIPM-81/91)."""
    return exp(PSV_A * temp_k * temp_k + PSV_B * temp_k + PSV_C + PSV_D / temp_k)


def density(temp_c, pressure_pa, rh):
    """Moist air density, kg/m^3, CIPM-2007 with Z = 1 (S1 to S5). rh from 0 to 1."""
    t_k = temp_c + C_TO_K
    f = F_A + F_B * pressure_pa + F_C * temp_c * temp_c
    xv = rh * f * saturation_vapor_pressure(t_k) / pressure_pa
    return pressure_pa * MA_KG_MOL / (R_J_MOL_K * t_k) * (1.0 - xv * (1.0 - MV_KG_MOL / MA_KG_MOL))


def standard_pressure(elev_m):
    """Standard-atmosphere pressure at an elevation, Pa (S10, S10d)."""
    return P0_PA * (1.0 - LAPSE_K_M * elev_m / T0_K) ** BARO_EXP


def station_pressure_from_altimeter(altimeter_inhg, elev_ft):
    """Station pressure, inHg, from an altimeter setting and the station elevation (S8)."""
    hm = FT_TO_M * elev_ft
    return altimeter_inhg * ((NWS_T0_K - LAPSE_K_M * hm) / NWS_T0_K) ** NWS_EXP


def viscosity(temp_k):
    """Dynamic viscosity of air, Pa s, Sutherland's law (S12)."""
    return SUTH_B * temp_k**1.5 / (temp_k + SUTH_S_K)


def _check(name, value, lo=None, hi=None):
    if not (isinstance(value, (int, float)) and isfinite(value)):
        raise ValueError(f"{name} must be a finite number, got {value!r}")
    if lo is not None and not (lo <= value <= hi):
        raise ValueError(f"{name} must be within {lo:g} to {hi:g}, got {value!r}")


def _check_pressure(name, value):
    if value is None:
        return
    _check(name, value)
    if value <= 0.0:
        raise ValueError(f"{name} must be positive, got {value!r}")


def course_pressure(elev_ft, station_pa=None, altimeter_inhg=None):
    """Pressure at the course, Pa: station pressure, else altimeter (S8), else standard (S10)."""
    if station_pa is not None:
        return float(station_pa)
    if altimeter_inhg is not None:
        return station_pressure_from_altimeter(altimeter_inhg, elev_ft) * INHG_PA
    return standard_pressure(FT_TO_M * elev_ft)


def conditions(temp_f, elev_ft, rh=STANDARD_RH, station_pa=None, altimeter_inhg=None):
    """The day's air as a 004 flight.Air. Raises ValueError on an input outside
    the tool's range, a pressure that is not finite and positive, or both
    pressures given."""
    _check("temp_f", temp_f, *TEMP_F_RANGE)
    _check("elev_ft", elev_ft, *ELEV_FT_RANGE)
    _check("rh", rh, 0.0, 1.0)
    _check_pressure("station_pa", station_pa)
    _check_pressure("altimeter_inhg", altimeter_inhg)
    if station_pa is not None and altimeter_inhg is not None:
        raise ValueError("give station_pa or altimeter_inhg, not both")
    p = course_pressure(elev_ft, station_pa, altimeter_inhg)
    t_c = f_to_c(temp_f)
    return flight.Air(density=density(t_c, p, rh), viscosity=viscosity(t_c + C_TO_K))


STANDARD_DAY = conditions(STANDARD_TEMP_F, 0.0)
