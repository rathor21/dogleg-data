import json

import numpy as np
import pytest

import export
import montecarlo as mc
from data import PROX_DIST_MID, PROX_PCT, ROUGH_SEVERITY

AMATEURS = [t for t in mc.TIERS if t != "tour"]
DISTANCES = range(60, 251, 5)


@pytest.mark.parametrize("distance,tier,published", mc.FIT_TARGETS)
def test_matches_the_published_figures_it_was_fitted_to(distance, tier, published):
    assert mc.gir_pct(distance, tier) == pytest.approx(published, abs=5)


def test_predicts_the_published_figure_kept_out_of_the_fit():
    distance, tier, published = mc.HELD_OUT
    assert mc.HELD_OUT not in mc.FIT_TARGETS
    assert mc.gir_pct(distance, tier) == pytest.approx(published, abs=3)


def test_green_radius_is_the_fitted_one():
    assert mc.fit_green_radius() == mc.GREEN_RADIUS_YD


@pytest.mark.parametrize("tier", [0, 10, 20])
@pytest.mark.parametrize("distance", [103, 148, 203])
def test_simulated_misses_have_the_published_median(tier, distance):
    width, depth = mc.miss_pattern(distance, tier)
    published_yd = PROX_PCT[tier][PROX_DIST_MID.index(distance)] / 100 * distance
    assert np.median(np.hypot(width, depth)) == pytest.approx(published_yd, rel=1e-6)


@pytest.mark.parametrize("tier", mc.TIERS)
def test_farther_is_never_easier(tier):
    for lie, severity in [("fairway", "moderate")] + [("rough", s) for s in ROUGH_SEVERITY]:
        odds = [mc.gir_pct(d, tier, lie, severity) for d in DISTANCES]
        assert all(a >= b for a, b in zip(odds, odds[1:])), (lie, severity, odds)


@pytest.mark.parametrize("distance", DISTANCES)
def test_better_players_and_better_lies_hit_more_greens(distance):
    fairway = [mc.gir_pct(distance, t) for t in mc.TIERS]
    assert fairway == sorted(fairway, reverse=True)
    for tier in mc.TIERS:
        lies = [mc.gir_pct(distance, tier)] + [mc.gir_pct(distance, tier, "rough", s) for s in ("light", "moderate", "deep")]
        assert lies == sorted(lies, reverse=True), (tier, lies)


def test_page_shows_the_model_numbers():
    gir = json.loads(export.read_page()[1][2])["gir"]
    assert gir["gir"] == export.gir_grid(gir["distances"])
