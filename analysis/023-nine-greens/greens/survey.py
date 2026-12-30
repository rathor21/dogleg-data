"""Read one course: holes and shapes from OpenStreetMap, heights from the USGS. Needs numpy, Pillow and curl.

    python3 survey.py <course> [<course> ...]
    python3 survey.py famous [<putt>]

Raw answers land in cache/ (not committed). The result is cache/<course>.json: 18 holes in meters around
each green's center, x east and y north. Read dates and data sets are kept in it.
"""

import datetime as dt
import json
import math
import os
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image

from courses import COURSES
from famous import FAMOUS

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "cache")
OSM = "https://api.openstreetmap.org/api/0.6/map"
USGS = "https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer"
STEP = 0.5
SIGMA = 1.1  # m of smoothing: the survey has 1 m steps
MARGIN = 14  # m of ground around the green
KINDS = ("fairway", "bunker", "tee", "green", "water", "wood")
WATER = ("water", "water_hazard", "lateral_water_hazard")


def curl(out, url, *args):
    r = subprocess.run(["curl", "-sS", "--max-time", "45", "-o", out, "-w", "%{http_code}", *args, url],
                       capture_output=True, text=True)
    return r.stdout


def tiles(slug, box, depth=0):
    path = os.path.join(CACHE, f"{slug}_{'_'.join(f'{v:.4f}' for v in box)}.xml")
    if os.path.exists(path):
        return [path]
    for _ in range(4):
        code = curl(path + ".part", f"{OSM}?bbox={','.join(map(str, box))}")
        if code == "200":
            os.rename(path + ".part", path)
            return [path]
        if code == "400" and depth < 3:  # too many points for one answer
            x, y = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
            return sum((tiles(slug, b, depth + 1) for b in (
                (box[0], box[1], x, y), (x, box[1], box[2], y), (box[0], y, x, box[3]), (x, y, box[2], box[3]))), [])
        time.sleep(4)
    raise SystemExit(f"{slug}: OpenStreetMap did not answer")


def rings(parts, force=False):
    """Join a relation's outer ways end to end."""
    parts = [list(p) for p in parts if len(p) > 1]
    while parts:
        a = parts.pop(0)
        joined = True
        while joined and a[0] != a[-1]:
            joined = False
            for p in parts:
                if p[0] == a[-1] or p[-1] == a[-1]:
                    a += (p if p[0] == a[-1] else p[::-1])[1:]
                    parts.remove(p)
                    joined = True
                    break
        if force or a[0] == a[-1]:  # a piece that leaves the download is no shape: closed by force, a canal became a lake
            yield a


def shapes(paths, close=None):
    nodes, ways, found = {}, {}, {}
    roots = [ET.parse(p).getroot() for p in paths]
    for r in roots:
        nodes.update((n.get("id"), (float(n.get("lon")), float(n.get("lat")))) for n in r.iter("node"))
    tags = lambda e: {t.get("k"): t.get("v") for t in e.iter("tag")}
    for r in roots:
        for w in r.iter("way"):
            ways[w.get("id")] = [nodes[n.get("ref")] for n in w.iter("nd") if n.get("ref") in nodes]
            found["way/" + w.get("id")] = (tags(w), [ways[w.get("id")]])
    for r in roots:
        for e in r.iter("relation"):
            outer = [ways[m.get("ref")] for m in e.iter("member") if m.get("role") != "inner" and m.get("ref") in ways]
            found["relation/" + e.get("id")] = (tags(e), list(rings(outer, e.get("id") == close)))
    return found


def inside(p, poly):
    c = False
    for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
        if (y1 > p[1]) != (y2 > p[1]) and p[0] < (x2 - x1) * (p[1] - y1) / (y2 - y1) + x1:
            c = not c
    return c


def pick_holes(c, found):
    area = None
    if "area" in c:
        area = next(r for k, (t, r) in found.items()
                    if t.get("leisure") == "golf_course" and c["area"] in (k, t.get("name")))
    holes = {}
    for k, (t, r) in found.items():
        if t.get("golf") != "hole" or not r or len(r[0]) < 2:
            continue
        if "keep" in c and not re.search(c["keep"][1], t.get(c["keep"][0], "")):
            continue
        if "drop" in c and re.search(c["drop"][1], t.get(c["drop"][0], "")):
            continue
        if area and not any(any(inside(p, q) for q in area) for p in (r[0][0], r[0][-1])):
            continue
        n = re.search(r"\d+", t.get("ref", "").split("-")[-1])
        if n and 1 <= int(n[0]) <= 18:
            holes.setdefault(int(n[0]), []).append((t, r[0]))
    bad = [n for n in range(1, 19) if len(holes.get(n, [])) != 1]
    if bad:
        raise SystemExit(f"{c['name']}: holes {bad} are missing or doubled: {[len(holes.get(n, [])) for n in bad]}")
    return {n: v[0] for n, v in holes.items()}


def thin(p, tol):
    """Drop points that move the outline by less than tol."""
    if len(p) < 4:
        return p
    keep, stack = {0, len(p) - 1}, [(0, len(p) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = p[a], p[b]
        L = math.hypot(x2 - x1, y2 - y1)
        far, k = 0, None
        for i in range(a + 1, b):
            x, y = p[i]
            d = abs((x2 - x1) * (y1 - y) - (x1 - x) * (y2 - y1)) / L if L else math.hypot(x - x1, y - y1)
            if d > far:
                far, k = d, i
        if far > tol:
            keep.add(k)
            stack += [(a, k), (k, b)]
    return [p[i] for i in sorted(keep)]


def data_sets(lon, lat):
    """The 1 m surveys at a point, newest first: name and date."""
    path = os.path.join(CACHE, f"set_{lon:.4f}_{lat:.4f}.json")
    q = ("geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects&returnGeometry=false&f=json"
         f"&outFields=Name,LowPS,AcquisitionDate&geometry={lon},{lat}")
    for _ in range(12):
        if not os.path.exists(path):
            curl(path, f"{USGS}/query?{q}")
        try:
            with open(path) as fh:
                rows = [f["attributes"] for f in json.load(fh)["features"]]
            break
        except (ValueError, KeyError, OSError):
            if os.path.exists(path):
                os.remove(path)
            time.sleep(3)
    else:
        raise SystemExit("the USGS catalog did not answer")
    rows = [r for r in rows if r["LowPS"] < 1.2 and r["AcquisitionDate"]]
    if not rows:
        raise SystemExit("no 1 m survey here")
    day = lambda ms: dt.datetime.fromtimestamp(ms / 1000, dt.timezone.utc).date().isoformat()
    return sorted({(day(r["AcquisitionDate"]), r["Name"]) for r in rows}, reverse=True)


def heights(slug, n, lon, lat, kx, ky, count, name, tries=12):
    """count x count heights at STEP, south row first, smoothed."""
    pad = 7
    size = count + 2 * pad
    half = size * STEP / 2
    path = os.path.join(CACHE, f"{slug}_{n}.tif")
    rule = json.dumps({"mosaicMethod": "esriMosaicAttribute", "sortField": "Best", "sortValue": 0,
                       "where": f"Name = '{name}'"})
    args = ["-G"]
    for k, v in dict(bbox=f"{lon - half / kx},{lat - half / ky},{lon + half / kx},{lat + half / ky}", bboxSR=4326,
                     imageSR=4326, size=f"{size},{size}", format="tiff", pixelType="F32",
                     interpolation="RSP_BilinearInterpolation", mosaicRule=rule, f="image").items():
        args += ["--data-urlencode", f"{k}={v}"]
    for _ in range(tries):
        if not os.path.exists(path):
            curl(path, f"{USGS}/exportImage", *args)
        try:
            z = np.array(Image.open(path), dtype=float)
            if z.shape == (size, size) and np.all(np.isfinite(z)) and z.min() > -100 and np.ptp(z) < 80:
                break
        except Exception:
            pass
        os.path.exists(path) and os.remove(path)
        time.sleep(3)
    else:
        raise RuntimeError(f"{slug} {n}: no heights")
    r = SIGMA / STEP
    k = np.exp(-np.arange(-pad, pad + 1) ** 2 / (2 * r * r))
    k /= k.sum()
    for axis in (0, 1):
        z = np.apply_along_axis(lambda v: np.convolve(v, k, "valid"), axis, z)
    return z[::-1]


def one_hole(slug, c, n, tags, line, found, name):
    """Hole n in meters around its green's center, with the ground, the outline and the shapes near it."""
    greens = [r[0] for t, r in found.values() if t.get("golf") == "green" and r and len(r[0]) > 4]
    end = line[-1]
    kx, ky = 111320 * math.cos(math.radians(end[1])), 111132
    mid = lambda p: (sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p))
    def gap(g):
        if inside(end, g):
            return 0
        return min(math.hypot((p[0] - end[0]) * kx, (p[1] - end[1]) * ky) for p in g)

    green = min(greens, key=gap)
    if gap(green) > 15:
        raise RuntimeError(f"{slug} {n}: no green at the end of the hole")
    cx, cy = mid(green)
    xy = lambda p: [((q[0] - cx) * kx, (q[1] - cy) * ky) for q in p]
    outline = xy(green)[:-1] if green[0] == green[-1] else xy(green)
    path = xy(line)
    reach = max(max(abs(v) for v in q) for q in outline) + MARGIN
    count = 2 * math.ceil(reach / STEP) + 1
    z = heights(slug, n, cx, cy, kx, ky, count, name)
    z = np.rint((z - z.min()) * 1000).astype(int)
    near = []
    steps = [(a[0] + (b[0] - a[0]) * i / 12, a[1] + (b[1] - a[1]) * i / 12)
             for a, b in zip(path, path[1:]) for i in range(13)]
    for t, rs in found.values():
        kind = t.get("golf") or t.get("natural")
        kind = "water" if kind in WATER else kind
        if kind not in KINDS:
            continue
        for r in rs:
            if len(r) < 4:
                continue
            p = xy(r)
            d = min(math.hypot(q[0] - s[0], q[1] - s[1]) for q in p[::2] for s in steps)
            if d < 55 or any(inside(s, p) for s in steps):
                close = min(math.hypot(*q) for q in p) < 90
                near.append([kind, [[round(v, 1) for v in q] for q in thin(p, 0.25 if close else 1.5)]])
    yards = sum(math.dist(a, b) for a, b in zip(path, path[1:])) / 0.9144
    return dict(number=n, course=c["name"], par=int(tags.get("par") or c.get("par", {}).get(n, 0)), yards=round(yards),
                green=[[round(v, 2) for v in q] for q in outline], line=[[round(v, 1) for v in q] for q in path],
                x0=-(count - 1) / 2 * STEP, y0=-(count - 1) / 2 * STEP, step=STEP, nx=count, ny=count,
                z_mm=z.ravel().tolist(), feat=near)


def read(slug):
    c = COURSES[slug]
    lat, lon = c["at"]
    w, h = c.get("size", (0.0155, 0.0125))
    found = shapes(tiles(slug, (lon - w, lat - h, lon + w, lat + h)), c.get("close"))
    holes = pick_holes(c, found)
    end = holes[1][1][-1]
    for date, name in data_sets(*end):  # the catalog lists some surveys the service does not hand out
        try:
            heights(slug + "-try-" + name, 1, *end, 111320 * math.cos(math.radians(end[1])), 111132, 41, name, 3)
            break
        except RuntimeError:
            continue
    else:
        raise SystemExit(f"{slug}: no survey answers")

    with ThreadPoolExecutor(4) as ex:
        rows = list(ex.map(lambda n: one_hole(slug, c, n, *holes[n], found, name), range(1, 19)))
    out = dict(course=c["name"], read=dt.date.today().isoformat(), dataset=name, flown=date, holes=rows)
    with open(os.path.join(CACHE, slug + ".json"), "w") as fh:
        json.dump(out, fh, separators=(",", ":"))
    print(slug, "pars", sum(h["par"] for h in rows), [h["par"] for h in rows], "yards", sum(h["yards"] for h in rows), name, date, flush=True)


def read_famous(p):
    """The one hole of a famous putt, from its way on the map and the survey named with it."""
    r = ET.fromstring(subprocess.run(["curl", "-sS", "--max-time", "45", f"{OSM.rsplit('/', 1)[0]}/way/{p['line']}/full"],
                                     capture_output=True, text=True, check=True).stdout)
    lon, lat = zip(*((float(n.get("lon")), float(n.get("lat"))) for n in r.iter("node")))
    pad = 0.0012
    found = shapes(tiles(p["id"], (min(lon) - pad, min(lat) - pad, max(lon) + pad, max(lat) + pad)))
    tags, line = found[f"way/{p['line']}"]
    end = line[0][-1]
    flown = next((d for d, name in data_sets(*end) if name == p["survey"]), None)
    if not flown:
        raise RuntimeError(f"{p['id']}: the catalog no longer lists {p['survey']}")
    c = {"name": p["course"], "par": {p["hole_number"]: p["par"]}}
    h = one_hole(p["id"], c, p["hole_number"], tags, line[0], found, p["survey"])
    out = dict(course=p["course"], read=dt.date.today().isoformat(), dataset=p["survey"], flown=flown, holes=[h])
    with open(os.path.join(CACHE, p["id"] + ".json"), "w") as fh:
        json.dump(out, fh, separators=(",", ":"))
    print(p["id"], "par", h["par"], "yards", h["yards"], p["survey"], flown, flush=True)


if __name__ == "__main__":
    os.makedirs(CACHE, exist_ok=True)
    if sys.argv[1:2] == ["famous"]:
        for p in FAMOUS:
            if "line" in p and sys.argv[2:] in ([], [p["id"]]):
                read_famous(p)
        sys.exit()
    for s in sys.argv[1:] or COURSES:
        try:
            read(s)
        except (SystemExit, RuntimeError) as e:
            print("FAILED", s, e, flush=True)
