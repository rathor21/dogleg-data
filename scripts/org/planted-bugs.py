#!/usr/bin/env python3
"""Tests the tests: changes one number or operator in a tool's model, runs that tool's own
checks, and lists the changes nobody noticed. It works in temporary copies and never edits
your checkout. It is a measurement, not part of the gate.

    python3 scripts/org/planted-bugs.py [--each 4] [--seed 20261230] [--out report.json]

It covers the tools the agent org built, analysis 005 and later. Needs pytest and numpy.
Python bugs meet the tool's pytest suite. A survivor then meets export.py: if the files it
writes change, the export step would have caught it. Browser bugs meet the parity test.
nine-greens gets browser bugs only, because its pytest suite takes about 20 s a run.
A survivor is not always a fault: some changes make no difference to any answer. Read them.
"""
import argparse, ast, hashlib, json, os, pathlib, random, re, shutil, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor

REPO = pathlib.Path(__file__).resolve().parents[2]
FIRST = "005"  # 001 to 004 were built before the agent org
SLOW_PYTEST = {"nine-greens"}
NOT_MODELS = {"export.py", "conftest.py", "check_search.py"}
ARITH = {"+": "-", "-": "+", "*": "/", "/": "*"}
ORDER = {"<": ">=", "<=": ">", ">": "<=", ">=": "<"}
ENV = {**os.environ, "PYTHONDONTWRITEBYTECODE": "1", "OMP_NUM_THREADS": "1", "OPENBLAS_NUM_THREADS": "1"}


def nudge(token):
    if float(token) == 0:
        return "1"
    return repr(round(float(token) * 1.1, 10)) if "." in token else str(int(token) + 1)


def python_sites(text):
    """(line, start, end, replacement) for operators and numbers inside functions."""
    lines, sites = text.split("\n"), set()
    for fn in (n for n in ast.walk(ast.parse(text)) if isinstance(n, ast.FunctionDef)):
        for n in ast.walk(fn):
            if isinstance(n, ast.BinOp):
                left, right, table, pattern = n.left, n.right, ARITH, r"\s*([-+*/])\s*"
            elif isinstance(n, ast.Compare) and len(n.ops) == 1:
                left, right, table, pattern = n.left, n.comparators[0], ORDER, r"\s*(<=|>=|<|>)\s*"
            else:
                if isinstance(n, ast.Constant) and type(n.value) in (int, float) and n.lineno == n.end_lineno:
                    token = lines[n.lineno - 1][n.col_offset:n.end_col_offset]
                    if re.fullmatch(r"\d+(\.\d+)?", token):
                        sites.add((n.lineno, n.col_offset, n.end_col_offset, nudge(token)))
                continue
            if left.end_lineno == right.lineno:
                start = left.end_col_offset
                m = re.fullmatch(pattern, lines[right.lineno - 1][start:right.col_offset])
                if m:
                    sites.add((right.lineno, start + m.start(1), start + m.end(1), table[m[1]]))
    return sorted(sites)


def browser_sites(text):
    sites, in_comment = set(), False
    for i, line in enumerate(text.split("\n"), 1):
        s = line.strip()
        in_comment = in_comment or s.startswith("/*")
        if in_comment or s.startswith(("//", "*", "import", "export {")):
            in_comment = in_comment and "*/" not in line
            continue
        code = re.sub(r"\"[^\"]*\"|'[^']*'|`[^`]*`|//.*", lambda m: "\0" * len(m[0]), line)
        for m in re.finditer(r" ([-+*/]) (?!=)", code):
            sites.add((i, m.start(1), m.end(1), ARITH[m[1]]))
        for m in re.finditer(r" (<=|>=|<|>) ", code):
            sites.add((i, m.start(1), m.end(1), ORDER[m[1]]))
        for m in re.finditer(r"(?<![\w.])\d+(?:\.\d+)?(?![\w.])", code):
            sites.add((i, m.start(), m.end(), nudge(m[0])))
    return sorted(sites)


def plan(each, seed):
    rng, jobs = random.Random(seed), []
    for folder in sorted((REPO / "analysis").iterdir()):
        slug = folder.name[4:]
        parity = REPO / "site" / slug / "tests/parity.mjs"
        if folder.name < FIRST or not (folder / "tests").is_dir() or not parity.exists():
            continue
        models = [] if slug in SLOW_PYTEST else [f for f in sorted(folder.glob("*.py")) if f.name not in NOT_MODELS]
        loaded = {(parity.parent / m).resolve() for m in re.findall(r"from [\"'](\.\.?/[^\"']+\.m?js)[\"']", parity.read_text())}
        ports = sorted(f for f in loaded if f.parent == parity.parents[1])
        for kind, files, find in (("python", models, python_sites), ("browser", ports, browser_sites)):
            sites = [(str(f.relative_to(REPO)), *s) for f in files for s in find(f.read_text())]
            jobs += [(kind, slug, folder.name, *s) for s in rng.sample(sites, min(each, len(sites)))]
    return jobs


def failed(cmd, cwd):
    try:
        return subprocess.run(cmd, cwd=cwd, env=ENV, capture_output=True, timeout=60).returncode != 0
    except subprocess.TimeoutExpired:
        return True


def outputs(root, slug, folder):
    files = [p for d in (root / "analysis" / folder, root / "site" / slug) for p in d.rglob("*") if p.suffix in (".json", ".csv")]
    return {p: p.read_bytes() for p in files}


def export_result(root, slug, folder):
    """What export.py writes, as a hash, with the copy put back as it was."""
    before = outputs(root, slug, folder)
    crashed = failed([sys.executable, "export.py"], root / "analysis" / folder)
    after = outputs(root, slug, folder)
    for p in after.keys() - before.keys():
        p.unlink()
    for p, content in before.items():
        p.write_bytes(content)
    return crashed, hashlib.md5(b"".join(after[p] for p in sorted(after))).hexdigest()


COPY, CLEAN = None, {}


def start_worker(base):
    global COPY
    COPY = pathlib.Path(base) / str(os.getpid())
    skip = shutil.ignore_patterns("*.png", "*.jpg", "*.webp", "*.pdf", "node_modules", ".git", "launch", "brand", "docs")
    shutil.copytree(REPO, COPY, ignore=skip)


def run(job):
    kind, slug, folder, file, line, start, end, new = job
    target = COPY / file
    original = target.read_text()
    lines = original.split("\n")
    was = lines[line - 1]
    lines[line - 1] = was[:start] + new + was[end:]
    caught = None
    target.write_text("\n".join(lines))
    try:
        if kind == "browser":
            caught = "parity" if failed(["node", f"site/{slug}/tests/parity.mjs"], COPY) else None
        elif failed([sys.executable, "-m", "pytest", "-q", "-x", "-p", "no:cacheprovider"], COPY / "analysis" / folder):
            caught = "tests"
        else:
            planted = export_result(COPY, slug, folder)
            target.write_text(original)
            CLEAN.setdefault(slug, None)
            CLEAN[slug] = CLEAN[slug] or export_result(COPY, slug, folder)
            caught = "export" if planted != CLEAN[slug] else None
    finally:
        target.write_text(original)
    return {"kind": kind, "tool": slug, "file": file, "line": line, "was": was.strip(), "planted": lines[line - 1].strip(), "caught_by": caught}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--each", type=int, default=4, help="bugs per tool, for its Python model and again for its browser port")
    ap.add_argument("--seed", type=int, default=20261230)
    ap.add_argument("--out", type=pathlib.Path)
    o = ap.parse_args()
    jobs = plan(o.each, o.seed)
    with tempfile.TemporaryDirectory() as base, ProcessPoolExecutor(initializer=start_worker, initargs=(base,)) as pool:
        bugs = list(pool.map(run, jobs))
    count = lambda kind, by: sum(b["kind"] == kind and b["caught_by"] == by for b in bugs)
    summary = {
        "seed": o.seed, "tools": len({b["tool"] for b in bugs}), "planted": len(bugs),
        "python": {"planted": sum(b["kind"] == "python" for b in bugs), "caught_by_tests": count("python", "tests"), "caught_by_export_step_only": count("python", "export"), "survived": count("python", None)},
        "browser": {"planted": sum(b["kind"] == "browser" for b in bugs), "caught_by_parity": count("browser", "parity"), "survived": count("browser", None)},
    }
    print(json.dumps(summary, indent=2))
    for b in bugs:
        if not b["caught_by"]:
            print(f"{b['file']}:{b['line']}\n  was     {b['was'][:150]}\n  planted {b['planted'][:150]}")
    if o.out:
        o.out.write_text(json.dumps({**summary, "survivors": [b for b in bugs if not b["caught_by"]]}, indent=2) + "\n")


if __name__ == "__main__":
    main()
