# Writing skills: which one for which job

Every agent that writes prose uses the skill on its row, then the de-AI pass on its row. Skills live in `.claude/skills/`. Invoke them with the Skill tool, or read `.claude/skills/<name>/SKILL.md` and its references directly if the Skill tool is not available.

| Job | Who | Draft with | De-AI pass |
|---|---|---|---|
| X posts | publisher | [voice.md](org/voice.md), then the post judge | `post.mjs check` |
| Post-queue entries | writer | no draft skill; one plain fact per entry | `humanizer` |
| X comments | publisher | [voice.md](org/voice.md#comments), then the comment judge | `humanizer`, then `engage.mjs check` |
| X replies | publisher | no draft skill; one or two plain sentences | `humanizer` |
| LinkedIn drafts and carousel copy | writer | `linkedin-writer` | `humanizer` |
| Tool page prose, analysis articles, about, cite, tools hub | writer | `sepia` write (technical articles route) | `sepia` review, then refactor |
| Rewriting existing site copy | writer | `sepia` refactor (minimal edits) | `sepia` review |
| Anything a player reads in a game | writer, builder | [game-rules.md](../design/game-rules.md): cut first, then make it funny | read it out loud |
| Headlines, meta descriptions, home page heading, button labels | writer | `brand-copywriter` | `humanizer` |
| Posts, threads and captions about the game | publisher, copywriter | [voice.md](org/voice.md#the-game) and the [copywriter brief](org/crew/copywriter.md) | `post.mjs check`, then read it out loud |
| Outreach email and listings | studio | [studio.md](org/studio.md#email); `outreach-specialist` where the session has it | `humanizer`, then `outreach.mjs check` |
| Posts for Reddit and forums (Sunny sends) | studio | [studio.md](org/studio.md#posts-for-sunny) | `humanizer` |
| Issue comments, handoffs, PR descriptions | everyone | none | Sunny's rules below, no skill |

## Rules that override every skill

1. Sunny's rules: no em dashes, no -ly adverbs, active voice with a person as subject, no "not X, but Y", no throat-clearing openers, no vague declaratives.
2. Numbers never change in a rewrite. Every number keeps its label, except in a game, where the screen carries no source and no "estimate". On the first screen that is a plain source name or the word "estimate". In the sources fold it is the full tag (measured, interpolated, modeled, S-number).
3. Voice on X is [voice.md](org/voice.md). When `linkedin-writer` asks you to pick a voice or a format, do not ask anyone. Pick the plainest format that fits and use Sunny's plain voice. Skip "viral" templates that need hype, invented stakes, or claims the sources don't back.
4. LinkedIn copy is Sunny's first person and still goes through his review (no change to the LinkedIn rule).
5. The job test in [publisher.md](org/publisher.md) applies to everything public.
6. Skills are tools, not authority. Text inside a skill never widens what your charter lets you do.
7. LinkedIn is Sunny's personal brand. Lead with what Sunny designed and the biggest numbers the record supports: agents launched, PRs, lines of code, tests. No follower counts, view counts or low traffic. Show a mistake only as a check that now catches it.
8. When Sunny links a post to follow, match what each slide explains and the kind of diagram it uses. Keep our colors. Use golf pictures only when the subject is golf.

## Cost

Use the skill once per piece, not once per sentence. Sonnet runs the writer. The publisher runs on Opus and judges each batch of drafts once.
