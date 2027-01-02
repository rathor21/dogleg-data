import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { countArrows } from "../arrows.mjs";
import { pairUrls, queueProblems } from "../check.mjs";
import { drift } from "../drift.mjs";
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

describe("export drift", () => {
  it("lets the last digits move, as they do from one machine to the next", () => {
    assert.equal(drift("8,0.0011056719847120713\n", "8,0.0011056719847120867\n"), null);
    assert.equal(drift('{"ft":1034.1234567891,"up":0.0}', '{"ft":1034.1234567892,"up":0.0}'), null);
    assert.equal(drift('{"x":1e-05}', '{"x":0.00001}'), null);
  });

  it("names a number that moved, and counts them all", () => {
    assert.match(drift('{\n "make": 0.5,\n "miss": 0.25\n}', '{\n "make": 0.500001,\n "miss": 0.26\n}'), /2 of 2 numbers differ, first at line 2, after "\{ "make":": 0.5 is now 0.500001/);
    assert.match(drift('{"x":-0.5}', '{"x":0.5}'), /differ/);
    assert.match(drift('{"x":0.0}', '{"x":-0.0}'), /0.0 is now -0.0/);
  });

  it("holds whole numbers, words, rows and keys to an exact match", () => {
    assert.match(drift("seed 100000000001", "seed 100000000002"), /1 of 1 numbers differ/);
    assert.match(drift('{"say":"about 50 percent"}', '{"say":"near 50 percent"}'), /the text differs/);
    assert.match(drift("a,1\nb,2\n", "a,1\nb,2\nc,3\n"), /the text differs/);
    assert.match(drift("a,1\nb,2\n", "a,1\n"), /the text differs/);
    assert.match(drift('{"x":0.5}', '{"x":null}'), /the text differs/);
    assert.match(drift("", "a"), /the text differs/);
  });
});

describe("arrows on the green map", () => {
  // Rows of a small picture: "." is grass, "a" arrow ink, "#" the darker ink of the line, the ring and the flag.
  const count = (rows, visible = true) => {
    const ink = { ".": 200, a: 85, "#": 45 }, W = rows[0].length;
    const data = rows.join("").split("").flatMap((c) => [ink[c], ink[c], ink[c], 255]);
    const map = { clientWidth: W, checkVisibility: () => visible, width: W, height: rows.length, getContext: () => ({ getImageData: () => ({ data }) }) };
    globalThis.document = { getElementById: () => map };
    try {
      return countArrows();
    } finally {
      delete globalThis.document;
    }
  };

  it("counts each arrow once, and never the line, a speck or a hidden map", () => {
    assert.equal(count(["aaaaaa....aaaaaa", ".aaaaa.....aaaaa"]), 2);
    assert.equal(count(["######....aa....", ".#####.........."]), 0);
    assert.equal(count(["aaaaaa", ".aaaaa"], false), null);
  });
});

describe("post queue", () => {
  const entry = { id: "005-01", text: "141 yards. https://doglegdata.com/weather-carry/", source: "a.md", link: true };
  const problems = (...entries) => queueProblems(entries.map((e) => JSON.stringify(e)), (p) => p === "a.md");

  it("passes a sound entry, with a bare domain counted as a link", () => {
    assert.deepEqual(problems(entry), []);
    assert.deepEqual(problems({ ...entry, text: "141 yards. doglegdata.com/weather-carry/" }), []);
  });

  it("allows one link post a day to entries made for a day, and still one to the tool", () => {
    const daily = (id, day) => ({ ...entry, id, day });
    assert.deepEqual(problems(entry, daily("005-02", "2027-01-03"), daily("005-03", "2027-01-04")), []);
    assert.match(problems(daily("005-02", "2027-01-03"), daily("006-01", "2027-01-03"))[0], /second link post for 2027-01-03/);
    assert.match(problems(entry, { ...entry, id: "005-02" })[0], /second link post for 005/);
  });

  it("names each fault", () => {
    assert.match(problems({ ...entry, link: false })[0], /link is false/);
    assert.match(problems(entry, { ...entry, id: "005-02" })[0], /second link post/);
    assert.match(problems(entry, entry).join(), /id used twice/);
    assert.match(problems({ ...entry, source: "b.md" })[0], /no source file/);
    assert.match(problems({ ...entry, image: "x.png", alt_text: "x" })[0], /no file at x.png/);
    assert.match(problems({ ...entry, video: "x.mp4" })[0], /no file at x.mp4/);
    assert.match(problems({ ...entry, video: "a.md", alt_text: "x" })[0], /goes out alone/);
    assert.match(problems({ ...entry, until: "January" })[0], /not a date/);
    assert.match(problems({ ...entry, day: "Sunday" })[0], /not a date/);
    assert.deepEqual(problems({ ...entry, video: "a.md", until: "2027-01-16" }), []);
    assert.match(problems({ ...entry, text: "See golf.com", link: true })[0], /links to golf.com/);
  });
});
