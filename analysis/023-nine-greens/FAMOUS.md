# Famous putts: what we checked

Built 2026-12-30 for [SPEC_2.md](SPEC_2.md), section 7. The list, the stories and the sources are in [greens/famous.py](greens/famous.py). Run `python3 greens/survey.py famous && python3 greens/build.py famous`. The nine files are not touched.

Nineteen putts on 13 courses. No report gives an exact spot for a ball or a hole, so every spot is ours, and the page says so.

## How a spot was chosen

1. Take the length, the slope, the side of the green and the break from reports.
2. Search the surveyed green for a ball and a hole that fit all of them, with the hole at least 8 feet from the edge.
3. The ball must lie where a ball can stop. At Stimp 10 it rolls off a slope of 7.8%. We allow 6.5%.
4. The putt that `solve()` finds at Stimp 10 must go in. All 19 do, in greens.py and in greens.js.
5. Look at the green from above with the slope in color, the outline, the ball, the hole and the roll. All 19 were looked at. The mapped outline sits on the edge of the green in each.

## Reported break against ours

"Ours" is how far to the side of the hole the solved putt starts, measured at the middle of the hole. L to R means it starts left. The spots were chosen at Stimp 10. The game has run at Stimp 9 since 2026-12-31, so its putts break less, and `placed` holds the Stimp 9 numbers. The page prints no break since 2027-01-02. Tour greens are faster than both, so a real putt on the same line breaks more than ours.

| Putt | Reports say | Ours at Stimp 10, where the spots were chosen | Ours at Stimp 9, as played |
|---|---|---|---|
| Spaun 2025, 64 ft | L to R, at least 5 ft, crest about halfway | L to R, 11.5 ft, crest at 50% | 10.4 ft |
| Woods 2008, 12 ft | an inch or two to the left, fast | 2 in to the left, 4 in downhill | 2 in |
| Nicklaus 1986, 18 ft | slight, to the left, downhill | 4 in to the left, 5 in downhill | 4 in |
| Leonard 1999, 45 ft | 4 to 5 ft by others that day, side not given | L to R, 4.8 ft, 30 in uphill | 4.4 ft |
| Rose 2012, 35 ft | downhill. One weak source says slight, L to R | L to R, 0.7 ft, 9 in downhill | 0.6 ft |
| Schauffele 2024, 6 ft | "relatively straight", a drift to the left | 2 in to the left | 2 in |
| Mickelson 2004, 18 ft | downhill, to the left at the end, no figure | 1.4 ft to the left, 5 in downhill | 1.2 ft |
| Scott 2013, 12 ft | L to R, at least two cups (8.5 in) | L to R, 9 in | 7.8 in |
| Kaymer 2012, 6 ft | uphill, inside the right edge | 1 in right of center, 1 in uphill | 1 in |
| Rahm 2021, 25 ft | L to R, about 6 ft | L to R, 6.2 ft | 5.1 ft |
| Vu 2023, 14 ft | right to left, into the left corner of the cup ([Irish Times](https://www.irishtimes.com/sport/golf/2023/04/24/lilia-vu-wins-first-major-title-at-chevron-championship)) | R to L, 9 in, 5 in downhill | 7 in |
| Pak 1998, 18 ft | straight and uphill ([Mail & Guardian](https://mg.co.za/news/south-africa/1998-08-14-leader-of-the-pak/)) | straight, 5 in uphill | straight |
| Morikawa, Lowry, Reed, Scheffler, Green, Kaymer 2010, Kupcho | nothing found | 1 in to 4.4 ft, `placed` says we chose | 1 in to 3.9 ft |

**Spaun.** The far left ball, the crest and the drop to the right side of the green all fit one shelf-to-shelf line. The first spot we built started 17.5 ft left, from a 9% slope where no ball would stop. A second search tried every spot with 64 ft, a climb, a crest in the middle and a lie under 6.5%: 1,105 putts. The least aim among them is 11.1 ft. We took 11.5 ft, with a flatter hole. Those figures are at Stimp 10. We did not run the search again at Stimp 9, so the page no longer says these spots need the least aim. Lines that start 9 to 10 ft left exist, but they climb almost all the way and have no crest near the middle. "At least 5 feet" is a floor, and another report calls it "heavily-breaking", so 11.5 does not go against them. Reports disagree on the slope: AOL says it climbed, one Substack says downhill. Ours rises 2 in, then drops 10.

## Does the survey show the green as played?

| Course, holes | Survey (catalog date) | What we found |
|---|---|---|
| Oakmont 18 | 2025-02 | Four months before the Open and after Gil Hanse's 2023 work, which grew the greens at the edges and kept the inside. The 2020 survey agrees within 5 cm. |
| Torrey Pines South 17, 18 | 2024-01 | The game's own files. Rees Jones worked on the course in 2019. We found no report that these two greens changed. |
| Augusta National 10, 17, 18 | 2019-04 | The club changes greens without saying so. We found no report of a rebuild of these three since the putts, and could not rule one out. The four rebuilt for 2025 are 1, 8, 15 and 16. |
| The Country Club 17 | 2013 data set | Hanse left this green alone in his first round of work (AP, 2012) and reworked greens before the 2022 U.S. Open. The 2021 survey differs, so we use the older one. The outline is the present one. |
| TPC Harding Park 16, Bethpage Black 18, TPC Scottsdale 18, Whistling Straits 18 | the game's own files | Surveyed within 3 years of the putt, but Whistling Straits 9 years after. We did not search for changes in between. |
| Medinah No. 3 17, 18 | 2017-07 | The 2010 work rebuilt 11 other greens. The full rebuild opened in 2024. So 2017 shows the greens of 2012. |
| Valhalla 18 | 2024-02 | Three months before. |
| Blackwolf Run, River 2 | 2019-05 | The 11th in 1998. The championship back nine is River 1 to 4 and 14 to 18, and the map's 375 yards match the 11th of 2012. We did not search for changes to the green since 1998. |
| Hazeltine 17, 18 | 2023-05 | The 17th was the 8th at the 2016 Ryder Cup. We did not search for changes between the putts and the survey. |
| Carlton Woods 18 | 2025-01 | The 2018 survey agrees within 5 cm, so the green of 2023 is the one shown. |

## Left out

- **Jon Rahm, 2020 BMW, Olympia Fields 18, 66 ft.** The break is real: about 18 ft, with a drop of about 5 ft, from back left to front right ([Illinois Golfer](http://www.illinoisgolfer.net/blog/2023/8/15/rahm-raring-to-go-at-olympia.html)). On the 2017 survey every back-left spot our search found at 66 ft lies on 6.7% or more, and that green ran at about 13 on the Stimpmeter. A ball could not have stopped there, so the picture would mislead.
- **Tiger Woods, 2001 Players, Sawgrass 17, 60 ft.** Contours were softened in 2007 and the green moved in 2016. The survey is from 2020. The left-then-right break is gone.
- **Tiger Woods, 2008 and 2009, Bay Hill 18.** All 18 greens were redone in 2009 and again in 2015.
- **Tiger Woods, 2000 PGA, Valhalla 18.** Schauffele's putt uses the same hole on the green he played.
- **Yuka Saso, 2021 U.S. Women's Open, Olympic Club 9.** The survey that answers is from April 2023, in the middle of the rebuild.
- **Payne Stewart, 1999, Pinehurst No. 2.** No 1 m survey.
- **Rory McIlroy, 2025 Masters.** The winning putt was about 3 ft. Too short for a mode with one putt a day.
- **Nick Taylor, 2023 Canadian Open, and European Solheim Cups.** Outside the USGS survey.
- **Lilia Vu and others, 2024 Solheim Cup.** The green is missing from the map.

## Where reports disagree on length

Nicklaus 11 to 18 ft (18 used), Lowry 6 or 7 (6), Reed 18 to 35 (20), Rose 35 to 50 (35), Pak 16 to 20 (18), Kaymer 2012 5 to 7 (6), Vu 10 to 15 (14, the one report that also gives the break), Green 4 to 5.5 (5), Kupcho 20 or 30 (20), Rahm 2021 20 to 25 (25), Mickelson 15 or 18 (18). Spaun's was 64 ft 5 in. We print and play 64.

## Calendar

`ninth` runs down the list from Spaun on 2026-12-31. `famous` starts half a turn later and never names a putt that is a `ninth` that day or in the next seven. Checked across the point where the 63 days start again: a putt returns as `ninth` after 12 days at the soonest and as `famous` after 8.

## After the fact check

2026-12-30. A second reader found reports that went against two of our breaks. Vu's putt broke to the right at 10 ft, and Pak's broke 1.8 ft. Both have new spots that match the reports. The reader also changed the text for Spaun, Rose, Reed, Pak, Vu and Lowry. Those words are in `greens/famous.py` now, because `famous.json` is built from it.
