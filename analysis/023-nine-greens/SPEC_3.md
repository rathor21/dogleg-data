# Nine Greens, version 3: play your friends

Asked for by Sunny on 2027-01-01. This adds to [SPEC.md](SPEC.md) and [SPEC_2.md](SPEC_2.md). Where they differ, this file wins.

**Goal.** Friends play the same nine on the same day and see who took the fewest putts. One link works for one friend and for a whole group chat.

**Not now.** Playing a stranger. It needs enough players that somebody is always there. We had 16 finished nines in the first three days.

## The gap

A shared score already carries the sender's card (`c=`, SPEC_2 section 5). It works one way. The friend sees who won and the sender never does, and three friends have no board between them. That link stays as it is.

## One thing, not two

A challenge to a friend is a group of two. So there is one object, a **group**, and one link, `?g=<code>`.

1. After today's nine, "Play your friends" asks for a name and gives a link.
2. Whoever opens the link plays today's nine as usual. Nobody signs up and nobody waits for a turn.
3. After the round they see the board and can put their name on it.
4. The fewest putts wins. The nine closes at midnight, when the next one opens.
5. The group stays. The next day's nine is the next match, and the days won from Monday to Sunday make a champion of the week ([#314](https://github.com/rathor21/dogleg-data/issues/314), 2027-01-02). Level on days, the fewest putts on the days all of them played decide. The champion wears a crown until the next one. The browser works it out on the Monday, when the cards still hold the whole week, and keeps it. The service knows nothing of it.

## Rules

- A group plays today's nine only, not The Major or the famous putt.
- The score is the round that counts for the day, the first one. A replay never changes the board.
- A day counts once two members have played it. Level totals share the win.
- A member's rounds from before the day they joined stay private and win nothing.
- A group holds 100 members. A player can be in 10 groups.
- The board says "won" once every member has played, and "leads" before that.

## Names

A board needs names, so this is the first thing we store that a person types. [ADR 0006](../../docs/adr/0006-group-names.md) has the decision.

- A name is 1 to 16 letters, digits, spaces, periods, hyphens and apostrophes. The page asks for a first name or a nickname.
- It shows to anyone who has the group's link, with that member's putts from the last 8 days.
- "Leave the group" deletes it. So does "Delete my scores", in every group.
- No email, no account, no list of groups, no search. The link is the key: 12 random letters and digits.
- A player's id never leaves the service. The board marks the caller's own row with `you`.

## The service

Three `POST` paths in `workers/scores/`, with the checks `/round` has, and one answer for all three.

| Path | Body | Does |
|---|---|---|
| `/groups` | `{ day, player?, code? }` | Reads the caller's groups, and the one in `code` if they are not in it |
| `/join` | `{ day, player, code, name }` | Joins a group, or changes the name there. A code nobody has used yet starts a group |
| `/leave` | `{ day, player, code }` | Takes the caller out of a group |

```json
{ "groups": [ { "code": "k3j9xqm2lrt8", "joined": true, "members": [
  { "name": "Sunny", "you": true, "cards": { "20270101": "121221241", "20261231": "222221221" } },
  { "name": "Mike", "you": false, "cards": {} } ] } ] }
```

- `day` is the player's own date: yesterday, today or tomorrow in UTC, as in `/round`. `cards` holds the regular nines of that day and the 7 before it.
- Members stand in the order they joined. The caller's groups stand in the order of their codes, and a group they are not in comes last. A code nobody has used gives a group with no members.
- A full group, or a player in 10 already, is no error. The answer says `joined: false` and nothing was stored.
- Joining twice is the same as joining once. The day they joined never moves.
- `/round` gains `groups`, the codes of the caller's groups. The page offers groups only when that key is there, so the page can go live before the service does. Until then no line on it speaks of groups. It also brings a player's groups back after Safari clears the browser. The page takes the codes as a hint and asks `/groups`, since that answer may be older than a join.
- `/forget` deletes the player's memberships too.
- A board reads one row for each member. The member's row keeps a copy of their last nines, and only the transaction that stores a round changes it.
- The body may come as `text/plain`, so a browser sends it without asking permission first.
- These paths have a limit of their own, 60 calls a minute from one address. Eight friends at one table share an address, and the 10 that `/round` has would stop them.

## The page

- **Before the round**, the heading: "Beat Mike's 15". With no score in yet, the status line says "Mike is waiting for your score."
- **After each hole**, the status line says "1 up on Mike", "All square" or "2 down", and on the last one "Hole this to win" when that is true. The leader at the first putt stays the one to beat.
- **On the result of today's nine**, in a group or with a group's link: the headline says who leads or who won, and by how many over second place. A player farther back reads their own gap: "Mike won. You were 3 back." The board stands under it, above the red tile. Each row has the name, the nine scores, the putts and the days won.
- **With no group**, "Play your friends" comes after the day's other games, so the order Sunny set on 2027-01-01 stands: share, the other games, then this.
- The board is as fresh as the last time the page showed. It does not poll.
- "Copy link" at the foot of the page leaves the group out. That link is for anyone, and the group's is not.
- A name is text from a stranger. It goes into the page escaped, always.
- With "Leave my score out" on, joining says that it sends scores again, and does so.
- Without an answer from the service the game goes on. A member, or somebody who came by a group's link, reads that the board did not load. Everyone else sees no sign of groups.
