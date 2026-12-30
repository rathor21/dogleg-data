# Who you putted like: the research log

For `site/nine-greens/people.js`. Checked on 2026-12-30. A handicap changes every week, so read each number with its date.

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

Golf Digest and GolfWRX refuse automated reads, so we did not open their pages.

Our estimate runs low at the top. It gives Scheffler +8.3, McIlroy +6.9 and Fitzpatrick +7.1, where Golf Monthly has +9.2, +8.7 and +8.0. That is why a published 2026 figure wins when there is one. GOLF's figures from June 2023 (https://golf.com/news/calculating-handicaps-of-the-worlds-best-golfers/) are too old to use: they have Koepka at +8.2.

The +5.4 also backs the -5.5 for a Tour pro in SPEC_2.md, section 1.

## Weak rows

- Charley Hull rests on 1 round on video and Kevin Kisner on 3. Both are Tour pros and stored as estimates.
- Miniminter (5 rounds), Callux, Randolph, Jersey Jerry and Roger Steele (6), Zerkaa and Calfreezy (7) are thin too. Nobody outside the Tour pros has fewer than 5 rounds behind a "reported" number.
- LeBron James has 1 round on video, which reads as 29.5. We use the 22 he gives himself. Complex printed it, and other outlets trace it to The Hollywood Reporter.
- Nelly Korda's number is Golf Monthly's guess from another player's +7.1. Lottie Woad's is from 2023, when she was an amateur.
- Nadeshot's 7 is from October 2023. The Miz (18) and Dylan Dreyer (20) are from July 2023, and Caitlin Clark's 16 is from November 2024. Clark has since said "probably like a 15".
- National Club Golfer lists Tom Holland at 3. Golf Digest had him at 2.5 in 2025. Its list gives no source for each number.
- Women's handicaps come from women's tees and ratings. They say how a player does on her own course rating.

## Left out, and why

| Person | Why |
|---|---|
| Cody "Beef" Franke | Died in October 2025. https://www.nbcnews.com/news/us-news/barstool-sports-cody-beef-franke-dead-fore-play-rcna240118 |
| Tiger Woods | Arrested after a crash in March 2026. https://www.pgatour.com/article/news/latest/2026/03/27/tiger-woods-arrested-dui-after-rollover-car-crash-jupiter-florida |
| Phil Mickelson | Reports in June 2026 on why he lost a club membership. https://wtop.com/sports/2026/06/report-mickelson-kicked-out-of-san-diego-club-for-inappropriate-contact-with-female-employee/ |
| Garrett Clark | In the Good Good and Callaway ad pulled in August 2026. https://www.newsweek.com/good-good-golf-drama-explained-as-advert-sparks-lost-deals-pulled-products-12380851 |
| Bubbie Broders, Matt Scharff, Malosi Togisala, Stephen Castaneda, Blake Mullen, Marissa Wenzler, Sean Walsh | They were not in the ad. They are known through the Good Good channels, and the story is still fresh. Walsh has left the company and still shows up in its videos. https://heavy.com/sports/golf/youtube-star-confirms-good-good-golf-relationship-ended/ |
| Jason Williams | Said sorry in May 2026 for his part in a row with fans at a college softball game. https://www.saturdaydownsouth.com/news/college-softball/jason-williams-apologizes-for-behavior-during-florida-texas-tech-super-regional/ |
| Pat McAfee | Part of the 2025 story about a false rumor that hurt an Ole Miss student. https://awfulannouncing.com/barstool/dave-portnoy-editorial-standards-mary-kate-cornett.html |
| DJ Khaled, CC Sabathia, Lamar Jackson, Charles Barkley | Well known, but we could not date their number, or sources disagree on it. |
| Kevin Hart | Several open court cases in 2026. https://thegrio.com/2026/10/08/kevin-hart-lawsuit-ex-assistant-montia-sabbag/ |
| Jon Gruden, Johnny Manziel, Kyle Forgeard, Salim, Dave Portnoy | Left out from general knowledge of past disputes or cases around them or their company. We did not research these. |
| Kai Trump, Gabby Golf Girl, Mazelyn | Two whose age we did not check, and one who would read as politics. |
| Grace Charis | Not a fit for a page people open at work. |
| Stephen Curry | 1 round on video, and other sources disagree. |
| Dan "Big Cat" Katz, Caleb Pressley, Lydia Ko, Rose Zhang | No handicap we could source. |

Brad Dalke has played for Good Good. He was not in the ad, he has his own channel, and he is best known here as the 2025 Internet Invitational winner, so he stays.

## The check on each person, 2026-12-30

We searched the web for each person outside the plain Tour stars, by name, for 2025 and 2026: deaths, arrests, court cases, claims of abuse and stories about cruelty. Friends on one channel sometimes shared a search. The page writes nothing about any of this.

| Result | People |
|---|---|
| Nothing serious found | Ryan Ruffels, Micah Morris, Kyle Berkshire, Grant Horvat, Rick Shiels, Big John, Claire Hogle, Martin Borgmeier, Roger Steele, Alex Elliott, Jake Adams, Fat Perez, Robby Berger, Hailey Ostrom, Riggs, Frankie Borrelli, Trent Ryan, Bobby Ray, Ryan Whitney, Keith Yandle, Paul Bissonnette, Tisha Alyn, Tyler Toney, Josh Richards, Andrew Santino, PFT Commenter, Jersey Jerry, Nadeshot, Mark Crossfield, Matt Fisher, Erik Anders Lang, D'Angelo Russell, W2S, Miniminter, Josh Allen, Baker Mayfield, Kirk Cousins, Tom Holland, Colin Jost, The Miz, Dylan Dreyer, Catherine Zeta-Jones, Brad Dalke, and from the Tour group Ian Poulter and Lottie Woad |
| Little or no 2026 news either way | Taco, Seb Carmichael-Brown, Cole Lantz, Mason Nutt, Calfreezy, Callux, Randolph, Zerkaa and Aaron Chewning |
| A golf argument, not a scandal | Luke Kwon (missed a tee time in the 2025 event), Paige Spiranac (a rules row in the 2025 event, then threats sent to her), Peter Finch (his part in that row, and a Tour invite), Joey Cold Cuts (said sorry for breaking a rule in a match), The Duke (blamed for a loss in 2026), Kevin Kisner (said sorry in April 2026 for remarks about another network), Charley Hull (some fans called a July 2026 prank on her caddie cruel, and she stood by it. We kept her. https://golf.com/news/lpga-star-defends-controversial-caddie-prank-blasts-critics/) |
| A civil case, unproven | Wesley and George Bryan: a business rival sued Bryan Bros Golf in October 2026 over the idea for Your Golf Tour. https://golf.com/news/colorado-businessman-suing-bryan-bros-golf-idea/ |
| A civil case over a trademark or a car crash | Travis Kelce and Patrick Mahomes: the name of their steakhouse. LeBron James: a 2022 car crash. https://www.ctvnews.ca/entertainment/article/kelce-mahomes-sued-by-new-york-company-over-1587-prime-trademark/ |
| Harmed by someone else | Caitlin Clark: a man was charged with stalking her |
| Older than two years | Francis Ellis: fired by Barstool in 2019 over a post, since rehired |

**Alive.** The nine with little news all have rounds on Handicap Tracker dated in 2026, the latest from March for Seb Carmichael-Brown and June or later for the rest. No name here is on the 2026 golf deaths lists from Golf Monthly (December 27, https://www.golfmonthly.com/features/in-memoriam-golfing-greats-we-lost-in-2026) or EssentiallySports (December 9, https://www.essentiallysports.com/golf-news-familiar-faces-lasting-legacies-the-golf-figures-we-lost-in-2026/).

**Adults.** Nobody here turned up as a minor. We found no printed age for some YouTubers, Taco and Bobby Ray among them (Ray played college golf and has been on the long drive tour since 2022). The Duke's page says his age is not public.

**Limits.** This was web search, one or two searches a person, and mostly the summaries. It can miss a story. Check again before any one name goes in an ad or a post.

## Who is popular enough

Subscribers are from each person's Handicap Tracker page on 2026-12-30. A shared channel counts for its main faces only.

1. Someone from the Internet Invitational stays with 150,000 subscribers or more, or a name made elsewhere: a podcast, a sport, comedy, TikTok, or winning the event.
2. Anyone else known only for golf stays with 400,000 or more, or as an American channel with 190,000 or more.
3. A lower bar holds where a level would run thin. That keeps Randolph at 25.

Left on popularity (subscribers in thousands): Tooms 120, Mac Boucher 40, Evan Thompson 125, Josh Kelley 149, Sara Winter 14, ShortGameKing 59, The DoD King 131, Chaz Bowker 34, Josh Oddy 47, Iona Stephen 147, Dan Grieve 295, Andy Carter 108, Wayne Riley 46, Matt Fryer 259, Ron Chopper 112, Gary Martin 58, Gaz Beadle 130, Adam Fine 72, Andy Castell 33, Michael West 57, David Gapes 11, Dennis from Bogey Golf 16, Karima Hassan 33, Hoyzie 39, Champion Challander 7. Side faces on a bigger channel: James Robinson and Guy Charnock (Rick Shiels), Jimmy Bullard, Ange and Tubes (Golf Life, 400), Ronan, Patrick and Conor Moloney (Fore Bros, 319), The Jet (a producer at Bob Does Sports). Cheddy's following we could not source.

**Exceptions we chose.** Roger Steele has 14,000 subscribers and stays: he hosts for Callaway (https://boardroom.tv/roger-steele-golf-media/). Tisha Alyn has more than 1 million followers (https://www.foxnews.com/sports/golf-influencer-tisha-alyn-carves-her-own-path-sport).

## Who comes up more often

`weight: 2` makes a person twice as likely as the next one of the same kind. It goes to people whose channel has 800,000 subscribers or more and is their own or their crew's, the three Sidemen, people known away from golf, and the Tour names a casual fan knows. Paige Spiranac is on it for her following across apps. The Tour part and the choice of outside names are our judgment. The other people from outside golf (Dylan Dreyer, Catherine Zeta-Jones, the podcast and hockey names) carry no extra weight.

## How many people each level has

`near(level)` takes everyone within 1.5 strokes, then 2, then 3, until five people fit, or three at 3 strokes. Past that it goes to 4.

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
| 13 | 5 | 1.6 |
| 14 | 5 | 2.0 |
| 15 | 5 | 2.0 |
| 16 | 6 | 2.9 |
| 17 | 5 | 3.0 |
| 18 | 5 | 2.9 |
| 19 | 7 | 3.0 |
| 20 | 5 | 2.0 |
| 21 | 5 | 1.5 |
| 22 | 5 | 2.0 |
| 23 | 6 | 3.0 |
| 24 | 5 | 2.5 |
| 25 | 6 | 3.0 |
| 26 | 3 | 2.0 |
| 27 | 3 | 1.9 |
| 28 | 4 | 2.9 |
| 29 | 3 | 2.5 |
| 30 | 3 | 3.5 |

Past 30 the game names one of the three people at 27 to 30 and says "Closest on our list". The highest number we use is Zerkaa's 30.3.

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
| Caitlin Clark | YouTube | 16 | reported | Her own number, "like 16" | 2024-11-13 | https://golfmonthly.com/news/im-just-the-average-golfer-caitlin-clark-reveals-golf-handicap-and-hilarious-goal-for-lpga-pro-am |
| PFT Commenter | Invitational | 17 | estimate | Its own estimate | 2026-12-30 | https://handicap-tracker.com/players/pft-commenter |
| The Miz | YouTube | 18 | reported | In its report | 2023-07-13 | https://golf.com/lifestyle/2023-american-century-championship-celebrity-handicaps/ |
| Dylan Dreyer | YouTube | 20 | reported | In its report | 2023-07-13 | https://golf.com/lifestyle/2023-american-century-championship-celebrity-handicaps/ |
| Jersey Jerry | Invitational | 20.9 | reported | 6 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/jersey-jerry |
| Catherine Zeta-Jones | YouTube | 22 | reported | In its celebrity list | 2026-09-15 | https://www.nationalclubgolfer.com/club/features/celebrity-golf-handicaps/ |
| LeBron James | YouTube | 22 | reported | His own number, about 22 | 2026-08-15 | https://www.complex.com/sports/a/markelibert/lebron-james-youtube-golf-channel-2016-cavs |
| Callux | Invitational | 22.5 | reported | 6 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/callux |
| Randolph | YouTube | 25.1 | reported | 6 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/randy |
| Miniminter | YouTube | 26.5 | reported | 5 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/simon |
| The Duke | Invitational | 28 | estimate | Its own estimate | 2026-12-30 | https://handicap-tracker.com/players/the-duke |
| Zerkaa | YouTube | 30.3 | reported | 7 rounds on video | 2026-12-30 | https://handicap-tracker.com/players/josh |
