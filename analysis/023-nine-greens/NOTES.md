# 023 build notes

The first drafts and attempt 1 are cut to their lessons. The full text is in this file's history, at `817ae75`. Lines cut from the next four sections on 2026-12-31 are at `8a557f1`.

## The spec and attempt 1 (2026-12-29)

- Sunny asked for real greens, both maps, the QB Dimes loop (QB_DIMES.md), a new nine each day and a database behind the rank. The conductor turned down the researcher's quiz on golf odds and kept its two warnings: no handicap from one round, no thumb over the line.
- **Data.** Fairways can be OpenStreetMap relations. The USGS catalog lists some surveys its image service hands out empty, so the script takes the newest that answers. A survey can be older than the green. Nine courses qualify, with none to spare; the ones dropped and why are in `greens/courses.py`. No rule was loosened.
- **The view.** Paint ground solid from far to near, so a hump hides what is behind it. A shape cut behind the camera follows the ground along the cut.
- **The arrows.** One arrow for each 1% can be counted; one arrow of growing size cannot. Each square moves the ball about the same amount, since it loses speed at a steady rate.
- The score service is its own Worker: the site's build token lists no D1 permission (S42), so a database there could break the site's deploy.
- A putt counts at release (contract, decision 15): `book()` in `play.js` saves the stroke before the ball rolls.

## The read fixes and the gate on PR #211 (2026-12-29 and 30)

Cut to the lessons. The tables and figures are in this file's history, at `af69115`.

- An arrow is worth 1 inch under 8 feet, 1.5 to 14 and 2.5 past that, since a ball that rolls longer breaks more. Holed by the count at the right pace: 102 of the 207 regular first putts, 54 before. `tune.mjs count` and `levels` print the figures. All come from simulated players, and the thumb sizes are guesses.
- Aim advice is in inches at the hole. "Missed low" and "Missed high" name the side. "Level" names the side a putt breaks to.
- A caller says which map it draws: the size alone mistook a full map for the small one. `check.mjs` counts the arrows.
- `parity.mjs` tests putts in 36 directions, since a swap of x and y passed when all ran along x.
- `results/nines.csv` is kept by hand, though `CONTRACT.md` lists it under the export. [SPEC_2.md](SPEC_2.md) is the spec of the second release.

## Three reviews, the release and its first two follow-ups (2026-12-30)

Cut to the lessons. The full text is in this file's history, at `cfe79d3`.

- A new player most often lands past 30. The result there says "Closest on our list" and names one of a few people.
- `greens/build.py calendar` trades a day's 9th when the Saturday mix would hold two greens from one course.
- `PEOPLE.md` names nobody who is off the list. Its "Weak rows" says which numbers are thin. It does not say what a search found about anyone on it.
- **Heights.** The view gives up room for the rows around it, by the tallest version of the page: a first putt has two more links, and a narrow phone has a two-row line over a famous putt. On the 9th a phone names the golfer alone.
- **Left as it is.** The source line sits below the first screen on a phone under 706 px tall and at 1024 x 768.
- **Not verified.** On an iPhone (the 400-day cookie, the share sheet, the back button), a real thumb behind the scale, and the rank on a real day with 50 rounds or more.

## After Sunny played it on a phone

Cut to the lessons. The full text is in this file's history, at `376e49c`, and for the last two lines at `4388af0`.

- 2026-12-30. The row of games has one place, in play and on a result: at the top, and under the view on a phone held sideways. It used to jump from 745 to 49 px on a phone.
- The maps on a phone open in a box over the green. A tap on the green goes to the next hole after 0.7 seconds, and never ends the round.
- **No disclaimers.** Sunny asked for the result to be said straight, as cheeky as the X posts. The folds say how the scale works and where each number comes from. This replaces the contract's line on the caution beside the result.
- The eye stands in one spot behind the ball, so a long putt looks long. `tests/camera.test.mjs` holds it on all 526 putts.
- The arrows of the cup's own square sit 0.34 m to the side. `netRows` counts squares from the cup: `a === cam.L` failed on a rounding error, and its test passed because it used `cam.L` itself. The pictures showed it.

## The aim is the player's to find

- 2026-12-30. Sunny: "in the game we shouldnt be giving away where to aim ... the fun is to figure out where to aim". The help line said "This one is straight. Aim at the cup." or gave inches for each arrow, and the tile said "Level, breaks right". Both are gone from today's nine and the famous putts. The line now says the arrows point downhill, and the tile gives the height alone: "Level with the cup".
- Practice still coaches the aim, since it is a lesson and nothing counts.
- The level scale was set with simulated players who follow the count. Without the number on screen, real scores may run higher. Check the scale against the first real rounds.

## The story of a famous putt fits its rows

- 2026-12-31, conductor. `nine-greens-check.mjs` opens every famous putt at 12 phone sizes, where it used to see only the day it ran on. Left as it is: at 320 x 568 the help row of six famous putts ends 15 px below the screen. 2027-01-02: on Saturdays the line over the sign wrapped at 359 to 375 px and pushed the help row up to 16 px below short screens. **First wrong step:** the Saturday words were longer than the weekday's, and the check read only its own day. They are now as long, and the check sets the clock to a Saturday and to every course. Also left: at 320 x 568 the help row of a round under way ends 26 to 42 px below the screen on every day.

## Arrows from the first putt, and more golfers

- 2026-12-31. The arrows show from a new player's first putt; off, they read as a broken page. Eleven people joined from 15 up ([PEOPLE.md](PEOPLE.md)). A level widens until its people are of two kinds.

## Easier, on purpose

- 2026-12-31. Players said the controls are tough, the game is too hard, and golfers read aim in cups. Sunny ordered the work, asked for it live the same day, and set the gimme: "putter length is a typical gimme range so 3ft is good".
- **First wrong step of the controls:** the aim was an angle. One px of thumb turned the line as much on a 35 footer as on a 4 footer, so the longer the putt, the less room the thumb had. Now sideways travel moves the end of the line at the cup. A thumb that slips as it lifts is read from where it held still.

  | Room for the thumb, px in total | 8 ft | 14 ft | 25 ft | 35 ft |
  |---|---|---|---|---|
  | Before | 5.3 | 2.8 | 1.5 | 1.3 |
  | After, with the rules below | 17.6 | 9.6 | 5.7 | 4.5 |

- **The rules** (`RULES` in `greens.js`, `tuning/rules.csv` has each step): Stimp 9, a 3 foot gimme, and a hole that takes the ball from 1.3 times as far out up to 8 feet, fading past that. The Major keeps its rules and gets the new pull.

  | Simulated players, regular nine | Before | After |
  |---|---|---|
  | First-timer, putts | 18.17 | 16.82 |
  | First-timer, holes with three putts or more | 14.8% | 6.9% |
  | First-timer, rounds with one of those | 81% | 51% |
  | Good reader, putts | 13.19 | 12.22 |
  | Good reader, perfect rounds | 0.06% | 0.47% |

  The players are guesses. No real thumb was measured. Stimp 8 with the same cup gets three putts under 5% of holes, but it lets perfect rounds past 1 in 200, so the evaluator moved the bound to 7.5%.
- **The scale** past row 1 is ours alone, since the game is easier than a real green. The page says so.
- **A round keeps the rules it began with** (`round.rules`). On the first day of new rules both kinds of round reach the score service, so the page compares nobody that day (`mixedDay()` in `after.js`).
- **Cups** count from the edge of the hole (S44). The experts there disagree, and How to play says which way we count.
- **Sound** is made in the browser and off until tapped. Nobody has listened to it: the checks read levels, lengths and clicks.
- 2026-12-31, conductor. With Google Fonts blocked, the first heading on a phone ran 59 to 214 px past the screen, since `white-space: nowrap` held the wider fallback font on one row. It wraps now. `nine-greens-check.mjs` measures it at 31 phone widths, with our font and without.
- Not verified: a real screen reader.

## After the gate on PR #252

- 2026-12-31, conductor. The famous putts' spots were picked at Stimp 10, and three notes in the fold printed a break worked out there. **First wrong step:** the numbers were typed into `greens/famous.py` with no test at the speed the game is played at. At Stimp 9 Scott's needs 7.8 in and not 8.7, Rahm's 5.1 ft and not 6.2. Spaun's was wrong too, which the gate did not list: 10.4 ft and not 11.5. The notes now say what the green does at Stimp 9, and `test_famous.py` holds each printed number to `RULES[-1]`.

## The 3D green

- 2026-12-31. `site/nine-greens/gl/` draws the green in WebGL2 in one pass. `scene.js` stays the 2D view and the truth: it takes the pointer, sets the aiming camera, and draws the arrows, the aim line and the numbers over the 3D ground, so both views put them on the same pixels. `play.js` does not know which one runs.
- **`GL_ON` in `gl/on.js` turns 3D off for everyone.** `?view=2d`, `?view=3d`, `?q=0` to `4` and `?fps=1` are for tests.
- **No phone has run it.** The page protects players by itself: it times unseen frames before 3D shows, starts at a modest level, steps down when a putt was slow, and never steps up again on that visit. No WebGL2, a software renderer, a shader error, a lost context or slow frames at the lowest level all land in 2D with the round intact.
- **The first hole used to change from 2D to 3D on screen.** `front.js` drew the 2D green at once, waited for the page to go idle, warmed 3D behind it and faded it in about 1.4 seconds later. On the first hole of the day the opening's dark lines came over a finished green, which read as a reload. Now the green is covered until 3D is ready, has failed or is 4 seconds late, and late 3D waits for the next hole. The loading starts with the page, not after it.
- The hole is drawn at its real size, so "Left edge" on the tag is the edge. The first draft drew it 1.3 times as wide at every length, and on long putts, where the help fades, balls rolled over the drawn hole and stayed out.
- The tally does not count which level players end up on. Its Worker refuses unknown events, and the About page lists what we count.

## The finish

- 2026-12-31. `finish.js` runs two shows and says in `data-show` on `#game` which one is on. What they draw is in `finish/`, loaded late. A show that is not ready in time does not run, and nothing waits for one.
- **Fireworks** go up for a one-putt on the famous 9th of a round that counts, and for a new best round. A round under the easier rules needs an earlier one under the same rules to beat, and it must beat the harder ones too, or everyone's first easy round would be a best (`newBest()` in `record.js`). Four shells, since more than three flashes in a second can harm some people.
- **The opening** uses a copy of the ground's program with the lines added, so the everyday program carries nothing for it. Its two places in the shader text are held by `tests/finish.test.mjs`.
- `gl/` stays under 90 KB: the hooks took the room of parts nobody read.
- `share.png` and `view.webp` are hole 8 of January 7, 2027 (Cog Hill, 35 feet) at `?view=3d&q=4`, with reduced motion on. `share-cards.mjs` draws the 3D view when the address asks for `view=3d`.

## First-time players and replays, 2026-12-31

- Sunny asked for a tutorial that teaches the basics fast in place of practice. It dropped the count of the arrows, which took four lines. The ring still sits where the count says to aim.
- The mode is still `practice` in the code, the address and the daily counts, so old links work.

## The level adds up, 2027-01-01

- Sunny's friend asked why 21 and not 11 with two putts more and a closer miss. The code was right: a putt was worth 5, and both misses were past the 2.1 feet where a miss stopped counting. The rule was the fault, since the page printed a number that no longer moved the answer.
- Row 3 is putts plus average miss. Their rounds read 13 and 8 on it. `scale.mjs` compares it with the older scales, and `tuning/scale.csv` has the figures.

## After the check of #258, 2026-12-31

- `puttLine` goes on the page through `keep()`. Do not use a no-break space there: the page reads it back as `&nbsp;`, so `showNext` would make the buttons again each time and lose the keyboard's place.

## Cups again, and a picture to share, 2027-01-01

- Sunny: "The aim should default to cups not inches." **First wrong step:** the default was cups all along. The switch is one tap, and the tap was kept for good under `unit`, with no way to tell a pick from a slip. The setting is now `aimIn`, so every stored "inches" is dropped once and a later pick stays. 2027-01-02, asked a second time: that fix cleared the slip and left its cause. The row read "Show my aim in cups", and a tap on it stored inches. Cups and Inches are now two buttons with the picked one lit, and the setting is `aimUnit`, which drops the stored inches once more. Slopes and distances stay in inches, as Sunny wants. The count in How to play is now given in cups too.
- Sunny: the share button should put an image on the clipboard, for iMessage and Messenger, in the way of Spotify Wrapped. Three designs ran on one brief with eight real rounds: a type poster, a green as a contour poster, and a board of nine tiles. The contour poster won at the size of a message bubble: its picture changes with the day, and the scores stay numbers.
- Safari takes a picture only as a promise handed over during the tap, so `share.js` awaits nothing before `clipboard.write`. Where the clipboard takes no picture, the box says to press and hold it. A phone also gets "Send the picture", which opens the share sheet with the picture and the friend's link.
- `scripts/design/nine-greens-share-check.mjs` reads the real clipboard. Planted faults it caught: words on the clipboard in place of the picture, and `dd.js` copying at the same time.
- Played on real iPhones, and it runs without a stutter (our own rounds, reported 2027-01-02). Not verified: a paste into iMessage or Messenger, and the browsers inside X and Facebook.

## Getting people to the other games, 2027-01-01

- Sunny: the buttons for the games do not read as buttons or as games, and a player who finishes today's nine should be asked to play the famous putt or The Major. New tools are on hold; the game is the focus.
- **Where we stood**, from the tally and the score service on 2027-01-01, about three days in, our own visits among them. 116 views of the page, 57 starts of any game, 26 of them today's nine, 16 of those finished. 12 players: 7 played a famous putt, 4 The Major, 5 neither. 2 shares. Too few to rank anything. About half the views led to no putt, some of them by players back to look at a result.
- **What we expect to move:** starts for each view of the page (the ghost thumb), famous and Major starts for each finished nine (the row and the buttons under the result), and players with a second day (the next color). Read them on the Monday scoreboard once 30 players finish a nine in a week.
- The old bar used the switch part from `dd.css`, which everywhere else picks a setting. That is why it read as tabs.
- `done` keeps three days, so the older nines on offer stop at the day before yesterday. Going further back would offer a nine again after it was played.
- Conductor, the three notes from the gate on #270. **Before the fonts load:** the names used a wider font and ran up to 47 px past their buttons on a phone. A stand-in at 58% is as wide as League Gothic. **Held sideways:** the first putt left 47 px blank over the row of games. It now starts right under the green. Its states still need a flick, since showing them would take 57 px of the green's 330. **The laptop's first help line was right.** It says "Drag back" and names the keys when the browser reports a mouse. Headless Chrome reports none without `--blink-settings`, as in `page.mjs`.

## One version for each deploy, 2027-01-01

- Conductor, the follow-ups from the gates on #265, #266 and #267.
- **First wrong step:** the page named its scripts and not their version, and for a minute or two in a deploy the host answers with files from both. One mix stopped the game on a missing export. Another kind runs: an old `greens.js` under a new `play.js` scores a round by the old rules and shows nothing.
- A version in the address does not help. The live host answers `service.js?v=test1` with the same file, so an old server answers a new address with the old script.
- The page now holds the SHA-256 of each script in an import map, and the browser refuses one that does not match. The page loads again after 2, 4, 8 and 16 seconds, then takes the scripts as they come, so a wrong hash costs 30 seconds and never the game. A browser that knows no hashes still loads again on a missing export, but runs the quiet kind of mix.
- **After an edit to a script of the game, `dd.js`, `makeputt.js` or `putt.js`, run `node scripts/seo/game-files.mjs`.** That covers `GL_ON` too. `npm run test:org` fails without it, in CI as well.
- `scripts/design/nine-greens-deploy-check.mjs` plays six deploys. The old page fails four of them.
- Not covered: `nine.css` and the files in `data/` carry no hash.
- The levels fold: the sum, then the table, then the two other paragraphs, so the 11 to 15 row shows at 390 x 844. The columns stand at least 11 px apart from 320 px up, and no phone scrolls the table.
- The share box held sideways: the picture on the left, the buttons on the right.

## Sudden Death, 2027-01-02

- Sunny put the game first. After a nine, a famous putt and The Major a player had nothing to do until midnight, and players of other daily golf games ask for more play in their reviews.
- **Moving the ball up a putt's own line** gave fair putts at every length with no new data. Random spots would have needed a check for each one.
- Under simulated thumbs, putts from 3 to 12 feet fall from 99 to 43 of 100 for a regular player, so a foot at a time needed no tuning.
- `free()` in `play.js` names the two games that leave nothing behind. A new one of that kind goes there.
- Sunny, the same day: Sudden Death was missing from the row. It shared the last place with the tutorial, and a browser with no finished round got the tutorial, so a new phone, a private window or cleared scores hid the game. It now has its own place, and a phone leaves the tutorial out. Measured with five buttons: names ran past their buttons at every width tried from 320 to 430 px. The gate found 13 controls on a phone held sideways once #297 added "To the hole", so the tutorial leaves the row there too.
- Not verified: a real phone, and how often anybody comes back for it.

## No luck in a putt, 2027-01-02

- Conductor, #283. The claim held when tested: the ball's path is the same twice, and a change of 1 part in a trillion in the launch speed, which stands in for a browser that rounds another way, moves no ball by a millimeter.
- The issue asked for "the same pull rolls the same way for everyone". The same thumb travel reaches another distance on a taller screen, so the page says "the same line and distance".
- Found on the way: the games page still gave today's nine as 10 stimp. It is 9 since 2026-12-31.
- Not verified: Safari. Both browsers in the check are Chrome.

## Play your friends, 2027-01-01

- Sunny: friends should be able to play each other, one to one and in a group chat. A stranger online waits until more people play.
- **What was missing:** a shared score already carries the sender's card, but only the friend learns who won. A group of two closes that gap, so a challenge and a group chat are one thing with one link.
- **What a board costs.** The first version joined the members to `rounds`, 219 rows for a board of eight. Boards, not rounds, then set how many people the free plan holds: 9,900 rounds a day, down from 30,437. Measured on D1, in order: one seek a day 148, the cards in the member's row 20, no sort in SQL 12, two seeks joined 10. One row a member is the floor. The cards are a copy, so `groups.test.mjs` plays 12 random histories and compares each board with `rounds`.
- **Permission calls** were the next limit. A browser asks before each JSON call to another host, and never for `text/plain`.
- **One owner for who is in what.** The first page kept it in four places and let `/round` and `/groups` both write it. A reviewer found ten faults, most from that: a late answer undid a join, a second tab kept a group it had left, a deletion left its board. Now the browser's list is the truth, only an answer about groups writes it, and the calls go one at a time.
- **Who won is worked out on the page**, from the cards the service sends. The page ships with a merge and the service needs a deploy by hand, so the rules that may change sit on the page's side.
- **The page waits for the service.** It offers groups once `/round` answers with `groups`. Merged before the deploy, it shows nothing new. Codes kept by the service also bring a player's groups back after Safari clears the browser.
- **Found by the check:** the board can arrive before the greens do, and the first version stopped on a round that was not there yet.
- Names are escaped on the page and limited by the service. The check has a service that sends HTML as a name.
- Not built: playing a stranger, removing a member, a board that refreshes while it is on screen, messages when somebody plays. The chat does the last one.
- Not verified: the share sheet on an iPhone, and a link opened inside the browsers of iMessage, WhatsApp or Instagram. Those keep a memory of their own, so a player may be a stranger there until they join again.

## Come back tomorrow, 2027-01-02

- Sunny: after a round, make it clear that there is a new course every day, and get players to the other games.
- **Where it stood.** Both were on the result already, and quiet. "Tomorrow: Torrey Pines North" was a line of text under the replay. The replay was a solid white button, the brightest thing under "Share my score", and the games above it were dark with an outline.
- **Now:** a heading over the games, "2 more games today". Under them a card, "A new course every day", with tomorrow's course, its city and the time left in a tile. The streak and the next color sit in the card, since they are reasons to come back too. After a famous putt the card names tomorrow's putt and the new nine.
- After midnight the card says "The new course is open" with a button. It was a link in a line of text.
- The replay is a link at the end, beside "Play yesterday's nine". "Play your friends" comes after the card.
- On a 390 px phone the card starts at about 800 px, one short scroll down. The share button and the games' heading keep the first screen.
- **What we expect to move:** famous and Major starts for each finished nine, and players with a second day. Replays should fall. Read them on the Monday scoreboard, as in "Getting people to the other games".

## The trophy room, and less given away, 2027-01-02

- Sunny: the page said the levels twice, listed the golfers a level can match, and told how each famous putt breaks. Players stay at the top, so badges and records belong in a box that opens there.
- **Where the button sits.** Bottom left on the green. A row of its own would have taken 50 px from the green on every phone. The Stimp chip moved up over it, and "Next hole" got narrower to leave it room.
- **Found by a second pair of eyes:** on a 360 px phone the button cut off the red "Missed low". The first check compared the button with the parts that stay, and not with the words that come and go. The words lie on top now, and `nine-greens-room-check.mjs` looks for it.
- **An open box stands still.** The score service's answer marks rounds as sent and changes no number, so it draws nothing again. A new best run does.
- The reports of the famous putts moved to `SOURCES.md`, part K, without the breaks. `placed` is still in `famous.json`, which the browser loads, so a player who reads the code can find it.
- The Green Jacket carries no club's logo.
- Not verified: Safari and Firefox, since neither is on the machine, and a real phone.

## Any nine from the past, 2027-01-02

- Conductor, #284. `older.js` draws one list for two places, the fold under the game and the games page, so the two cannot differ.
- The list of rounds knows the putts of every day that counted. A nine played late is known for about three days, since `done` is cut with the rounds. Then its row says "Play" again.
- An older nine that counted in its day opens as a replay once the browser has dropped its holes. Its first score stands.
- The courses repeat after 63 days and the list goes on by date. The check runs on March 5, past that point, with 65 nines.
- Not verified: a real phone, a screen reader.

## The red word leaves the green, 2027-01-02

- Conductor, #299. The issue saw "Gimme" hide the ball and the hole on small phones. The check found more: on main "Missed high" covers the hole at 390 x 844, 844 x 390, 820 x 1180 and 1024 x 700 too.
- So the word leaves the green on every screen. It takes the row of help, which is empty once the ball rolls. Nothing keeps room for it and nothing moves.
- At 320 x 568 that row is off the screen, so the word lies on the name of the course.
- With the web fonts blocked, a long course name takes two rows and pushes the word partly off a 390 x 664 screen. Left as it is: the line under the green still says how the putt ended.
- Not verified: a real phone, Safari.

## A friend's ball, 2027-01-02

- Conductor, #285. The link holds each first putt as line and distance, 54 signs for a nine. The friend's page rolls them by the same rules, so nothing is stored.
- **Rounding.** A ball near the lip can drop or stay out on a tenth of a millimeter. So the page rolls the rounded putt itself, and the two pages cannot differ.
- Letters and digits alone: a chat app may drop a mark from the end of a link.
- The friend's ball is drawn over the 3D view by `scene.js`. The camera only had to come back first, since `gl/` has about 10 bytes left of its 90 KB. The next change there has to take something out.
- A Sudden Death link needs one putt, since a friend holed all the others.
- Not verified: a real phone, Safari, a link sent through a message app. A round begun before this release has gaps in its link.

## A clip of the best putt, 2027-01-02

- Conductor, #286. The risky part came first: WebCodecs makes the file, where MediaRecorder would take as long as the putt does. `mp4.js` writes the MP4, about 60 lines, so no library came in.
- `film.js` runs the game's own `watch()` on a clock of its own. The clip cannot drift from the game, and it is made faster than the putt rolls.
- It needs the launch of each first putt, which #285 began to keep. Rounds from before that have no button.
- **Where the time went.** With the processor slowed 4 times, a 30-footer took 6.7 s. Now 5.3 s. Drawing the green once, not twice, and not copying a picture that did not change: 5.8. The view of the cup painted at its own size: 5.3. What is left is the smoothing of the green while the view zooms, 4.5 ms a frame on this machine. It has no graphics chip, which does that work on a phone.
- At full speed the same clip takes 1.4 s here, and 1 to 3 MB.
- A clip shows the break of a green that others may not have played that day, so the box says so.
- Not verified: an iPhone, an Android phone, Messages and X. The file is H.264 Baseline, which ffprobe and Chrome read. Not built: sound, the 3D view, Sudden Death.

## Share to stories and chats, 2027-01-02

- Sunny: every share button should post to an Instagram story, a Facebook story, Messenger or iMessage, with a link people can tap to play.
- **One box.** `share.js` opens it for the score, the Sudden Death dare and a group's invitation. The last two went to the phone's share sheet before, with words and no picture.
- **What a web page can do.** Meta documents sharing to a story for native apps only, with an app ID and the phone's clipboard or an Android intent ([Instagram](https://developers.facebook.com/docs/instagram-platform/sharing-to-stories), [Facebook](https://developers.facebook.com/docs/sharing/sharing-to-stories)). It documents no link a shared story could carry. So the share sheet hands over the picture, the link waits on the clipboard, and the player adds it with the Link sticker. Any Instagram account [can](https://buffer.com/resources/how-to-add-link-to-instagram-story/).
- The picture goes to the sheet alone with `title: ""`. With words or a link beside it, [one report](https://zenn.dev/tgfjt/articles/befba855ee4095?locale=en) got a reel and no story.
- Many personal Facebook accounts seem to have no Link sticker. We found no word from Meta on it. The step says so, and the picture shows the address.
- `fb-messenger://share/?link=` is in wide use, and we found no page of Meta's that documents it. `sms:?&body=` is a common form for both phones and no standard. Both buttons copy the words first, so a player whose app does not open still has them.
- A story of an invitation carries the player's own round. A group's link shows names and lets anyone in, as with Copy link at the foot of the page.
- `copy()` in `dd.js` put its old-browser field behind an open dialog, where it cannot be selected, so a copy inside another app's browser would fail. The field goes in the dialog now.
- Checked by the share, group and Sudden Death scripts in `scripts/design/`. Not verified: a real phone. Whether each app opens, and what Instagram and Facebook offer for the picture, needs a hand on an iPhone and an Android.

## Slopes a player can see, 2027-01-02

- Sunny: "2 inches downhill" and "6 inches downhill" read alike, and players get frustrated. The end of a long putt cannot be seen, the map shows one arrow between ball and hole, and nobody can tell that the map opens. Never give the answer away.
- **How others show it.** PGA Tour 2K turns its grid yellow and then red where it is steep ([2K](https://pgatour.2k.com/2k23/up-your-game/how-to-putt/)). EA moves beads by the slope between two points of the grid ([EA](https://www.ea.com/able/resources/ea-sports-pga-tour/ea-sports-pga-tour/ps5/gameplay)). GolfLogix green books draw longer arrows on steeper ground ([GOLF.com](https://golf.com/news/features/making-golf-logix-green-book)). We stop at orange, since red is the reader's line.
- **Inches need the length.** The gauge is the rise over the length, on the scale of the arrows. Of the 526 putts in the files, 130 are level on it, 175 have one arrow, 99 two, 114 three and 8 four.
- The old map drew the whole green, so an 8-foot putt was a few pixels. The map of the whole hole told a player nothing about the putt. The course fact that stood under it is still there.
- The colored arrows were muddy beside the line at first: a dark edge shows through a faded arrow. The edge now fades faster than its color.
- `gl/` is a few bytes under its 90 KB. The walk lives in `walk.js`, `camera.js` and `scene.js`, and `view3d.js` only takes the camera it is given.
- **The walk in 2D** took 200 ms a frame at phone size with the processor slowed 4 times. First wrong step: each frame painted the still picture again, and worked out the color, the slope, the light and the order of 13,700 squares that do not change on the way. `passing.js` works them out once, and a frame projects the corners and fills the 91,000 pixels itself. `scene.js` plans the net once, and `canSee()` stops where the line of sight is over the highest ground. A frame takes 50 ms now, 16 of them ours. One blank `fillRect` a frame takes 33 ms on this machine, so that is its floor. The 3D walk went from 67 to 50 ms, 4 of them ours and the rest WebGL drawn in software. No real phone was measured.
- `share.png` and `view.webp` are the same putt as before, drawn again.

## How a real green gets into the game, 2027-01-02

- Conductor, #287. `site/real-greens/` draws the course files with the game's own camera and painter, so the last picture is the green of the game.
- It opens on the green with the most rise on each course's front nine. After a putt in today's nine it opens on that course, but not on the hole just putted: the words come from `results/real_greens.csv`, which has one green a course.
- The arrows take their colors from `slopes.js`, as the game does since #297.
- The count of heights is the whole-meter points on the green. Our files hold four times as many, since the service fills in between.
- USGS pages refuse our reader. The fact sheet (S45) says lidar and nothing of planes, so neither does the page.
- Not verified: a real phone, Safari, a screen reader.

## Your miss, 2027-01-02

- Conductor, #320. The limits in `miss.js` came from `miss-sim.mjs`: 14 kinds of made-up players on the calendar's 63 nines, with the game's own `solve()` and `roll()`. The players are guesses about people.
- **A good putter's misses lean, by physics.** The putt that goes in runs 18 inches past, and a ball that stays out keeps turning downhill. So the middle of their misses lies 17 inches past the hole and 2 to 5 low. High is under 3 inches low, and low is over 7.
- **A miss goes in one of four bins**: short, 30 inches past, low, high. Chance alone puts about a third of them in one bin at most. A line needs 35% of the misses plus 1.2 times the root of their number, which is 13 of 20 and always more than half, and no line comes from under 6.
- 1,000 players a row, 3 rounds then 5. No lean: 98.2 to 99.8 of 100 read right, then 98.4 to 100. 15% short or hard, or half the break off: 95.3 to 100, then 99.8 to 100. A player told the wrong side was under 1 in 100 in every row.
- "Closer than last week." is a fact about the putts and no claim about skill: the famous 9th is 5 to 64 feet long.
- 90 rounds take 11.6 KB with their first putts, 16.9 KB at most. They were 6.7 KB.
- Should move: players with a second week. Read `your-miss` against `stats-fold` in "What readers use".
- Not verified: a real phone, Safari, a screen reader.

## Follow-ups from the gate on #310 (2027-01-02)

- **The sign cut off names.** `.is-long` guessed a size from the count of letters and not from the width of the tile. 14 sizes cut at least one course name, and 740 x 360 in Sudden Death showed "TPC Scottsdale Stadiu". The tile is a container now, and the name takes the size that fits. Sudden Death drops the tile "Putt 4", since the ladder shows it.
- **#300 against #310.** On 547 simulated putts that drop, the slow stretch starts at the same step as for the same ball with no cup there. Left: a slow miss can take up to 1.4 s longer, and some misses 1 to 3 cups wide get the slow look. Both follow from a choice in #310: what happens by the cup is settled by where the ball heads.

## The crowd, 2027-01-02

Issue #315 asked for applause, an "ohhh" and a murmur, and for the applause alone if the rest is not plainly a crowd. The applause ships. Nobody has heard it.

- **How it was judged.** Two classifiers trained on AudioSet, YAMNet and the Audio Spectrogram Transformer, scored WAV files of each sound. As controls, they gave recordings of real clapping from ESC-50 mostly applause or clapping, and real rain mostly rain.
- **What set the knobs.** A search of 220 settings with YAMNet. One ring between 800 and 2400 Hz per clap beat two, and no echo beat an echo. The second classifier was not used in the search, and it agrees on the sizes that ship.
- **Applause scores**, YAMNet over eight bakes, then the other over four: size 1 0.31 and 0.46, size 2 0.32 and 0.59, size 3 0.58 and 0.69, size 4 0.72 and 0.69. It is the top class for each. Rain and static stay at 0.01 or less with YAMNet.
- **Loudness is set, not the peak.** Scaled by its loudest sample, one stray clap made size 2 quieter than size 1 in one test run. Each visit still bakes its own, and size 1 ran from 0.11 to 0.50 with YAMNet.
- **What did not pass.** YAMNet called the murmur speech (0.61) and the "ohhh" a groan (0.29). The other called the murmur music (0.28) and the "ohhh" a sound effect (0.35), with groan at 0.02. Shouts mixed into the roar never raised cheering. The code for the murmur, the hush by the cup and the "ohhh" is at `4a5282d`, for someone who can listen.
- `crowd-wav.mjs` writes each size to a WAV and prints its length, loudness and bands.

## Today's run, 2027-01-02

- Conductor, #319. The first run of Sudden Death each day is the same for everybody, so friends can talk about it. The evidence that this brings people back is weak: a search summary, and what Wordle does.
- **One record, three facts about a run.** `daily` holds the day, the putts holed and whether it is over. The putts are not stored, since the day deals them. `nextRun()` in `sudden.js` picks the run in one place: a friend's, then today's while it waits, then any.
- **Written at release** (principle: make operations idempotent). A putt is taken only when the record stands where that putt began. So a reload, a second tab or a page closed in mid-roll can repeat the write and change nothing.
- **A fourth field, `before`**, the longest run ahead of this one. Without it a run taken up again at 5 compared itself with its own 5. It lost "New best!" and the medal it had won.
- **A page follows a second tab** in today's run, as today's nine does. Else the tab left behind was free practice on the same putts.
- **Three days can differ.** `day` is the nine on the page, `today` the day the page opened, and `runDay()` the clock of now. `today` does not move at midnight: a page reloads when it comes back into view with nothing under way, and else keeps the old day. Sudden Death asks the clock each time a run opens, so "Go again" after midnight gives the new day's run. Today's nine on such a page still counts for the old day, as before.
- Runs opened from the page of an older nine now use today's greens, as How it works says. They used the older nine's.
- The chip "Today's run" reached over the red tile on a phone and lost a corner behind it. The chips lie on top now, on every result.
- Left: a friend a day ahead can send a link to tomorrow's run. It opens as a dare, and tomorrow the player has seen those putts. Keeping it as tomorrow's first try would need a second record, or take today's run away.
- Not verified: a real phone, Safari, a screen reader, and whether anybody talks about it.

## The pool of greens, 2027-01-02

- Conductor, #347. `greens/pins.py` writes `site/nine-greens/pool/`: 162 greens with 54 putts each, 8,748 in all, and the 19 famous ones. Every putt goes in by the rules of today. The middle green is 11,997 bytes, the largest 20,753, `index.json` 5,259, and all of it 2.2 MB. No page loads any of it yet.
- **One condition of the issue is not met, since the six it asks for rule it out.** It wants the middle break of each length within a fifth of today's nines. Today's nines have one kind of putt at most lengths: every 25-footer runs across its slope, and every 35-footer goes up. Two up, two down and two across put the middle somewhere else. We kept the six as the issue spells them out. The right half of the table compares putts of one kind, by the steeper of a putt's two slopes, along its line or across it. That reading is ours.

| Feet | Today, all | Pool, all | | Kind in today's nines | Today | Pool, same kind | |
|---|---|---|---|---|---|---|---|
| 4 | 3.8 in | 3.5 in | -7% | across | 3.8 in (18) | 3.5 in (971) | -7% |
| 5 | 5.0 in | 4.9 in | +0% | across | 5.0 in (18) | 4.9 in (965) | +0% |
| 6 | 7.0 in | 6.1 in | -13% | across | 7.0 in (18) | 6.5 in (737) | -7% |
| 8 | 1.5 in | 3.2 in | +105% | up | 1.0 in (12) | 1.3 in (322) | +39% |
| 10 | 2.3 in | 5.5 in | +140% | up | 2.3 in (18) | 2.4 in (322) | +5% |
| 12 | 16.3 in | 7.1 in | -56% | across | 16.3 in (18) | 18.1 in (324) | +11% |
| 14 | 20.6 in | 8.7 in | -58% | across | 20.6 in (18) | 22.3 in (323) | +8% |
| 25 | 47.7 in | 20.6 in | -57% | across | 47.7 in (18) | 44.0 in (335) | -8% |
| 35 | 18.1 in | 31.1 in | +72% | up | 18.1 in (18) | 13.4 in (307) | -26% |

- Kind against kind, seven of nine lengths are within a fifth. The 8-footers differ by a third of an inch. The 35-footers differ by 5 inches, and a random 18 of the pool's 307 lie that far from its middle 16 times in 100. On the same 18 greens it is 18.1 against 16.5.
- **So a tournament feels different from the daily nine:** its 12, 14 and 25-footers break less on most holes, and its 35-footers more. From 10 feet on, the six of every green but one stand in the file as up, up, down, down, across, across. So the deal (#350) can pick the daily nine's kinds if we want its feel.
- **No green has an uphill or downhill putt of 4 or 5 feet.** A kind asks for 2.2 inches of rise, too much for them under the limits on slope. Those six all run across. At 6 feet, 12 greens have two of each kind. At 8 feet all but 4 do, and at 35 all but Cog Hill 3. Where a kind is missing, the putt with the most slope of its own kind stands in, so a flat one never gets in.
- **The scarcest greens** are Torrey Pines South 5 and Cog Hill 3, with 30 and 38 fair putts of 35 feet in 24,000 tries. On Torrey Pines South 5 all 54 holes lie in one calm corner of 1.7 by 5.7 m, and what differs is where the ball lies.
- **A published green never changes.** `pins.py` keeps the hash of each file and stops before it writes if one would come out different. The 200 strokes are written once and not again, so a change of the roll in Python cannot carry its own record along.
- **Checked by planting:** a pin moved by a millimeter, a file gone, a file with no hash, a 35-footer laid across a steep bank, and gravity off by one part in a million, in `greens.js` and in `greens.py`. Each failed its test. A cup that catches a tenth as wide did not stop a putt, since `solve` aims within 3 mm of the middle. The 200 strokes guard that.
- **Time.** `pins.py` takes 3 minutes 20 to 3 minutes 40 on 4 cores, two runs. Two thirds of it is the 4, 5 and 6-footers: all 24,000 spots are tried for uphill putts that are not there, and the slope around each hole takes the time. It runs once, so we left it. `pool.test.mjs` takes 11 to 14 seconds on 4 cores, and all but one of them go to solving the putts. `test_pins.py` takes 6.
- **Principles.** Make-operations-idempotent: a run from nothing, on 3 cores and not 4, gave the same bytes. Build-the-lever: `pins.py breaks` prints the table above. Test-behavior-not-implementation: the rules are measured in the tests with code of their own, on the files that ship. Explain-the-number: the table by kind, which showed why the plain one misses.
- **Pictures of 12 greens**, the smallest, the steepest and the scarcest among them: holes sit on the calm parts, no putt leaves the green, and the short ones crowd together where the calm part is small.
- Not verified: Firefox and Safari, and the files on a phone. Nobody has played these putts.

## The count of today's run (#319, 2027-01-02)

- `book()` sends `todays-run` at the first putt of today's run, after `puttDaily()` has taken it. Two browser cases in `workers/tally/test/browser.test.mjs`. Without the line, the first case fails.
- One builder, 17 minutes, nothing done again. `check.mjs nine-greens --queue`, `game-rules-check.mjs` and `measure.mjs --gate` exit 0.
- Not covered by a browser case: a second tab that putted first.

## A live match: the score row (#333, 2027-01-02)

- The gate failed because names ran over the scores with five or more players. The PR's session put the letter in place of the name. The conductor then read the row for two to eight players on 14 screens, 98 rows: 43 ran over before that fix and 5 after it, eight players at 320 px and seven or eight on a phone held sideways. There the badges lay on the scores. Smaller badges and digits on those screens fixed the rest.
- The case is `crowd` in `nine-greens-live-check.mjs` and takes 5 seconds. It needs the real fonts.
- **First wrong step:** the row was sized for a match of four, and tried only upright.
- Not verified: a real phone.

## A live match: friends' balls in 3D (#333, 2027-01-02)

- The gate failed because each friend's ball was a draw call of its own: 15 or 16 with seven friends, and 12 is the limit. New memory rose with each friend too. The budget cases rolled one ball, so they never saw it.
- **First wrong step:** the 3D view drew the balls one by one, with a new color list for each ball on each frame. Now `beside.js` draws them on the canvas over the 3D green, by its camera. A frame takes 8 or 9 draws for any number of friends.
- A heap sample named the rest. At level 4 a roll has about 40 frames on this machine, so its code is never compiled and every fraction takes new memory: the work for each ball is in whole numbers. `roomFor()` made 9 MB for each call over the green. Friends' strikes were worked out in the middle of a roll.
- New memory a frame, in KB, median of 3 runs alone, no friend, one and seven. Level 1: 2.0, 3.5, 3.5 now, and 2.0, 3.8, 6.6 before. Level 4: 3.7, 5.6, 5.7 now. Before, the 9 MB landed in some runs at level 4, so those read from 4 to 93 and say little.
- The `?fps=1` meter no longer prints during a roll, since its own lists were counted. That part is no gain of the game: one ball on main reads 4.3 KB at level 1 and 7.1 at level 4, and 4.2 and 5.4 with this meter. This branch reads 3.7 and 5.3.
- Principles that decided it: explain-the-number (the series by frame showed bursts and no rise) and fix-root-causes.
- Not verified: a real phone.
