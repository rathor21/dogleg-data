// Parity test: site/club-gapping/gapping.js (on site/ball-flight/flight.js) against
// analysis/006-club-gapping/gapping.py.
//
//   node site/club-gapping/tests/parity.mjs
//
// Replays tests/parity_fixture.json (written by analysis/006-club-gapping/export.py):
//   driver_speed   mph within 1e-9, basis equal
//   bag_table      club order equal, club speed within 1e-9 mph, carry and gap within 0.01 yd,
//                  flag equal, null gap on the last club
// Also checks that bad inputs throw, and that referenceCarry matches the bands.
// Exit code 0 when everything passes, 1 otherwise.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createModel, ValueError } from "../../ball-flight/flight.js";
import { createGapping } from "../gapping.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const LAB_DATA = join(HERE, "..", "..", "ball-flight", "data");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));

const json = {};
for (const n of ["model", "presets", "ideals", "windows", "camera"]) json[n] = readJson(join(LAB_DATA, n + ".json"));
const gap = createGapping(createModel(json), readJson(join(HERE, "..", "data", "gapping.json")));
const fx = readJson(join(HERE, "parity_fixture.json"));

const failures = [];
let checks = 0;
let maxCarry = 0;
let maxSpeed = 0;

function near(where, got, want, tol, track) {
  checks++;
  const dev = Math.abs(got - want);
  if (!(dev <= tol)) failures.push(`${where}: got ${got}, expected ${want}, deviation ${dev} > ${tol}`);
  return dev;
}
function same(where, got, want) {
  checks++;
  if (got !== want) failures.push(`${where}: got ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
}

for (const s of fx.driver_speed) {
  const where = `driver_speed(${s.handicap}, ${s.golfer})`;
  const d = gap.driverSpeed(s.handicap, s.golfer);
  maxSpeed = Math.max(maxSpeed, near(where + ".mph", d.mph, s.mph, 1e-9));
  same(where + ".basis", d.basis, s.basis);
}

for (const t of fx.bag_table) {
  const where = `bag_table(${t.driver_mph}, ${t.clubs ? t.clubs.join(",") : "all"}, ${t.target_gap_yd})`;
  const rows = gap.bagTable(t.driver_mph, t.clubs, t.target_gap_yd);
  same(where + " clubs", rows.map((r) => r.club).join(","), t.rows.map((r) => r.club).join(","));
  t.rows.forEach((want, i) => {
    const got = rows[i];
    if (!got) return;
    const w = `${where} ${want.club}`;
    maxSpeed = Math.max(maxSpeed, near(w + " club_speed", got.clubSpeedMph, want.club_speed_mph, 1e-9));
    maxCarry = Math.max(maxCarry, near(w + " carry", got.carryYd, want.carry_yd, 0.01));
    if (want.gap_yd === null) same(w + " gap", got.gapYd, null);
    else maxCarry = Math.max(maxCarry, near(w + " gap", got.gapYd, want.gap_yd, 0.01));
    same(w + " flag", got.flag, want.flag);
  });
}

for (const c of fx.carry_by_handicap) {
  const where = `carry_by_handicap(${c.club}, ${c.handicap}, ${c.golfer})`;
  const g = gap.carryByHandicap(c.club, c.handicap, c.golfer);
  if (c.result === null || g === null) {
    same(where, g, c.result);
    continue;
  }
  near(where + ".yd", g.yd, c.result.yd, 1e-9);
  same(where + ".basis", g.basis, c.result.basis);
  same(where + ".source", g.sourceId, c.result.source_id);
}

const bad = [
  () => gap.carryByHandicap("7i", 31, "men"),
  () => gap.carryByHandicap("gw", 10, "men"),
  () => gap.driverSpeed(-1, "men"),
  () => gap.driverSpeed(31, "men"),
  () => gap.driverSpeed(NaN, "men"),
  () => gap.driverSpeed(10, "juniors"),
  () => gap.bagTable(59.9),
  () => gap.bagTable(125.1),
  () => gap.bagTable(94, null, 7.9),
  () => gap.bagTable(94, null, 15.1),
  () => gap.bagTable(94, ["7i", "gw"]),
  () => gap.bagTable(94, ["7i", "7i"]),
  () => gap.bagTable(94, []),
];
bad.forEach((fn, i) => {
  checks++;
  try {
    fn();
    failures.push(`bad input ${i}: did not throw`);
  } catch (e) {
    if (!(e instanceof ValueError)) failures.push(`bad input ${i}: threw ${e && e.name}, expected ValueError`);
  }
});

const S = {
  "7i|men": [[0, 178], [5, 164], [10, 161], [15, 154], [20, 146], [25, 132]],
  "7i|women": [[0, 149], [5, 138], [10, 126], [15, 119], [20, 107], [25, 103], [30, 98]],
  "pw|men": [[0, 141], [5, 126], [10, 127], [15, 121], [20, 108], [25, 90]],
};
for (const [key, bands] of Object.entries(S)) {
  const [club, golfer] = key.split("|");
  for (const [b, yd] of bands) {
    const r = gap.referenceCarry(club, b, golfer);
    same(`reference ${key} ${b}`, r && `${r.band}:${r.yd}`, `${b}:${yd}`);
  }
}
same("reference 7i men 7", gap.referenceCarry("7i", 7, "men").band, 5);
same("reference 7i men 8", gap.referenceCarry("7i", 8, "men").band, 10);
same("reference 7i men 30", gap.referenceCarry("7i", 30, "men").band, 25);
same("reference pw women", gap.referenceCarry("pw", 4, "women"), null);
same("reference 5i men", gap.referenceCarry("5i", 10, "men"), null);

console.log(`club-gapping parity: ${checks} checks, ${failures.length} failures; max carry/gap deviation ${maxCarry.toExponential(2)} yd, max speed deviation ${maxSpeed.toExponential(2)} mph`);
if (failures.length) {
  for (const f of failures.slice(0, 40)) console.log("  " + f);
  process.exit(1);
}
