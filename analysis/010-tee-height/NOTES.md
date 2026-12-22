# 010 build notes: tee height lab

Conductor's working notes for issue #96. 150 lines at most; oldest attempts trimmed to one line each.

## Spec run, 2026-12-21 19:41 UTC (conductor)

- Picked #96 after #99 (009) merged as 9ddd2be and moved to `stage:unlisted`. No backlog order in Org state covered #96 to #98; #96 ranked first in demand study 2 (#94) on demand, then sources. #98 stays held (no roll deceleration source); #97 may fit as a lab panel.
- Researcher (Sonnet 5.5) wrote SOURCES.md S1 to S18 from R22-08 and R22-07, 10 web requests, two usga.org 403s (R&A copies used). No page held instructions aimed at agents. Its tool list held no add_repo.
- Findings that shaped the spec: R22-08 Tables 5 and 6 mix driver and 3-wood; spin rose with a lower tee only in Table 3; the two robot studies disagree on ball speed below center; attack angle per inch (1.69 to 1.85 deg) is the most stable number.
- SPEC.md: tee height drives strike height, attack angle and club speed per S6, then the 004 lab model gives carry. Six open questions for the contract, led by the lab's symmetric smash loss.
- Next: evaluator writes the contract. Then builder, artist, writer, search specialist.

## Contract, 2026-12-21 20:42 UTC (evaluator)

- CONTRACT.md settles the six open questions: lab smash loss kept and disclosed; default set men Phase I all nine (labeled, turf shots included); club speed held, shown as a note; no gap bar, modeled and measured per inch shown side by side; tee input 0.25 to 2.5 in with a warning outside 0.6 to 1.669 in; parity 1e-9 on tee arithmetic, rel 1e-7 on flight outputs.
- Finding: the model gives 3.9 yd carry per inch at 95 mph against 12.2 measured (men Phase I all) and 5.9 (driver only). The strike lever loses carry in both directions because the lab's smash loss is symmetric.
- Public tests: `tests/test_contract_tee.py` (55 cases, checked green against a throwaway prototype, not committed) and `tests/test_contract_parity.py`. Browser: `eval/tee-height/` 12 cases, 8 claims. Holdout committed to the private repo.
- Next: builder writes `tee.py`, `export.py`, `results/`, and `site/tee-height/`. No change to `site/ball-flight/` or `analysis/004-ball-flight-laws/`.

## Build attempt 1, 2026-12-21 20:45 UTC (conductor)

- Builder (Opus 5.5): `tee.py`, `export.py`, `results/` (published.json default + 12 case ids, per_inch.csv 60 rows), `site/tee-height/` (index.html, tee.js, view.js, app.js, tee.css, data/tee.json, tests/parity.mjs). Tool list held no add_repo.
- Conductor re-ran: pytest 010 59 passed; parity.mjs OK (~9,600 checks, max diff ~1e-10, page text matches published.json); 004 parity OK; no diff under `site/ball-flight/` or `analysis/004-ball-flight-laws/`.
- Precision note: lab `presets.json` rounds driver spin trim to 6 digits (spin off ~1.3e-7 rel, past the 1e-7 bar), so export.py writes the full-precision preset to `site/tee-height/data/tee.json`; tee.js reads that. Lab files untouched.
- Not run: axe (not installed here); 004 pytest has 1 fail + 2 import errors from missing scipy, same with 010 files stashed.
- Known: rounded lever parts may not sum to the combined change; page prints the interaction value.
- Next: artist hero, writer prose and posts, search specialist meta and schema.

## Artist

- Model: `gemini-3-pro-image` (generateContent, aspectRatio 16:9), 3 generations. Picked v3: a low side view on a tee box, four tees rising from very low to very tall like chart bars, a ball on its tee beside a soled ink driver head, a cream fairway winding to denim hills under a clay sun. Rejected v1 (same picture with a cream margin on all four sides) and v2 (club head drawn as a hollow loop).
- Art: `site/tee-height/art/hero-1376.webp` (24 KB, 1376x508) and `hero-720.webp` (12 KB, 720x266), cropped from y 200 to 708 of one 1376x768 image, no retouch. 0 green px (52 tan edge px in the yellow hue band, none visible), no text.
- Prompt v1 (kept, v3 sent it with v1 attached): "Brand: "Dogleg Data," a golf analytics brand with a vintage country-club-meets-streetwear aesthetic, inspired by Malbon Golf's retro-leisure style. Flat vector illustration, screen-print texture acceptable, no gradients, no 3D, no photorealism, no drop shadows. Strict palette: cream #F4EDE0, soft ink black #1C1B18, baked clay orange #C05A36, faded denim blue #5B7FA6, oxblood #7D362E, saddle tan #8A7F6E. Never use green or yellow. A wide horizontal retro travel-poster illustration, like a 1970s screen print, of a driver tee shot setup seen from a low angle right down at ground level on a tee box, side view. In the center, a cream golf ball with dimples sits on a tall wooden tee pushed into flat saddle tan turf. Just behind the ball, a big rounded ink black driver head rests soled on the ground, its face toward the ball, the top of the ball rising above the crown. To the left of the ball, a neat row of four more wooden tees in clay and oxblood stands in the turf at clearly different heights, from very low to very tall, like the bars of a chart, all set on one baseline. Beyond the tee box, a long cream fairway ribbon runs away to the horizon between rough bands in saddle tan and clay, never green, with ink tree silhouettes, layered faded denim hills, a low clay sun and a calm cream sky. Big flat shapes, clean edges. The artwork bleeds off all four edges of the canvas with no cream margin, no border, no vignette, no strip at any edge. No text, letters, numbers, logos, frame, people or hands."
- v3 addendum: "Same design as the attached image, minor variations: keep its composition, shapes and colors, the row of tees rising from very low to very tall, the ball on its tee and the solid rounded ink driver head beside it. Change one thing: make it full-bleed edge-to-edge artwork. Remove the cream paper margin on all four sides: the cream sky touches the very top edge, the saddle tan turf runs off the bottom edge, and the trees, rough and fairway run off the left and right edges. No frame, no inset panel, no border, no strip at any edge."
- Fit (Playwright, deviceScaleFactor 1): 390x844 and 1280x800 no hero (slot rule), 768x1024 full banner, 1280x1024, 1440x1080 and 1920x1200 a band. No console errors, no failed requests, no horizontal scroll. `#answer` foot on the first screen everywhere but 1280x800 (819 px with no hero, so not the art). `tee.css` band height changed from 100vh - 812px to 100vh - 845px (the 010 answer card is 649 px tall; 812 put its foot at 1047 px on 1280x1024) and object-position from 50% 40% to 50% 46% so the whole ball shows. No og:image added; that is the search specialist's head.

## Writer

- Page: lede and a few sentences tightened, new "With a student" card (CSS grid area `coach`), a lead line in sources on where numbers come from. No number, id, disclosure sentence or view.js string changed.
- Posts 010-01 to 010-05 (`after: stage:live`, 010-05 carries the link), element screenshots in `launch/010-social/`.
- No LinkedIn draft: it qualifies when the tool is promoted to live. Tool list held no add_repo.

## Search

- Sonnet 5.5, no add_repo held. Head tags, JSON-LD (WebApplication + WebPage, no FAQ, as 009) and llms.txt line added, as 009 did at build. Inbound links and sitemap wait for promotion, as for 009. No ball-flight files.
- Links to `/tee-height/` at promotion: `site/tee-shot-distance/index.html`, after "Do you hit driver on most par 4s?": `<p>For the tee itself, see <a href="../tee-height/">how high to tee your driver</a>.</p>`; `site/club-gapping/index.html`, Model source item: `<a href="/tee-height/">Driver tee height</a> changes strike and attack angle.`; `site/index.html`: home card "Tee height lab".
- Sitemap at promotion: `<url><loc>https://doglegdata.com/tee-height/</loc><lastmod>(promotion date)</lastmod><priority>0.9</priority></url>`

## Build attempt 1 wrap, 2026-12-21 21:10 UTC (conductor)

- Crew ran builder, artist, writer, search specialist in order; none held add_repo; no fetched or API text held instructions.
- Conductor re-ran after the crew: pytest 010 59 passed, 010 parity OK, 004 parity OK, no diff under `site/ball-flight/`, `analysis/004-ball-flight-laws/` or `site/sitemap.xml`.
- Not run here: the gate's browser runner, axe and the judge (no axe/puppeteer installed). Writer deferred the LinkedIn draft to promotion; publisher.md says the writer prepares it in the tool's PR, so a later pass may add it.
- Next: evaluator gate on the build PR.
