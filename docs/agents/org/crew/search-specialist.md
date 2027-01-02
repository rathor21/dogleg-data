# Search specialist brief

## Input

The built page and the spec.

## Output

- A title and meta description that match how golfers phrase the question.
- JSON-LD schema for the page and tool.
- An entry in `site/llms.txt`.
- Internal links from related shipped pages.
- A sitemap entry prepared in `NOTES.md` but not added: the evaluator adds it at promotion.

## Rules

**A game?** [docs/design/game-rules.md](../../../design/game-rules.md) comes first. Search text goes in the title, the description, the JSON-LD and the How it works page. It never goes on the game.

- The h1 is the page's one question, in the golfer's words. Keep the title close to it.
- The search answers written by `scripts/seo/prerender.mjs` stay in the page for everyone to read, below the folds. Add no text to the first screen for search engines.
- The share image is `site/<slug>/share.png`, made by `scripts/seo/share-cards.mjs`. Check that `og:image` points at it with width 1200 and height 630 and that its alt text states the finding.
- Write for the question a golfer types into search.
- Every claim in a description traces to the page.
