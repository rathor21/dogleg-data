import os
import re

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


def test_results_file_and_page_match_the_model():
    assert export.problems() == []


def test_proximity_inputs_match_the_source_log():
    with open(os.path.join(export.HERE, "SOURCES.md"), encoding="utf-8") as f:
        rows = re.findall(r"^\| (\d+)-(\d+) \| ([\d.]+) \| ([\d.]+) \| ([\d.]+) \| ([\d.]+) \| ([\d.]+) \|$", f.read(), re.M)
    assert len(rows) == len(PROX_DIST_MID)
    for i, (low, high, h0, _h5, h10, _h15, h20) in enumerate(rows):
        assert PROX_DIST_MID[i] == pytest.approx((int(low) + int(high)) / 2, abs=0.01)
        assert (PROX_PCT[0][i], PROX_PCT[10][i], PROX_PCT[20][i]) == (float(h0), float(h10), float(h20)), (low, high)


def test_article_text_matches_the_results_file():
    """The greens-hit chart and the sentences around it print the numbers in the results file."""
    with open(os.path.join(export.SITE, "fairway-vs-rough", "index.html"), encoding="utf-8") as f:
        article = " ".join(re.sub(r"<[^>]*>", " ", f.read()).split())
    c3 = export.read_results()["chart3"]
    names = ["Tour pro", "Scratch", "10 handicap", "20 handicap", "30 handicap"]
    chart = " ".join(f"{n} {f:.0f}% Fairway {r:.0f}% Rough" for n, f, r in zip(names, c3["fairway"], c3["rough_moderate"]))
    assert chart in article
    assert f"a Tour pro gives up {c3['gap'][0]:.0f} points of green-hitting chance. A 20 handicap gives up {c3['gap'][3]:.0f}." in article
    assert f"The corrected figure is {c3['fairway'][3]:.0f}%" in article
