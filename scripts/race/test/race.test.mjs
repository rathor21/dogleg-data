import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, it } from "node:test";

import { checkText, checkVideo } from "../../../relay/x-post/src/policy.mjs";
import { lintProse } from "../../org/prose.mjs";
import { countFaults, grid, parseMajors, parseSeason, ranking, tally } from "../data.mjs";
import { clock, cutOff, flagOf, FPS, length, order, plan, show, valueAt, year } from "../draw.js";

const ROOT = new URL("../../../", import.meta.url);
const read = (path) => readFileSync(new URL(path, ROOT), "utf8");
const races = Object.fromEntries(readdirSync(new URL("launch/races/data/", ROOT)).map((f) => JSON.parse(read(`launch/races/data/${f}`))).map((r) => [r.id, r]));
const posts = read("docs/agents/post-queue.jsonl").split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((e) => e.id.startsWith("900-"));
const steps = (id, name) => races[id].bars.find((b) => b.name === name).steps;
const total = (id, name) => steps(id, name).at(-1)[1];
/** Everyone who ever led alone, with the time they took the lead. */
function leaders(race) {
  const out = [];
  for (const t of [...new Set(race.bars.flatMap((b) => b.steps.map(([x]) => x)))].sort((a, b) => a - b)) {
    const now = order(race, t);
    if (!now.length || now[1]?.v === now[0].v) continue;
    const name = race.bars[now[0].i].name;
    if (out.at(-1)?.[1] !== name) out.push([Math.floor(t), name]);
  }
  return out;
}

describe("reading the pages", () => {
  const row = (date, cell) => `|-\n|${date}\n|[[Event]]\n|Texas\n|align=right|5,000,000\n|${cell}\n|align=center|46\n|\n`;
  const page = (official, unofficial = "") => `\n==Schedule==\n{|\n${official}|}\n\n===Unofficial events===\n{|\n${unofficial}|}\n\n==Money list==\n`;

  it("reads plain, bold, amateur and shared wins, and the turn of the year", () => {
    const text = page(row("Oct 13", "{{flagicon|USA}} [[Jimmy Walker (golfer)|Jimmy Walker]] (1)") + row("{{dts|5 Jan 2014|format=md}}", "{{flagicon|USA}} [[Nick Dunlap]] (a) (1)") + row("Apr 13", "{{flagicon|USA}} '''[[Bubba Watson]]''' (6)<br>{{flagicon|NIR}} [[Rory McIlroy]] (7)"));
    const wins = parseSeason(text, 2014);
    assert.deepEqual(wins.map((w) => [Math.floor(w.t), w.name, w.count]), [[2013, "Jimmy Walker", 1], [2014, "Nick Dunlap", 1], [2014, "Bubba Watson", 6], [2014, "Rory McIlroy", 7]]);
  });

  it("counts an unofficial event only when the winner has a running number", () => {
    const text = page("", row("Nov 4", "{{flagicon|ENG}} [[Ian Poulter]] (2)") + row("Dec 2", "{{flagicon|NIR}} [[Graeme McDowell]]"));
    assert.deepEqual(parseSeason(text, 2012).map((w) => w.name), ["Ian Poulter"]);
  });

  it("catches a missing win and a win counted twice", () => {
    const wins = (...counts) => counts.map((count, i) => ({ t: 2006 + i, name: "A", count }));
    assert.deepEqual(countFaults(wins(4, 5, 6)), []);
    assert.equal(countFaults(wins(4, 6)).length, 1);
    assert.equal(countFaults(wins(4, 5, 5)).length, 1);
  });

  it("puts a year's majors in the order they were played", () => {
    const major = (flag, name, event, of) => `|{{flagicon|${flag}}} [[${name}]] <small>([[2020 ${event}|${of}]])</small>\n`;
    const text = `\n== By year ==\n{|\n|-\n| align=center|[[2020 in sports#Golf|2020]]\n|PUM\n${major("USA", "A", "U.S. Open (golf)", "1/1")}${major("USA", "B", "PGA Championship", "1/2")}${major("USA", "B", "Masters Tournament", "2/2")}|}\n\n== By player ==\n`;
    assert.deepEqual(parseMajors(text).map((m) => m.event), ["P", "U", "M"]);
    assert.throws(() => parseMajors(text.replace("|PUM", "|PUMO")), /3 winners/);
  });

  it("copies a merged cell into each row it covers", () => {
    assert.deepEqual(grid("{|\n!A\n!B\n|-\n|rowspan=2|10\n|x\n|-\n|y").map((r) => r.slice(0, 2)), [["10", "x"], ["10", "y"]]);
  });
});

describe("a race", () => {
  const race = { id: "t", kind: "count", unit: "wins", seconds: 4, from: 2000, to: 2010, bars: [{ name: "A", flag: "USA", steps: tally([2001, 2002, 2003].map((t) => ({ t, name: "A" }))).get("A") }, { name: "B", flag: "NIR", steps: [[2004, 1], [2005, 2], [2006, 3], [2007, 4]] }] };

  it("jumps for a win and runs through a week", () => {
    assert.equal(valueAt(race.bars[0], 2002.9, "count"), 2);
    assert.equal(valueAt({ steps: [[2000, 0], [2001, 52]] }, 2000.5, "weeks"), 26);
    assert.equal(valueAt({ steps: [[2000, 0], [2001, 52]] }, 2005, "weeks"), 52);
  });

  it("keeps whoever got there first ahead on a tie, and calls the overtake", () => {
    assert.deepEqual(order(race, 2006.5).map((b) => b.i), [0, 1]);
    assert.deepEqual(order(race, 2007).map((b) => b.i), [1, 0]);
    const frames = plan(race);
    assert.equal(frames[0].leader, null);
    assert.ok(frames.some((f) => f.flash && f.leader === 1));
  });

  it("names the players the tenth row leaves out", () => {
    const crowd = (n) => ({ ...race, bars: Array.from({ length: n }, (_, i) => ({ name: `P${i}`, flag: "USA", steps: [[2001, 1]] })) });
    assert.equal(cutOff(crowd(10)), null);
    assert.equal(cutOff(crowd(11)), "Also on 1: P10");
    assert.equal(cutOff(crowd(14)), "4 more are tied on 1");
  });

  it("prints money in millions and has a flag or letters for everyone", () => {
    assert.equal(show(30937525, "dollars"), "$30.9M");
    assert.equal(show(54, "weeks"), "54");
    for (const r of Object.values(races)) for (const b of r.bars) assert.ok(flagOf(b.flag) || ["NIR", "TPE"].includes(b.flag), `${r.id}: ${b.name} ${b.flag}`);
  });

  for (const r of Object.values(races)) {
    it(`${r.id} ends on its true top ten`, () => {
      const frames = plan(r), last = frames.at(-1);
      assert.equal(frames.length, Math.round(length(r) * FPS));
      assert.ok(frames.length / FPS < 40);
      const shown = [...last.bars].filter((b) => b.y < 9.5).sort((a, b) => a.y - b.y).map((b) => [r.bars[b.i].name, show(b.v, r.unit)]);
      const truth = order(r, r.to).slice(0, 10).map((b) => [r.bars[b.i].name, show(b.v, r.unit)]);
      assert.deepEqual(shown, truth);
      assert.deepEqual(truth.map(([, v]) => v), ranking(r).slice(0, 10).map(([, v]) => show(v, r.unit)));
      assert.equal(year(r, clock(r, 999)), 2026);
      assert.ok(order(r, r.from).length >= 3, "the first picture has at least three bars");
    });
  }

  it("rests on each season's true money before the next one", () => {
    const r = races["season-money"], frames = plan(r);
    for (let y = r.from; y <= r.to; y++) {
      const rest = frames.filter((f) => f.t === y).at(-1), top = order(r, y)[0];
      assert.equal(rest.bars.find((b) => b.i === top.i).v, top.v, String(y));
    }
  });
});

describe("the posts", () => {
  it("each have a video the relay takes", () => {
    assert.equal(posts.length, 10);
    for (const p of posts) {
      const file = new URL(p.video, ROOT);
      assert.ok(existsSync(file), p.video);
      const bytes = readFileSync(file);
      assert.equal(checkVideo(bytes.subarray(0, 12), bytes.length).ok, true, p.id);
      assert.ok(bytes.length < 6 * 1024 * 1024, `${p.video} is ${bytes.length} bytes; keep the repo small`);
    }
  });

  it("each carry a reply that links to the game with a label of its own", () => {
    for (const p of posts) {
      assert.deepEqual(checkText(p.reply, { linkHosts: ["doglegdata.com"], maxMentions: 0 }), { ok: true, hasLink: true }, p.id);
      assert.equal(p.reply.split("\n").at(-1), `https://doglegdata.com/nine-greens/?utm_source=x&utm_campaign=${p.id}`);
      assert.deepEqual(lintProse(p.reply), [], p.id);
    }
    assert.equal(new Set(posts.map((p) => p.reply.split("\n")[0])).size, posts.length, "X drops a line it has seen");
  });

  it("say what the data says", () => {
    const since = races["majors-since-2006"];
    assert.deepEqual(["Rory McIlroy", "Tiger Woods", "Brooks Koepka"].map((n) => total("majors-since-2006", n)), [6, 5, 5]);
    assert.deepEqual(leaders(since).at(-1), [2026, "Rory McIlroy"]);
    assert.equal(ranking(since)[0][1], 6);

    assert.equal(Math.floor(steps("tour-wins", "Tiger Woods").at(-1)[0]), 2019);
    assert.equal(ranking(races["tour-wins"])[0][1] - ranking(races["tour-wins"])[1][1], 6);
    assert.equal(Math.floor(steps("tour-wins", "Scottie Scheffler")[0][0]), 2022);

    assert.deepEqual(ranking(races["season-money"]).slice(0, 2), [["Scottie Scheffler", 30937525], ["Cameron Young", 15068482]]);

    const weeks = (n) => total("weeks-no1-men", n);
    assert.equal(weeks("Greg Norman") + weeks("Scottie Scheffler") + weeks("Rory McIlroy"), 677);
    assert.equal(weeks("Tiger Woods"), 683);

    assert.deepEqual(leaders(races["majors-by-country"]), [[1860, "Scotland"], [1937, "United States"]]);
    assert.equal(steps("majors-by-country", "Scotland").filter(([t]) => t >= 1937).length, 3);

    assert.equal(total("weeks-no1-women", "Ko Jin-young") - total("weeks-no1-women", "Nelly Korda"), 19);
    assert.equal(ranking(races["weeks-no1-women"])[0][0], "Ko Jin-young");

    assert.equal(total("tour-wins-by-country", "Northern Ireland"), 35);
    assert.equal(total("tour-wins", "Rory McIlroy"), 30);

    assert.deepEqual(leaders(races["green-jackets"]).at(-1), [1975, "Jack Nicklaus"]);
    assert.equal(total("green-jackets", "Jack Nicklaus") - total("green-jackets", "Tiger Woods"), 1);

    assert.deepEqual(leaders(races["women-majors"]).at(-1), [1939, "Patty Berg"]);
    assert.deepEqual(ranking(races.majors).slice(0, 2), [["Jack Nicklaus", 18], ["Tiger Woods", 15]]);
  });
});
