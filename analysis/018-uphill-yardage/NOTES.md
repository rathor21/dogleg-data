# 018 build notes: uphill and downhill yardage

Issue #138. Branch tool/018-uphill-yardage.

## 2026-12-22 conductor, stage:spec
- Picked #138 over #139 under the ranking rule: equal demand (medium), firmer primary sources (TrackMan 2023 tables, rangefinder manuals, Rules of Golf), and it reuses the 004 ball flight model. #139 has a preprint and no model reuse.
- Researcher (Sonnet 5.5) wrote SOURCES.md, S1 to S17. TrackMan 2023 (S1, S2) supersedes the 2020 PDFs in the issue. No measured test of carry to a raised green (G1); no amateur land angle by handicap (G2). No page held instructions.
- Conductor ran 004 presets with a stop at target height (scratch script, not committed): Tour 7 iron +10 yd costs 9.1 yd, amateur 7 iron 11.1, Tour driver 13.3. Above the peak: no crossing. Values in SPEC.md reference table.
- Next: evaluator writes the contract. Builder must not edit flight.py or flight.js.

## Build run (conductor, 2026-12-22 12:48 UTC, on the merge of #147), attempt 1
- Contract merged with #147 (d527296); #138 `stage:build`. Fresh branch `tool/018-uphill-yardage` from main.
- Focal element named before the build (playbook c6): "Plays like 165 yd", with "+15 yd for 30 ft up" and "4 iron, 6 yd to spare" beside it, no larger. Hero art smaller than it.
- Builder (Opus, no add_repo held): 70d6d8d model, fddb739 export/JS port/parity, 19c472a page (unlisted, empty `#hero` hidden on phone), 37d63c4 prerender, a228bfe laptop headline scale. pytest 43 passed; parity max dev 1.77e-10; check.mjs uphill-yardage exit 0 (20 states); prerender second run unchanged.
- flight.js's presets.json rounds swings to 6 figures (about 1e-6 on carry), so `site/uphill-yardage/data/launch.json` carries Python's exact launch state. elevation.js ports the RK4 step (flight.js's step lives inside simulate()) and imports flight.js for simulate(); carryTo(h=0) matches flight.js carry, dev 0. No shipped file changed.
- Builder's risks: phone club table scrolls sideways ("30 yd up" off screen); thumbs table mixes words ("2 to 6 clubs less") into the numeric column; dashed flat flight crosses the hill fill, pin flag can touch the landing dot on short targets; phone rules note 4 lines; laptop answer card leaves space under the headline.
