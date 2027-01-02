# Nine Greens: what good games do on screen (read 2027-01-02)

Evidence for the redesign. It adds to GAMES_RESEARCH.md (daily games, sharing, launch) and GAMES_RESEARCH_2.md (awards, player complaints). The binding rules are in docs/design/game-rules.md. Section 7 says where this evidence backs them and where it pushes back.

**How to read it**
- **[o]** page opened, most through a tool that returns a summary. **[x]** seen only as a search extract, so check before quoting. **[seen]** we looked at the live product or our own code.
- **Strong**: a randomized or large controlled study. **Fair**: one good study, a company's own test, or a product seen directly. **Weak**: a teardown, one maker's opinion or a story.
- **Judgment** is ours. No source backs it.

## Where the game stands

Counted by hand from the two screenshots, at 390 px wide:

| First phone screen | Words | Things to tap | Blocks |
|---|---|---|---|
| Hole 1, first visit | 76 | 11, plus the green | Site menu, 4 modes, headline, notice, hole sign, 9 tiles, length, map, sound, help, 2 links |
| Result | 108 | 11 | Site menu, 4 modes, level, nickname, golfer, 3 stats, formula, share, 3 more games |

The result then runs on through tomorrow's course, badges, a card, a scatter picture, a miss summary, 3 links, a record, a calendar, 9 badges, 2 collections, a manual, a timetable and two tables.

Four facts from the code [seen] that shape the advice:
- The last half meter plays at half speed **only when the putt is going in** (`rolling.js`, `cut` stays infinite on a miss). The slow motion gives away the answer.
- The phone buzzes for 25 ms when the ball drops. No iPhone browser does this (section 3).
- Sound starts off. So on an iPhone most players get neither sound nor buzz, and the picture has to do all the work.
- Ball colors open at 3, 7, 14 and 30 days **in a row**. Badges mostly count rounds, which is kinder.

## 1. The result screen

| Finding | Source | Strength | What Nine Greens should do |
|---|---|---|---|
| Wordle's ending has an order: tiles turn over one by one, one word of praise ("Magnificent"), the row bounces, then a new screen with one badge picture and one line: "You got Wordle in 2!" That screen began to fade in about 4 seconds after the last guess | We played one round, 2027-01-02, nytimes.com/games/wordle [seen]. The site then blocked our scripted browser as a robot, so we did not see its lower half or its share button | fair | Ball drops, one word, then a clean screen with one big thing and one line. Not a scroll of everything |
| Wordle keeps stats behind a small bar-graph icon at the top, during and after play | Same round [seen] | fair | Record, calendar, putt map, averages: behind one "My stats" button |
| Connections shows a share screen and a full stats screen, with stats also behind a toolbar icon | digitaltrends.com/gaming/nyt-connections-new-stats-feature [o]. The layout was not described | weak | Same: share and stats are two places |
| Duolingo splits the end of a lesson into steps: points, a small celebration, then a full-screen streak flame after a tap. The streak step comes on the first lesson of the day | duolingo.deconstructoroffun.com/mechanics/streaks [o], a teardown by outsiders | weak | One idea per beat. Show streak news once a day, after the first counted round |
| Duolingo's big shows are for milestones. Ordinary days get a plain count-up | Same teardown [o] | weak | Fireworks stay rare. A normal round gets a count-up |
| The milestone show was redrawn because the old one lacked energy. Duolingo says more people then kept streaks, with no number | blog.duolingo.com/streak-milestone-design-animation [o]. Others quote +1.7% on day 7 [x]. Duolingo's post does not give it | fair that it helped, weak on size | Spend the art time on the few big moments |
| On Chess.com 80% of people who review a game do so after a win. The team had expected losses | lennydistilled.pages.dev/guests/albert-cheng [o], a growth lead quoted in a podcast | fair | Never open with what went wrong. Offer "See my putts" as a tap, and do not push it after a bad round |
| Balatro hides the score preview: "the game is more fun when you set up your Rube Goldberg machine and watch it go" | gmtk.substack.com/p/balatros-cursed-design-problem [o], the designer quoted | fair as a maker's reason | Let the handicap land as a surprise. No running handicap, no formula before or after |
| Candy Crush and Angry Birds boil a level down to one to three stars | candycrush.fandom.com/wiki/Stars, tvtropes.org Angry Birds [x] | weak | One grade a child could read. Ours is the handicap plus its nickname |
| Rovio's sound designer called the win sound the hardest: very rewarding, and heard over and over | asoundeffect.com/?p=23731 [x] | weak | The end-of-round sound must be short enough to hear daily |
| Mario Kart Tour lets players tap to speed up the results | mariowiki.com [x] | weak | A tap anywhere skips to the finished screen |
| Desert Golfing has no result at all between holes: no menu, no fade, no stars. The score ticks up and the camera slides on | reverseshot.org/features/1927/desert_golfing [o] | fair as description | Cut what stands between holes (section 2) |
| Every What the Golf level ends on a punchline that lets the tension go. "Laugh WITH the player and not AT the player" | ing.dk, article by its game director [o] | fair as a maker's reason | The nickname is our punchline. Give it room and its own beat |
| How a casual game ends changes how hard it felt. Effects on fun and wanting to replay were mixed | Gutwin and others, CHI 2016, doi 10.1145/2858036.2858419 [x] | fair, mixed | Do not promise that a better ending brings people back. It makes the round feel better |

**The result in beats** (judgment, built from the rows above). Total about 3 seconds, and a tap skips it.
1. 0.0 s: the nine hole tiles turn over in a row, 100 ms apart.
2. 1.0 s: putts count up.
3. 1.6 s: the red tile lands with the handicap. The nickname and its joke follow.
4. 2.4 s: the famous golfer slides in.
5. 3.0 s: Share, and one next thing. Everything stops moving.

This is the order things arrive, not where they sit. The red tile still sits at the top, as game-rules.md has it.

Not found: a breakdown of the end screens of Golf Clash, Super Stickman Golf, Mario Kart or Coffee Golf, and no published test of how many items a result screen should hold.

## 2. The first 30 seconds

| Finding | Source | Strength | What Nine Greens should do |
|---|---|---|---|
| The maker of Plants vs. Zombies: at most eight words on screen at once, and "make it not feel like a tutorial at all" | George Fan, GDC 2012, gamedeveloper.com/design/gdc-2012-10-tutorial-tips-from-i-plants-vs-zombies-i-creator-george-fan [o] | fair: one expert, a hit game, no test | First visit: "Pull back. Let go." Nothing else to read |
| Same talk: do, don't read. Spread the teaching out. One try is often enough | same [o] | fair | Hole 1 teaches the pull, hole 2 the break, hole 3 the map. One idea a hole |
| Same talk: give a tip only to a player who is getting it wrong | same [o] | fair | Explain the arrows after a miss on the low side. A player who reads it right never sees the line |
| Same talk: a useless message teaches people to ignore all of them | same [o] | fair | Drop "This one counts" and the Saturday note from play |
| In a test of 45,000 players, tutorials did nothing clear in two simple games | GAMES_RESEARCH.md, source 21 | strong | Take the Tutorial button off the first screen. Keep it in the menu |
| Golf Clash teaches by trial and error, and grades each shot in a word | gameanalytics.com/blog/golfclash-swing-success [o] | weak: one review | Keep a word on every putt |
| What the Golf puts the hard part early in a level, so nobody fails at the finish | ing.dk [o] | fair as a maker's reason | Open on a putt most people make. Hole 1 today is 8 feet. Test 4 or 5 feet |

Not found: any public figure for how many players leave per second of waiting or per line of text. Our ten-second goal to the first putt is judgment.

**Between holes:** Sudden Death already tees up the next putt by itself in 1.1 s [seen]. Today's nine waits for a tap after every hole. Let it move on by itself after a hole, with a tap to go sooner. Judgment, backed by Desert Golfing.

## 3. Making a putt feel good

| Finding | Source | Strength | What Nine Greens should do |
|---|---|---|---|
| 3,018 players, one game at four levels of effects. None and extreme both did worse than medium and high on play time and enjoyment | Kao 2020, doi 10.1016/j.entcom.2020.100359 [x] | strong, another genre | Turn effects up from today, and stop well short of everything at once |
| 1,699 players: effects tied to doing well raised skill, control and curiosity. Simply louder effects lowered them. Curiosity was the only thing that predicted how long people chose to play | spiral.imperial.ac.uk, 253c32f5-d124-4a23-88b5-9aaaf114608d [o] | strong, another genre | Scale the show to the putt. Small for a tap-in, big for a bomb. **Protect the "will it drop?"** |
| Players rated a game with extra effects higher, and played it worse | adk.elsevierpure.com, "Good feedback for bad players" [x] | fair, early study | Nothing moves while the player aims |
| Peggle zooms in as the ball nears the last peg. Its simple "Extreme Fever" and Ode to Joy began as placeholders, and players liked them better than wilder ideas | en.wikipedia.org/wiki/Peggle [o] | fair as history | Zoom and slow down for **every** ball that gets near the cup, in or out |
| 38 players: any buzz beat none. Strong and light buzz scored about the same | uwaterloo.ca/haptic-experience-lab, juicy haptic design [o] | fair, small | One short buzz is enough. Do not build patterns |
| `navigator.vibrate` works in Chrome on Android, after a touch | developer.mozilla.org Navigator/vibrate [o], caniuse.com [x] | strong | Keep it. Treat it as a bonus |
| iPhone: Safari never had it. The hidden-switch trick worked from iOS 17.4 to 26.4, and its own author says Apple closed it in 26.5 | unpkg.com/ios-haptics@3.1.1/README.md [o], rapidtoolset.com ios-haptics-tester [o]. Apple's notes do not confirm it | fair | Do not build the trick. On iPhone the picture and the sound carry it |
| People feel a reply as instant up to about 100 ms | kirsturino.github.io, gamefeel1 [o], citing common figures | weak source, widely repeated | The ball moves, and the tap sounds, on release |
| Near misses and the urge to play on: one review plus tests found no effect, a 2024 set of registered tests found one | Pisklak 2020, PMC7214505 [x]. Palmer 2024 [x]. All slot machines | contested | Show real near misses honestly ("Lipped out"). Never fake or nudge one |

**Times taken from live products and our own code**

| Moment | Time | From |
|---|---|---|
| Key press pop | 100 ms | Wordle's style sheet [seen] |
| One tile turning over | 250 ms to close, 250 ms to open | Wordle [seen] |
| Winning row bounce | 1,000 ms | Wordle [seen] |
| Wrong-word shake | 600 ms | Wordle [seen] |
| Badge popping in | 400 ms, after a 250 ms wait | Wordle [seen] |
| A panel sliding in | 200 ms | Wordle [seen] |
| Ball falling in the cup | 420 ms | ours, `rolling.js` [seen] |
| Fireworks | 2,900 ms | ours, `sparks.js` [seen] |

**A ladder for holed putts** (judgment; the times follow the table)

| Putt | How often | Show | Time |
|---|---|---|---|
| Second putt or tap-in | most holes | Cup sound, the tile fills | under 0.5 s |
| One-putt under 10 ft | often | Word, three notes, tile pops | 0.8 s |
| One-putt from 10 to 19 ft | sometimes | Flag wiggles, small burst | 1.2 s |
| 20 ft or more | rare | "Bomb!", big burst | 1.8 s |
| Famous putt holed, or a new best | rarest | Fireworks | 2.9 s, tap to skip |

A miss gets one or two words ("Just short", "Lipped out") and the next putt, in about a second. Today it takes 2.1 s.

## 4. Coming back tomorrow

| Tactic | Evidence | Strength | What Nine Greens should do |
|---|---|---|---|
| Streak | Duolingo tests, in GAMES_RESEARCH.md. Also: one lesson a day beat a streak built on points, which confused people (Lenny's streak page, below [o]) | fair to strong, a learning app | One counted round keeps the streak. Say it in a flame and a number |
| Streak freeze | Small, real gains (GAMES_RESEARCH.md, 8 to 11). One essay says a repair can also weaken the pull [x] | strong, small | Keep the one free missed day. Show it as good news: "Saved your streak" |
| Asking for a commitment | Duolingo says "Commit to my goal" beat "Continue" on a button | lennysnewsletter.com/p/behind-the-product-duolingo-streaks [o]. Fair, no number | Word the last line as a plan: "See you at Memorial Park" |
| Head start toward a prize | 300 car wash cards needing 8 visits each. With two free stamps 34% finished, without 19% | Nunes and Drèze 2006, msbfile03.usc.edu [x]. Strong for one field test, not a game | Start the first medal part filled: the first round counts toward it |
| Speeding up near the prize | Coffee card buyers came faster near the free cup, then slowed after it | Kivetz 2006, business.columbia.edu [x]. Strong, not a game | Show the **one** closest prize. When it is won, show the next at once |
| Badges | A marketplace was busier in the year after badges came (1,410 users before, 1,579 after). Not randomized. An earlier randomized test found little overall | webpages.tuni.fi/gamification, Hamari [o], [x] for the earlier one | Fair, mixed. Keep them, make them pictures, and do not expect them to carry return visits |
| Leagues of similar players | Learning time up 17% | lennysnewsletter.com/p/how-duolingo-reignited-user-growth [o]. Fair, a company's own number | Later: a friends board first. We have groups already |
| Daily quests | No published test found | none | Do not add a quest list. "Play all three today" is enough |
| Unlock ladder | No test found for a daily game | none | Judgment: open ball colors by rounds played |
| A borrowed mechanic | Duolingo copied a move counter from a hit puzzle game. No change at all | same Lenny article [o]. Fair | Copy the reason a thing works, not the thing |

**What makes people resent or quit a game**

- 178 players on daily rewards: most liked them. Some called them "a chore" or "like a job", and losing a streak after 8 or 9 days felt "pretty bad". The authors advise streaks that survive a missed day, prizes that can still be won later, and no locking of play behind rewards. Frommel and Mandryk 2022, doi 10.1145/3549489 [o, read in full]. **Fair.**
- One player there, on login rewards: if the game is fun, people "won't have to be 'manipulated'". The reward must sit on top of a good putt.
- Golf Clash's timed chests and entry fees put off casual players (gameanalytics review [o]). **Weak.**
- Ads after each hole, lives, bots and random shots: player reviews in GAMES_RESEARCH_2.md. **Fair.**

So avoid: prizes that vanish, guilt lines, a lost streak shown in red, countdowns as pressure, and anything that blocks play.

## 5. Menus and the screen in play

| Finding | Source | Strength | What Nine Greens should do |
|---|---|---|---|
| NYT Games cut its bottom tabs from five to three after trying several counts. Games, Stats, Leaderboard | techcrunch.com/2024/03/07/nyt-games-redesigned-app-boost-discovery-simplify-navigation [o] | fair | Three places: Play, Trophies, Friends. All game modes sit inside Play |
| Its game cards show progress once a game is started | same [o] | fair | Each mode card says one thing: "Play", or today's score |
| Wordle's front page is a logo, one sentence and a Play button, with two smaller account buttons | nytimes.com/games/wordle [seen] | fair | Our front page: name, one line, Play |
| Golf Clash: big type, bold pictures, clear buttons. The reviewer warned that added features would crowd it | gameanalytics.com [o] | weak | A new feature never adds a row in play |
| More choices hurt most when the choice is hard and people do not know what they want. Another review found no average effect | Chernev 2015, 99 results. Scheibehenne 2010, 63 results [x] | contested | The case for fewer modes on a first visit is that new players know nothing yet |
| Microsoft's game guide: phone targets of 15 mm, and text that works out near 27 px on a recent iPhone by our own sum | learn.microsoft.com, guidelines 101 and 107 [o] | fair: a guideline, stricter than most games | Main button full width and 56 px tall or more. In play, 17 px or more for anything that must be read (judgment) |
| 49% of people seen used a phone with one hand | GAMES_RESEARCH.md, source 24 | fair, dated | The main button sits in the bottom third, in the same spot on every screen |

**In play, keep five things** (judgment): hole number, putts so far, length with uphill or downhill, the map, the menu. Sound goes in the menu, plus one offer after the first holed putt: "Sound on?" The nine tiles fold to dots. Mode buttons leave the screen once a round starts.

## 6. What juries score

| Jury | What it scores | Source | What it asks of us |
|---|---|---|---|
| Webby, Games | Visual design, functionality, innovation, quality of craft (sound included), overall experience | webbyawards.com/judging-criteria [o] | Fast load, access for all, and sound a juror will hear |
| Apple Design Awards 2026 | Delight and Fun, Inclusivity, Innovation, Interaction, Social Impact, Visuals and Graphics. The Interaction game won for "effortless swipe-to-move controls" | apple.com/uk/newsroom, June 2026 [o] | For App Store apps, so not open to us. A useful bar for the pull-back |
| IGF, Design | Mechanics, level design, difficulty balance | igf.com rules, 2024 text [x] | Choose the nine holes as a run with a shape |
| Playlin | Innovation, design, player impact. No detailed rubric published | Playlin's awards page [x] | Be the daily putting game on real greens |

**Strong** that these are the published words, except where marked [x]. **Not known:** how juries weigh them. None scores depth of data. Real surveyed greens count as innovation only if a player can feel them.

## 7. Against the rules we have

Backed by this evidence: one button, no formulas, the next prize, rare things loud, a forgiving streak, medals visible from the start.

Push back on three points in docs/design/game-rules.md:
1. **Eight blocks on the result is still a lot.** Put the first four on the first phone screen. Friends, next game, prize and tomorrow come after Share, and only the prize and one next game need a picture.
2. **45 words in play is generous** beside Fan's eight. Hold the first hole of a first visit to 20, labels included.
3. **"A shake where the phone has one"** covers Android only. Design the drop so it lands with sound off and no buzz.

## (a) Rules for the game

Each can be checked by looking at the screen.

1. One big button on any screen. It is pink and in the bottom third.
2. The first hole of a first visit shows 20 words or fewer. Other holes, 45 or fewer.
3. The result's first phone screen shows 40 words or fewer and four things: putts with the nine tiles, handicap with nickname, the famous golfer, Share.
4. No formula, average, decimal or source anywhere in play or on the result.
5. No sentence over 12 words.
6. A new player can putt at once. Nothing has to be read, closed or chosen first.
7. One new idea a hole, and help only after a miss it would have fixed.
8. No mode buttons while a round is on.
9. Slow motion starts for every ball near the cup, so it never tells the player the answer.
10. The rarer the putt, the bigger the show. No show is over 3 seconds, and a tap ends it.
11. Nothing but the green moves while the player aims.
12. A miss gets three words or fewer, then the next putt.
13. One next prize on the result, as a picture with its progress.
14. Nothing earned is ever taken away, and a lost streak is not mentioned.
15. Every moment works with sound off and no buzz.

## (b) Build list

Ranked by player impact over effort. All of the ranking is judgment. "Has" is what the game can already use.

| # | Build | Has | Effort | Why |
|---|---|---|---|---|
| 1 | Cut the result to four things, and put the rest behind "My stats" | `after.js` fills each part by id | small | Sunny's main complaint. 1 |
| 2 | Slow motion and zoom for near misses too, with "Lipped out" | `rolling.js`, the cup view | small | Today it gives the answer away. 3 |
| 3 | First visit: no modes, no tutorial button, "Pull back. Let go." | the thumb demo, `newcomer()` | small | 2 |
| 4 | Next hole comes by itself | Sudden Death does it in 1.1 s | small | Nine waits fewer a round. 1, 2 |
| 5 | Reveal the result in beats, tap to skip | tiles, fireworks, notes | medium | 1 |
| 6 | The ladder of shows for holed putts | `burst`, "Bomb!", three notes, fireworks | medium | 3 |
| 7 | One closest prize on the result | `badges()` gives how far along each is | small | 4 |
| 8 | Ball colors by rounds played, not days in a row. Keep all that are open | `TINTS`, rounds in `stats()` | small | 4 |
| 9 | Offer sound once, after the first holed putt | `sound.js` is built | small | iPhones have no buzz. 3 |
| 10 | Trophy room: medals as pictures, courses, famous putts, golfers met | the record, badges and collections | medium | 4, 5 |
| 11 | Mode menu of picture cards behind one button | `onward` cards | medium | 5 |
| 12 | Open on an easier putt and end on the famous one | the lengths in `greens.js`. Scores and parity tests change with it | medium, risky | 2, 6 |
| 13 | Friends board after Share | `groups.js`, `friends.js` | medium | 4 |

**Measure after launch:** share who finish hole 1, share who finish hole 9, share taps per finished round, second game the same day, and return the next day. Compare with the weeks before. None of the numbers in this file predicts ours.
