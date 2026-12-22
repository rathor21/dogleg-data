"""Write the GIR numbers and charts 3, 4 and 5 into site/.

    python export.py            data and charts
    python export.py --check    exit 1 if the page's GIR numbers differ from the model

Only the "gir" block of the dashboard's data is replaced. The break-even block beside it
comes from published scoring tables and stays byte for byte.
"""
import json
import os
import re
import subprocess
import sys

from data import ROUGH_SEVERITY
from montecarlo import TIERS, gir_pct

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.join(HERE, "..", "..", "site")
DASHBOARD = os.path.join(SITE, "fairway-vs-rough", "dashboard.html")
CHARTS = {"chart3.py": "chart3_montecarlo_gir", "chart4.py": "chart4_tenyard_gap", "chart5.py": "chart5_landing_pattern"}
DATA_BLOCK = re.compile(r'(<script id="dashboard-data" type="application/json">\s*)(\{.*?\})(\s*</script>)', re.S)


def read_page():
    with open(DASHBOARD, encoding="utf-8") as f:
        page = f.read()
    return page, DATA_BLOCK.search(page)


def gir_grid(distances):
    grid = {}
    for tier in TIERS:
        rows = {"fairway": [round(gir_pct(d, tier), 2) for d in distances]}
        for severity in ROUGH_SEVERITY:
            rows[f"rough_{severity}"] = [round(gir_pct(d, tier, "rough", severity), 2) for d in distances]
        grid[str(tier)] = rows
    return grid


def write_data():
    page, block = read_page()
    data = json.loads(block[2])
    data["gir"]["gir"] = gir_grid(data["gir"]["distances"])
    with open(DASHBOARD, "w", encoding="utf-8") as f:
        f.write(page[:block.start(2)] + json.dumps(data) + page[block.end(2):])


def write_charts():
    from PIL import Image
    for script, name in CHARTS.items():
        subprocess.run([sys.executable, os.path.join(HERE, script)], check=True)
        with Image.open(os.path.join(HERE, "outputs", name + ".png")) as im:
            im = im.convert("RGB")
        im.save(os.path.join(SITE, "assets", "img", name + ".png"), optimize=True)
        cite = Image.new("RGB", (1280, 720), "#F4EDE0")
        im.thumbnail((1280, 720), Image.LANCZOS)
        cite.paste(im, ((1280 - im.width) // 2, (720 - im.height) // 2))
        cite.save(os.path.join(SITE, "assets", "cite", name + "_1280x720.png"), optimize=True)


if __name__ == "__main__":
    if "--check" in sys.argv:
        gir = json.loads(read_page()[1][2])["gir"]
        sys.exit(0 if gir["gir"] == gir_grid(gir["distances"]) else "the page's GIR numbers differ from the model. Run export.py.")
    write_data()
    write_charts()
