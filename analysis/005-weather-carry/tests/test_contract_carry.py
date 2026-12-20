"""Contract tests for carry.py: model values M1 to M4 and properties P1 to P6.
See CONTRACT.md. Written by the evaluator; the builder must not edit them."""

import pytest

import air
import carry
import presets

PLAYERS = ("pga", "lpga", "amateur")


def _row(table, club):
    return next(r for r in table if r["club"] == club)


def _today(player, club, temp_f, elev_ft, **kw):
    return _row(carry.club_table(player, temp_f, elev_ft, **kw), club)["today_yd"]


def test_table_shape():
    t = carry.club_table("amateur", 70, 0)
    assert [r["club"] for r in t] == list(presets.CLUBS)
    for r in t:
        assert set(r) >= {"club", "standard_yd", "today_yd", "change_yd", "change_pct"}
        assert r["change_yd"] == pytest.approx(r["today_yd"] - r["standard_yd"], abs=1e-9)
        assert r["change_pct"] == pytest.approx(100.0 * r["change_yd"] / r["standard_yd"], abs=1e-9)


# id, club, player, standard carry, per 10 F, per 1,000 ft, percent at 5,000 ft
MODEL = [
    ("M1", "driver", "pga", 282.6, 1.04, 2.77, 4.2),
    ("M2", "driver", "amateur", 212.9, 0.87, 1.95, 3.8),
    ("M3", "7i", "amateur", 141.3, 1.15, 2.18, 7.3),
    ("M4", "9i", "pga", 146.3, 1.50, 2.82, 9.6),
]


@pytest.mark.parametrize("mid, club, player, std, per10, per1k, pct5k", MODEL)
def test_model_values(mid, club, player, std, per10, per1k, pct5k):
    base = _row(carry.club_table(player, 70, 0), club)
    assert base["standard_yd"] == pytest.approx(std, abs=0.3), mid
    rate_t = (_today(player, club, 80, 0) - _today(player, club, 60, 0)) / 2.0
    assert rate_t == pytest.approx(per10, abs=0.1), mid
    assert _today(player, club, 70, 1000) - base["standard_yd"] == pytest.approx(per1k, abs=0.15), mid
    assert _row(carry.club_table(player, 70, 5000), club)["change_pct"] == pytest.approx(pct5k, abs=0.3), mid


@pytest.mark.parametrize("player", PLAYERS)
def test_p1_standard_day_no_change(player):
    for r in carry.club_table(player, 70, 0):
        assert r["change_yd"] == pytest.approx(0.0, abs=1e-9)


@pytest.mark.parametrize("player", PLAYERS)
def test_p2_standard_close_to_004(player):
    for r in carry.club_table(player, 70, 0):
        _, f = presets.fly(presets.preset(r["club"], player))
        assert abs(r["standard_yd"] - f.carry_yd) <= 1.0, r["club"]


@pytest.mark.parametrize("player", PLAYERS)
def test_p3_monotone_in_temperature_and_elevation(player):
    cold = carry.club_table(player, 40, 0)
    std = carry.club_table(player, 70, 0)
    hot = carry.club_table(player, 95, 0)
    high = carry.club_table(player, 70, 5000)
    for c, s, h, hi in zip(cold, std, hot, high):
        assert c["today_yd"] < s["today_yd"] < h["today_yd"], c["club"]
        assert hi["today_yd"] > s["today_yd"], c["club"]


def test_p4_humidity_small_and_positive():
    dry = carry.club_table("pga", 70, 0, rh=0.0)
    wet = carry.club_table("pga", 70, 0, rh=1.0)
    for d, w in zip(dry, wet):
        assert 0.0 < w["today_yd"] - d["today_yd"] < 1.5, d["club"]


@pytest.mark.parametrize("player", ("pga", "amateur"))
def test_p5_driver_gains_less_percent_than_wedge(player):
    t = carry.club_table(player, 70, 5000)
    assert _row(t, "driver")["change_pct"] < _row(t, "pw")["change_pct"]


def test_p6_pressure_trap():
    plain = air.conditions(70, 5000).density
    via_altimeter = air.conditions(70, 5000, altimeter_inhg=29.92).density
    trap = air.conditions(70, 5000, station_pa=101325.0).density
    assert via_altimeter == pytest.approx(plain, rel=2e-3)
    assert trap >= 1.15 * plain


def test_club_speed_override_moves_one_club():
    base = carry.club_table("amateur", 70, 0)
    fast = carry.club_table("amateur", 70, 0, club_speeds={"7i": 90.0})
    for b, f in zip(base, fast):
        if b["club"] == "7i":
            assert f["standard_yd"] > b["standard_yd"]
        else:
            assert f["standard_yd"] == pytest.approx(b["standard_yd"], abs=1e-9)
