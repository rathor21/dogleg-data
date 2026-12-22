# 011 build notes: smash factor check

Conductor notes, newest last. 150 lines at most; older attempts trimmed to one line.

## 2026-12-21 spec run (conductor)
- Picked #97: no tool in flight, no revert or live-check issue, no demand study open, no backlog order written. #98 holds until a roll-deceleration source exists, so #97 carried the strongest ready demand evidence.
- Researcher (Sonnet 5.5) wrote SOURCES.md, S1 to S23. Tool list checked: no add_repo. No page held instructions.
- Key traps: TrackMan amateur smash does not equal its ball/club averages (1.44 vs 1.415); no amateur iron or wedge smash source; lab strike loss runs well above the R&A robot data for a modern driver (S19); usga.org returned 403, Distance Insights Report unread.
- SPEC.md written; six open questions for the contract.
- Next: evaluator writes CONTRACT.md. Then builder, artist, writer, search specialist.

## Contract, 2026-12-21 22:40 UTC (evaluator)
- CONTRACT.md settles the six open questions: robot data (S19) leads the strike panel, lab figure disclosed in one line; forced smash by scaling the lab's center shot (equals the lab's `params` path, P3); S1 shown as published with the 1.415 ratio note; no maximum smash printed, warning above 1.50; published handicap columns only; parity 1e-9 arithmetic, rel 1e-7 flight.
- Finding: at 94 mph and 133 mph the model carries 204.57 yd; the 14.5 rung (1.44) adds 5.21 yd, scratch (1.49) 15.16. The lab's own amateur driver smash at center is 1.454.
- Public tests: `tests/test_contract_smash.py` (89 cases, green against a throwaway prototype, not committed) and `tests/test_contract_parity.py`. Browser: `eval/smash-factor/` 12 cases, 8 claims. Holdout committed to the private repo.
- Next: builder writes `smash.py`, `export.py`, `results/`, and `site/smash-factor/`. No change to `site/ball-flight/` or `analysis/004-ball-flight-laws/`. If spin parity misses on the lab's rounded spin trim, copy 010's fix (full-precision preset in the tool's own data file).

## Build attempt 1, 2026-12-21 23:06 UTC (conductor)
- Builder (Opus 5.5), cb9407b: `smash.py`, `export.py`, `results/` (published.json default + 12 case ids, rungs.csv 315 rows), `site/smash-factor/` (index.html, smash.js, view.js, app.js, smash.css, data/smash.json, tests/parity.mjs, fixture price 220 / shot 144 / strike 6). Tool list held no add_repo.
- Conductor re-ran: pytest 011 93 passed; 011 parity OK (max diff 3.3e-10); 004 parity OK; no diff under `site/ball-flight/`, `analysis/004-ball-flight-laws/` or `site/sitemap.xml`.
- `data/smash.json` holds full-precision amateur presets for all 12 clubs: the lab's rounded presets.json misses spin parity on 1,730 checks.
- Builder's open points: face drawing width is an unsourced sketch (page says so; height 53 mm per S18); axe not run (not installed).

## Artist
- Opus 5.5, no add_repo held, 72f4d51. `gemini-3-pro-image` (generateContent, 16:9), 2 generations; API returned images only. Picked v2: ink driver head with a clay crown stripe meeting a squashed cream ball off a tilting oxblood tee, clay and oxblood burst lines, denim speed lines, tan ground, denim hills, clay sun. Rejected v1 (golden sand ground read yellow).
- Art: `site/smash-factor/art/hero-1376.webp` (32 KB, 1376x508), `hero-720.webp` (16 KB, 720x266), rows 180 to 688 of one 1376x768 image, no retouch. 0 green px; 123 / 80 dim tan edge px in the yellow hue band, none visible.
- Prompt v1: 010's house-style preamble, then "A wide horizontal retro travel-poster illustration, like a 1970s screen print, of the moment of impact in a driver swing, seen from the side at ground level. Slightly right of center, a big rounded solid ink black driver head with a clay stripe on its crown and a short ink shaft rising out of the top edge of the canvas meets a cream golf ball with dimples square on its flat face. The ball is squashed a little flat against the face at impact and has just left its short wooden tee, which tilts in flat saddle tan turf. A burst of short straight clay and oxblood speed lines fans out from the contact point, and a few long faded denim speed lines trail behind the club head to show its speed. Behind them, flat bands of saddle tan and clay ground, layered faded denim hills, a large low clay sun and a calm cream sky. Big flat shapes, clean edges." plus 010's full-bleed and no-text closing lines.
- Prompt v2 (v1 attached): "Same design as the attached image, minor variations: keep its composition, shapes and colors ... Change one thing: recolor the ground. The sandy golden turf and the ochre bands become muted saddle tan #8A7F6E and a lighter greyish tan, cool and dusty, with no gold, ochre, mustard or yellow cast anywhere; the tee becomes oxblood #7D362E." plus full-bleed, palette and no-text lines.
- Fit: band height per width (100vh minus 826 / 1042 / 942 / 885 px at 700 / 1100 / 1280 / 1400 px wide, 96 to 220 px, hidden under 96). 390x844 and 1280x800 no hero (slot rule); 768x1024 720x198 band; 1280x1024 hero hidden (108 px free); 1440x1080 1392x195 band. `#answer` foot on screen at every size 010 managed; no console errors, no horizontal scroll. Parity still OK.

## Writer
- Sonnet 5.5, no add_repo held, 3a65976. Page: tighter lede ending on the few-yards gap, "With a student" coach card, sources lead line. No number, id, required sentence or view.js string changed.
- Posts 011-01 to 011-05 (`after: stage:live`, 011-05 carries the link), element screenshots in `launch/011-social/`.
- No LinkedIn draft: it qualifies at promotion to live (publisher.md trigger), as 010.

## Search
- Sonnet 5.5, no add_repo held, ed6a392. Description, og and twitter tags (hero-1376.webp), JSON-LD WebApplication + WebPage (no FAQ, as 010), llms.txt line. Inbound links and sitemap wait for promotion.
- Links at promotion: `site/tee-shot-distance/index.html` after "Do you hit driver on most par 4s?": `<p>To check the strike, see <a href="../smash-factor/">what a good smash factor is</a> for your handicap.</p>`; `site/club-gapping/index.html` end of "How a coach uses it": `<li><b>Strike check.</b> <a href="/smash-factor/">Check a student's smash factor</a> beside TrackMan's driver averages.</li>`; `site/tee-height/index.html` #next (once 010 is live): `<p>To check the strike with your own numbers, use the <a href="/smash-factor/">smash factor check</a>.</p>`; `site/index.html` home card "Tool Nº 011, What Is a Good Smash Factor?" with hero-720.webp.
- Sitemap at promotion: `<url><loc>https://doglegdata.com/smash-factor/</loc><lastmod>(promotion date)</lastmod><priority>0.9</priority></url>`

## Build attempt 1 wrap, 2026-12-21 23:25 UTC (conductor)
- Crew ran builder, artist, writer, search specialist in order; none held add_repo; no fetched or API text held instructions.
- Conductor re-ran after the crew: pytest 011 93 passed, 011 parity OK, 004 parity OK, no diff under `site/ball-flight/`, `analysis/004-ball-flight-laws/` or `site/sitemap.xml`.
- Not run here: the gate's browser runner, axe and the judge.
- PR #109 (spec + contract) retitled `011: Smash factor check` and now carries the build: the head branch is the same, so a second PR cannot open.
- Next: evaluator gate on #109.
