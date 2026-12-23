// Opens the tee height tool and compares it with tee.js: every handicap, the ends of the club speed, both tees, the
// attack angle, the strike and the face height, all four data sets, both units, and each kind of old link.
//
//   node scripts/design/tee-height-check.mjs
import { RUNGS } from "../../site/smash-factor/smash.js";
import { SETS, createTee } from "../../site/tee-height/tee.js";
import { fmt, signed } from "../../site/tee-height/view.js";
import { check, flightModel, readJson } from "./open-page.mjs";

const tee = createTee(flightModel(), readJson("tee-height/data/tee.json"));
const average = (h, g) => (h === 15 && g === "men" ? 95 : RUNGS[g][[2, 7, 12, g === "men" ? 17 : 30, 30].findIndex((top) => h <= top)].club_speed_mph);

// Runs in the page.
function sweep(list) {
  const type = (id, v) => { const i = document.getElementById(id); if (i.value === String(v)) return; i.value = v; i.dispatchEvent(new Event("input")); };
  return list.map(({ cs, u, t, a, sh, set, fh }) => {
    dd.type("speed", cs);
    dd.type("usual", u);
    dd.type("next", t);
    type("attack", a);
    type("strike", sh);
    if (fh) type("face", fh);
    if (set) { const s = document.getElementById("set"); s.value = set; s.dispatchEvent(new Event("change")); }
    return { big: dd.text("#answer .tile"), facts: dd.facts(), text: dd.text("#answer").replaceAll("\u00a0", " "), causes: [...document.querySelectorAll("#levers-table td")].map((x) => x.textContent), inch: dd.text("#check-facts b"), thumb: dd.text("#thumb-value").replaceAll("\u00a0", " "),
      picture: [...document.querySelectorAll("#tee-picture .digits")].map((x) => x.textContent.replaceAll("\u00a0", " ")), address: location.search, faults: dd.faults() };
  });
}

await check("tee height tool", async ({ open, problems, count }) => {
  async function run(width, list, metric = false) {
    const page = await open(`tee-height/${metric ? "?mm=1&m=1" : ""}`, { width, height: width === 844 ? 390 : 900 });
    const seen = await page.evaluate(sweep, list);
    count(list.length);
    let set = "men_p1_all", fh = 53;
    seen.forEach((got, i) => {
      const s = list[i];
      set = s.set ?? set;
      fh = s.fh ?? fh;
      const say = (what) => problems.push(`${width} wide, ${JSON.stringify({ ...s, set })}${metric ? " in mm" : ""}: ${what}`);
      const inches = (v) => (metric ? Math.min(2.5, Math.max(0.25, v / 25.4)) : v), yd = (v) => (metric ? v * 0.9144 : v);
      const [u, t] = [inches(s.u), inches(s.t)];
      const opts = { attack: s.a === "" ? null : s.a, strikeUp: s.sh === "" ? 0 : s.sh, set };
      const usual = tee.teeShot(s.cs, u, u, opts).carry_yd;
      let c = null;
      try { c = tee.compare(s.cs, u, t, opts); } catch { /* outside the model */ }
      const outside = [u, t].some((v) => v < 0.6 || v > 1.669);
      const big = s.u === s.t ? fmt(yd(usual), 0) : c ? signed(yd(c.carry_change_yd), 1) : "No data";
      if (got.big !== big) say(`the red tile shows ${got.big}, the model says ${big}`);
      if (s.u !== s.t && c) {
        if (got.facts[0] !== fmt(yd(usual), 0) || got.facts[1] !== fmt(yd(c.new.carry_yd), 0)) say(`the white tiles show ${got.facts}`);
        if (got.facts[2] !== `${fmt(Math.abs(SETS[set].strike_mm_per_in * (t - u)), 1)} mm`) say(`the strike shows ${got.facts[2]}`);
        const want = [c.strike_part_yd, c.attack_part_yd, c.interaction_yd, c.carry_change_yd].map((v) => signed(yd(v), 1));
        if (got.causes.join() !== want.join()) say(`the causes show ${got.causes}, the model says ${want}`);
      } else if (got.causes.length) say("the table of causes is still there");
      if (outside !== got.text.includes("outside the heights")) say("the warning about untested heights is wrong");
      if (!got.text.includes("estimate")) say("no word about the estimate");
      let inch = "No data";
      try { inch = fmt(yd(tee.modeledCarryPerInch(s.cs, u, opts)), 1); } catch { /* outside the model */ }
      if (got.inch !== inch) say(`the yards per inch show ${got.inch}, the model says ${inch}`);
      if (!got.thumb.startsWith(metric ? fmt(fh - 0.84 * 25.4, 0) : fmt(fh / 25.4 - 0.84, 2).replace(/0$/, ""))) say(`the rule of thumb shows ${got.thumb}`);
      if (!got.picture.some((p) => p.startsWith(metric ? `${s.t} ` : String(s.t)))) say(`the picture says ${got.picture}`);
      got.faults.forEach(say);
    });
    await page.close();
  }
  const heights = [0.25, 0.6, 0.8, 1.3, 1.65, 1.7, 2.5];
  const pairs = heights.flatMap((u) => heights.map((t) => ({ cs: 95, u, t, a: "", sh: "" })));
  const ends = [[60, -5, -10], [60, 6, 10], [130, -5, 10], [130, 6, -10], [94.5, 0, 0]].flatMap(([cs, a, sh], i) => [[0.25, 2.5], [2.5, 0.25], [1.3, 1.3], [1, 1.35]].map(([u, t], j) => ({ cs, a, sh, u, t, set: Object.keys(SETS)[(i + j) % 4], fh: [40, 71.12, 50.8, 53][j] })));
  const metric = [[7, 63], [63, 7], [33, 33], [30, 23]].map(([u, t]) => ({ cs: 100, u, t, a: "", sh: "" }));
  await Promise.all([run(1440, [...pairs, ...ends]), ...[320, 390, 768, 844].flatMap((w) => [run(w, [...pairs.filter((_, i) => i % 3 === 0), ...ends]), run(w, metric, true)])]);

  const page = await open("tee-height/?u=1.3");
  for (const group of ["men", "women"]) {
    const got = await page.evaluate((g) => {
      document.querySelector(`#group [data-v="${g}"]`).click();
      return Array.from({ length: 31 }, (_, h) => { dd.type("hcp", h); return { speed: Number(document.querySelector("#speed input").value), big: dd.text("#answer .tile"), faults: dd.faults() }; });
    }, group);
    count(31);
    got.forEach(({ speed, big, faults }, h) => {
      const want = fmt(tee.teeShot(average(h, group), 1.3, 1.3).carry_yd, 0);
      if (speed !== average(h, group) || big !== want) problems.push(`${group}, handicap ${h}: ${speed} mph and ${big} yards, not ${average(h, group)} and ${want}`);
      faults.forEach((f) => problems.push(`${group}, handicap ${h}: ${f}`));
    });
  }
  await page.close();

  for (const [link, hcp, want] of [
    ["", undefined, { big: "+1.1", speed: "95", usual: "1.3", next: "1.6" }], ["", 3, { speed: "101", next: "1.6" }], ["?utm_source=x", undefined, { big: "+1.1" }], ["?cs=95", undefined, { big: "216", next: "1.3" }], ["?fh=53", undefined, { big: "216" }], ["?t=0.8", undefined, { big: "\u22122.3", speed: "95" }], ["?cs=95&u=1.3&t=1.8", 3, { big: "+1.7", speed: "95" }],
    ["?cs=100&u=1.2&t=0.9&mm=1&m=1", undefined, { usual: "30", next: "23" }], ["?cs=110&u=1.5&t=1.0&a=3&sh=-3", undefined, { attack: "3", strike: "-3", next: "1.0" }], ["?fh=50.8&set=women_p2", undefined, { face: "50.8", set: "women_p2" }], ["?cs=999&u=x&set=no", undefined, { big: "216" }],
  ]) {
    const p = await open(`tee-height/${link}#thumb`, { hcp });
    const got = await p.evaluate(() => ({ big: dd.text("#answer .tile"), open: document.getElementById("thumb").open, set: document.getElementById("set").value, ...Object.fromEntries(["speed", "usual", "next"].map((id) => [id, document.querySelector(`#${id} input`).value])), ...Object.fromEntries(["attack", "strike", "face"].map((id) => [id, document.getElementById(id).value])) }));
    count(1);
    for (const [k, v] of Object.entries(want)) if (got[k] !== v) problems.push(`link ${link || "with nothing set"}, handicap ${hcp}: ${k} is ${got[k]}, not ${v}`);
    if (!got.open) problems.push(`link ${link}#thumb: the fold is closed`);
    // Set back to the usual tee and reloaded, the page stays there.
    if (!link && !hcp) {
      await p.evaluate(() => dd.type("next", 1.3));
      await p.reload({ waitUntil: "networkidle0" });
      const again = await p.evaluate(() => dd.text("#answer .tile"));
      if (again !== "216") problems.push(`equal tees did not survive a reload: ${again}`);
    }
    await p.close();
  }
});
