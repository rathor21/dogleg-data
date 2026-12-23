"""Write the GIR numbers and charts 3, 4 and 5 into site/.

    python export.py            results/gir.json, the page's data and the charts
    python export.py --data     the same without the charts
    python export.py --check    exit 1 if results/gir.json differs from the model, or the
                                page differs from results/gir.json

Only the "gir" block of the dashboard's data is replaced. The break-even block beside it
comes from published scoring tables and stays byte for byte.
"""
import json
import os
import re
import subprocess
import sys

from published import all_numbers

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.join(HERE, "..", "..", "site")
DASHBOARD = os.path.join(SITE, "fairway-vs-rough", "dashboard.html")
RESULTS = os.path.join(HERE, "results", "gir.json")
CHARTS = {"chart3.py": "chart3_montecarlo_gir", "chart4.py": "chart4_tenyard_gap", "chart5.py": "chart5_landing_pattern"}
DATA_BLOCK = re.compile(r'(<script id="dashboard-data" type="application/json">\s*)(\{.*?\})(\s*</script>)', re.S)


def read_page():
    with open(DASHBOARD, encoding="utf-8") as f:
        page = f.read()
    return page, DATA_BLOCK.search(page)


def read_results():
    with open(RESULTS, encoding="utf-8") as f:
        return json.load(f)


def write_data():
    numbers = all_numbers()
    os.makedirs(os.path.dirname(RESULTS), exist_ok=True)
    with open(RESULTS, "w", encoding="utf-8") as f:
        f.write(json.dumps(numbers, indent=1) + "\n")
    page, block = read_page()
    data = json.loads(block[2])
    data["gir"].update(numbers["grid"])
    with open(DASHBOARD, "w", encoding="utf-8") as f:
        f.write(page[:block.start(2)] + json.dumps(data) + page[block.end(2):])


def problems():
    found = []
    results = read_results()
    if results != all_numbers():
        found.append("results/gir.json differs from the model")
    gir = json.loads(read_page()[1][2])["gir"]
    if {k: gir[k] for k in results["grid"]} != results["grid"]:
        found.append("the page's GIR numbers differ from results/gir.json")
    return found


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
        found = problems()
        sys.exit("; ".join(found) + ". Run export.py." if found else 0)
    write_data()
    if "--data" not in sys.argv:
        write_charts()
