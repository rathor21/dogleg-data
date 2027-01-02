// node --test site/nine-greens/tests/giveaways.test.mjs
// Which golfer you putt like and how a famous putt breaks are for the player to find out. No page gives either away.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { PEOPLE } from "../people.js";
import { byHandicap, levelTable } from "../view.js";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const pages = { game: read("../index.html"), how: read("../how/index.html") }, famous = JSON.parse(read("../data/famous.json")).putts;
// The page with its tags, for alt and meta text. Then its text alone, run together for a word split by a tag, and spaced for two blocks side by side.
const words = Object.values(pages).map((page) => {
  const text = page.split("<").map((part) => part.slice(part.indexOf(">") + 1));
  return [page, text.join(""), text.join(" ")].join("\n").replace(/&#39;|&rsquo;|’/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
}).join("\n");
const named = (name) => new RegExp(`(?<![\\w-])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`).test(words);

test("no page names a golfer a level can match, or anyone who holed a famous putt", () => {
  assert.ok(PEOPLE.length > 50 && famous.length > 8);
  assert.deepEqual([...new Set([...PEOPLE.map((p) => p.name), ...famous.map((p) => p.player)])].filter(named), []);
});

test("no page holds a sentence of what we know about where a famous putt was and how it broke", () => {
  const notes = [...new Set(famous.flatMap((p) => p.placed.split(/(?<=\.) /)))];
  assert.ok(notes.length > 20);
  assert.deepEqual(notes.filter((s) => words.includes(s)), []);
});

test("no script of the game touches those notes, so no screen can print them", () => {
  const scripts = readdirSync(new URL("..", import.meta.url), { recursive: true }).filter((f) => f.endsWith(".js"));
  assert.ok(scripts.length > 30);
  assert.deepEqual(scripts.filter((f) => /\.placed\b|\bplaced\s*[,}"']/.test(read(`../${f}`))), []);
});

test("the levels and the putts by handicap stand once on the page about the game, and never on the game's own", () => {
  for (const [name, table] of Object.entries({ levels: levelTable(), "by-handicap": byHandicap() })) {
    assert.ok(table.length > 500);
    assert.deepEqual([pages.game, pages.how].map((page) => page.split(table).length - 1), [0, 1], name);
  }
});

test("every link to a place on the page has a place to go", () => {
  for (const page of Object.values(pages)) {
    const ids = new Set([...page.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
    assert.deepEqual([...page.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]).filter((id) => !ids.has(id)), []);
  }
});
