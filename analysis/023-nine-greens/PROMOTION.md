# 023 promotion patch: Nine Greens and the Games section

For the evaluator, after the soak check. Until then `site/nine-greens/` and `site/games/` have no nav link and no sitemap entry. Tools 012, 015 and 017 already link to the game.

## 1. Header and footer, every page

Put a Games link after Tools in the header and in the footer. The path before `tools/` stays as each page has it. From the repo root:

```bash
grep -rl 'tools/"' site --include=*.html | xargs perl -0pi -e 's{((?:\n[ \t]*)?)<a href="([^"]*)tools/"( aria-current="page")?>Tools</a>}{$&$1<a href="$2games/">Games</a>}g'
```

- All 33 pages under `site/` have the header and the footer, `ball-flight/tool.html` on one line each. `grep -rL 'games/">Games</a>' site --include=*.html` must print nothing, and `grep -rc 'games/">Games</a>' site --include=*.html` must print 2 for each page.
- In `site/games/index.html`, add `aria-current="page"` to the header link.
- Phone header, checked on a copy of `site/` with Playwright, fonts loaded: **leave `nth-child(n + 3)` in `site/assets/css/dd.css` as it is.** With that rule the phone shows the logo, Tools and Games, and nothing scrolls sideways: at 390 px the logo ends at 163 and the links run from 254 to 370; at 320 px the logo ends at 157 and the links run from 194 to 306. Research leaves the phone header and stays in the footer.
- Three links do not fit. With `nth-child(n + 4)`, Research ends at 383 px on a 390 px screen, past the 370 px edge of the column, and the page scrolls sideways at 360 px (383) and 320 px (369).

## 2. Home page, `site/index.html`

A new band between the pink band and the featured ball flight lab, above `<section class="band is-rough is-tall" aria-labelledby="featured-h">`. White, since pink sits above it and pale rough below:

```html
<section class="band" id="games">
  <div class="wrap duo is-beside">
    <div>
      <p><b>Today's game: Nine Greens</b></p>
      <h2>What handicap do you putt like?</h2>
      <p class="lead">Putt nine real greens and find out. A new nine each day, the same for everyone. Free, no sign-up.</p>
      <p class="after"><a class="btn is-pink" href="nine-greens/">Play today's nine</a></p>
    </div>
    <a href="nine-greens/" tabindex="-1" aria-hidden="true"><img src="nine-greens/view.webp" width="1376" height="742" alt="" loading="lazy" style="display:block;width:100%;height:auto;border-radius:6px"></a>
  </div>
</section>
```

## 3. Sitemap, `site/sitemap.xml`

After the entry for `/tools/`, with the day of promotion as `lastmod`:

```xml
  <url>
    <loc>https://doglegdata.com/games/</loc>
    <lastmod>YYYY-MM-DD</lastmod>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>https://doglegdata.com/nine-greens/</loc>
    <lastmod>YYYY-MM-DD</lastmod>
    <priority>0.9</priority>
  </url>
```

## 4. `site/llms.txt`

After the Tools line:

```
- [Games](https://doglegdata.com/games/): Free golf games in the browser, with no sign-up.
- [Nine Greens](https://doglegdata.com/nine-greens/): What handicap do you putt like? A daily putting game on nine real greens, drawn from U.S. Geological Survey heights and OpenStreetMap shapes. Each round gets a level on a scale made for fun, from Tour pro to past a 30 handicap. The page also has the putts real golfers take from the same nine distances, estimates: 15.7 for a 0 handicap, 16.7 for a 15 and 17.2 for a 30, with sources.
```

## 5. Tools page

No change to `site/tools/`. It lists calculators, and the header and footer links from step 1 reach Games.

## 6. After the patch

- Set the `lastmod` of `https://doglegdata.com/` in the sitemap to the day of promotion, for the new home card.
- `node scripts/design/check-all.mjs`, then look at the header at 320, 390, 820 and 1440 wide.
- `node scripts/seo/share-cards.mjs nine-greens` if the first green on the calendar changed.
- The rank line stays off until the score service is deployed (`workers/scores/README.md`). The game does not wait for it.
