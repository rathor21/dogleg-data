// What a player sees of their own rounds, and of a friend's.
//
//   node --test site/nine-greens/tests/record.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";

import { collections, mergeHistory, monthPanel, nextTint, openTints, readList, recordPanel, stats } from "../record.js";
import { collectionPanel } from "../shelf.js";
import { comeBack, crowd, dareHead, duel, nextIn, rarest, readCard, standingAfter, standingWords } from "../versus.js";

const TWOS = [2, 2, 2, 2, 2, 2, 2, 2, 2];
const nine = (d, s = TWOS, h = 25, m = "regular") => ({ d, m, s, h });
const famousRound = (d, n) => ({ d, m: "famous", s: [n], h: null });
const dayAfter = (d, n) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6) + n)).toISOString().slice(0, 10).replaceAll("-", "");
const run = (from, n) => Array.from({ length: n }, (_, i) => nine(dayAfter(from, i)));

const NAMES = ["A", "B", "C", "D", "E", "F", "G", "H", "I"];
const calendar = (extra = {}) => ({ days: [
  { date: "20261230", course: "A", regular: "a", major: "b", ninth: "spaun-2025", famous: "woods-2008" },
  { date: "20261231", course: null, regular: "mix", major: "mix", ninth: "woods-2008", famous: "spaun-2025", ...extra },
  ...NAMES.slice(1).map((course, i) => ({ date: dayAfter("20270101", i), course, regular: "x", major: "y" })),
] });
const famous = { putts: [
  { id: "spaun-2025", player: "J.J. Spaun", event: "U.S. Open", year: 2025, course: "Oakmont", ft: 64 },
  { id: "woods-2008", player: "Tiger Woods", event: "U.S. Open", year: 2008, course: "Torrey Pines South", ft: 12 },
] };

test("a streak runs across a month end and a year end", () => {
  assert.equal(stats(run("20261228", 6), "20270102").streak, 6);
  assert.equal(stats(run("20280227", 4), "20280301").streak, 4); // a leap day in the middle
});

/** Rounds on the given days of December 2026. */
const on = (...days) => days.map((n) => nine(`202612${String(n).padStart(2, "0")}`));

test("one missed day is forgiven, and it does not count as played", () => {
  const s = stats(on(1, 2, 3, 5, 6), "20261206");
  assert.deepEqual([s.streak, s.longest], [5, 5]);
});

test("a second missed day inside seven ends the run that held the first", () => {
  assert.equal(stats(on(1, 2, 4, 5, 6, 7, 8, 9, 11), "20261211").streak, 9); // missed the 3rd and the 10th, seven days apart
  assert.equal(stats(on(1, 2, 4, 5, 6, 7, 8, 10), "20261210").streak, 6); // missed the 3rd and the 9th: the run starts again after the 3rd
});

test("two missed days together end a streak and keep the longest", () => {
  const s = stats(on(1, 2, 3, 4, 5, 8, 9), "20261209");
  assert.deepEqual([s.streak, s.longest], [2, 5]);
});

test("a missed day that crosses a month end is forgiven too", () => {
  assert.equal(stats([...run("20261228", 3), ...run("20270101", 2)], "20270102").streak, 5);
});

test("a streak stands for as long as today can still save it", () => {
  const list = on(1, 2, 3);
  assert.deepEqual(["03", "04", "05", "06"].map((d) => stats(list, `202612${d}`).streak), [3, 3, 3, 0]);
  assert.deepEqual(["06", "07"].map((d) => stats(on(1, 3, 4, 5), `202612${d}`).streak), [4, 3]); // on the 7th the 6th was missed as well, so only the days after the 2nd are left
});

test("after a break the rounds lead and the lost streak goes unsaid", () => {
  const list = run("20261201", 12);
  assert.equal(stats(list, "20261212").streak, 12);
  assert.deepEqual([stats(list, "20261220").streak, stats(list, "20261220").rounds], [0, 12]);
  assert.deepEqual([stats([...list, nine("20261220")], "20261220").streak, stats([...list, nine("20261220")], "20261220").rounds], [1, 13]);
  assert.doesNotMatch(recordPanel(list, "20261220"), /day streak/);
  assert.match(recordPanel(list, "20261212"), /day streak/);
});

test("only the regular nine keeps a streak", () => {
  const s = stats([nine("20261201"), nine("20261202", TWOS, 20, "major"), famousRound("20261203", 1)], "20261203");
  assert.deepEqual([s.streak, s.longest, s.rounds, s.majors, s.famous], [1, 1, 1, 1, 1]);
});

test("the numbers come from the regular nine, and the best level from either", () => {
  const s = stats([nine("20261202", [1, 1, 1, 2, 2, 2, 2, 3, 2], 8), nine("20261201", [2, 2, 2, 2, 2, 2, 2, 4, 2], 30), nine("20261202", TWOS, -2, "major")], "20261202");
  assert.equal(s.average, 18);
  assert.equal(s.low, 16);
  assert.equal(s.best, -2);
  assert.equal(s.onePutts, 3 / 18);
  assert.equal(s.threePutts, 2);
  assert.equal(s.majorAverage, 18);
});

test("an empty list gives a plain sentence and no made-up numbers", () => {
  const s = stats([], "20261230");
  assert.deepEqual([s.rounds, s.average, s.best, s.onePutts, s.streak, s.longest, s.threePutts], [0, null, null, null, 0, 0, 0]);
  const html = recordPanel([], "20261230");
  assert.match(html, /to start your record/);
  assert.doesNotMatch(html, /NaN|Infinity|undefined|null/);
});

test("a full year holds up, and the chart shows its last 30 rounds", () => {
  const year = run("20270101", 365), s = stats(year, "20271231");
  assert.deepEqual([s.rounds, s.streak, s.longest, s.threePutts], [365, 365, 365, 0]);
  const html = recordPanel(year, "20271231");
  assert.equal(html.match(/class="record-hit"/g).length, 30);
  assert.match(html, /December 2 to|on December 2 /);
  assert.equal(html.match(/is-played/g).length, 31);
});

test("rounds with no known level still make a record", () => {
  const html = recordPanel([nine("20261201", TWOS, null), nine("20261202", TWOS, null)], "20261202");
  assert.match(html, /fewest putts/);
  assert.doesNotMatch(html, /NaN|undefined|null/);
});

test("the server's score wins, and the level stays when the scores agree", () => {
  const local = [nine("20261201", TWOS, 12), nine("20261202", TWOS, 14), nine("20261203", TWOS, 16)];
  const got = mergeHistory(local, [["20261202", "regular", "111111111"], ["20261201", "regular", "222222222"], ["20261130", "famous", "2"]]);
  assert.deepEqual(got.map((e) => [e.d, e.m, e.s.join(""), e.h]), [
    ["20261130", "famous", "2", null], ["20261201", "regular", "222222222", 12], ["20261202", "regular", "111111111", null], ["20261203", "regular", "222222222", 16],
  ]);
  assert.deepEqual(mergeHistory(got, [["20261202", "regular", "111111111"]]), got); // merging again changes nothing
});

test("each day and mode holds one entry", () => {
  const got = mergeHistory([nine("20261201", TWOS, 5), nine("20261201", TWOS, 9), nine("20261201", TWOS, 3, "major")], []);
  assert.deepEqual(got.map((e) => [e.m, e.h]), [["regular", 5], ["major", 3]]);
});

test("damaged input is dropped and never throws", () => {
  const bad = [null, 7, "x", [], {}, { d: "20261301", m: "regular", s: TWOS }, { d: 20261201, m: "regular", s: TWOS }, { d: "20261201", m: "toString", s: TWOS },
    { d: "20261201", m: "regular", s: [2, 2] }, { d: "20261201", m: "regular", s: [...TWOS.slice(1), 0] }, { d: "20261201", m: "famous", s: TWOS }, { d: "20261201", m: "regular", s: "222222222" }];
  assert.deepEqual(readList(bad), []);
  for (const v of [undefined, null, {}, "x", 5]) {
    assert.deepEqual(readList(v), []);
    assert.deepEqual(mergeHistory(v, v), []);
  }
  assert.deepEqual(mergeHistory([], [null, [], ["20261201"], ["20261201", "regular", "22222222"], ["20261201", "regular", "2222x2222"], [5, 5, 5], ["20261201", "regular", 222222222]]), []);
  assert.equal(readList([nine("20261201", TWOS, 99)])[0].h, null);
  for (const [cal, fam] of [[null, null], [{}, {}], [{ days: [] }, { putts: [] }]]) assert.equal(collections([nine("20261230")], cal, fam).courses.of, 0);
});

test("a round before the calendar begins counts toward no course", () => {
  assert.equal(collections([nine("20260101")], calendar(), famous).courses.have, 0);
});

test("a day's course counts once from either nine, and a famous putt's own mode adds none", () => {
  const got = collections([nine("20261230"), nine("20261230", TWOS, 20, "major"), famousRound("20270101", 1)], calendar(), famous);
  assert.deepEqual(got.courses.list.filter((c) => c.played).map((c) => c.name), ["A"]);
  assert.equal(got.courses.of, 9);
});

test("a mix counts the courses it can name", () => {
  const major = nine("20261231", TWOS, 20, "major"), regular = nine("20261231");
  assert.equal(collections([major], calendar(), famous).courses.have, 9);
  assert.equal(collections([regular], calendar(), famous).courses.have, 0); // the famous 9th replaced one course, and the calendar does not say which
  assert.equal(collections([regular], calendar({ ninth: undefined }), famous).courses.have, 9);
  assert.equal(collections([regular], calendar({ courses: { regular: NAMES.slice(0, 8), major: NAMES } }), famous).courses.have, 8);
});

test("a famous putt counts from its own mode and from the 9th hole, holed in one only", () => {
  const ninth = (n) => nine("20261230", [2, 2, 2, 2, 2, 2, 2, 2, n]);
  assert.equal(collections([ninth(1)], calendar(), famous).famous.have, 1);
  const tried = collections([ninth(2)], calendar(), famous).famous;
  assert.deepEqual([tried.have, tried.list[0].tried, tried.list[0].holed], [0, true, false]);
  assert.equal(collections([ninth(1), famousRound("20261230", 1), famousRound("20261231", 1)], calendar(), famous).famous.have, 2);
});

test("the month shows a missed day as a plain date", () => {
  const html = monthPanel([nine("20261201"), nine("20261203"), famousRound("20261203", 1)], "20261230");
  const cells = html.match(/<td class[^]*?<\/td>/g);
  assert.equal(cells.length, 31);
  assert.equal(cells[1], '<td class=""><span class="record-day">2</span></td>');
  assert.match(cells[2], /Today's nine, 18 putts\. Famous putt, 1 putt/);
  assert.match(html, /2 days played/);
});

test("the month starts on the right weekday and opens only months that hold something", () => {
  const html = monthPanel([nine("20261230")], "20270102");
  assert.match(html, /January 2027/);
  assert.match(html, /<tbody><tr>(<td><\/td>){5}<td/); // January 1, 2027 is a Friday
  assert.match(html, /data-month="202612" aria-label="Show December 2026">/);
  assert.match(html, /data-month="202702" aria-label="Show February 2027" hidden>/);
  assert.match(monthPanel([nine("20261230")], "20270102", "202612"), /data-month="202611"[^>]*hidden>.*data-month="202701"[^>]*Show January 2027">/s);
});

test("the crowd marks the player's bar and counts the others", () => {
  const html = crowd({ 14: 3, 16: 31, 18: 1 }, 16);
  assert.match(html, /You and 30 others took 16 putts\./);
  assert.match(html, /16 putts: 31 rounds, yours among them/);
  assert.equal(html.match(/class="is-you"/g).length, 1);
  assert.match(crowd({ 16: 1 }, 16), /only one with 16 putts/);
});

test("the crowd keeps far rounds in a last bar, the player's too", () => {
  const html = crowd({ 9: 1, 17: 400, 34: 2, 60: 1 }, 34);
  assert.equal(html.match(/<li /g).length, 19);
  assert.match(html, /27\+ putts: 3 rounds, yours among them/);
  assert.match(html, /You, 34/);
});

test("the crowd draws nothing without totals", () => {
  for (const bad of [null, undefined, {}, { x: 4 }, { 16: "9" }, { 16: 0 }]) assert.equal(crowd(bad, 16), "");
  assert.equal(crowd({ 16: 3 }, null), "");
});

test("a player with no rank hears about the green few others one-putted", () => {
  const ones = [201, 55, 240, 90, 77, 130, 61, 8, 215];
  assert.equal(rarest([1, 2, 1, 2, 2, 1, 2, 1, 1], 412, ones), "You one-putted the 8th. Only 2 of 100 did.");
  assert.equal(rarest([1, 2, 1, 2, 2, 2, 2, 2, 2], 412, ones), "You one-putted the 1st. 49 of 100 did.");
  assert.equal(rarest(TWOS, 412, ones), "The average player one-putted 2.6 greens today.");
  assert.equal(rarest(TWOS, 412, ones, { 16: 100, 17: 200, 18: 112 }), "Today's average: 17.0 putts.");
  assert.equal(rarest([1], 412, [3]), "You holed it in one. Only 1 of 100 did.");
});

test("fewer than 50 rounds, or a damaged answer, says nothing about the field", () => {
  const ones = [9, 9, 9, 9, 9, 9, 9, 9, 9];
  assert.equal(rarest([1, ...TWOS.slice(1)], 49, ones), "");
  assert.notEqual(rarest([1, ...TWOS.slice(1)], 50, ones), "");
  for (const bad of [null, [], [1, 2], Array(9).fill("x")]) assert.equal(rarest(TWOS, 412, bad), "");
  assert.equal(rarest(null, 412, ones), "");
});

test("a duel goes to fewer putts, hole by hole", () => {
  const d = duel([1, 2, 1, 2, 2, 1, 2, 4, 1], "222222221");
  assert.deepEqual([d.winner, d.by, d.you, d.friend, d.won, d.lost, d.even], ["you", 1, 16, 17, 3, 1, 5]);
  assert.equal(d.line, "You won by 1 putt");
  assert.equal(d.html.match(/class="is-won"/g).length, 4);
  assert.equal(duel(TWOS, "111111111").line, "Your friend won by 9 putts");
});

test("level totals are a tie, even when one card won more holes", () => {
  const d = duel("114222222", TWOS);
  assert.deepEqual([d.winner, d.by, d.won, d.lost], ["tie", 0, 2, 1]);
  assert.equal(d.line, "All square at 18 putts");
  assert.equal(duel("222222222", TWOS).even, 9);
});

test("a famous putt can be a duel, and cards that do not match cannot", () => {
  assert.equal(duel([1], "3").line, "You won by 2 putts");
  assert.equal(duel([1], "1").line, "All square at 1 putt");
  for (const bad of ["", "12", "022222222", "2222222222", "<b>", null, undefined, 7]) {
    assert.equal(duel(TWOS, bad), null);
    assert.equal(readCard(bad), null);
    assert.equal(dareHead({ card: bad }), "");
    assert.equal(standingAfter([2], bad), null);
  }
  assert.equal(duel(TWOS, "2"), null);
});

test("the heading of a match never asks for the impossible", () => {
  assert.equal(dareHead({ card: "212122212" }), "Beat 15 putts");
  assert.equal(dareHead({ card: "212122212", name: "Mike" }), "Beat Mike's 15");
  assert.equal(dareHead({ card: "111111111" }), "Match 9 putts");
  assert.equal(dareHead({ card: "111111111", name: "Mike" }), "Match Mike's 9");
  assert.equal(dareHead({ card: "1" }), "Match 1 putt");
  assert.equal(dareHead({ card: "2" }), "Beat 2 putts");
});

test("after each hole the match says who is up, and when the lead changes hands", () => {
  const theirs = "212122212", mine = [1, 2, 3, 1, 1, 2, 2, 1, 3];
  const want = [["1 up on Mike", true], ["All square", false], ["1 down", true], ["1 down", false], ["All square", false], ["All square", false], ["All square", false], ["All square", false], ["1 down", false]];
  for (const [i, [words, taken]] of want.entries()) {
    const at = standingAfter(mine.slice(0, i + 1), theirs);
    assert.deepEqual([standingWords({ ...at, toWin: false }, "Mike"), at.taken], [words, taken], `hole ${i + 1}`);
  }
  assert.equal(standingWords(standingAfter([1, 1, 1], "333222222")), "6 up");
  const swings = ["1 up", "1 down", "1 up"].map((words, i) => [standingAfter([1, 4, 1].slice(0, i + 1), "223222222"), words]);
  for (const [at, words] of swings) assert.deepEqual([standingWords(at), at.taken], [words, true]);
});

test("the match has nothing to say before a hole is done, and no words for a card that does not fit", () => {
  assert.equal(standingWords(standingAfter([], "212122212")), "");
  assert.equal(standingWords(standingAfter([], "212122212", 2)), "");
  assert.equal(standingWords(standingAfter([], "2")), "", "the heading has said it");
  assert.equal(standingAfter([2, 2], "2"), null);
});

test("Hole this to win: when the putt wins if it drops, and only then", () => {
  const eight = (total) => [...Array(7).fill(1), total - 7], theirs = "212122212"; // 13 through eight, 15 in all
  const says = (total, strokes) => standingWords(standingAfter(eight(total), theirs, strokes));
  assert.equal(says(13, 0), "Hole this to win"); // 14 beats 15, and two putts only tie
  assert.equal(says(14, 0), "1 down"); // a one-putt ties
  assert.equal(says(12, 0), "1 up"); // two putts win as well
  assert.equal(says(12, 1), "Hole this to win");
  assert.equal(says(13, 1), "All square"); // the chance has gone
  assert.equal(standingWords(standingAfter([2, 1, 2, 1, 2, 2, 2], theirs)), "All square", "not before the last hole");
  assert.equal(standingWords(standingAfter([], "3", 1)), "Hole this to win"); // a famous putt is a last hole too
  assert.equal(standingWords(standingAfter([...eight(13), 1], theirs)), "1 up");
});

test("the next nine opens at local midnight, on days the clocks change too", () => {
  const zone = process.env.TZ;
  try {
    process.env.TZ = "America/New_York";
    assert.equal(nextIn(new Date(2026, 11, 30, 16, 18)), "7 h 42 min");
    assert.equal(nextIn(new Date(2026, 11, 30, 23, 59, 40)), "1 min");
    assert.equal(nextIn(new Date(2026, 11, 30, 23, 0)), "1 h");
    assert.equal(nextIn(new Date(2026, 11, 31, 0, 0)), "24 h");
    assert.equal(nextIn(new Date(2027, 2, 14, 0, 30)), "22 h 30 min"); // 23 hours long
    assert.equal(nextIn(new Date(2027, 10, 7, 0, 30)), "24 h 30 min"); // 25 hours long
    process.env.TZ = "Africa/Cairo"; // the clocks go forward at midnight, so April 30, 2027 begins at 1:00
    assert.equal(nextIn(new Date(2027, 3, 29, 23, 0)), "1 h");
  } finally {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  }
});

test("the row for tomorrow reads as a plan, and says so when it has come", () => {
  const now = new Date(2026, 11, 30, 18, 48), left = "5 h 12 min", putt = { player: "Lilia Vu" };
  assert.deepEqual(comeBack({ entry: { course: "Torrey Pines South" }, now }), { head: "See you at Torrey Pines South", left });
  assert.deepEqual(comeBack({ entry: { course: null }, now }), { head: "See you at the Saturday mix", left });
  assert.deepEqual(comeBack({ entry: null, now }), { head: "See you tomorrow", left });
  assert.deepEqual(comeBack({ entry: { course: null }, putt, now }), { head: "Next up: Lilia Vu", left });
  assert.deepEqual(comeBack({ entry: { course: null }, now, open: true }), { head: "A new nine is open" });
  assert.deepEqual(comeBack({ putt, now, open: true }), { head: "A new famous putt is open" });
});

test("rounds open the colors, so a missed week costs none", () => {
  const keys = (list) => openTints(stats(list, "20270301")).map((t) => t.key);
  const apart = Array.from({ length: 7 }, (_, i) => nine(dayAfter("20270101", 6 * i))), next = nextTint(stats(apart, "20270301"));
  assert.deepEqual(keys(apart), ["white", "yellow", "blue"]);
  assert.deepEqual(keys(apart.slice(0, 2)), ["white"]);
  assert.deepEqual([next.key, next.have, next.need], ["purple", 7, 14]);
  assert.equal(nextTint(stats(run("20270101", 30), "20270301")), null);
});

test("a color a streak once opened stays open", () => {
  const s = stats([], "20270301", { regular: null, major: null, streak: { last: "20270110", days: 3, best: 14 } });
  assert.deepEqual(openTints(s).map((t) => t.key), ["white", "yellow", "blue", "purple"]);
});

test("a streak that outlived a missed day says so for a week, once a round has closed the gap", () => {
  const saved = (today, ...days) => stats(on(...days), `202612${today}`).saved;
  assert.equal(saved("05", 1, 2, 3, 5), true); // missed the 4th
  assert.equal(saved("05", 1, 2, 3), false); // today is still to play
  assert.equal(saved("04", 1, 2, 3, 4), false);
  assert.equal(saved("10", 1, 2, 3, 5, 6, 7, 8, 9, 10), true);
  assert.equal(saved("11", 1, 2, 3, 5, 6, 7, 8, 9, 10, 11), false);
  assert.equal(saved("20", 1, 2, 3, 5), false);
});

const words = (html) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

test("a famous putt has no name until the player has met it", () => {
  const html = (list) => words(collectionPanel(list, calendar(), famous));
  assert.doesNotMatch(html([]), /Spaun|Woods|Oakmont|U\.S\. Open/);
  assert.match(html([]), /Famous putts 0 of 2 2 to come/);
  const one = html([famousRound("20261230", 2)]); // that day's putt is the 2008 one
  assert.match(one, /0 of 2 .*Tiger Woods, 2008 .* Tried 1 more to come/);
  assert.doesNotMatch(one, /Spaun|Oakmont/);
  const both = html([famousRound("20261230", 2), famousRound("20261231", 1)]);
  assert.match(both, /1 of 2 .*Spaun, 2025 .* Holed/);
  assert.doesNotMatch(both, /to come/);
  assert.match(html([]), /Courses 0 of 9 .* I Not yet/); // the courses stay listed
});

test("the best Sudden Death run has a tile, before the first nine too", () => {
  const panel = (list, sudden) => words(recordPanel(list, "20261230", undefined, null, { sudden }));
  assert.match(panel([nine("20261230")], 6), / 6 best run, Sudden Death/);
  assert.match(panel([], 6), /to start your record.* 6 best run, Sudden Death/);
  for (const html of [panel([], 0), panel([nine("20261230")], 0), words(recordPanel([nine("20261230")], "20261230"))]) assert.doesNotMatch(html, /Sudden Death/);
});

test("the record holds every number a player has", () => {
  const list = [...run("20261228", 2), nine("20261230", [1, 1, 1, 1, 1, 1, 2, 3, 2], 4), nine("20261230", [3, ...TWOS.slice(1)], 12, "major"), famousRound("20261229", 2), famousRound("20261230", 1)];
  const html = words(recordPanel(list, "20261230"));
  for (const said of ["3 rounds", "16.3 putts a round", "13 fewest putts", "4 best level", "3 day streak", "3 longest streak", "22% one-putts", "1 three-putt", "1 round of The Major", "19.0 putts a round, The Major", "2 Famous putt rounds"]) assert.ok(html.includes(` ${said} `), `no "${said}" in ${html}`);
  const major = words(recordPanel([nine("20261230", TWOS, 7, "major")], "20261230"));
  assert.match(major, /to start your record.* 1 round of The Major 18\.0 putts a round, The Major 7 best level/);
});
