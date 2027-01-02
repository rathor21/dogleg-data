#!/usr/bin/env node
// What a call to the score service costs: the rows Cloudflare's own D1 counts for it, run on this machine. Then how many rounds a day fit the free plan.
//
//   npm i --prefix /tmp/wrangler wrangler
//   WRANGLER_FROM=/tmp/wrangler node scripts/scores/rows.mjs
//
// It sends real requests to the real Worker, with a database of its own. Nothing leaves this machine.
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import worker from "../../workers/scores/src/worker.mjs";

const { getPlatformProxy } = createRequire(resolve(process.env.WRANGLER_FROM ?? ".", "x.js"))("wrangler");
const MIGRATIONS = new URL("../../workers/scores/migrations/", import.meta.url), DAYS = 8;
// Free plan, a day: https://developers.cloudflare.com/d1/platform/pricing/. The jobs' own share is in workers/scores/README.md.
const REQUESTS = 100_000, READS = 5_000_000 - 1_920_000 - 7_200, WRITES = 100_000 - 8_640 - 48, HISTORY = 30, VIEWS = 3;

const config = join(mkdtempSync(join(tmpdir(), "rows-")), "wrangler.json");
writeFileSync(config, JSON.stringify({ name: "rows", compatibility_date: "2026-07-02", d1_databases: [{ binding: "DB", database_name: "rows", database_id: "00000000-0000-0000-0000-000000000000" }] }));
const local = await getPlatformProxy({ configPath: config, persist: false }), real = local.env.DB;
for (const file of readdirSync(MIGRATIONS).sort()) for (const sql of readFileSync(new URL(file, MIGRATIONS), "utf8").replace(/--.*$/gm, "").split(";")) if (sql.trim()) await real.prepare(sql).run();

const spent = { reads: 0, writes: 0 };
const DB = { prepare: (sql) => real.prepare(sql), async batch(list) {
  const out = await real.batch(list);
  for (const { meta } of out) { spent.reads += meta.rows_read; spent.writes += meta.rows_written; }
  return out;
} };
const ymd = (ago) => new Date(Date.now() - ago * 864e5).toISOString().slice(0, 10).replaceAll("-", "");
async function cost(path, body) {
  Object.assign(spent, { reads: 0, writes: 0 });
  const res = await worker.fetch(new Request(`https://scores.doglegdata.com${path}`, { method: "POST", headers: { origin: "https://doglegdata.com", "content-type": "application/json" }, body: JSON.stringify({ day: ymd(0), ...body }) }), { DB }, {});
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return { ...spent };
}

const NINE = [2, 1, 2, 2, 2, 1, 2, 2, 1], rows = [];
for (const size of [0, 2, 8, 30, 100]) {
  const code = `size${String(size).padStart(8, "0")}`, id = (i) => `player-${size}-${String(i).padStart(12, "0")}`, now = Date.now;
  const modes = size > 8 ? ["regular"] : ["major", "famous", "regular"]; // the other games cost a board nothing, as the small groups show
  // Everybody joins 7 days ago and plays each day. The last player has the last round to go.
  for (let ago = DAYS - 1; ago >= 0; ago--) {
    Date.now = () => now() - ago * 864e5;
    const day = new Date(Date.now()).toISOString().slice(0, 10).replaceAll("-", "");
    await Promise.all(Array.from({ length: Math.max(1, size) }, async (_, i) => {
      if (size && ago === DAYS - 1) await cost("/join", { day, code, name: `P${i}`, player: id(i) });
      for (const mode of modes) if (ago || mode !== "regular" || i < size - 1) await cost("/round", { day, mode, scores: mode === "famous" ? [2] : NINE, player: id(i) });
    }));
  }
  Date.now = now;
  const last = id(Math.max(0, size - 1)), past = DAYS * modes.length - 1;
  const round = await cost("/round", { mode: "regular", scores: NINE, player: last }), again = await cost("/round", { mode: "regular", scores: NINE, player: last });
  const board = size ? await cost("/groups", { code, player: last }) : { reads: 0, writes: 0 };
  const queued = 1; // the job takes the round off the queue later, one more write
  const reads = round.reads - past + HISTORY + 3 + VIEWS * board.reads, writes = round.writes + queued;
  rows.push({ members: size, "board reads": board.reads, "round reads": round.reads, "round writes": writes, "repeat writes": again.writes, "rounds a day, by reads": Math.floor(READS / reads), "by writes": Math.floor(WRITES / writes), "by requests": Math.floor(REQUESTS / (2 + (size ? VIEWS : 0))) });
}
console.log(`A round with ${HISTORY} rounds of history, and ${VIEWS} looks at the board for each round (a guess).`);
console.table(rows);
await local.dispose();
