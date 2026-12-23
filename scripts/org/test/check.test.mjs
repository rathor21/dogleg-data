import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { pairUrls, queueProblems } from "../check.mjs";
import { lintProse } from "../prose.mjs";

const rules = (text) => lintProse(text).map((f) => f.rule);

describe("prose rules", () => {
  it("catches the sentence that failed tool 009's gate, and passes its fix", () => {
    assert.deepEqual(rules("Tee 2 gives 4 more shots than the your tee."), ["two determiners"]);
    assert.deepEqual(rules("Tee 2 gives 4 more shots than your tee."), []);
    assert.deepEqual(rules("Tee 2 gives 5 fewer shots than the sample tee."), []);
  });

  it("catches em dashes, adverbs, doubled words and code values", () => {
    assert.deepEqual(rules("Aim left \u2014 it helps"), ["em dash"]);
    assert.deepEqual(rules("The ball really climbs"), ["-ly adverb"]);
    assert.deepEqual(rules("Aim at the the flag"), ["two determiners", "doubled word"]);
    assert.deepEqual(rules("Carry NaN yd"), ["code value on the page"]);
  });

  it("catches the tag tool 015 printed as text, and leaves less-than signs alone", () => {
    assert.deepEqual(rules("50%,your guess,<br>27 points high"), ["HTML tag on the page"]);
    assert.deepEqual(rules('See <a href="/x/">the table</a>'), ["HTML tag on the page", "HTML tag on the page"]);
    assert.deepEqual(rules("You guessed 50%. Our estimate is 23%, so your guess is 27 points high."), []);
    assert.deepEqual(rules("Putts < 5 ft and >20 ft, or 3<x and y>2"), []);
  });

  it("leaves web addresses, plain -ly words and neighboring cells alone", () => {
    assert.deepEqual(rules("Shot Scope data. golfmonthly.com"), []);
    assert.deepEqual(rules("Only a fly ball, early in July"), []);
    assert.deepEqual(rules("10\tyd\nyd\t10"), []);
  });
});

describe("page states", () => {
  it("pairs states that set different inputs, and never two values of one input", () => {
    assert.deepEqual(pairUrls(["", "i=22.4&cr=71.8", "t2=69.8,121,72", "i=15"]), ["i=22.4&cr=71.8&t2=69.8,121,72", "t2=69.8,121,72&i=15"]);
  });
});

describe("post queue", () => {
  const entry = { id: "005-01", text: "141 yards. https://doglegdata.com/weather-carry/", source: "a.md", link: true };
  const problems = (...entries) => queueProblems(entries.map((e) => JSON.stringify(e)), (p) => p === "a.md");

  it("passes a sound entry, with a bare domain counted as a link", () => {
    assert.deepEqual(problems(entry), []);
    assert.deepEqual(problems({ ...entry, text: "141 yards. doglegdata.com/weather-carry/" }), []);
  });

  it("names each fault", () => {
    assert.match(problems({ ...entry, link: false })[0], /link is false/);
    assert.match(problems(entry, { ...entry, id: "005-02" })[0], /second link post/);
    assert.match(problems(entry, entry).join(), /id used twice/);
    assert.match(problems({ ...entry, source: "b.md" })[0], /no source file/);
    assert.match(problems({ ...entry, image: "x.png", alt_text: "x" })[0], /no file at x.png/);
    assert.match(problems({ ...entry, text: "See golf.com", link: true })[0], /links to golf.com/);
  });
});
