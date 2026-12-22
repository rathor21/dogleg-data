# Tool 018 source log: uphill and downhill yardage

Issue #138. All pages read 2026-12-22. One quote per source, under 15 words. "Derived" lines are my arithmetic or model runs, not a source claim.
Reading note: (full text) means I fetched the file or page and read its text. (image) means I viewed a rendered page or picture. (chart) means a value read off a figure. (summary) means a web search returned a small-model summary.

## Read this before modeling
- **Two TrackMan datasets.** The 2019/2020 PDFs (S3, S4) match issue #138. TrackMan's 2023 tables (S1, S2) replace them: PGA 7 iron goes from 50 deg, 32 yd, 172 yd to 51 deg, 34 yd, 176 yd. The repo's 004 model already uses 2023 and bars the older rows. Use S1 and S2.
- **The S3/S4 PDF text layer is wrong to read.** It holds stacked PGA and LPGA values and a metres page. Read the rendered page.
- **Land angle and carry are measured at launch height (S5).** At a raised or lowered target the ball's descent angle differs. Do not apply the published angle as a constant slope for large height changes. End the modeled trajectory at the target height.
- **The repo model misses some published rows (S17).** Raw `flight.simulate` lands the PGA PW 12 yd short and the 7 iron 8 yd short of TrackMan, and LPGA irons about 1 to 2 deg flat (PW 46 against 48). Show the change in carry against the model's own flat carry, not the model's absolute carry.
- **Rangefinder "play-as" numbers are not one formula.** Bushnell (S7) works from percent grade, Leupold (S9) from degrees and adds temperature and altitude, Nikon (S8) adds the full height to horizontal distance. Their worked examples give 0.83, 0.89 and about 1.0 yd per yd of rise (derived, and the three measure it against different base distances). None publishes its equation.
- **State which distance the user enters.** Line-of-sight, horizontal and play-as distances differ. Nikon's example: 150 line-of-sight, 146.4 horizontal, 179.8 adjusted.
- **No measured validation was found.** No published test of carry to a raised or lowered green turned up (G1). The tool is a model result and should say so.
- **Above the apex there is no answer.** A target higher than the peak height cannot be reached on the way down. The port must handle that case.
- **Rules.** Measuring elevation change is not allowed under Rule 4.3a(1) by default (S11). The tool is for planning and practice; a player must not use a slope or plays-like figure during a round unless the Rules permit it.

## A. Ball flight data

- **S1** TrackMan PGA Tour averages, 2023. Max height (yd) / land angle (deg) / carry (yd): Driver 35/39/282; 3W 32/44/249; 5W 33/48/236; Hybrid 31/49/231; 3i 30/48/218; 4i 31/49/209; 5i 33/50/199; 6i 32/50/188; 7i 34/51/176; 8i 33/51/164; 9i 32/52/152; PW 32/52/142.
  Page dated 2024-05-02: https://www.trackman.com/blog/golf/introducing-updated-tour-averages (full text). Table: https://a.storyblok.com/f/117513/1920x883/6aefae601d/pga_tour-averages_trackman_blog.jpg (image).
  Quote: "players are now hitting further, with greater ball speed and less spin rate."
  This answers issue #138's open question: yes, the update changes the values.
- **S2** TrackMan LPGA Tour averages, 2023. Max height / land angle / carry: Driver 26/36/223; 3W 25/38/200; 5W 25/43/189; Hybrid 25/45/178; 4i 25/43/175; 5i 25/45/166; 6i 25/46/155; 7i 26/47/143; 8i 27/47/133; 9i 27/48/123; PW 27/48/111.
  Same page; table: https://a.storyblok.com/f/117513/1920x883/9617e89ecd/lpga_tour-averages_trackman_blog.jpg (image).
  Quote: "Female data is captured across 30+ different events and 150+ different players."
  A release newer than 2023: none found, UNVERIFIED that none exists.
- **S3** (superseded) TrackMan PGA Tour averages, PDF created 2020-07-16. Land angle / max height / carry: Driver 38/32/275; 5i 49/31/194; 7i 50/32/172; 9i 51/30/148; PW 52/29/136. Confirms issue #138's figures.
  https://support.trackmangolf.com/hc/en-us/article_attachments/7349802113051 (image, page 2).
  Quote: "PGA TOUR AVERAGES YARDS"
- **S4** (superseded) TrackMan LPGA averages, PDF created 2020-07-16. Driver 37/25/218; 7i 47/26/141; PW 48/23/107. Confirms issue #138's figures.
  https://support.trackmangolf.com/hc/en-us/article_attachments/7349801987483 (image, page 2).
  Quote: "LPGA TOUR AVERAGES YARDS"
- **S5** TrackMan definition of carry: distance to where the ball crosses the launch elevation again.
  https://www.trackman.com/blog/the-ultimate-guide-to-understanding-trackman (full text).
  Quote: "crosses a point that has the same elevation."
  Same page on landing angle: "the angle at which the ball hits the ground."
- **S6** Amateur data. TrackMan Combine average launch angle, driver, male: 11.2 deg (scratch and 5 handicap), 11.9 deg (10 handicap). The page gives no land angle, height or carry.
  https://www.trackman.com/blog/launch-angle (full text).
  Quote: "Launch Angle is a primary component to determining the height and distance"
  Amateur land angle and peak height by club: **UNVERIFIED, not found** (G2).

## B. What rangefinder and GPS makers publish

- **S7** Bushnell Tour V6 Shift manual. Worked example: 160 yd with +6 percent slope plays as 168 yd. The output uses line-of-sight range, inclinometer slope, and unpublished formulas on "average club use and ball trajectories". The Tour V7 Shift manual carries the same example.
  https://www.bushnellgolf.com/content/product/Laser%20Rangfinders/Tour-V6-Tour-V6-Shift/TourV6_TourV6Shift_Manual_12L-0323.pdf (full text and image, page 5);
  https://www.bushnellgolf.com/content/product/Laser%20Rangfinders/Tour-v7-shift/TourV7Shift-Manual-0126.pdf (full text).
  Quote: "internal algorithmic formulas dealing with average club use and ball trajectories."
  Derived: rise = 160 x sin(atan 0.06) = 9.6 yd, +8 yd, so 0.83 yd per yd of rise.
- **S8** Nikon COOLSHOT 2026 catalogue. "Slope adjusted distance (Horizontal distance ± Height)". Example: actual 150 yd, horizontal 146.4 yd, height 33.4 yd, adjusted 179.8 yd.
  https://imaging.nikon.com/sport-optics/lineup/dl/catalogue/COOLSHOT_2026_EN.pdf (image, page 3).
  Quote: "Slope adjusted distance (Horizontal distance ± Height)"
  Derived: +29.8 yd over line of sight for 33.4 yd of rise. The example's numbers do not form a right triangle with a 150 yd hypotenuse to better than 0.2 yd (sqrt(146.4^2 + 33.4^2) = 150.2).
- **S9** Leupold GX-5i3 manual. TGR uses line-of-sight distance, incline, temperature and altitude. Example: 150 yd to the pin with the green 6 deg above the ball plays as 164 yd.
  https://www.leupold.com/media/manuals/gx-5i3-manual.pdf (full text).
  Quote: "you should play the shot as if it were 164 yards."
  Derived, taking 150 as line of sight: rise = 15.7 yd, +14 yd, 0.89 yd per yd. The manual's wording is "falls 6 degrees above your ball".
- **S10** Garmin PlaysLike. Approach G82 manual: factors in elevation, wind and air density. Approach Z82 and S60 help pages: elevation. No equation or yardage ratio published.
  https://static.garmin.com/pumac/approachg82_OM_EN-SG.pdf (full text);
  https://www8.garmin.com/manuals-apac/webhelp/approachz82/EN-SG/GUID-54B18082-F0CA-4D7E-9611-37DCD370E8F2-9858.html (full text).
  Quote: "accounts for elevation changes on the course, wind speed, wind direction,"

## C. Rules of Golf

- **S11** Rule 4.3a(1), distance and directional information: distance from a measuring device is allowed; "Measuring elevation changes" is listed as not allowed, as is club selection advice from a device.
  R&A: https://www.randa.org/en/rog/the-rules-of-golf/rule-4 (full text).
  Quote: "Measuring elevation changes,"
- **S12** USGA device guide, "effective 2023": prohibited outputs include slope-based and plays-like distance. A device with the function may be used if the function is not accessed. First breach: loss of hole or two strokes; second: disqualification.
  https://rulesworkshops.usga.org/content/dam/usga/pdf/2025/2023%20Update%20USGA-DMD.pdf (full text).
  Quote: "Displays of effective playing distances (e.g., slope-based and other plays-like"
- **S13** Model Local Rule G-5 lets a Committee ban all electronic distance-measuring devices. It is not a slope permission. No Model Local Rule permitting slope was checked: UNVERIFIED.
  https://www.randa.org/en/rog/committee-procedures/8 (full text).
  Quote: "a player must not obtain distance information by using an electronic distance-measuring device."

## D. Measured tests and research

- **S14** Suzuki et al., Open Sports Sciences Journal 14, 2021, DOI 10.2174/1875399X02114010137. TrackMan tee shots by 42 pros and 25 amateurs toward fairways at +5 and -5 deg. It studies swing adaptation on a flat tee. It does not measure carry to a raised green and cannot validate this tool.
  https://opensportssciencesjournal.com/VOLUME/14/PAGE/137/FULLTEXT/ (full text, abstract and introduction).
  Quote: "The tee shot area was the only flat ground surface"
- **G1** Published measured test of carry to a raised or lowered green (launch monitor study or peer-reviewed paper): **UNVERIFIED, none found** in web searches. Search coverage was small, so this is not proof none exists.
- **G2** Amateur land angle and peak height by club or handicap: **UNVERIFIED, none found**.
  - USGA "Launch conditions of male and female golfers of different skill levels" (R22-01) returned HTTP 403; unread. https://usga.org/content/dam/usga/pdf/Equipment/R22-01%20Launch%20conditions%20of%20male%20and%20female%20golfers%20of%20different%20skill%20levels.pdf
  - TrackMan Japan's 2014 amateur page (driver land angle 34.8 deg per the 004 log, itself a summary) now redirects to a blog index. UNVERIFIED.
  - Shot Scope: no page with peak height or descent angle by handicap found (summary).

## E. Rules of thumb (not for the model)

- **S15** "1 yd per yd of rise", "1 yd per 3 ft" (the same ratio) and "one club per 10 to 30 ft" come from forums, blogs and a patent, seen in search summaries or in issue #138. **UNVERIFIED**, no primary test.
  Example: https://forum.practical-golf.com/t/severe-uphill-approach-shots/1220 (summary; reports a ratio that changes with shot height, 0.6 to 1.8).
  Quote: none, page not read.

## F. Repo model (004)

- **S16** Anchors and fit: `analysis/004-ball-flight-laws/data.py` (TrackMan 2023 rows; the PGA rows match S1, and the LPGA rows used in S17 match S2), `flight.py`, `docs/sources/004_Source_Log.md`. `simulate()` stops at z = 0 by linear interpolation; the tool needs that stop at z = target height on the descending side.
  (full text). Quote: "if s_new[2] < 0.0"
- **S17** Derived, Python run of `flight.simulate` with each published ball speed, launch and spin, spin axis 0, standard air. Columns: model carry / height / land angle, then published, then model carry change for a target 10 yd higher.

| Club | Model carry/ht/angle | Published | Carry change, +10 yd |
|---|---|---|---|
| PGA Driver | 283.7/35.2/39.5 | 282/35/39 | -13.2 |
| PGA 5i | 199.3/32.4/44.8 | 199/33/50 | -10.8 |
| PGA 7i | 168.4/35.1/48.6 | 176/34/51 | -9.3 |
| PGA 9i | 144.5/33.1/49.5 | 152/32/52 | -9.1 |
| PGA PW | 130.3/31.8/50.0 | 142/32/52 | -9.0 |
| LPGA Driver | 226.9/26.5/35.5 | 223/26/36 | -15.8 |
| LPGA 7i | 142.8/27.2/45.5 | 143/26/47 | -10.7 |
| LPGA PW | 107.1/23.1/46.2 | 111/27/48 | -10.7 |

  So the model says the answer differs by club: a 10 yd rise costs 9 to 16 yd of carry. PGA 5i land angle is 5 deg flat in the model, which inflates its figure. The 004 log records the fit's known misses.
