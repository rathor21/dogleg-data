// Friends on one board: who leads, who won, and names that other people typed.
//
//   node --test site/nine-greens/tests/groups.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";

import { awaited, goodName, groupHtml, inviteText, lastWeek, newCode, readGroups, rival, standings } from "../groups.js";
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

/** A group's week: each card by its day of the month in January 2027, where the 4th is a Monday. */
const jan = (cards) => Object.fromEntries(Object.entries(cards).map(([d, c]) => [`202701${d.padStart(2, "0")}`, c]));
const on = (day, members, { closed = false, kept = null, mine = null } = {}) => {
  const y = +day.slice(0, 4), m = +day.slice(4, 6) - 1, d = +day.slice(6);
  return groupHtml(group(members), { today: day, mine, now: new Date(y, m, d + closed, 9), kept });
};
/** What the eye reads: the text after each tag, without what only a screen reader gets. */
const text = (html) => html.replace(/<span class="sr-only">.*?<\/span>/g, "").split("<").map((part, i) => (i ? part.slice(part.indexOf(">") + 1) : part)).join("");
const line = (...a) => text(on(...a).match(/<span class="group-week">(.*)<\/span><\/summary>/)?.[1] ?? "");
const crowned = (...a) => [...on(...a).matchAll(/<th scope="row"><svg.*?<b>(.*?)<\/b>/g)].map((m) => m[1]);

test("a day is won by the fewest putts, shared when level, and only when two have played", () => {
  const g = group([
    who("Sunny", null, jan({ 9: C15, 8: C16, 7: C15, 4: C15, 3: C15 }), true),
    who("Mike", null, jan({ 9: C17, 8: C16, 4: C16, 3: C17 })),
  ]);
  const won = Object.fromEntries(standings(g, TODAY).rows.map((r) => [r.name, r.won.map(Number).join("")]));
  assert.deepEqual(won, { Sunny: "1000110", Mike: "0000100" }); // not the 7th alone, and the 3rd is last week's
});

test("today counts once everyone has played, or the day is over", () => {
  const you = who("Sunny", null, {}, true), mike = who("Mike", null, jan({ 6: C16 }));
  assert.equal(line("20270106", [you, mike]), "");
  assert.equal(line("20270106", [you, mike], { mine: card(C15) }), "This week: you 1");
  assert.equal(line("20270106", [you, mike, who("Jo")], { mine: card(C15) }), "");
  assert.equal(line("20270106", [you, mike, who("Jo")], { mine: card(C15), closed: true }), "This week: you 1");
});

test("the week's line has the most days first, three friends and the player", () => {
  const days = (d, c) => jan(Object.fromEntries([...d].map((n) => [n, c])));
  const crew = [who("Mike", null, { ...days("4567", C17), ...days("7", C15) }), who("Sunny", null, { ...days("4567", C17), ...days("56", C15) }, true), who("Jo", null, { ...days("4567", C17), ...days("456", C15) })];
  assert.equal(line("20270108", crew), "This week: Jo 3, you 2, Mike 1");
  const more = [who("Ana", null, days("45", C15)), who("Ben", null, days("45", C15)), who("Cal", null, days("45", C15)), who("Dee", null, days("45", C15)), who("Sunny", null, { ...days("6", C15) }, true), who("Eve", null, days("6", C16))];
  assert.equal(line("20270108", more), "This week: Ana 2, Ben 2, Cal 2, you 1");
});

test("level on days, fewer putts on the days both played put a friend in front", () => {
  const jo = who("Jo", null, jan({ 4: C15, 5: C17, 6: "111111111" })), mike = who("Mike", null, jan({ 4: C17, 5: C16 })); // Jo's 9 on the 6th were putted alone
  assert.equal(line(TODAY, [jo, mike]), "Last day. Jo leads the week by a hair");
  assert.equal(line("20270107", [mike, jo]), "This week: Jo 1, Mike 1");
  assert.equal(line(TODAY, [who("Jo", null, jan({ 4: C15, 5: C17 })), who("Mike", null, jan({ 4: C17, 5: C15 }))]), "Last day. Jo and Mike are level");
});

test("Sunday says how close it is, and who won once the day is done", () => {
  const you = (today) => who("Sunny", today, jan({ 4: C15, 5: C15, 6: C17 }), true), mike = (today) => who("Mike", today, jan({ 4: C16, 5: C16, 6: C15 }));
  assert.equal(line(TODAY, [you(), mike()]), "Last day. You lead the week by one");
  assert.equal(line(TODAY, [you(C16), mike(C15)]), "Mike won the week"); // 2 days each, and 62 putts to 63
  assert.equal(line(TODAY, [you(C16), mike()], { closed: true }), "You won the week");
});

test("Monday names last week's winner, and the crown stays by the name until the next one", () => {
  const jo = who("Jo", null, jan({ 4: C15, 10: C15 })), you = who("Sunny", null, jan({ 4: C16, 10: C16 }), true), crew = [you, jo];
  const won = lastWeek(group(crew), "20270111");
  assert.equal(line("20270111", crew), "Jo won last week");
  assert.deepEqual(crowned("20270111", crew), ["Jo"]);
  assert.match(on("20270111", crew), /Last week's winner, <\/span><b>Jo/);
  for (const day of ["20270112", "20270117"]) { // the cards of Monday are gone from the answer
    const now = [who("Sunny", null, jan({ 10: C16 }), true), who("Jo", null, jan({ 10: C15 }))];
    assert.deepEqual(crowned(day, now, { kept: won }), ["Jo"]);
    assert.equal(line(day, now, { kept: won }), "");
    assert.deepEqual(crowned(day, now), []); // this browser never had it
  }
  assert.equal(lastWeek(group(crew), "20270118", won), null); // the week after, in which nobody won
  assert.equal(lastWeek(group(crew), "20270119", won), null);
});

test("the crown finds the player under a new name, and the right one of two Mikes", () => {
  const you = who("Sunny", null, jan({ 9: C15 }), true), mike = who("Mike", null, jan({ 9: C17 })), other = who("Mike", null, jan({ 9: C15 }));
  const won = lastWeek(group([you, mike, other]), "20270111"), rows = standings(group([{ ...you, name: "S" }, mike, other]), "20270112", null, false, won).rows;
  assert.deepEqual(rows.map((r) => r.crowned), [true, false, true]);
  assert.equal(line("20270111", [you, mike, other]), "You and Mike won last week");
});

test("a week with one player has no winner", () => {
  const me = who("Sunny", C15, jan({ 4: C15, 5: C15 }), true);
  assert.equal(line(TODAY, [me]), "");
  assert.equal(line(TODAY, [me, who("Mike")], { closed: true }), "");
  assert.equal(lastWeek(group([me, who("Mike")]), "20270111"), null);
});

test("a member who joined on Thursday can win the week, and misses nothing but days", () => {
  const sunny = who("Sunny", C17, jan({ 4: C15, 5: C17, 7: C17, 8: C17 }), true), mike = who("Mike", C17, jan({ 4: C17, 5: C15, 7: C17, 8: C17 })), jo = who("Jo", C15, jan({ 7: C15, 8: C15 }));
  assert.equal(line(TODAY, [sunny, mike, jo]), "Jo won the week");
  assert.equal(line("20270111", [sunny, mike, jo]), "Jo won last week");
});

test("a week runs over the new year", () => {
  const jo = who("Jo", null, { 20261227: C15, 20261228: C15, 20261231: C15, 20270101: C15 }), mike = who("Mike", null, { 20261227: C17, 20261228: C17, 20261231: C17, 20270101: C17 });
  assert.equal(line("20270102", [jo, mike]), "This week: Jo 3"); // the 27th was a Sunday
  assert.equal(line("20270104", [jo, mike]), "Jo won last week");
});

test("the days hold when the clocks change", () => {
  const was = process.env.TZ;
  try {
    for (const [zone, day, next] of [["America/New_York", "20270314", "20270315"], ["America/New_York", "20271107", "20271108"], ["Pacific/Auckland", "20270404", "20270405"]]) {
      process.env.TZ = zone; // each is a Sunday whose clocks change
      const jo = who("Jo", null, { [day]: C15 }), crew = [jo, who("Mike", null, { [day]: C16 }), who("Ana")];
      const at = (h, m, more = 0) => groupHtml(group(crew), { today: day, mine: null, now: new Date(+day.slice(0, 4), day.slice(4, 6) - 1, +day.slice(6) + more, h, m) });
      assert.doesNotMatch(at(23, 59), /won the week/);
      assert.match(at(0, 0, 1), /Jo won the week/);
      assert.equal(line(next, crew), "Jo won last week");
    }
  } finally { if (was === undefined) delete process.env.TZ; else process.env.TZ = was; }
});

test("the browser keeps a crown that makes sense and no other", () => {
  const good = { week: "20270104", who: ["Jo/0", "/you"] };
  assert.deepEqual(readMemory({ crowns: { [CODE]: good } }).crowns, { [CODE]: good });
  for (const bad of [null, [], 5, { nope: good }, { [CODE]: null }, { [CODE]: { ...good, week: "x" } }, { [CODE]: { ...good, who: "Jo" } }, { [CODE]: { ...good, who: [5] } }]) assert.deepEqual(readMemory({ crowns: bad }).crowns, {});
});

test("the board says who is still to play and when the nine closes", () => {
  assert.match(html(group([who("Sunny", C15, {}, true), who("Mike"), who("Jo")])), /Still to play: Mike and Jo\. This nine closes in 7 h 30 min\./);
  assert.match(html(group([who("Sunny", C15, {}, true), who("Mike", C16)])), /Everyone has played\. The next nine opens in 7 h 30 min\./);
});

test("after midnight the nine is closed and the lead is a win", () => {
  const out = groupHtml(group([who("Sunny", C15, {}, true), who("Mike", C17), who("Jo")]), { today: TODAY, mine: null, now: new Date(2027, 0, 11, 0, 5) });
  assert.match(out, /<h3>You won by 2 putts<\/h3><span class="group-week">You won the week<\/span><\/summary><p>This nine has closed\.<\/p>/);
});

test("a big group shows six rows and the player's own, and folds the rest", () => {
  const g = group([...Array.from({ length: 11 }, (_, i) => who(`P${i}`, C15)), who("Sunny", C17, {}, true)]), [top, fold] = html(g).split('<details data-feature="group-more">');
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
