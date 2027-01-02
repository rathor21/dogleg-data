// The list of older nines. Run with: node --test site/nine-greens/tests/older.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { dayEntry, dayName, dayNumber, stateFromUrl } from "../greens.js";
import { coursesOf, olderNines } from "../older.js";

const calendar = JSON.parse(readFileSync(new URL("../data/days.json", import.meta.url), "utf8")), launch = calendar.days[0].date;

test("every nine from the first day to yesterday, newest first, once", () => {
  for (const [today, n, newest] of [["20270102", 3, "20270101"], ["20270301", 61, "20270228"], ["20280101", 367, "20271231"]]) {
    const days = olderNines(calendar, today).map((o) => o.day);
    assert.equal(days.length, n);
    assert.equal(days[0], newest);
    assert.equal(days.at(-1), launch);
    assert.ok(days.every((d, i) => !i || dayNumber(days[i - 1]) - dayNumber(d) === 1));
  }
});

test("no list on the first day or before it", () => {
  assert.deepEqual(olderNines(calendar, launch), []);
  assert.deepEqual(olderNines(calendar, dayName(dayNumber(launch) - 3)), []);
});

test("each address opens the nine that its row names", () => {
  const today = "20280101"; // past the end of the calendar, which starts over
  for (const { day, course } of olderNines(calendar, today)) {
    assert.equal(stateFromUrl(`?d=${day}`, launch, today).d, day);
    assert.equal(course, dayEntry(calendar, day).course ?? "Saturday mix");
  }
});

test("a day has its weekday and its date, and its year when that is another one", () => {
  const [friday, , wednesday] = olderNines(calendar, "20270102");
  assert.equal(friday.when, "Friday, Jan 1");
  assert.equal(wednesday.when, "Wednesday, Dec 30, 2026");
});

test("the courses by name, each once", () => {
  const names = coursesOf(olderNines(calendar, "20270301"));
  assert.deepEqual(names, [...new Set(names)].sort((a, b) => a.localeCompare(b)));
  assert.ok(names.includes("Saturday mix") && names.includes("Bethpage Black"));
});
