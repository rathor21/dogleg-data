"""Contract tests for tempo.py: reference values R1 to R7, model values M1 to M11, properties P1 to P5.
See CONTRACT.md. Written by the evaluator; the builder must not edit them.

The source figures restate SOURCES.md (S1, S4 to S7, S9 to S11, S15). The model values come from the
evaluator's own implementation of the contract, so the tests check tempo.py against the contract, not a copy of it."""

import copy
import math

import pytest

import tempo as tp

ABS = 1e-9
FULL = ("18-6", "21-7", "24-8", "27-9", "30-10")


def close(x, tol=ABS):
    return pytest.approx(x, abs=tol, rel=0)


# ---------------------------------------------------------------- constants

def test_constants():
    assert tp.FPS == 30
    assert tuple(tp.MODES) == ("full", "putt") and tp.DEFAULT_MODE == "full"
    assert tuple(tp.PRESET_KEYS["full"]) == FULL and tuple(tp.PRESET_KEYS["putt"]) == ("sam",)
    assert tp.DEFAULT_PRESET == {"full": "24-8", "putt": "sam"}
    assert tuple(tp.BACK_MS) == (400, 2000) and tuple(tp.DOWN_MS) == (150, 800)
    assert tuple(tp.PAUSE_S) == (2, 10) and tp.DEFAULT_PAUSE_S == 4


# ---------------------------------------------------------------- reference values

def test_r1_frames_at_30_fps():
    assert tp.frames_to_s(24) == close(0.8) and tp.frames_to_s(8) == close(8 / 30)
    assert tp.frames_to_s(48, 60) == close(0.8)
    assert tp.preset_times("24-8") == (close(0.8), close(0.2666666667, 1e-9))
    assert tp.preset_times("21-7") == (close(0.7), close(0.2333333333, 1e-9))
    for key in FULL:
        b, d = (int(x) for x in key.split("-"))
        assert tp.preset_times(key) == (close(b / 30), close(d / 30))


def test_r2_beat():
    assert tp.beat(tp.preset_times("24-8")[1])["bpm_text"] == "225 bpm"
    assert tp.beat(tp.preset_times("21-7")[1])["bpm_text"] == "257 bpm"
    assert tp.beat(0.25)["bpm"] == close(240) and tp.beat(0.25)["beat_s"] == close(0.25)


def test_r3_putting():
    assert tp.preset_times("sam") == (close(0.670), close(0.317))
    assert tp.ratio_text(*tp.preset_times("sam")) == "2.1 to 1"


@pytest.mark.parametrize("b,d,r", [(731, 258, 2.8), (724, 248, 2.9), (692, 201, 3.4), (817, 385, 2.1),
                                   (830, 433, 1.9), (750, 310, 2.4)])
def test_r4_single_golfers(b, d, r):
    assert tp.ratio(b / 1000, d / 1000) == pytest.approx(r, abs=0.05)
    assert tp.ratio_text(b / 1000, d / 1000) == f"{r:.1f} to 1"


def test_r5_group_means():
    assert tp.ratio_text(0.80, 0.29) == "2.8 to 1"
    assert tp.ratio_text(1.04, 0.34) == "3.1 to 1"


def test_r6_r7_stated_ratios():
    # S7 847 ms back with 233 to 296 ms down brackets its stated 3.2; S11's 1.14 / 0.32 sits by its stated 3.56.
    assert tp.ratio(0.847, 0.296) < 3.2 < tp.ratio(0.847, 0.233)
    assert tp.ratio(1.14, 0.32) == pytest.approx(3.56, abs=0.01)
    assert 2.5 <= 3.0 <= 3.5 and 3.7 < 3.9  # S1 range and S9 (UNVERIFIED) restated


# ---------------------------------------------------------------- model values

def test_m1_m2_presets():
    want = {"18-6": "0.60 s back, 0.20 s down: 3.0 to 1", "21-7": "0.70 s back, 0.23 s down: 3.0 to 1",
            "24-8": "0.80 s back, 0.27 s down: 3.0 to 1", "27-9": "0.90 s back, 0.30 s down: 3.0 to 1",
            "30-10": "1.00 s back, 0.33 s down: 3.0 to 1", "sam": "0.67 s back, 0.32 s down: 2.1 to 1"}
    for key, text in want.items():
        assert tp.count_text(*tp.preset_times(key)) == text, key


def test_m3_m4_schedule():
    b, d = tp.preset_times("24-8")
    s = tp.schedule(b, d, 4, 2)
    assert [x["kind"] for x in s] == ["takeaway", "top", "impact"] * 2
    assert [x["rep"] for x in s] == [0, 0, 0, 1, 1, 1]
    for got, want in zip([x["t"] for x in s], [0, 0.8, 1.0666666667, 5.0666666667, 5.8666666667, 6.1333333333]):
        assert got == close(want, 1e-9)
    assert tp.period_s(b, d, 4) == close(5.0666666667, 1e-9)


def test_m5_bpm():
    want = {"18-6": "300 bpm", "21-7": "257 bpm", "24-8": "225 bpm", "27-9": "200 bpm", "30-10": "180 bpm",
            "sam": "189 bpm"}
    for key, text in want.items():
        assert tp.beat(tp.preset_times(key)[1])["bpm_text"] == text, key


def test_m6_student():
    assert tp.count_text(1.04, 0.34) == "1.04 s back, 0.34 s down: 3.1 to 1"


def test_m7_m8_locked_edit():
    p = tp.preset_times("24-8")
    assert tp.locked_edit("back", 0.9, *p) == (close(0.9), close(0.3))
    assert tp.locked_edit("down", 0.8, *p) == (close(2.0), close(0.667))
    assert tp.locked_edit("back", 0.4, *p) == (close(0.45), close(0.15))
    assert tp.locked_edit("back", 1.0, *tp.preset_times("sam")) == (close(1.0), close(0.473))


def test_m9_m10_url():
    s = tp.state_from_url("")
    assert (s["mode"], s["preset"], s["lock"], s["pause_s"], s["sound"]) == ("full", "24-8", True, 4, "tones")
    assert (s["back_s"], s["down_s"]) == (close(0.8), close(8 / 30))
    s = tp.state_from_url("b=1040&d=340&l=0&p=6&s=beat")
    assert (s["mode"], s["preset"], s["lock"], s["pause_s"], s["sound"]) == ("full", None, False, 6, "beat")
    assert (s["back_s"], s["down_s"]) == (close(1.04), close(0.34))
    s = tp.state_from_url("m=putt")
    assert (s["mode"], s["preset"]) == ("putt", "sam")


def test_m11_texts():
    assert tp.time_text(0.265) == "0.27 s"
    assert tp.time_text(0.8) == "0.80 s"
    assert tp.ratio_text(0.9, 0.25) == "3.6 to 1"
    assert tp.round_half_up(2.5) == 3 and tp.round_half_up(-2.5) == -3 and tp.round_half_up(0.125, 2) == 0.13


# ---------------------------------------------------------------- properties

@pytest.mark.parametrize("key", FULL + ("sam",))
@pytest.mark.parametrize("pause", [2, 4, 10])
def test_p1_schedule_gaps(key, pause):
    b, d = tp.preset_times(key)
    s = tp.schedule(b, d, pause, 3)
    assert len(s) == 9
    for k in range(3):
        t0, t1, t2 = (s[3 * k + i]["t"] for i in range(3))
        assert t0 == close(k * tp.period_s(b, d, pause))
        assert t1 - t0 == close(b) and t2 - t1 == close(d)


def test_p2_full_presets_are_three_to_one():
    for key in FULL:
        assert tp.ratio(*tp.preset_times(key)) == pytest.approx(3.0, abs=1e-12)
        assert tp.ratio_text(*tp.preset_times(key)) == "3.0 to 1"


def _whole_ms(x):
    return abs(x * 1000 - round(x * 1000)) < 1e-9


def test_p3_locked_edit_grid():
    starts = [tp.preset_times(k) for k in FULL + ("sam",)] + [(1.04, 0.34), (0.45, 0.3), (2.0, 0.15)]
    for b, d in starts:
        r = b / d
        for which, lo, hi in (("back", 400, 2000), ("down", 150, 800)):
            for v in range(lo, hi + 1, 10):
                nb, nd = tp.locked_edit(which, v / 1000, b, d)
                assert _whole_ms(nb) and _whole_ms(nd), (which, v, b, d)
                assert 0.4 - 1e-12 <= nb <= 2.0 + 1e-12 and 0.15 - 1e-12 <= nd <= 0.8 + 1e-12
                other = v / r if which == "back" else v * r
                olo, ohi = (150, 800) if which == "back" else (400, 2000)
                if olo + 1 <= other <= ohi - 1:
                    assert (nb if which == "back" else nd) == close(v / 1000)
                    assert nb / nd == pytest.approx(r, rel=0.5 / (nd * 1000) + 1e-9)


QS = ["", "m=putt", "m=bogus", "t=21-7", "t=sam", "m=putt&t=24-8", "m=putt&t=sam", "t=99-1", "b=900", "d=300",
      "b=900&d=300", "b=399&d=300", "b=2001&d=300", "b=900&d=149", "b=900&d=801", "b=9.5&d=300", "b=-900&d=300",
      "b=abc&d=300", "b=&d=", "l=0", "l=1", "l=no", "p=1", "p=2", "p=10", "p=11", "p=4.5", "s=beat", "s=tones",
      "s=x", "m=putt&b=1000&d=473", "t=27-9&b=1040&d=340", "?t=18-6"]


@pytest.mark.parametrize("qs", QS)
def test_p4_url_never_raises(qs):
    s = tp.state_from_url(qs)
    assert s["mode"] in tp.MODES
    assert s["preset"] is None or s["preset"] in tp.PRESET_KEYS[s["mode"]]
    assert 0.4 - 1e-12 <= s["back_s"] <= 2.0 + 1e-12 and 0.15 - 1e-12 <= s["down_s"] <= 0.8 + 1e-12
    assert 2 <= s["pause_s"] <= 10 and isinstance(s["lock"], bool) and s["sound"] in ("tones", "beat")
    if s["preset"] is not None:
        assert (s["back_s"], s["down_s"]) == tuple(close(x) for x in tp.preset_times(s["preset"]))


def test_p4_url_specifics():
    assert tp.state_from_url("m=putt&t=24-8")["preset"] == "sam"
    assert tp.state_from_url("b=900")["preset"] == "24-8"
    assert tp.state_from_url("b=9.5&d=300")["preset"] == "24-8"
    assert tp.state_from_url("t=27-9&b=1040&d=340")["preset"] is None
    assert tp.state_from_url("p=11")["pause_s"] == 4 and tp.state_from_url("p=10")["pause_s"] == 10
    assert tp.state_from_url("l=1")["lock"] is True and tp.state_from_url("l=0")["lock"] is False


@pytest.mark.parametrize("call", [
    lambda: tp.ratio(0.39, 0.3), lambda: tp.ratio(2.01, 0.3), lambda: tp.ratio(0.8, 0.149),
    lambda: tp.ratio(0.8, 0.81), lambda: tp.count_text(float("nan"), 0.3), lambda: tp.ratio(True, 0.3),
    lambda: tp.ratio("0.8", 0.3), lambda: tp.schedule(0.8, 0.3, 1, 1), lambda: tp.schedule(0.8, 0.3, 11, 1),
    lambda: tp.schedule(0.8, 0.3, 4, 0), lambda: tp.schedule(0.8, 0.3, 4, 1.5), lambda: tp.beat(0.1),
    lambda: tp.beat_schedule(0.3, 0), lambda: tp.preset_times("25-8"), lambda: tp.locked_edit("top", 0.8, 0.8, 0.3),
    lambda: tp.locked_edit("back", 2.5, 0.8, 0.3), lambda: tp.locked_edit("down", 0.1, 0.8, 0.3),
    lambda: tp.frames_to_s(float("inf")),
])
def test_p5_value_errors(call):
    with pytest.raises(ValueError):
        call()


def test_p5_no_mutation():
    before = copy.deepcopy((tp.PRESET_KEYS, tp.DEFAULT_PRESET, tp.BACK_MS, tp.DOWN_MS, tp.PAUSE_S))
    for key in FULL + ("sam",):
        b, d = tp.preset_times(key)
        tp.schedule(b, d, 4, 3)
        tp.locked_edit("back", 1.2, b, d)
        tp.state_from_url("m=putt&b=1000&d=400")
    assert before == (tp.PRESET_KEYS, tp.DEFAULT_PRESET, tp.BACK_MS, tp.DOWN_MS, tp.PAUSE_S)


def test_beat_schedule():
    assert tp.beat_schedule(0.25, 5) == [close(x) for x in (0, 0.25, 0.5, 0.75, 1.0)]
    assert math.isclose(tp.beat_schedule(8 / 30, 4)[3], 0.8, abs_tol=1e-12)
