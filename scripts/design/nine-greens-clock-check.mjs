#!/usr/bin/env node
// The line that says when the next course comes, at every length its words can have: it keeps to one row, so the next games under it stay on a phone's first screen.
//
//   [FONTS_FROM=<folder>] node scripts/design/nine-greens-clock-check.mjs [--root <checkout>]
//
// It sets the page's clock through a day, since "3 h" fits where "23 h 56 min" may not. About 20 seconds. Exit 1 when something is wrong.
import { resolve } from "node:path";
import { flag, memoryOf, noon, openBrowser, roundOf } from "../../eval/nine-greens/page.mjs";

const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), site = await openBrowser(root), DAY = "20270106", digits = "333222333", faults = [];
const kept = memoryOf({ list: [{ d: DAY, m: "regular", s: [...digits].map(Number), h: 31 }], rounds: { [`${DAY}:regular`]: roundOf(digits, { rules: 3, shot: { id: null, ft: 18 } }) }, done: { [`${DAY}:regular`]: 24 } });
const TIMES = [[0, 4], [0, 52], [1, 16], [9, 33], [13, 36], [14, 52], [20, 36], [22, 16], [23, 16], [23, 55]], WIDTHS = [320, 360, 375, 390, 393, 430, 568, 820, 1440];
await Promise.all(TIMES.map(async ([h, min]) => {
  const at = noon(DAY, h) + min * 60000 - noon(DAY), v = await site.visitor({ day: DAY, kept, still: true, before: `{ const D = Date; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + ${at}); } static now() { return D.now() + ${at}; } }; }` });
  await v.open("");
  await v.until(["over"]);
  for (const width of WIDTHS) {
    await v.page.setViewport({ width, height: width === 393 ? 715 : 844, isMobile: true, hasTouch: true });
    const got = await v.page.evaluate(() => {
      const line = document.getElementById("daily"), b = line.querySelector("b"), box = line.getBoundingClientRect(), time = b.getBoundingClientRect();
      return { text: b.textContent, rows: Math.round(time.height / parseFloat(getComputedStyle(b).lineHeight)), high: box.height, whole: time.left >= box.left && time.right <= box.right && time.top >= box.top && time.bottom <= box.bottom, next: document.getElementById("onward").getBoundingClientRect().bottom };
    }), is = (what, ok) => { if (!ok) faults.push(`${width} px, "${got.text}", ${what}: ${JSON.stringify(got)}`); };
    is("the clock stands", /^New course in \d+ (h|min)/.test(got.text));
    is("one row", got.rows === 1 && got.high < 40 && got.whole);
    if (width === 393) is("the next games on the first screen", got.next <= 715);
  }
  await v.close();
}));
await site.close();
console.log(faults.length ? `${faults.length} wrong:\n  ${faults.join("\n  ")}` : `The clock line: one row at ${TIMES.length} times of day on ${WIDTHS.length} widths.`);
process.exit(faults.length ? 1 : 0);
