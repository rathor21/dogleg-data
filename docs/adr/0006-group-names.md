# ADR 0006: Groups in Nine Greens store a name the player types

Date: 2027-01-01 · Status: accepted 2027-01-02 · Decider: Sunny

## Context

Sunny asked for friends and group chats to play Nine Greens against each other. Until now the score service held no name: "We keep your putts under a random id. No name." The research list had "Group board by link, no names stored" for later.

A board with no names cannot say who won.

| Option | Why not |
|---|---|
| Names in the link | The link is made before anyone joins, so it could hold one name only |
| Each browser names the others | Ten friends would each type ten names |
| Names encrypted with a key in the link | The service could not read them, and a lost link would lose the board. Too much for a nickname |
| Accounts | A sign-up stops most people who tap a link in a chat |

## Decision

1. A player who joins a group types a name of 1 to 16 characters. The page asks for a first name or a nickname and says who sees it.
2. The name sits in `members`, beside the group's code and the player's random id. It is stored nowhere else.
3. A group is open to anyone with its link and is listed nowhere. The code is 12 random letters and digits.
4. Leaving the group deletes the name. "Delete my scores" deletes it in every group.
5. A player in no group is as nameless as before.

## What follows

- The privacy fold of the game says what a group stores and who sees it.
- The service checks the characters in a name and the page escapes it. Each holds without the other.
- Nobody can remove another member. A group with a stranger in it starts again with a new link.
