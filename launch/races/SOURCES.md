# Ranking races: sources

Ten bar chart race videos for X, 30 to 34 seconds each, 1024 x 1280, no sound. Every number comes from Wikipedia as read on 2027-01-02. The links go to the exact version we read, and `revisions.json` holds the same list with a hash of each page.

| Race | Counts | Second count that had to agree |
|---|---|---|
| `tour-wins`, `tour-wins-by-country` | 978 wins, 2006 to 2026, one schedule row at a time: [2006](https://en.wikipedia.org/w/index.php?oldid=1327521627), [2007](https://en.wikipedia.org/w/index.php?oldid=1224549535), [2008](https://en.wikipedia.org/w/index.php?oldid=1216240962), [2009](https://en.wikipedia.org/w/index.php?oldid=1226665996), [2010](https://en.wikipedia.org/w/index.php?oldid=1240087649), [2011](https://en.wikipedia.org/w/index.php?oldid=1234902425), [2012](https://en.wikipedia.org/w/index.php?oldid=1185312182), [2013](https://en.wikipedia.org/w/index.php?oldid=1202222644), [2014](https://en.wikipedia.org/w/index.php?oldid=1185312229), [2015](https://en.wikipedia.org/w/index.php?oldid=1185312259), [2016](https://en.wikipedia.org/w/index.php?oldid=1266679922), [2017](https://en.wikipedia.org/w/index.php?oldid=1185312326), [2018](https://en.wikipedia.org/w/index.php?oldid=1259637608), [2019](https://en.wikipedia.org/w/index.php?oldid=1259637682), [2020](https://en.wikipedia.org/w/index.php?oldid=1387769641), [2021](https://en.wikipedia.org/w/index.php?oldid=1387769551), [2022](https://en.wikipedia.org/w/index.php?oldid=1387823585), [2023](https://en.wikipedia.org/w/index.php?oldid=1367441268), [2024](https://en.wikipedia.org/w/index.php?oldid=1357424007), [2025](https://en.wikipedia.org/w/index.php?oldid=1387440638), [2026](https://en.wikipedia.org/w/index.php?oldid=1392576137) | The running win number beside each winner goes up by one each time, with no gaps. Career totals match [List of golfers with most PGA Tour wins](https://en.wikipedia.org/w/index.php?oldid=1380277487) |
| `majors`, `majors-since-2006`, `majors-by-country`, `green-jackets` | 478 majors from [Chronological list of men's major golf champions](https://en.wikipedia.org/w/index.php?oldid=1374642803) | 236 winners and totals in [List of men's major championships winning golfers](https://en.wikipedia.org/w/index.php?oldid=1365138621) |
| `weeks-no1-men` | Each spell in [List of world number one male golfers](https://en.wikipedia.org/w/index.php?oldid=1393611501) | The totals table for 25 players |
| `weeks-no1-women` | Each spell in [Women's World Golf Rankings](https://en.wikipedia.org/w/index.php?oldid=1393812995), counted from its dates | The totals table for 18 players |
| `season-money` | The top ten of each money list, same season pages as above | Ten names a season, in order. The first two of 2026 match [the PGA Tour's own list](https://www.pgatour.com/stats/detail/109) to the dollar |
| `women-majors` | 324 majors from [Chronological list of LPGA major golf champions](https://en.wikipedia.org/w/index.php?oldid=1369382218) | 146 winners and totals in [List of LPGA major championship winning golfers](https://en.wikipedia.org/w/index.php?oldid=1381189244) |

## What to know before you answer a reply

- **Ian Poulter's 2012 win in China** is on the unofficial table, and the Tour counts it. So do we.
- **The Zurich Classic** is a team event. Each partner gets a win, so a pair from one country adds two to it.
- **LIV Golf** wins and money are not in any race.
- **Season money** is official prize money. Bonuses such as the FedEx Cup's are not in it.
- **Ko Jin-young's 2023 spell:** Wikipedia prints 7 weeks, and its own dates cover 10. Only 10 gives its total of 163, so we use 10.
- **Harry Vardon and Ted Ray** count for Jersey, as on the page. Golf lists Taiwan as TPE, so the video prints TPE. Northern Ireland has no emoji flag, so it gets NIR.
- **Ties:** whoever got to the number first sits higher. When a tie runs past the tenth row, the last picture names who is missing.
- **Women's majors** have a year and no date on the page, so two in one year land together.

## Make or update one

```bash
node scripts/race/data.mjs --latest   # newest page versions; fails if two counts disagree
npm run test:race                     # fails if a post no longer matches its race
node scripts/race/render.mjs tour-wins
```

A new subject is one more entry in `buildRaces` in `scripts/race/data.mjs`, with a second count to check it against. The 2027 season also needs its page added to `SEASONS` and the end dates moved.
