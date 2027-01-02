// Takes the picture of the game that stands at the top of the home page, and works out the putt that rolls across it.
//
//   node scripts/design/game-still.mjs --out <file.webp> [--day 20270104] [--hole 4] [--size 720x600] [--ball .59]
//
// It opens the real game on that day and hole, with every tile and button off and a lens wide enough to leave grass under the ball
// for the Play button. The ball, the flag and the survey lines are left out, because the page draws its own ball and flag over it.
// It prints the keyframes of the ball in percent of the picture, and the same path for the dotted line: the game's own roll, to the
// drop. They go in site/assets/css/games.css and in the .scene of the home and tools pages. The game's files are not changed. The browser gets altered copies of four of them.
import { mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { behindBall, onGround } from "../../site/nine-greens/camera.js";
import { flag, memoryOf, model, openBrowser, roundOf, sleep } from "../../eval/nine-greens/page.mjs";

const ROOT = new URL("../..", import.meta.url).pathname, GAME = join(ROOT, "site/nine-greens"), TEMP = mkdtempSync(join(tmpdir(), "still-"));
const out = flag("out"), day = flag("day", "20270104"), k = +flag("hole", 4) - 1, [W, H] = flag("size", "720x600").split("x").map(Number), ballAt = +flag("ball", 0.59);
if (!out) throw new Error("name a picture with --out");
const LENS = 0.7, FAR = 0.339; // pixels per meter at one meter, in heights of the picture, and where the ball sits under the middle for each of them
const middle = ballAt - LENS * FAR, tilt = (2 * middle - 1).toFixed(4);

/** A copy of one of the game's files with words swapped. Each must be there once or more. */
function altered(name, ...swaps) {
  let text = readFileSync(join(GAME, name), "utf8");
  for (const [from, to] of swaps) {
    if (!text.includes(from)) throw new Error(`${name} no longer holds ${from}`);
    text = text.replaceAll(from, to);
  }
  const file = join(TEMP, name.replaceAll("/", "-"));
  writeFileSync(file, text);
  return { [`/nine-greens/${name}`]: file };
}
const page = altered("index.html", ['"integrity"', '"ignored"']);
const extra = {
  ...page, "/nine-greens/": page["/nine-greens/index.html"],
  ...altered("camera.js", ["Math.min(H * 1.18, W * 1.55)", `H * ${LENS}`], ["H * 0.52", `H * ${middle}`]),
  ...altered("gl/shaders.js", ["- .04 * q", `- (${tilt}) * q`], ["(vN.y + .04)", `(vN.y + (${tilt}))`], ["opt.w * putt", "0. * putt"], [".72 * ss(ball.w", "0. * ss(ball.w"], [".6 * wind.w", "0. * wind.w"], ["float touch = ", "float touch = 0. * "]),
  ...altered("gl/view3d.js", ["function drawFlag(q) {", "function drawFlag(q) { return;"], ["function drawBall(inside) {", "function drawBall(inside) { return;"]),
};

const m = await model(ROOT), { G } = m, rules = m.rulesFor(day), { h, ball, cup, ft } = (await m.deal(day, "regular")).holes[k];
const site = await openBrowser(ROOT, { extra });
const v = await site.visitor({ size: [W, H, true], day, still: true, kept: memoryOf({ colors: false, grid: false, rounds: k ? { [`${day}:regular`]: roundOf("2".repeat(k), { rules: rules.key }) } : {} }) });
await v.open("?view=3d&q=4&fps=1");
await v.page.addStyleTag({ content: "#play { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; z-index: 99; border-radius: 0 !important } #play > :not(#land) { display: none !important } #play > #land { width: 100% !important; height: 100% !important }" });
await v.page.evaluate(() => dispatchEvent(new Event("resize")));
await sleep(2500);
writeFileSync(out, await v.page.screenshot({ type: "webp", quality: 78 }));
await site.close();

const cam = behindBall(h, ball, cup, W, H), wider = H * LENS / cam.k;
/** Where a spot on the green is in this picture, and how far away: the game's own camera, through the lens above. */
const spot = (x, y) => { const [sx, sy, q] = onGround(cam, x, y); return [W / 2 + (sx - W / 2) * wider, H * middle + (sy - H * 0.52) * wider, q]; };
const near = spot(...ball)[2];
const launch = G.solve(h, ball, cup, rules.stimp.regular), { path, holed } = G.roll(h, ball, launch, cup, rules.stimp.regular), secs = path.at(-1)[0];
if (!holed) throw new Error("the putt does not drop");
const pct = (x) => `${x.toFixed(2)}%`, STOPS = 14;
console.log(`${out}: ${Math.round(statSync(out).size / 1024)} KB, ${h.course} hole ${h.number}, ${ft} ft, ${secs.toFixed(2)} s`);
const stops = Array.from({ length: STOPS + 1 }, (_, n) => {
  const [, x, y] = path[Math.round((path.length - 1) * n / STOPS)], [sx, sy, q] = spot(x, y);
  return [100 * sx / W, 100 * sy / H, near / q];
});
stops.forEach(([x, y, s], n) => console.log(`  ${pct(100 * n / STOPS)} { left: ${pct(x)}; top: ${pct(y)}; scale: ${s.toFixed(3)}; }`));
console.log(`M${stops.map(([x, y]) => `${x.toFixed(2)} ${(y * H / W).toFixed(2)}`).join("L")}`);
