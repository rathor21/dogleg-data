// The report on how people putt, from numbers the test makes up and from the Worker's own answer.
//
//   node --test scripts/scores/test/report.test.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { RULES } from "../../../site/nine-greens/greens.js";
import worker from "../../../workers/scores/src/worker.mjs";
import { format as report } from "../report.mjs";

const format = (answer, newest = 2) => report(answer, newest); // the made-up rounds are under rules 2

const length = (ft, over = {}) => ({ ft, rounds: 200, players: 60, misses: 150, average_putts: 1.9, one_putt_rate: 0.25, three_putt_rate: 0.02, leave_ft: 2.04, short_rate: 0.4, ...over });
const group = (over = {}) => ({
  mode: "regular", rules: 2, rounds: 200, players: 60, putts: { 15: 50, 16: 90, 17: 60 }, levels: { "-10": 4, 10: 60, 15: 80, 20: 46, 31: 10 }, miss_ft: { 1.5: 200 },
  average_miss_ft: 1.52, one_putt_rate: 0.3, three_putt_rate: 0.04, lengths: [length(5, { one_putt_rate: 0.52, average_putts: 1.48, misses: 96 }), length(35, { average_putts: 2.15, three_putt_rate: 0.21, short_rate: 0.7 })], ...over,
});
const stats = (groups, left_out = { groups: 0, rounds: 0, lengths: 0 }) => ({ made: "2027-02-01T10:00:12.000Z", groups, left_out });

test("spreads the rounds over the levels and says the scale fits", () => {
  const text = format(stats([group()]));
  assert.match(text, /## Today's nine, rules 2\n\n200 rounds, 60 players\. One-putts on 30% of holes, three-putts or worse on 4%\. First putts that miss stop 1\.5 ft away on average\./);
  assert.match(text, /\| \+10 to \+8, The Cheat Code \| 4 \| 2% \|/);
  assert.match(text, /\| 11 to 15, The Weekend Warrior \| 80 \| 40% \|/);
  assert.match(text, /\| past 30, The Lawn Mower \| 10 \| 5% \|/);
  assert.match(text, /\*\*The scale fits:\*\* no sign that it is off\. Median level 15 against 15\. Past 30: 5%\. At \+10: 2%\. From 200 rounds, 60 players\./);
});

test("says what is off about the scale", () => {
  const of = (levels) => format(stats([group({ levels })])).match(/\*\*The scale[^\n]*/)[0];
  assert.match(of({ 21: 200 }), /is off:\*\* the median is worse than 15 by more than 5\. Median level 21/);
  assert.match(of({ "-3": 200 }), /the median is better than 15 by more than 5\. Median level \+3/);
  assert.match(of({ 15: 178, 31: 22 }), /is off:\*\* more than 10% land past 30\./);
  assert.match(of({ "-10": 11, 15: 189 }), /is off:\*\* more than 5% land on \+10\./);
  assert.match(of({ 10: 100, 20: 100 }), /The scale fits/);
});

test("puts the costliest length first and keeps a thin sample of misses out", () => {
  const rows = format(stats([group()])).split("\n").filter((l) => /^\| \d+ ft/.test(l));
  assert.deepEqual(rows, ["| 35 ft | 2.15 | 25% | 21% | 2.0 ft | 70% | 200 |", "| 5 ft | 1.48 | 52% | 2% | too few misses | too few misses | 200 |"]);
});

test("gives each fact its sample", () => {
  const facts = format(stats([group()])).split("## Worth a post or a page")[1].trim().split("\n");
  assert.deepEqual(facts, [
    "- Today's nine: the most common score is 16 putts, in 45% of rounds (200 rounds, 60 players).",
    "- Today's nine: from 5 ft, 52% of first putts drop, the nearest to a coin flip (200 rounds, 60 players).",
    "- Today's nine: most three-putts come from 35 ft, on 21% of tries (200 rounds, 60 players).",
    "- Today's nine: from 35 ft, 70% of misses stop short of the hole (150 misses in 200 rounds, 60 players).",
  ]);
});

test("draws no conclusion from too little data", () => {
  for (const few of [{ rounds: 99 }, { players: 29 }]) {
    const g = group({ ...few, levels: { 30: few.rounds ?? 200 }, lengths: [length(35, few)] }), text = format(stats([g], { groups: 2, rounds: 7, lengths: 1 }));
    assert.match(text, /\*\*Too little data to judge the scale:\*\*/);
    assert.match(text, /\*\*Too little data on putts by length\.\*\*/);
    assert.match(text, /## Worth a post or a page\n\nToo little data\./);
    assert.match(text, /left out 2 groups \(7 rounds\) and 1 putt length under/);
    assert.doesNotMatch(text, /The scale (fits|is off)|Median level/);
  }
  assert.match(format({ ...stats([]), made: null }), /has not worked out its numbers yet\. No conclusion\./);
  assert.match(format(stats([])), /Worth a post or a page\n\nToo little data\./);
});

test("judges the newest rules only, and takes facts from them only", () => {
  const off = { 31: 200 }, scales = (text) => text.match(/\*\*(The scale|Old rules)[^*]*\*\*/g), posts = (text) => text.split("## Worth a post or a page")[1];
  const both = format(stats([group({ levels: off }), group({ rules: 3, putts: { 14: 200 } }), group({ rules: null, levels: {} })]), 3);
  assert.deepEqual(scales(both), ["**The scale fits:**", "**Old rules, not judged:**"]);
  assert.match(both, /not judged:\*\* the game now has rules 3\./);
  assert.match(both, /\| past 30, The Lawn Mower \| 200 \| 100% \|/);
  assert.equal(posts(both).match(/the most common score is/g).length, 1);
  assert.match(posts(both), /the most common score is 14 putts/);
  const waiting = format(stats([group({ levels: off })], { groups: 1, rounds: 12, lengths: 0 }), 3); // the new row is still too small for /stats to show
  assert.deepEqual(scales(waiting), ["**Old rules, not judged:**"]);
  assert.match(posts(waiting), /^\n\nToo little data\. It takes 100 rounds and 30 players in one game under rules 3, the newest\./);
});

test("takes the newest rules from the game", () => {
  const { key } = RULES.at(-1);
  assert.equal(key, Math.max(...RULES.map((r) => r.key)));
  assert.match(report(stats([group({ rules: key })])), /The scale fits/);
  assert.match(report(stats([group({ rules: key - 1 })])), /Old rules, not judged/);
});

test("old rounds and famous putts have no levels, and the newest rules come first", () => {
  const text = format(stats([group({ mode: "famous", levels: {}, putts: { 2: 200 } }), group({ rules: null, levels: {}, lengths: [], average_miss_ft: null }), group({ rules: 3 }), group()]));
  assert.deepEqual(text.match(/^## .*/gm), ["## Today's nine, rules 3", "## Today's nine, rules 2", "## Today's nine, rounds stored without their rules", "## Famous putt, rules 2", "## Worth a post or a page"]);
  assert.match(text, /No round here came with its level\./);
  assert.match(text, /A famous putt has no level\./);
});

test("reads what the Worker answers, from a file, and exits 2 on no file", async () => {
  const db = new DatabaseSync(":memory:"), sql = new URL("../../../workers/scores/migrations/", import.meta.url);
  for (const file of readdirSync(sql).sort()) db.exec(readFileSync(new URL(file, sql), "utf8"));
  const env = { DB: { prepare: (text) => ({ text, args: [], bind: (...args) => ({ text, args }) }), batch: async (list) => list.map(({ text, args }) => ({ results: db.prepare(text).all(...args) })) } };
  const add = db.prepare(`INSERT INTO rounds (player, day, mode, scores, rules, level, miss_ft, secs, detail) VALUES (?, ?, 'famous', ?, ${RULES.at(-1).key}, NULL, ?, 9, ?)`);
  for (let i = 0; i < 120; i++) add.run(`player-${i % 40}`, `202701${10 + Math.floor(i / 40)}`, i % 4 ? "2" : "1", i % 4 ? 2 : null, i % 4 ? "[[18,-2,0,0,-3,0]]" : "[[18,0,0,1,null,null]]");
  await worker.scheduled({}, env);
  const dir = mkdtempSync(join(tmpdir(), "scores-")), file = join(dir, "stats.json"), run = (path) => spawnSync(process.execPath, [fileURLToPath(new URL("../report.mjs", import.meta.url)), "--file", path], { encoding: "utf8" });
  try {
    writeFileSync(file, await (await worker.fetch(new Request("https://scores.doglegdata.com/stats"), env)).text());
    const { status, stdout } = run(file);
    assert.equal(status, 0);
    assert.match(stdout, /\| 18 ft \| 1\.75 \| 25% \| 0% \| too few misses \| too few misses \| 120 \|/);
    assert.match(stdout, /Famous putt: the most common score is 2 putts, in 75% of rounds \(120 rounds, 40 players\)\./);
    assert.equal(run(join(dir, "none.json")).status, 2);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
