# Ranking races on X, January 2027

**Asked by:** Sunny, 2027-01-02. **Status:** ten videos ready. Posting them through the relay waits for Sunny's line on [issue 46](https://github.com/rathor21/dogleg-data/issues/46), the merge and a relay deploy. Sunny can post them by hand today.

## What the post says

[@Lucakraz](https://x.com/lucakraz/status/2138687696721650138) says he went from 500 to 9,000 followers in four days, with 20 million impressions on 12 posts. His eight slides give three causes: bar chart races of rankings people argue about, several a day, and one format with a new subject each time.

## What we checked

| Claim | What we found |
|---|---|
| His follower count | 11,035 on 2027-01-02, read from a public mirror of X. We could not see his count before, or open his videos |
| X's weights: copy link 20, quote 7, reply 5, like 0.7 | The same numbers our [reach audit](2026-12-25-x-reach-audit.md) read in X's code |
| Posts leave For You after 48 hours | Same source, same answer |
| Races cause the growth | He says himself that X publishes no such rule. Five of his own posts are the evidence, all about leagues far bigger than golf, and growth is his job |

So this is a good bet and no proof. It fits us for a reason of our own: we have 1 follower and a median of 2.5 views a post, and our posts are text. X scores how long people watch, and a race gives them a reason to stay to the end.

## What we built

| His step | Ours |
|---|---|
| Ranking races | Ten golf races in `launch/races/video/`, drawn by `scripts/race/` in our scoreboard look. Each count agrees with a second one ([sources](../../launch/races/SOURCES.md)) |
| Rankings people argue about | Tiger against Rory, Jack against Tiger, Nelly Korda chasing the record, Scotland losing its own game |
| Several a day | Two a day beside the normal posts ([publisher.md](../agents/org/publisher.md#ranking-races)) |
| Same format, new subject | A new race is one entry in `scripts/race/data.mjs` |
| Posting | The relay took images only. It now takes MP4 |

His videos are vertical. Ours are 4:5, the tallest shape inside the 1280 x 1024 that X's [upload guide](https://docs.x.com/x-api/media/quickstart/best-practices) gives as its limit.

## What we left out

- **"Since 2006" on everything.** We use it where it is true of the data.
- **Player photos and tour logos.** We hold no rights to them.
- **Follow-for-more cards and bait.** [voice.md](../agents/org/voice.md) bans them, and a mute or "not interested" counts against the account.

## How we know it works

The rule to go on or stop is in [publisher.md](../agents/org/publisher.md#ranking-races), step 5. Write down the follower count before the first race: it was 1 on 2027-01-02.

## Next subjects, if it works

Ryder Cup points, LPGA prize money, longest drivers by season, majors by course, wins before turning 30. Each needs two counts that agree.
