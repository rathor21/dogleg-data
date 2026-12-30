-- One row for each different thing that happened on a UTC day, and how often.
-- No row for a person, so nothing here can say who someone is.
CREATE TABLE counts (
  day TEXT NOT NULL,      -- YYYY-MM-DD, UTC, set by the Worker
  event TEXT NOT NULL,    -- visit, month, view, use, game, share or out. See EVENTS in src/worker.mjs
  page TEXT NOT NULL,
  detail TEXT NOT NULL,
  source TEXT NOT NULL,   -- what brought the visit: a campaign, a site, shared-game or direct
  device TEXT NOT NULL,   -- phone, tablet or computer
  country TEXT NOT NULL,  -- two letters, XX when Cloudflare gives none
  n INTEGER NOT NULL,
  PRIMARY KEY (day, event, page, detail, source, device, country)
) WITHOUT ROWID;
