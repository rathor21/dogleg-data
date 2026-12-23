"""Write the numbers the article charts plot, straight from the analysis code and its results files.

    python scripts/seo/article-numbers.py           rewrites site/fairway-vs-rough/article-data.js and site/tee-shot-distance/article-data.js
    python scripts/seo/article-numbers.py --check   exits 1 if either file differs from a fresh run

It needs numpy and nothing else. It reads analysis/ and never writes there. After a run, rerun
scripts/seo/prerender.mjs and scripts/seo/chart-images.mjs so the pages and the images follow.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / "site"
DOTS = 260  # dots drawn on each green in the landing picture, as in chart5.py


def fairway():
    """001. Break-even yards from the calculators' table, greens hit from results/gir.json, the rest from data.py."""
    import data
    import montecarlo as mc
    page = (SITE / "fairway-vs-rough" / "dashboard.html").read_text()
    worth = json.loads(re.search(r'<script id="dashboard-data" type="application/json">\s*(\{.*?\})\s*</script>', page, re.S)[1])["worth"]
    gir = json.loads((ROOT / "analysis/001-fairway-vs-rough/results/gir.json").read_text())
    at = worth["distances"].index(150)
    who = ["tour", "10", "20", "30"]
    spots = {}
    for lie in ("fairway", "rough"):
        x, y = mc.landing_spots(gir["chart5"]["distance_yd"], int(gir["chart5"]["tier"]), lie, "moderate")
        spots[lie] = [[round(float(a), 1), round(float(b), 1)] for a, b in zip(x[:DOTS], y[:DOTS])]
    return {
        "worth": {"yards": worth["distances"], **{k: worth["worth_moderate"][k] for k in who}},
        "at150": {k: worth["worth_moderate"][k][at] for k in who},
        "rough": {name: data.ROUGH_SEVERITY[name] for name in ("light", "moderate", "deep")},
        "tour": {"yards": data.TOUR_DIST, "fairway": data.TOUR_FAIRWAY, "rough": data.TOUR_ROUGH},
        "closeness": {"yards": data.PROX_DIST_MID, **{str(k): data.PROX_PCT[k] for k in (0, 10, 20)}},
        "same": gir["chart3"], "gap": gir["chart4"], "pattern": gir["chart5"],
        "green": mc.GREEN_RADIUS_YD, "spots": spots,
    }


def tee_shot():
    """002. The same calls into model.py that chart1.py to chart6.py make."""
    import data
    from model import bailout_threshold, benchmark_score, club_verdict, expected_score, neutral_distance, strokes_to_holeout, tee_outcomes
    tiers, hole = list(data.TIERS), 400
    average = {t: round(data.DRIVER[t]["mean"], 1) for t in tiers}
    holes, drives, mid = list(range(300, 481, 10)), list(range(150, 311, 5)), 15
    need = {t: [round(neutral_distance(h, t)["threshold"], 1) for h in holes] for t in tiers}
    score = {t: [round(expected_score(hole, t, "driver", float(d)), 4) for d in drives] for t in (5, 10, 15, 20)}
    base = expected_score(hole, mid)

    # chart3.py: the club's own carry with the driver's lie mix, which leaves the cost of the longer approach.
    _, _, lies = tee_outcomes("driver", mid)

    def approach_only(club):
        carries, weights, _ = tee_outcomes(club, mid)
        total = 1.0
        for carry, w, lie in zip(carries, weights, lies):
            left = max(hole - carry, data.LEFTOVER_FLOOR_YD)
            rough = strokes_to_holeout(left, "rough", mid)
            total += w * (lie["fairway"] * strokes_to_holeout(left, "fairway", mid) + lie["rough"] * rough + lie["trouble"] * (rough + data.TROUBLE_COST[mid]))
        return total - base

    wood = {}
    for t in tiers:
        wood[t] = []
        for h in range(300, 481, 20):
            scores = club_verdict(h, t)["scores"]
            wood[t].append(round(scores["wood"] - min(scores.values()), 4))
    return {
        "tiers": tiers, "average": average,
        "need": {"holes": holes, **need},
        "flat": {"hole": hole, "drives": drives, "margin": data.COST_MARGIN, "score": score, "typical": {t: round(benchmark_score(hole, t), 4) for t in score}, "need": {t: round(neutral_distance(hole, t)["threshold"], 1) for t in score}},
        "shorter": {"handicap": mid, "drives": {d: round(expected_score(hole, mid, "driver", float(d)) - base, 4) for d in (180, 200, 220, 240, 260)},
                    "clubs": {c: {"net": round(expected_score(hole, mid, c) - base, 4), "approach": round(approach_only(c), 4)} for c in ("wood", "hybrid", "iron")}},
        "wood": {"holes": list(range(300, 481, 20)), **wood},
        "quote": {"handicap": 10, "hole": 360, "need": round(neutral_distance(360, 10)["threshold"], 1), "average": average[10]},
        "out": {"strokes": data.OB_COST, **{c: {t: round(100 * bailout_threshold(hole, t, c), 3) for t in tiers} for c in ("wood", "hybrid")}},
    }


JOBS = {"fairway-vs-rough": ("001-fairway-vs-rough", fairway), "tee-shot-distance": ("002-tee-shot-distance", tee_shot)}


def render(slug):
    folder, make = JOBS[slug]
    sys.path.insert(0, str(ROOT / "analysis" / folder))
    lines = ",\n".join(f"  {json.dumps(k)}: {json.dumps(v, separators=(',', ':'))}" for k, v in make().items())
    return f"// The numbers this article's charts plot. Written by scripts/seo/article-numbers.py from analysis/{folder}. Do not edit by hand.\nexport const DATA = {{\n{lines}\n}};\n"


if __name__ == "__main__":
    args = sys.argv[1:]
    if args and args[0] in JOBS:  # one analysis per process, because both folders have a data.py
        sys.stdout.write(render(args[0]))
        sys.exit()
    stale = 0
    for slug in JOBS:
        text = subprocess.run([sys.executable, "-B", __file__, slug], check=True, capture_output=True, text=True).stdout
        file = SITE / slug / "article-data.js"
        if "--check" in args:
            same = file.exists() and file.read_text() == text
            stale += not same
            print(f"{'ok   ' if same else 'STALE'} {file.relative_to(ROOT)}")
        else:
            file.write_text(text)
            print(f"wrote {file.relative_to(ROOT)}")
    sys.exit(1 if stale else 0)
