# 013 build notes: tee picker

Conductor notes, newest last. 150 lines at most; older attempts trimmed to one line.

## 2026-12-22 spec run (conductor, 02:05 UTC)
- Picked #115: no tool in flight (#97 011 and #98 012 `stage:unlisted`), no revert or live-check issue, no stuck PR, no demand study open. Org state's backlog order named only #98, now shipped, so I took the strongest-demand open `tool-idea`: #115 and #116 both rated strong by study 3 (#114); #115 has the governing-body source (PGA of America and USGA chart), #116 rests on publisher tests that disagree. Demand, then sources.
- Researcher (Sonnet), no add_repo held, wrote SOURCES.md S1 to S10. No page held instructions.
- Primary model: Tee It Forward chart (S1, 2011), all eight rows confirmed. Band/driver ratio runs 22.0 to 26.5, so no single multiplier.
- USGA "Best Tees" (S4, 2023, 7-iron) read only through an NGCOA reprint and press; its bands sit in a graphic, UNVERIFIED. Context only in v1.
- Handicap fallback: R&A/USGA measured total drive by CONGU band (S7). Shot Scope (S9) runs far higher; not a default.
- Blocked: the auto mode classifier stopped the researcher's command that requested the usga.org original and an archive.org lookup. Nobody retried it. The usga.org Best Tees page and 2011 launch page stay unread.
- SPEC.md written; six open questions for the contract.
- Next: evaluator writes CONTRACT.md. Then builder, artist, writer, search specialist.

## Build attempt 1, 2026-12-22 02:45 UTC (conductor)
- Preflight 0 (5h 0.16, 7d 0.27). Branch `tool/013-tee-picker` recreated from main d3fc528 (spec branch deleted at merge).
- Builder (Opus 5.5), 4dcb434, no add_repo held: `tees.py`, `export.py`, `results/` (published.json default + 12 case ids, bands.csv 100 to 300 by 5), `site/tee-picker/` (index.html, tees.js, view.js, app.js, tees.css, tests/parity.mjs + fixture: plan 186, carry 60, compare 32). Shared file: `scripts/seo/prerender.mjs` gains a tee-picker block; second run unchanged, other pages byte-identical.
- Builder: `check.mjs tee-picker --queue` exit 0 (26 page states), `--models` exit 0 (009: 81 tests, parity 5421 checks). Playwright 390/768/1280 and the 12 case viewports: no console errors, no sideways scroll. Conductor re-ran: pytest 44 passed, parity max 0.00e+0, no 009 file changed.
- Judgment calls the gate may question: `#sets` sits inside `#answer` so the five sets show on the phone's first screen; one index.html per the contract, not the brief's tool.html; tees.js imports courseHandicap/roundHandicap read only from `../shots-received/shots.js`; bad URL values fall back to defaults (a bad item in `y` drops the whole card); typed `d` overrides `hb`; unnamed custom sets read "Set 1" to "Set 6"; metres headline adds the gap in yards.
- Both contract findings shown: 225 yd Back par 4 (386) leaves a 4-iron, two clubs past Longleaf's 6-iron; 212 yd no set in band, nearest Middle 288 short.
- Hero slot `<figure class="hero" id="hero">` after `#answer`, hidden until `has-art`.
