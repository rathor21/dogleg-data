"""Contract tests for air.py: reference values R1 to R10 and property P7.
See CONTRACT.md. Written by the evaluator; the builder must not edit them."""

import math

import pytest

import air
import data


def f_to_c(f):
    return (f - 32.0) * 5.0 / 9.0


def test_r1_dry_15c():
    assert air.density(15.0, 101325.0, 0.0) == pytest.approx(1.2250, abs=5e-4)


def test_r2_dry_70f():
    assert air.density(f_to_c(70.0), 101325.0, 0.0) == pytest.approx(1.1996, abs=5e-4)


def test_r3_standard_day():
    rho = air.density(f_to_c(70.0), 101325.0, 0.5)
    assert rho == pytest.approx(1.1940, abs=5e-4)
    assert rho == pytest.approx(data.AIR_DENSITY_KG_M3, abs=1e-3)
    assert air.STANDARD_DAY.density == pytest.approx(rho, rel=1e-9)


def test_r4_standard_pressure_5000ft():
    assert air.standard_pressure(1524.0) == pytest.approx(84307.0, abs=20.0)
    assert air.standard_pressure(0.0) == pytest.approx(101325.0, abs=0.5)


def test_r5_isa_density_ratio_5000ft():
    t_alt = 15.0 - 0.0065 * 1524.0
    ratio = air.density(t_alt, air.standard_pressure(1524.0), 0.0) / air.density(15.0, 101325.0, 0.0)
    assert ratio == pytest.approx(0.862, abs=2e-3)


def test_r6_same_temperature_ratio_5000ft():
    ratio = air.conditions(70, 5000).density / air.conditions(70, 0).density
    assert ratio == pytest.approx(0.832, abs=2e-3)


@pytest.mark.parametrize("temp_f, expected", [(40.0, 1.063), (95.0, 0.949)])
def test_r7_r8_temperature_ratios(temp_f, expected):
    ratio = air.conditions(temp_f, 0).density / air.conditions(70, 0).density
    assert ratio == pytest.approx(expected, abs=1e-3)


def test_r9_altimeter_to_station():
    assert air.station_pressure_from_altimeter(29.92, 5000.0) == pytest.approx(24.892, abs=2e-3)
    assert air.station_pressure_from_altimeter(29.92, 0.0) == pytest.approx(29.92, abs=1e-9)


def test_r10_viscosity():
    assert air.viscosity(288.15) == pytest.approx(1.7894e-5, abs=1e-8)


def test_vapor_pressure_20c():
    # CIPM-81/91 (S4) gives 2338.8 Pa at 20 C; Buck (S24) gives 2338.5 Pa.
    assert air.saturation_vapor_pressure(293.15) == pytest.approx(2338.8, abs=2.0)


def test_humid_air_lighter():
    assert air.density(25.0, 101325.0, 1.0) < air.density(25.0, 101325.0, 0.0)


def test_conditions_returns_flight_air():
    import flight

    a = air.conditions(55, 1200, rh=0.4)
    assert isinstance(a, flight.Air)
    assert a.viscosity == pytest.approx(air.viscosity(f_to_c(55) + 273.15), rel=1e-9)


def test_station_pressure_wins():
    a = air.conditions(70, 3000, station_pa=95000.0, altimeter_inhg=None)
    assert a.density == pytest.approx(air.density(f_to_c(70), 95000.0, 0.5), rel=1e-9)


@pytest.mark.parametrize(
    "kwargs",
    [
        dict(temp_f=19.9, elev_ft=0),
        dict(temp_f=110.1, elev_ft=0),
        dict(temp_f=70, elev_ft=-100.1),
        dict(temp_f=70, elev_ft=10000.1),
        dict(temp_f=70, elev_ft=0, rh=-0.01),
        dict(temp_f=70, elev_ft=0, rh=1.01),
        dict(temp_f=70, elev_ft=0, station_pa=0.0),
        dict(temp_f=70, elev_ft=0, station_pa=math.nan),
        dict(temp_f=70, elev_ft=0, altimeter_inhg=-1.0),
        dict(temp_f=math.inf, elev_ft=0),
        dict(temp_f=70, elev_ft=0, station_pa=101325.0, altimeter_inhg=29.92),
    ],
)
def test_p7_bad_inputs_raise(kwargs):
    with pytest.raises(ValueError):
        air.conditions(**kwargs)


@pytest.mark.parametrize("temp_f, elev_ft", [(20, -100), (110, 10000), (20, 10000), (110, -100)])
def test_range_edges_accepted(temp_f, elev_ft):
    a = air.conditions(temp_f, elev_ft, rh=1.0)
    assert 0.6 < a.density < 1.5
