# Who you putted like: the research log

For `site/nine-greens/people.js`. Checked on 2026-12-30, with eleven people added on 2026-12-31. A handicap changes every week, so read each number with its date.

## The Internet Invitational

A golf event on YouTube from Barstool Sports and Bob Does Sports. Both editions were played at Big Cedar Lodge in Missouri.

| Edition | Played | Shown | Field | Purse | Winners |
|---|---|---|---|---|---|
| 2025 | August 2025 | October and November 2025 | 48 | $1 million | Brad Dalke, Francis Ellis, Cody "Beef" Franke |
| 2026 | August 10 to 17, 2026 | October 26 to November 12, 2026 | 64 | $4 million | Fat Perez, Riggs, Bobby Ray |

Sources: https://en.wikipedia.org/wiki/Internet_Invitational (editions, fields, winners), https://handicap-tracker.com/events/internet-invitational-2026 (2026 teams and result), https://heavy.com/sports/internet-invitational-season-2-releases-dates-names-stacked-field/ (dates), https://golf.com/news/inside-internet-invitational-2026/ (purses).

`kind` is "invitational" for anyone in either field, even one with a big channel of their own. It is "tour" for Tour pros. It is "youtube" for everyone else: golf channels, and since the second pass athletes, actors and TV people known away from golf. Most of those have no golf channel, so do not print the word next to a name. Print `known_for`.

## Where the numbers come from

1. **Handicap Tracker** works out a handicap from the best rounds in a golfer's latest 20 on video, allowing for the course and tees. It is not an official index. We store a row as "reported" when it comes from rounds. The pages were read on 2026-12-30 and every row was checked against them.
2. **Handicap Tracker's own estimates.** For some of the Invitational field it prints a number it calls an estimate. Those rows are "estimate". For PFT Commenter, search results for Golf Digest's list of October 26, 2026 give the same 17.0.
3. **Golf Monthly**, November 6, 2026: the USGA worked out Scheffler, McIlroy and Fitzpatrick from their 2026 PGA Tour scorecards.
4. **Our estimate for other Tour pros.** Nobody publishes a 2026 figure for them. Lou Stagner put the average PGA Tour pro at +5.4 for 2016 to 2020 (https://golf.com/instruction/pro-golfer-handicap-index-score/). We add the strokes a round DataGolf has the player better than an average Tour pro (https://datagolf.com/datagolf-rankings). For Justin Rose: 5.4 + 0.80 = +6.2.
5. **People known away from golf.** The USGA gave handicap indexes for NFL quarterbacks in September 2026, and Fantasy Nerds wrote up the Yahoo report. GOLF.com printed the 2026 Pebble Beach Pro-Am list, the 2023 American Century list and Colin Jost's index. National Club Golfer keeps a celebrity list, updated on September 15, 2026. Caitlin Clark gave her own number.
6. **Wentworth's pro-am.** GolfMagic printed the handicaps from the draw of the BMW PGA Championship pro-am in September 2025 and 2026.
7. **Formula 1 drivers.** Glenmuir, a golf clothing brand, listed them on March 10, 2026. It says "around" and gives no source, so those rows are "estimate".

Golf Digest and GolfWRX refuse automated reads, so we did not open their pages.

Our estimate runs low at the top. It gives Scheffler +8.3, McIlroy +6.9 and Fitzpatrick +7.1, where Golf Monthly has +9.2, +8.7 and +8.0. That is why a published 2026 figure wins when there is one. GOLF's figures from June 2023 (https://golf.com/news/calculating-handicaps-of-the-worlds-best-golfers/) are too old to use: they have Koepka at +8.2.

The +5.4 is also the level of a Tour pro in the game, written -5.4 in the model.

## Weak rows

- Charley Hull rests on 1 round on video and Kevin Kisner on 3. Both are Tour pros and stored as estimates.
- Miniminter (5 rounds), Callux, Randolph, Jersey Jerry and Roger Steele (6), Zerkaa and Calfreezy (7) are thin too. Kevin Hart has 3, with a best round of 126 and an average of 129. We keep his 36 because no other number is near it. Nobody else outside the Tour pros has fewer than 5 rounds behind a "reported" number.
- LeBron James has 1 round on video, which reads as 29.5. We use the 22 he gives himself. Complex printed it, and other outlets trace it to The Hollywood Reporter.
- Nelly Korda's number is Golf Monthly's guess from another player's +7.1. Lottie Woad's is from 2023, when she was an amateur.
- Nadeshot's 7 is from October 2023. The Miz (18) and Dylan Dreyer (20) are from July 2023, and Caitlin Clark's 16 is from November 2024. Clark has since said "probably like a 15".
- Many men in the Wentworth draw are at exactly 18, Michael McIntyre among them. The page names no limit, but one would explain it, so his real number may be higher.
- The four Formula 1 drivers rest on one page from a clothing brand. It gives Lewis Hamilton "15/16", and we store 15.5.
- CC Sabathia's 18 is from July 2023 and Steph Houghton's 24 from September 2025.
- National Club Golfer lists Tom Holland at 3. Golf Digest had him at 2.5 in 2025. Its list gives no source for each number.
- Women's handicaps come from women's tees and ratings. They say how a player does on her own course rating.

Some golfers are not on the list. We checked the news on everyone who is.

## Who is popular enough

Subscribers are from each person's Handicap Tracker page on 2026-12-30. A shared channel counts for its main faces only.

1. Someone from the Internet Invitational stays with 150,000 subscribers or more, or a name made elsewhere: a podcast, a sport, comedy, TikTok, or winning the event.
2. Anyone else known only for golf stays with 400,000 or more, or as an American channel with 190,000 or more.
3. A lower bar holds where a level would run thin. That keeps Randolph at 25.

**Exceptions we chose.** Roger Steele has 14,000 subscribers and stays: he hosts for Callaway (https://boardroom.tv/roger-steele-golf-media/). Tisha Alyn has more than 1 million followers (https://www.foxnews.com/sports/golf-influencer-tisha-alyn-carves-her-own-path-sport).

## Who comes up more often

`weight: 2` makes a person twice as likely as the next one of the same kind. It goes to people whose channel has 800,000 subscribers or more and is their own or their crew's, the three Sidemen, people known away from golf, and the Tour names a casual fan knows. Paige Spiranac is on it for her following across apps. The Tour part and the choice of outside names are our judgment. The other people from outside golf (Dylan Dreyer, Catherine Zeta-Jones, the podcast and hockey names) carry no extra weight.

On 2026-12-31 we added eleven people from 15 up, because the first rounds came in high. The best known six carry the extra weight: Kevin Hart, Lewis Hamilton, Charles Leclerc, Pierre Gasly, CC Sabathia and Michael McIntyre. We found no well-known name with a number we trust from 26 to 31, so 28 to 30 still have three or four people.

## How many people each level has

`near(level)` takes everyone within 1.5 strokes, then 2, then 3, until five people of at least two kinds fit, or three at 3 strokes. Past that it goes to 4.

| Level | People | Furthest away |
|---|---|---|
| +10 | 7 | 2.0 |
| +9 | 7 | 1.0 |
| +8 | 20 | 1.5 |
| +7 | 32 | 1.5 |
| +6 | 36 | 1.5 |
| +5 | 30 | 1.5 |
| +4 | 20 | 1.5 |
| +3 | 16 | 1.5 |
| +2 | 13 | 1.4 |
| +1 | 12 | 1.5 |
| 0 | 6 | 1.5 |
| 1 | 7 | 1.2 |
| 2 | 6 | 1.2 |
| 3 | 9 | 1.2 |
| 4 | 9 | 1.3 |
| 5 | 7 | 1.2 |
| 6 | 6 | 1.4 |
| 7 | 5 | 1.1 |
| 8 | 6 | 1.3 |
| 9 | 6 | 1.3 |
| 10 | 5 | 1.1 |
| 11 | 5 | 1.0 |
| 12 | 5 | 1.4 |
| 13 | 6 | 2.0 |
| 14 | 6 | 1.5 |
| 15 | 5 | 1.0 |
| 16 | 6 | 1.4 |
| 17 | 8 | 1.5 |
| 18 | 5 | 1.0 |
| 19 | 8 | 2.0 |
| 20 | 10 | 2.0 |
| 21 | 7 | 1.5 |
| 22 | 5 | 1.1 |
| 23 | 6 | 1.0 |
| 24 | 7 | 2.0 |
| 25 | 9 | 3.0 |
| 26 | 5 | 2.0 |
| 27 | 5 | 3.0 |
| 28 | 4 | 2.9 |
| 29 | 3 | 2.5 |
| 30 | 3 | 3.5 |

Past 30 the game names one of the five people at 25 or higher. The highest number we use is Kevin Hart's 36.

## Everyone on the list

| Person | Kind | Handicap | Basis | What the source says | As of | Source |
|---|---|---|---|---|---|---|
| Scottie Scheffler | Tour | +9.2 | estimate | Worked out by the USGA from 2026 PGA Tour scorecards | 2026-11-06 | https://www.golfmonthly.com/features/which-pga-tour-player-had-lowest-handicap-index-2026 |
| Bryson DeChambeau | Tour | +8.9 | estimate | 39 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/bryson-dechambeau |
| Jason Day | Tour | +8.7 | estimate | 12 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/jason-day |
| Rory McIlroy | Tour | +8.7 | estimate | Worked out by the USGA from 2026 PGA Tour scorecards | 2026-11-06 | https://www.golfmonthly.com/features/which-pga-tour-player-had-lowest-handicap-index-2026 |
| Brad Dalke | Invitational | +8 | reported | 158 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/brad-dalke |
| Ian Poulter | Tour | +8 | estimate | 16 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/ian-poulter |
| Matt Fitzpatrick | Tour | +8 | estimate | Worked out by the USGA from 2026 PGA Tour scorecards | 2026-11-06 | https://www.golfmonthly.com/features/which-pga-tour-player-had-lowest-handicap-index-2026 |
| Xander Schauffele | Tour | +7.1 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Nelly Korda | Tour | +7.1 | estimate | "Around the same number" as +7.1 | 2023-08-17 | https://golfmonthly.com/features/what-handicap-are-lpga-tour-players |
| Cameron Young | Tour | +7 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| J.J. Spaun | Tour | +6.9 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Ludvig Åberg | Tour | +6.9 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Collin Morikawa | Tour | +6.8 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Tommy Fleetwood | Tour | +6.8 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Shane Lowry | Tour | +6.7 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Viktor Hovland | Tour | +6.6 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Adam Scott | Tour | +6.5 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Min Woo Lee | Tour | +6.5 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Jon Rahm | Tour | +6.5 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Lottie Woad | Tour | +6.5 | reported | "Is off +6.5", as an amateur | 2023-08-17 | https://golfmonthly.com/features/what-handicap-are-lpga-tour-players |
| Hideki Matsuyama | Tour | +6.4 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Justin Thomas | Tour | +6.3 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Robert MacIntyre | Tour | +6.3 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Tyrrell Hatton | Tour | +6.3 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Ryan Ruffels | Invitational | +6.2 | reported | 82 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/ryan-ruffels |
| Justin Rose | Tour | +6.2 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Wesley Bryan | Invitational | +6.1 | reported | 116 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/wesley-bryan |
| Keegan Bradley | Tour | +6.1 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Jordan Spieth | Tour | +6.1 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Brooks Koepka | Tour | +5.9 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Max Homa | Tour | +5.9 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Rickie Fowler | Tour | +5.9 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Charley Hull | Tour | +5.5 | estimate | 1 round on video | 2026-12-30 | https://handicap-tracker.com/players/charley-hull |
| Kevin Kisner | Tour | +5.5 | estimate | 3 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/kevin-kisner |
| Sergio Garcia | Tour | +5.5 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Zach Johnson | Tour | +5.5 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Joel Dahmen | Tour | +5.4 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Dustin Johnson | Tour | +5.4 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Micah Morris | Invitational | +5.1 | reported | 70 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/micah-morris |
| Webb Simpson | Tour | +5.1 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Bubba Watson | Tour | +5 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| Matt Kuchar | Tour | +5 | estimate | Ours: 5.4 and DataGolf's rating | 2026-12-30 | https://datagolf.com/datagolf-rankings |
| George Bryan | Invitational | +4.5 | reported | 98 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/george-bryan |
| Kyle Berkshire | Invitational | +4.2 | reported | 60 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/kyle-berkshire |
| Luke Kwon | Invitational | +3.9 | reported | 146 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/luke-kwon |
| Mark Crossfield | YouTube | +3.6 | reported | 10 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/mark-crossfield |
| Taco | Invitational | +3.4 | reported | 93 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/taco |
| Grant Horvat | Invitational | +3.3 | reported | 117 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/grant-horvat |
| Peter Finch | Invitational | +2.9 | reported | 157 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/peter-finch |
| Cole Lantz | Invitational | +2.7 | reported | 59 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/cole-lantz |
| Rick Shiels | Invitational | +2.5 | reported | 113 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/rick-shiels |
| Big John | Invitational | +2.5 | reported | 35 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/big-john |
| Claire Hogle | Invitational | +2.1 | reported | 20 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/claire-hogle |
| Martin Borgmeier | Invitational | +2.1 | reported | 15 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/martin-borgmeier |
| Mason Nutt | Invitational | +2 | reported | 76 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/mason-nutt |
| Paige Spiranac | Invitational | +1.9 | reported | 18 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/paige-spiranac |
| Matt Fisher | YouTube | +1.9 | reported | 24 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/matt-fisher |
| Roger Steele | Invitational | +1.5 | reported | 6 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/roger-steele |
| Seb Carmichael-Brown | Invitational | +1.3 | reported | 26 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/seb-carmichael-brown |
| Alex Elliott | YouTube | +0.2 | reported | 16 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/alex-elliott |
| Jake Adams | Invitational | 0.3 | reported | 28 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/jake-adams |
| Fat Perez | Invitational | 0.4 | reported | 54 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/fat-perez |
| Hailey Ostrom | Invitational | 0.8 | reported | 28 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/hailey-ostrom |
| Bobby Ray | Invitational | 2 | estimate | Its own estimate | 2026-12-30 | https://handicap-tracker.com/players/bobby-ray |
| Andrew Santino | Invitational | 2.1 | estimate | Its own estimate | 2026-12-30 | https://handicap-tracker.com/players/andrew-santino |
| Ryan Whitney | Invitational | 2.1 | estimate | Its own estimate | 2026-12-30 | https://handicap-tracker.com/players/ryan-whitney |
| Tisha Alyn | Invitational | 3 | estimate | Its own estimate | 2026-12-30 | https://handicap-tracker.com/players/tisha-alyn |
| Tom Holland | YouTube | 3 | reported | In its celebrity list | 2026-09-15 | https://www.nationalclubgolfer.com/club/features/celebrity-golf-handicaps/ |
| Keith Yandle | Invitational | 3.8 | estimate | Its own estimate | 2026-12-30 | https://handicap-tracker.com/players/keith-yandle |
| Josh Allen | YouTube | 3.8 | reported | Handicap index from the USGA | 2026-09-10 | https://fantasynerds.com/news/story/2026/09/10/nfl-quarterbacks-golf-handicaps-revealed-allen-stafford-lead-the-pack-1619483 |
| Riggs | Invitational | 4.1 | reported | 45 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/riggs |
| Erik Anders Lang | YouTube | 4.2 | reported | 26 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/erik-anders-lang |
| Tyler Toney | Invitational | 4.6 | estimate | Its own estimate | 2026-12-30 | https://handicap-tracker.com/players/tyler-toney |
| Patrick Mahomes | YouTube | 4.7 | reported | Handicap index from the USGA | 2026-09-10 | https://fantasynerds.com/news/story/2026/09/10/nfl-quarterbacks-golf-handicaps-revealed-allen-stafford-lead-the-pack-1619483 |
| Frankie Borrelli | Invitational | 5.3 | reported | 40 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/frankie-borrelli |
| Francis Ellis | Invitational | 6.7 | reported | 14 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/francis-ellis |
| Aaron Chewning | YouTube | 6.8 | reported | 30 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/aaron-chewning |
| Nadeshot | Invitational | 7 | reported | "The seven-handicapper" | 2023-10-26 | https://golfmonthly.com/news/seven-handicap-youtube-star-defies-odds-to-complete-hole-in-one-challenge |
| Josh Richards | Invitational | 8 | estimate | Its own estimate | 2026-12-30 | https://handicap-tracker.com/players/josh-richards |
| Colin Jost | YouTube | 8.1 | reported | In its report | 2025-09-25 | https://golf.com/news/snl-star-ryder-cup-broadcast-colin-jost/ |
| D'Angelo Russell | YouTube | 8.9 | reported | 14 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/dangelo-russell |
| Paul Bissonnette | Invitational | 10 | estimate | Its own estimate | 2026-12-30 | https://handicap-tracker.com/players/biz |
| Travis Kelce | YouTube | 10 | reported | In its report | 2026-02-11 | https://golf.com/news/celebrity-handicaps-2026-att-pebble-beach-pro-am/ |
| Robby Berger | Invitational | 10.3 | reported | 55 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/bobby-fairways |
| Joey Cold Cuts | Invitational | 10.6 | reported | 49 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/joey-cold-cuts |
| Baker Mayfield | YouTube | 11.8 | reported | Handicap index from the USGA | 2026-09-10 | https://fantasynerds.com/news/story/2026/09/10/nfl-quarterbacks-golf-handicaps-revealed-allen-stafford-lead-the-pack-1619483 |
| W2S | YouTube | 12.8 | reported | 10 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/harry |
| Calfreezy | YouTube | 13.1 | reported | 7 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/calfreezy |
| Kirk Cousins | YouTube | 13.1 | reported | Handicap index from the USGA | 2026-09-10 | https://fantasynerds.com/news/story/2026/09/10/nfl-quarterbacks-golf-handicaps-revealed-allen-stafford-lead-the-pack-1619483 |
| Trent Ryan | Invitational | 14.6 | reported | 47 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/trent-ryan |
| Alex Albon | YouTube | 15 | estimate | "Around 15" | 2026-03-10 | https://www.glenmuir.com/news/f1-drivers-who-golf |
| Lewis Hamilton | YouTube | 15.5 | estimate | "15/16" | 2026-03-10 | https://www.glenmuir.com/news/f1-drivers-who-golf |
| Caitlin Clark | YouTube | 16 | reported | Her own number, "like 16" | 2024-11-13 | https://golfmonthly.com/news/im-just-the-average-golfer-caitlin-clark-reveals-golf-handicap-and-hilarious-goal-for-lpga-pro-am |
| Max Fosh | YouTube | 16 | reported | In the pro-am draw | 2026-09-16 | https://www.golfmagic.com/tour/dp-world-tour/bmw-pga-pro-am-2026-groups-tee-times-and-handicaps-sporting-stars-and |
| PFT Commenter | Invitational | 17 | estimate | Its own estimate | 2026-12-30 | https://handicap-tracker.com/players/pft-commenter |
| The Miz | YouTube | 18 | reported | In its report | 2023-07-13 | https://golf.com/lifestyle/2023-american-century-championship-celebrity-handicaps/ |
| CC Sabathia | YouTube | 18 | reported | In its report | 2023-07-13 | https://golf.com/lifestyle/2023-american-century-championship-celebrity-handicaps/ |
| Charles Leclerc | YouTube | 18 | estimate | "Around 18" | 2026-03-10 | https://www.glenmuir.com/news/f1-drivers-who-golf |
| Michael McIntyre | YouTube | 18 | reported | In the pro-am draw | 2026-09-16 | https://www.golfmagic.com/tour/dp-world-tour/bmw-pga-pro-am-2026-groups-tee-times-and-handicaps-sporting-stars-and |
| Dylan Dreyer | YouTube | 20 | reported | In its report | 2023-07-13 | https://golf.com/lifestyle/2023-american-century-championship-celebrity-handicaps/ |
| Pierre Gasly | YouTube | 20 | estimate | "Around 20" | 2026-03-10 | https://www.glenmuir.com/news/f1-drivers-who-golf |
| Jersey Jerry | Invitational | 20.9 | reported | 6 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/jersey-jerry |
| Catherine Zeta-Jones | YouTube | 22 | reported | In its celebrity list | 2026-09-15 | https://www.nationalclubgolfer.com/club/features/celebrity-golf-handicaps/ |
| LeBron James | YouTube | 22 | reported | His own number, about 22 | 2026-08-15 | https://www.complex.com/sports/a/markelibert/lebron-james-youtube-golf-channel-2016-cavs |
| Sam Quek | YouTube | 22 | reported | In the pro-am draw | 2026-09-16 | https://www.golfmagic.com/tour/dp-world-tour/bmw-pga-pro-am-2026-groups-tee-times-and-handicaps-sporting-stars-and |
| Callux | Invitational | 22.5 | reported | 6 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/callux |
| Denise Lewis | YouTube | 24 | reported | In the pro-am draw | 2026-09-16 | https://www.golfmagic.com/tour/dp-world-tour/bmw-pga-pro-am-2026-groups-tee-times-and-handicaps-sporting-stars-and |
| Steph Houghton | YouTube | 24 | reported | In the pro-am draw | 2025-09-12 | https://www.golfmagic.com/tour/dp-world-tour/bmw-pga-pro-am-2025-golf-handicaps-all-celebrities-playing-wentworth |
| Randolph | YouTube | 25.1 | reported | 6 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/randy |
| Miniminter | YouTube | 26.5 | reported | 5 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/simon |
| The Duke | Invitational | 28 | estimate | Its own estimate | 2026-12-30 | https://handicap-tracker.com/players/the-duke |
| Zerkaa | YouTube | 30.3 | reported | 7 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/josh |
| Kevin Hart | YouTube | 36 | reported | 3 rounds on video | 2026-12-31 | https://handicap-tracker.com/players/kevin-hart |
