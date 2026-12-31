# Dogleg Data brand spec

`.impeccable.md` holds the design rules for the site: every color, type size and page part. This file covers the brand around it: who we are, the logo, the voice, and how to make things that live outside the site. If the two disagree on how something looks, `.impeccable.md` wins.

## 1. Positioning

Dogleg Data answers golf questions with numbers for your handicap. Tour pros have ShotLink and Data Golf. Bettors have their own sites. The golfer at a public course gets advice built from tour numbers. We rerun the math for handicaps 0 to 30, name every source and say which numbers are estimates.

The goal: podcasters, YouTubers and coaches cite us when someone asks what the numbers say for a normal golfer. Work with a golf brand or creator follows from that.

Audience, in order:

1. Golfers with a handicap from 0 to 30.
2. Golf media and coaches who may cite the work.
3. Brands and sponsors.
4. Data and AI engineers who judge how it is built.

## 2. Name and tagline

**Dogleg Data.** A dogleg is a hole that punishes the straight line. The golfer who knows the distances picks a better one. Other golf companies use "Dogleg", and we know of none that publishes analysis. Nobody has run a trademark search yet. Run one before spending money on merch or paid promotion.

**Tagline: "Play the percentages."**

## 3. The look

We borrow two things golfers read on a course. The scoreboard carries the numbers: white tiles, tall condensed digits and a deep green frame. The yardage book carries the pictures: a flat map of a hole, a ball flight or a green, with number tiles pinned to it.

## 4. Logo

- **The mark:** a dogleg-right hole drawn as one thick rounded stroke, from the tee through the bend to a dot at the green.
- **Colors:** white line on scoreboard green `#0c5239`, with an azalea pink dot `#f6b3c6`. On white, the line is green and the dot stays pink. One-color printing uses all white or all ink.
- **Wordmark:** "Dogleg Data" in League Gothic, sentence case, to the right of the mark. Set it in the real font. An image model never draws it.
- **Avatar:** the mark alone on a green circle. It must read at 44 px.
- **Mascot:** a dachshund whose body bends like the hole, in a bucket hat. It appears in the footer, on stickers and merch, on an empty page, and running across the green while the putting game loads. It never stands beside an answer.

Leave space around the mark equal to the width of its stroke. Do not add a ring, a ribbon, crossed clubs or a founding date.

## 5. Color and type away from the site

For slides, social images, merch and documents. The full table is in `.impeccable.md`.

| Use | Value |
|---|---|
| Main color, headings, frames | Green `#0c5239`, dark green `#073a28` |
| The one number that matters | Red `#c8141e` |
| Second color | Azalea pink `#f6b3c6` |
| Picture background | Pale rough `#dcefd2` |
| Number tile | `#fbfbf6` |
| Text | Ink `#141414` on white or pale rough, white on green |
| Headings and big numbers | League Gothic, sentence case, 24 px or larger |
| Everything else | Libre Franklin 400, 600, 800 |

Both fonts are free on Google Fonts. Use no third font and no monospace.

## 6. Social images

One image holds one number tile, one finding and one source line.

- The background is green or pale rough. Text on green is white.
- The number sits in a white tile in League Gothic, red when it is the answer.
- The finding is one sentence a golfer would repeat. The source line is 14 px or larger at the size people see it.
- The mark goes in one corner, small. It is the only logo.
- `scripts/seo/post-images.mjs` makes the image for each queued X post from `launch/post-images.mjs`.
- `scripts/seo/share-cards.mjs` makes the share image for each page. Match it when you make one by hand.

## 7. Charts

- White background, thin light grid lines, a title that states the finding.
- Label each line at its end. Use a legend when there is no room.
- Series colors never change: the reader or the answer is red `#c8141e`, Tour is ink `#141414`, 10 handicap is green `#23804f`, 20 is blue `#1f6fb8`, and 30 is pink `#d0669a` with a dashed line.
- Two things compared use red and blue. Amounts use one color from light to dark.
- A dash, a label or a position repeats what the color says.
- An estimate says "estimate" on the chart.
- The shared Python style is `analysis/002-tee-shot-distance/style.py`.

## 8. Voice

1. Use plain words and short sentences. Talk to the 15 handicap in the second person.
2. Name the source near the number. On screen, a modeled number says "estimate". The word "modeled" and the S-numbers belong in the sources fold and in method notes.
3. Say what a number is. Leave out how impressive it is.
4. Publish what broke. When a review finds a mistake, we say what it was and what changed.
5. Invite the reader in: "Bring me your scramble read."
6. No em dashes, no -ly adverbs, active voice, no "not X, but Y", no throat-clearing, no hype words.

On X the brand account speaks in the first person singular, as a casual golfer with receipts. On LinkedIn, Sunny posts under his own name. Bios are in `brand/bios_and_handles.md`.

## 9. Sponsors and ads

- A sponsor never changes a number, a source or a finding.
- Ads never sit inside the answer band.
- Sponsored work says so at the top of the page and in every post about it.

## 10. Verification standard

- Every published number traces to a source log and a results file.
- A second pass works out the headline numbers again after any regeneration and compares every chart with the others.
- A reviewer lists problems as must fix, should fix or minor. Nothing publishes with a must-fix open.
