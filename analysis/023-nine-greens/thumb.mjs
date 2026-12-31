// How much room the thumb has, before and after, and the schemes that were tried. NOTES.md quotes results/thumb.csv.
//
//   node analysis/023-nine-greens/thumb.mjs            the four schemes on the first release's greens, then today's scheme on today's
//
// 28 putts of each length: the first putts of the regular nines. The view is 398 px tall, as on a 390 x 844 phone.
// Side and pace, in CSS px: start from the putt that goes in, solve(), and move the thumb sideways, or back and forth, until the ball stays out.
// The room is both ways together, the mean of the 28.
// Holed: the aim of that putt, the dot at the length plus the rise, and a thumb that lets go 2 px off, a normal error on each axis.
import { writeFileSync } from "node:fs";
import { FT, LENGTHS, RULES, dotSpeed, holeRules } from "../../site/nine-greens/greens.js";
import { pullAim } from "../../site/nine-greens/pull.js";
import { VIEW_H, allNines, facts, hit, mean, nine, normal, seed, thumbFor } from "./sim.mjs";

const SHOWN = [4, 8, 14, 25, 35], WOBBLE = 2, TRIES = 60, STEP = 0.1, FAR = 90;
const farthest = (L) => 2.8 * L + 1, tooShort = (right, back) => back <= 5 || Math.hypot(right, back) < 10;
const [FIRST, TODAY] = RULES;

const SCHEMES = {
  "The first release: a pull of 22% of the view, the line turns 0.6 of it": pullAim,
  "Longer pull, and a slower turn on a longer putt": ({ right, back, height, L }) => (tooShort(right, back) ? null
    : { a: -Math.atan2(right, back) * Math.min(0.6, 1.2 / L), m: Math.min(farthest(L), Math.hypot(right, back) / (height * 0.3) * L) }),
  "Longer pull, and sideways moves the line at the cup whatever the pull": ({ right, back, height, L }) => (tooShort(right, back) ? null
    : { a: -Math.atan(right * 0.0019 * (L + 1) / L), m: Math.min(farthest(L), back / (height * 0.3) * L) }),
  "Row 2: sideways moves the line at the cup, less as the pull gets longer": (v) => pullAim({ ...v, rules: TODAY }),
};

/** How far one way the thumb can go from the middle of the putt before it stays out. */
function room(goes, dx, dy) {
  let d = 0;
  while (d < FAR && goes(dx * (d + STEP), dy * (d + STEP))) d += STEP;
  return d;
}

function measure(h, { ball, hole: cup }, f, pull, rules) {
  const v = { height: VIEW_H, L: f.L, rules }, speed = Math.hypot(...f.best);
  const best = { a: Math.atan2(f.best[1], f.best[0]) - f.line, m: (speed / dotSpeed(0, rules.stimp)) ** 2 * FT - FT };
  best.a = Math.atan2(Math.sin(best.a), Math.cos(best.a));
  const at = thumbFor(best, v, pull), goes = (x, y) => { const p = pull({ ...v, right: at.right + x, back: at.back + y }); return p !== null && hit(h, ball, cup, rules, f.line, p).holed; };
  const read = thumbFor({ a: best.a, m: Math.max(1, f.like) * FT }, v, pull);
  let holed = 0;
  for (let n = 0; n < TRIES; n++) {
    const p = pull({ ...v, right: read.right + WOBBLE * normal(), back: read.back + WOBBLE * normal() });
    holed += p !== null && hit(h, ball, cup, rules, f.line, p).holed;
  }
  return { side: room(goes, 1, 0) + room(goes, -1, 0), pace: room(goes, 0, 1) + room(goes, 0, -1), holed: 100 * holed / TRIES, back: at.back, right: Math.abs(at.right) };
}

async function table(name, pull, row) {
  const rows = new Map(SHOWN.map((ft) => [ft, []]));
  seed(3);
  for (const nineName of allNines()) for (const [k, h] of (await nine(nineName)).holes.entries()) {
    const ft = LENGTHS.regular[k], spot = h.putts.regular, rules = { ...holeRules(row, "regular", ft), key: pull === pullAim ? row.key : 2 };
    rows.get(ft)?.push(measure(h, spot, facts(h, spot.ball, spot.hole, rules), pull, rules));
  }
  console.log(`\n${name}\n   ft  side px  pace px  holed of 100  pull back, most  sideways, most`);
  return [...rows].map(([ft, all]) => {
    const of = (key) => all.map((r) => r[key]), out = [ft, mean(of("side")).toFixed(1), mean(of("pace")).toFixed(1), mean(of("holed")).toFixed(0), Math.max(...of("back")).toFixed(0), Math.max(...of("right")).toFixed(0)];
    console.log(out.map((v, i) => String(v).padStart([5, 9, 9, 14, 17, 16][i])).join(""));
    return [name.split(":")[0].replaceAll(",", ""), row.stimp.regular, ...out];
  });
}

const out = [];
for (const [name, pull] of Object.entries(SCHEMES)) out.push(...(await table(name, pull, FIRST)));
out.push(...(await table("Today: row 2 on its own greens", pullAim, TODAY)));
writeFileSync(new URL("results/thumb.csv", import.meta.url), `${[["scheme", "stimp", "ft", "side_px", "pace_px", "holed_pct", "most_back_px", "most_side_px"], ...out].map((r) => r.join(",")).join("\n")}\n`);
