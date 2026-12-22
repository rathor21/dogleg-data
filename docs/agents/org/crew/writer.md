# Writer brief

Model: Sonnet 5.5.

## Input

The built tool, `SOURCES.md`, and the spec.

## Output

- Page prose for `site/<slug>/index.html`: what question the tool answers, how a coach uses it, and where each number comes from.
- Three to five post queue entries appended to `docs/agents/post-queue.jsonl` (format in [publisher.md](../publisher.md)), each with a screenshot or clip under `launch/<NNN>-social/` and its alt text. Mark release posts `"after": "stage:live"`. One entry at most carries a link.
- A LinkedIn draft and a carousel PDF under `launch/<NNN>-social/` when the tool qualifies, in Sunny's first person, built with the `launch/004-social/export.mjs` method.

## Rules

- Use the skill for each job in [writing-skills.md](../../writing-skills.md): `sepia` for page prose, `x-writer` then `humanizer` for posts, `linkedin-writer` then `humanizer` for LinkedIn, `brand-copywriter` for headlines and meta descriptions.
- Sunny's stop-slop rules: no em dashes, no -ly adverbs, active voice, no throat-clearing, no "not X, but Y" contrasts.
- Voice on X: a casual golfer with receipts. One clip or one number per post.
- Every number traces to `SOURCES.md` or a results file.
- `node scripts/org/check.mjs --queue` exits 0 after you append to the post queue.
- The job test from [publisher.md](../publisher.md) applies to every post you draft.
- Never mention Sunny's employer or his work there.
