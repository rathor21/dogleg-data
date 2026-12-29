# 023 promotion patch: Nine Greens and the Games section

For the evaluator, after the soak check. Until then `site/nine-greens/` and `site/games/` have no nav link and no sitemap entry. Tools 012, 015 and 017 already link to the game.

## 1. Header and footer, every page

Put a Games link after Tools in the header and in the footer. The path before `tools/` stays as each page has it. From the repo root:

```bash
grep -rl 'tools/"' site --include=*.html | xargs perl -0pi -e 's{(\n\s*)<a href="([^"]*)tools/"( aria-current="page")?>Tools</a>}{$&$1<a href="$2games/">Games</a>}g'
```

- 33 pages have the header. Check with `grep -rL 'games/">Games</a>' site --include=*.html`: only pages without a site header should be left.
- In `site/games/index.html`, add `aria-current="page"` to the header link.
- `site/assets/css/dd.css`, "Method and Cite us move to the footer": a phone shows the first two header links. With Games second, Research drops off the phone header. Change `nth-child(n + 3)` to `nth-child(n + 4)` only if three links and the logo fit at 320 px. Measure first with `node scripts/design/width-check.mjs`. If they do not fit, leave the rule: the footer lists every link.

## 2. Home page, `site/index.html`

A new band above `<section class="band" id="tools">`:

```html
<section class="band is-pink" id="games">
  <div class="wrap">
    <h2>Today's game</h2>
    <ul class="rows">
      <li><div><h3><a href="nine-greens/">What handicap do you putt like?</a></h3><span class="name">Nine Greens</span></div><p>Putt nine real greens, the same nine for everyone, and find out what handicap you putted like. A new nine each day.</p></li>
    </ul>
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

## 5. After the patch

- `node scripts/design/check-all.mjs`, then look at the header at 320, 390, 820 and 1440 wide.
- `node scripts/seo/share-cards.mjs nine-greens` if the first green on the calendar changed.
- The rank line stays off until the score service is deployed (`workers/scores/README.md`). The game does not wait for it.
