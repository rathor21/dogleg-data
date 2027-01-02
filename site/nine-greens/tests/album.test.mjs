// The golfers a player has putted like.
//
//   node --test site/nine-greens/tests/album.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";

import { album, golferFor, metIn } from "../album.js";
import { PEOPLE } from "../people.js";

const S = [1, 2, 1, 2, 2, 1, 2, 2, 2];
const nine = (d, h = 12, m = "regular", s = S) => ({ d, m, s, h });

test("the same round names the same golfer, and another day may not", () => {
  const names = Array.from({ length: 20 }, (_, i) => golferFor(12, `202701${String(i + 1).padStart(2, "0")}`, "regular", S).id);
  assert.equal(golferFor(12, "20270101", "regular", S).id, names[0]);
  assert.ok(new Set(names).size > 3);
});

test("a round with no known level, and a famous putt, give no golfer", () => {
  assert.deepEqual(metIn([nine("20270101", null), { d: "20270101", m: "famous", s: [1], h: null }]), []);
  assert.equal(metIn([nine("20270101", 31)]).length, 1); // past 30
});

test("the album has each golfer once, on the day they were met, the newest first", () => {
  const met = [{ id: "taco", d: "20270101" }, { id: "riggs", d: "20270102" }, { id: "taco", d: "20270103" }];
  assert.deepEqual(album([], met).map(({ person, first }) => [person.name, first]), [["Riggs", "20270102"], ["Taco", "20270101"]]);
});

test("a player from before the album gets the golfers of every round", () => {
  const list = [nine("20270101"), nine("20270102", 3), nine("20270102", 20, "major")], all = album(list, null);
  assert.deepEqual(new Set(all.map((g) => g.person.id)), new Set(metIn(list).map((g) => g.id)));
});

test("a day whose golfer is kept is not drawn again, so a change to the list adds no stranger", () => {
  const list = [nine("20270101")], drawn = metIn(list)[0].id, other = PEOPLE.find((p) => p.id !== drawn).id;
  assert.deepEqual(album(list, [{ id: other, d: "20270101" }]).map((g) => g.person.id), [other]);
});

test("a golfer who left people.js stays in the album under their name", () => {
  const [gone] = album([], [{ id: "old-tom-morris", d: "20270101" }]);
  assert.equal(gone.person.name, "Old Tom Morris");
});
