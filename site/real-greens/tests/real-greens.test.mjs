// The numbers on the page are the course files' own: this counts the survey heights and the rise again, in the page's own code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { decodeNine, onGreen } from "../../nine-greens/greens.js";
import { surveyDots } from "../picture.js";
import * as V from "../view.js";

const site = new URL("../../", import.meta.url), greens = JSON.parse(readFileSync(new URL("real-greens/index.html", site), "utf8").match(/id="greens">(.*?)<\/script>/s)[1]);

test("nine courses, each with its heights, its rise and its survey", async () => {
  assert.equal(greens.length, 9);
  for (const g of greens) {
    const nine = JSON.parse(readFileSync(new URL(`nine-greens/data/${g.slug}-front.json`, site), "utf8"));
    assert.deepEqual([nine.surveys[0].course, nine.surveys[0].flown, nine.surveys[0].dataset], [g.course, g.flown, g.survey]);
    const h = (await decodeNine(nine)).holes[g.index], z = h.z_mm.filter((_, k) => onGreen(h, h.x0 + (k % h.nx) * h.step, h.y0 + Math.floor(k / h.nx) * h.step));
    assert.equal(h.number, g.hole);
    assert.equal(surveyDots(h).length, g.heights, g.course);
    assert.equal(Math.round((Math.max(...z) - Math.min(...z)) / 25.4), g.rise, g.course);
  }
});

test("an address names a green, and a wrong one opens the first", () => {
  assert.equal(V.pick(greens, "?c=quarry").slug, "quarry");
  for (const search of ["", "?c=", "?c=augusta"]) assert.equal(V.pick(greens, search).slug, V.FIRST);
});
