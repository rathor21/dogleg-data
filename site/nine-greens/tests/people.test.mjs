// node --test site/nine-greens/tests/people.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { likeLine, matchLine, near, NOT_CONNECTED, PEOPLE, playedLike } from "../people.js";

const LEVELS = Array.from({ length: 41 }, (_, i) => i - 10);
const SEEDS = [];
for (let d = 0; d < 400; d++) {
  const day = new Date(Date.UTC(2026, 11, 30 + d)).toISOString().slice(0, 10).replaceAll("-", "");
  for (const mode of ["regular", "major", "famous"]) for (const putts of [12, 16, 19]) SEEDS.push(`${day}:${mode}:${putts}`);
}
const tally = (level) => {
  const n = new Map();
  for (const s of SEEDS) { const { id } = playedLike(level, s); n.set(id, (n.get(id) || 0) + 1); }
  return n;
};

test("every record is complete", () => {
  assert.equal(new Set(PEOPLE.map((p) => p.id)).size, PEOPLE.length);
  assert.equal(new Set(PEOPLE.map((p) => p.name)).size, PEOPLE.length);
  for (const p of PEOPLE) {
    assert.match(p.id, /^[a-z0-9-]+$/);
    assert.ok(p.name.trim(), p.id);
    assert.ok(["tour", "youtube", "invitational"].includes(p.kind), p.id);
    assert.ok(["estimate", "reported"].includes(p.basis), p.id);
    assert.ok(Number.isFinite(p.hcp) && p.hcp >= -10 && p.hcp <= 54, p.id);
    assert.equal(p.hcp, Math.round(p.hcp * 10) / 10, p.id);
    assert.match(p.as_of, /^20\d\d-(0[1-9]|1[0-2])-\d\d$/, p.id);
    assert.equal(new URL(p.source).protocol, "https:", p.id);
    assert.ok(p.weight === undefined || p.weight === 2, p.id);
    assert.ok(p.kind === "tour" || p.known_for, `${p.id} says who they are`);
    assert.doesNotMatch(p.known_for ?? "", /^[a-z]/, `${p.id}: the page prints it first`);
    assert.ok(p.by || (p.kind === "tour" && p.basis === "estimate"), `${p.id}: only a Tour pro can carry our own estimate`);
  }
});

test("the page and the research log hold the same people", () => {
  const log = readFileSync(new URL("../../../analysis/023-nine-greens/PEOPLE.md", import.meta.url), "utf8");
  const table = log.slice(log.indexOf("## Everyone on the list")).split("\n").filter((row) => row.includes("https://"));
  const hcp = (n) => (n < 0 ? `+${-n}` : String(n));
  assert.deepEqual(table.map((row) => row.split("|").slice(1, 4).filter((_, i) => i !== 1).map((c) => c.trim()).join(" ")).sort(), PEOPLE.map((p) => `${p.name} ${hcp(p.hcp)}`).sort());
});

test("every level from +10 to 30 has three people or more, within reach", () => {
  for (const level of LEVELS) {
    const pool = near(level), far = Math.max(...pool.map((p) => Math.abs(p.hcp - level)));
    assert.ok(pool.length >= 3, `${level}: ${pool.length}`);
    assert.ok(far <= (level === 30 ? 4 : 3), `${level}: ${far}`);
  }
});

test("same input, same person", () => {
  for (const level of LEVELS) for (const s of SEEDS.slice(0, 50)) assert.equal(playedLike(level, s), playedLike(level, s));
  assert.ok(playedLike(12, 20261230), "a seed that is a number works");
});

test("past 30 the highest handicaps on the list stand in", () => {
  const seen = new Set(SEEDS.map((s) => playedLike(null, s)));
  assert.equal(playedLike(null, "a"), playedLike(null, "a"));
  assert.deepEqual([...seen].map((p) => p.name).sort(), ["Kevin Hart", "Miniminter", "Randolph", "The Duke", "Zerkaa"]);
  assert.ok(PEOPLE.every((p) => seen.has(p) || Math.round(p.hcp) < 25));
  const [person] = seen;
  assert.equal(likeLine(person), `You putted like ${person.name}.`);
});

test("each person of a kind comes up as often as their weight says, and no kind takes over", () => {
  for (const level of LEVELS) {
    const n = tally(level), pool = near(level), size = (kind) => pool.filter((p) => p.kind === kind).length;
    const weight = (kind) => pool.filter((p) => p.kind === kind).reduce((sum, p) => sum + (p.weight ?? 1), 0);
    const slots = ["tour", "youtube", "invitational"].reduce((sum, kind) => sum + Math.min(size(kind), 5), 0);
    for (const p of pool) {
      const fair = (SEEDS.length * Math.min(size(p.kind), 5) * (p.weight ?? 1)) / slots / weight(p.kind), times = n.get(p.id) || 0;
      assert.ok(Math.abs(times - fair) < 4.5 * Math.sqrt(fair), `${level} ${p.id}: ${times} of a fair ${fair}`);
    }
  }
});

test("the answer changes from day to day", () => {
  for (const level of LEVELS) {
    const days = SEEDS.filter((s) => s.endsWith(":regular:16")).map((s) => playedLike(level, s).id);
    const repeats = days.filter((id, i) => id === days[i - 1]).length;
    assert.ok(repeats < days.length * 0.45, `${level}: ${repeats} repeats in ${days.length} days`);
  }
});

test("the kinds mix, and everyone on the list can come up", () => {
  for (const level of LEVELS.filter((l) => l >= -9 && l <= 30)) assert.ok(new Set(near(level).map((p) => p.kind)).size >= 2, `${level}`);
  const seen = new Set([...LEVELS, null].flatMap((l) => near(l).map((p) => p.id)));
  assert.deepEqual(PEOPLE.filter((p) => !seen.has(p.id)).map((p) => p.id), []);
});

test("the small line says where the number came from", () => {
  const line = (id) => matchLine(PEOPLE.find((p) => p.id === id));
  assert.equal(line("justin-rose"), "Plays off about +6.2, by our math.");
  assert.equal(line("scottie-scheffler"), "Plays off about +9.2, says Golf Monthly.");
  assert.equal(line("lottie-woad"), "Played off +6.5 in 2023, says Golf Monthly.");
  assert.equal(line("fat-perez"), "Plays off 0.4, says Handicap Tracker.");
  assert.equal(line("the-duke"), "Plays off about 28, says Handicap Tracker.");
  assert.equal(line("josh-allen"), "Plays off 3.8, says the USGA.");
  assert.equal(line("kevin-hart"), "Plays off 36, says Handicap Tracker.");
  assert.equal(line("charles-leclerc"), "Plays off about 18, says Glenmuir.");
  assert.equal(line("steph-houghton"), "Played off 24 in 2025, says GolfMagic.");
  assert.equal(line("lebron-james"), "Plays off about 22, by their own word.");
  for (const text of [...PEOPLE.map(matchLine), NOT_CONNECTED]) {
    assert.ok(text.length <= 130, text);
    assert.doesNotMatch(text, /undefined|null|NaN|—|–/);
  }
});
