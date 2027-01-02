// node --test site/nine-greens/tests/giveaways.test.mjs
// Which golfer you putt like and how a famous putt breaks are for the player to find out. The page gives neither away.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { PEOPLE } from "../people.js";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const page = read("../index.html"), famous = JSON.parse(read("../data/famous.json")).putts;
// The page with its tags, for alt and meta text. Then its text alone, run together for a word split by a tag, and spaced for two blocks side by side.
const text = page.split("<").map((part) => part.slice(part.indexOf(">") + 1));
const words = [page, text.join(""), text.join(" ")].join("\n").replace(/&#39;|&rsquo;|’/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const named = (name) => new RegExp(`(?<![\\w-])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`).test(words);

test("the page names no golfer a level can match, and nobody who holed a famous putt", () => {
  assert.ok(PEOPLE.length > 50 && famous.length > 8);
  assert.deepEqual([...new Set([...PEOPLE.map((p) => p.name), ...famous.map((p) => p.player)])].filter(named), []);
});

test("the page holds no sentence of what we know about where a famous putt was and how it broke", () => {
  const notes = [...new Set(famous.flatMap((p) => p.placed.split(/(?<=\.) /)))];
  assert.ok(notes.length > 20);
  assert.deepEqual(notes.filter((s) => words.includes(s)), []);
});

test("no script of the game touches those notes, so no screen can print them", () => {
  const scripts = readdirSync(new URL("..", import.meta.url), { recursive: true }).filter((f) => f.endsWith(".js"));
  assert.ok(scripts.length > 30);
  assert.deepEqual(scripts.filter((f) => /\.placed\b|\bplaced\s*[,}"']/.test(read(`../${f}`))), []);
});

test("the page prints the levels and the putts by handicap once", () => {
  for (const name of ["levels", "by-handicap"]) {
    const table = page.split(`<!-- slot:${name} -->`)[1].split(`<!-- /slot:${name} -->`)[0];
    assert.ok(table.length > 500);
    assert.equal(page.split(table).length, 2, name);
  }
});

test("every link to a place on the page has a place to go", () => {
  const ids = new Set([...page.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  assert.deepEqual([...page.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]).filter((id) => !ids.has(id)), []);
});
