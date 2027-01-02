// Friends on one board: who leads, who won, and names that other people typed.
//
//   node --test site/nine-greens/tests/groups.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";

import { awaited, goodName, groupHtml, inviteText, newCode, readGroups, rival, standings } from "../groups.js";
import { goodCode, readMemory } from "../memory.js";

const TODAY = "20270110", NOW = new Date(2027, 0, 10, 16, 30), CODE = "abcdefghij12";
const C15 = "212221221", C16 = "212221222", C17 = "222221222"; // 15, 16 and 17 putts
const who = (name, today = null, past = {}, you = false) => ({ name, you, cards: { ...(today && { [TODAY]: today }), ...past } });
const group = (members, joined = members.some((m) => m.you)) => ({ code: CODE, joined, members });
const card = (c) => [...c].map(Number);
const html = (g, mine = null) => groupHtml(g, { today: TODAY, mine, now: NOW });
const head = (g, mine) => html(g, mine).match(/<h3>(.*?)<\/h3>/)[1];

test("the headline says who leads, and who won once everyone has played", () => {
  const me = who("Sunny", C15, {}, true);
  for (const [members, want] of [
    [[me], "Nobody else is here yet"],
    [[me, who("Mike")], "You are first in with 15 putts"],
    [[who("Sunny", null, {}, true), who("Mike", C16)], "Mike is first in with 16 putts"],
    [[me, who("Mike", C17)], "You won by 2 putts"],
    [[me, who("Mike", C16), who("Jo")], "You lead by 1 putt"],
    [[who("Sunny", C17, {}, true), who("Mike", C15), who("Jo", C16)], "Mike won. You were 2 back"],
    [[who("Sunny", C17, {}, true), who("Mike", C15), who("Jo")], "Mike leads by 2 putts"],
    [[me, who("Mike", C15)], "All square at 15 putts"],
    [[me, who("Mike", C15), who("Jo")], "You and Mike lead with 15 putts"],
    [[me, who("Mike", C15), who("Jo", C16)], "You and Mike tied for the win with 15 putts"],
    [[who("Ana", C15), who("Ben", C15), who("Cal", C15), who("Dee", C15), who("Eve")], "Ana, Ben and 2 more lead with 15 putts"],
  ]) assert.equal(head(group(members)), want);
});

test("a margin is the one the table shows, and a player behind second place reads their own", () => {
  const C14 = "211221221", me = who("Sunny", C17, {}, true);
  assert.equal(head(group([who("Mike", C14), who("Jo", C15), me])), "Mike won. You were 3 back");
  assert.equal(head(group([who("Mike", C14), who("Jo", C15), me, who("Ana")])), "Mike leads. You are 3 back");
  assert.equal(head(group([who("Mike", C14), me, who("Jo", "322222222")])), "Mike won by 3 putts"); // the player is second
  assert.equal(head(group([who("Mike", C14), who("Jo", C15)]), card(C17)), "Mike won. You were 3 back"); // not in the group yet
  assert.equal(head(group([who("Mike", C14), who("Jo", C15), who("Sunny", null, {}, true)])), "Mike leads by 1 putt");
  assert.equal(head(group([who("Mike", C15), who("Jo", C16)])), "Mike won by 1 putt");
});

test("players who share a total share a place, and those still to play come last", () => {
  const { rows } = standings(group([who("Sam"), who("Jo", C17), who("Mike", C15), who("Ana", C15)]), TODAY);
  assert.deepEqual(rows.map((r) => [r.name, r.place]), [["Mike", 1], ["Ana", 1], ["Jo", 3], ["Sam", null]]);
});

test("the card in this browser stands in until the service has one, and never beats it", () => {
  assert.equal(standings(group([who("Sunny", null, {}, true), who("Mike", C16)]), TODAY, card(C15)).rows[0].putts, 15);
  assert.equal(standings(group([who("Sunny", C17, {}, true)]), TODAY, card(C15)).rows[0].putts, 17);
});

test("a player with the link but not in the group sees their score beside the others", () => {
  const g = group([who("Mike", C16)]), { rows } = standings(g, TODAY, card(C15));
  assert.deepEqual(rows.map((r) => [r.name, r.guest]), [["You", true], ["Mike", false]]);
  assert.equal(head(g, card(C15)), "You won by 1 putt");
});

test("a day is won by the fewest putts, shared when level, and only when two have played", () => {
  const g = group([
    who("Sunny", C15, { 20270109: C15, 20270108: C16, 20270107: C15, 20270103: C15, 20270102: C15 }, true),
    who("Mike", C16, { 20270109: C17, 20270108: C16, 20270103: C16, 20270102: C17 }),
  ]);
  const won = Object.fromEntries(standings(g, TODAY).rows.map((r) => [r.name, r.won]));
  assert.deepEqual(won, { Sunny: 3, Mike: 1 }); // the 9th, half the 8th, not the 7th alone, the 3rd is the last of seven days, the 2nd is too old
  assert.match(html(g), /Yesterday: you won with 15 putts\./);
});

test("the board says who is still to play and when the nine closes", () => {
  assert.match(html(group([who("Sunny", C15, {}, true), who("Mike"), who("Jo")])), /Still to play: Mike and Jo\. This nine closes in 7 h 30 min\./);
  assert.match(html(group([who("Sunny", C15, {}, true), who("Mike", C16)])), /Everyone has played\. The next nine opens in 7 h 30 min\./);
});

test("after midnight the nine is closed and the lead is a win", () => {
  const out = groupHtml(group([who("Sunny", C15, {}, true), who("Mike", C17), who("Jo")]), { today: TODAY, mine: null, now: new Date(2027, 0, 11, 0, 5) });
  assert.match(out, /<h3>You won by 2 putts<\/h3><\/summary><p>This nine has closed\.<\/p>/);
});

test("a big group shows six rows and the player's own, and folds the rest", () => {
  const g = group([...Array.from({ length: 11 }, (_, i) => who(`P${i}`, C15)), who("Sunny", C17, {}, true)]), [top, fold] = html(g).split("<details>");
  assert.equal(top.match(/<tr class/g).length, 7);
  assert.match(top, /Sunny/);
  assert.equal(fold.match(/<tr class/g).length, 5);
});

test("the one to beat is the friend who leads today", () => {
  const mike = { name: "Mike", card: C15 };
  assert.deepEqual(rival([group([who("Sunny", null, {}, true), who("Mike", C15)])], TODAY), mike);
  assert.deepEqual(rival([group([who("Jo", C16), who("Mike", C15), who("Sunny", "111111111", {}, true)])], TODAY), mike); // never the player
  assert.deepEqual(rival([group([who("Mike", C15), who("Jo", C15)])], TODAY), mike); // level at the top: the first to join
  assert.equal(rival([group([who("Mike", null, { 20270109: C15 })])], TODAY), null); // yesterday's score is no lead
  assert.equal(rival([], TODAY), null);
});

test("a guest whose friends have yet to play reads who waits", () => {
  assert.equal(awaited([group([who("Mike")], false)], TODAY, CODE), "Mike is waiting for your score.");
  assert.equal(awaited([group([who("Mike", C15), who("Jo")], false)], TODAY, CODE), "");
  assert.equal(awaited([group([who("Sunny", null, {}, true), who("Mike")])], TODAY, CODE), "");
  assert.equal(awaited([], TODAY), "");
});

test("the group whose link was opened speaks first, and another group never speaks for it", () => {
  const other = { ...group([who("Sunny", null, {}, true), who("Ana", C15)]), code: "zzzzzzzzzz99" }, asked = group([who("Mike", C17)], false);
  assert.deepEqual(rival([other, asked], TODAY, CODE), { name: "Mike", card: C17 });
  assert.equal(rival([other, group([who("Sunny", null, {}, true)])], TODAY, CODE), null);
  assert.deepEqual(rival([other], TODAY), { name: "Ana", card: C15 });
});

test("a name is text wherever it lands", () => {
  const bad = `<img src=x onerror='a("b")'>&`, g = group([who(bad, C15, { 20270109: C15 }), who(`${bad}2`, C15, { 20270109: C15 }), who(`${bad}3`), who(bad, C15)], false);
  for (const out of [html(g), html(g, card(C17)), awaited([group([who(bad)], false)], TODAY, CODE)]) {
    assert.doesNotMatch(out, /<img|onerror='|&(?!#\d+;|nbsp;)/);
    assert.match(out, /&#60;img/);
  }
});

test("the page takes the names the service takes", () => {
  for (const name of ["Sunny", "J.J.", "Mary-Jo", "O’Neil", "José", "山田", "Player 2", "a".repeat(16)]) assert.equal(goodName(name), name);
  assert.equal(goodName("  Big   Mike "), "Big Mike");
  assert.equal(goodName("Jose\u0301"), "José");
  for (const name of ["", "   ", "a".repeat(17), "<b>", "a&b", 'a"b', "...", "a\u200bb", "a\u202eb", "a\ufe0f", "\u3164", "½", "Ⅷ"]) assert.equal(goodName(name), "");
});

test("a new code is a good code, and its letters are even", () => {
  const seen = {};
  for (let i = 0; i < 3000; i++) {
    const code = newCode();
    assert.ok(goodCode(code));
    for (const c of code) seen[c] = (seen[c] ?? 0) + 1;
  }
  const counts = Object.values(seen); // 1,000 each, and a spread of 32
  assert.equal(counts.length, 36);
  assert.ok(Math.min(...counts) > 800 && Math.max(...counts) < 1200, `${Math.min(...counts)} to ${Math.max(...counts)}`);
  assert.equal(newCode((n) => new Uint8Array(n).map((_, i) => (i % 2 ? 0 : 255))), "a".repeat(12));
});

test("the message names the course and the score, with the link alone on the last line", () => {
  assert.equal(inviteText(CODE, { course: "Bethpage Black", putts: 16 }), `Play me at Nine Greens. Bethpage Black today, the same nine for everyone.\nI took 16 putts. Fewest putts wins.\nhttps://doglegdata.com/nine-greens/?g=${CODE}`);
  assert.match(inviteText(CODE, { course: null, putts: 16 }), /Nine courses today/);
});

test("an answer that makes no sense is no answer", () => {
  const good = { groups: [group([who("Mike", C15)])] };
  assert.equal(readGroups(good), good.groups);
  assert.deepEqual(readGroups({ groups: [] }), []);
  for (const bad of [null, {}, { groups: {} }, { groups: [null] }, { groups: [{ ...good.groups[0], code: "x" }] }, { groups: [{ ...good.groups[0], members: [{ name: 5, you: false, cards: {} }] }] },
    { groups: [group([{ name: "Mike", you: false, cards: { [TODAY]: "12" } }])] }, { groups: [group([{ name: "Mike", you: false, cards: { today: C15 } }])] }]) assert.equal(readGroups(bad), null);
});

test("the browser remembers the codes, and knows when the service has no groups", () => {
  assert.equal(readMemory({}).groups, null);
  assert.deepEqual(readMemory({ groups: [] }).groups, []);
  assert.deepEqual(readMemory({ groups: [CODE, "nope", 5] }).groups, [CODE]);
});
