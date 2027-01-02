// The report, run on SQLite with counts the test puts in.
//
//   node --test scripts/tally/test/report.test.mjs
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

import { gather, windows } from "../../../workers/tally/src/questions.mjs";
import { d1 } from "../../../workers/tally/test/d1.mjs";
import { format } from "../report.mjs";

const END = new Date("2027-01-29T09:00:00Z"); // reports on 2027-01-01 to 2027-01-28

/** Prints the report for these counts, each [day, event, { page, detail, source, device, country }, n], and these [player, day] rounds. */
async function report(counts, { rounds = [], end = END, days, known = ["greens", "map", "sound", "walk"], older = false } = {}) {
  const tally = d1().db, scores = new DatabaseSync(":memory:");
  const add = tally.prepare("INSERT INTO counts (day, event, page, detail, source, device, country, n) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
  for (const [day, event, { page = "/", detail = "", source = "direct", device = "phone", country = "US" }, n] of counts) add.run(day, event, page, detail, source, device, country, n);
  if (rounds) {
    scores.exec("CREATE TABLE rounds (player TEXT, day TEXT, mode TEXT, scores TEXT)");
    for (const [player, day, mode = "regular"] of rounds) scores.prepare("INSERT INTO rounds VALUES (?, ?, ?, '222222222')").run(player, day, mode);
  }
  const ask = async (database, { sql, params }) => ({ tally, scores })[database].prepare(sql).all(...params);
  const data = await gather(ask, windows(end, days));
  if (older) delete data.features; // a Worker from before the features were counted
  return format(data, known);
}

/** The cells of the table row that starts with this name, in the section with this heading. */
function row(text, heading, name) {
  const section = text.split(/^## /m).find((part) => part.startsWith(heading)) ?? "";
  const line = section.split("\n").find((l) => l.startsWith(`| ${name} |`));
  return line?.split("|").slice(2, -1).map((cell) => cell.trim());
}
const firstCells = (text, heading) => text.split(/^## /m).find((part) => part.startsWith(heading)).split("\n").filter((l) => l.startsWith("| ")).slice(2).map((l) => l.split("|")[1].trim());

test("covers the full days before the end date, and as many days before those", () => {
  assert.deepEqual(windows(new Date("2027-01-29T09:00:00Z")), {
    days: 28, start: "2027-01-01", end: "2027-01-28", before: { start: "2026-12-04", end: "2026-12-31" }, months: ["2026-11", "2026-12", "2027-01"],
  });
  const week = windows(new Date("2027-03-08T00:00:00Z"), 7);
  assert.deepEqual([week.start, week.end, week.before.start, week.before.end], ["2027-03-01", "2027-03-07", "2027-02-22", "2027-02-28"]);
});

test("visits and returning visits stand beside the window before", async () => {
  const text = await report([
    ["2027-01-01", "visit", { detail: "first" }, 60], ["2027-01-28", "visit", { detail: "1-day" }, 30], ["2027-01-28", "visit", { detail: "same-day" }, 10],
    ["2027-01-29", "visit", { detail: "first" }, 500], // the day of the report is not over
    ["2026-12-31", "visit", { detail: "first" }, 21], ["2026-12-04", "visit", { detail: "31-days-up" }, 8],
    ["2026-12-03", "visit", { detail: "first" }, 500],
    ["2027-01-02", "view", {}, 900],
  ]);
  assert.deepEqual(row(text, "Visits", "Visits"), ["100", "29"]);
  assert.deepEqual(row(text, "Visits", "Returning visits"), ["40% (40 of 100)", "too few to read (8 of 29)"]);
  assert.deepEqual(row(text, "Visits", "Days with counts"), ["3", "2"]);
});

test("unique browsers come by calendar month, and a month that is not over says so", async () => {
  const counts = [
    ["2026-10-31", "month", {}, 99], ["2026-11-02", "month", {}, 4], ["2026-11-30", "month", { source: "x" }, 3], ["2027-01-01", "month", {}, 1], ["2027-01-28", "month", { page: "/tools/" }, 1],
    ["2027-01-28", "visit", { detail: "same-day" }, 50], ["2027-01-31", "month", {}, 5],
  ];
  const text = await report(counts);
  assert.deepEqual(row(text, "Visits", "2026-11"), ["7", "2"]);
  assert.deepEqual(row(text, "Visits", "2026-12"), ["0", "0"]);
  assert.deepEqual(row(text, "Visits", "2027-01 so far"), ["2", "2"]);
  const done = await report(counts, { end: new Date("2027-02-01T00:00:00Z") });
  assert.deepEqual(row(done, "Visits", "2027-01"), ["7", "3"]);
});

test("each feature of the game stands against the page loads since its first use, and the unused ones are named", async () => {
  const game = "/nine-greens/";
  const text = await report([
    ["2026-12-10", "view", { page: game }, 50], ["2026-12-20", "view", { page: game }, 40], ["2027-01-01", "view", { page: game }, 60], ["2027-01-10", "view", { page: game }, 100], ["2027-01-20", "view", { page: game }, 40],
    ["2026-12-20", "feature", { page: game, detail: "map" }, 10], ["2027-01-01", "feature", { page: game, detail: "map" }, 20], ["2027-01-10", "feature", { page: game, detail: "map", country: "CA" }, 30],
    ["2027-01-10", "feature", { page: game, detail: "walk" }, 70],
    ["2027-01-29", "feature", { page: game, detail: "sound" }, 9], // the day of the report is not over
    ["2027-01-10", "view", { page: "/tee-height/" }, 12], ["2027-01-10", "feature", { page: "/tee-height/", detail: "sources" }, 3], ["2027-01-10", "feature", { page: "/nine-greens/how/", detail: "greens" }, 1],
  ]);
  assert.deepEqual(row(text, "What readers use", "map"), ["25% (50 of 200)", "25% (10 of 40)", "2026-12-20"]); // the 50 views of December 10 came before it
  assert.deepEqual(row(text, "What readers use", "walk"), ["50% (70 of 140)", "", "2027-01-10"]);
  assert.match(text, /Not used once in these days: sound\./);
  assert.match(text, /\| \/tee-height\/ \| sources \| too few to read \(3 of 12\) \|/);
});

test("a counter that is older than the report says so, and one with no features yet names none as unused", async () => {
  assert.match(await report([], { older: true }), /## What readers use\n\nNot read\. The counter on Cloudflare is older/);
  assert.match(await report([["2027-01-01", "view", {}, 5]]), /## What readers use\n\nNothing counted\./);
});

test("each source shows what its readers did, the 15 largest first", async () => {
  const many = Array.from({ length: 20 }, (_, i) => ["2027-01-05", "visit", { source: `site-${String(i).padStart(2, "0")}.com`, detail: "first" }, 100 - i]);
  const text = await report([
    ...many,
    ["2027-01-05", "visit", { source: "x/010-02", detail: "first" }, 300], ["2027-01-06", "visit", { source: "x/010-02", detail: "1-day", country: "CA" }, 11],
    ["2027-01-05", "use", { source: "x/010-02" }, 40], ["2027-01-05", "use", { source: "x/010-02", page: "/tools/" }, 2],
    ["2027-01-05", "game", { source: "x/010-02", detail: "regular start" }, 7], ["2027-01-05", "game", { source: "x/010-02", detail: "major start" }, 2], ["2027-01-05", "game", { source: "x/010-02", detail: "regular 1" }, 6],
  ]);
  assert.deepEqual(row(text, "Where visits come from", "x/010-02"), ["311", "42", "9"]);
  assert.deepEqual(firstCells(text, "Where visits come from"), ["x/010-02", ...many.slice(0, 14).map((m) => m[2].source)]);
});

test("pages come by views, with uses per 100 views once there are 30", async () => {
  const text = await report([
    ["2027-01-05", "view", { page: "/make-putt/" }, 200], ["2027-01-06", "view", { page: "/make-putt/", detail: "/tools/" }, 100], ["2027-01-05", "use", { page: "/make-putt/" }, 36], ["2027-01-05", "share", { page: "/make-putt/", detail: "link" }, 5],
    ["2027-01-05", "view", { page: "/tee-height/" }, 29], ["2027-01-05", "use", { page: "/tee-height/" }, 29], ["2027-01-05", "view", { page: "/tools/" }, 30],
  ]);
  assert.deepEqual(row(text, "Pages", "/make-putt/"), ["300", "36", "12", "5"]);
  assert.deepEqual(row(text, "Pages", "/tee-height/"), ["29", "29", "too few to read", "0"]);
  assert.deepEqual(row(text, "Pages", "/tools/"), ["30", "0", "0", "0"]);
  assert.deepEqual(firstCells(text, "Pages"), ["/make-putt/", "/tools/", "/tee-height/"]);
});

test("the funnel shows each hole and ends at the last one of each kind", async () => {
  const game = (kind, ...counts) => counts.map((n, i) => ["2027-01-05", "game", { page: "/nine-greens/", detail: `${kind} ${i || "start"}` }, n]);
  const text = await report([...game("regular", 200, 180, 160, 150, 140, 130, 120, 110, 100, 90), ...game("famous", 40, 38), ...game("practice", 20, 15, 12, 10)]);
  assert.deepEqual(row(text, "Where rounds stop", "regular"), ["200", "180 (90%)", "160 (80%)", "150 (75%)", "140 (70%)", "130 (65%)", "120 (60%)", "110 (55%)", "100 (50%)", "90 (45%)", "45% (90 of 200)"]);
  assert.deepEqual(row(text, "Where rounds stop", "famous"), ["40", "38 (95%)", ...Array(8).fill(""), "95% (38 of 40)"]);
  assert.deepEqual(row(text, "Where rounds stop", "practice"), ["20", "15", "12", "10", ...Array(6).fill(""), "too few to read (10 of 20)"]);
  assert.equal(row(text, "Where rounds stop", "major"), undefined);
});

test("names the pages that lead to the game", async () => {
  const text = await report([
    ["2027-01-05", "view", { page: "/nine-greens/", detail: "/games/" }, 12], ["2027-01-06", "view", { page: "/nine-greens/", detail: "/games/" }, 3],
    ["2027-01-05", "view", { page: "/nine-greens/", detail: "" }, 40], ["2027-01-05", "view", { page: "/tools/", detail: "/games/" }, 99],
  ]);
  assert.deepEqual(row(text, "What sends readers", "/games/"), ["15"]);
  assert.deepEqual(row(text, "What sends readers", "from outside the site"), ["40"]);
});

test("outbound clicks come by site, and visits and clicks by device and country, ten at most", async () => {
  const letters = "ABCDEFGHIJKL".split("");
  const text = await report([
    ...letters.map((l, i) => ["2027-01-05", "out", { detail: `${l.toLowerCase()}.com`, country: `Z${l}`, device: "computer" }, 50 - i]),
    ["2027-01-05", "visit", { detail: "first", country: "US" }, 80], ["2027-01-05", "visit", { detail: "first", country: "GB", device: "tablet" }, 9],
  ]);
  assert.deepEqual(firstCells(text.split(/^\| Device/m)[0], "Clicks to other sites"), letters.slice(0, 10).map((l) => `${l.toLowerCase()}.com`));
  assert.deepEqual(row(text, "Clicks to other sites", "a.com"), ["50"]);
  assert.deepEqual(row(text, "Clicks to other sites", "phone"), ["80", "0"]);
  assert.deepEqual(row(text, "Clicks to other sites", "computer"), ["0", "534"]);
  assert.deepEqual(row(text, "Clicks to other sites", "GB"), ["9", "0"]);
  assert.equal(row(text, "Clicks to other sites", "ZL"), undefined);
});

test("players who come back are counted only when they had the days to do it", async () => {
  const rounds = [];
  for (let i = 0; i < 40; i++) rounds.push([`old-${i}`, "20261231"]); // four weeks before the end
  for (let i = 0; i < 10; i++) rounds.push([`old-${i}`, "20270101"], [`old-${i}`, "20270101", "major"]); // next day, across the year, two modes
  for (let i = 10; i < 16; i++) rounds.push([`old-${i}`, "20270107"]); // day 7
  for (let i = 16; i < 20; i++) rounds.push([`old-${i}`, "20270108"]); // day 8 is too late
  for (let i = 0; i < 5; i++) rounds.push([`new-${i}`, "20270127"], [`new-${i}`, "20270128"]); // one day before the end
  rounds.push(["last", "20270128"], ["later", "20270129"]);
  const text = await report([], { rounds });
  assert.deepEqual(row(text, "Players who come back", "Players"), ["46"]);
  assert.deepEqual(row(text, "Players who come back", "Played again the next day"), ["33% (15 of 45)"]);
  assert.deepEqual(row(text, "Players who come back", "Played again within 7 days"), ["40% (16 of 40)"]);
});

const HABITS = "Other games, and coming back";
const crowd = (name, n, ...rounds) => Array.from({ length: n }, (_, i) => rounds.map(([day, mode]) => [`${name}-${i}`, day, mode])).flat();

test("other games count once for each finished nine, on the day it was played", async () => {
  const text = await report([], { rounds: [
    ...crowd("both", 10, ["20270105"], ["20270105", "famous"], ["20270105", "major"]), ...crowd("major", 5, ["20270106"], ["20270106", "major"]), ...crowd("nine", 25, ["20270107"]),
    ...crowd("late", 3, ["20270108"], ["20270109", "famous"]), // another day's putt is not that day's
    ...crowd("putt", 7, ["20270110", "famous"]), // no nine, so none to go on from
  ] });
  const since = (name) => row(text, HABITS, name)[1];
  assert.deepEqual(["Finished nines", "Players who finished one", "New players"].map(since), ["43", "43", "50"]);
  assert.deepEqual(["Also a famous putt that day", "Also The Major that day", "Also either one"].map(since), ["23% (10 of 43)", "35% (15 of 43)", "35% (15 of 43)"]);
});

test("many nines from few players are still too few", async () => {
  const days = Array.from({ length: 10 }, (_, i) => [[String(20270105 + i)], [String(20270105 + i), "famous"]]).flat();
  assert.equal(row(await report([], { rounds: crowd("fan", 5, ...days) }), HABITS, "Also a famous putt that day")[1], "too few to read (50 of 50)");
});

test("the days before the change stand apart from the days since, and new players go by their first day", async () => {
  const text = await report([], { rounds: [
    ...crowd("old", 40, ["20270101"]), ...crowd("old", 10, ["20270102"], ["20270102", "famous"]), // they came back after the change, and began before it
    ...crowd("new", 30, ["20270102"]), ...crowd("new", 6, ["20270103"]), ...crowd("new", 9, ["20270109"]), ...crowd("fresh", 4, ["20270128"]),
  ] });
  assert.deepEqual(row(text, HABITS, "Finished nines"), ["40", "59"]);
  assert.deepEqual(row(text, HABITS, "Also a famous putt that day"), ["0% (0 of 40)", "17% (10 of 59)"]);
  assert.deepEqual(row(text, HABITS, "New players"), ["40", "34"]);
  assert.deepEqual(row(text, HABITS, "Played again the next day"), ["25% (10 of 40)", "20% (6 of 30)"]); // the 4 of the last day had no next day yet
  assert.deepEqual(row(text, HABITS, "Played again within 7 days"), ["25% (10 of 40)", "30% (9 of 30)"]);
  assert.match(text, /Both sides have enough players to compare\..* not proof\./);
  assert.deepEqual(row(text, HABITS, "2027-01-02"), ["30", "6 of 30", "9 of 30"]);
  assert.deepEqual(row(text, HABITS, "2027-01-28"), ["4", "too early", "too early"]);
});

test("under 30 players on either side there is no conclusion, and no wait for days that are over", async () => {
  const small = await report([], { rounds: [...crowd("old", 29, ["20270101"]), ...crowd("new", 30, ["20270102"])] });
  assert.match(small, /\*\*No conclusion\.\*\* .*there are 29 before and 30 since\. The days before are over/);
  const young = await report([], { rounds: [...crowd("old", 30, ["20270101"]), ...crowd("new", 29, ["20270102"])] });
  assert.match(young, /\*\*No conclusion\.\*\* .*there are 30 before and 29 since\.\n/);
});

test("a counter from before this section is said to need a deploy", async () => {
  const ask = async () => [], data = await gather(ask, windows(END));
  delete data.habits;
  assert.match(format({ ...data, visits: [{ days: 0 }], visitsBefore: [{ days: 0 }], players: { error: "x" } }), /older than this report: deploy/);
});

test("without the score database it says so and prints the rest", async () => {
  const text = await report([["2027-01-05", "visit", { detail: "first" }, 44]], { rounds: null });
  assert.match(text, /^Player retention: not read\. .*rounds/m);
  assert.match(text.split(`## ${HABITS}`)[1], /^\s*Not read\. .*rounds/);
  assert.deepEqual(row(text, "Visits", "Visits"), ["44", "0"]);
});

test("an empty database prints a report with no numbers made up", async () => {
  const text = await report([]);
  assert.deepEqual(row(text, "Visits", "Returning visits"), ["too few to read (0 of 0)", "too few to read (0 of 0)"]);
  assert.deepEqual(row(text, "Players who come back", "Players"), ["0"]);
  assert.doesNotMatch(text, /NaN|null|undefined|%/);
});
