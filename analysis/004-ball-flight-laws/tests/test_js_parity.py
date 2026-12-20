"""Runs the JS port's parity test (site/ball-flight/tests/parity.mjs) under node.

The node script loads the JSON that export.py wrote to site/ball-flight/data,
replays every golden case through site/ball-flight/flight.js and compares it
with the Python output. Skipped when node is not installed. Regenerate the
JSON with `python export.py` after any model change, or this fails. The ideal
band fixture site/ball-flight/tests/ideals_fixture.json comes from
dump_ideals_fixture.py and is checked for staleness here too.
"""

import json
import math
import os
import shutil
import subprocess
import sys

import pytest

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, "..", "..", ".."))
TESTS_DIR = os.path.join(REPO, "site", "ball-flight", "tests")
SCRIPT = os.path.join(TESTS_DIR, "parity.mjs")
FIXTURE = os.path.join(TESTS_DIR, "ideals_fixture.json")
DUMP = os.path.join(TESTS_DIR, "dump_ideals_fixture.py")
NODE_FALLBACKS = ("/usr/local/bin/node", "/opt/homebrew/bin/node")


def _node():
    node = shutil.which("node")
    if node is None:
        node = next((p for p in NODE_FALLBACKS if os.path.exists(p)), None)
    return node


def _diff(a, b, path="$"):
    """First place two parsed JSON values differ, with floats compared to 1e-9.

    The fixture holds solver output. Python 3.12 and 3.13 can disagree in the
    last digit of a float, which a byte compare reports as stale.
    """
    if isinstance(a, bool) or isinstance(b, bool) or not isinstance(a, (int, float)) or not isinstance(b, (int, float)):
        if type(a) is not type(b):
            return f"{path}: {a!r} != {b!r}"
        if isinstance(a, dict):
            if a.keys() != b.keys():
                return f"{path}: keys {sorted(a)} != {sorted(b)}"
            return next((d for k in a if (d := _diff(a[k], b[k], f"{path}.{k}"))), None)
        if isinstance(a, list):
            if len(a) != len(b):
                return f"{path}: length {len(a)} != {len(b)}"
            return next((d for i, (x, y) in enumerate(zip(a, b)) if (d := _diff(x, y, f"{path}[{i}]"))), None)
        return None if a == b else f"{path}: {a!r} != {b!r}"
    return None if math.isclose(a, b, rel_tol=1e-9, abs_tol=1e-12) else f"{path}: {a!r} != {b!r}"


def test_diff_tolerates_last_digit_floats_only():
    assert _diff({"x": [46.999298473678905]}, {"x": [46.99929847367891]}) is None
    assert _diff({"x": [47.0]}, {"x": [47.001]}) == "$.x[0]: 47.0 != 47.001"
    assert _diff({"x": None}, {"x": 0.0}) is not None
    assert _diff({"x": 1}, {"y": 1}) is not None


def test_ideals_fixture_is_current(tmp_path):
    out = tmp_path / "ideals_fixture.json"
    subprocess.run([sys.executable, DUMP, str(out)], cwd=REPO, check=True, capture_output=True, timeout=120)
    with open(FIXTURE) as fh:
        committed = json.load(fh)
    difference = _diff(json.loads(out.read_text()), committed)
    assert difference is None, (
        f"site/ball-flight/tests/ideals_fixture.json is stale ({difference}), regenerate it with "
        "analysis/004-ball-flight-laws/.venv/bin/python site/ball-flight/tests/dump_ideals_fixture.py"
    )


def test_js_matches_python():
    node = _node()
    if node is None:
        pytest.skip("node is not installed, so site/ball-flight/tests/parity.mjs cannot run")
    proc = subprocess.run([node, SCRIPT], cwd=REPO, capture_output=True, text=True, timeout=120)
    assert proc.returncode == 0, f"JS parity test failed:\n{proc.stdout}\n{proc.stderr}"
    assert "PARITY OK" in proc.stdout
