// Opens the swing speed tool and compares it with speed.js: every handicap, every speed with the smallest, default
// and largest gain, both units, both kinds of speed, the ends of the smash factor, and each kind of old link.
//
//   node scripts/design/swing-speed-check.mjs
import { RUNGS } from "../../site/smash-factor/smash.js";
import { answer, ballRange, stateFromUrl } from "../../site/swing-speed/speed.js";
import { check } from "./open-page.mjs";

const speeds = (g) => RUNGS[g].map((r) => r.club_speed_mph);
// TrackMan's groups are scratch, 5, 10, 14.5 and bogey for men, and scratch, 5, 10 and 15 for women.
const nearest = (h, g) => speeds(g)[[2, 7, 12, 17, 30].findIndex((top) => h <= top)] ?? speeds(g).at(-1);

// Runs in the page.
function sweep(list) {
  return list.map(({ speed, gain, smash }) => {
    if (smash) dd.type("smash", smash);
    dd.type("gain", gain);
    dd.type("speed", speed);
    const row = (i) => [...document.querySelectorAll(`#strip-table tbody tr:nth-child(${i}) td`)].map((t) => t.textContent);
    return { big: dd.text("#answer .tile"), facts: dd.facts(), now: row(1), after: row(2), you: document.querySelectorAll("#ladder-table .is-on").length, address: location.search, picture: [...document.querySelectorAll("#flight .digits")].map((t) => t.textContent), faults: dd.faults() };
  });
}

await check("swing speed tool", async ({ open, problems, count }) => {
  async function run(width, kind, units, smashes = [1.44]) {
    const list = smashes.flatMap((smash) => {
      const [lo, hi] = kind === "club" ? [75, 125] : ballRange(smash);
      const all = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((v) => width === 1440 || v % 7 === 0 || v === lo || v === hi);
      return all.flatMap((speed) => [1, 5, 15].map((gain) => ({ speed, gain, smash })));
    });
    const page = await open(`swing-speed/?k=${kind}&u=${units}&v=${kind === "club" ? 94 : 135}&s=${smashes[0].toFixed(2)}`, { width, height: width === 844 ? 390 : 900 });
    const seen = await page.evaluate(sweep, list);
    count(list.length);
    seen.forEach((got, i) => {
      const { speed, gain, smash } = list[i];
      const a = answer(speed, gain, smash, kind, units);
      const say = (what) => problems.push(`${width} wide, ${kind} ${speed} plus ${gain} at ${smash} in ${units}: ${what}`);
      if (got.big !== `+${a.total_gain}`) say(`the red tile shows ${got.big}, the model says +${a.total_gain}`);
      if (got.facts.join() !== [a.strokes_round, `+${a.carry_gain}`, a.per_mph_total].join()) say(`the white tiles show ${got.facts}`);
      if (got.now.join() !== [a.club_now, a.ball_now, a.carry_now, a.total_now].join()) say(`the table says ${got.now} now`);
      if (got.after.join() !== [a.club_after, a.ball_after, a.carry_after, a.total_after].join()) say(`the table says ${got.after} after`);
      if (got.picture.join() !== `${a.total_now} ${units},${a.total_after} ${units}`) say(`the picture says ${got.picture}`);
      if (got.you !== 2) say("the reader's two rows are missing from the list of speeds");
      const st = stateFromUrl(got.address);
      if (st.speed !== speed || st.gain !== gain || st.smash !== smash || st.kind !== kind || st.units !== units) say(`the address is ${got.address}`);
      got.faults.forEach(say);
    });
    await page.close();
  }
  await Promise.all([run(1440, "club", "yd"), run(1440, "ball", "m", [1.3, 1.44, 1.52]), ...[320, 390, 768, 844].flatMap((w) => [run(w, "club", "m"), run(w, "ball", "yd")])]);

  // Each handicap opens at its group's average and moves the speed there.
  const page = await open("swing-speed/");
  for (const group of ["men", "women"]) {
    const got = await page.evaluate((g) => {
      document.querySelector(`#group [data-v="${g}"]`).click();
      return Array.from({ length: 31 }, (_, h) => { dd.type("hcp", h); return { speed: Number(new URLSearchParams(location.search).get("v")), faults: dd.faults() }; });
    }, group);
    count(31);
    got.forEach(({ speed, faults }, h) => {
      if (speed !== nearest(h, group)) problems.push(`${group}, handicap ${h}: the speed is ${speed}, the average is ${nearest(h, group)}`);
      faults.forEach((f) => problems.push(`${group}, handicap ${h}: ${f}`));
    });
  }
  await page.close();

  for (const [link, hcp, want] of [
    ["", undefined, "?k=club&v=94&g=5&s=1.44&u=yd"], ["", 3, "?k=club&v=101&g=5&s=1.44&u=yd"], ["?g=2", undefined, "?k=club&v=94&g=2&s=1.44&u=yd"],
    ["?k=ball&v=133", 3, "?k=ball&v=133&g=5&s=1.44&u=yd"], ["?v=112&g=15&s=1.50&u=m", 3, "?k=club&v=112&g=15&s=1.50&u=m"], ["?v=abc&g=99&u=ft", undefined, "?k=club&v=94&g=5&s=1.44&u=yd"],
  ]) {
    const p = await open(`swing-speed/${link}#thumb`, { hcp });
    const got = await p.evaluate(() => [location.search, document.getElementById("thumb").open]);
    count(1);
    if (got[0] !== want || !got[1]) problems.push(`link ${link || "with nothing set"}, handicap ${hcp}: opens as ${got}, not ${want}`);
    await p.close();
  }
});
