# 023 build notes

- 2026-12-29, spec, first draft. Researcher (Sonnet) wrote S1 to S36. No fetched page held instructions aimed at an AI. It favored a quiz on golf odds; the conductor kept the putting game and took its two warnings: no handicap from one round, and no thumb over the line.
- 2026-12-29, spec, second draft. Sunny asked for real greens, both maps and the QB Dimes loop. The conductor wrote QB_DIMES.md and S37 to S39.
- A throwaway prototype put nine putts on the front nine of Bethpage Black with real heights. Lessons for the build:
  - Fairways can be OpenStreetMap relations. Reading ways alone left holes 1, 8 and 9 bare.
  - Skip patches of ground that face away from the camera, or a hump shows the far side through it.
  - Hole 8's outline runs onto the bank of the pond, so its edge reads 15%. The edge rules matter there.
  - Sand behind a hump needs a depth check. The prototype draws it over the hump on hole 2.
  - The nine as plain JSON is 730 KB. Heights stored as steps and packed come to about 120 KB.
- 2026-12-29, spec, third draft, after Sunny played the prototype. "Everything goes short" and "the momentum just stops" had three causes, none in the roll itself, which matched v² / 2a:
  - The dot marked where the ball stops dead, so a putt aimed at the hole arrived with nothing left. It now carries a foot past.
  - The roll played 1.35 times too fast, and the zoom grew as the ball slowed, which hid the slowing.
  - The ball moved in steps of 1/50 s with no blending between them.
- A shape cut where it passes behind the camera must follow the ground along the cut. A straight cut through a dip hid the whole green in the cup view.
- 2026-12-29, spec, five additions from issue #206 (a 2K25 tutorial, S41): numbers on the dot, green speed, 3-foot squares, a counting lesson, pace and aim graded apart. Lessons for the build:
  - The count was fitted on 583 random putts across Bethpage Black's 18 greens, placed by the rules in "The putts", at Stimp 10 and the solver's pace. Counting exact sideways slope at 1.5 inches a point holds 66 of 100 inside 14 feet. Counting by eye (whole, half, nothing) holds 73 from 4 to 8 feet and 54 from 8 to 14.
  - It works because a rolling ball loses speed at a steady rate, so each square of slope moves it about the same amount. The last square or two count for less.
  - One arrow of growing size could not be counted. One arrow for each 1% can.
  - A mode change must cancel a roll in progress, or the old putt finishes in the new round.
  - With reduced motion on, redraw on every pull. The prototype drew once and never showed the line.
- 2026-12-29, spec: Sunny renamed the game from Nine Putts to Nine Greens, asked for the database behind "You vs. everyone", and asked for a new nine each day from one course or a mix. The score service is its own Worker because the site's build token lists no D1 permission (S42), so a database on the site's Worker could break the site's deploy.
- The prototype is not in the repo.
- This one runs in a cloud session Sunny started, on branch `claude/pensive-thompson-qis4b8`.

## Build, attempt 1

- 2026-12-29. The conductor session wrote `greens.py`, `site/nine-greens/greens.js` and the course script; a builder wrote `workers/scores/`.
- Nine courses qualify, the number the contract needs, with none to spare. Tried and dropped, with reasons, in `greens/courses.py`: Chambers Bay, George Wright, Presidio, Rancho Park (no fair putt on some greens), the Irish course at Whistling Straits (file over 150 KB), Bethpage Red (no survey answer), Harbour Town (greens rebuilt in 2025, after the survey). No rule was loosened.
- Pinehurst No. 2, Pebble Beach, TPC Sawgrass, Erin Hills and Bandon Dunes have no 1 m survey in the USGS catalog. Pasatiempo and Bay Hill were left out by hand: the first rebuilt its greens after the survey, the second sells tee times to its guests.
- The USGS catalog lists some surveys its image service hands out as an empty picture (Cog Hill, 2022). The script takes the newest one that answers and keeps its name and date.
- Looking at drawings of every green caught two faults no test did. A canal cut at the edge of the download closed into a lake over all of Cog Hill, and the fix then removed Lake Michigan from Whistling Straits.
- Ground more than 3 m off the green is stored to a centimeter, and sand under 100 square meters more than 60 m from the green is dropped from the map. That took the largest file from 246 KB to 128 KB.
- A survey is older than the course in places. The page must say a green may have changed since it was flown.
- 2026-12-29, Sunny changed the result during the build: the game asks for no handicap and names the level the round was putted at. `h=`, `verdict` and the running comparison go. The scale and the 900 simulated rounds behind it are in the spec, "The level". The evaluator amends the contract.
- 2026-12-29, page: a builder made the page, the export and the parity check. The conductor played it at four sizes and fixed four things: a long course name hid the flag on a Saturday mix, the levels table ran off a phone, "30-plus" broke across lines, and a focus ring framed the result.
- A putt counts at release (contract, decision 15). `book()` in `play.js` writes down the stroke and where the ball will finish before it rolls, so a reload or a mode change cannot dodge a bad putt.
- Every ground patch is painted solid from far to near, so a hump hides what is behind it. Skipping patches that face away, the prototype's way, left saw-toothed crests.
- Rolls run near 47 frames a second at phone size with the processor slowed 4 times, in headless Chromium. No real phone has run this build.
- 2026-12-29, attempt 1 complete. `check.mjs nine-greens --queue` exit 0: 307 tests, parity, 26 page states, the post queue. `measure.mjs --gate` exit 0 on both pages.
