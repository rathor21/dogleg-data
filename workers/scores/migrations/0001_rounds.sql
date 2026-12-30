-- One row for each player, day and mode. player is the random id the browser
-- made. scores holds one digit for each hole: 121221241, or 2 for a famous putt.
-- The key keeps a player's rounds side by side in day order, so a history is one
-- read a round. WITHOUT ROWID makes the key the table, so an insert is one write.
CREATE TABLE rounds (
  player TEXT NOT NULL,
  day TEXT NOT NULL,
  mode TEXT NOT NULL,
  scores TEXT NOT NULL,
  PRIMARY KEY (player, day, mode)
) WITHOUT ROWID;

-- New rounds the minute job has yet to count. The job adds them to summary and
-- deletes them in one transaction. A round is waiting while its row is here, so
-- there is no mark to keep and rows can leave rounds at any time. No player id:
-- once a player deletes their scores, nothing ties them to a waiting round.
CREATE TABLE pending (
  day TEXT NOT NULL,
  mode TEXT NOT NULL,
  scores TEXT NOT NULL
);

-- One row for each day and mode. A request reads this row and adds up nothing.
-- totals is a JSON object from a round's putts to its rounds: {"16":3,"18":1}.
-- one_putts is a JSON list of nine counts. A famous putt has one hole, so its
-- other eight stay 0.
CREATE TABLE summary (
  day TEXT NOT NULL,
  mode TEXT NOT NULL,
  rounds INTEGER NOT NULL,
  totals TEXT NOT NULL,
  one_putts TEXT NOT NULL,
  PRIMARY KEY (day, mode)
) WITHOUT ROWID;
