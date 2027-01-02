-- One row for each player in each group. A group is its members: the first to
-- join a code starts the group, and the last to leave ends it. name is what the
-- player typed, and it is stored nowhere else. since is the player's date when they
-- joined: the group never sees their rounds from before it. place is 1 more than the
-- highest in the group at the time, so it keeps the order of joining within a day too.
-- cards holds the member's regular nines of the last days as JSON, {"20270115":"121221241"}.
-- It repeats what is in rounds, and only the transaction that stores a round changes it.
-- So a board reads one row a member. Reading the cards from rounds took up to 27.
-- The key keeps a group's members side by side.
CREATE TABLE members (
  code TEXT NOT NULL,
  player TEXT NOT NULL,
  name TEXT NOT NULL,
  since TEXT NOT NULL,
  place INTEGER NOT NULL,
  cards TEXT NOT NULL,
  PRIMARY KEY (code, player)
) WITHOUT ROWID;

-- Finds a player's groups, in the order of their codes.
CREATE INDEX members_by_player ON members (player, code);
