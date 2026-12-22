# Tool 012 source log: putting speed lab

Issue #98. All pages read 2026-12-21. One quote per source document, under 15 words; later entries from the same document point back to it. "Derived" lines are my arithmetic. PDFs read with pdftotext.

## Read this before modeling
- **Hold condition: MET.** Penner 2002 (S1) is a peer-reviewed paper that gives level-green deceleration as a function of Stimpmeter roll distance, through an exit speed of 1.83 m/s and constant deceleration: `a = 1.83^2 / (2 * S_m)` (S4).
- **The 1.83 m/s is calculated, not measured.** Penner takes it from Holmes 1986. Grober (S2) says no published direct measurement exists as far as that author knows. Label the tool MODELED.
- **Exit speed errors get squared.** Derived: 6.4 ft/s in place of 6.0 ft/s raises deceleration by 14%.
- **Do not use the 95.5 in/s in the USGA Green Section Record (S3).** That derivation leaves out the ball's rotation and uses the full 36 in bar as the ramp length. Its friction values run about 75% above Penner's.
- **Slope term is (5/7) g sin(phi), not g sin(phi)**, for a rolling solid sphere (S1, S2). Issue text and pop sources may say g sin(theta).
- **Penner's rho_g is not the rolling resistance coefficient.** Level deceleration = (5/7) rho_g g. So the effective coefficient `a/g` = (5/7) rho_g.
- **Skid friction is a different quantity.** Values near 0.3 or higher quoted for ball on turf (S5) apply to sliding. Do not use them for roll.
- **1.63 m/s is a model result for a center hit on a level green, flagstick out.** Free fall alone gives 1.31 m/s (S6). It is speed at the hole, not launch speed.
- **"17 inches" is a vendor claim with no published data I could read** (S10). Another model puts the optimum elsewhere, and it moves with slope and skill (S11).
- **Downhill putts can fail to stop.** When `rho_g < tan(slope)` the ball keeps rolling (S1 eq. 18). The tool needs that state.
- The model ignores skid and hop at launch, grain, and speed-dependent drag (S1).

## A. Stimpmeter and deceleration

**S1. A. R. Penner, "The physics of putting", Can. J. Phys. 80:83-96 (2002), DOI 10.1139/p01-137.** Author's own copy.
- Exit speed: **1.83 m/s**, credited to B. W. Holmes, Phys. Teach. 24(7):401 (1986). I did not read Holmes 1986.
- Roll distance: very fast green about 12 ft (3.66 m), very slow about 4 ft (1.22 m).
- Level green: `a = -(5/7) rho_g g` (eq. 5), ball a uniform solid sphere, `0.065 < rho_g < 0.196`, average 0.131 (eq. 6). The paper ties these to stimp distance.
- Constant deceleration is an assumption. Penner cites Hubbard and Alaways for a 10% variation over a 14 ft putt.
- Straight uphill or downhill (eq. 36): `a = -(5/7) g (rho_g cos(phi) + sin(phi))`, phi positive uphill. Speed at a hole y away (eq. 37): `vf = sqrt(v0^2 - (10/7)(rho_g cos(phi) + sin(phi)) g y)`.
- Downhill ball does not stop when `rho_g < tan|phi|` (eq. 18): 7.5 deg at rho_g 0.131, 3.7 deg at 0.065.
- Example, 10 ft putt, rho_g 0.131: launch 2.37 m/s level, 3.05 m/s up 5 deg, 1.36 m/s down 5 deg to stop at the hole.
- URL: http://www.raypenner.com/golf-putting.pdf (https failed on a self-signed certificate; read over plain http). Publisher page returned 403. Read 2026-12-21.
- Quote: "initial speed of a golf ball when it leaves the end"

**S2. R. D. Grober, "The Geometry of Putting on a Planar Surface", arXiv:1106.1698 (preprint, not peer reviewed as far as I know).**
- Stimp distance d_s (ft) is the level-green roll from the device. Drag assumed constant: `a = v_s^2 / (2 d_s)`.
- Uses **v_s = 6.0 ft/s (1.83 m/s)** from Holmes; says the true value is likely a bit smaller (no allowance for impact on exit or dimples).
- Device as described: V-groove, 30 in, held at 20 deg.
- Rejects 6.5 ft/s (R. Templeton, Vector Putting) as too large.
- Slope along the surface: (5/7) m g sin(theta) with no drag. Grade is tan(theta). For planar greens, trajectories depend on the product stimp x grade.
- Calculations aim for a speed that would roll 18 in past the hole (a convention, no data).
- URL: https://arxiv.org/pdf/1106.1698. Read 2026-12-21.
- Quote: "this is also a calculation unsubstantiated by measurement"

**S3. A. P. Weber, "Green Speed Physics", USGA Green Section Record, March/April 1997, pp. 12-15.** Governing body magazine, member author. **Its exit speed is flawed (see above).**
- States **95.5 in/s** (7.96 ft/s), from a 36 in bar at 20.5 deg with no rotational energy.
- Coefficient of friction f by stimp S: 5 ft 0.197; 6 ft 0.164; 8.5 ft 0.116; 11 ft 0.089; 12.5 ft 0.079 (`f = 0.983 / S`). The article ties f to stimp.
- Slow about 6 ft, fast about 12 ft.
- Gives Brede's slope correction for stimp readings: `2 * up * down / (up + down)` (USGA GSR, Nov/Dec 1990).
- Derived: applying the 5/7 rolling factor turns 95.5 into 80.7 in/s (6.7 ft/s), still above S1 because of the ramp length.
- URL: https://gsrpdf.lib.msu.edu/?file=%2F1990s%2F1997%2F970312.pdf. Read 2026-12-21.
- Quote: "The coefficient of friction between a golf ball and the putting green"

**S4. Derived table (my arithmetic from S1).** `S_m = 0.3048 * S`, `a = 1.83^2 / (2 S_m)`, g = 9.81.

| Stimp (ft) | a (m/s^2) | a (ft/s^2) | rho_g | Critical downhill slope (deg) |
|---|---|---|---|---|
| 7 | 0.785 | 2.57 | 0.112 | 6.4 |
| 8 | 0.687 | 2.25 | 0.098 | 5.6 |
| 9 | 0.610 | 2.00 | 0.087 | 5.0 |
| 10 | 0.549 | 1.80 | 0.078 | 4.5 |
| 11 | 0.499 | 1.64 | 0.071 | 4.1 |
| 12 | 0.458 | 1.50 | 0.065 | 3.7 |
| 13 | 0.423 | 1.39 | 0.060 | 3.5 |

- Launch speed to reach distance d and roll r past it on level: `v0 = sqrt(2 a (d + r))`. Speed at the hole: `sqrt(2 a r)`.
- Roll past at which a center hit reaches the 1.63 m/s limit: stimp 8, 6.3 ft; 10, 7.9 ft; 12, 9.5 ft.
- Stimp 10, 17 in (0.432 m) past: 0.69 m/s at the hole.
- Slope in percent grade: phi = atan(grade / 100).

**S5. Sliding friction, as restated by Hogan and Antali (document in S7).** Drane et al. about 0.3 (artificial turf); Griffiths et al. 0.11 to 0.40; Hubbard and Smith about 0.7. The same section says Drane found skid and hop at the start of a putt and pure rolling nearer the hole. The paper gives no rolling resistance value and no stimp link.

## B. Capture

**S6. Capture speed and off-center entry (Penner, document in S1), restating B. W. Holmes, Am. J. Phys. 59:129 (1991).**
- Ball radius 2.135 cm, hole radius 5.40 cm.
- Free fall, center hit: `vf < 1.31 m/s` (eq. 21b).
- Free fall at offset delta (eq. 22): `vf < (sqrt(RH^2 - delta^2) + sqrt((RH - R)^2 - delta^2)) * sqrt(g / (2R))`, delta below RH - R.
- All capture modes (Holmes computer model, with experiments): **1.63 m/s** at delta = 0, falling to 0 at delta = RH (Fig. 7).
- Penner's fit (eq. 23): `vc(delta) = 1.63 * (1 - (delta / RH)^2)` m/s.
- Slope correction (eq. 30, 31; Penner's approximation, small slopes): uphill/downhill `vc * (1 - cos(beta_f) sin(phi))^-0.5`, cross slope `vc * (1 + sin(beta_f) sin(theta))^-0.5`. At 5 deg, center hit: 1.71 m/s uphill, 1.56 m/s downhill.
- Derived effective hole width: `2 * RH * sqrt(1 - v / 1.63)`. At RH 5.40 cm: v = 0, 10.8 cm; 0.5, 9.0 cm; 1.0, 6.7 cm; 1.5, 3.1 cm.

**S7. Hogan and Antali, "Mechanics of the golf lip out", R. Soc. Open Sci. 12:250907 (2025), DOI 10.1098/rsos.250907, CC BY.**
- Restates Holmes 1991: **1.626 m/s** or less to be captured. States theory agreed with experiment.
- Model values: ball radius 0.021 m, hole radius 0.054 m, depth 0.102 m, mass 0.046 kg.
- Lip out types: rim and hole. Penner and others modified the Holmes limit.
- URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC12585879/. Read 2026-12-21.
- Quote: "a golf ball must travel at 1.626 m s−1 or less"

## C. Ball and hole

**S8. R&A Equipment Rules, Part 4.** Ball diameter at least **1.680 in (42.67 mm)**; weight at most **1.620 oz (45.93 g)**.
- URL: https://www.randa.org/roe/the-rules-of-equipment/part-4-conformance-of-balls. Read 2026-12-21.
- Quote: "must not be less than 1.680 inches (42.67 mm)"

**S9. Hole size, Rules of Golf definition, as quoted in Appendix A of S7 (SECONDHAND).** **4 1/4 in (108 mm)** diameter, at least **4 in (101.6 mm)** deep; a lining sits at least 1 in below the surface. The R&A definitions page (https://www.randa.org/rog/definitions) listed "Hole" without its text; the USGA page returned 403.

## D. Roll past the hole

**S10. Pelz Golf, tribute timeline (the maker's own claim).** Dated 1991: **17 in past the hole** is the optimum speed for rolling putts. The page shows no data, green speed, slope or distance range. I did not read Dave Pelz's Putting Bible (2000).
- URL: https://pelzgolf.com/tribute/. Read 2026-12-21.
- Quote: "“17-inches past hole” is optimum speed for rolling putts"

**S11. Martin Hyvärinen, "Optimal putting speed" (MODEL OUTPUT, self-published, author's own app; 2025-07-29, updated 2026-01-19).**
- 3 m putt, stimp 10, 2% slope: optimum **0.5 m past** the hole center. 1 m: 0.8 m; 4 m: 0.5 m.
- "High handicapper": about 0.4 to 0.5 m for most putts.
- Assumed errors (SD), elite / high handicap: start line 0.6 / 1.0 deg, speed 6% / 10%.
- URL: https://mhgolf.se/optimal-putting-speed/. Read 2026-12-21.
- Quote: "the optimal speed is 0.5 m past the center of the hole"

**S12. Penner (document in S1) gives no optimum roll past.** It reports, for 10 ft putts at 5 deg with rho_g 0.131: missed uphill putts in the capture speed range stop up to 2.9 ft away, downhill up to 13.1 ft.

## E. Make rates and three-putts

**S13. Mark Broadie, "Assessing Golfer Performance on the PGA TOUR" (draft dated 2011-04-08), ShotLink 2003-2010.**
- PGA Tour one-putt 50% at **8 ft**; "90-golfers" 50% at **5 ft**.
- Tour: three-putt chance passes 10% at 40 ft; 0.55 three-putts per round; average two putts from 33 ft. 90-golfers: 2.3 three-putts per round; two putts from 19 ft.
- Tour fit: angle SD 1.46 deg, distance SD 5.7% of intended roll. The model FIXES the target at 1.5 ft past and the capture window at 2 ft; neither is a finding.
- URL: http://www.columbia.edu/~mnb2/broadie/Assets/strokes_gained_pga_broadie_20110408.pdf. Read 2026-12-21.
- Quote: "PGA TOUR golfers one-putt 50% of the time from a distance of eight feet"

**S14. Arccos, "Pros vs. Joes: Analyzing 3-Putts" (2017-11-09).** Three-putts per round: 1-5 HCP **1.6**, 15+ HCP **3.2**.
- Three-putt rate by handicap (the page calls it "avoidance rate"): 1-5 9.44%; 6-10 11.71%; 11-15 14.51%; 15+ 19.58%.
- Company-wide data at that date: over 75 million shots, nearly 1 million rounds. No sample size for these bands.
- URL: https://ca.arccosgolf.com/blogs/community/pros-vs-joes-analyzing-3-putts. Read 2026-12-21.
- Quote: "The 15+ handicapper averages 3.2 three-putts each round"

## F. Typical green speeds

**S15. A. M. Eadko (USGA Green Section Committee), "The Stimpmeter: A Perspective", USGA Green Section Record, 1984.** Reprints the USGA 1977 tables. **Old; greens are faster now.**

| Rating | Membership play | Tournament |
|---|---|---|
| Fast | 8'6" | 10'6" |
| Medium-fast | 7'6" | 9'6" |
| Medium | 6'6" | 8'6" |
| Medium-slow | 5'6" | 7'6" |
| Slow | 4'6" | 6'6" |

- URL: https://gsrpdf.lib.msu.edu/?file=%2F1980s%2F1984%2F840912.pdf. Read 2026-12-21.
- Quote: "depending upon the specific championship"

**S16. Jerry Lemons (golf course designer), USGA Green Section Record, July-August 2008.** Collects past Green Section statements.
- 1976-77 US average 6'6". 1983: daily preference 7'6" to 8'6". 2003: US courses "generally" 7 to 12 ft. 2007 Tennessee rated courses: public 8'1" to 9'4", private 9'5" to 10'4".
- Cites guidance that a 3% (1.7 deg) slope or more at stimp 10 is too steep for a hole.
- URL: https://gsrpdf.lib.msu.edu/?file=%2F2000s%2F2008%2F080721.pdf. Read 2026-12-21.
- Quote: "most golfers prefer a daily Stimpmeter speed"

## Gaps
- **No direct measurement of Stimpmeter exit speed read.** UNVERIFIED search summaries give about 1.9 m/s (a timing-gate deceleration study), 1.88 m/s (Roh and Lee, turf bounce paper) and 6.4 ft/s (USGA school toolkit). Those pages refused or dropped the connection.
- **USGA Stimpmeter Instruction Booklet unread** (usga.org 403, archive refused). Bar length, notch position and release angle come from S2 and S3, not the booklet.
- **Holmes 1991 and Holmes 1986 unread** (paywalled). All their values here are through S1, S2 and S7.
- **Hubbard and Alaways (Science and Golf III) unread.** A search summary of a coaching page gives rolling friction 0.059 at stimp 9.5: UNVERIFIED (it agrees with S4).
- No current USGA recommended stimp table by level of play; S15 and S16 are historical.
- No primary, data-based optimum roll past. Broadie and Bansal (2008), which may hold one, unread.
- No capture-speed measurement for flagstick in.
- No full PGA Tour make-rate table by distance, and no amateur make-rate table by handicap. Broadie's short-putt figures seen in search results (99% at 2 ft, 96% at 3 ft, 88% at 4 ft, 77% at 5 ft) are UNVERIFIED.
- Penner slope results at 5 deg use rho_g 0.131 (derived stimp about 6); do not quote them for fast greens.

## Model hook
- Inputs stimp S, distance d, slope phi: `rho = 7 * 1.83^2 / (10 * 9.81 * 0.3048 * S)`, `a = (5/7) * 9.81 * (rho cos(phi) + sin(phi))`.
- Roll past `r = v0^2 / (2a) - d`; hole speed `sqrt(v0^2 - 2 a d)`; capture if below `vc(delta)` from S6.
