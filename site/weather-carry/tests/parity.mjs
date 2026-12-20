// Parity test: the weather carry page's JS (air.js, carry.js and the 004 model
// in ../ball-flight/flight.js) against the Python model in analysis/005-weather-carry.
//
//   node site/weather-carry/tests/parity.mjs
//
// Replays parity_fixture.json (written by analysis/005-weather-carry/export.py):
//   air vectors and per-case density, pressure, viscosity   1e-6 relative
//   standard, today and change carry                        0.01 yd
//   change percent                                          0.01 points
//   inputs Python rejects must throw here too
//   every <span data-num="key"> in ../index.html must read the fixture's published text
// Exit code 0 when everything passes, 1 otherwise.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createModel } from "../../ball-flight/flight.js";
import * as A from "../air.js";
import { clubTable } from "../carry.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "..", "..", "ball-flight", "data");
const json = {};
for (const n of ["model", "presets", "ideals", "windows", "camera"]) json[n] = JSON.parse(readFileSync(join(DATA, n + ".json"), "utf8"));
const model = createModel(json);
const fx = JSON.parse(readFileSync(join(HERE, "parity_fixture.json"), "utf8"));
const REL = fx.tolerances.air_rel;
const YD = fx.tolerances.carry_yd;

const stats = new Map();
const failures = [];
function check(cat, where, ok, msg, dev = 0) {
  if (!stats.has(cat)) stats.set(cat, { n: 0, fails: 0, maxDev: 0 });
  const s = stats.get(cat);
  s.n++;
  if (!ok) {
    s.fails++;
    failures.push(`[${cat}] ${where}: ${msg}`);
  } else if (dev > s.maxDev) s.maxDev = dev;
}
function rel(cat, where, got, want) {
  const dev = Math.abs(got - want) / Math.max(Math.abs(want), 1e-300);
  check(cat, where, Number.isFinite(got) && dev <= REL, `got ${got}, expected ${want}, relative ${dev}`, dev);
}
function abs(cat, where, got, want, tol) {
  const dev = Math.abs(got - want);
  check(cat, where, Number.isFinite(got) && dev <= tol, `got ${got}, expected ${want}, off ${dev} > ${tol}`, dev);
}

const FN = {
  saturation_vapor_pressure: A.saturationVaporPressure,
  viscosity: A.viscosity,
  density: A.density,
  standard_pressure: A.standardPressure,
  station_pressure_from_altimeter: A.stationPressureFromAltimeter,
};
for (const v of fx.air_vectors) rel("air vectors", `${v.fn}(${v.args.join(", ")})`, FN[v.fn](...v.args), v.value);

const jsCond = (c) => ({
  tempF: c.temp_f,
  elevFt: c.elev_ft,
  rh: c.rh === undefined ? A.STANDARD_RH : c.rh,
  stationPa: c.station_pa ?? null,
  altimeterInHg: c.altimeter_inhg ?? null,
});

// One table per (conditions, player, club_speeds), then each case reads its row.
const tables = new Map();
for (const c of fx.cases) {
  const key = JSON.stringify([c.conditions, c.player, c.club_speeds || null]);
  if (!tables.has(key)) tables.set(key, clubTable(model, c.player, jsCond(c.conditions), c.club_speeds || {}));
  const { air, rows } = tables.get(key);
  const where = `${c.player} ${c.club} ${JSON.stringify(c.conditions)}${c.club_speeds ? " speeds " + JSON.stringify(c.club_speeds) : ""}`;
  const e = c.expected;
  rel("density", where, air.density, e.density);
  rel("pressure", where, air.pressurePa, e.pressure_pa);
  rel("viscosity", where, air.viscosity, e.viscosity);
  const r = rows.find((x) => x.club === c.club);
  abs("standard carry", where, r.standard_yd, e.standard_yd, YD);
  abs("today carry", where, r.today_yd, e.today_yd, YD);
  abs("change", where, r.change_yd, e.change_yd, YD);
  abs("change pct", where, r.change_pct, e.change_pct, 0.01);
}

for (const b of fx.bad_conditions) {
  let threw = false;
  try {
    A.conditions(jsCond(b));
  } catch (err) {
    threw = err instanceof A.AirError;
  }
  check("bad inputs throw", JSON.stringify(b), threw, "did not throw AirError");
}

// Static numbers in the page.
// Drop HTML comments so commented-out spans are not checked. A scan, not a
// regex replace, so no partial comment opener survives.
function stripComments(src) {
  let out = "";
  let i = 0;
  for (;;) {
    const open = src.indexOf("<!--", i);
    if (open < 0) return out + src.slice(i);
    out += src.slice(i, open);
    const close = src.indexOf("-->", open + 4);
    if (close < 0) return out;
    i = close + 3;
  }
}
const html = stripComments(readFileSync(join(HERE, "..", "index.html"), "utf8"));
const spans = [...html.matchAll(/<span data-num="([^"]+)">([^<]*)<\/span>/g)];
for (const [, key, text] of spans) {
  const want = fx.published[key];
  check("page numbers", key, want !== undefined && want === text, `html "${text}", model "${want}"`);
}

const players = new Set(fx.cases.map((c) => c.player));
const clubs = new Set(fx.cases.map((c) => c.club));
const conds = new Set(fx.cases.map((c) => JSON.stringify(c.conditions)));
check("grid", "size", players.size >= 3 && clubs.size >= 12 && conds.size >= 6, `${players.size} x ${clubs.size} x ${conds.size}`);

let total = 0;
for (const [cat, s] of stats) {
  total += s.n;
  console.log(`${cat.padEnd(18)} ${String(s.n).padStart(6)} checks ${String(s.fails).padStart(4)} failed   max dev ${s.maxDev.toExponential(2)}`);
}
for (const f of failures.slice(0, 40)) console.log(f);
console.log(`${fx.cases.length} cases (${players.size} players x ${clubs.size} clubs x ${conds.size} conditions), ${spans.length} page numbers, ${total} checks, ${failures.length} failed`);
console.log(failures.length ? "PARITY FAILED" : "PARITY OK");
process.exit(failures.length ? 1 : 0);
