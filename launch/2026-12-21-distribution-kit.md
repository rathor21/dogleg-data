# Distribution kit, Dec 21 2026

Goal: get people, not crawlers, to the four new tools. Search takes weeks; this is the fast lane. Everything here gets posted by you. Agents don't touch Reddit, forums or email.

Every number below comes from the live tools (or the static tables in PR #100) and matches what the page shows. Swap a number only if the page changes.

Links:
- Carry in cold and altitude: https://doglegdata.com/weather-carry/
- Club gapping by handicap: https://doglegdata.com/club-gapping/
- Where you lose strokes: https://doglegdata.com/strokes-benchmark/
- Where to aim: https://doglegdata.com/aim-sandbox/
- All tools (live once PR #100 merges): https://doglegdata.com/tools/

## Ground rules for Reddit

1. Answer the question in the comment itself. The link is the source, not the answer.
2. Say it's your site, once, in plain words: "I built this" or "my site".
3. One link per comment. No link in a comment where it doesn't answer the question.
4. Read each sub's sidebar before a standalone post. Some want OC flair, some ban self-promo outside a weekly thread.
5. Pace: two or three comments a day across subs, not ten in an hour. New links from one account trip spam filters.

Where to look for threads: r/golf (search the question, sort by new, and the pinned weekly "ask anything" thread), r/GolfSwing, r/golftips, r/Golfsimulator (launch monitor owners love the gapping and altitude numbers).

## 1. Reply drafts (paste into a matching thread)

### "How far should I hit my 7-iron?" / "Is my 7-iron distance normal for my handicap?"

> Shot Scope publishes measured carry by handicap. Average 7-iron carry: scratch about 178, 5-handicap 164, 10-handicap 161, 15-handicap 154, 20-handicap 146. Most people guess 10 to 20 yards long, because they remember their best one.
>
> The gap between clubs matters more than the 7-iron number. If your 6 and 7 land within 5 yards of each other, one of them is a wasted slot. I built a chart that fills in the whole bag at your handicap (men or women) and flags the overlaps: https://doglegdata.com/club-gapping/

### "Does the ball really go farther in Denver / at altitude?"

> Yes. At 5,000 feet a typical amateur 7-iron carries about 10 yards farther than at sea level, roughly 7%. That's from a ball flight model, not a measurement, so treat it as a planning number and check it on the range when you get there.
>
> I made a calculator where you plug in temperature and elevation and get every club's carry next to a standard day, plus a yardage card you can print: https://doglegdata.com/weather-carry/

### "Why am I so short in winter?" / "How much distance do you lose in the cold?"

> Less than it feels like. Going from 70 F to 40 F costs a 7-iron about 3.5 yards and a driver under 3 yards of carry, from air density alone. The rest of what you feel is a cold body, a cold ball and firm-ground roll going away. Keep the balls in your pocket, not the trunk.
>
> Here's the calculator I use, by club: https://doglegdata.com/weather-carry/

### "How do I go from 20 to 15?" / "Where should a 15 handicap practice?"

> Approach play. Splitting the 5-stroke gap between a 20 and a 15 by category, approach holds the biggest share, about 1.9 of the 5 strokes (Arccos shares via Golf Monthly, modeled). From 15 to 10 it's approach again, about 2.0 of 5. Putting is a smaller slice than most people think: a 15 already averages around 32 putts.
>
> A 15-handicap hits about 21% of greens (Shot Scope). Pick your handicap and a target here and it shows which part of your game holds the gap: https://doglegdata.com/strokes-benchmark/

### "Should I aim at the pin or the middle of the green?"

> Depends on your miss and the hazard, and the answer is usually "farther from the trouble than you think." Example: a 10-handicap, 150 yards, pin 9 yards from water on the right. The best aim is about 8 yards left and 2 yards long of the flag. That saves about 0.14 strokes on that shot against firing at the flag. Do that on every approach and it adds up.
>
> I built a sandbox where you set your handicap, the distance and the hazards, and it finds the aim with the fewest expected strokes (modeled from Arccos proximity data): https://doglegdata.com/aim-sandbox/

## 2. Standalone posts (OC, one per week max)

### r/golf: "I ran the numbers on how far your 7-iron should go at every handicap"

Attach a screenshot of the club-gapping table (men, 0 to 30).

> Shot Scope publishes measured 7-iron carry by handicap. I used it to fill in the rest of the bag with a ball flight model, so you can see the whole set at your handicap and where the gaps collapse.
>
> 7-iron carry: scratch 178, 5 hcp 164, 10 hcp 161, 15 hcp 154, 20 hcp 146.
>
> The interesting part is the long clubs. For a 20-handicap the model has the hybrid, 3-iron and 4-iron landing within about 9 yards of each other (175, 171, 166), which is why so many people carry clubs they don't need.
>
> Interactive version, men and women, yards or meters: https://doglegdata.com/club-gapping/
>
> Measured numbers are tagged, modeled ones are labeled. Happy to answer questions on the method.

### r/dataisbeautiful: "[OC] Where 20-handicap golfers lose strokes to 15-handicaps"

Needs a clean chart image: the strokes-benchmark bar chart for 20 to 15, cropped. Title must start with [OC]. First comment must name the data source and the tool used.

> Source: Shot Scope handicap benchmarks and Arccos category shares (via Golf Monthly). Tool: a small JS model, interactive version at https://doglegdata.com/strokes-benchmark/

## 3. Outreach (newsletters, podcasts, writers who use golf data)

The ask is small: "here's a free tool your readers can use, credit optional." The cite page gives them charts free with credit. Send from your own email. Find the address on each site's contact page.

Targets that already write about these exact numbers:
1. **Practical Golf (Jon Sherman)**: data-first amateur strategy. Fit: aim sandbox, strokes benchmark.
2. **Golf Monthly features desk**: they run the Shot Scope 7-iron and 15-vs-20 pieces the tools cite. Fit: club gapping, strokes benchmark.
3. **MyGolfSpy**: runs the "how far should you hit each iron" charts. Fit: club gapping.
4. **Lou Stagner (X, @LouStagner)**: posts amateur stat benchmarks daily. A reply with the strokes-benchmark chart beats a cold DM.
5. **Scratch by 50 (MyGolfSpy column)**: wrote "Forget the flagstick". Fit: aim sandbox.
6. **Shot Scope and Arccos marketing teams**: our tools are built on their published data. Brands share things that make their data look useful.

### Email draft

> Subject: Free calculator built on your [Shot Scope / Arccos] numbers
>
> Hi [name],
>
> I read your piece on [article]. I built a free tool off the same data: [one sentence on what it does], at [link].
>
> Every number names its source and anything modeled is labeled. If it's useful for a future piece or a reader question, use it. Charts on https://doglegdata.com/cite/ are free with credit.
>
> Sunny
> doglegdata.com

Keep it to that length. No follow-up for two weeks; then one line, once.

## 4. Order of operations

1. Today: two Reddit replies (cold weather and 7-iron are in season).
2. Once PR #100 merges: r/golf standalone post with the gapping table.
3. This week: emails to Practical Golf and Golf Monthly.
4. Next week: r/dataisbeautiful post, Lou Stagner reply, brand emails.
5. Monday Dec 28: the scoreboard shows whether any of it moved. Referrers will name reddit.com and newsletter domains.
