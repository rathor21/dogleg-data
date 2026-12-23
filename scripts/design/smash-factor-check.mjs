// Opens the smash factor tool and compares it with smash.js: every handicap for men and women, every club, the ends
// of both speeds and of the smash factor, both units, and each kind of old link.
//
//   node scripts/design/smash-factor-check.mjs
import { CLUBS, RUNGS, TOUR_SMASH, createSmash } from "../../site/smash-factor/smash.js";
import { fmt, signed } from "../../site/smash-factor/view.js";
import { check, flightModel, readJson } from "./open-page.mjs";

const model = flightModel();
const sm = createSmash(model, readJson("smash-factor/data/smash.json"));
const group = (h, g) => RUNGS[g][[2, 7, 12, g === "men" ? 17 : 30, 30].findIndex((top) => h <= top)];

// Runs in the page: sets the handicap, the club and the speeds, then reads the page in the same turn.
function sweep(list) {
  return list.map(({ h, club, cs, bs }) => {
    if (club) { const s = document.getElementById("club"); s.value = club; s.dispatchEvent(new Event("change")); }
    dd.type("hcp", h);
    dd.type("club-speed", cs);
    dd.type("ball-speed", bs);
    return { big: dd.text("#answer .tile"), facts: dd.facts(), text: dd.text("#answer"), you: [...document.querySelectorAll("#groups .is-on td")].map((t) => t.textContent), address: location.search,
      picture: [...document.querySelectorAll("#flight [data-tile]")].map((t) => [...t.querySelectorAll("text")].map((x) => x.textContent).join(" ")), faults: dd.faults() };
  });
}

await check("smash factor tool", async ({ open, problems, count }) => {
  // speeds in the page's unit
  async function run(width, g, list, metric = false) {
    const page = await open(`smash-factor/?g=${g}${metric ? "&m=1&ms=1" : ""}`, { width, height: width === 844 ? 390 : 900 });
    const seen = await page.evaluate(sweep, list);
    count(list.length);
    let club = "driver";
    seen.forEach((got, i) => {
      const { h, cs, bs } = list[i];
      club = list[i].club ?? club;
      const say = (what) => problems.push(`${width} wide, ${g}, handicap ${h}, ${club} ${cs} and ${bs}${metric ? " in m/s" : ""}: ${what}`);
      const [c, b] = metric ? [cs / 0.44704, bs / 0.44704] : [cs, bs];
      const mark = club === "driver" ? group(h, g).smash : TOUR_SMASH[club];
      const s = Math.min(1.6, Math.max(1, b / c));
      const mine = sm.shot(club, c, s).carry_yd, theirs = sm.shot(club, c, mark).carry_yd;
      const yd = (x) => (metric ? x * 0.9144 : x);
      if (got.big !== fmt(s, 3)) say(`the red tile shows ${got.big}, the model says ${fmt(s, 3)}`);
      if (got.facts[0] !== fmt(mark, 2)) say(`the average shows ${got.facts[0]}, TrackMan says ${mark}`);
      const gap = signed(yd(theirs - mine), 1).slice(1);
      if (/[1-9]/.test(gap) && got.facts[1] !== `+${gap}`) say(`the yards show ${got.facts[1]}, the model says ${gap}`);
      if (club === "driver" && mark !== RUNGS[g][0].smash && got.facts.at(-1) !== fmt(RUNGS[g][0].smash, 2)) say("the scratch average is missing");
      if (got.you[0] !== fmt(s, 3) || got.you[2] !== fmt(yd(mine), 0)) say(`the table says ${got.you}`);
      if (!got.picture.some((t) => t.startsWith(`${fmt(yd(mine), 0)} `) && t.includes("You"))) say(`the picture says ${got.picture}`);
      if ((s > 1.5) !== got.text.includes("above every published average")) say("the warning about a high reading is wrong");
      if (club !== "driver" && !got.text.includes("no amateur average")) say("no word about the missing amateur average");
      if (club === "driver" && h > (g === "men" ? 22 : 17) && !got.text.includes("prints no average for")) say("no word about the missing average");
      if (new URLSearchParams(got.address).get("h") !== String(h)) say(`the address is ${got.address}`);
      got.faults.forEach(say);
    });
    await page.close();
  }
  const all = Array.from({ length: 31 }, (_, h) => h);
  const ends = [[60, 60], [60, 96], [94, 133], [94, 135.4], [94, 141], [130, 130], [130, 208], [110.5, 160.3]];
  const drives = all.flatMap((h) => ends.filter((_, i) => i === 2 || i === h % 8).map(([cs, bs]) => ({ h, cs, bs })));
  const bag = CLUBS.flatMap((club) => [[72, 86], [60, 96], [130, 208]].map(([cs, bs], i) => ({ h: i * 15, club, cs, bs })));
  const metric = [[26.9, 27], [35.3, 49.6], [58, 92.7]].map(([cs, bs], i) => ({ h: i * 15, cs, bs }));
  await Promise.all([run(1440, "men", drives), run(1440, "women", drives), run(1440, "men", bag), ...[320, 390, 768, 844].flatMap((w) => [run(w, "women", [...metric, ...metric.map((m) => ({ ...m, club: "pw" }))], true), run(w, "men", [...bag.filter((_, i) => i % 4 === 0), ...ends.map(([cs, bs], i) => ({ h: 23 + i, club: "driver", cs, bs }))])])]);

  for (const [link, hcp, want] of [
    ["", undefined, { h: "15", big: "1.415" }], ["", 3, { h: "3", avg: "1.45", big: "1.415" }], ["?c=driver&cs=101&bs=143&h=10", 3, { h: "10", big: "1.416", avg: "1.45" }],
    ["?h=scratch&cs=110&bs=155", 20, { h: "0", big: "1.409", avg: "1.49" }], ["?h=bogey", undefined, { h: "20", avg: "1.43" }], ["?h=14.5", 3, { h: "15", avg: "1.44" }],
    ["?g=women&cs=79&bs=111&h=15&m=1&ms=1", 3, { h: "15", big: "1.405", avg: "1.41", speed: "35.3" }], ["?cs=100&sf=1.53", undefined, { big: "1.530", ball: "153" }], ["?c=7i&cs=80&bs=104&mon=camera", undefined, { big: "1.300", avg: "1.34", note: "Camera units" }],
    ["?c=putter&cs=900&bs=x", undefined, { big: "1.415" }],
  ]) {
    const p = await open(`smash-factor/${link}#ladder`, { hcp });
    const got = await p.evaluate(() => ({ h: new URLSearchParams(location.search).get("h"), big: dd.text("#answer .tile"), avg: dd.facts()[0], speed: document.querySelector("#club-speed input").value, ball: document.querySelector("#ball-speed input").value, note: document.getElementById("monitor-note").textContent, open: document.getElementById("cost").open }));
    count(1);
    for (const [k, v] of Object.entries(want)) if (!String(got[k]).startsWith(v)) problems.push(`link ${link || "with nothing set"}, handicap ${hcp}: ${k} is ${got[k]}, not ${v}`);
    if (!got.open) problems.push(`link ${link}#ladder: the fold is closed`);
    await p.close();
  }
});
