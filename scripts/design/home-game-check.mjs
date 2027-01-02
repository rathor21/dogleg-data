// The way into the game, on the home, games and tools pages, as four readers find it: a new one, one on a streak, one whose nine
// is in, and one who has done it all. docs/design/game-rules.md has the rules.
//
//   node scripts/design/home-game-check.mjs [--out <folder for pictures>]
//
// It counts the words on a phone's first screen, looks for the big button with no scroll on small phones, wants a Play label on the
// picture, reads the four cards and where each says it stands, and looks for words that do not fit. Half a minute.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { NAMES, nameOf } from "../../site/assets/js/marquee.js";
import { cards, nextGame, standing } from "../../site/assets/js/today.js";
import { PEOPLE } from "../../site/nine-greens/people.js";
import { flag, memoryOf, roundOf } from "../../eval/nine-greens/page.mjs";
import { openSite } from "./page-check.mjs";

const MOST = 40, SENTENCE = 12, CARD = 5; // words: on the first screen, in a sentence, and under a card's name
const SIZES = [[390, 844], [390, 664], [360, 640], [320, 568], [820, 1180], [844, 390], [1440, 900]], MUST_SHOW = ["390x844", "390x664", "360x640", "844x390", "1440x900"];
const LONG = "20270105", SATURDAY = "20270109"; // TPC Scottsdale Stadium, the longest name. And nine courses at once
const BANNED = /\bstimp|\baverage|\bestimate|\bpercentile|\bexpected|\bmodel|\bsurvey/i;

const days = (last, n) => Array.from({ length: n }, (_, i) => String(+last - i)).reverse(), nine = (d, digits = "221221221", h = 12) => ({ d, m: "regular", s: [...digits].map(Number), h });
const READERS = (day) => {
  const before = days(String(+day - 1), 4).map((d) => nine(d)), famous = { d: day, m: "famous", s: [2], h: null }, major = { d: day, m: "major", s: [..."222122212"].map(Number), h: 9 };
  return {
    new: { kept: null, button: "Play now", states: "play play locked play" },
    streak: { kept: memoryOf({ list: before }), button: "Play today's nine", stand: /^4 days in a row\. Make it 5\.$/, states: "play play locked play" },
    "mid-round": { kept: memoryOf({ rounds: { [`${day}:regular`]: roundOf("212", { rules: 3 }) } }), button: "Finish your nine", states: "play play locked play" },
    finished: { kept: memoryOf({ list: [...before, nine(day)] }), button: "Play the famous putt", stand: /^12 Your handicap today 5$/, states: "done play play play" },
    everything: { kept: memoryOf({ list: [...before, nine(day, "111121111", -3), famous, major], sudden: 7 }), button: "Play Sudden Death", stand: /^\+3 Your handicap today 5$/, states: "done done done play" },
  };
};

/** Runs in the page. */
function look() {
  const shown = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }), box = (e) => e.getBoundingClientRect(), text = (e) => e.innerText.replace(/\s+/g, " ").trim();
  const fits = (e) => e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 12, main = document.getElementById("main"), blocks = new Map(), walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const el = walk.currentNode.parentElement, words = walk.currentNode.textContent.trim();
    if (!words || !shown(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(walk.currentNode);
    const at = el.closest("h1, h2, h3, p, li, dt, dd, a, .stand") ?? el, r = range.getBoundingClientRect();
    blocks.set(at, { words: `${blocks.get(at)?.words ?? ""} ${words}`.trim(), first: blocks.get(at)?.first || r.top < innerHeight, game: Boolean(at.closest(".marquee, .games, .pick, .week, #courses")) });
  }
  const scene = main.querySelector(".scene"), go = main.querySelector(".go-big"), label = scene?.querySelector(".btn"), stand = main.querySelector(".stand");
  const over = (a, b) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.top < b.bottom && a.bottom > b.top;
  return {
    blocks: [...blocks.values()],
    h1: text(document.querySelector("h1")), wide: document.documentElement.scrollWidth - innerWidth,
    go: go && { words: text(go), bottom: box(go).bottom + scrollY, tall: box(go).height, href: go.getAttribute("href") },
    label: scene ? (shown(label) ? over(box(label), box(scene)) : over(box(go), box(scene))) : null,
    ball: scene && go ? box(scene.querySelector("i")).bottom <= box(go).top || box(scene.querySelector("i")).right < box(go).left || box(scene.querySelector("i")).left > box(go).right : true,
    hidden: Boolean(scene) && shown(label) && ((a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)(box(label), box(scene.querySelector("i"))),
    stand: stand && text(stand),
    cards: [...main.querySelectorAll("[data-game]")].map((li) => ({ state: li.dataset.state, name: text(li.querySelector("h2, h3")), line: text(li.querySelector(".line")), go: text(li.querySelector(".go")), left: Math.round(box(li).left), top: Math.round(box(li).top), tall: box(li.querySelector("a")).height, art: li.querySelector("img").naturalWidth > 0 })),
    misfits: [...main.querySelectorAll(".go-big, .marquee-name, .today dd, .stand, .games :is(h2, h3, p, .go), .week li, .tally")].filter((e) => shown(e) && !fits(e)).map(text),
    cut: [...main.querySelectorAll(".marquee > *")].filter((e) => shown(e) && box(e).bottom > box(e.parentElement).bottom + 1).map((e) => e.className || e.localName),
  };
}

const site = await openSite(), out = flag("out"), count = (text) => text.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length;
const fail = (what) => site.problems.push(what);
if (out) mkdirSync(out, { recursive: true });

for (const name of NAMES) if (!PEOPLE.some((p) => p.name === name)) fail(`${name} is on the board and not in people.js`);
if (new Set(Array.from({ length: NAMES.length }, (_, i) => nameOf(new Date(2027, 0, 1 + i)))).size !== NAMES.length) fail("the board does not go through its names");
// What no page below reaches.
for (const [what, got, want] of [
  ["a level the browser never kept", standing({ putts: 17, streak: 1 }), { tile: "17", text: "putts today", streak: 0 }],
  ["one round long ago", standing({ rounds: 1 }), { streak: 0, text: "Welcome back. New greens today." }],
  ["no famous putt", nextGame({ putts: 17 }, false).go, "?m=major"],
  ["The Major under way", cards({ putts: 17, under: { major: 4 } }).major, { state: "play", go: "Hole 4", line: "Unlocked. Go get it." }],
  ["a famous putt under way", cards({ under: { famous: 1 } }).famous.go, "Go on"],
]) if (JSON.stringify(got) !== JSON.stringify(want)) fail(`${what}: ${JSON.stringify(got)}`);

const PAGES = [["home", ""], ["games", "games/"], ["tools", "tools/"]];
const jobs = PAGES.flatMap(([page, path]) => Object.entries(READERS(LONG)).filter(([who]) => page !== "tools" || ["new", "finished"].includes(who)).map(([who, reader]) => ({ page, path, who, day: LONG, ...reader })));
jobs.push({ page: "home", path: "", who: "new on a Saturday", day: SATURDAY, ...READERS(SATURDAY).new });
const tried = jobs.length * SIZES.length, counts = [];

await Promise.all([1, 2].map(async () => {
  while (jobs.length) {
    const { page: name, path, who, day, kept, button, stand, states } = jobs.shift();
    const page = await site.open(path, 390, (p) => p.evaluateOnNewDocument((memory, noon) => {
      if (memory) localStorage.setItem("dd-nine-greens", memory);
      const Real = Date, off = noon - Real.now();
      window.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.now() + off])); } static now() { return Real.now() + off; } };
    }, kept && JSON.stringify(kept), new Date(+day.slice(0, 4), day.slice(4, 6) - 1, +day.slice(6), 12).getTime()));
    await page.waitForFunction(() => !document.querySelector("[data-game]:not([data-state])"));
    for (const [width, height] of SIZES) {
      const size = `${width}x${height}`, say = (what) => fail(`${name}, ${who}, ${size}: ${what}`);
      await page.setViewport({ width, height });
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      const seen = await page.evaluate(look), first = seen.blocks.filter((b) => b.first).reduce((n, b) => n + count(b.words), 0);
      if (size === "390x844") {
        counts.push(`${name} ${who} ${first}`);
        if (name === "home" && first >= MOST) say(`${first} words on the first screen, under ${MOST} wanted`);
      }
      if (seen.wide > 0) say(`${seen.wide} px wider than the screen`);
      if (seen.misfits.length) say(`words that do not fit: ${seen.misfits.join(" | ")}`);
      if (seen.cut.length) say(`past the end of its band: ${seen.cut.join(", ")}`);
      for (const { words, game } of seen.blocks) if (game) {
        if (BANNED.test(words)) say(`"${words}" has a word no fan uses`);
        for (const s of words.split(/(?<=[.!?])\s+/)) if (count(s) > SENTENCE) say(`a sentence of ${count(s)} words: "${s}"`);
      }
      if (name !== "games") {
        if (seen.go?.words !== button) say(`the button says "${seen.go?.words}"`);
        if (!seen.label) say("the picture has no Play label");
        if (!seen.ball || seen.hidden) say("the button covers the ball");
        if (stand && !stand.test(seen.stand)) say(`the reader stands at "${seen.stand}"`);
      }
      if (name === "home") {
        if (!/putting game/i.test(seen.h1)) say(`the h1 does not say it is a putting game: "${seen.h1}"`);
        if (MUST_SHOW.includes(size) && seen.go.bottom > height) say(`the big button ends at ${Math.round(seen.go.bottom)} px`);
        if (seen.go.tall < 60) say(`the big button is ${seen.go.tall} px tall`);
      }
      if (name !== "tools") {
        const c = seen.cards;
        if (c.length !== 4 || c.some((x) => !x.art)) say(`${c.length} cards, ${c.filter((x) => x.art).length} with a picture`);
        if (c.map((x) => x.state).join(" ") !== states) say(`the cards say ${c.map((x) => x.state).join(" ")}`);
        for (const x of c) {
          if (x.name.split(" ").length > 3 || count(x.line) > CARD + (x.state === "play" && /best/.test(x.line) ? 1 : 0)) say(`"${x.line}" is more than ${CARD} words`);
          if (x.tall < 100) say(`${x.name} is ${x.tall} px tall`);
        }
        if (name === "home" && width < 600 && !(c[0].top === c[1].top && c[2].top === c[3].top && c[0].left === c[2].left && c[0].left < c[1].left)) say("the cards do not stand two by two");
      }
      if (out) await page.screenshot({ path: join(out, `${name}-${who.replaceAll(" ", "-")}-${size}.png`), fullPage: name === "games" || (width < 900 && height === 844) });
    }
    await page.browserContext().close();
  }
}));
console.log(`words on a phone's first screen: ${counts.sort().join(", ")}`);
await site.close("the way into the game", tried);
