# Tool 017 source log: putt start-line lab

Issue #137. All pages read 2026-12-22. One quote per source, under 15 words. "Derived" lines are my arithmetic, not a source claim.
Reading note: (full text) means I fetched the file or page with curl and read its text. (image) means I viewed a rendered PDF page. (chart) means I read a value off a figure. (summary) means web search returned a small-model summary.
Sign rule in this file: face "open" and "right" are for a right-handed player.

## Read this before modeling
- **Start direction follows the face.** Sources give face shares of 80 to 92% (S2 to S6). Karlsen and the SAM software use 83/17, both on Pelz's authority or without a stated test (S1, S5).
- **The 80/17/3 split is not the start-line weighting.** It ranks how much each factor adds to player-to-player consistency (S1). The weights in the sum are 0.83, 0.17 and 0.034 deg/mm.
- **One amateur SD study exists: face angle 0.75 deg at 1.22 m and 0.99 deg at 4 m, 31 golfers, handicap 18.7 +/- 10.4** (S10). It does not split by handicap.
- **One handicap slope exists, for +6 to 10:** start-direction SD (deg) = 0.027 x handicap + 0.54 (S1). Past 10 it is extrapolation.
- **These SDs measure different things.** S1 is relative to each putt's own aim. S8 to S11 are relative to the target, so aim error enters. Do not mix them without a label.
- **Impact point unit trap:** 0.034 deg per MILLIMETRE. One sentence in Karlsen prints "per cm", and a newsletter repeats the error (S1, S15).
- Capture speed, effective width, hole and ball: reuse 012 S6, 012 S8 and 015 S13 by reference.

## A. Face, path and impact point

**S1. Karlsen, Smith, Nilsson, "The stroke has only a minor influence on direction consistency in golf putting among elite players", J Sports Sci 26(3):243-250, 2008, DOI 10.1080/02640410701530902.** (full text, pages 246-247 as images; abstract from Europe PMC)
- URL: https://people.stfx.ca/smackenz/Publications/Karlsen2008The%20stroke%20has%20only%20a%20minor%20influence.pdf
- Abstract: https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=DOI:10.1080/02640410701530902&resultType=core&format=json
- Quote: "good enough to hole about 95% of all 4-m putts"
- 71 elite players, mean handicap **1.8** (SD 4.2), all under 10; 26 professionals. 1301 putts, **3 to 4 m**, flat fast greens, SAM PuttLab at 70 Hz.
- Coefficients used: face **0.83**, path **0.17** (both cited to Pelz 2000), impact point **0.034 deg/mm** (Nilsson and Karlsen, unpublished raw data).
- Table I, within-player SD (mean, between-player SD): face **0.60 deg** (0.22); path **1.04 deg** (0.38); impact point **2.72 mm** (0.78).
- Effective SD: face **0.50**, path **0.18**, impact **0.09 deg**. Importance **80 / 17 / 3%**.
- Start-direction SD: mean **0.59 deg** (SD 0.22); best player **0.28 deg**; top European Tour (handicap about +5.5) **0.39 deg** from the regression.
- Figure 3 regression: **y = 0.027x + 0.54** deg, x = handicap, plotted about +6 to 10, P < 0.001.
- SD is relative to where the player aimed the face at address. It leaves out aim and green reading.
- The 95% claim assumes all else is perfect. The paper sets it against about 17% holed on Tour (Pelz).
- Unit conflict inside the paper: the introduction prints 0.034 deg per mm; the methods print deg per cm. Table I (2.72 mm gives 0.09 deg) confirms **per mm**.
- The appendix example player gets 86 / 9 / 5%, so the split varies by player.

**S2. Marquardt, "The SAM PuttLab: Concept and PGA Tour Data", Annual Review of Golf Coaching 2007, pp. 101-120.** Maker's own data. (full text)
- URL: https://www.scienceandmotion.com/download/science/ARGC07_SAM_PuttLab_Concept_and_Tour_Data_2007.pdf
- Quote: "the contribution of face angle to resulting ball direction is 82%"
- **82% face, 18% path**, cited to Pelz 2000 as an assumption, not measured.
- 99 male Tour players (8 European Tour events, 1 PGA Tour event, 2003-2005), straight level **4 m**, **7 putts** each, ball speed target 1.5 m/s impact.

| Parameter | Group mean | Group SD | Individual SD |
|---|---|---|---|
| Face at address | 0.35 deg right | 1.56 deg | 0.67 deg |
| Face at impact | 0.30 deg open | 0.59 deg | 0.70 deg |
| Path at impact | 0.80 deg left | 2.24 deg | 0.83 deg |
| Face relative to path | 1.10 deg open | 2.76 deg | 0.70 deg |
| Horizontal impact spot | 1.56 mm toe | 3.5 mm | 2.1 mm |

- Relative to the calibrated target line. Some players calibrated to the right edge of the hole.
- Off-center hits can move direction; the paper gives no number.

**S3. Hurrion and MacKay, Quintic article, Golf International issue 111 (undated, cites 2011 season stats).** Vendor. (full text)
- URL: https://www.paulhurrion.com/wp-content/uploads/2019/09/GFI111_Inst.Putt_.pdf
- Quote: "92% of the ball's initial direction is determined by putter face angle"
- Face **92%**, path **8%**, "as much as 92-95%" for center strikes at **2 deg dynamic loft**, 1 deg rise. Putting robot, 360 + 540 + 1000 putts.
- Restates Pelz: **83%** face for a solid strike.
- Says irons and drivers run 70 to 85% face, rising as loft drops.
- Its table of largest start angle that still holes (angle / face angle at 92%): 3 ft 2.80/2.60; 4 ft 2.20/2.02; 5 ft 1.90/1.75; 6 ft 1.60/1.47; 7 ft 1.40/1.29; 8 ft 1.20/1.10; 9 ft 1.00/0.92; 10 ft 0.90/0.83; 12 ft 0.75/0.69 deg. No ball speed stated.

**S4. Trackman blog, "Trackman Performance Putting Evaluator".** Vendor, no method. (full text)
- URL: https://www.trackman.com/blog/performance-putting-the-evaluator
- Quote: "LD is influenced by 13% Club Path & 87% Face Angle"
- LD is launch direction. **87% face, 13% path.**
- Its "goal" LD consistency of +/- 0.5 (pro) and +/- 0.8 deg (amateur) is a coaching target, not data.

**S5. Science and Motion, SAM PuttLab Reports Manual, 2018.** (full text)
- URL: https://www.scienceandmotion.com/download/docs/PuttLabReportsManual2018.pdf
- Quote: "considering face to 83% and path direction to 17%"
- The software computes ball direction as **0.83 face + 0.17 path**.

**S6. MacKenzie and Henrikson, "Influence of Toe-Hang vs. Face-Balanced Putter Design", Proceedings 2018, 2, 244, DOI 10.3390/proceedings2060244.** (full text)
- URL: http://waddengolfacademy.com/putting/Influence_of_Toe-Hang_vs_Face-Balanced_Putter_Desi.pdf
- Quote: "responsible for at least 80% of the ball's starting direction"
- Cites its own 2011 paper (S10) for the 80%, which I did not find stated there.
- 33 golfers, handicap 10.3 (SD 4.2), 8 ft, 2.2 deg uphill. Group means: launch 0.36 / 0.18 deg right (toe-hang / face-balanced), face 0.69 / 0.04 open, path 0.35 / 0.30 left. No SDs.

**S7. Derived physics check of the face share (my arithmetic, inputs UNVERIFIED).**
- Model: normal ball speed factor `(1+e)/(1+m/M)`; sticking tangential factor `(2/7)/(1+(2/7)m/M)` (solid sphere). Path share = tangential / normal for small angles, start = face + share x (path - face).
- With m = 45.9 g, assumed putter head M = 350 g, assumed e = 0.78: path share **0.175**, face share **0.825**. e from 0.70 to 0.85 gives face 0.82 to 0.83.
- Ignores loft, gear effect and slip. It agrees with 83/17. No source for e or M read.

## B. Start-line and face-angle spread by skill

**S8. Science and Motion, "New SAM Tour Reference Data 2018".** (full text)
- URL: https://www.scienceandmotion.com/download/docs/NewTourdatasamplePL6.pdf
- Quote: "has improved from 0.70 in 2006 to 0.60 degrees in 2018"
- 150 Tour players. Face at address: mean 0.14 deg right, group SD 1.31, individual SD **0.60 deg** (between-player SD 0.25).
- Face at impact mean **0.27 deg** (2006: 0.30); path **0.43 deg left** (2006: 0.80).
- The 0.60 quoted is for face at ADDRESS. No 2018 face-at-impact SD printed.

**S9. Science and Motion, sample compare report, "Amateur HC-15" vs a +4 Tour player.** One player each, illustration. (full text, image of page 4)
- URL: https://www.scienceandmotion.com/download/docs/reports/CompareReport_with_Comments.pdf
- Quote: "Face at impact is rather neutral but shows a lack of consistency"
- Amateur face at impact, 7 putts (deg): -0.77, 0.20, -0.81, 0.87, 0.61, 1.26, 1.52. Tour, 6 putts: 0.41, -0.48, 0.04, -0.16, 0.80, 0.24.
- Derived sample SD: amateur **0.93 deg**, Tour **0.45 deg**. Amateur mean path 2.0 deg left.

**S10. MacKenzie, Foley, Adamczyk, "Visually focusing on the far versus the near target during the putting stroke", J Sports Sci 29(12):1243-1251, 2011, DOI 10.1080/02640414.2011.591418.** (full text, pages 6-7 as images) **Best amateur number.**
- URL: http://www.sashomackenzie.com/publications/MacKenzie%202011%20Visually%20focusing%20on%20the%20far%20versus%20the%20near%20target%20during%20the%20putting%20stroke.pdf
- Quote: "variability were significantly greater from 4 m"
- 31 golfers, handicap **18.7 +/- 10.4**. Flat straight putts, TOMI system. **5 putts** per cell.
- Face angle SD: **0.75 deg at 1.22 m, 0.99 deg at 4 m**.
- Impact spot SD: **3.6 mm** at 1.22 m, **4.6 mm** at 4 m.
- Path SD: about **1.3 to 1.4 deg** (chart read, Figure 7, UNVERIFIED), no distance effect.
- The text says an off-center hit of at least 11 mm is needed to miss a 4 m putt.
- Derived, independent errors at 4 m: `sqrt((0.83*0.99)^2 + (0.17*1.35)^2 + (0.034*4.6)^2)` = **0.87 deg**. An SD from 5 putts reads a few percent low.

**S11. "Comparative Study of Putting Kinematics of Three Female Golfer Skill Levels", Open Sports Sciences Journal 13:20 (2020), authors Wu et al. per S12.** (full text)
- URL: https://opensportssciencesjournal.com/VOLUME/13/PAGE/20/
- Quote: "The amateur group was college golf team golfers"
- 149 women, 3 m, level indoor turf stimp 10, 7 putts, SAM PuttLab. Mean +/- spread in deg (the methods word it "standard deviation errors to the mean"; I read it as SD, UNVERIFIED):

| | Tour pro (n=64) | National team (n=46) | College team (n=39) |
|---|---|---|---|
| Face at impact | 0.34 +/- 1.07 | 0.75 +/- 1.30 | 0.79 +/- 1.37 |
| Path | 0.23 +/- 1.84 | 1.21 +/- 2.20 | 1.69 +/- 2.79 |
| Horizontal spot mm | -1.70 +/- 3.71 | -2.30 +/- 4.11 | -2.74 +/- 4.13 |
| Holed % | 67.8 | 60.2 | 54.6 |

- Pooled spread, so it includes differences between players. Not comparable with S1 or S10. No handicaps given.

**S12. Systematic review, "Do Kinematic Study Assessments Improve Accuracy and Precision in Golf Putting?", DOI 10.5334/paah.159. SECONDHAND, do not use.** (full text)
- URL: https://paahjournal.com/articles/10.5334/paah.159
- Quote: "Elite golfers have a more accurate direction and face angle"
- Table 4 gives Land and Tenenbaum 2012 face angle at impact, 3.05 m: elite 0.50 +/- 0.42, amateur 0.76 +/- 0.88 deg. UNVERIFIED (original not read; mean or spread unclear).
- It labels S11's college golfers "Amateur (>20)", which S11 does not support.

**S13. Sim and Kim, Hum Mov Sci 29(6):932-946, 2010, DOI 10.1016/j.humov.2010.07.014.** Abstract alone. 5 experts, 5 novices. No face SD seen. UNVERIFIED for any number.
- URL: https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=DOI:10.1016/j.humov.2010.07.014&resultType=core&format=json
- Quote: "experts achieved higher accuracy with lower impact velocity than novices"

**Tour fit, by reference:** 015 S1 and 012 S13 (Broadie, total angle SD **1.46 deg**, includes read and aim). 015 S10 (my earlier fit to Arccos by handicap, 2.48 to 4.2 deg). 012 S11 (assumed 0.6 / 1.0 deg). These are not stroke SDs.

## C. Impact point

**S14. Coefficient: see S1.** **0.034 deg of start direction per mm** off the sweet spot, "an average putter", pendulum rig, 10 brands, unpublished raw data. The rig is described in Nilsson and Karlsen, J Sports Sci 24, 2006 (DOI 10.1080/02640410500131225); its abstract prints no coefficient.
- URL: https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=DOI:10.1080/02640410500131225&resultType=core&format=json
- Quote: "enables a precise recording of distance and direction deviation"
- Sign (toe pushes right, heel pulls left): **UNVERIFIED** (summary; S1 gives no sign).

**S15. Lou Stagner newsletter #81. WRONG UNIT, do not use.** (full text)
- URL: https://newsletter.loustagnergolf.com/p/off-center-hits-with-your-putter-does-it-really-matter
- Quote: "approximately 0.34 degrees for putts struck one centimeter" (page prints the degree sign)
- Ten times smaller than S1's Table I implies. It repeats the "per cm" slip.
- Also reports distance loss at 2 cm off center: blade and mallet 5.5%, winged 2%. UNVERIFIED (secondhand).

## D. Hole, capture and make-rate checks (by reference)

**S16. R&A, Rules of Golf definitions, "Hole".** (full text, read from the page's embedded data)
- URL: https://www.randa.org/en/rog/definitions
- Quote: "must be 4 1/4 inches (108 mm) in diameter"
- At least 4 in (101.6 mm) deep. This upgrades 012 S9 and 015 S13 from SECONDHAND to primary.

**S17. Capture and ball, reuse.** 012 S6: center-hit capture 1.63 m/s, `vc(delta) = 1.63 (1 - (delta/RH)^2)`, effective width `2 RH sqrt(1 - v/1.63)`. 012 S8: ball at least 42.67 mm.
- Derived start-angle tolerance, center of hole, full width (dying putt): `atan(0.054/d)`: 3.09 deg at 1 m, 1.55 at 2 m, 1.03 at 3 m, **0.77 at 4 m**. Faster putts narrow it.

**S18. Make rates, check values, reuse.** 015 S2 (Tour 2026 bands), 015 S1 (Tour model), 015 S6 and S7 (Arccos by handicap). All mix read, aim, speed and surface. A start-line-alone make chance must read HIGHER than these.
- S1's own check: 0.39 deg SD holes about 95% from 4 m on start line alone, against about 17% on Tour.

## Checks and conflicts
1. Face share: 80% (S6, a floor), 82 (S2), 83 (S1 input, S5, Pelz via S3), 85 (GolfWorks, vendor, https://www.golfworks.com/putter-face-angle-vs-path/, no method), 87 (S4), 92 to 95 (S3 robot, 2 deg loft). Suggest 0.83 as the default, with the range shown.
2. Pelz attribution: S2 says 82/18, S1 and S3 say 83/17. I did not read Pelz.
3. S1's "80/17/3" is a relative importance result. S1's own inputs are 0.83 and 0.17.
4. Impact coefficient: 0.034 per mm (S1 table) vs per cm (S1 methods, S15). Per mm is right.
5. S1's coefficient gives 0.37 deg at 11 mm, under half the 0.77 deg tolerance at 4 m. S10's "11 mm misses a 4 m putt" does not follow from it. S10 may include distance loss or a different coefficient (MacKenzie and Evans 2010, unread).
6. Path SD effect: 0.17 x path SD stays near 0.18 to 0.23 deg in S1 and S10, against 0.50 to 0.82 deg for face.
7. S2 multiplies group and individual SDs by the weights and concludes face consistency matters about 3.8 times more than path.
8. Tour face SD: 0.60 (S1, relative to aim, elite amateurs included), 0.70 (S2), 0.45 (S9, one player). Amateur: 0.93 (S9, one player), 0.99 (S10 at 4 m).
9. Geometry check on S3: 3 ft tolerance 2.80 deg implies half width 1.76 in; the dying-putt value is 2.125 in (3.38 deg). S3 states no speed.
10. S1 Figure 3 at handicap 10 gives 0.81 deg; S10 derived gives 0.87 deg at mean 18.7. The slope would give 1.04 deg at 18.7. Different methods, so treat past 10 as MODELED.

## What is missing
- **No face-angle or start-line SD by handicap band above 10.** S10 (one mixed group) and S9 (one player) are the amateur data. Any 15, 20 or 25 handicap SD is MODELED.
- No amateur start direction measured from the ball over many putts. S6 gives group means, no SD.
- Pelz, Dave Pelz's Putting Bible (2000), unread: the origin of 82 or 83%.
- No peer-reviewed measurement of the face-to-path ratio across loft and speed that I could read.
- Impact coefficient rests on unpublished raw data, one "average putter", no sign, no MOI split.
- No distance-dependence model for stroke SD beyond S10's two distances.
- Aim error and green reading fall outside the tool. S2 (face at address SD 0.67 individual, 1.56 group) is the Tour aim figure; no amateur aim SD by handicap read.
- Leads not fit for use: Hagura and others, PLOS ONE 2024, DOI 10.1371/journal.pone.0314820 (handicap about 15, breaking putts, launch spread in figures); Frontiers 2026, DOI 10.3389/fbioe.2026.1975815 (handicap 9 or under, impact face SD in a figure).
- HTTP 403: Quintic site copy of S3 (author's copy worked), GolfWRX face angle article, PAAH proof PDF (article page worked), USF repository study (handicap 0-10). HTTP 404: one guessed address for S10.

## Pages holding instructions
None seen. Pages carried sale, subscription and poll text.
