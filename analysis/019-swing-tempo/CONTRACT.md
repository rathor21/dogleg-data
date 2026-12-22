# 019 done contract: what is a good golf swing tempo? Swing tempo trainer

Issue #139. Written by the evaluator on 2026-12-22 from [SPEC.md](SPEC.md) and [SOURCES.md](SOURCES.md). The gate checks the build against this file, the public tests in `tests/`, the browser scenarios in `eval/swing-tempo/cases.json`, the rubric in `eval/swing-tempo/rubric.md`, and a holdout set the builder does not see.

## Decisions on the spec's open questions

1. **Timing: test the schedule, not the speaker.** `schedule()` in Python and JS is the one source of tone times, and parity checks them to 1e-9 s. The page's audio code takes every tone time from `schedule()` (or `beat_schedule()`) and starts each tone with `start(ctx0 + t)` on the `AudioContext` clock, scheduling ahead in a look-ahead loop. No tone time comes from `setTimeout`, `setInterval` or `requestAnimationFrame`; a timer may only wake the look-ahead loop. The gate reads that code. No headless audio render.
2. **Ratio lock: the other time moves.** With the lock on, editing one time moves the other to hold the ratio of the times before the edit (`locked_edit`). The moved time rounds half up to whole milliseconds. If it would leave its range it stops at the range end and the edited time moves back to match. With the lock off, each time moves alone.
3. **S9 on the page: yes, labeled.** The 3.7 to 3.9 figure appears in the "Is 3 to 1 right?" block with UNVERIFIED beside it, not in the plot.
4. **Short game preset: omitted in v1.** No measurement exists (G3). The sources section says so and names S17 as a vendor claim.
5. **Sound off: the visual count carries the page.** Every scenario is graded from a still screenshot with no sound. The visual count shows the three tone marks and their times at rest, and the phase name in words under `prefers-reduced-motion`. The page never plays sound before a tap.
6. **Times on screen and in the URL.** A preset's times are exact (frames / 30, or S15's milliseconds). A time the reader sets is whole milliseconds, typed or stepped in 0.01 s. The page prints times to two decimals and the ratio to one, both rounded half up.

## Interface the tests import

The tests put this folder on `sys.path` and import `tempo`. Standard library only.

| Name | Signature | Returns |
|---|---|---|
| `FPS` | constant | 30 |
| `MODES`, `DEFAULT_MODE` | constants | `("full", "putt")`, `"full"` |
| `PRESET_KEYS` | constant | `{"full": ("18-6", "21-7", "24-8", "27-9", "30-10"), "putt": ("sam",)}` |
| `DEFAULT_PRESET` | constant | `{"full": "24-8", "putt": "sam"}` |
| `BACK_MS`, `DOWN_MS`, `PAUSE_S` | constants | `(400, 2000)`, `(150, 800)`, `(2, 10)` |
| `DEFAULT_PAUSE_S` | constant | 4 |
| `round_half_up` | `(x, dp=0)` | `x` rounded half up on its absolute value after rounding to 9 decimals, sign kept |
| `frames_to_s` | `(frames, fps=FPS)` | `frames / fps` |
| `preset_times` | `(key)` | `(back_s, down_s)`: frames / 30 for the full swing keys; `(0.670, 0.317)` for `"sam"` (S15) |
| `ratio` | `(back_s, down_s)` | `back_s / down_s` |
| `time_text` | `(s)` | `"0.80 s"`: two decimals, half up |
| `ratio_text` | `(back_s, down_s)` | `"3.0 to 1"`: one decimal, half up |
| `count_text` | `(back_s, down_s)` | `"0.80 s back, 0.27 s down: 3.0 to 1"` |
| `period_s` | `(back_s, down_s, pause_s)` | `back_s + down_s + pause_s` |
| `schedule` | `(back_s, down_s, pause_s, reps)` | list of `{t, kind, rep}`, three per rep: `takeaway` at `k * period`, `top` at `+ back_s`, `impact` at `+ back_s + down_s` |
| `beat` | `(down_s)` | `{beat_s: down_s, bpm: 60 / down_s, bpm_text: "225 bpm"}` (whole, half up) |
| `beat_schedule` | `(down_s, n)` | `[k * down_s for k in range(n)]` |
| `locked_edit` | `(which, value_s, back_s, down_s)` | `(back_s, down_s)` after decision 2; `which` is `"back"` or `"down"` |
| `state_from_url` | `(qs)` | dict `mode`, `preset`, `back_s`, `down_s`, `lock`, `pause_s`, `sound` (URL rules below) |

`locked_edit`, step by step: `r = back_s / down_s`; the edited value rounds half up to whole ms and must sit inside its range; the other time is `value * r` or `value / r`, rounded half up to whole ms; if that leaves its range, clamp it and set the edited time to the clamped time divided or multiplied by `r`, rounded half up to whole ms and clamped. Both results are whole milliseconds, in seconds.

`ValueError` for: a backswing outside `BACK_MS`, a downswing outside `DOWN_MS` (as seconds), a pause outside `PAUSE_S`, `reps` or `n` not a whole number of at least 1, an unknown preset or `which`, and a value that is not finite, a boolean or a string where a number belongs. No function mutates a constant.

## Reference values

| Id | Quantity | Value | Tolerance | Source |
|---|---|---|---|---|
| R1 | Tour Tempo frame counts at 30 fps | 24/8 gives 0.800 s and 0.2667 s; 21/7 gives 0.700 and 0.2333; range 18/6 to 30/10 | 1e-9 | S5, S6 |
| R2 | Steady beat one downswing long | 225 bpm for 24/8, 257 bpm for 21/7 | whole bpm | SOURCES E |
| R3 | Tour putting, n=99 | 670 ms back, 317 ms to impact, ratio 2.1 | exact | S15 |
| R4 | Single golfers (S4), backswing and downswing ms, ratio derived | pro 731/258 2.8; PGA Tour pro 724/248 2.9; college 692/201 3.4; 10 hcp 817/385 2.1; 25 hcp 830/433 1.9; long drive 750/310 2.4 | 0.05 on the ratio | S4 |
| R5 | Group means (S10), s | skilled 0.80/0.29 (2.8 derived), unskilled 1.04/0.34 (3.1 derived) | 0.05 | S10 |
| R6 | Other tour and elite figures | TPI tour driver 847 ms back, 233 to 296 ms down, 3.2; elite junior girls 7 iron 1.14/0.32 s, 3.56; tour pros 2.5 to 3.5, near 3.0 | stated | S7, S11, S1 |
| R7 | Sportsbox tour database | 3.7 to 3.9, UNVERIFIED | stated | S9 |

Model values (1e-9 absolute unless marked):

| Id | Call | Result |
|---|---|---|
| M1 | `preset_times` | 18-6 (0.6, 0.2); 21-7 (0.7, 0.233333); 24-8 (0.8, 0.266667); 27-9 (0.9, 0.3); 30-10 (1.0, 0.333333); sam (0.67, 0.317) |
| M2 | `count_text` at each preset | "0.60 s back, 0.20 s down: 3.0 to 1" ... "1.00 s back, 0.33 s down: 3.0 to 1"; sam "0.67 s back, 0.32 s down: 2.1 to 1" |
| M3 | `schedule(*preset_times("24-8"), 4, 2)` | t 0, 0.8, 1.066667, 5.066667, 5.866667, 6.133333; kinds takeaway, top, impact twice |
| M4 | `period_s` at the default | 5.066667 |
| M5 | `beat` bpm_text | 18-6 "300 bpm", 21-7 "257 bpm", 24-8 "225 bpm", 27-9 "200 bpm", 30-10 "180 bpm", sam "189 bpm" |
| M6 | Coach's student | `count_text(1.04, 0.34)` "1.04 s back, 0.34 s down: 3.1 to 1" |
| M7 | `locked_edit` from 24-8 | back 0.9 gives (0.9, 0.3); down 0.8 gives (2.0, 0.667); back 0.4 gives (0.45, 0.15) |
| M8 | `locked_edit` from sam | back 1.0 gives (1.0, 0.473) |
| M9 | `state_from_url("")` | full, 24-8, 0.8, 0.266667, lock on, pause 4, tones |
| M10 | `state_from_url("b=1040&d=340&l=0&p=6&s=beat")` | full, preset None, 1.04, 0.34, lock off, pause 6, beat |
| M11 | Texts | `time_text(0.265)` "0.27 s"; `ratio_text(0.9, 0.25)` "3.6 to 1" |

## Model properties

- P1. Each rep's three tones keep their order and gaps: `top - takeaway == back_s`, `impact - top == down_s`, the next takeaway one `period_s` later.
- P2. Every full swing preset gives a ratio of 3.0 to within 1e-12 and `ratio_text` "3.0 to 1".
- P3. `locked_edit` returns whole milliseconds inside both ranges; inside the ranges it returns the edited value unchanged, and the ratio after it sits within `0.5 ms / down` of the ratio before (relative), for every edit on a grid of 10 ms.
- P4. `state_from_url` never raises on a string and always returns times inside the ranges; a preset belongs to its mode; custom times need both `b` and `d` valid.
- P5. `ValueError` on each bad input above; no function mutates a constant.

## JS port and parity

- `analysis/019-swing-tempo/export.py` writes `site/swing-tempo/tests/parity_fixture.json` with lists:
  - `schedule`: `{args: {back_s, down_s, pause_s, reps}, result}` for every preset at pauses 2, 4 and 10 with 3 reps, plus at least 50 custom pairs across both ranges, both range ends included;
  - `beat`: `{args: {down_s}, result}` for every preset and at least 30 custom downswings, a half-bpm tie included;
  - `locked_edit`: `{args: {which, value_s, back_s, down_s}, result}` for at least 200 calls: both `which`, from presets and from custom times, edits that clamp at each of the four range ends;
  - `text`: `{fn, args, result}` for at least 20 calls each of `time_text`, `ratio_text` and `count_text`, half ties included;
  - `url`: `{args: {qs}, result}` for at least 40 query strings: empty, each key alone, bad values (letters, decimals, negatives, out of range, empty), a full preset in putting mode, only one of `b` and `d`.
- `site/swing-tempo/tests/parity.mjs` replays the fixture against the page's JS (`site/swing-tempo/tempo.js`) and exits non-zero on any time off by more than 1e-9 s or any text, flag or key that differs. `tests/test_contract_parity.py` runs it and checks coverage.
- `export.py` also writes:
  - `results/published.json` with a `default` entry and a `scenarios` object keyed by case id: every number the page prints on its default screen and on each public scenario's URL state;
  - `results/presets.csv`, one row per preset: `key`, `mode`, `back_frames`, `down_frames` (blank for sam), `back_s`, `down_s`, `ratio`, `bpm`, `source`;
  - `results/points.csv`, the plotted points: `id`, `source`, `label`, `kind` (`one_golfer` or `group_mean` or `tour_figure`), `n`, `back_s`, `down_s` (blank where the source gives none), `down_lo_s`, `down_hi_s`, `ratio`, `ratio_basis` (`stated` or `derived`). Rows: the six S4 golfers, the two S10 groups, S7, S11's 7 iron and S15 (R3 to R6);
  - `results/ratios.csv`, the "Is 3 to 1 right?" figures: `source`, `label`, `ratio`, `lo`, `hi`, `verified` (`yes` or `no`). Rows: S1, S7, S8, S9 (verified `no`), S11 7 iron and driver, S15.
- A number on the page with no row in `results/` or line in SOURCES.md fails the gate.

## The page

`site/swing-tempo/index.html`, unlisted (no nav link, no sitemap entry, no tools hub card) until the soak check.

URL state:

| Key | Meaning | Default |
|---|---|---|
| `m` | mode: `full` or `putt` | `full` |
| `t` | preset key from `PRESET_KEYS[m]` | `24-8`; `sam` in putting |
| `b`, `d` | custom backswing and downswing, whole ms; both must be valid, and then they win over `t` | the preset's times |
| `l` | `0` turns the ratio lock off | on |
| `p` | pause between reps, whole seconds 2 to 10 | 4 |
| `s` | `beat` for the steady beat | three tones |

Any value missing, not a plain whole number, or outside its range falls back to its default. Switching mode picks that mode's default preset. Picking a preset clears custom times. Element ids the scenarios use: `answer` (count, play, presets, inputs), `count` (the visual count), `where`, `ratio`, `coach`, `sources`.

What the page must show:

- The count as the one focal element: "0.80 s back, 0.27 s down: 3.0 to 1", with the play button beside it, no larger. Hero art smaller than the count (playbook c6). The selected preset names itself and its source beside it: "24/8 frames at 30 fps (S5)", "SAM PuttLab tour mean, n=99 (S15)". A custom pair says "your times".
- The inputs: mode, the presets as chips, backswing and downswing in seconds with steppers (thumb sized on a phone), the ratio lock, the pause, the sound choice. Count, play and presets on the first phone screen, portrait and landscape.
- The visual count: a bar with marks at takeaway, top and impact and their times ("0, 0.80 s, 1.07 s"), which fills in time while playing; with `prefers-reduced-motion` the phase name in words instead of the fill. In beat mode it shows the beat length and the bpm ("0.27 s a beat, 225 bpm") and how many beats the backswing takes.
- Where this sits: the reader's point against `points.csv`, backswing across and downswing up (or another form that shows both times), guide lines for 2 to 1 and 3 to 1 labeled, each point labeled with its source beside it in clear space. S4 points say "one golfer"; S10 points say "group mean, n=10"; S7 shows its downswing range.
- Is 3 to 1 right?: the caution first at every width (each system times the start and the top its own way; no source shows that changing a ratio improves results, G2), then the figures from `ratios.csv` with sources beside them, S9 marked UNVERIFIED, putting near 2 to 1 (S15).
- A coach card: measure on video, frames divided by frame rate (24 frames at 30 fps is 0.80 s; 48 at 60 fps is the same), time it three times, and work on the backswing time and its consistency first: the skilled and unskilled groups differed in backswing time, not in a tested ratio (S10, S11).
- Sources and assumptions: frame counts at 30 fps (S5); preprints (S1, S4, S16) and vendor figures (S6, S8, S9, S14, S15, S17) marked as such; S9 UNVERIFIED; no ratio by handicap (G1), no outcome evidence (G2), no chip or pitch measurement (G3), so no short game preset.
- A share link with every input.

## Hard checks at the gate

Every check in the evaluator charter, plus: every number on the page traces to SOURCES.md or `results/`; the judge bar of 0.70 on `eval/swing-tempo/cases.json`; decision 1's audio rule, read in the code; no sound before a tap; no file of a shipped tool changes.

## Holdout

A second set of reference values and browser scenarios lives in the evaluator's private repo. The builder does not see it. The gate reports it as pass or fail with a count.

## Notes for the conductor

- The focal element is the count. Keep the play button and the hero art smaller (playbook, c6).
- Name the source beside each preset and each figure, not in a caption (playbook, tool 011 c7).
- "0.80 s", "3.0 to 1" and "225 bpm" stay on one line (`white-space: nowrap`) (playbook, tool 013 c8).
- The caution in "Is 3 to 1 right?" sits before the figures at every width (playbook, tool 014 c7).
- Labels on the plot get their own clear space (playbook, tool 008 c5); guide lines from another source carry their own label (playbook, tool 017).
- One precision per column in any table (playbook, tool 014 c8).
