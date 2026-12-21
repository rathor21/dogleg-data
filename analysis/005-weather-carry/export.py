"""Site data export for release 005: the JS parity fixture and the results file.

    python export.py

Writes
  site/weather-carry/tests/parity_fixture.json
      the grid the page's JS must reproduce (tests/parity.mjs): 3 players x 12
      clubs x 11 conditions (standard day, both range corners, cold, hot, 5,000
      ft, altimeter and station pressure, a club speed override), plus air
      vectors, inputs that must throw, and the static numbers the page prints
      (`published`, checked against the <span data-num> text in index.html).
  analysis/005-weather-carry/results/005_results.json and 005_results.csv
      every number the page publishes that does not come live from
      carry.club_table, and the per-club rates (per 10 F, per 1,000 ft, percent
      at 5,000 ft) for every player, in the pattern of 004's golden data.
      `answers` holds the rows of the static answer tables; scripts/seo/prerender.mjs
      refuses to write a page whose cells differ from them.
Idempotent and deterministic: sorted keys, floats to 12 significant digits.
"""

import csv
import io
import json
import os
from math import isfinite

import air
import carry
import presets

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, "..", ".."))
FIXTURE = os.path.join(REPO, "site", "weather-carry", "tests", "parity_fixture.json")
RESULTS_DIR = os.path.join(HERE, "results")
SIG = 12

PLAYERS = presets.PLAYERS
CLUBS = presets.CLUBS

# (conditions, club_speeds). Conditions use the Python keyword names.
GRID = [
    (dict(temp_f=70.0, elev_ft=0.0), None),  # standard day
    (dict(temp_f=20.0, elev_ft=-100.0, rh=0.0), None),  # cold, dense corner
    (dict(temp_f=110.0, elev_ft=10000.0, rh=1.0), None),  # hot, thin corner
    (dict(temp_f=20.0, elev_ft=10000.0, rh=1.0), None),
    (dict(temp_f=110.0, elev_ft=-100.0, rh=0.0), None),
    (dict(temp_f=40.0, elev_ft=0.0), None),
    (dict(temp_f=95.0, elev_ft=0.0), None),
    (dict(temp_f=70.0, elev_ft=5000.0), None),
    (dict(temp_f=65.0, elev_ft=6000.0, altimeter_inhg=30.10), None),  # weather app reading
    (dict(temp_f=70.0, elev_ft=3000.0, rh=0.3, station_pa=95000.0), None),
    (dict(temp_f=45.0, elev_ft=0.0), {"7i": 80.0, "driver": 120.0}),
]

BAD = [
    dict(temp_f=19.9, elev_ft=0.0),
    dict(temp_f=110.1, elev_ft=0.0),
    dict(temp_f=70.0, elev_ft=-100.1),
    dict(temp_f=70.0, elev_ft=10000.1),
    dict(temp_f=70.0, elev_ft=0.0, rh=-0.01),
    dict(temp_f=70.0, elev_ft=0.0, rh=1.01),
    dict(temp_f=70.0, elev_ft=0.0, station_pa=0.0),
    dict(temp_f=70.0, elev_ft=0.0, altimeter_inhg=-1.0),
    dict(temp_f=70.0, elev_ft=0.0, station_pa=101325.0, altimeter_inhg=29.92),
]


def clean(obj, sig=SIG):
    if isinstance(obj, float):
        if not isfinite(obj):
            raise ValueError(f"non-finite value {obj!r}")
        v = float(f"{obj:.{sig}g}")
        return 0.0 if v == 0.0 else v
    if isinstance(obj, dict):
        return {k: clean(v, sig) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [clean(v, sig) for v in obj]
    return obj


def dumps(obj):
    return (json.dumps(clean(obj), sort_keys=True, separators=(",", ":"), allow_nan=False) + "\n").encode("utf-8")


def _row(table, club):
    return next(r for r in table if r["club"] == club)


def _air_vectors():
    out = []
    for t_c in (-6.0, 0.0, 15.0, 20.0, 35.0, 43.0):
        out.append(dict(fn="saturation_vapor_pressure", args=[t_c + 273.15], value=air.saturation_vapor_pressure(t_c + 273.15)))
        out.append(dict(fn="viscosity", args=[t_c + 273.15], value=air.viscosity(t_c + 273.15)))
    for t_c, p, rh in ((15.0, 101325.0, 0.0), (21.1111111111, 101325.0, 0.5), (-6.6, 70000.0, 1.0), (43.3, 103000.0, 1.0)):
        out.append(dict(fn="density", args=[t_c, p, rh], value=air.density(t_c, p, rh)))
    for m in (-30.48, 0.0, 914.4, 1524.0, 3048.0):
        out.append(dict(fn="standard_pressure", args=[m], value=air.standard_pressure(m)))
    for a, ft in ((29.92, 0.0), (29.92, 5000.0), (30.10, 6000.0), (28.5, 10000.0), (31.0, -100.0)):
        out.append(dict(fn="station_pressure_from_altimeter", args=[a, ft], value=air.station_pressure_from_altimeter(a, ft)))
    return out


def build_cases():
    cases = []
    for cond, speeds in GRID:
        a = air.conditions(**cond)
        p = air.course_pressure(cond["elev_ft"], cond.get("station_pa"), cond.get("altimeter_inhg"))
        for player in PLAYERS:
            table = carry.club_table(player, club_speeds=speeds, **cond)
            for r in table:
                c = dict(player=player, club=r["club"], conditions=cond,
                         expected=dict(density=a.density, viscosity=a.viscosity, pressure_pa=p,
                                       standard_yd=r["standard_yd"], today_yd=r["today_yd"],
                                       change_yd=r["change_yd"], change_pct=r["change_pct"]))
                if speeds:
                    c["club_speeds"] = speeds
                cases.append(c)
    return cases


def rates(player, club):
    """Model rates for one club: per 10 F (60 to 80 F, sea level), per 1,000 ft (70 F), percent at 5,000 ft."""
    std = _row(carry.club_table(player, 70, 0), club)["standard_yd"]
    t60 = _row(carry.club_table(player, 60, 0), club)["today_yd"]
    t80 = _row(carry.club_table(player, 80, 0), club)["today_yd"]
    k1 = _row(carry.club_table(player, 70, 1000), club)["today_yd"]
    k5 = _row(carry.club_table(player, 70, 5000), club)["change_pct"]
    return dict(standard_yd=std, per_10f_yd=(t80 - t60) / 2.0, per_1000ft_yd=k1 - std, pct_5000ft=k5)


def build_published():
    """Static numbers the page prints, as key -> text. index.html holds each in <span data-num="key">."""
    std = air.STANDARD_DAY.density
    r6 = air.conditions(70, 5000).density / std
    r5 = (air.density(15.0 - 0.0065 * 1524.0, air.standard_pressure(1524.0), 0.0)
          / air.density(15.0, 101325.0, 0.0))
    dry = carry.club_table("pga", 70, 0, rh=0.0)
    wet = carry.club_table("pga", 70, 0, rh=1.0)
    hum = [w["today_yd"] - d["today_yd"] for d, w in zip(dry, wet)]
    trap = air.conditions(70, 5000, station_pa=101325.0).density / air.conditions(70, 5000).density
    return {
        "std-density": f"{std:.3f}",
        "std-pressure-inhg": f"{air.P0_INHG:.2f}",
        "ratio-5000": f"{r6:.2f}",
        "thinner-5000": f"{100 * (1 - r6):.0f}",
        "ratio-5000-isa": f"{r5:.2f}",
        "humid-gain-lo": f"{min(hum):.1f}",
        "humid-gain-hi": f"{max(hum):.1f}",
        "trap-denser": f"{100 * (trap - 1):.0f}",
    }


ANSWER_PLAYER = "amateur"
ANSWER_CLUBS = ("7i", "driver")
ANSWER_TEMPS_F = (40, 50, 60, 70, 80, 90)
ANSWER_ELEVS_FT = (0, 1000, 2500, 5000, 7000)


def build_answers():
    """Rows of the static answer tables on the page: carry and change by temperature and by elevation."""
    def row(temp_f, elev_ft):
        table = carry.club_table(ANSWER_PLAYER, temp_f, elev_ft)
        return dict(temp_f=temp_f, elev_ft=elev_ft, clubs={
            c: {k: _row(table, c)[k] for k in ("today_yd", "change_yd", "change_pct")} for c in ANSWER_CLUBS})
    return dict(player=ANSWER_PLAYER,
                by_temperature=[row(t, 0) for t in ANSWER_TEMPS_F],
                by_elevation=[row(70, e) for e in ANSWER_ELEVS_FT])


def build_results(published):
    rows = []
    for player in PLAYERS:
        for club in CLUBS:
            rows.append(dict(player=player, club=club, **rates(player, club)))
    return dict(
        note="Generated by analysis/005-weather-carry/export.py. Standard day: 70 F, sea level, 50% RH, 101325 Pa.",
        standard_day=dict(temp_f=70.0, elev_ft=0.0, rh=0.5, pressure_pa=air.P0_PA,
                          density=air.STANDARD_DAY.density, viscosity=air.STANDARD_DAY.viscosity),
        published=published,
        answers=build_answers(),
        clubs=rows,
    )


def results_csv(results):
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(["player", "club", "standard_yd", "per_10f_yd", "per_1000ft_yd", "pct_5000ft"])
    for r in results["clubs"]:
        w.writerow([r["player"], r["club"], f"{r['standard_yd']:.1f}", f"{r['per_10f_yd']:.2f}",
                    f"{r['per_1000ft_yd']:.2f}", f"{r['pct_5000ft']:.1f}"])
    w.writerow([])
    w.writerow(["published_key", "text"])
    for k in sorted(results["published"]):
        w.writerow([k, results["published"][k]])
    return buf.getvalue().encode("utf-8")


def build():
    published = build_published()
    fixture = dict(
        generated_by="analysis/005-weather-carry/export.py",
        tolerances=dict(air_rel=1e-6, carry_yd=0.01),
        air_vectors=_air_vectors(),
        cases=build_cases(),
        bad_conditions=BAD,
        published=published,
    )
    results = build_results(published)
    return {
        FIXTURE: dumps(fixture),
        os.path.join(RESULTS_DIR, "005_results.json"): dumps(results),
        os.path.join(RESULTS_DIR, "005_results.csv"): results_csv(results),
    }


def main():
    for path, body in build().items():
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as fh:
            fh.write(body)
        print(f"wrote {os.path.relpath(path, REPO)} ({len(body)} bytes)")


if __name__ == "__main__":
    main()
