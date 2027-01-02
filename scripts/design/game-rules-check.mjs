// The rules in docs/design/game-rules.md that a machine can read, on each screen of Nine Greens. Run it before any PR that touches a game:
//   node scripts/design/game-rules-check.mjs
// It counts the words a player sees on a phone before any scroll, looks for math, sources and words no fan uses, wants one big button,
// and reads the result from top to bottom. Folds stay closed, as a player finds them. About 30 seconds.

import { memoryOf, roundOf } from "../../eval/nine-greens/page.mjs";
import { openSite } from "./page-check.mjs";

const PHONE = [390, 844], SMALL = [390, 664], BARS = [393, 715], // a phone, a short one, and one with the browser's bars over its edges
  WIDE = [1440, 900];
const MOST = { first: 30, play: 45, result: 60, sentence: 12, page: 450 };
// What a fan never says, and what a formula or a footnote looks like.
const BANNED = [/\bstimp/i, /\baverages?\b/i, /\bestimate/i, /\bexpected\b/i, /\bpercentile/i, /\bmodel(ed)?\b/i, /\bdata\b/i, /\bsample\b/i, /\bstrokes gained/i, /\bsurvey/i,
  /\bsays [A-Z]/, /\bby our math\b/i, /\baccording to\b/i, /\d\s*[+×*/]\s*\d[^]*?=/, /=\s*\d/];
// The result, from the top. Each entry holds the ids or the class that may carry it.
const ORDER = [["the handicap", "#level"], ["the nine holes", "#card-after"], ["the famous golfer", "#like-name"], ["the share button", "#share"], ["the next course", "#daily"], ["the next games", "#onward"], ["tomorrow", "#tomorrow"]];

const now = new Date(), pad = (n) => String(n).padStart(2, "0"), today = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
/** A player whose round of today is in, with no replay and a day or two before it. */
const played = (mode, digits, h) => memoryOf({ list: [...(mode === "major" ? [{ d: today, m: "regular", s: [..."221221221"].map(Number), h: 12 }] : []), { d: today, m: mode, s: [...digits].map(Number), h }],
  rounds: { [`${today}:${mode}`]: roundOf(digits, { rules: 3, shot: { id: null, ft: 18 } }) }, done: { [`${today}:${mode}`]: [...digits].reduce((a, b) => a + +b, 0) } });

const SCREENS = [
  { name: "first visit", kind: "first" },
  { name: "the middle of a round", kind: "play", query: "?r=2121" },
  { name: "The Major in play", kind: "play", query: "?m=major&r=21" },
  { name: "the tutorial", kind: "play", query: "?m=practice" },
  { name: "Sudden Death in play", kind: "play", query: "?m=sudden" },
  { name: "a good result", kind: "result", memory: played("regular", "111121121", -4) },
  { name: "a poor result", kind: "result", memory: played("regular", "333222333", 31) },
  { name: "a result of The Major", kind: "result", query: "?m=major", memory: played("major", "222122212", 8) },
  { name: "a win over a friend", kind: "result", query: `?d=${today}&c=222222221`, memory: played("regular", "212122212", 15) },
  { name: "a loss to a friend", kind: "result", query: `?d=${today}&c=112122121`, memory: played("regular", "212122212", 15) },
  { name: "an example round", kind: "result", query: "?r=222222222", example: true },
];

/** Runs in the page: what a player sees with no scroll, and where the parts stand. */
function look({ order }) {
  const game = document.getElementById("game"), lines = [], shown = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const walk = document.createTreeWalker(game, NodeFilter.SHOW_TEXT);
  const block = (e) => { while (/^(inline|contents)/.test(getComputedStyle(e).display) && e !== game) e = e.parentElement; return e; };
  const seen = new Map();
  while (walk.nextNode()) {
    const text = walk.currentNode.textContent, el = walk.currentNode.parentElement;
    if (!text.trim() || el.closest(".sr-only, script, style, .credit, noscript") || !shown(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(walk.currentNode);
    const box = range.getBoundingClientRect(), at = block(el);
    if (!box.width || !box.height) continue;
    const was = seen.get(at) ?? { text: "", top: box.top + scrollY };
    seen.set(at, { text: `${was.text} ${text}`, top: Math.min(was.top, box.top + scrollY) });
  }
  for (const { text, top } of seen.values()) lines.push({ text: text.replace(/\s+/g, " ").trim(), first: top < innerHeight });
  const big = [...game.querySelectorAll(".btn")].filter((b) => shown(b) && b.getBoundingClientRect().top + scrollY < innerHeight && b.matches(".is-pink, .is-big")).map((b) => b.textContent.trim());
  const spots = order.map(([name, css]) => { const el = game.querySelector(css); return { name, top: el && shown(el) ? Math.round(el.getBoundingClientRect().top + scrollY) : null }; });
  return { lines, big, spots, next: document.querySelector("#onward a")?.getBoundingClientRect().bottom + scrollY, share: document.getElementById("share")?.getBoundingClientRect().bottom + scrollY, page: document.querySelector("main").innerText.split(/\s+/).filter((w) => /[a-z]{2}/i.test(w)).length,
    tables: [...document.querySelectorAll("main table")].filter(shown).length };
}

const words = (text) => text.split(/\s+/).filter((w) => /[a-z]{2}/i.test(w));
const site = await openSite();
const waiting = [...SCREENS];
await Promise.all([1, 2, 3].map(async () => {
  while (waiting.length) {
    const { name, kind, query = "", memory = null, example = false } = waiting.shift(), fail = (what) => site.problems.push(`${name}: ${what}`);
    const page = await site.open(`nine-greens/${query}`, WIDE[0], (fresh) => fresh.evaluateOnNewDocument((m) => { if (m) localStorage.setItem("dd-nine-greens", m); }, memory && JSON.stringify(memory)));
    await page.waitForSelector(kind === "result" ? ".game.is-over" : "#length:not(:empty)");
    const at = async ([width, height]) => { await page.setViewport({ width, height }); await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))); return page.evaluate(look, { order: ORDER }); };
    const phone = await at(PHONE), first = phone.lines.filter((l) => l.first), total = first.reduce((n, l) => n + words(l.text).length, 0);
    console.log(`${name.padEnd(26)} ${String(total).padStart(3)} words on the first screen, ${phone.page} on the page`);
    if (total > MOST[kind]) fail(`${total} words on the first screen of a phone, ${MOST[kind]} at most`);
    if (phone.page > MOST.page) fail(`${phone.page} words on the page with its folds closed, ${MOST.page} at most`);
    if (phone.tables) fail(`${phone.tables} tables on the page`);
    for (const { text } of phone.lines) {
      const bad = BANNED.find((rule) => rule.test(text));
      if (bad) fail(`"${text.slice(0, 90)}" breaks ${bad}`);
      for (const line of text.split(/(?<=[.!?])\s+/)) if (words(line).length > MOST.sentence) fail(`a line of ${words(line).length} words: "${line.slice(0, 90)}"`);
    }
    if (phone.big.length > 1) fail(`${phone.big.length} big buttons on the first screen: ${phone.big.join(", ")}`);
    if (kind === "result") {
      const bars = await at(BARS);
      if (bars.next > BARS[1]) fail(`the next games end at ${Math.round(bars.next)} px on a screen ${BARS[1]} px tall`);
      const small = await at(SMALL);
      if (small.share > SMALL[1]) fail(`the share button ends at ${Math.round(small.share)} px on a screen ${SMALL[1]} px tall`);
      for (const [size, { spots }] of [["a phone", phone]]) {
        for (const s of spots) if (s.top === null && !(example && ["tomorrow", "the next course"].includes(s.name))) fail(`${s.name} does not show on ${size}`);
        const there = spots.filter((s) => s.top !== null);
        there.slice(1).forEach((s, i) => { if (s.top < there[i].top) fail(`${s.name} stands above ${there[i].name} on ${size}`); });
      }
    }
    await page.browserContext().close();
  }
}));
await site.close("game rules", SCREENS.length);
