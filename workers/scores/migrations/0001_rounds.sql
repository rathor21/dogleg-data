-- One row for each round. Each insert costs two row writes: the row, and its
-- entry in the index behind UNIQUE.
-- scores holds nine digits, one for each hole, such as 121221241.
-- id is the arrival order, and the fold reads it. If you ever delete old
-- rounds, keep the newest row: SQLite gives a deleted top id out again, and the
-- fold would skip that round. AUTOINCREMENT would prevent this, but it costs
-- another row write for each round.
CREATE TABLE rounds (
  id INTEGER PRIMARY KEY,
  day TEXT NOT NULL,
  mode TEXT NOT NULL,
  scores TEXT NOT NULL,
  code TEXT NOT NULL,
  UNIQUE (day, mode, code)
);

-- One row for each day and mode. A request reads this row and no other.
-- totals is a JSON object from a round's putts to its rounds: {"16":3,"18":1}.
-- one_putts is a JSON list of nine counts.
CREATE TABLE summary (
  day TEXT NOT NULL,
  mode TEXT NOT NULL,
  rounds INTEGER NOT NULL,
  totals TEXT NOT NULL,
  one_putts TEXT NOT NULL,
  PRIMARY KEY (day, mode)
) WITHOUT ROWID;

-- One row: the id of the last round in the summary.
CREATE TABLE folded (
  last_id INTEGER NOT NULL
);
INSERT INTO folded (last_id) VALUES (0);
