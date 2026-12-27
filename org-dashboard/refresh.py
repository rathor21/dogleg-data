#!/usr/bin/env python3
"""Refresh the agent org dashboard's data file.

A tiny ELT job:
  Extract:   read GitHub issues, PRs and the usage ledger through `gh api` (REST).
  Transform: parse the ledger comments and the Org state lines into rows.
  Load:      write a dated snapshot to snapshots/<date>.json, then inline the
             rows into index.html between the ORG_DATA markers,
             so the page opens from disk with no server and no extra file.

Run from anywhere:  python3 org-dashboard/refresh.py
"""
import json
import re
import subprocess
from datetime import datetime, timezone
from pathlib import Path

REPO = "rathor21/dogleg-data"
OUT = Path(__file__).with_name("index.html")
START, END = "<!-- ORG_DATA:START -->", "<!-- ORG_DATA:END -->"


def gh(path):
    raw = subprocess.run(["gh", "api", path], check=True, capture_output=True, text=True).stdout
    return json.loads(raw)


def org_state(body):
    section = body.split("## Org state", 1)[-1].split("## Pause log", 1)[0]
    rows = []
    for m in re.finditer(r"^- \*\*(.+?):\*\* (.+)$", section, re.M):
        rows.append({"key": m.group(1), "text": m.group(2).strip()})
    pause_log = body.split("## Pause log", 1)[-1].split("Rules:", 1)[0]
    pauses = [l[2:].strip() for l in pause_log.splitlines() if l.startswith("- ")]
    return rows, pauses


def runs(comments):
    out = []
    for c in comments:
        b = c["body"]
        m = re.match(r"\*\*(\w+)\*\* (\S+) to (\S+)", b)
        s = re.search(r"Start: 5h ([\d.]+), 7d ([\d.]+)", b)
        e = re.search(r"End: 5h ([\d.]+), 7d ([\d.]+)", b)
        d = re.search(r"Did: (.*?)(\n---|\Z)", b, re.S)
        if not (m and s and e and d):
            continue
        out.append({
            "agent": m.group(1), "start": m.group(2), "end": m.group(3),
            "s5": float(s.group(1)), "s7": float(s.group(2)),
            "e5": float(e.group(1)), "e7": float(e.group(2)),
            "did": " ".join(d.group(1).split()),
        })
    return out


def main():
    control = gh(f"repos/{REPO}/issues/63")
    state, pauses = org_state(control["body"])
    paused = any(l["name"] == "org:paused" for l in control["labels"])

    issues = gh(f"repos/{REPO}/issues?state=all&per_page=100")
    tools = []
    for i in issues:
        labels = [l["name"] for l in i["labels"]]
        if "pull_request" in i:
            continue
        stage = next((l.split(":", 1)[1] for l in labels if l.startswith("stage:")), None)
        if stage or "tool-idea" in labels:
            tools.append({"number": i["number"], "title": i["title"], "state": i["state"],
                          "labels": labels, "stage": stage, "updated": i["updated_at"]})

    pulls = gh(f"repos/{REPO}/pulls?state=all&per_page=30&sort=updated&direction=desc")
    prs = [{"number": p["number"], "title": p["title"], "state": p["state"],
            "merged_at": p["merged_at"], "created_at": p["created_at"]} for p in pulls]

    ledger = []
    page = 1
    while True:
        batch = gh(f"repos/{REPO}/issues/69/comments?per_page=100&page={page}")
        ledger += batch
        if len(batch) < 100:
            break
        page += 1

    data = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "paused": paused,
        "org_state": state,
        "pause_log": pauses,
        "tools": tools,
        "prs": prs,
        "runs": runs(ledger),
    }
    # Keep one dated snapshot per day so later write-ups have a time series, not only today's state.
    snap = OUT.with_name("snapshots") / f"{data['generated_at'][:10]}.json"
    snap.parent.mkdir(exist_ok=True)
    snap.write_text(json.dumps(data, indent=1) + "\n")

    payload = json.dumps(data).replace("</", "<\\/")  # keep the JSON from closing the script tag
    html = OUT.read_text()
    head, rest = html.split(START, 1)
    _, tail = rest.split(END, 1)
    OUT.write_text(f"{head}{START}\n<script>window.ORG_DATA = {payload};</script>\n{END}{tail}")
    print(f"wrote {OUT} ({len(data['runs'])} runs, {len(tools)} tool issues, {len(prs)} PRs)")


if __name__ == "__main__":
    main()
