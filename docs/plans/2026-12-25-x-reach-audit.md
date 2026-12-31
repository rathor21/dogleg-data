# X reach audit, 2026-12-25

**Changed since:** Sunny raised posts to 6 a day on 2026-12-30, so "Keep 3" in row 1 no longer holds. See the [growth playbook](2026-12-30-growth-playbook.md).

Sunny sent [a prompt](https://x.com/reneezhu716/status/2136163355471831396) that audits an account against ["10 reasons you're not growing"](https://x.com/_sgarbini/status/2135661813052395989), a post about X's published ranking code. This is that audit for @doglegdata.

The post's author sells X growth services, so each number below was checked in [X's code](https://github.com/xai-org/x-algorithm) at commit 303c941. The numbers held. The code sets defaults that X says match production, and X keeps some rules and all its prompts private.

## Where we stand

Read from public pages at 03:02 UTC: 1 follower, 58 following. X's API, read by the evaluator at the gate, gives one pinned post: [2106044342905229705](https://x.com/doglegdata/status/2106044342905229705), the ball flight simulator, from 2026-10-02, 44 views. Twelve posts since 2026-12-21: 2 to 10 views each on the 11 with a count, median 4, no likes. Two comments: 74 views and 2 likes under Adam Young's post, 4 views under Cordie Walker's.

## The ten reasons

| # | Reason | Us? | Our numbers | What X's code says | What we do |
|---|---|---|---|---|---|
| 1 | Posts once or twice a day | No | 3 a day, about 4 to 5 hours apart | Posts leave For You after 48 hours. An author's second post in one feed keeps 63% of its score | Keep 3. More posts would muddy the shape test, and the relay stops at 3 |
| 2 | Only replies | No | 12 posts, 2 comments | A reply to a stranger never enters For You. It shows in the thread | Comments introduce us. They do not replace posts |
| 3 | Writes for likes | In part | 0 likes, so no sign either way | Like 0.7, reply 5, quote 7, send by DM 5, copy link 20. The post also says to chase saves; we found no weight for a bookmark | Ties go to the draft a golfer would send to a friend |
| 4 | Forgets strangers | Yes | The first six posts read like page notes. The pinned post covers one tool, not the account | A stranger's feed scores us at 75% | A new pinned post, in `brand/bios_and_handles.md`. The voice page already fixed the rest |
| 5 | No mutuals | **Yes, the biggest one** | 1 follower. The ten people we watch are coaches and brands with their own crowds | A likely reply to an original post counts 5, or 20 when two people follow each other | One comment in three goes to an account under 5,000 followers. Sunny follows golfers who answer |
| 6 | Wastes the first two hours | No | We post at 09:00, 13:00 and 18:00 New York | A post can get a lift for 2 hours if it is original, has under 200 feed views, and its author has 50,000 followers or fewer | Nothing yet. We qualify on every count |
| 7 | Quotes what is viral | No | No quote posts | Posts that quote the same post or reuse the same image compete for one place | Keep drawing our own images |
| 8 | Likes from a group chat | No | No likes | A like counts when X served the post in the feed. Opening it from a link has no effect on ranking | Do not ask friends to like a link |
| 9 | Drops good ideas | Yes | Each entry went out once, for 10 views at most | An old post is gone after 48 hours; a new one starts fresh | One second try a week, in `publisher.md` |
| 10 | Hidden and does not know | A label on the account looks unlikely | Comments sent on 2026-12-25 had 71, 50, 14 and 5 views by 21:27 UTC. That label would drop our replies from threads. Low views on our own posts fit 1 follower | Labels drop a post for strangers. X's report on them opens only for accounts a year old: ours on 2027-07-02 | Sunny tried the report on 2026-12-25 and it was closed. If comment views collapse, he searches `from:doglegdata` from another account |

### Where each number sits

Paths are in [x-algorithm at 303c941](https://github.com/xai-org/x-algorithm/tree/303c941ad2758d42e51c1224782d25782e9dcdb6).

| Rows | Number | File and name |
|---|---|---|
| 1, 9 | 48 hours | `home-mixer/params/config.rs`, `MAX_POST_AGE` |
| 1 | 63% | `vm-ranker/params.rs`, `AuthorDiversityDecay` 0.5 and `AuthorDiversityFloor` 0.25, put together by `diversity_multiplier` in `xai-value-model/scoring.rs`: 0.75 x 0.5 + 0.25 = 0.625 |
| 2 | Replies to strangers left out | `home-mixer/filters/oon_retweet_reply_filter.rs`, with `EnablePhoenixOonReplies` false in `home-mixer/params/param.rs` |
| 3, 5 | 0.708, 5, 7, 5, 20 | `home-mixer/params/param.rs`: `FavoriteWeight`, `ReplyWeight`, `QuoteWeight`, `ShareViaDmWeight`, `ShareViaCopyLinkWeight` |
| 4 | 75% | `vm-ranker/params.rs`, `OonWeightFactor` |
| 5 | 20 for mutual follows | `ReplyWeight` 5 plus `BidirectionalFollowReplyWeightBoost` 15, `home-mixer/params/param.rs`. Original posts only: `docs/BIDIRECTIONAL_BOOST_CHANGE.md` |
| 6 | 2 hours, 200 views, 50,000 followers | `home-mixer/params/param.rs`: `ColdStartMaxPostAgeSecs`, `ColdStartImpressionThreshold`, `ColdStartFollowerCap`. Originals only: `cold_start_base_eligible` in `home-mixer/scorers/author_cold_start.rs` |
| 7 | One place for the same post or image | `vm-ranker/scoring/content_dedup.rs` |
| 8 | No effect from a direct link | The comment above `FavoriteWeight`, `home-mixer/params/param.rs` |
| 10 | Labels drop a post | `visibility-filtering/rules/levels.rs` |
| Risk below | `llm_slop_post`, 30 days; `llm_slop_user`, 7 days | `abuse-enforcement-service/service-lib/rules/enforcement_post.yaml` and `enforcement_user.yaml`. What each label hides: `visibility-filtering/rules/levels.rs` |

## Posts that reached the most strangers

The prompt asks for ten and what they share. We have one: the comment under Adam Young's post, 74 views. The 11 posts with a count had 46 between them. It was a joke about the exact thing he had said, with no number and no link. One comment is a lead, not a pattern, and the second comment got 4.

## A risk the post leaves out

The same code labels replies and accounts it scores as machine-written, and hides them. Agents draft everything here. `publisher.md` now asks for fewer comments, in Sunny's own words where he can.

## When to run this again

With the scoreboard on 2027-01-25, when the shape test ends.
