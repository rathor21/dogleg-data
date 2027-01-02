"""The rule for a fair putt, which the nines and the pool of greens share."""

import os
import sys

import pytest

import greens as g
from test_contract_courses import DATA

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "greens"))
import build  # noqa: E402


@pytest.mark.parametrize("nine,number", [("bethpage-black-front", 7), ("memorial-park-front", 2), ("whistling-straits-back", 17)])
def test_place_returns_the_putts_that_ship(nine, number):
    h = next(h for h in g.load_nine(os.path.join(DATA, nine + ".json"))["holes"] if h["number"] == number)
    for mode, putt in h["putts"].items():
        k = (number - 1) % 9
        assert build.place(h, g.LENGTHS[mode][k], mode, build.KIND[mode][k], 0) == putt, mode
