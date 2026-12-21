# 010 build notes: tee height lab

Conductor's working notes for issue #96. 150 lines at most; oldest attempts trimmed to one line each.

## Spec run, 2026-12-21 19:41 UTC (conductor)

- Picked #96 after #99 (009) merged as 9ddd2be and moved to `stage:unlisted`. No backlog order in Org state covered #96 to #98; #96 ranked first in demand study 2 (#94) on demand, then sources. #98 stays held (no roll deceleration source); #97 may fit as a lab panel.
- Researcher (Sonnet 5.5) wrote SOURCES.md S1 to S18 from R22-08 and R22-07, 10 web requests, two usga.org 403s (R&A copies used). No page held instructions aimed at agents. Its tool list held no add_repo.
- Findings that shaped the spec: R22-08 Tables 5 and 6 mix driver and 3-wood; spin rose with a lower tee only in Table 3; the two robot studies disagree on ball speed below center; attack angle per inch (1.69 to 1.85 deg) is the most stable number.
- SPEC.md: tee height drives strike height, attack angle and club speed per S6, then the 004 lab model gives carry. Six open questions for the contract, led by the lab's symmetric smash loss.
- Next: evaluator writes the contract. Then builder, artist, writer, search specialist.

## Contract, 2026-12-21 20:55 UTC (evaluator)

- CONTRACT.md settles the six open questions: lab smash loss kept and disclosed; default set men Phase I all nine (labeled, turf shots included); club speed held, shown as a note; no gap bar, modeled and measured per inch shown side by side; tee input 0.25 to 2.5 in with a warning outside 0.6 to 1.669 in; parity 1e-9 on tee arithmetic, rel 1e-7 on flight outputs.
- Finding: the model gives 3.9 yd carry per inch at 95 mph against 12.2 measured (men Phase I all) and 5.9 (driver only). The strike lever loses carry in both directions because the lab's smash loss is symmetric.
- Public tests: `tests/test_contract_tee.py` (55 cases, checked green against a throwaway prototype, not committed) and `tests/test_contract_parity.py`. Browser: `eval/tee-height/` 12 cases, 8 claims. Holdout committed to the private repo.
- Next: builder writes `tee.py`, `export.py`, `results/`, and `site/tee-height/`. No change to `site/ball-flight/` or `analysis/004-ball-flight-laws/`.
