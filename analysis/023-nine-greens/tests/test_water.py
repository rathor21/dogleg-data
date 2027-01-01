"""No green, ball or hole sits in water on the maps we ship, and the lake that belongs there stays.

On 2026-12-29 a canal cut off at the edge of the map download closed into a lake over all 18 holes of Cog Hill.
Every course test passed. The fix then took Lake Michigan off Whistling Straits. NINE_GREENS_DATA points the
tests at another folder, such as an old commit's.
"""

import glob
import json
import os

import pytest

from test_contract_courses import DATA, inside

FOLDER = os.environ.get("NINE_GREENS_DATA", DATA)
FILES = {os.path.basename(p)[:-5]: p for p in sorted(glob.glob(os.path.join(FOLDER, "*.json")))}


def holes(name):
    with open(FILES[name]) as fh:
        return json.load(fh).get("holes", [])


def water(hole):
    """The water shapes, in meters. A file keeps each as its kind, then steps of a tenth of a meter."""
    out = []
    for kind, *steps in hole["feat"]:
        if kind == "water":
            x = y = 0
            out.append([])
            for dx, dy in zip(steps[::2], steps[1::2]):
                x, y = x + dx, y + dy
                out[-1].append((x / 10, y / 10))
    return out


@pytest.mark.parametrize("name", FILES)
def test_no_green_ball_or_hole_in_water(name):
    wet = []
    for h in holes(name):
        spots = h["green"] + [p for putt in h["putts"].values() for p in (putt["ball"], putt["hole"])]
        if any(inside(w, *p) for w in water(h) for p in spots):
            wet.append(h["number"])
    assert not wet, f"{name}: holes {wet} sit in water"


def test_lake_michigan_is_on_the_map():
    assert any(water(h) for side in ("front", "back") for h in holes(f"whistling-straits-{side}"))
