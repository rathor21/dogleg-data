# 018 build notes: uphill and downhill yardage

Issue #138. Branch tool/018-uphill-yardage.

## 2026-12-22 conductor, stage:spec
- Picked #138 over #139 under the ranking rule: equal demand (medium), firmer primary sources (TrackMan 2023 tables, rangefinder manuals, Rules of Golf), and it reuses the 004 ball flight model. #139 has a preprint and no model reuse.
- Researcher (Sonnet 5.5) wrote SOURCES.md, S1 to S17. TrackMan 2023 (S1, S2) supersedes the 2020 PDFs in the issue. No measured test of carry to a raised green (G1); no amateur land angle by handicap (G2). No page held instructions.
- Conductor ran 004 presets with a stop at target height (scratch script, not committed): Tour 7 iron +10 yd costs 9.1 yd, amateur 7 iron 11.1, Tour driver 13.3. Above the peak: no crossing. Values in SPEC.md reference table.
- Next: evaluator writes the contract. Builder must not edit flight.py or flight.js.
