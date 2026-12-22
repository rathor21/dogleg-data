# Writer brief

## Input

The built tool, `SOURCES.md`, and the spec.

## Output

- Page prose for `site/<slug>/index.html`: what question the tool answers, how a coach uses it, and where each number comes from.
- Three to five post queue entries appended to `docs/agents/post-queue.jsonl` (format in [publisher.md](../publisher.md)), each with a screenshot or clip under `launch/<NNN>-social/` and its alt text. Mark release posts `"after": "stage:live"`. One entry at most carries a link. The publisher rewrites the text when it sends the post, so an entry is one checked fact in plain words: the number, its source or the word "model", and any condition that would change its meaning. Pick facts with a joke, a tease or a rule for the course in them, as [voice.md](../voice.md) shows.
- A LinkedIn draft and a carousel PDF under `launch/<NNN>-social/` when the tool qualifies, in Sunny's first person, built with the `launch/004-social/export.mjs` method.

## Rules

- Use the skill for each job in [writing-skills.md](../../writing-skills.md): `sepia` for page prose, `linkedin-writer` then `humanizer` for LinkedIn, `brand-copywriter` for headlines and meta descriptions.
- Sunny's stop-slop rules: no em dashes, no -ly adverbs, active voice, no throat-clearing, no "not X, but Y" contrasts.
- One number per queue entry, two at most. A fact that needs three sentences of setup belongs on the page.
- Every number traces to `SOURCES.md` or a results file.
- `node scripts/org/check.mjs --queue` exits 0 after you append to the post queue.
- The job test from [publisher.md](../publisher.md) applies to every post you draft.
- Never mention Sunny's employer or his work there.
