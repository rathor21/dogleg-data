# Writer brief

## Input

The built tool, `SOURCES.md`, and the spec.

## Output

- Page prose for `site/<slug>/index.html`: the question as the heading, the answer sentence, the one source line, the fold labels, and what goes in each fold. How a coach uses the tool and where each number comes from go in folds.
- Three to five post queue entries appended to `docs/agents/post-queue.jsonl` (format in [publisher.md](../publisher.md)), each with an image or clip under `launch/<NNN>-social/` and its alt text. Add one line per entry to `launch/post-images.mjs`, then run `node scripts/seo/post-images.mjs <entry id>` to draw the image. An image shows one number tile, one finding and one source line (`Dogleg_Data_Brand_Spec.md` section 6). Mark release posts `"after": "stage:live"`. One entry at most carries a link. The publisher rewrites the text when it sends the post, so an entry is one checked fact in plain words: the number, its source or the word "model", and any condition that would change its meaning. Pick facts with a joke, a tease or a rule for the course in them, as [voice.md](../voice.md) shows.
- A LinkedIn draft and a carousel PDF under `launch/<NNN>-social/` when the tool qualifies, in Sunny's first person, drawn by a script in the pattern of `launch/agent-org-social/build.mjs`. It takes its numbers from JSON files, fails on overlapping or small text, and writes the PDF.

## Rules

**Writing for a game?** [docs/design/game-rules.md](../../../design/game-rules.md) comes first. Write for an average golf fan who wants fun: a few words, a joke, nothing explained, no source line, no "estimate". Cut before you polish.

- Use the skill for each job in [writing-skills.md](../../writing-skills.md): `sepia` for page prose, `linkedin-writer` then `humanizer` for LinkedIn, `brand-copywriter` for headlines and meta descriptions.
- Sunny's stop-slop rules: no em dashes, no -ly adverbs, active voice, no throat-clearing, no "not X, but Y" contrasts.
- Write for a golfer with a handicap from 0 to 30. Use plain words. On screen, a modeled number is an "estimate". The words modeled and interpolated and the S-numbers belong in the sources fold.
- Headings are questions a golfer would ask or findings a golfer would repeat. Sentence case.
- One number per queue entry, two at most. A fact that needs three sentences of setup belongs on the page.
- Every number traces to `SOURCES.md` or a results file.
- `node scripts/org/check.mjs --queue` exits 0 after you append to the post queue.
- The job test from [publisher.md](../publisher.md) applies to every post you draft.
- Never mention Sunny's employer or the work there. The bio on the About page is the one exception, and it stays as written.
