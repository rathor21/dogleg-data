# Analytics plan: what we count, and what each number decides

**Asked by:** Sunny, 2026-12-30. **Status:** the Worker went live on 2026-12-30. The pages have sent counts since [PR 217](https://github.com/rathor21/dogleg-data/pull/217) merged that day. **Setup steps:** [workers/tally/README.md](../../workers/tally/README.md)

## The question

Which visitors come, what do they do, and what should we change to get more of them, until the site has numbers a sponsor or an ad network accepts?

## Where we start (read 2026-12-30)

Cloudflare Web Analytics has run since July 2026. For December 2 to 30, UTC, bots left out:

| Measure | Reading |
|---|---|
| Visits | about 140 |
| Page loads | about 250 |
| "Page views" as Cloudflare prints them | 1,830 |
| Visits with no referrer | about 110 of 140 |
| Visits from Bing, from Google | about 20, about 10 |

- **Do not use Cloudflare's page view count.** 1,580 of the 1,830 (86%) are sliders. Our tools write the reader's inputs into the address, and since August 2026 Cloudflare counts each address change as a page view. The ball flight lab shows 1,130 views, of which about 40 are page loads. To get page loads, keep `navigationType` `navigate` and `back-forward`. Visits are not affected.
- **The visit count is rough.** Cloudflare keeps about 1 event in 10, so 140 visits rest on about 14 records. The true figure could be 80 or 230. It cannot rank pages or show a change from one week to the next.
- **Some of these visits are ours.** Nothing marks Sunny's devices or the agents' checks.
- The weekly scoreboard could not read even this on 2026-12-28, because Cloudflare refused its token (issue 205).

## What each source answers

| Source | Answers | Limits |
|---|---|---|
| **The tally** (new, `workers/tally/`) | Visits by source and post, monthly unique browsers, returning visits, which tools get used, where players quit, shares, outbound clicks | Misses readers who block scripts |
| **Score service** (`dogleg-scores`) | Which players come back the next day and the next week, and how scores spread | Only rounds that count, and only players who send their score |
| **Cloudflare Web Analytics** | Page speed, and a second opinion on visits | Rough at this size, see above |
| **Google Search Console** | Searches that show our pages, and our rank | Not checked: no tool here reaches it |

## The questions, and what we do with each answer

| # | Question | Measure | What it decides |
|---|---|---|---|
| 1 | Which posts and sites send readers who do something? | Visits by source, and uses and game starts from each | Where the publisher spends its posts. A source with visits and no use gets fewer |
| 2 | Which tools earn their place? | Uses per 100 views, by page | The top tool gets the featured spot. A page with many views and few uses gets a new first screen |
| 3 | Where do players quit? | Game funnel: start, holes 1 to 9 | The hole with the largest drop is the next fix |
| 3b | Which features do players use? (asked by Sunny, 2027-01-02) | "What readers use": the share of page loads that used each feature, beside the days before | A feature under 5% after 100 page loads gets a better place or goes. One nobody uses is named |
| 4 | Do players come back? | Players who return the next day, and within 7 days | If few return, work on the daily habit before promotion |
| 4b | Does a player go on to another game? (asked by Sunny, 2027-01-02) | Finished nines whose player also played a famous putt or The Major that day | If few do, the finish screen is the next fix |
| 5 | Does the game spread? | Shares per finished round, and visits from `shared-game` | Whether to work on the share card or on posts |
| 6 | Which pages feed the game? | Views of the game by the page before it | Where the game's link goes |
| 7 | What can a sponsor buy? | Monthly unique browsers, share from the US, phone share, outbound clicks by host | The media kit, and which brands to write to |

**The one number to watch:** finished rounds a week. A finished round means someone arrived, understood the game and stayed. Visits are the number to watch for the rest of the site.

**Smallest count worth reading:** 30. Below that the report prints the count and no percent. At today's traffic most weekly rates will say "too few to read", so read 28 days at a time.

## Link rule for posts

Phone apps hide where a reader came from, which is why most visits show no source. Every link we post carries its own label:

`https://doglegdata.com/tee-height/?utm_source=x&utm_campaign=010-02`

`utm_source` is `x`, `linkedin`, `reddit`, `email` or the partner's name. `utm_campaign` is the post's id in the queue. The report shows it as `x/010-02`. Scores shared from the game need no label.

## When it can earn

| Step | What it takes | Source |
|---|---|---|
| Brand deal | No set minimum. Brands ask for monthly unique visitors, where they live, and proof that readers act | [Media kit guide](https://www.awin.com/gb/news-and-events/tips-and-tricks/what-should-i-include-in-my-media-kit) |
| Journey by Mediavine | 5,000 sessions a month from the US, UK, Canada, Australia, Germany, France or the Netherlands, and a domain 4 months old | [Mediavine](https://www.mediavine.com/mediavine-requirements/), read 2026-12-30 |
| Raptive | 25,000 page views a month, half of them from the US, UK, Canada, Australia or New Zealand | [Search Engine Journal](https://www.searchenginejournal.com/raptive-drops-traffic-requirement-by-75-to-25000-views/558780/), October 2025 |

At about 140 visits a month, ads are far off: the first network asks for roughly 35 times that. One brand sponsoring a tool or the daily game is the nearer deal, because it sells fit and not volume. The brand spec already has the sponsor rules.

Before any ad runs, the site needs more than this plan adds:

- A privacy policy that names the ad vendors and their cookies ([AdSense required content](https://support.google.com/adsense/answer/1348695)).
- A consent banner from a certified provider for readers in Europe and the UK, if the ads are personalized ([Google](https://support.google.com/adsense/answer/13554116)).
- Google Analytics, if the network asks for it. It sets cookies, so leave it out until then.

## Choices

- **Counts, not people.** The tally adds one to a daily count. It holds no row for a person, no id and no address, so it needs no cookie. The cost: we cannot follow one reader across days. The score service covers that for players.
- **Monthly unique browsers without an id.** Each browser reports its first visit of the month. It remembers only the date it last came.
- **No handicaps.** Handicap is the audience fact golf brands would want most. The About page says no server sees a reader's inputs, so the tally leaves it out. A one-tap question that readers choose to answer could fill the gap later.
- **Its own Worker and database.** A fault in counting cannot reach the pages or the scores.
- **D1, not Workers Analytics Engine,** which holds data for three months. We want to compare one season with the next.

## Risks

| Risk | What we do |
|---|---|
| Safari can clear a site's storage after 7 days without a visit, so iPhone readers who return later count as new | Read unique browsers as a high figure and returning visits as a low one |
| Our own visits drown out readers at this size | Open `https://doglegdata.com/?tally=off` once on each of our devices. Automated browsers do not count |
| Anyone can post false counts | Rate limit, same-site check, fixed list of events. Good enough to steer by. Not an audit |
| European rules may treat the stored date as needing consent, even with no id | The About page says what we keep and has a switch. Ask a lawyer before a European push |
| D1's free plan allows 100,000 row writes a day, shared with the score service | A full game visit takes about 25, each feature it uses among them. That is room for about 4,000 such visits a day |

## Routine

1. **Mondays:** the publisher runs `node scripts/tally/report.mjs` and puts it in the scoreboard issue, by [its charter](../agents/org/scoreboard.md#monday-scoreboard-0900-run). It reads through the X relay, so the publisher holds no Cloudflare token.
2. **Each reading names one change** to make, by the table above, or says there is too little data.
3. **On the scoreboard of 2027-02-01**, the first with 28 full days: compare the tally's visits with Cloudflare's. A gap larger than Cloudflare's own error means one of them is wrong.
4. **At 1,000 visits a month:** make the media kit.

## Left out

Session recordings, heat maps, A/B tests and ad code. At 140 visits a month none of them could show a result.
