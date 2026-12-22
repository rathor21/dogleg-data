# 018 done contract: how much club for an uphill shot? Uphill and downhill yardage

Issue #138. Written by the evaluator on 2026-12-22 from [SPEC.md](SPEC.md) and [SOURCES.md](SOURCES.md). The gate checks the build against this file, the public tests in `tests/`, the browser scenarios in `eval/uphill-yardage/cases.json`, the rubric in `eval/uphill-yardage/rubric.md`, and a holdout set the builder does not see.

## Decisions on the spec's open questions

1. **Distance: horizontal only.** One distance input, the horizontal distance to the target. No line-of-sight toggle in v1. A help line under the input gives the line-of-sight figure for the reader's numbers (`los_yd`), so a reader with a rangefinder number knows the two differ (S8's example).
2. **Players: three, each labeled with its source.** Tour men (`pga`, TrackMan 2023, S1), Tour women (`lpga`, TrackMan 2023, S2), average amateur (`amateur`, the 004 preset). The amateur option stays, labeled "004 preset, no handicap source" beside it, because no source gives amateur land angle or peak height (G2). Default `amateur`.
3. **Club pick: the shortest club that reaches.** Among the player's clubs whose flight crosses the target height on the way down, the one with the smallest carry to that height that is still at least the distance. The page names the club and its margin. If no club carries far enough, the page says the shot is past the longest club and still prints the plays-like figure, read at the club with the longest carry to that height. If no club's peak clears the target, the page says no preset club reaches and prints the highest peak.
4. **Parity tolerance.** 1e-9 relative (1e-9 yd absolute near zero) on every carry, change, margin, plays-like and peak value; clubs, flags and texts equal.
5. **Rules note: before the headline at every width.** One line: measuring elevation change is not allowed in a round under Rule 4.3a(1) unless a Local Rule allows it (S11, S12); use the page to plan and practise.
6. **The plays-like figure depends on the club.** At 150 yd and 30 ft up, the average amateur needs a 4 iron, which flies lower than a 7 iron and loses 15 yd, so the page prints "Plays like 165 yd", not the spec's 7 iron figure of about 11. The model governs. The page says which club the change belongs to.
7. **Units.** Yards and feet by default: distance 50 to 300 yd, height change -100 to +100 ft, both whole. With `m=1`: distance 45 to 275 m and height -30 to +30 m, whole. The model takes yards for both. Outputs print whole yards or whole metres, rounded half up on the absolute value.
8. **Display.** A change prints with its sign as the plays-like change: "+15 yd" when the target sits higher (plays longer), "−9 yd" (U+2212) when lower, "0 yd" when it rounds to zero. A height prints "30 ft up", "10 m down" or "level".

## Interface the tests import

The tests put this folder on `sys.path` and import `elevation`. `elevation` may import 004's `flight`, `presets`, `launch` and `data` read-only; it must not change them.

| Name | Signature | Returns |
|---|---|---|
| `PLAYERS`, `DEFAULT_PLAYER` | constants | `("pga", "lpga", "amateur")`, `"amateur"` |
| `D_YD`, `H_FT`, `D_M`, `H_M` | constants | `(50, 300)`, `(-100, 100)`, `(45, 275)`, `(-30, 30)` |
| `DEFAULT_D_YD`, `DEFAULT_H_FT`, `DEFAULT_D_M`, `DEFAULT_H_M` | constants | 150, 30, 137, 9 |
| `D_BOX_YD`, `H_BOX_YD` | constants | the model's input box in yards: `(45 / 0.9144, 275 / 0.9144)` and `(-100 / 3, 100 / 3)` |
| `TABLE_H_YD`, `TABLE_H_M` | constants | `(-30, -20, -10, 10, 20, 30)` each |
| `clubs` | `(player)` | the player's clubs, longest first: 004's `presets.CLUBS`, without `"3i"` for `lpga` |
| `club_name` | `(club)` | `"Driver"`, `"3 wood"`, `"5 wood"`, `"Hybrid"`, `"3 iron"` to `"9 iron"`, `"PW"` |
| `carry_to` | `(club, player, h_yd)` | carry in yd to where the ball comes down through height `h_yd`, or `None` if it never does |
| `peak_yd` | `(club, player)` | the flight's peak height, yd, as 004's `max_height_yd` |
| `change_yd` | `(club, player, h_yd)` | `carry_to(h) - carry_to(0)`, or `None` |
| `shot` | `(d_yd, h_yd, player)` | dict, below |
| `table` | `(player)` | one dict per club in `clubs(player)`: `club`, `flat_yd`, `peak_yd`, and `changes`, a list of `change_yd` at each `TABLE_H_YD` (None where it does not reach) |
| `los_yd` | `(d_yd, h_yd)` | `hypot(d_yd, h_yd)` |
| `round_half_up` | `(x, dp=0)` | `x` rounded half up on its absolute value, sign kept |
| `dist_text` | `(yd, unit)` | `"165 yd"` for unit `"yd"`, `"151 m"` for `"m"` (yd times 0.9144) |
| `change_text` | `(change_yd, unit)` | the plays-like change, `-change_yd`, in the unit: `"+15 yd"`, `"−9 yd"`, `"0 m"` |
| `height_text` | `(h_yd, unit)` | `"30 ft up"` for unit `"yd"` (h times 3), `"9 m down"` for `"m"`, `"level"` when it rounds to 0 |

The model, step by step:

1. **Launch**: `presets.preset(club, player)` through `launch.deliver(...)`, as 005's `carry.preset_launch` builds it, standard air, spin axis as delivered.
2. **`carry_to(club, player, h_yd)`**: 004's start state, `_make_deriv` and `_rk4` at dt 0.01 s. After each step from state `s` to `s_new`, if `s.z >= H > s_new.z` (H = `h_yd` in metres), stop, interpolate linear in the step, `f = (s.z - H) / (s.z - s_new.z)`, and return the downrange `x` in yards. If the ball is descending and every step so far has stayed below H, return `None`. `carry_to(club, player, 0)` equals 004's `simulate(...).carry_yd` to 1e-9 relative.
3. **`shot(d_yd, h_yd, player)`** returns:
   - `reach`: some club crosses `h_yd`;
   - `club`: the club with the smallest `carry_to(h)` that is at least `d_yd`, or `None`;
   - `carry_h`, `margin_yd` (`carry_h - d_yd`): for `club`, else `None`;
   - `beyond`: `reach` and no club carries `d_yd`;
   - `ref_club`: `club`, or with `beyond` the club with the largest `carry_to(h)`, or `None`;
   - `change_yd`: `change_yd(ref_club, player, h_yd)`, or `None`;
   - `plays_like_yd`: `d_yd - change_yd`, or `None`;
   - `per_yd`: `-change_yd / h_yd` when `h_yd` is not 0 and `change_yd` is not `None`, else `None`;
   - `max_peak_yd`: the highest `peak_yd` among the player's clubs;
   - `los_yd`.

`ValueError` for: `d_yd` outside `D_BOX_YD`, `h_yd` outside `H_BOX_YD`, a player not in `PLAYERS`, a club not in `clubs(player)`, a unit other than `"yd"` or `"m"`; a value that is not finite, a boolean or a string where a number belongs. No function mutates a constant or a 004 module.

## Reference values

| Id | Quantity | Value | Tolerance | Source |
|---|---|---|---|---|
| R1 | TrackMan 2023 7 iron, Tour men and Tour women: peak height, land angle, carry | 34 yd, 51 deg, 176 yd; 26 yd, 47 deg, 143 yd | exact | S1, S2 |
| R2 | Carry is measured where the ball comes back to launch height | `carry_to(c, p, 0)` equals 004's carry | 1e-9 relative | S5, S16 |
| R3 | Rangefinder worked examples, yd of plays-like per yd of rise | Bushnell 0.83, Leupold 0.89, Nikon 1.0 | 0.005 | S7, S9, S8 (derived) |
| R4 | Model figure against R3 at +10 yd | Tour 7 iron 0.91, amateur 7 iron 1.11; both inside 0.8 to 1.2 | 0.005 | S17 and this model |
| R5 | Nikon's example | 146.4 yd horizontal and 33.4 yd up give 179.8 adjusted; `los_yd(146.4, 33.4)` 150.2 | 0.05 | S8 |
| R6 | Rule | measuring elevation change is not allowed under Rule 4.3a(1) by default | text | S11, S12 |

Model values (1e-6 relative unless marked):

| Id | Call | Result |
|---|---|---|
| M1 | `carry_to(c, p, 0)` | pga driver 282.125094, pga 7i 171.680738, amateur 7i 141.170658, lpga pw 109.164715 |
| M2 | `change_yd(c, p, 10)` | pga driver -13.33186, pga 7i -9.098103, pga pw -8.944602, amateur 7i -11.06338, amateur pw -10.43521, lpga 7i -10.88727 |
| M3 | `change_yd("7i", "pga", h)` for -30, -20, -10, 20, 30 | 24.14690, 16.35735, 8.371134, -19.66099, -34.01562 |
| M4 | `peak_yd` | pga 7i 36.60447, amateur 7i 26.12958, amateur driver 26.71120 |
| M5 | Default: `shot(150, 10, "amateur")` | club 4i, carry_h 155.6598, margin 5.659836, change -14.96191, plays_like 164.9619 ("165 yd", "+15 yd") |
| M6 | `shot(150, 10, "pga")` | club 7i, plays_like 159.0981, per_yd 0.9098103 |
| M7 | `shot(150, -10, "amateur")` | club 7i, margin 0.6142589, change 9.443601, plays_like 140.5564 ("−9 yd") |
| M8 | `shot(150, 0, "amateur")` | club 6i, change 0, plays_like 150 (1e-12 absolute), per_yd None |
| M9 | `shot(150, 100 / 3, "amateur")` | reach False, club None, plays_like None, max_peak 26.71120 |
| M10 | `shot(300, 10, "amateur")` | club None, beyond True, ref_club driver, plays_like 314.4822 |
| M11 | `shot(50, 10, "pga")` | club pw, margin 71.56830 |
| M12 | `table("lpga")` | 11 rows, no 3i; every `changes[5]` (+30 yd) is None; `table("pga")` every +30 yd cell is a number |
| M13 | Texts | `dist_text(164.9619, "yd")` "165 yd"; `dist_text(163.2170, "m")` "149 m"; `change_text(-14.96, "yd")` "+15 yd"; `change_text(9.44, "yd")` "−9 yd"; `height_text(10, "yd")` "30 ft up"; `height_text(-10, "m")` "9 m down"; `height_text(0.1, "yd")` "level" |

## Model properties

- P1. `carry_to` falls as `h_yd` rises, for every club and player, wherever it is not `None`.
- P2. Uphill costs more than downhill gains: for every club, `-change_yd(h) > change_yd(-h)` for h = 5, 10 and 20 yd where both exist.
- P3. `carry_to(h)` is `None` when, and only when, `h_yd` sits above the flight's peak by more than the last step's rise; for every club and player whose `peak_yd + 1` lies inside `H_BOX_YD`, one yard above `peak_yd` gives `None` and one yard below gives a number.
- P4. `shot` picks a club whose `carry_h >= d_yd` and no club with a smaller `carry_h` also reaches; `plays_like_yd == d_yd` at `h_yd` 0.
- P5. Across players at +10 yd, Tour men's 7 iron loses less than the amateur's and Tour women's 7 irons (higher peak, steeper descent).
- P6. `ValueError` on each bad input above; no function mutates a constant or a 004 module (`presets.CLUBS`, `flight.STANDARD` unchanged after a run).

## JS port and parity

- `analysis/018-uphill-yardage/export.py` writes `site/uphill-yardage/tests/parity_fixture.json` with lists:
  - `carry`: `{args: {club, player, h_yd}, result}` for every club of every player at `h_yd` -100/3, -30, -20, -10, -5, 0, 5, 10, 20, 30 and 100/3, plus each club's `peak_yd` +1 and -1;
  - `shot`: `{args: {d_yd, h_yd, player}, result}` for at least 300 calls covering distances 45/0.9144, 50, 100, 150, 200, 250, 300 and 275/0.9144 yd, heights in whole feet and whole metres across both boxes, all three players, and each of: a club picked, `beyond`, not `reach`, `h_yd` 0;
  - `text`: `{fn, args, result}` for at least 20 calls each of `dist_text`, `change_text` and `height_text` in both units, including half-yard and half-metre ties, zero, and both signs.
- `site/uphill-yardage/tests/parity.mjs` replays the fixture against the page's JS and exits non-zero on any miss beyond decision 4. `tests/test_contract_parity.py` runs it and checks coverage.
- The page's model file imports `site/ball-flight/flight.js` read-only, or ports the same steps; it changes no shipped file.
- `export.py` also writes:
  - `results/published.json` with a `default` entry and a `scenarios` object keyed by case id: every number the page prints on its default screen and on each public scenario's URL state;
  - `results/table.csv`, one row per player and club, columns `player`, `club`, `flat_yd`, `peak_yd`, `h_m30` to `h_p30` (changes at `TABLE_H_YD`, blank where it does not reach);
  - `results/thumbs.csv`, the rule-of-thumb rows, columns `kind` (`source` or `forum`), `source`, `label`, `per_yd` (blank where the rule gives none): `S7` 0.83, `S9` 0.89, `S8` 1.0 as `source`, and S15's forum rules (1 yd per yd of rise; one club per 10 to 30 ft) as `forum`.
- A number on the page with no row in `results/` or line in SOURCES.md fails the gate.

## The page

`site/uphill-yardage/index.html`, unlisted (no nav link, no sitemap entry, no tools hub card) until the soak check.

URL state:

| Key | Meaning | Default |
|---|---|---|
| `d` | horizontal distance: whole yards 50 to 300; with `m=1`, whole metres 45 to 275 | 150 yd; 137 m |
| `h` | height change, target minus ball, uphill positive: whole feet -100 to 100; with `m=1`, whole metres -30 to 30 | 30 ft; 9 m |
| `p` | player: `pga`, `lpga`, `amateur` | `amateur` |
| `m` | `1` shows metres | off (yards and feet) |

A missing value, a value that is not a number, or one outside its range falls back to its default. A value inside its range rounds half up to a whole number. Element ids the scenarios use: `answer` (rules note, headline and inputs), `picture`, `thumbs`, `table`, `coach`, `sources`.

What the page must show:

- The rules note of decision 5, before the headline at every width.
- The answer: "Plays like 165 yd" as the one focal element, MODELED, and beside it, no larger, the change and the height ("+15 yd for 30 ft up") and the club with its margin ("4 iron, 6 yd to spare"). Player named in its label. The `beyond` and not-`reach` cases of decision 3 in words, with the longest carry or the highest peak.
- The inputs: distance, height change (with up or down), player (three labeled choices, each with its source), units. Thumb-sized steppers on a phone. Distance, height and player on the first phone screen with the answer. The `los_yd` help line.
- The picture: side view of the picked club's flight, flat (dashed) and to the target height (solid), the height drawn to the same scale as the distance or with the stretch stated, the gap labeled in clear space, the scale in its own strip under the drawing (playbook). When no club reaches, the flight passes under the target.
- Rules of thumb: S7, S9 and S8's figures per yard of rise and S15's forum rules, each with its source beside it (S15 marked unverified), next to the model's `per_yd` for this shot.
- The table: `table(player)` carry changes (negative when shorter, under a heading that says so) at `TABLE_H_YD` (or `TABLE_H_M` in metres, the change in metres), whole numbers, one precision per column, "does not reach" in words where `None`, the picked club's row marked.
- A coach card: a higher, steeper shot loses less to a rise (Tour 7 iron against amateur 7 iron at +10 yd, M2); ask the launch monitor for peak height; downhill gains less than uphill costs (P2).
- Sources and assumptions: TrackMan 2023 presets (S1, S2) and the amateur preset with no handicap source (G2); carry measured at launch height (S5); no measured test of carry to a raised green (G1), so every change is MODELED; the model sits 8 to 12 yd short of TrackMan on Tour short irons (S17), so the page reports the change against the model's own flat carry; no wind, temperature, altitude, roll, lie or stance; the rules (S11 to S13).

## Hard checks at the gate

Every check in the evaluator charter, plus: every number on the page traces to SOURCES.md or `results/`; the judge bar of 0.70 on `eval/uphill-yardage/cases.json`; no file of a shipped tool changes (004's `flight.py` and `flight.js` included).

## Holdout

A second set of reference values and browser scenarios lives in the evaluator's private repo. The builder does not see it. The gate reports it as pass or fail with a count.

## Notes for the conductor

- The focal element is the plays-like yardage. Name it before the page is built and keep the hero art smaller (playbook, c6).
- Name the source beside each player choice and each rule of thumb, not in a caption (playbook, tool 011 c7).
- "Plays like 165 yd" and "+15 yd" stay on one line (`white-space: nowrap`) (playbook, tool 013 c8).
- The rules note sits before the headline at every width (playbook, tool 014 c7).
- The scale goes in its own strip under the picture (playbook, tool 016 c5). One precision per table column (playbook, tool 014 c8).
