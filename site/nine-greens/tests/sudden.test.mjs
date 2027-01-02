// Sudden Death: the putts of a run, what real golfers would hole, and a friend's link. Run with: node --test site/nine-greens/tests/sudden.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { FT, dayName, dayNumber, decodeNine, gameRules, onGreen, onePuttPct, rulesFor, solve } from "../greens.js";
import { RUN_PUTTS, readMemory } from "../memory.js";
import { LADDER, MOST_SEED, dareLink, dareText, daySeed, deal, inARow, newSeed, nextRun, ninesOf, readDare, said, versus, waits } from "../sudden.js";
import { gameState, tip } from "../view.js";

const json = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
const { days } = json("days"), nines = {};
const holesOf = async (entry) => (await Promise.all(ninesOf(entry).map(async (name) => (nines[name] ??= (await decodeNine(json(name))).holes)))).flat();
const length = ({ ball, cup }) => Math.hypot(ball[0] - cup[0], ball[1] - cup[1]) / FT;
const OPEN = "20261230", TODAY = "20270102";

test("each putt is a foot longer than the one before, on a green of its own", async () => {
  for (const entry of days.slice(0, 14)) for (const seed of [1, 77, MOST_SEED]) {
    const run = deal(await holesOf(entry), seed);
    assert.equal(run.length, LADDER.length);
    run.forEach((spot, k) => {
      assert.ok(Math.abs(length(spot) - (3 + k)) < 1e-6, `${entry.date}, seed ${seed}, putt ${k + 1} is ${length(spot)} ft`);
      assert.ok(onGreen(spot.hole, ...spot.ball), `${entry.date}, seed ${seed}, putt ${k + 1} starts off the green`);
      if (k) assert.notEqual(spot.hole, run[k - 1].hole);
    });
  }
});

test("a line goes in from every putt of the first fifteen", async () => {
  const { stimp, cup } = gameRules(rulesFor(TODAY), "regular");
  for (const entry of days.slice(0, 7)) for (const [k, { hole, ball, cup: at }] of deal(await holesOf(entry), 5).slice(0, 15).entries()) assert.ok(solve(hole, ball, at, stimp, cup), `${entry.date}, putt ${k + 1}`);
});

test("a seed deals the same putts again, and another seed others", async () => {
  const holes = await holesOf(days[0]), where = (seed) => deal(holes, seed).map((s) => s.ball);
  assert.deepEqual(where(42), where(42));
  assert.notDeepEqual(where(42), where(43));
  for (const random of [() => 0, () => 0.9999999999]) assert.ok(newSeed(random) >= 1 && newSeed(random) <= MOST_SEED);
});

test("real golfers: the sum is the average run, and the results file has it", () => {
  // Another way to the same number: play the run out, one length at a time.
  const played = (who) => {
    let average = 0, alive = 1;
    LADDER.forEach((ft, k) => { const p = onePuttPct(ft, who) / 100; average += k * alive * (1 - p); alive *= p; });
    return average + LADDER.length * alive;
  };
  for (const who of ["tour", 0, 15, 30]) assert.ok(Math.abs(inARow(who) - played(who)) < 1e-9);
  const rows = readFileSync(new URL("../../../analysis/023-nine-greens/results/sudden.csv", import.meta.url), "utf8").trim().split("\n").slice(1).map((l) => l.split(","));
  assert.equal(rows.length, 32);
  for (const [who, n] of rows) assert.equal(inARow(who === "tour" ? who : Number(who)).toFixed(4), n);
});

test("the words about real golfers are true of the numbers", () => {
  for (let made = 0; made <= LADDER.length; made++) {
    const line = said(made);
    if (/outlasted a Tour pro/.test(line)) assert.ok(made > inARow("tour"));
    if (/outlasted a 15 handicap/.test(line)) assert.ok(made > inARow(15));
    if (/One more beats/.test(line)) assert.ok(made <= inARow("tour") && made + 1 > inARow("tour"));
  }
});

test("a dare goes into a link and comes back, and nothing else does", () => {
  const run = { d: TODAY, seed: 4217, made: 7 }, read = (q) => readDare(q, OPEN, TODAY);
  assert.deepEqual(read(new URL(dareLink(run)).search), run);
  assert.ok(dareText(run).endsWith(dareLink(run)));
  for (const q of ["", "?m=sudden", "?m=major&d=20270102&s=5&b=3", "?m=sudden&d=20270104&s=5&b=3", "?m=sudden&d=20261229&s=5&b=3", "?m=sudden&d=20270102&s=0&b=3", "?m=sudden&d=20270102&s=1e3&b=3", "?m=sudden&d=20270102&s=5&b=29", "?m=sudden&d=20270102&s=5&b=<b>"]) assert.equal(read(q), null, q);
  assert.deepEqual(read("?m=sudden&d=20270103&s=5&b=3"), { d: "20270103", seed: 5, made: 3 }); // sent from where it is tomorrow already
  assert.equal(readDare(new URL(dareLink({ d: TODAY, seed: 5, made: 0 })).search, OPEN, TODAY), null);
});

test("two runs: more wins, level is level", () => {
  assert.match(versus(5, 3), /^You beat your friend by 2/);
  assert.match(versus(3, 5), /^Your friend holed 5\. You were 2 short/);
  assert.match(versus(4, 4), /^Level/);
});

test("the best run is remembered, and damage reads as none", () => {
  assert.equal(readMemory({ sudden: 9 }).sudden, 9);
  for (const sudden of [undefined, -1, 2.5, "7", 1e9]) assert.equal(readMemory({ sudden }).sudden, 0);
});

// ---------------------------------------------------------------- today's run

const kept = (d, made, out) => ({ d, made, out, before: 0 });

test("the memory knows how long a run can be", () => assert.equal(RUN_PUTTS, LADDER.length));

test("a day has one seed, in range, and other days have others", () => {
  const seeds = Array.from({ length: 1000 }, (_, n) => daySeed(dayName(dayNumber(OPEN) + n)));
  assert.ok(seeds.every((s) => Number.isInteger(s) && s >= 1 && s <= MOST_SEED));
  assert.ok(new Set(seeds).size > 995);
  seeds.forEach((s, n) => assert.notEqual(s, seeds[n - 1]));
  assert.deepEqual(["20270102", "20270103"].map(daySeed), [607858, 911602]); // another number here deals other putts to a page from before the change, on the same day
});

test("today's run waits until it is out", () => {
  for (const [run, want] of [[null, true], [kept("20270101", 4, true), true], [kept("20270101", 4, false), true], [kept(TODAY, 3, false), true], [kept(TODAY, 3, true), false], [kept(TODAY, 0, true), false], [kept("20270103", 3, false), false], [kept("20270103", 3, true), false]]) assert.equal(waits(run, TODAY), want, JSON.stringify(run));
});

test("the first run of a day is today's, where it was left, and the next one is not", () => {
  const first = nextRun({ dare: null, kept: null, today: TODAY });
  assert.deepEqual(first, { d: TODAY, seed: daySeed(TODAY), made: 0, daily: true });
  assert.deepEqual(nextRun({ dare: null, kept: kept("20270101", 5, false), today: TODAY }), first); // yesterday's is gone at midnight
  assert.deepEqual(nextRun({ dare: null, kept: kept(TODAY, 5, false), today: TODAY }), { ...first, made: 5 });
  const after = Array.from({ length: 5 }, () => nextRun({ dare: null, kept: kept(TODAY, 5, true), today: TODAY }));
  assert.ok(after.every((run) => run.d === TODAY && run.made === 0 && !run.daily));
  assert.ok(new Set(after.map((run) => run.seed)).size > 1);
});

test("a dare comes first and leaves today's run alone, but a friend's today's run is today's run", () => {
  const open = (dare, run) => nextRun({ dare, kept: run, today: TODAY }), other = { d: TODAY, seed: 4217, made: 3 }, same = { d: TODAY, seed: daySeed(TODAY), made: 3 };
  for (const run of [null, kept(TODAY, 2, false), kept(TODAY, 2, true)]) assert.deepEqual(open(other, run), { d: TODAY, seed: 4217, made: 0, daily: false });
  assert.deepEqual(open(same, null), { d: TODAY, seed: same.seed, made: 0, daily: true });
  assert.deepEqual(open(same, kept(TODAY, 2, false)), { d: TODAY, seed: same.seed, made: 2, daily: true });
  assert.deepEqual(open(same, kept(TODAY, 2, true)), { d: TODAY, seed: same.seed, made: 0, daily: false });
  assert.deepEqual(open({ ...same, d: "20270101" }, null), { d: "20270101", seed: same.seed, made: 0, daily: false }); // the same number on another day's greens
});

test("today's run is shared as today's, and other runs keep their words", () => {
  const run = { d: TODAY, seed: daySeed(TODAY), made: 6, daily: true };
  assert.equal(dareText(run), `Today's Sudden Death: 6 in a row.\nSame putts for everyone. Your turn:\nhttps://doglegdata.com/nine-greens/beat/sudden-6/?m=sudden&d=20270102&s=607858&b=6`);
  assert.equal(dareText({ ...run, made: 0 }), "Today's Sudden Death: I missed the first one, from 3 feet.\nSame putts for everyone. Your turn:\nhttps://doglegdata.com/nine-greens/?m=sudden");
  assert.match(dareText({ ...run, daily: false }), /^Sudden Death on Nine Greens: I holed 6 in a row\.\n.*\nSame putts, your turn:\n/);
});

test("the button of Sudden Death: today's run once it is over, where it stands before that, else the best", () => {
  const words = (more) => gameState({ mode: "sudden", on: false, best: 6, ...more }).words;
  assert.equal(words(), "Best: 6");
  assert.equal(words({ best: 0 }), "Play");
  assert.equal(words({ daily: kept(TODAY, 3, false) }), "Putt 4");
  assert.equal(words({ daily: kept(TODAY, 3, true) }), "Today: 3");
  assert.equal(words({ daily: kept(TODAY, 0, true), best: 0 }), "Today: 0");
  for (const daily of [null, kept(TODAY, 3, false), kept(TODAY, 3, true)]) assert.equal(words({ on: true, daily }), "Playing");
  assert.equal(words({ on: true, over: true, daily: kept(TODAY, 3, true) }), "Today: 3");
  assert.equal(words({ on: true, over: true }), "Best: 6");
});

test("only the first putt of today's run says so", () => {
  const line = (more) => tip({ mode: "sudden", k: 0, ...more });
  assert.equal(line({ daily: true }), "<b>Today's run. Miss and you're out.</b>");
  assert.equal(line(), "<b>Miss and you're out.</b>");
  assert.match(line({ daily: true, fresh: true }), /Let go\. <b>Today's run\. Miss and you're out\.<\/b>$/);
  assert.doesNotMatch(line({ daily: true, k: 3 }), /Today/);
  assert.doesNotMatch(tip({ mode: "regular", k: 0, daily: true }), /Today/);
});
