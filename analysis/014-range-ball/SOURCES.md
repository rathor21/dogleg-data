# Tool 014 source log: how much shorter are range balls?

Issue #116. All pages read 2026-12-22. Quotes are under 15 words. "Derived" lines are my arithmetic, not a source claim.
Reading note: (full text) means I fetched the page HTML with curl and read its text. (image) means I read a chart image from that page. (summary) means WebFetch or web search returned a small-model summary.

## Read this before modeling
- **Best inputs: S1 and S2.** They print ball speed, launch, spin and carry for both balls. S1 adds peak height and covers driver, 7-iron, PW. S2 covers driver and 6-iron.
- **Launch angle is available to feed a ball-flight model** (S1, S2). S3 and S4 print none. No test prints descent angle or spin axis.
- **Driver carry gap disagrees: 2.0% to 10.6%** (S4 5.9 yd, S3 12 yd, S2 18 yd, S1 30 yd). Show a band, not one number.
- **Wedge spin direction disagrees.** S1 range ball spins more (+1,440 rpm). S3 spins half as much. S4 spins about 400 less. TrackMan (S5) says it depends on ball type.
- **Launch direction disagrees too.** S1 range ball launches higher; S2 range ball launches lower.
- **Ball type drives the answer.** S5 is the sole maker source that separates types. It gives a 2% ball speed threshold for limited-distance balls, not a distance percentage.
- **Carry is computed in S1 and S2 (my inference).** Both use Foresight camera monitors, so range-ball aerodynamics (dimple wear) may not show. S3 is the robot test.
- **Every test is small.** One tester or one robot, one range ball make, no temperature control stated. Label model output MODELED.
- **Unverified:** wear and age effect, limited-flight distance loss, TrackMan's conversion sizes. See the end.

## A. Tests with numbers

**S1. Golf Monthly, Sam De'Ath, "Titleist Pro V1 vs range ball", dated 2026-11-05.** (image, full text) QuadMax in the Golf Monthly Performance Lab. The issue calls it indoors; the page says lab. Range ball make not named (yellow, stamped RANGE). Shot count not stated. Total distance not stated.

| Club (speed mph) | Ball | Ball speed mph | Launch deg | Spin rpm | Peak ft | Carry yd |
|---|---|---|---|---|---|---|
| Driver (115) | Pro V1 | 163 | 13.1 | 2,239 | 129 | 284 |
| Driver (115) | Range | 154 | 14.5 | 3,364 | 138 | 254 |
| 7-iron (93) | Pro V1 | 124 | 18.9 | 6,430 | 112 | 177 |
| 7-iron (93) | Range | 121 | 21.1 | 7,495 | 116 | 165 |
| PW (84) | Pro V1 | 102 | 24.4 | 9,129 | 89 | 132 |
| PW (84) | Range | 101 | 25.7 | 10,569 | 96 | 128 |

| Derived (range vs Pro V1) | Carry | Ball speed ratio | Spin ratio | Launch |
|---|---|---|---|---|
| Driver | -30 yd (-10.6%) | 0.945 | 1.50 | +1.4 |
| 7-iron | -12 yd (-6.8%) | 0.976 | 1.17 | +2.2 |
| PW | -4 yd (-3.0%) | 0.990 | 1.16 | +1.3 |

- URL: https://www.golfmonthly.com/features/titleist-pro-v1-vs-range-ball-how-much-distance-are-you-giving-up
- Quote: "launch and height numbers of the range ball were higher"

**S2. GOLF.com, Andrew Tursky, GC Quad at his local range, 2021-04-30.** (image, full text) Outliers removed. Shot count not stated. Range ball in the chart photo: yellow Wilson.

| Club | Ball | Ball speed mph | Launch deg | Spin rpm | Carry yd |
|---|---|---|---|---|---|
| Driver | Premium | 168.7 | 11.7 | 2,470 | 298 |
| Driver | Range | 162.7 | 10.23 | 2,628 | 280 |
| 6-iron | Premium | 131.5 | 15.83 | 6,347 | 190.75 |
| 6-iron | Range | 126.5 | 15.0 | 6,606 | 181.5 |

- Derived: driver -6.0% carry, speed ratio 0.964, spin ratio 1.06. 6-iron -4.8% carry, speed ratio 0.962, spin ratio 1.04.
- Premium ball is a Titleist Pro V1 per the author's 2021-07-29 piece, which repeats the driver numbers. Count it as one test.
- URL: https://golf.com/gear/golf-balls/range-vs-premium-golf-balls-launch-monitor/
- Repeat: https://golf.com/gear/golf-balls/difference-range-balls-premium-golf-balls-tested/
- Quote: "range balls delivered lower launch, higher spin, less speed"

**S3. GOLF.com RoboTest, Golf Laboratories robot, 2022-05-25.** (full text) "Medium-to-slightly-worn" range ball vs a popular premium urethane ball, neither named. Driver figures average 10 hits. No tables, so no speed, launch, spin or baseline carry.

| Club (speed mph) | Range ball vs premium | Spread |
|---|---|---|
| Driver (95 and 105) | 12 yd shorter at both | lateral dispersion double |
| 5-iron (85) | 8 yd shorter | distance range four times larger |
| PW (80) | 4 yd longer | spin half, lower launch |

- URL: https://golf.com/gear/golf-balls/range-ball-premium-ball-robotest/?amp=1
- Quote: "range ball spin rate was half that of the premium ball"

**S4. Golf Digest, Drew Powell, reprinted by Australian Golf Digest, 2024-09-19.** (full text) At Tamarack Country Club, monitor not named, 10 shots per ball per club. Relatively new, well-known brand, not limited flight.

| Club | Premium carry / spin | Range carry / spin | Derived |
|---|---|---|---|
| 50 deg wedge | 128.1 yd / 9,523 rpm | 124.8 yd / 9,127 rpm | -2.6%, -396 rpm |
| Driver | 290.1 yd / 2,366 rpm | 284.2 yd / 2,581 rpm | -2.0%, +215 rpm |

- Driver gap came from mishits: best carries 300 vs 297 yd. Three range drives carried under 280 yd (worst 266); no premium drive did.
- URL: https://www.australiangolfdigest.com.au/range-balls-vs-premium-balls-testing-which-flies-shorter-golf-digest-mythbusters/
- Quote: "not limited flight balls designed to intentionally fly shorter"

## B. Launch monitor makers

**S5. Trackman Japan, "Choosing a ball type to convert range balls", 2026-10-01.** (full text, Japanese; translations are mine) Maker primary source.
- Conversion turns range-ball data into premium-ball results. Ball speed, launch, spin and carry all differ by ball. Default: Premium, 0 m, 25 C.
- Nine categories, each described against premium:

| Category | Ball speed | Spin | Example balls listed |
|---|---|---|---|
| Premium | within 2% | within 15% | Pro V1, Pro V1x |
| Premium Hard / Soft | within 2% | long clubs more / less; wedge similar | Z-Star / E5+ |
| Hard | within 2% | long clubs more, wedge less | Pinnacle Practice, Callaway Practice, Srixon Red Range |
| Medium | within 2% | wedge less | Srixon DGC Range, Wilson Premium Range |
| Soft | within 2% | long and wedge less | Srixon TriSpeed |
| Floater | a little higher | not stated | Floater Range |
| Limited hard (LimH) | 2% or more lower | wedge more | Bridgestone Range, Srixon Range (RGK) |
| Limited soft (LimS) | 2% or more lower | wedge less | Srixon Yellow Range, Wilson Staff Limited Range |

- Self-test: 6 shots per ball with 6-iron and PW against a Pro V1. Cut-offs: 6-iron speed 2%, 6-iron spin 400 rpm, PW spin 800 rpm below premium.
- No conversion factor or distance percentage is published on this page.
- URL: https://www.trackman.com/ja/blog/ball-conversion
- Quote: "ボールスピードが2%以上低い" (ball speed lower by 2% or more)

**S6. Trackman, "Normalization feature explained".** (summary) Non-premium balls get Ball Conversion to a premium ball before normalization. Defaults 77 F, sea level. No range-ball numbers.
- URL: https://www.trackman.com/blog/normalization-feature-explained

**S7. Trackman Range, "Data Conversion & How it Works".** (summary from web search; page not opened) The facility sets its range ball type. Conversion must be on when shots are recorded. Converted data reports Flat Carry. No sizes seen.
- URL: https://support.trackmanrange.com/hc/en-us/articles/25389365499547-Data-Conversion-How-it-Works
- The Shot Analysis "Ball Types" article returned 403 again: https://support.trackmangolf.com/hc/en-us/articles/48152241376667-Shot-Analysis-Ball-Types-for-Ball-Conversion

**S8. Foresight Sports help, "Range Balls vs Premium Golf Balls".** UNVERIFIED (403; web search summary). Cites Today's Golfer: driver about 9 yd and 6 mph lower, irons 1 to 2 yd shorter, wedges about 15 yd shorter. Foresight's guide figure: 5 to 10% less carry, up to 1,000 rpm less spin on mid-irons and wedges.
- The Today's Golfer original was not found. Do not count S8 as a separate test.
- URL: https://help.foresightsports.com/hc/en-us/articles/4402976551443-Range-Balls-vs-Premium-Golf-Balls-Why-Your-Numbers-Differ

## C. Other leads

**S9. MyGolfSpy, "7 reasons why range balls shouldn't be a part of your next fitting", about 2021.** UNVERIFIED (403; web search summary). Robot, Pinnacle Practice vs average test ball: driver spin about +250 rpm, driver distance average or above; 8-iron spin +600 rpm and up; irons about 4 to 7+ yd shorter; less spin on 55-yd wedge shots.
- URL: https://mygolfspy.com/labs/7-reasons-why-range-balls-shouldnt-be-a-part-of-your-next-fitting/

**S10. The GolfWorks, Top-Flite Super Range Restricted Flight listing.** (full text) Seller copy, no test method. Claims about 30% less distance, depending on club, from lower ball speed.
- A search summary of the Canadian listing reads "only 30% of the distance" (UNVERIFIED, conflicts).
- URL: https://www.golfworks.com/top-flite-super-range-restricted-flight-golf-balls-1-dozen/p/rfrb/
- Quote: "travel approximately 30% less, depending on the club"

## UNVERIFIED
- **Wear and age:** no first-hand measured data on range-ball distance against age or hit count. S3 and S4 mention wear without measuring it. Retail blog figures were not logged.
- **Limited flight:** no Srixon, Wilson, Callaway, Bridgestone or Titleist spec sheet found. One Srixon UK URL I guessed returned 404. S10 is a seller's claim.
- **Forum and blog rules of thumb** (6 to 20% shorter) name no data. Do not use.
- S8 and S9 numbers; TrackMan conversion sizes; Toptracer and FlightScope methods (no maker page found).
- Range ball make in S1; shot counts in S1 and S2; monitor in S4.

## Pages holding instructions
None of the pages read held instructions aimed at an AI.
