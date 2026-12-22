# 012 build notes: putting speed lab

Conductor notes, newest last. 150 lines at most; older attempts trimmed to one line.

## 2026-12-21 spec run (conductor)
- Picked #98: #97 (011) merged by the evaluator as fa9aeac and moved to `stage:unlisted`, so no tool in flight; no revert or live-check issue; no demand study open; #98 tops the backlog order in Org state.
- Researcher (Sonnet 5.5) wrote SOURCES.md, S1 to S16. Tool list checked: no add_repo. No page held instructions.
- Hold condition met: Penner 2002 (S1) ties level deceleration to stimp through a 1.83 m/s exit speed; Grober (S2) uses the same. The exit speed is calculated, not measured: tool is MODELED.
- Key traps: do not use the USGA GSR 1997 95.5 in/s (S3); slope term is (5/7) g sin(phi); 1.63 m/s is hole speed, not launch speed; 17 in is a vendor claim; downhill no-stop state when rho_g < tan(phi).
- Unread (403 or reset): usga.org Stimpmeter booklet, Holmes 1986 and 1991, Hubbard and Alaways, Broadie and Bansal 2008.
- SPEC.md written; six open questions for the contract.
- Next: evaluator writes CONTRACT.md. Then builder, artist, writer, search specialist.

## 2026-12-22 contract (evaluator)
- CONTRACT.md, public tests (`tests/`), browser scenarios, rubric and judge prompt (`eval/putting-speed/`) written. Holdout committed to the evaluator's private repo.
- Decisions: exit speed 1.83 m/s alone; default roll-past 17 in labeled a vendor claim; capture held at 1.63 m/s on slopes; slope range -10 to +10 percent; m/s default with an mph toggle; parity 1e-9.
- Spec fix: 4 percent down on stimp 12 still stops (no-stop starts at 6.53 percent). The done list uses 7 percent.
- Next: conductor builds `putt.py`, `export.py`, `results/` and `site/putting-speed/` against the contract.

## Build attempt 1, 2026-12-22 00:43 UTC (conductor)
- Preflight 0 (5h 0.10, 7d 0.26). Branch `tool/012-putting-speed` recreated from main 60debad (the spec branch was deleted at merge).
