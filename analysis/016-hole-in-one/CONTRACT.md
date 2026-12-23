# 016 done contract: what are my odds of a hole in one? Hole-in-one odds

Issue #118. Written by the evaluator on 2026-12-22 from [SPEC.md](SPEC.md) and [SOURCES.md](SOURCES.md). The gate checks the build against this file, the public tests in `tests/`, the browser scenarios in `eval/hole-in-one/cases.json`, the rubric in `eval/hole-in-one/rubric.md`, and a holdout set the builder does not see.

## Decisions on the spec's open questions

1. **Pattern shape: centred, round, normal.** The rest point is a circular normal around the pin with SD `s = m / sqrt(pi / 2)`, `m` the source's mean proximity (Rayleigh mean). No aim offset, no depth-to-lateral split, no mishit tail: no source gives a lateral and depth split for irons by handicap (008's gap holds), and a tail would need a weight no source prints. The page names the assumption.
2. **Catch area: S12 as written, no factor.** `A = 2 RH (8/15) rmax`, `rmax = VC^2 / (2 a)`, `a = VS^2 / (2 FT stimp)` (012 S1, S4, S6). Stimp 10 gives 0.13929 m2, 1.4993 ft2, 15.2 times the cup circle. No source measures bounce or spin at the cup, so no factor. The page calls the area an upper bound (pure roll, flagstick out, no fly-in) and says the odds read short for that reason.
3. **Point density.** `p = A / (2 pi s^2)`, the density at the pin times the area, as the spec has it. Against the exact integral along the catch strip it overstates by 2.5 percent at Tour's tightest pattern (100 yd, stimp 10) and 4.2 percent at stimp 13; under 0.4 percent for a 15 handicap. The page needs no note for this; the sources section may name it.
4. **100 to 125 yd: flat at the 125 yd value.** S9 measures all lies, not par-3 tees, and the spec's own scope rules out any blend of S9 and S10. Between band midpoints (125, 175, 225 yd) proximity runs linear in length. From 225 to 250 yd the 175 to 225 yd line runs on, and the result carries `extrap` true; the page says "past the data, extended" beside those odds.
5. **Tour line: S7 as printed, no scaling.** S8 is weak and its table garbled (SOURCES.md says not to fit to it). Midpoints 112.5, 137.5, 162.5, 187.5 and 225 yd ("over 200" taken as 200 to 250); flat below 112.5 yd, the 187.5 to 225 yd line run on past 225 yd. The page says S7 leaves out shots that miss the green surrounds, so the Tour odds read short. S7 `074` (100 to 125 yd) counts fairway shots only, no par-3 tees; the page says so where it shows that band.
6. **Handicap: input 0 to 36, numbers 0 to 25.** Above 25 the page prints no handicap odds and says no source covers it; Tour still shows. Linear in handicap between the S10 rows.
7. **Length: input 50 to 300 yd, numbers 100 to 250 yd.** Outside 100 to 250 yd the page prints no odds at all, Tour included, and says the data cover 100 to 250 yd.
8. **Display.** Odds print as "1 in N" with N rounded half up to three significant figures and a thousands comma (14,807.8 prints "1 in 14,800"). Proximity prints in whole feet, or metres to one decimal. Years to an ace print in whole years at 10 or more, one decimal below 10.
9. **Parity tolerance.** 1e-9 relative on `p` and on `n`; 1e-9 ft absolute on proximity; 1e-12 m2 on the area.

## Interface the tests import

The tests put this folder on `sys.path` and import `ace`. No other tool's module.

| Name | Signature | Returns |
|---|---|---|
| `VS`, `VC`, `RH`, `FT` | constants | 1.83 m/s, 1.63 m/s, 0.054 m, 0.3048 m (012 S1, S6, S9) |
| `S10` | constant | dict hcp to a tuple of three proximities, ft, for 100-150 / 150-200 / 200+ yd (S10) |
| `S10_HCPS`, `S10_BANDS`, `S10_MID_YD` | constants | `(0, 5, 10, 15, 20, 25)`; `((100, 150), (150, 200), (200, None))`; `(125, 175, 225)` |
| `S7` | constant | tuple of `(id, lo_yd, hi_yd, ft, attempts)`, the five par-3 rows of S7 from `074` to `336` in length order; `336` has `hi_yd` None; ft as printed (20 ft 2 in is 20 + 2/12) |
| `S7_MID_YD` | constant | `(112.5, 137.5, 162.5, 187.5, 225)` |
| `CLAIMS` | constant | tuple of `(source, who, odds)`: `("S1", "tour", 3000)`, `("S1", "low", 5000)`, `("S1", "average", 12000)`, `("S2", "tour", 2500)`, `("S2", "average", 12500)` |
| `COUNTS` | constant | tuple of `(source, tour, season, aces)`: `("S4", "PGA Tour", 1994, 44)`, `("S6", "PGA Tour", 2025, 25)`, `("S5", "LPGA", 2025, 22)`, `("S6", "DP World Tour", 2025, 31)` |
| `YD_INPUT`, `YD_MODEL`, `HCP_INPUT`, `HCP_MODEL`, `STIMP`, `PAR3S` | constants | `(50.0, 300.0)`, `(100.0, 250.0)`, `(0.0, 36.0)`, `(0.0, 25.0)`, `(8.0, 13.0)`, `(1, 500)` |
| `DEFAULT_YD`, `DEFAULT_HCP`, `DEFAULT_STIMP` | constants | 150, 15, 10 |
| `LADDER_YD` | constant | `(100, 125, 150, 175, 200, 225)` |
| `rmax_m` | `(stimp)` | the farthest a ball can stop past the hole and still drop, m |
| `catch_area_m2` | `(stimp)` | catch area, m2 |
| `sigma_ft` | `(mean_ft)` | pattern SD, ft |
| `ring_ft` | `(mean_ft, q)` | radius holding share `q` of rest points, ft: `s sqrt(-2 ln(1 - q))` |
| `p_ace` | `(mean_ft, stimp=10)` | ace chance per tee shot, a fraction |
| `prox_hcp` | `(yd, hcp)` | mean proximity for a handicap, ft |
| `prox_tour` | `(yd)` | Tour mean proximity, ft |
| `make` | `(yd, hcp, stimp=10)` | dict, below |
| `years` | `(n_odds, par3s)` | years to one ace at `par3s` tee shots a year at this length |
| `round3` | `(n)` | `n` rounded half up to three significant figures |
| `odds_text` | `(n)` | `"1 in 14,800"` |

The model, step by step:

1. **`rmax_m(stimp)`**: `a = VS^2 / (2 FT stimp)`, `rmax = VC^2 / (2 a)`.
2. **`catch_area_m2(stimp)`**: `2 RH (8/15) rmax_m(stimp)`.
3. **`sigma_ft(m)`**: `m / sqrt(pi / 2)`.
4. **`p_ace(m, stimp)`**: `(catch_area_m2(stimp) / FT^2) / (2 pi sigma_ft(m)^2)`.
5. **`prox_hcp(yd, hcp)`**: for each row of `S10`, proximity at `yd` from the points `(125, v1)`, `(175, v2)`, `(225, v3)`: flat below 125, linear between, the 175 to 225 line run on above 225. Then linear in `hcp` between the two `S10_HCPS` that bracket it (exact at each).
6. **`prox_tour(yd)`**: the same rule on the points `(S7_MID_YD[i], S7[i].ft)`: flat below 112.5, linear between, the 187.5 to 225 line run on above 225.
7. **`make(yd, hcp, stimp)`** returns `state`, `extrap`, `area_ft2`, `tour_ft`, `tour_p`, `tour_n`, `hcp_ft`, `hcp_p`, `hcp_n`, `s7`, `s10`, where `n = 1 / p`:
   - `yd` outside `YD_MODEL`: `state` `"length_no_source"`; every number None, `s7` and `s10` empty, `extrap` false; `area_ft2` still set.
   - Else `hcp > 25`: `state` `"hcp_no_source"`; Tour numbers and `s7` set, handicap numbers None, `s10` empty.
   - Else `state` `"model"`, all set.
   - `extrap`: `yd > 225` inside `YD_MODEL`.
   - `s7`: every S7 row with `lo_yd <= yd <= hi_yd` (no upper edge for `336`), as dicts `id`, `lo_yd`, `hi_yd`, `ft`, `attempts`. A length on a shared edge returns both rows (150 gives `339` and `338`).
   - `s10`: every S10 band with `lo_yd <= yd <= hi_yd`, as dicts `lo_yd`, `hi_yd`, `values`, where `values` lists `[h, printed ft]` for the `S10_HCPS` that bracket `hcp` (one pair when `hcp` is in `S10_HCPS`, two otherwise).
8. **`years(n, k)`**: `n / k`.
9. **`round3(n)`**: `q = 10^(floor(log10 n) - 2)`, `floor(n / q + 0.5) q`.

`ValueError` for: `yd` outside `YD_INPUT`, `hcp` outside `HCP_INPUT`, `stimp` outside `STIMP` (in `make`); `yd` outside `YD_MODEL` or `hcp` outside `HCP_MODEL` (in `prox_hcp`, `prox_tour`); a mean proximity of zero or below; `q` outside the open interval 0 to 1; `par3s` outside `PAR3S`; `n` below 1 in `years` or zero or below in `round3`; a value that is not finite, a boolean or a string where a number belongs. No function mutates a constant.

## Reference values

| Id | Quantity | Value | Tolerance | Source |
|---|---|---|---|---|
| R1 | Capture speed, Stimpmeter exit speed, hole radius | 1.63 m/s, 1.83 m/s, 0.054 m | exact | 012 S1, S6, S9 |
| R2 | Catch area at stimp 10 | 0.139 m2, about 15 times the cup | 0.0005 m2; ratio 15 to 15.5 | S12 |
| R3 | Par-3 proximity by handicap, 0 / 5 / 10 / 15 / 20 / 25 | 100-150 yd 31 / 39 / 48 / 57 / 64 / 70; 150-200 yd 43 / 54 / 70 / 92 / 100 / 118; 200+ yd 56 / 81 / 92 / 130 / 175 / 190 ft | exact | S10 |
| R4 | Tour proximity, 100-125 / 125-150 / 150-175 / 175-200 / over 200 yd, with attempts | 20 ft 2 in / 23 ft 7 in / 28 ft 6 in / 34 ft 0 in / 50 ft 5 in; 17,133 / 23,886 / 30,170 / 29,523 / 37,322 | exact | S7 |
| R5 | Claims | registry 3,000 / 5,000 / 12,000 to 1 (tour, low handicap, average); insurer 2,500 / 12,500 to 1 (tour, average) | exact | S1, S2 |
| R6 | Tour ace counts | PGA Tour 44 (1994, most since 1983), 25 (2025); LPGA 22 (2025); DP World Tour 31 (2025) | exact | S4, S5, S6 |
| R7 | Model inside the claims | 0 to 15 handicap from 100 to 200 yd: 1 in 2,500 to 1 in 35,000; Tour 150 to 200 yd: 1 in 1,500 to 1 in 4,500 | range | S1, S2, S8 (checks, not fits) |

Model values (1e-6 relative unless marked):

| Id | Call | Result |
|---|---|---|
| M1 | `rmax_m(10)`, `catch_area_m2(10)` | 2.418176 m, 0.139287 m2 (1.499272 ft2) |
| M2 | `make(150, 15)` | hcp 74.5 ft, `hcp_n` 14807.849, "1 in 14,800"; Tour 26.041667 ft, `tour_n` 1809.3267, "1 in 1,810"; S7 `339`, `338`; S10 `[[15, 57]]` and `[[15, 92]]` |
| M3 | `make(125, 0)`, `make(200, 15)` | `hcp_n` 2563.9103 and 32871.945; Tour 1276.6609 and 4156.8332 |
| M4 | `make(150, 5, 12)` | `hcp_n` 4807.3318, Tour 1507.7723 |
| M5 | `make(150, 30)`, `make(80, 15)` | `hcp_no_source`, Tour 1809.3267; `length_no_source`, no numbers |
| M6 | Ladder, 15 hcp, `LADDER_YD` | 1 in 8,670 / 8,670 / 14,800 / 22,600 / 32,900 / 45,100; Tour 1 in 1,090 / 1,280 / 1,810 / 2,610 / 4,160 / 6,780 |
| M7 | `ring_ft(74.5, 0.5)`, `ring_ft(74.5, 0.9)` | 69.988077 ft, 127.561370 ft |
| M8 | `years(make(150, 15).hcp_n, 60)` | 246.797489 (prints "247 years") |

## Model properties

- P1. `p_ace` falls as the mean proximity grows and rises with stimp; halving the mean proximity multiplies `p` by 4.
- P2. At every length from 100 to 250 yd, `hcp_n` rises with handicap from 0 to 25; Tour's `n` is below every handicap's.
- P3. For every handicap and Tour, `n` is flat from 100 yd to the first midpoint and rises with length after it.
- P4. `prox_hcp` equals S10 at each band midpoint and handicap row; `prox_tour` equals S7 at each midpoint.
- P5. No handicap odds above 25 handicap; no odds at all outside 100 to 250 yd.
- P6. `s7` and `s10` return one band inside a band and two on a shared edge; `s10` names the bracketing handicaps.
- P7. `extrap` is true only past 225 yd.
- P8. `ValueError` on each bad input above; no function mutates a constant.

## JS port and parity

- `analysis/016-hole-in-one/export.py` writes `site/hole-in-one/tests/parity_fixture.json` with lists:
  - `make`: `{args: {yd, hcp, stimp}, result}` for at least 300 calls covering 50, 80, 100, 112.5, 125, 150, 175, 200, 225, 240, 250, 300 yd and a length from a metre input, handicaps 0, 25, 26, 36 and a fractional handicap, stimps 8, 10, 13, and all three states;
  - `area`: `{args: {stimp}, result}` for stimp 8 to 13 by 0.5;
  - `ring`: `{args: {mean_ft, q}, result}` for at least 10 calls;
  - `round3`: `{args: {n}, result}` for at least 20 values from 800 to 200,000, including values that round up to the next power of ten.
- `site/hole-in-one/tests/parity.mjs` replays the fixture against the page's JS and exits non-zero on any miss beyond decision 9. `tests/test_contract_parity.py` runs it and checks coverage.
- `export.py` also writes `results/published.json` with a `default` entry and a `scenarios` object keyed by case id: every number the page prints on its default screen and on each public scenario's URL state; `results/grid.csv`, one row per length from 100 to 250 yd by 5 yd with `tour_ft`, `tour_n` and `hcp_0_n` to `hcp_25_n` at stimp 10. A number on the page with no row in `results/` or line in SOURCES.md fails the gate.

## The page

`site/hole-in-one/index.html`, unlisted (no nav link, no sitemap entry, no tools hub card) until the soak check.

URL state:

| Key | Meaning | Default |
|---|---|---|
| `y` | hole length, yd (50 to 300) | 150 |
| `h` | handicap, whole number 0 to 36 | 15 |
| `s` | stimp, whole number 8 to 13 | 10 |
| `n` | par 3s a year, whole number 1 to 500 | none |
| `m` | `1` shows lengths in metres and proximity in metres; URL values stay yards | off |

A bad or missing value falls back to its default. Element ids the scenarios use: `answer` (headline, inputs, claims), `pattern`, `chart`, `ladder`, `tighter`, `coach`, `sources`.

What the page must show:

- The answer: the reader's "1 in N" as the one focal number with MODELED before it and the handicap and length in its label; Tour's "1 in N" beside it, smaller, with "PGA Tour 2026" named. The mean proximity behind each, with S10 (Shot Scope) or S7 named beside it.
- The inputs: length (yd, or metres in 5 m steps), handicap, stimp, par 3s a year (optional). Thumb-sized steppers on a phone. All on the first phone screen with the answer.
- The claims as claims: registry 12,000 to 1 and the rest of R5, each with its source and "no method stated" beside the number. The tour counts of R6 with their seasons.
- `hcp_no_source`: no handicap odds; "No source covers handicaps above 25"; Tour still shows.
- `length_no_source`: no odds; "The data cover par 3s from 100 to 250 yd".
- `extrap` true: "past the data, extended" beside the odds.
- The pattern picture: top-down green with the 50 and 90 percent rings (`ring_ft`) around the pin, the cup and the catch zone to scale, with a scale bar. Text never sits on a ring (playbook).
- The chart: odds on a log axis from 100 to 250 yd for the reader's handicap and Tour, the chosen length marked, the flat stretch below the first midpoint and the extended stretch past 225 yd drawn as such.
- The ladder: `LADDER_YD` rows with handicap and Tour "1 in N".
- What a tighter pattern buys: one line comparing the reader's odds with a scratch golfer's at the same length (`make(yd, 0)`), or with Tour's for a 0 handicap. MODELED.
- Years to an ace, only with `n` set: "about 247 years at 60 par 3s a year", with the assumption that every par 3 plays this length.
- A coach card: pattern width sets the odds; halving the mean miss makes an ace four times as likely; why short par 3s give the best chance.
- Sources and assumptions: round centred pattern from a mean miss; the catch area as an upper bound (pure roll, flagstick out, no bounce, spin or fly-in); S7 leaves out shots that miss the green surrounds and `074` counts fairway shots; flat below the first midpoint and extended past 225 yd; registry and insurer odds are claims with no method; S8 not used.

## Hard checks at the gate

Every check in the evaluator charter, plus: every number on the page traces to SOURCES.md or `results/`; the judge bar of 0.70 on `eval/hole-in-one/cases.json`; no file of a shipped tool changes.

## Holdout

A second set of reference values and browser scenarios lives in the evaluator's private repo. The builder does not see it. The gate reports it as pass or fail with a count.

## Notes for the conductor

- The focal number is the reader's "1 in N". Name it before the page is built and keep the hero art smaller (playbook, c6).
- Name the source beside each proximity and claim, not in a caption (playbook, tool 011 c7).
- "1 in 14,800" stays on one line (`white-space: nowrap`) (playbook, tool 013 c8).
- A caution that changes how to read the odds (no source, extended, upper bound) sits before the number at every width (playbook, tool 014 c7).

## Amendment, 2026-12-22: estimates from 26 to 30 handicap

The 0 to 30 range is standard on every tool. This replaces decision 6, the `HCP_MODEL` row, M5's first case, P5 and the page notes that say 25. Values at 0 to 25 do not change.

- `HCP_MODEL` is `(0.0, 30.0)`. Past 25 the S10 line from 20 to 25 runs on: 76 / 136 / 205 ft at 125 / 175 / 225 yd for a 30 handicap. Above 30 the state stays `hcp_no_source`.
- `make` returns `basis`: "interpolated" up to 25 handicap and 225 yd, "modeled" past either, None when there is no handicap number. `s10` lists the 20 and 25 rows for a handicap above 25.
- The page says ESTIMATE above 25.
