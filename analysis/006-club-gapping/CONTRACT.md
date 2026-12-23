# 006 done contract: distance by handicap gapping chart

Issue #75. Written by the evaluator on 2026-12-21 from [SPEC.md](SPEC.md) and [SOURCES.md](SOURCES.md). The gate checks the build against this file, the public tests in `tests/`, the browser scenarios in `eval/club-gapping/cases.json`, the rubric in `eval/club-gapping/rubric.md`, and a holdout set the builder does not see.

## Decisions on the spec's open questions

1. **Calibration: no fit.** The model stays the 004 amateur ladder scaled by driver speed / 94. To meet Shot Scope's 7-iron (S4) the 7-iron would need 0.84 to 0.94 of driver speed, band by band. Every sourced ratio sits at or below the bottom of that range: tour 0.800 (S9d), TrackMan default 6-iron 0.851 (S3d), Golf Digest 0.847 (S15, unverified). A fit would put an unsourced physics number into the model. The page answers the search question with the measured number and shows the model beside it, labeled, with the shortfall stated (see "The page"). Test P8 pins that no fit was added.
2. **Women.** The same ladder, driven by S2 speeds. The model's women's 7-iron is not checked against S5 as a pass bar. The page shows S5 as the measured answer and states the model's gap to it (5 to 15 yd short at 0 to 15 handicap).
3. **S6 (PW).** Disclosure only. Shown raw for men, labeled "gender not stated in the source" and with the 5 and 10 handicap inversion noted. No check fits it.
4. **Parity.** 0.01 yd on carry, the lab's trajectory tolerance; 1e-9 mph on speed.
5. **Bogey.** S1 gives "bogey" without a handicap number, and SPEC.md placed it at about 18 without a source. Before the build, the researcher sources the handicap a bogey golfer carries (the USGA bogey golfer definition is the place to look) and logs it as S16. Until S16 exists, `BOGEY_HANDICAP_MEN` is a MODELED constant and the page labels driver speeds between 14.5 and bogey, and above it, as MODELED. The public tests do not pin a value for it.

## Interface the tests import

The tests put this folder and `analysis/004-ball-flight-laws/` on `sys.path` and import `gapping`.

| Name | Signature | Returns |
|---|---|---|
| `GOLFERS` | constant | `("men", "women")` |
| `BOGEY_HANDICAP_MEN` | constant | handicap of S1's bogey point (S16) |
| `driver_speed` | `(handicap, golfer)` | dict `mph`, `basis`: `"measured"` at a published point, `"interpolated"` between two, `"modeled"` beyond the last |
| `bag_table` | `(driver_mph, clubs=None, target_gap_yd=10)` | one dict per club in the bag, in `presets.CLUBS` order, keys `club`, `club_speed_mph`, `carry_yd`, `gap_yd`, `flag` |
| `reference_carry` | `(club, handicap, golfer)` | dict `yd`, `band`, `source`, or `None` |

- Published points: men (S1) 0 to 110, 5 to 101, 10 to 95, 14.5 to 94, `BOGEY_HANDICAP_MEN` to 92 mph; women (S2) 0 to 90, 5 to 87, 10 to 83, 15 to 79 mph. Straight lines between points. Beyond the last point, the last segment's line continues to handicap 30.
- `bag_table`: `clubs=None` means all twelve `presets.CLUBS`. Club speed is `preset(club, "amateur")["club_speed"] * driver_mph / 94`. Carry is `presets.fly(presets.scale_speed(preset, club_speed))[1].carry_yd` at standard air. `gap_yd` is this club's carry minus the next club's carry in the bag (it may be zero or negative), `None` for the last club. `flag` is `"overlap"` when the gap is under 6 yd, `"hole"` when it exceeds 1.5 times the target gap, else `None`.
- `reference_carry`: the 7-iron from S4 (men) or S5 (women), and the PW from S6 (men only), at the published band nearest the handicap (ties go to the lower handicap). `band` is that band's handicap. Any other club returns `None`.
- `ValueError` for: handicap outside 0 to 30 or not finite, golfer not in `GOLFERS`, driver speed outside 60 to 125 mph, target gap outside 8 to 15 yd, an unknown club, a repeated club, or an empty bag.

## Reference values

| Id | Quantity | Value | Tolerance | Source |
|---|---|---|---|---|
| R1 to R4 | Men's driver speed at 0, 5, 10, 14.5 | 110, 101, 95, 94 mph, basis measured | exact | S1 |
| R5 to R8 | Women's driver speed at 0, 5, 10, 15 | 90, 87, 83, 79 mph, basis measured | exact | S2 |
| R9 | Men's 7-iron, bands 0, 5, 10, 15, 20, 25 | 178, 164, 161, 154, 146, 132 yd | exact | S4 |
| R10 | Women's 7-iron, bands 0, 5, 10, 15, 20, 25, 30 | 149, 138, 126, 119, 107, 103, 98 yd | exact | S5 |
| R11 | PW, bands 0, 5, 10, 15, 20, 25 (men, gender unverified) | 141, 126, 127, 121, 108, 90 yd | exact | S6 |
| R12 | Women's driver speed at 30 (extended line) | 67 mph, basis modeled | 1e-9 | S2, last segment |

Model values (004 ladder, standard air; tolerance 0.3 yd on carry and gap):

| Id | Driver mph | Club | Carry | Gap to next | Flag, target 10 |
|---|---|---|---|---|---|
| M1 | 110 | driver | 255.6 | 15.6 | hole |
| M2 | 110 | 7i | 164.3 | 11.4 | none |
| M3 | 110 | pw | 126.1 | none | none |
| M4 | 94 | driver | 212.7 | 14.2 | none |
| M5 | 94 | 7i | 141.2 | 10.5 | none |
| M6 | 79 | 7i | 112.5 | 8.4 | none |
| M7 | 88 | hybrid | 163.6 | 4.2 | overlap |
| M8 | 88 | 7i | 130.6 | 9.8 | none |
| M9 | 88, no 3i or 4i, target 9 | hybrid | 163.6 | 14.5 | hole |

## Model properties

- P1. Ladder identity: each row equals the 004 call above within 1e-9 yd and 1e-9 mph.
- P2. Every club's carry rises with driver speed (60, 70, 80, 90, 100, 110, 125 mph).
- P3. Driver speed never rises with handicap, 0 to 30, both golfers; it is linear between published points.
- P4. Taking clubs out of the bag joins their gaps: the gap from a club to the next club still in the bag equals the difference of their carries.
- P5. At 60 mph the 5-iron carries less than the 6-iron (the long irons stop gaining at low speed). `bag_table(60)` returns that negative gap with the flag `"overlap"` and raises nothing.
- P6. The flag thresholds follow the target gap: the same gap flags `"hole"` at a smaller target and `None` at a larger one.
- P7. `ValueError` on each bad input listed above.
- P8. No fit: the model's men's 7-iron sits 10 to 20 yd under S4 at bands 0, 5, 10 and 15.

## JS port and parity

- The page reuses `site/ball-flight/flight.js` and the launch code. The 004 tests (`analysis/004-ball-flight-laws/tests/`) and the lab's tests (`site/ball-flight/tests/`) pass unchanged, and the lab's output does not change.
- `analysis/006-club-gapping/export.py` writes `site/club-gapping/tests/parity_fixture.json`: `driver_speed` for every integer handicap 0 to 30 for both golfers, and `bag_table` rows for driver speeds 60, 70, 79, 88, 94, 101, 110, 125 with all clubs, plus at least four bag and target combinations with clubs removed. The fixture is one object: `driver_speed`, a list of `{golfer, handicap, mph, basis}`, and `bag_table`, a list of `{driver_mph, clubs, target_gap_yd, rows}` with `clubs` null for the full bag. `site/club-gapping/tests/parity.mjs` replays it against the page's JS and exits non-zero on any miss: carry and gap within 0.01 yd, speed within 1e-9 mph, flags and basis equal. `tests/test_contract_parity.py` runs it.

## The page

`site/club-gapping/index.html`, unlisted (no nav link, no sitemap entry) until the soak check.

URL state:

| Key | Meaning | Default |
|---|---|---|
| `h` | handicap, 0 to 30 | 15 |
| `g` | golfer: `m` or `w` | `m` |
| `s` | driver club speed override, mph | from handicap |
| `c` | selected club, 004 club key | `7i` |
| `off` | clubs removed, comma list of 004 keys | none |
| `tg` | target gap, yd | 10 |
| `u` | units: `us` or `metric` (display only; keys stay in mph and yd) | `us` |
| `h2` | second handicap for the side-by-side compare | none |
| `coach` | `1` opens the coach panel | closed |

Element ids the scenarios use: `why` ("Why the gaps shrink"), `sources`, `coach`.

What the page must show:

- The headline for the selected club is the measured value where one exists (S4 or S5 for the 7-iron, S6 for the PW), labeled with its source and band ("Shot Scope, 15 handicaps"), with the model carry at the chosen speed beside it labeled modeled. A club with no measured value shows the model carry labeled modeled.
- Every table value is labeled measured, interpolated or modeled, with its S-number where it has one.
- A line near the headline says the model runs short of Shot Scope's 7-iron and points to the sources section, which gives the gap in yards and the likely causes from SPEC.md.
- Gap flags say they come from a standard amateur set's lofts, not the student's own clubs.
- The page states what it leaves out: wedges past the PW, roll and total distance, dispersion, and loft-based gap advice.

## Hard checks at the gate

Every check in the evaluator charter, plus: every number on the page traces to SOURCES.md or to `gapping.bag_table`; the judge bar of 0.70 on `eval/club-gapping/cases.json`; the lab's tests and parity pass unchanged.

## Holdout

A second set of reference values and browser scenarios lives in the evaluator's private repo. The builder does not see it. The gate reports it as pass or fail with a count.

## Notes for the conductor

- The model's ladder flags a hybrid to 3-iron overlap and a 9-iron to PW hole at most speeds. Both come from the 004 anchors (the TrackMan default PW loft, the hybrid interpolation), not from any golfer. The page must not present them as advice about a student's bag without the loft caveat above.
- `site/ball-flight/flight.js` must not change behavior. If the page needs a hook in it, the 004 parity check is the proof.

## Amendment, 2026-12-22: Shot Scope carry at any handicap

- New: `carry_by_handicap(club, handicap, golfer)` returns `{yd, basis, source_id}` for handicap 0 to 30, or None where no Shot Scope carry exists. "measured" at a printed band, "interpolated" between, "modeled" past the last band (men 7-iron 118 yd and wedge 72 yd at 30). JS: `carryByHandicap`.
- `reference_carry` still returns the nearest printed band. `driver_speed` already covered 0 to 30. No existing value changed.
