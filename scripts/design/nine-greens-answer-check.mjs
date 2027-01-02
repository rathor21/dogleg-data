#!/usr/bin/env node
// Ends a friend's nine with a win, a loss and a tie on a phone, presses the big button, and opens what it sends in a second browser.
//
//   node scripts/design/nine-greens-answer-check.mjs [--root <checkout>] [--out <folder for pictures>]
//
// The rounds are seeded and the run of the rematch is played by touch. Under a minute. Exit 1 when something is wrong.
// Nothing goes out: the clock, the browser's memory and the score service are stand-ins.
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { flag, memoryOf, model, openBrowser, player, roundOf, sleep } from "../../eval/nine-greens/page.mjs";

const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), out = flag("out"), DAY = "20270106", SIZE = [390, 664, true], HOLED = 2;
if (out) mkdirSync(out, { recursive: true });
const m = await model(root), S = await import(pathToFileURL(resolve(root, "site/nine-greens/sudden.js")).href), site = await openBrowser(root), faults = [];
const check = (name, ok, got = "") => { if (!ok) faults.push(`${name}${got === "" ? "" : `: ${JSON.stringify(got)}`}`); };
const sum = (digits) => [...digits].reduce((a, b) => a + +b, 0);
const MINE = "212122212", WORSE = "222222221", LEVEL = "122222121", BETTER = "112122121";

/** A browser that has finished these games today: { regular: "212122212" }. */
const finished = (games, more = {}) => memoryOf({
  list: [{ d: "20270105", m: "regular", s: Array(9).fill(2), h: 15 }, ...Object.entries(games).map(([mode, digits]) => ({ d: DAY, m: mode, s: [...digits].map(Number), h: 15 }))],
  rounds: Object.fromEntries(Object.entries(games).map(([mode, digits]) => [`${DAY}:${mode}`, roundOf(digits, { rules: 3 })])),
  done: Object.fromEntries(Object.entries(games).map(([mode, digits]) => [`${DAY}:${mode}`, sum(digits)])), ...more,
});
const shot = (v, name) => (out ? v.page.screenshot({ path: join(out, `${name}.png`) }) : null);
const visitor = (kept) => site.visitor({ size: SIZE, day: DAY, kept, still: true });
/** The buttons under the board: what each says, whether it would count as a share, and where the big one ends. */
const buttons = (v) => v.page.evaluate(() => {
  const big = document.getElementById("share"), plain = document.getElementById("share-plain");
  return { big: big.textContent, copies: big.dataset.copy ?? null, ends: big.getBoundingClientRect().bottom + scrollY, plain: plain.checkVisibility() ? plain.textContent : null, plainCopies: plain.dataset.copy, wide: document.documentElement.scrollWidth - innerWidth };
});
/** Opens the share box and gives the words that Messages would get. */
async function sends(v, button, name) {
  await v.press(button);
  await v.page.waitForSelector("#share-box[open]", { timeout: 5000 });
  await v.page.waitForFunction(() => document.getElementById("share-picture").naturalHeight, { timeout: 8000 });
  await shot(v, name);
  const words = await v.page.$eval("#share-text", (b) => b.dataset.copy);
  await v.press("#share-close");
  return words;
}
/** What a second browser shows over the first putt of a link, which it opens through the page of the score. */
async function opens(words, kept = memoryOf()) {
  const v = await visitor(kept);
  await v.open(words.split("\n").at(-1).replace("https://doglegdata.com/nine-greens/", ""));
  const status = `${await v.text("#question")} ${await v.text("#status")}`.trim();
  await v.close();
  return status;
}

for (const mode of ["regular", "major"]) {
  const v = await visitor(finished(mode === "major" ? { regular: MINE, major: MINE } : { regular: MINE })), name = `${mode}, a win`;
  await v.open(`?${mode === "major" ? "m=major&" : ""}d=${DAY}&c=${WORSE}`);
  await shot(v, `${mode}-win`);
  const on = await buttons(v), game = mode === "major" ? "The Major on Nine Greens" : "Nine Greens";
  check(`${name}, the buttons`, on.big === "Rub it in" && on.plain === "Share my score" && on.ends <= SIZE[1] && on.wide <= 0, on);
  const words = await sends(v, "#share", `${mode}-win-box`), plain = await sends(v, "#share-plain", `${mode}-win-plain-box`);
  check(`${name}, the words`, words.startsWith(`15 putts to your 17. ${game}, January 6.\n`) && words === on.copies && words.split("\n").length === 2, words);
  check(`${name}, the plain words`, /I putted like/.test(plain) && plain === on.plainCopies, plain);
  check(`${name}, the friend opens it`, /Beat 15 putts/.test(await opens(words, mode === "major" ? finished({ regular: MINE }) : memoryOf())));
  check(`${name}, no errors`, !v.errors.length, v.errors);
  await v.close();
}

// The buttons and the next games on a phone with its browser bars on, with a clip and in a browser that makes none.
const T = await import(pathToFileURL(resolve(root, "site/nine-greens/theirs.js")).href), { holes: dealt } = await m.deal(DAY, "regular"), BARS = [393, 715, true];
/** Each putt that missed, half as hard as the hole is long, so the page has one to film. */
const filmed = (memory) => {
  for (const [k, hole] of memory.rounds[`${DAY}:regular`].holes.entries()) if (!hole.holed) Object.assign(hole, { p: T.pack({ a: 0, m: dealt[k].ft * m.G.FT / 2 }, dealt[k].ball, dealt[k].cup), ft: dealt[k].ft });
  return memory;
};
const LONG = "222222211"; // 16 putts, whose joke takes two lines
for (const clip of [true, false]) for (const [name, mine, theirs] of [["a win", MINE, WORSE], ["a loss", MINE, BETTER], ["a tie", MINE, LEVEL], ["a loss with a long joke", LONG, BETTER], ["alone", MINE, ""]]) {
  const v = await site.visitor({ size: BARS, day: DAY, kept: filmed(finished({ regular: mine })), still: true, before: clip ? "" : "delete window.VideoEncoder;" }), is = (what, ok, got) => check(`${name}, ${clip ? "with" : "without"} a clip, ${what}`, ok, got);
  await v.open(theirs && `?d=${DAY}&c=${theirs}`);
  if (clip) await v.page.waitForSelector("#clip", { visible: true, timeout: 5000 }).catch(() => is("the clip has a button", false));
  await shot(v, `bars-${name.replace(/^an? /, "").replaceAll(" ", "-")}${clip ? "" : "-no-clip"}`);
  const at = await v.page.evaluate(() => {
    const box = (e) => { const { left, right, top, bottom } = e.getBoundingClientRect(); return { left, right, top, bottom }; }, shows = (e) => e.checkVisibility();
    const row = [...document.querySelectorAll("#result .lead-row button, #quiet-row button")].filter(shows), name = (b) => b.id || "room";
    return { order: row.map(name).join(), boxes: Object.fromEntries(row.map((b) => [name(b), box(b)])), next: Math.max(...[...document.querySelectorAll("#onward a")].map((a) => box(a).bottom)), strip: document.getElementById("daily").checkVisibility() };
  });
  const { boxes: b } = at;
  is("the keyboard goes as the eye does", at.order === (!theirs ? `share,${clip ? "clip," : ""}room` : `share,room,share-plain${clip ? ",clip" : ""}`), at.order);
  is("the next games and the new course show whole", at.next <= BARS[1] - 4 && at.strip || !theirs, at); // 4 px of shadow. game-rules-check.mjs holds the result of a player who came alone
  if (!theirs) { await v.close(); continue; }
  is("the quiet row stands under the big button", b["share-plain"].top >= b.share.bottom && b.room.top === b.share.top, b);
  is("the quiet row", clip ? b.clip.top === b["share-plain"].top && b.clip.bottom === b["share-plain"].bottom && Math.abs(b.clip.right - b.clip.left - b["share-plain"].right + b["share-plain"].left) < 1 : Math.abs(b["share-plain"].right - b.room.right) < 1 && Math.abs(b["share-plain"].left - b.share.left) < 1, b);
  await v.close();
}

const entry = m.G.dayEntry(m.calendar, DAY), holes = (await Promise.all(S.ninesOf(entry).map(m.nine))).flatMap((n) => n.holes);
for (const [name, theirs, button, score] of [["a loss", BETTER, "Ask for a rematch", "You got me, 13 to 15."], ["a tie", LEVEL, "Settle it", "All square at 15."]]) {
  const v = await site.visitor({ size: SIZE, day: DAY, kept: finished({ regular: MINE }), still: true, before: "Math.random = () => 0.042;" }), seed = S.newSeed(() => 0.042);
  await v.open(`?d=${DAY}&c=${theirs}`);
  await shot(v, `${name.slice(2)}`);
  const on = await buttons(v);
  check(`${name}, the buttons`, on.big === button && on.plain === "Share my score" && on.ends <= SIZE[1] && on.copies === null, on);
  check(`${name}, no word of a win`, !/\bI won|to your/.test(on.plainCopies), on.plainCopies);
  await v.press("#share");
  await v.until(["aim"]);
  await shot(v, `${name.slice(2)}-run`);
  check(`${name}, the run says what it is`, /^Rematch\./.test(await v.text("#status")), await v.text("#status"));
  check(`${name}, it is not today's run`, !/Today's run/.test(await v.text("#say")), await v.text("#say"));
  check(`${name}, the keyboard is on the green`, await v.page.evaluate(() => document.activeElement.id === "view"));
  const spots = S.deal(holes, seed).map(({ hole, ball, cup }, k) => ({ h: hole, ball, cup, ft: S.LADDER[k] }));
  const me = await player({ ...m, deal: async () => ({ holes: spots, shift: 0 }) }, v, { day: DAY, mode: "sudden" });
  for (let k = 0; k <= HOLED; k++) {
    await me.putt({ check: false, turn: k < HOLED ? 0 : 0.35 });
    await v.page.waitForFunction((n) => document.querySelector("#game.is-over") || document.getElementById("sign-hole").textContent === String(n), { timeout: 25000 }, k + 2);
    if (k < HOLED) await v.until(["aim"]);
  }
  await v.until(["over"]);
  await sleep(300);
  await shot(v, `${name.slice(2)}-board`);
  check(`${name}, the button after the run`, await v.text("#run-dare") === "Send the rematch", await v.text("#run-dare"));
  const words = await sends(v, "#run-dare", `${name.slice(2)}-box`);
  check(`${name}, the words`, words.startsWith(`${score} Sudden Death, same putts for both. Your turn:\n`) && words.includes(`s=${seed}&b=${HOLED}`), words);
  check(`${name}, the friend opens it`, new RegExp(`A friend holed ${HOLED} in a row`).test(await opens(words)));
  check(`${name}, today's run is untouched`, !(await v.kept()).daily, (await v.kept()).daily);
  check(`${name}, the way to today's run`, await v.text("#run-new") === "Play today's run", await v.text("#run-new"));
  if (name === "a tie") {
    await v.press("#run-new");
    await v.until(["aim"]);
    check(`${name}, today's run after the rematch`, /Today's run/.test(await v.text("#say")) && !/Rematch/.test(await v.text("#status")), [await v.text("#say"), await v.text("#status")]);
  }
  await v.press('#modes [data-mode="regular"]'); // back at the nine, the rematch is over
  await v.until(["over"]);
  check(`${name}, back at the nine`, (await buttons(v)).big === button);
  await v.press('#modes [data-mode="sudden"]');
  await v.until(["aim"]);
  check(`${name}, a run of the player's own is today's`, !await v.text("#status") && /Today's run/.test(await v.text("#say")), [await v.text("#status"), await v.text("#say")]);
  check(`${name}, no errors`, !v.errors.length, v.errors);
  await v.close();
}

// Rounds with nobody to answer, or that do not count, keep the old words.
const replay = finished({ regular: MINE });
replay.rounds[`${DAY}:regular:again`] = roundOf(WORSE, { rules: 3, again: true });
const older = finished({ regular: MINE });
older.rounds["20270105:regular"] = roundOf("222222222", { rules: 3 });
for (const [name, kept, query, want, replaying = false] of [
  ["alone", finished({ regular: MINE }), "", "Share my score"],
  ["the player's own link", finished({ regular: MINE }), `?d=${DAY}&c=${MINE}`, "Share my score"],
  ["a famous putt", finished({ famous: "2" }), `?m=famous&d=${DAY}&c=3`, "Share my score"],
  ["an older day", older, `?d=20270105&c=${BETTER}`, "Share my score"],
  ["a replay", replay, `?d=${DAY}&c=${BETTER}`, "Share today's score: 15", true],
]) {
  const v = await visitor(kept);
  if (replaying) await v.page.evaluateOnNewDocument(() => history.replaceState({ replaying: { regular: true } }, ""));
  await v.open(query);
  const on = await buttons(v);
  check(`${name}, the old words`, on.big === want && on.plain === null && Boolean(on.copies), on);
  await v.close();
}

await site.close();
for (const f of faults) console.log(f);
console.log(`nine-greens answer: ${faults.length} problems`);
process.exit(faults.length ? 1 : 0);
