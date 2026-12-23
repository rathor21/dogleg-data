# 001 source log: the GIR model

Every published number the GIR simulation takes in, with the value as read. The break-even
tables in `data.py` belong to the rest of 001 and cite their sources there.

## S1. Amateur proximity by distance and handicap

Lou Stagner, Newsletter #71, "Approach Shot Proximity", September 13, 2024.
https://newsletter.loustagnergolf.com/p/approach-shot-proximity
Retrieved 2026-12-23. The table is an image; each cell was read by eye from the full-size file.

Median proximity to the hole as a percentage of starting distance. Shots from the fairway only,
from the Arccos database, which the page puts at over one billion shots.

| Yards | 0 index | 5 index | 10 index | 15 index | 20 index |
|---|---|---|---|---|---|
| 50-55 | 12.3 | 14.2 | 16.2 | 18.2 | 19.8 |
| 56-60 | 11.5 | 13.5 | 15.6 | 17.6 | 18.9 |
| 61-65 | 10.8 | 12.7 | 14.9 | 16.7 | 17.8 |
| 66-70 | 10.3 | 12.1 | 14.1 | 16.0 | 17.5 |
| 71-75 | 9.8 | 11.5 | 13.4 | 15.5 | 17.0 |
| 76-80 | 9.2 | 10.9 | 12.7 | 14.6 | 16.1 |
| 81-85 | 9.0 | 10.8 | 12.5 | 14.4 | 16.1 |
| 86-90 | 8.7 | 10.6 | 12.1 | 13.7 | 15.2 |
| 91-95 | 8.5 | 10.5 | 12.0 | 13.4 | 14.8 |
| 96-100 | 8.1 | 10.2 | 11.8 | 13.2 | 14.5 |
| 101-105 | 8.1 | 10.1 | 11.6 | 13.2 | 14.2 |
| 106-110 | 8.0 | 9.9 | 11.4 | 13.2 | 14.6 |
| 111-115 | 8.2 | 10.3 | 11.6 | 13.0 | 14.5 |
| 116-120 | 7.9 | 10.0 | 11.3 | 12.6 | 13.9 |
| 121-125 | 7.9 | 9.8 | 11.1 | 12.4 | 13.7 |
| 126-130 | 8.0 | 9.7 | 11.2 | 12.6 | 14.0 |
| 131-135 | 8.1 | 9.7 | 11.1 | 12.5 | 13.8 |
| 136-140 | 8.1 | 9.7 | 11.2 | 12.9 | 14.8 |
| 141-145 | 8.0 | 9.8 | 11.3 | 13.0 | 14.8 |
| 146-150 | 8.2 | 9.9 | 11.3 | 13.0 | 15.1 |
| 151-155 | 8.3 | 9.9 | 11.4 | 12.9 | 14.6 |
| 156-160 | 9.0 | 10.4 | 11.9 | 13.5 | 15.5 |
| 161-165 | 8.8 | 10.5 | 12.0 | 13.6 | 15.7 |
| 166-170 | 9.0 | 10.7 | 12.3 | 14.7 | 16.9 |
| 171-175 | 9.2 | 10.9 | 12.5 | 14.7 | 16.6 |
| 176-180 | 9.0 | 10.7 | 12.5 | 15.4 | 17.1 |
| 181-185 | 9.2 | 11.0 | 13.0 | 16.1 | 18.7 |
| 186-190 | 10.2 | 11.9 | 13.9 | 16.7 | 19.6 |
| 191-195 | 10.3 | 12.4 | 14.8 | 18.1 | 21.3 |
| 196-200 | 10.6 | 12.7 | 14.9 | 18.5 | 22.6 |
| 201-205 | 11.1 | 13.4 | 15.8 | 20.1 | 24.2 |
| 206-210 | 11.1 | 13.7 | 16.7 | 21.8 | 25.9 |
| 211-215 | 11.3 | 14.6 | 18.4 | 23.1 | 28.5 |
| 216-220 | 11.6 | 15.1 | 19.9 | 25.6 | 30.1 |
| 221-225 | 13.5 | 16.9 | 21.6 | 26.1 | 30.5 |

- `PROX_PCT` holds the 0, 10 and 20 columns. `PROX_DIST_MID` holds the midpoint of each row. A test
  compares both with this table.
- **Correction, 2026-12-23.** `PROX_PCT` had 18.7 for a 20 index at 176-180 yards, a repeat of the
  row below. The source prints 17.1. The fix raises the GIR tab's numbers near 180 yards for
  handicaps above 10. Charts 3, 4 and 5 stop at 150 yards and do not use that cell.
- The model interpolates 5 and 15 from the columns on either side. The result stays within 0.7
  points of the published 5 and 15 columns in every row.

## S2. PGA Tour proximity and GIR by 25-yard band

First logged in `docs/sources/003_Source_Log.md`, Anchor 7, retrieved 2026-08-16.

| Band | `TOUR_PROX_FT` | Source of the value used | Other figures in Anchor 7, not used |
|---|---|---|---|
| 100-125 yd | 20.0 ft | GOLFTEC, 2016 season, 20'0" | none |
| 125-150 yd | 23.67 ft | Mike Bury Golf, 23'8" | 23 ft (Golf Insider UK), 23 ft (The Left Rough) |
| 150-175 yd | 28.75 ft | Mike Bury Golf, 28'9" | "a shade under 30ft" (Golf Insider UK), 27 ft (The Left Rough), 27'6" (GOLFTEC, 2016) |
| 175-200 yd | 35.75 ft | Mike Bury Golf, 35'9" | none |

- Mike Bury Golf, "PGA Tour Averages: Proximity To Hole 50-200 Yards":
  https://mikebury.com/2023/10/22/pga-tour-averages-proximity-to-hole-50-200-yards/
  PGA Tour data through the 2022-23 season. The page returned 404 on 2026-12-23, so these three
  values rest on the August reading.
- GOLFTEC: https://scramble.golftec.com/blog/2016/10/golf-stats-pga-tour-approach-shots/
- **Rule: one table for the three longer bands.** It is the only source in the log that gives all
  three to the inch from one data pull.
- **Correction, 2026-12-23.** The first draft used 23.4 and 28.0 ft. No stated rule reproduces them
  from the figures above, so they are gone. The switch lowers tour GIR by 1.04 points at most and
  changes no percentage printed on charts 3, 4 or 5.

`TOUR_FAIRWAY_ROUGH_FT` is GOLFTEC's 2016 pair: 20'0" fairway and 30'3" rough at 100-125 yards, 27'6"
and 41'5" at 150-175. `TOUR_GIR` is 74.6 (GOLFTEC, 74.59%), 69.2 (between 69% from The Left Rough and
69.3% from Golf Insider UK) and 63.5 (between 63% from The Left Rough and 64% from Golf Insider UK).

## S3. Amateur results from the rough (checked, not used)

Mark Broadie (2008), "Assessing Golfer Performance Using Golfmetrics", Table 2, 100-150 yards.
https://www.columbia.edu/~mnb2/broadie/Assets/broadie_wscg_v_200804.pdf
Retrieved 2026-12-23. Also in `docs/sources/002_Source_Log.md`, Anchor D.

| Group (18-hole score) | Greens hit, fairway | Greens hit, rough | Median miss, fairway | Median miss, rough | Rough / fairway |
|---|---|---|---|---|---|
| Am1 (70-83) | 63% | 53% | 8.7% | 10.4% | 1.20 |
| Am2 (84-97) | 46% | 34% | 12.0% | 13.5% | 1.13 |
| Am3 (97-120) | 25% | 25% | 17.3% | 18.4% | 1.06 |

The model's own ratio at 125 yards in moderate rough is 1.27 (scratch), 1.26 (10), 1.29 (20) and
1.30 (30 handicap). The groups are score bands, not handicaps, and cover one distance band, so the
model keeps its assumption and the page says it likely runs high.

## S4. Amateur GIR figures the green size is fitted to

`docs/sources/003_Source_Log.md`, Anchor 1, retrieved 2026-08-13.

- `GIR50_DISTANCE_YD`: Arccos, 50% of greens from 165 yards (scratch), 147 (5), 129 (10), 110 (15), 92 (20).
  https://www.arccosgolf.com/blogs/community/from-this-distance-you-have-a-50-chance-of-hitting-the-green
- `GIR_10_AT_137`: Arccos, a 10 handicap hits 43% from 125-149 yards. Golf Monthly prints about 43% from
  Shot Scope data.
  https://eu.arccosgolf.com/blogs/community/top-3-approach-stats-to-know-about-your-golf-game

## S5. Shape of the pattern

GOLFTEC 7-iron fitting data at 0, 8 and 13 handicap, cited in `data.py`. The model takes only the
depth-to-width ratio from it. The scratch width is assumed.
