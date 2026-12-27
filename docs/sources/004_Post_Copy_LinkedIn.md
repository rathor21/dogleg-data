# LinkedIn Post: Analysis Nº 004 (Sunny, personal profile)

## Private message to Justin (NOT FOR POSTING)

Send this as a text. Nothing in it goes public.

> Justin, I built a lab where you set a student's face, path and attack angle, watch the ball fly, and text them a link to that same shot, and I'd like your read on it: https://doglegdata.com/ball-flight/tool.html

---

Analysis Nº 004 went live 2026-09-29: the article "Face, Path, and the Ball Flight Laws, in Numbers" at https://doglegdata.com/ball-flight/ and the Ball flight lab at https://doglegdata.com/ball-flight/tool.html.

This version, written 2026-10-02, replaces the four-post, numbers-first plan with one casual post about the tool. Sunny's call: the lab is the best thing Dogleg Data has built, the post should say it is the best ball flight simulator on the internet and that he built it so instructors can teach ball flight laws, and a carousel of screenshots carries the shot shapes and features, since video does not travel on LinkedIn. The earlier plan (driver hit-up, draw versus fade, the two rules, nine windows, each with its number ledger) is in git history at commit 01d5034 if any of it becomes a follow-up post.

**Assets:** `launch/004-social/out/carousel.pdf`, nine 4:5 pages captured from the live lab by `launch/004-social/export.mjs` (see the README there). `labels.json` in the same folder holds the shot name the lab printed on each card. Re-run the export after any model change and check the card captions below against it.

**Posting notes:** personal profile, like 002 and 003. Post type is a document (the PDF), with the caption as the post text. The link goes in the first comment, never the body. No hashtags. No tags on LinkedIn, matching 002 and 003; the tag list for X is in `004_Post_Copy_X.md`. No instructor is named: Justin is the first user and that stays private until he says otherwise. The nine-windows drill belongs to Tiger Woods and the recipes are Dogleg Data model output, and the caption keeps those apart. "Best ball flight simulator on the internet" is Sunny's opinion, written in the first person as his claim, and nothing in the post dresses it up as a measurement. The sepia and humanizer passes both ran on this file, and the house rules check (no em dashes, no -ly adverbs, no "not X, it's Y") ran by script.

---

## Three hook options

**The claim**
I think I built the best ball flight simulator on the internet, and it's free.

**The student**
Slicers: your coach can now show you your slice before you hit it, and what happens to it when the path moves two degrees.

**The whiteboard**
Face sets the start line and face-to-path sets the curve. Every instructor says it. The lab shows it with the ball in the air, and a student can move the sliders themselves.

The claim leads the full post below. It is the sentence Sunny wants to say, it earns the carousel, and the second paragraph backs it up with what the lab does before anyone has to take his word for it.

## Full post (1,227 characters)

I think I built the best ball flight simulator on the internet, and it's free.

It's called the Ball flight lab. Set the club speed, attack angle, club path and face angle, hit, and watch the ball fly over the range. A label names the shot (slice, pull hook, push draw) and says where it finished. TrackMan-style tiles show launch, curve, carry, total and height against the ideal band for that club and player.

I built it so instructors can teach ball flight laws with something a student can see. Load the student's slice. Pin it. Move the path from 4 degrees out-to-in to 2, and the curve drops from 21 yards to 11 while they watch. Copy the link, text it, and the same shot opens on their phone.

It has presets for PGA Tour, LPGA Tour and average amateur speeds, a Compare mode for two shots, a Present mode for the TV in the studio, a left-handed switch, and a 9 Windows mode that flies Tiger Woods' nine-window drill with a modeled recipe for each.

The numbers come from my flight model, fitted to TrackMan's published tour averages and launch charts. Where I had to assume something, the article says so.

Screenshots in the carousel. Links in the first comment. Coaches, what would you want it to do that it doesn't?

## First comment

The Ball flight lab: https://doglegdata.com/ball-flight/tool.html

The slice from the carousel, ready to pin: https://doglegdata.com/ball-flight/tool.html?c=driver&p=amateur&s=94&a=-1.8&l=15.1&pa=-4&f=0

The article behind it, Face, Path, and the Ball Flight Laws, in Numbers: https://doglegdata.com/ball-flight/

## Document title and description

LinkedIn asks for a title on a document post and shows it above the pages. Use "Ball flight lab" as the title. There is no per-page alt text field on a document post; the description below is the one place to describe the pages for a screen reader.

Description: Nine screenshots of the Dogleg Data Ball flight lab: a straight drive, a slice, a pull hook, a draw, a fade and a push slice, each with the tracer over the range and the shot's numbers; a Compare view of a slice turning into a fade; all nine of Tiger Woods' windows flown at once; and the lab on a phone.

---

## Carousel (9 pages, `launch/004-social/out/carousel.pdf`)

Page order, with the lab's own on-screen label on each card. Every card is the lab itself at 1080x1350, so the Dogleg Data header, the mode tabs and the swing panel carry the branding; no text is burned in.

1. **Cover, Straight.** PGA Tour driver on the lab's ideal delivery, the view the lab opens on. Label: Straight, finishes on line.
2. **Slice.** Average amateur driver, 94 mph, path 4 degrees out-to-in, face square. Label: Slice, finishes 19 yd right. This is the article's coaching example and the deep link in the first comment.
3. **Pull hook.** Tour 7-iron, path 2 degrees out-to-in, face 6 degrees closed. Label: Pull hook, finishes 31 yd left.
4. **Draw.** Tour driver, path 4 degrees in-to-out, face 2.5 degrees open: starts right and works back. Label: Draw, finishes 7 yd left.
5. **Fade.** The mirror of the draw. Label: Fade, finishes 6 yd right.
6. **Push slice.** Tour 7-iron, path 2 degrees in-to-out, face 8 degrees open. Label: Push slice, finishes 35 yd right.
7. **Compare.** The slice from page 2 pinned as A, the path moved to 2 degrees out-to-in as B. The table shows curve 21.4 yd to 11.3, side 18.9 to 10.0, and the shot name going from Slice to Fade.
8. **9 Windows.** All nine 7-iron windows flown at once, the grid of recipes beside the range, and the lab's own line that the drill is Tiger Woods's and the recipes are model output.
9. **Phone.** The slice on a phone with the Adjust shot drawer open: the tracer above, club speed, attack, path and face sliders below.

Trim to the first seven if nine feels long; the 003 research (`docs/sources/003-scoping/viz-trends.md` §3) puts the sweet spot at six to nine pages. If Sunny wants Present mode in the set, capture `c=driver&p=amateur&s=94&a=-1.8&l=15.1&pa=-4&f=0` with the `present` action at 1920x1080 and swap it for the phone card; the export script does not do that yet.

---

## Numbers used, and where each comes from

- **Curve 21 yards to 11** when the amateur driver's path moves from -4 to -2 with the face square: `docs/sources/004_Caption.md` keys `cx-curve` (21) and `cx-curve2` (11), article Chapter 6, deep link `/ball-flight/tool.html?c=driver&p=amateur&s=94&a=-1.8&l=15.1&pa=-4&f=0`. The lab prints 21.4 and 11.3 on the Compare card, which rounds to the same. Model.
- **Presets for PGA Tour, LPGA Tour and average amateur**, the club speed slider, Compare, Present and 9 Windows modes, Pin this shot, Copy link, the Hand switch: `site/ball-flight/tool.html`, `state.js`, `present.js`, `compare.js`, `windows.js`. Interface facts.
- **Fitted to TrackMan's published tour averages and launch charts:** flight calibrated to the TrackMan 2023 PGA and LPGA tables and the 2010 driver chart, launch and spin bands from TrackMan and PING (`docs/adr/0004-ball-flight-model.md`, `docs/sources/004_Source_Log.md`). "Where I had to assume something, the article says so" points at Method and limits and the modeled tags.
- **Free:** the lab is a static page with no account, no login and no paywall.
- **Tiger Woods' nine-window drill, with a modeled recipe for each:** `windows.json`; the lab's own disclaimer reads "Recipes are Dogleg Data model output. The nine-window drill is Tiger Woods's."
- **Best ball flight simulator on the internet:** Sunny's claim, stated as "I think". No comparison was run against other simulators and none is implied.

## Numbers left out

Everything from the earlier four-post plan: the driver hit-up chart numbers (266 to 295 yards), the iron flip (172 to 157), the draw-versus-fade carry and total, the 83 and 73 percent face shares, the 2.0 against 2.3 curve ratio, and the nine-window recipes. They need the caveats the article carries and this post is about the tool. Commit 01d5034 holds that copy with its ledger.

Two lab-versus-article wording gaps surfaced while capturing the cards, and the post avoids both: the article's "draw" (Tour driver, path +4, face 0) reads Hook in the lab on the ideal delivery, and the article's "push slice" (7-iron, path +2, face +6) reads Push fade. The cards use deliveries that print the names the captions use.
