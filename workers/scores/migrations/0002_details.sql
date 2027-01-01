-- What the page works out about a round besides its scores. Every column is null
-- for a round stored before this migration and for one that came without them. They sit on
-- the row, so "Delete my scores" takes them too. rules is set whenever any is.
ALTER TABLE rounds ADD COLUMN rules INTEGER; -- key of the row in RULES, greens.js
ALTER TABLE rounds ADD COLUMN level INTEGER; -- -10 to 30, 31 past 30, null for a famous putt
ALTER TABLE rounds ADD COLUMN miss_ft REAL; -- average leave of the first putts that missed, as scored. Null when none did
ALTER TABLE rounds ADD COLUMN secs INTEGER; -- first stroke to last
-- A JSON list, one entry a hole, all about its first putt:
-- [length ft, ft past the cup (minus is short), ft right of it (minus is left), 1 if holed or 0, pace, aim]
-- pace is how many ft the pull was past the one that goes in, minus when it was less. aim is how many inches the line
-- had to move at the cup, plus to the left, 0 when it was good: grade() in greens.js. Both are null for a holed putt,
-- when no line goes in, and aim also when it was more than 45 degrees off.
ALTER TABLE rounds ADD COLUMN detail TEXT;

-- One row: the answer to GET /stats, and when to work it out again, in ms since 1970.
CREATE TABLE stats (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  due INTEGER NOT NULL,
  body TEXT
);
