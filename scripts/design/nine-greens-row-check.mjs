#!/usr/bin/env node
// The row of games beside the question on a laptop: no game may lie over the question, for a new player, in the tutorial and after it.
//
//   node scripts/design/nine-greens-row-check.mjs [--root <checkout>]
//
// Half a minute. Exit 1 when something is wrong. Nothing goes out.
import { resolve } from "node:path";
import { flag, memoryOf, openBrowser } from "../../eval/nine-greens/page.mjs";

const site = await openBrowser(resolve(flag("root", new URL("../..", import.meta.url).pathname))), faults = [];
const WHO = [["a new player", false, ""], ["the tutorial", false, "?m=practice"], ["a player who knows it", true, ""]];
const jobs = [[861, 800], [1024, 768], [1140, 800], [1180, 820], [1280, 720], [1366, 768], [1440, 900], [1600, 900], [1920, 1080]].flatMap((size) => WHO.map((who) => [size, ...who]));
await Promise.all([0, 1, 2].map(async () => {
  while (jobs.length) {
    const [size, who, practiced, query] = jobs.shift(), v = await site.visitor({ size: [...size, false], day: "20270106", kept: memoryOf({ practiced }), service: () => null });
    await v.open(query);
    const { gap, wide } = await v.page.evaluate(async () => {
      await document.fonts.ready;
      const words = document.createRange();
      words.selectNodeContents(document.getElementById("question"));
      return { gap: document.querySelector("#modes button").getBoundingClientRect().left - words.getBoundingClientRect().right, wide: document.documentElement.scrollWidth - innerWidth };
    });
    if (gap < 0 || wide > 0) faults.push(`${size.join("x")}, ${who}: ${gap < 0 ? `${Math.round(-gap)} px over the question` : `${wide} px too wide`}`);
    await v.close();
  }
}));
await site.close();
console.log(faults.length ? `${faults.length} wrong:\n  ${faults.join("\n  ")}` : "The row of games keeps clear of the question.");
process.exit(faults.length ? 1 : 0);
