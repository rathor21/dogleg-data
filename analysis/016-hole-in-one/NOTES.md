# 016 build notes: hole-in-one odds

Conductor notes, newest last. 150 lines at most; older attempts trimmed to one line.

## 2026-12-22 spec run (conductor, 07:41 UTC, on the merge of #132)
- Picked #118: #132 (015) merged as d0a2185 and #117 moved to `stage:unlisted`, so no tool in flight. No revert or live-check issue, `stuck` empty, no demand study open. Org state's backlog order named only #98 (shipped); #118 is the one open `tool-idea`.
- Overlap check: 008 prices aim on a green, 015 covers putt make odds. No shipped tool answers ace odds.
- Researcher (Sonnet), no add_repo held, wrote SOURCES.md S1 to S13. No page held instructions. HTTP 403: Golf Digest, PGA.com explainer (the issue's link), USGA definitions, MyGolfSpy. HTTP 404: two R&A pages, PGA Tour stats 02517 to 02524.
- Best inputs: S10 Shot Scope par-3 proximity by handicap (0 to 25, three bands), S7 PGA Tour 2026 proximity by distance, S12 catch area from 012's capture speed (0.139 m2 at stimp 10). Checks: S1/S2 claims, S8 tour attempts (weak).
- My check (centred isotropic normal, Rayleigh mean, stimp 10): 15 hcp 1 in 8,690 / 22,600 / 45,200 at the S10 bands; 150 yd interpolated 74.5 ft, 1 in 14,800; Tour 150-175 1 in 2,170. Inside the claimed 2,500 to 12,500 range.
- SPEC.md written; six open questions for the contract. Fly-in aces and flagstick in are out of v1 (no source).
- Same run: 015 follow-ups PR #133 (hero into the intro, even input rows, caution leads, metres lead line, three playbook lessons).
- Next: evaluator writes CONTRACT.md. Then builder, artist, writer, search specialist.

## Artist, 2026-12-22
- Opus 5.5, no add_repo held. `gemini-3-pro-image` (generateContent, IMAGE only, aspectRatio 21:9, 1584x672), 2 generations, v2 kept; no text part returned.
- Prompt v1 (dropped: the tee box came out denim blue and read as water): 010's house-style preamble (through "Never use green or yellow."), then "A wide horizontal retro travel-poster illustration, like a 1970s screen print, of a quiet par-3 hole seen from a low angle on the tee box. In the left foreground, the flat edge of the tee box in muted cool dusty saddle tan turf. Far away in the right half, a small round putting surface in a lighter greyish tan ring, with a slim ink flagstick carrying a small plain clay pennant with no letters. A single cream golf ball flies toward the flag along a thin dashed cream arc that rises from the tee and falls toward the pin. Between tee and green, a calm denim blue pond and low turf bands in saddle tan and clay, never green, with no gold, ochre, mustard or yellow cast. Beyond the green, low ink tree silhouettes, layered faded denim hills, a low clay sun and a calm cream sky. Calm, sparse, lots of empty space, big flat shapes, clean edges. The artwork bleeds off all four edges of the canvas with no cream margin, no border, no vignette, no strip at any edge. No text, letters, numbers, logos, frame, people or hands."
- Prompt v2 (kept): the same preamble, then "A wide horizontal retro travel-poster illustration, like a 1970s screen print, of a quiet par-3 hole seen from a low angle on the tee box. In the left foreground, a flat raised rectangular tee box of muted cool dusty saddle tan turf, the same tan as the fairway, never blue, with one small clay tee marker ball on it. Far away in the right half, a small round putting surface in a lighter greyish tan ring, with a slim ink flagstick carrying a small plain clay pennant with no letters. A single cream golf ball flies toward the flag along a thin dashed cream arc that rises from the tee and falls toward the pin. Between tee and green, a calm denim blue pond and low turf bands in saddle tan and clay, never green, with no gold, ochre, mustard or yellow cast. Beyond the green, low ink tree silhouettes, layered faded denim hills, a low clay sun and a calm cream sky. Calm, sparse, lots of empty space, big flat shapes, clean edges. The artwork bleeds off all four edges of the canvas with no cream margin, no border, no vignette, no strip at any edge. No text, letters, numbers, logos, frame, people or hands."
- No crop: the art bleeds on all four edges (left, right and bottom are tee and turf; top is sky). Art: `site/hole-in-one/art/hero-1376.webp` (19 KB, 1376x584), `hero-720.webp` (9 KB, 720x305), webp q82.
- Pixel check (as 014: green hue 75 to 170, sat over 0.12, value over 0.25; yellow hue 45 to 75, sat over 0.30). Source v2: green 0, yellow 431, all in ink silhouettes at value near 0.1. Dark pixels (value under 0.35) were set to the palette ink's saturation (0.14, ink #1C1B18 sits at hue 45), 18,578 px changed: source then 0 green, 0 yellow. Decoded webp, from 4:2:0 chroma: 1376 has 5 green and 957 yellow, 27 of them over value 0.25; 720 has 2 and 807, 8 over 0.25. 015's shipped webp scores the same way (1376: 2 green, 4,744 yellow, 0 over 0.25), so its 0 px was a source count. No surface reads green or yellow; turf is saddle tan and clay, the green a grey-tan ring.
- Wired: `#hero` gets "has-art" and the img (sizes 132px at 700 px and up, 100vw below), plus og:image (with width, height, alt) and twitter:image. twitter:card left as "summary" for the search specialist.
- Fit (builder's CSS unchanged): 390x844 and 844x390 no hero (hidden by the builder's CSS); 768x1024 hero 124x56 at y 129, in the intro beside the title, vs "1 in 14,800" 318x62 (60.8 px type) at y 325; 1280x800 hero 124x56 at y 233, intro column 3, vs "1 in 14,800" 348x69 (67.2 px type) at y 362. No console errors, no sideways scroll at any size. For the builder: at 1280 the lede in intro column 2 is about 110 px wide and runs to nine lines beside the hero.
- `node scripts/org/check.mjs hole-in-one`: exit 0 (60 tests, parity max deviation 0, 15 page states).

## Writer, 2026-12-22
- No add_repo held. `sepia` refactor on page prose: lede, coach ctx and short-hole line, upper-bound and above-25 notes, three source bullets (view.js, export.py, regenerated; parity OK). No number, id or model changed.
- Queue 016-01 to 016-05 (`after: stage:live`, 016-05 carries the one link), screenshots in launch/016-social/. No LinkedIn draft: not live, no milestone.

## Search specialist, 2026-12-22
- Head: title, description, og and twitter tags (summary_large_image, hero-1376.webp), JSON-LD WebApplication + WebPage with image (no FAQ), as 015. `site/llms.txt` line added. No add_repo held.
- No sitemap, nav, hub, home or inbound link edit: the page stays unlisted until the soak check.
- Sitemap at promotion: `<url><loc>https://doglegdata.com/hole-in-one/</loc><lastmod>(promotion date)</lastmod><priority>0.9</priority></url>`
- Inbound links at promotion (site/ball-flight/ gets none: read only):
  - `site/aim-sandbox/index.html`, "What the tool leaves out" list, new last item: `<li><b>No ace odds.</b> For the chance of a hole in one by length and handicap, see the <a href="/hole-in-one/">hole-in-one odds</a>.</li>`
  - `site/putting-speed/index.html`, "What it leaves out" list, append to the "Flagstick out." item: ` The same capture speed sets the catch zone in the <a href="/hole-in-one/">hole-in-one odds</a>.`
  - `site/tools/index.html`, new item after the newest "Tool N&ordm;" item: `<li><span class="kicker">Tool N&ordm; 016</span><h2><a href="../hole-in-one/">Hole-in-one odds</a></h2><p class="q">What are my odds of a hole in one?</p><p>Set the hole length, your handicap and the green speed. See the modeled odds for one tee shot beside the Tour figure and the famous claims.</p></li>` Add `{"@type": "ListItem", "position": (next), "url": "https://doglegdata.com/hole-in-one/", "name": "Hole-in-one odds"}` to the page's ItemList.
  - `site/index.html`, new first tool card, same markup as the other tool cards: thumb `hole-in-one/art/hero-720.webp` (1376x584, alt as on the page), kicker "Tool N&ordm; 016", h3 "What Are Your Odds of a Hole in One?", meta (promotion date), dek "Set a length and handicap and see the odds for one tee shot. Every odds figure is <span class=\"badge-modeled\">modeled</span>.", button "Open the hole-in-one odds" to `hole-in-one/`.

## Build run (conductor, 2026-12-22 08:45 to 09:15 UTC, on the merge of #134), attempt 1
- Builder (Opus, no add_repo held): 83e292d model, 4ddded8 export/JS port/parity, d3e0dad page and prerender entry, 0540eac crawlable-answer caption. Focal number: the reader's "1 in N", clay Fraunces 900, nowrap, cautions (MODELED, upper bound) before it; Tour smaller below.
- Artist (Opus): a61e561, 2 generations, v2 kept. Conductor: fc0e599, laptop intro columns `minmax(0,1.1fr) minmax(0,1fr) auto` (the lede had shrunk to 117 px and nine lines beside the hero).
- Writer (Sonnet): 74167ee, sepia prose pass, posts 016-01 to 016-05 (after stage:live, link on 016-05), no LinkedIn draft. Search specialist (Sonnet): d2a554d, head, JSON-LD, llms.txt; promotion snippets above. None held add_repo.
- Check: `check.mjs hole-in-one --queue` exit 0: 60 tests, parity max dev 0, 15 page states, queue 57 entries. Prerender second run unchanged.
- Known risks (builder): years line sentence lacks the word MODELED (pill only); "PGA Tour, 1994 most since 1983" wraps on phone; tighter line 1 in 3,650 (scratch, 37 ft) beside coach card's 1 in 3,700 (half of 74.5 ft), both correct.
- Not run: judge, holdout (evaluator's gate). Next: gate on the build PR; on a fail raise the lowest rubric claims first.

## Follow-ups (conductor, 2026-12-22 09:45 UTC, on the merge of #140), during the soak
- Gate PASS 0.979 (c5 11/12 laptop-compare scale bar on the ring; c6 11/12 laptop-ladder). Fixed on `fix/016-follow-ups`:
- Scale bar: moved out of the turf into a 30 px paper strip under the green (bar picks the largest step at most 40% of the width). The old `fits()` tested one corner of the box, so a 200 ft box sat on the 90% ring at 1440.
- Hero card: the S10 source cell names the printed rows: "15 hcp row" on a row, "10 and 15 hcp rows" between rows (export.py and view.js, results regenerated, parity 0).
- Not done: laptop-ladder c6 (one focal point on the ladder screen); the judge named no single element to cut.
- check.mjs hole-in-one --queue exit 0: 60 tests, parity 0, 15 states, queue 57.

## 2026-12-22, handicaps 26 to 30

- 26 to 30 now return odds, labeled ESTIMATE: from 150 yd, 1 in 30,000 at 30 (1 in 23,600 at 25, unchanged). No source prints a 30 handicap par-3 miss, so the 20 to 25 line runs on.
- `eval/hole-in-one/cases.json`: the `y=150&h=30` case now expects a labeled estimate (1 in 30,000), and `y=260&h=30` covers the state with no data.
