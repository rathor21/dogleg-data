// No putt has luck in it: the same line and distance give the same roll. Run with: node --test site/nine-greens/tests/luck.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { decodeNine, dotSpeed, gameRules, LENGTHS, roll, rulesFor } from "../greens.js";
import { pullAim } from "../pull.js";

const RANDOM = /\bMath\s*(\?\.|\.)\s*random\b|\bMath\s*\[|\brandom\b|getRandomValues|randomUUID|\bcrypto\b/;
const CLOCK = /\bDate\s*(\?\.|\.)\s*now\b|\bnew\s+Date\s*\(\s*\)|\bperformance\b/;
const bare = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");

/** A script and every script it loads, as { address: code without comments }. */
function withImports(url, seen = {}) {
  if (seen[url]) return seen;
  const code = seen[url] = bare(readFileSync(new URL(url), "utf8"));
  for (const [, path] of code.matchAll(/(?:from|import)\s*\(?\s*["'](\.[^"']+)["']/g)) withImports(new URL(path, url).href, seen);
  return seen;
}
const files = (...names) => Object.entries(Object.assign({}, ...names.map((n) => withImports(new URL(`../${n}`, import.meta.url).href))));

test("no random call in the pull, the roll, the playback, or anything they load", () => {
  const all = files("greens.js", "pull.js", "rolling.js");
  assert.ok(all.some(([url]) => url.endsWith("putting-speed/putt.js")), "the imports were not followed");
  for (const [url, code] of all) assert.doesNotMatch(code, RANDOM, url);
});

test("the pull and the roll never read a clock", () => {
  for (const [url, code] of files("greens.js", "pull.js")) assert.doesNotMatch(code, CLOCK, url); // rolling.js reads one to play the path back
});

test("play.js, which hands the pull to the roll, has no random call of its own", () => {
  assert.doesNotMatch(bare(readFileSync(new URL("../play.js", import.meta.url), "utf8")), /\bMath\s*\.\s*random\b|getRandomValues|randomUUID/);
});

test("the patterns catch what they should", () => {
  for (const s of ["Math.random()", "Math . random()", "const { random } = Math;", 'Math["random"]()', "crypto.getRandomValues(a)", "crypto.randomUUID()"]) assert.match(s, RANDOM, s);
  for (const s of ["Date.now()", "new Date()", "performance.now()"]) assert.match(s, CLOCK, s);
});

const json = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
const { days } = json("days"), HEIGHT = 398; // the view on a phone, CSS px
/** Pulls on every first putt of three days, good and bad, rolled by `nudge` times the launch speed: rows of { name, r }. */
async function pulls(nudge = 1) {
  const rows = [];
  for (const { date, regular, major } of days.slice(0, 3)) for (const [mode, file] of [["regular", regular], ["major", major]]) {
    const rules = gameRules(rulesFor("20270102"), mode), { holes } = await decodeNine(json(file));
    for (const [k, h] of holes.entries()) {
      const { ball, hole: cup } = h.putts[mode], dx = cup[0] - ball[0], dy = cup[1] - ball[1], L = Math.hypot(dx, dy);
      for (const back of [70, 104, 135]) for (const right of [-40, -12, 0, 12, 40]) {
        const aim = pullAim({ right, back, height: HEIGHT, L, rules }), a = Math.atan2(dy, dx) + aim.a, v = dotSpeed(aim.m / 0.3048, rules.stimp) * nudge;
        rows.push({ name: `${date} ${mode}, ${LENGTHS[mode][k]} ft, pull ${right}, ${back}`, r: roll(h, ball, [v * Math.cos(a), v * Math.sin(a)], cup, rules.stimp, rules.cup) });
      }
    }
  }
  return rows;
}

test("the same pull gives the same path twice, with other numbers from Math.random and another hour", async (t) => {
  const first = await pulls();
  t.mock.method(Math, "random", () => 0.123);
  t.mock.timers.enable({ apis: ["Date"], now: Date.UTC(2031, 5, 1) });
  const again = await pulls();
  assert.ok(first.length > 700);
  assert.ok(first.some(({ r }) => r.holed) && first.some(({ r }) => !r.holed));
  again.forEach(({ name, r }, n) => assert.deepEqual(r, first[n].r, name));
});

test("a browser that rounds the last digit another way still stops the ball within a millimeter", async () => {
  const first = await pulls();
  for (const nudge of [1 + 1e-12, 1 - 1e-12]) (await pulls(nudge)).forEach(({ name, r }, n) => {
    const was = first[n].r;
    assert.equal(r.holed, was.holed, name);
    assert.ok(Math.hypot(r.end[0] - was.end[0], r.end[1] - was.end[1]) < 0.001, `${name}: ${r.end} and ${was.end}`);
  });
});
