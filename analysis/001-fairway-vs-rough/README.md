# 001: Fairway vs. rough, the GIR simulation

The model behind the GIR tab on `/fairway-vs-rough/dashboard.html` and charts 3, 4 and 5 of
the 001 article. The rest of 001 (break-even yardages, scramble calls, charts 1 and 2) comes
from published scoring tables. Its source is still in the original project folder, outside
this repo.

## How it works

1. Take how far a golfer misses from published proximity: the Arccos median for amateurs, the
   PGA Tour mean for pros.
2. Aim at a pin that can sit anywhere on a round green, and scatter 100,000 shots.
3. Count the ones that finish on the green.

Every input is logged in [SOURCES.md](SOURCES.md). Every published number is in `results/gir.json`.

`GREEN_RADIUS_YD` is the one fitted number. `montecarlo.py` prints the model beside every
published figure. One tour figure, 100 to 125 yards, stays out of the fit as a check.

## What the July 2026 version got wrong

| Problem | Effect |
|---|---|
| The dashboard scaled misses by proximity as a percentage and never multiplied by distance | The curve was close to flat, and a 10-handicap did better from 150 yards than from 100 |
| Miss size came from GOLFTEC fitting data extrapolated past a 13 handicap | A 20-handicap's median miss from 150 was 33 yards. Arccos measures 22 |
| The green was a 12.5-yard circle with the pin in the middle | Too small for the published GIR figures |
| Tour misses were set to 75% of a scratch amateur's, a guess | Replaced with PGA Tour proximity |

## Limits

- The amateur rough penalty is an assumption carried over from July. Broadie (2008), Table 2,
  publishes amateur figures from 100 to 150 yards ([SOURCES.md](SOURCES.md), S3). The model does
  not use them because his groups are 18-hole score bands, not handicaps, and cover one distance
  band. They say the assumption runs high: his amateurs' median miss grows 6 to 20 percent from
  the rough, and the model's grows 26 to 30 percent in moderate rough at 125 yards.
- 25 and 30 handicap follow a straight line through the 0, 10 and 20 handicap data.
- Amateur proximity stops at 223 yards and tour proximity at 200.
- The fitted green is larger than a typical real one. It also absorbs what a round green and a
  normal miss pattern leave out.

## Run it

```bash
pip install -r requirements.txt
python montecarlo.py        # model beside published figures
python export.py            # rewrite results/gir.json, the page's GIR data and the three charts
python export.py --data     # the same without the charts
python export.py --check    # confirm model, results/gir.json and page agree
python -m pytest
```
