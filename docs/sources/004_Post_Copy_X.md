# X Post: Analysis Nº 004 (from the Dogleg Data account)

Written 2026-10-02 to match the casual LinkedIn post in `004_Post_Copy_LinkedIn.md`. Ship date is Sunny's call; the 001 and 002 mechanics put X a day after LinkedIn, and 003 went the other way at his call. The earlier three-thread, numbers-first plan is in git history at commit 01d5034.

**Posting notes:** Dogleg Data account (it reads the same from Sunny's personal account, with "I think I built" in place of "I think this is"). The link goes in the post body. No hashtags. A t.co link counts as 23 characters. Up to four images per post; the carousel PNGs in `launch/004-social/out/` are 4:5 and X shows them as a grid. Pin the post after it goes up, and if the 003 thread is still pinned, quote-post it once from this one so the pin hands off. The tags go in the first reply, which notifies everyone named without spending the main post's characters on handles or reading as a tag wall to everyone else. If Sunny would rather tag in the body, the variant below fits. The sepia and humanizer passes both ran on this file, and the house rules check ran by script.

---

## Main post (266 characters with the t.co count) [attach `card_01_slice.png`, `card_06_compare.png`, `card_07_nine-windows.png`, `card_08_phone.png`]

I think this is the best ball flight simulator on the internet, and it's free.

Set face, path and attack angle, hit, and watch it fly. A label names the shot. Built so instructors can teach ball flight laws with something a student can see.

https://doglegdata.com/ball-flight/tool.html

## Reply 1, the tags (160 characters)

Coaches whose read I'd value on this: @KraftyGolf_ @adamyounggolf @AndrewRiceGolf @Jacobs3D @SashoMacKenzie @cordie_golfwell

What should it do that it doesn't?

## Reply 2, the article (154 characters with the t.co count)

Every number comes from my flight model, fitted to TrackMan's published tables. The article says where I had to assume something:

https://doglegdata.com/ball-flight/

---

## Variant with the tags in the body (273 characters with the t.co count)

I think this is the best ball flight simulator on the internet, and it's free. Built so instructors can teach ball flight laws with something a student can see.

@KraftyGolf_ @adamyounggolf @AndrewRiceGolf @Jacobs3D @SashoMacKenzie @cordie_golfwell

https://doglegdata.com/ball-flight/tool.html

---

## Who gets tagged, and why

Handles checked by web search on 2026-10-02; confirm each profile once more before posting.

- **@KraftyGolf_**, Justin Kraft. The bio names him Director of Instruction at Spring Hill and Golf Digest's number one teacher in Minnesota, which matches the Kraftygolf Studio coverage. Two other accounts carry his name (@justink22, @justin_kraft7); this is the one with the Spring Hill bio. Tagging him in public is a normal "have a look" and does not name him as the lab's first user. That stays private until he says otherwise, so the post never calls him a collaborator.
- **@adamyounggolf**, Adam Young, coach and author of The Practice Manual, writes about skill learning and strike.
- **@AndrewRiceGolf**, Andrew Rice, TrackMan Master and Golf Digest Top 50 teacher. His writing on D-plane and face-to-path is the kind of thing the lab animates.
- **@Jacobs3D**, Michael Jacobs, Jacobs 3D, biomechanics and club delivery.
- **@SashoMacKenzie**, Dr. Sasho MacKenzie, biomechanist, not an instructor, and a frequent critic of ball flight claims, which is the read the lab needs.
- **@cordie_golfwell**, Cordie Walker, GolfWell podcast. His zero-path episode with Justin Kraft and Dr. Benoit started this piece (`docs/plans/2026-09-28-004-ball-flight-laws-design.md`), the same way the 002 tags earned theirs.

Left off: Benoit (his data stays off limits and he has no part in this), and anyone from the 002 tag list (`@HackItOutGolf`, `@LouStagner`, `@4golfonline`, `@GregChalmersPGA`) since this release did not come from them. Add @4golfonline (Mark Crossfield) if Sunny wants a second instructor who posts ball flight content every day; the handle earned its credit on 002 and is already verified.

---

## Alt text

**`card_01_slice.png`:** Screenshot of the Dogleg Data Ball flight lab: an average amateur driver with the path 4 degrees out-to-in and the face square, the tracer curving right over the range, labeled Slice, finishes 19 yd right, with the swing sliders and shot tiles beside it.

**`card_06_compare.png`:** Screenshot of the lab's Compare mode: the slice pinned as A, the path moved to 2 degrees out-to-in as B, and a table showing the curve fall from 21.4 to 11.3 yards and the shot name change from Slice to Fade.

**`card_07_nine-windows.png`:** Screenshot of the lab's 9 Windows mode: all nine 7-iron tracers over the range, a three-by-three grid of high, mid and low draw, straight and fade windows, and the recipe for the low fade.

**`card_08_phone.png`:** Screenshot of the lab on a phone: the slice's tracer over the range above, and the Adjust shot drawer open below with club speed, attack angle, club path and face angle sliders.

## Numbers used

- Curve 21.4 to 11.3 yd and the Slice to Fade change on the Compare card: on-screen values from `launch/004-social/out/labels.json` and the card, matching `004_Caption.md` keys `cx-curve` (21) and `cx-curve2` (11). Model.
- Slice finishes 19 yd right: `cx-finish` (19). Model.
- "Fitted to TrackMan's published tables": `docs/adr/0004-ball-flight-model.md`, `docs/sources/004_Source_Log.md`.
- "Best ball flight simulator on the internet": Sunny's claim, stated as "I think".
