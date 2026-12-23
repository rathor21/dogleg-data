# 015 done contract: what percentage of putts should I make from this distance? Make-putt odds

Issue #117. Written by the evaluator on 2026-12-22 from [SPEC.md](SPEC.md) and [SOURCES.md](SOURCES.md). The gate checks the build against this file, the public tests in `tests/`, the browser scenarios in `eval/make-putt/cases.json`, the rubric in `eval/make-putt/rubric.md`, and a holdout set the builder does not see.

## Decisions on the spec's open questions

1. **Distance SD: fixed at Tour's 0.057 for every handicap.** S6's three bands do not identify it (S10 hit its search floor), and S1 fitted 0.057. Only the angle SD `sa` is fitted per handicap. The fit gives sa 2.2628 / 2.6042 / 2.9842 / 3.5726 / 3.9368 deg for 0 / 5 / 10 / 15 / 20 hcp, RMS 1.0 to 3.7 points.
2. **Tour curve: S1's model, sa 1.46 and sd 0.057, not refitted.** S2's 2026 bands sit behind it on the chart and beside the number. The model's band midpoints from 3.5 to 9.5 ft fall within 2.1 points of S2.
3. **Band edges and band mean.** S6 bands as printed (3 to 5, 6 to 9, 10 to 14 ft). S2 bands as SOURCES.md reads them (label = band top). A band mean averages `p1` over `BAND_STEPS` = 21 equal steps from the low edge to the high edge, both included. The page names this assumption.
4. **Handicap: input 0 to 36, numbers 0 to 20 only.** From 21 to 36 the page prints no handicap number and says no source covers it; Tour still shows.
5. **Handicap numbers stop at 14 ft.** New decision, not in the spec. Past S6's last band the fitted curve runs at about half of what both amateur sources show: the model gives a 20 handicap 5.6 percent at 20 ft, where Shot Scope prints 11.8 percent for 18 to 24 ft (S8) and Arccos' chart reads near 12 for every handicap at 15 to 24 ft (S7, chart-read). From 14 to 40 ft the page prints Tour only and says the handicap data stop at 14 ft. The 2 to 3 ft end stays: the model sits within 6 points of S7's printed 0 to 2 ft values.
6. **Guess: optional.** The make percent for the reader's handicap stays hidden until the reader types a guess or taps "Show me". The headline line above the inputs (Tour half from 8 ft) is always visible, so a search visitor gets an answer without guessing.
7. **Parity tolerance.** 1e-9 absolute on `p1` (as a fraction) and on fitted `sa`; 1e-7 on percents; 1e-6 ft on `half_ft`.

## Interface the tests import

The tests put this folder on `sys.path` and import `makeputt`. No other tool's module.

| Name | Signature | Returns |
|---|---|---|
| `R_IN`, `T_YD`, `H_YD` | constants | 2.125, 0.5, 2/3 (S1) |
| `SD`, `SA_TOUR` | constants | 0.057, 1.46 (S1) |
| `HCPS` | constant | `(0, 5, 10, 15, 20)` |
| `S6_BANDS` | constant | `((3, 5), (6, 9), (10, 14))`, ft |
| `S6` | constant | dict hcp to a tuple of the three printed band values, percent (S6) |
| `S2` | constant | tuple of `(id, lo_ft, hi_ft, pct, attempts)`, the twelve S2 bands in SOURCES.md order; `341` has `lo_ft` 0, `408` has `hi_ft` None |
| `S3` | constant | tuple of `(id, lo_ft, hi_ft, pct, three_putts, attempts)`, the six S3 bands; `068` has `lo_ft` 0, `147` has `hi_ft` None |
| `S11` | constant | dict `"1-5"`, `"6-10"`, `"11-15"`, `"15+"` to the all-putts three-putt rate, percent |
| `BAND_STEPS` | constant | 21 |
| `LENGTH_FT`, `HCP_INPUT`, `HCP_MODEL`, `AMATEUR_FT` | constants | `(2.0, 40.0)`, `(0.0, 36.0)`, `(0.0, 20.0)`, `(2.0, 14.0)` |
| `SA_BOUNDS` | constant | `(1.0, 8.0)`, deg, the fit's search range |
| `DEFAULT_FT`, `DEFAULT_HCP` | constants | 8, 15 |
| `p1` | `(ft, sa_deg, sd=SD)` | one-putt probability, a fraction |
| `band_mean` | `(lo_ft, hi_ft, sa_deg, sd=SD)` | mean of `p1` over the band, a fraction |
| `fit` | `()` | list of five dicts `hcp`, `sa_deg`, `rms_pts`, `bands` (list of `lo_ft`, `hi_ft`, `s6_pct`, `modeled_pct`), in `HCPS` order |
| `sa_for` | `(hcp)` | angle SD for a handicap in `HCP_MODEL`, deg |
| `make` | `(ft, hcp)` | dict `tour_pct`, `hcp_pct`, `state`, `sa_deg`, `s2`, `s6` |
| `guess_gap` | `(guess, ft, hcp)` | guess minus `hcp_pct`, points, or None |
| `half_ft` | `(hcp=None)` | the length where `p1` = 0.5, ft, or None |

The model, step by step (lengths in yards inside `p1`, as S1):

1. **`p1(ft, sa, sd)`**: `d = ft / 3`, `r = R_IN / 36`, `ac = atan(r / d)` in degrees, `s = sd (d + T_YD)`. `p1 = (2 Phi(ac / sa) - 1) (Phi((H_YD - T_YD) / s) - Phi(-T_YD / s))`, Phi the standard normal CDF (S1 eq. A1).
2. **`band_mean(lo, hi, sa, sd)`**: the mean of `p1(lo + (hi - lo) i / 20, sa, sd)` for i = 0 to 20.
3. **`fit()`**: for each handicap in `HCPS`, `sa_deg` minimizes the sum over the three S6 bands of `(100 band_mean - S6 value)^2` with `sd = SD`, searched inside `SA_BOUNDS` to 1e-9 deg. `modeled_pct` is `100 band_mean` at that `sa`; `rms_pts` is the root mean square of `modeled_pct - s6_pct` over the three bands.
4. **`sa_for(hcp)`**: linear interpolation of the fitted `sa_deg` between the two `HCPS` that bracket `hcp` (exact at each).
5. **`make(ft, hcp)`**:
   - `tour_pct = 100 p1(ft, SA_TOUR)` always.
   - `hcp > 20`: `state` `"hcp_no_source"`, `hcp_pct` None, `sa_deg` None.
   - Else `ft > 14`: `state` `"past_data"`, `hcp_pct` None, `sa_deg = sa_for(hcp)`.
   - Else: `state` `"model"`, `sa_deg = sa_for(hcp)`, `hcp_pct = 100 p1(ft, sa_deg)`.
   - `s2`: every S2 band with `lo_ft <= ft <= hi_ft` (no upper edge for `408`), as dicts `id`, `lo_ft`, `hi_ft`, `pct`, `attempts`, in `S2` order. A length on an edge returns both bands (4 ft gives `342` and `343`).
   - `s6`: when `hcp <= 20`, every S6 band with `lo_ft <= ft <= hi_ft`, as dicts `lo_ft`, `hi_ft`, `values`, where `values` lists `[h, printed value]` for the `HCPS` that bracket `hcp` (one pair when `hcp` is in `HCPS`, two otherwise). Empty when `hcp > 20` or the length falls between bands (5.5 ft) or outside them.
6. **`guess_gap(guess, ft, hcp)`**: `guess - hcp_pct`; None when `hcp_pct` is None.
7. **`half_ft(hcp)`**: the root of `p1(x, sa) = 0.5`. `hcp` None uses `SA_TOUR` and searches `LENGTH_FT`; a handicap uses `sa_for(hcp)` and searches `AMATEUR_FT`. None when the root lies outside the range searched.

`ValueError` for: `ft` outside `LENGTH_FT` (in `make` and `guess_gap`), `hcp` outside `HCP_INPUT` (in `make`) or outside `HCP_MODEL` (in `sa_for` and `half_ft`), a guess outside 0 to 100, a length or `sa` of zero or below in `p1`, a band with `lo_ft >= hi_ft`, a value that is not finite, a boolean or a string where a number belongs. No function mutates a constant.

## Reference values

| Id | Quantity | Value | Tolerance | Source |
|---|---|---|---|---|
| R1 | Model constants | r 2.125 in, t 1/2 yd, h 2/3 yd, sa 1.46 deg, sd 0.057 | exact | S1 |
| R2 | Tour 50 percent one-putt length | 8 ft | `half_ft()` within 0.25 ft | S1 |
| R3 | Tour model one-putt at 3 / 5 / 8 / 10 / 20 ft | 95.4 / 76.1 / 50.4 / 39.3 / 14.9 percent | 0.05 | S1 (derived) |
| R4 | Tour 2026 bands, 3-4 / 4-5 / 7-8 / 9-10 / 10-15 ft, with attempts | 92.46 / 81.81 / 53.91 / 43.76 / 31.86 percent; 21,619 / 14,789 / 8,741 / 7,517 / 30,429 | exact | S2 |
| R5 | Model vs S2 at band midpoints 3.5 to 9.5 ft | within 2.1 points | | S1, S2 (derived) |
| R6 | Arccos bands, 0 / 5 / 10 / 15 / 20 hcp | 3-5 ft 69 / 63 / 55 / 47 / 43; 6-9 ft 39 / 34 / 32 / 28 / 26; 10-14 ft 22 / 20 / 20 / 18 / 17 | exact | S6 |
| R7 | Tour three-putt, 5-10 / 20-25 / over 25 ft | 0.30 / 1.84 / 8.71 percent | exact | S3 |
| R8 | Three-putt rate, 1-5 / 6-10 / 11-15 / 15+ hcp | 9.44 / 11.71 / 14.51 / 19.58 percent | exact | S11 |

Model values (1e-6 unless marked):

| Id | Call | Result |
|---|---|---|
| M1 | `fit()` `sa_deg` | 2.262841 / 2.604156 / 2.984174 / 3.572641 / 3.936817 for 0 / 5 / 10 / 15 / 20 hcp |
| M2 | `fit()` `rms_pts`, 1e-3 | 0.964 / 1.036 / 3.054 / 3.557 / 3.735 |
| M3 | `make(8, 15)` | Tour 50.377848, hcp 22.723986, `model`; S2 `346`, `347`; S6 6-9 ft `[[15, 28]]` |
| M4 | `make(8, 20)` | hcp 20.697272 |
| M5 | `make(4, 0)` | Tour 86.667527, hcp 69.655173; S2 `342`, `343` |
| M6 | `make(8, 25)` and `make(20, 10)` | `hcp_no_source`, no number; `past_data`, no number, Tour 14.890 (1e-3) |
| M7 | `half_ft()`, `half_ft(0)`, `half_ft(20)` | 8.057753 / 5.754537 / 3.623636 ft |

## Model properties

- P1. `p1` falls as the length grows (fixed `sa`), and falls as `sa` grows (fixed length).
- P2. At every length from 2 to 14 ft, `hcp_pct` falls as the handicap rises from 0 to 20, and Tour is above every handicap.
- P3. `sa_for` rises with handicap and equals `fit()` at each of `HCPS`.
- P4. No handicap number above 20 hcp or past 14 ft; Tour always has one.
- P5. Every S6 value lies within 7 points of its fitted band mean, and the fit's `sa` sits inside `SA_BOUNDS`, not on an edge.
- P6. `s2` returns one band inside a band and two on a shared edge; `s6` names the bracketing handicaps.
- P7. `ValueError` on each bad input above.
- P8. No function mutates a constant.

## JS port and parity

- `analysis/015-make-putt/export.py` writes `site/make-putt/tests/parity_fixture.json` with four lists:
  - `make`: `{args: {ft, hcp}, result}` for at least 200 calls covering lengths 2, 14, 40 and fractional lengths (from metre inputs), lengths on S2 and S6 band edges and in the 5 to 6 ft gap, handicaps 0, 20, 21, 36 and fractional handicaps, and all three states;
  - `p1`: `{args: {ft, sa_deg, sd}, result}` for at least 50 calls;
  - `fit`: the `fit()` list;
  - `half`: `{args: {hcp}, result}` for Tour and each of `HCPS`.
- `site/make-putt/tests/parity.mjs` replays the fixture against the page's JS and exits non-zero on any miss beyond decision 7. The JS needs a normal CDF good to 1e-12 (an erfc to double precision, not a five-term polynomial). `tests/test_contract_parity.py` runs it and checks coverage.
- `export.py` also writes `results/published.json` with a `default` entry and a `scenarios` object keyed by case id: every number the page prints on its default screen and on each public scenario's URL state; `results/fit.csv`, one row per `HCPS` entry with `sa_deg`, `rms_pts` and each band's printed and modeled value; `results/curves.csv`, `ft` from 2 to 40 in 0.5 ft steps with `tour_pct` and `hcp_0` to `hcp_20` (blank past 14 ft). A number on the page with no row in `results/` or line in SOURCES.md fails the gate.

## The page

`site/make-putt/index.html`, unlisted (no nav link, no sitemap entry, no tools hub card) until the soak check.

URL state:

| Key | Meaning | Default |
|---|---|---|
| `d` | putt length, ft (2 to 40) | 8 |
| `h` | handicap, whole number 0 to 36 | 15 |
| `m` | `1` shows lengths in metres; URL values stay feet | off |
| `v` | `1` shows the answer without a guess | off |
| `g` | a guess, percent 0 to 100; read on load, never written by the share link | none |

A bad or missing value falls back to its default. A guess or `v=1` shows the answer. Element ids the scenarios use: `answer` (headline, inputs, guess), `curve`, `ladder`, `three`, `drill`, `sources`.

What the page must show:

- Above the inputs, always: "Tour players make half their 8-footers." with S1 named.
- The inputs: length (ft, or metres with one decimal), handicap, guess with a "Show me" control. Thumb-sized steppers on a phone.
- The answer, once shown: the reader's handicap make percent as the one focal number, whole percent; Tour beside it, smaller. Each S6 band value that holds the length sits beside the number with "Arccos" named; each S2 band with its make percent, attempt count and "PGA Tour 2026". The handicap number is labeled MODELED.
- With a guess: one plain sentence with the gap in points.
- `hcp_no_source`: no handicap number; "No source covers handicaps above 20"; Tour still shows.
- `past_data`: no handicap number; "The handicap data stop at 14 ft"; Tour and its S2 band still show.
- A curve: Tour from 2 to 40 ft and the reader's handicap from 2 to 14 ft, the chosen length marked, S2 and S6 bands drawn as steps behind the curves.
- A ladder: 3, 4, 5, 6, 8, 10, 12, 14, 20 and 30 ft with Tour and handicap percent; handicap cells past 14 ft say no data in words.
- Three-putts: S3 Tour by first-putt band (2026) and S11 by handicap band (2017), each with its year. No model.
- The 50 percent length: Tour 8 ft (S1), 90-golfer 5 ft (S1), S5's four groups, and the model's `half_ft` for the reader's handicap, labeled MODELED.
- A drill card for a coach: guess, reveal, and what the gap means for lag practice.
- Sources and assumptions: Arccos prints no sample size; band-mean assumption; sd fixed at Tour's value; Tour model from 2003 to 2010 vs 2026 bands; why the handicap curve stops at 14 ft; Shot Scope (S8, S9) disagrees with Arccos and is not blended.

## Hard checks at the gate

Every check in the evaluator charter, plus: every number on the page traces to SOURCES.md or `results/`; the judge bar of 0.70 on `eval/make-putt/cases.json`; no file of a shipped tool changes.

## Holdout

A second set of reference values and browser scenarios lives in the evaluator's private repo. The builder does not see it. The gate reports it as pass or fail with a count.

## Notes for the conductor

- The focal number is the reader's handicap percent. Name it before the page is built (playbook, c6).
- Name the source beside each band value, not in a caption (playbook, tool 011 c7).
- Percent pills keep the number and its unit on one line (playbook, tool 013 c8).

## Amendment, 2026-12-22: estimates from 21 to 30 handicap

The 0 to 30 range is standard on every tool. This replaces decision 4, the `HCP_MODEL` row, M6's first case, P4 and the page notes that say 20. Values at 0 to 20 do not change.

- `HCP_MODEL` is `(0.0, 30.0)`. From 30 to 36 the state stays `hcp_no_source`.
- `sa(25) = sa(20) x f(48) / f(55)` (S15) and `sa(30) = sa(20) x f(40) / f(48)` (S16), where f(p) is the `sa` whose 3 to 6 ft band mean equals p percent, sd 0.057. That gives 4.668716 and 4.870312 deg. Straight lines join 20, 25 and 30.
- Why a ratio: Shot Scope and Arccos disagree on level at every handicap. Run on 0 to 20, where both exist, the 15 to 20 ratio predicts the Arccos sa within 0.02 deg; single five-handicap steps miss by up to about 0.26 deg, or 4 points at 4 ft.
- `make` returns `basis`: "interpolated" at 0 to 20, "modeled" above 20 to 30, None when there is no number. `s6` is empty above 20.
- The page says ESTIMATE above 20 and prints no Arccos band there. Past 14 ft it still prints no handicap number.

## Amendment, 2026-12-22: the page on the scoreboard design

The model, its values, `data` and the tests do not change. This replaces decision 6 and "The page" where they differ.

- The answer shows first. The guess is optional and sits in the fold "Test your guess".
- `v` and `g` keep their meaning: `v=1` or a guess shows the answer. A bare address, or one with only `h` or `m`, shows it too. An address that sets `d` (or `v=0`) with no `v=1` and no `g` hides the answer, as every link from the old page without `v` did. The page writes `v=1` while the answer shows, so its own links hide the answer only when the sender hid it. `g` is still never written.
- The handicap control runs 0 to 30. A link with `h` from 31 to 36 opens at 30 and says so.
- The picture is a green from above with the make percent at six lengths, or four on a putt over 21 ft. A ring past 14 ft has no number.
- `site/make-putt/words.js` holds the words on the page and `curve.js` the chart. `view.js` keeps the address keys, the number formats and the `page_view` strings that `tests/parity.mjs` checks. The page takes its answer and three-putt rows from those strings, and its tables from `make`, and no longer prints its sentences.
- Copy on the screen says estimate. The words modeled and interpolated and the S-numbers sit in "Where the numbers come from".
- Section ids `curve`, `ladder`, `three`, `drill` and `sources` are folds. `scripts/design/make-putt-check.mjs` compares every handicap and length on the page with the model.
