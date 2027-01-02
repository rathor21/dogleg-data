// What a player sees of their own rounds, and of a friend's.
//
//   node --test site/nine-greens/tests/record.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";

import { badgePanel, badges, collectionPanel, collections, mergeHistory, monthPanel, newBadges, nextColorLine, readList, recordPanel, stats, streakLine } from "../record.js";
import { ICONS } from "../trophies.js";
import { comeBack, crowd, duel, duelIntro, nextIn, rarest, readCard } from "../versus.js";

const TWOS = [2, 2, 2, 2, 2, 2, 2, 2, 2];
const nine = (d, s = TWOS, h = 25, m = "regular") => ({ d, m, s, h });
const famousRound = (d, n) => ({ d, m: "famous", s: [n], h: null });
const dayAfter = (d, n) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6) + n)).toISOString().slice(0, 10).replaceAll("-", "");
const run = (from, n) => Array.from({ length: n }, (_, i) => nine(dayAfter(from, i)));
const badge = (all, id) => all.find((b) => b.id === id);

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
  assert.equal(streakLine(list, "20261212"), "Your streak: 12 days.");
  assert.equal(streakLine(list, "20261220"), "12 rounds played.");
  assert.equal(streakLine([...list, nine("20261220")], "20261220"), "13 rounds played.");
  assert.equal(streakLine([], "20261220"), "");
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
  const html = recordPanel([], "20261230") + collectionPanel([], calendar(), famous) + badgePanel(badges([], { calendar: calendar() }));
  assert.match(html, /to start your record/);
  assert.doesNotMatch(html, /NaN|Infinity|undefined|null/);
  assert.ok(badges([], { calendar: calendar() }).every((b) => !b.earned && b.have === 0));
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
  for (const [cal, fam] of [[null, null], [{}, {}], [{ days: [] }, { putts: [] }]]) {
    assert.deepEqual(collections([nine("20261230")], cal, fam).courses.of, 0);
    assert.ok(badges([nine("20261230")], { calendar: cal }).length);
  }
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

test("a round earns its badges once", () => {
  const extra = { calendar: calendar() }, first = [nine("20261230", [1, 1, 1, 2, 2, 2, 2, 3, 2])];
  const before = badges([], extra), after = badges(first, extra);
  assert.deepEqual(newBadges(before, after).map((b) => b.id), ["first-tee"]);
  assert.deepEqual(newBadges(after, after), []);
  const next = badges([...first, nine("20261231", [2, 2, 2, 2, 2, 2, 2, 1, 2])], extra);
  assert.deepEqual(newBadges(after, next).map((b) => b.id), ["snake-charmer", "clean-card"]);
});

test("badges count rounds and courses, so gaps between the days cost nothing", () => {
  const extra = { calendar: calendar() }, daily = badges(run("20270101", 8), extra), gaps = badges(NAMES.slice(1).map((_, i) => nine(dayAfter("20270101", i + 10 * 3 * i))), extra);
  assert.deepEqual([badge(daily, "regular").have, badge(daily, "regular").need], [8, 10]);
  assert.equal(badge(gaps, "regular").have, 8);
  assert.ok(badge(daily, "road-trip").earned);
  assert.deepEqual([badge(daily, "well-traveled").have, badge(daily, "well-traveled").need], [8, 9]);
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
    assert.equal(duelIntro(bad), "");
  }
  assert.equal(duel(TWOS, "2"), null);
});

test("the line before play never asks for the impossible", () => {
  assert.equal(duelIntro("121221241"), "A friend took 16 putts here. Beat that.");
  assert.match(duelIntro("111111111"), /Match that\.$/);
  assert.match(duelIntro("1"), /Match that\.$/);
  assert.equal(duelIntro("2"), "A friend took 2 putts here. Beat that.");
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

test("the card after a round promises a new course, names tomorrow's and counts down", () => {
  const now = new Date(2026, 11, 30, 18, 48), left = "5 h 12 min", head = "A new course every day", place = { city: "San Diego, California" };
  assert.deepEqual(comeBack({ entry: { course: "Torrey Pines South" }, place, now }), { head, what: "Tomorrow: Torrey Pines South", where: "San Diego, California", left });
  assert.deepEqual(comeBack({ entry: { course: "Torrey Pines South" }, now }), { head, what: "Tomorrow: Torrey Pines South", where: "", left });
  assert.deepEqual(comeBack({ entry: { course: null }, now }), { head, what: "Tomorrow: nine greens from nine courses", where: "", left });
  assert.deepEqual(comeBack({ entry: null, now }), { head, what: "", where: "", left });
  const putt = { player: "Lilia Vu", year: 2023, event: "Chevron Championship" };
  assert.deepEqual(comeBack({ entry: { course: "Torrey Pines South" }, place, putt, now }), { head: "A new putt every day", what: "Tomorrow: Lilia Vu, 2023 Chevron Championship", where: "And a new nine at Torrey Pines South.", left });
  assert.equal(comeBack({ entry: { course: null }, putt, now }).where, "And a new nine from nine courses.");
  assert.deepEqual(comeBack({ entry: { course: "Torrey Pines South" }, place, now, open: true }), { head: "The new course is open" });
  assert.deepEqual(comeBack({ putt, now, open: true }), { head: "The new putt is open" });
});

test("the next color is a goal a player can count", () => {
  const today = "20270110", line = (days) => nextColorLine(Array.from({ length: days }, (_, i) => nine(dayAfter(today, i - days + 1))), today);
  assert.equal(line(0), "");
  assert.equal(line(1), "Play 2 more days in a row to open the yellow ball and flag.");
  assert.equal(line(2), "Play tomorrow to open the yellow ball and flag.");
  assert.equal(line(3), "Play 4 more days in a row to open the blue ball and flag.");
  assert.equal(line(30), "");
  assert.equal(nextColorLine([nine("20270108"), nine("20270109"), { d: today, m: "famous", s: [2], h: null }], today), "", "today's nine is still to play");
});

test("the hat trick takes all three games on one day", () => {
  const of = (...rounds) => badge(badges(rounds, { calendar: calendar() }), "hat-trick"), major = (d) => ({ ...nine(d), m: "major" }), one = (d) => ({ d, m: "famous", s: [2], h: null });
  assert.equal(of(nine("20270110"), major("20270110"), one("20270111")).have, 2);
  assert.ok(of(nine("20270110"), major("20270110"), one("20270110")).earned);
});

// A hundred days with every badge in them: the 35-footer in one and no three-putts each day, and all three games on the first.
const ACE = [2, 2, 2, 2, 2, 2, 2, 1, 2], DAY_ONE = "20261230", last = dayAfter(DAY_ONE, 99);
const champion = [...Array.from({ length: 100 }, (_, i) => nine(dayAfter(DAY_ONE, i), ACE)), nine(DAY_ONE, TWOS, 20, "major"), famousRound(DAY_ONE, 1)];
const words = (html) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

test("the jacket counts the other badges and comes last", () => {
  const none = badges([], { calendar: calendar() }), some = badges([nine("20261230", ACE)], { calendar: calendar() });
  assert.deepEqual([none.at(-1).id, none.at(-1).have, none.at(-1).need, none.at(-1).earned], ["green-jacket", 0, 9, false]);
  assert.deepEqual([some.at(-1).have, some.at(-1).need, some.at(-1).earned], [3, 9, false]); // the first round, the 35-footer and the clean card
  const all = badges(champion, { calendar: calendar() });
  assert.deepEqual(all.filter((b) => !b.earned), []);
  assert.deepEqual([all.at(-1).id, all.at(-1).have, all.at(-1).need], ["green-jacket", 9, 9]);
});

test("the round that lands the last badge brings the jacket with it", () => {
  const extra = { calendar: calendar() }, before = badges(champion.filter((e) => e.d !== last), extra), after = badges(champion, extra);
  assert.deepEqual([badge(before, "green-jacket").have, badge(before, "green-jacket").earned], [8, false]);
  assert.deepEqual(newBadges(before, after).map((b) => b.id), ["fixture", "green-jacket"]);
});

test("a calendar with fewer badges on offer asks for no more than it has", () => {
  const all = badges(champion, { calendar: null });
  assert.equal(badge(all, "well-traveled"), undefined);
  assert.deepEqual([badge(all, "green-jacket").have, badge(all, "green-jacket").need, badge(all, "green-jacket").earned], [7, 7, true]);
  assert.equal(badge(badges([], { calendar: null }), "green-jacket").earned, false);
});

test("every badge has a picture of its own, and the panel shows it", () => {
  const all = badges([], { calendar: calendar() }), html = badgePanel(all);
  for (const { id, name, how } of all) {
    assert.match(ICONS[id] ?? "", /^<svg /, `no picture for ${id}`);
    for (const part of [ICONS[id], name, how]) assert.ok(html.includes(part), `${id} is not all there`);
  }
  assert.equal(new Set(all.map((b) => ICONS[b.id])).size, 10);
});

test("the badge panel says in words how far along each badge is", () => {
  const now = words(badgePanel(badges(run("20270101", 8), { calendar: calendar() })));
  assert.match(now, /Badges 3 of 9 earned Green Jacket .*? 6 badges to go First Tee Jitters/);
  assert.match(now, /The Regular .*? 8 of 10 Season Ticket/);
  assert.match(now, /Road Trip .*? Earned Well Traveled .*? 8 of 9 Snake Charmer .*? Not yet Clean Card/);
  const won = words(badgePanel(badges(champion, { calendar: calendar() })));
  assert.match(won, /9 of 9 earned Green Jacket .*? Earned First Tee/);
  assert.doesNotMatch(won, /Not yet|to go/);
});

test("a famous putt has no name until the player has met it", () => {
  const html = (list) => words(collectionPanel(list, calendar(), famous));
  assert.doesNotMatch(html([]), /Spaun|Woods|Oakmont|U\.S\. Open/);
  assert.match(html([]), /holed in one 0 of 2 2 to come/);
  const one = html([famousRound("20261230", 2)]); // that day's putt is the 2008 one
  assert.match(one, /0 of 2 .*Tiger Woods, 2008 .* Tried 1 more to come/);
  assert.doesNotMatch(one, /Spaun|Oakmont/);
  const both = html([famousRound("20261230", 2), famousRound("20261231", 1)]);
  assert.match(both, /1 of 2 .*Spaun, 2025 .* Holed/);
  assert.doesNotMatch(both, /to come/);
  assert.match(html([]), /Courses played 0 of 9 .* I Not yet/); // the courses stay listed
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
