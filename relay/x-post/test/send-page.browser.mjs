#!/usr/bin/env node
// Runs the send page in Chromium as the Worker serves it, on two phone widths,
// with GitHub and X stubbed. Not part of `npm run test:relay`, which has no browser.
//
//   node relay/x-post/test/send-page.browser.mjs [folder for screenshots, default /tmp/send-page]
//
// Needs Playwright (a global install will do). Exit 0: all passed. Exit 1: the first failure, printed.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { slateBody } from "../../../scripts/org/engage.mjs";
import worker from "../src/worker.mjs";

const OUT = process.argv[2] ?? "/tmp/send-page";
mkdirSync(OUT, { recursive: true });
const load = (from) => { try { return createRequire(from)("playwright"); } catch { return null; } };
const pw = load(import.meta.url) ?? load(`${execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim()}/`);
if (!pw) throw new Error("Playwright is not installed");

const PAGE = "https://relay.doglegdata.com/send";
const HOSTILE = `</script><img src=x onerror=alert(1)> "50%" & 'more' --> @GolfWRX #golf?\nSecond line.`;
const hoursAgo = (h) => new Date(Date.now() - h * 3_600_000).toISOString();
const item = (kind, target, author, hours, text, more = {}) => ({ kind, target, author, posted_at: hoursAgo(hours), post: "", why: `Why ${author}.`, entry: "none", text, ...more });
const LIST = [
  item("comment", "2139000000000000001", "GolfWRX", 2.5, "Same bag all year. Reading the Conforming List over breakfast is window shopping and doesn't count.", { why: "GolfWRX asks for your top golf or gear resolution for 2027. Four replies." }),
  item("answer", "2139000000000000002", "fifteen_chars__", 23.41, HOSTILE, { why: "<b>Bold</b> & <script>alert(2)</script>" }),
  item("quote", "2139000000000000003", "MyGolfSpy", 5.5, "My model puts 83% of a putt's start direction on the face."),
  item("repost", "2139000000000000004", "practicalgolf", 8.5, undefined),
  item("comment", "2139000000000000005", "sent_already", 1, "Sent.", { sent: "2139000000000000009" }),
  item("comment", "2139000000000000006", "too_old", 25, "Old."),
  item("comment", "javascript:alert(3)", "bad_target", 1, "Bad."),
];
const encoded = encodeURIComponent;
const HREFS = [
  `https://x.com/intent/post?in_reply_to=2139000000000000001&text=${encoded(LIST[0].text)}`,
  `https://x.com/intent/post?in_reply_to=2139000000000000002&text=${encoded(HOSTILE)}`,
  `https://x.com/intent/post?text=${encoded(LIST[2].text)}&url=${encoded("https://x.com/MyGolfSpy/status/2139000000000000003")}`,
  "https://x.com/intent/retweet?tweet_id=2139000000000000004",
];
const issue = (body, login = "rathor21") => ({ status: 200, json: { user: { login }, body } });

const browser = await pw.chromium.launch();

// A phone with the page open. `github` is what the API answers: a { status, json }, or null for no connection.
async function phone(width, github) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: true, isMobile: true, permissions: ["clipboard-read", "clipboard-write"] });
  const state = { github, errors: [], asked: [] };
  await context.route("**/*", async (route) => {
    const url = route.request().url();
    if (url === PAGE) {
      const response = await worker.fetch(new Request(url), {});
      return route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: await response.text() });
    }
    state.asked.push(url);
    if (url.startsWith("https://x.com/")) return route.fulfill({ contentType: "text/html", body: "X" });
    if (!url.startsWith("https://api.github.com/") || !state.github) return route.abort("internetdisconnected");
    return route.fulfill({ status: state.github.status, headers: { "access-control-allow-origin": "*" }, json: state.github.json });
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => state.errors.push(error.message));
  page.on("dialog", (dialog) => { state.errors.push(`dialog: ${dialog.message()}`); dialog.dismiss(); });
  page.on("console", (message) => { if (/Content Security Policy/.test(message.text())) state.errors.push(message.text()); });
  const settled = () => page.waitForFunction(() => document.getElementById("count").textContent !== "Reading the list");
  const open = async () => { await page.goto(PAGE); await settled(); };
  const reload = async () => { await page.reload(); await settled(); };
  await open();
  const shot = (name) => page.screenshot({ path: path.join(OUT, `${name}-${width}.png`), fullPage: true });
  return { context, page, state, reload, shot, close: () => context.close() };
}

const text = (page, selector) => page.locator(selector).allInnerTexts();

// Everything on the page a person can press or read, measured.
async function checkLayout(page) {
  const found = await page.evaluate(() => {
    const seen = [...document.querySelectorAll("body *")].filter((node) => node.getClientRects().length);
    return {
      wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      spilled: seen.filter((node) => node.getBoundingClientRect().right > innerWidth + 0.5).map((node) => node.outerHTML.slice(0, 80)),
      tall: seen.filter((node) => node.matches("a, button, summary") && node.getBoundingClientRect().height > 64).map((node) => node.textContent), // its words broke
      short: seen.filter((node) => node.matches("a, button, summary") && node.getBoundingClientRect().height < 48).map((node) => node.textContent),
      small: seen.filter((node) => parseFloat(getComputedStyle(node).fontSize) < 16).map((node) => node.outerHTML.slice(0, 80)),
    };
  });
  assert.deepEqual(found, { wide: 0, spilled: [], tall: [], short: [], small: [] });
}

for (const width of [390, 320]) {
  const { page, context, state, reload, shot, close } = await phone(width, issue(slateBody(LIST)));
  const cards = page.locator(".card"), count = () => page.locator("#count").innerText();

  // Every kind, in the order of the list, and nothing that is sent, old or broken.
  assert.equal(await count(), "4 to send");
  assert.deepEqual((await text(page, ".who strong")), ["@GolfWRX", "@fifteen_chars__", "@MyGolfSpy", "@practicalgolf"]);
  assert.deepEqual(await text(page, ".who span"), ["21 hours left", "35 minutes left", "18 hours left", "15 hours left"]);
  assert.deepEqual(await page.locator(".open").evaluateAll((all) => all.map((a) => a.getAttribute("href"))), HREFS);
  assert.deepEqual(await text(page, ".open"), ["Reply in X", "Reply in X", "Quote in X", "Repost in X"]);
  assert.match(await page.locator("#remind").innerText(), /@doglegdata/);
  assert.deepEqual(await cards.nth(0).locator(".more > *").allInnerTexts(), ["See the post", "Copy", "Skip"]);
  assert.deepEqual(await cards.nth(3).locator(".more > *").allInnerTexts(), ["See the post", "Skip"]);
  assert.equal(await cards.nth(0).locator(".more a").getAttribute("href"), "https://x.com/GolfWRX/status/2139000000000000001");

  // Hostile words are words.
  assert.equal(await cards.nth(1).locator("blockquote").textContent(), HOSTILE);
  assert.equal(await cards.nth(1).locator(".why").textContent(), LIST[1].why);
  assert.equal(await page.locator("img, .card script, .card b").count(), 0);
  await checkLayout(page);
  const tops = await cards.nth(0).locator(".more > *").evaluateAll((all) => all.map((node) => node.getBoundingClientRect().top));
  assert.equal(new Set(tops).size, 1, "the three small buttons share a row");
  await shot("list");

  // Copy puts the words on the clipboard.
  await cards.nth(1).getByRole("button", { name: "Copy" }).tap();
  await cards.nth(1).getByRole("button", { name: "Copied" }).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), HOSTILE);

  // A tap opens X on that address and moves the card, and a reload remembers it.
  const [x] = await Promise.all([context.waitForEvent("page"), cards.nth(0).locator(".open").tap()]);
  await x.waitForLoadState();
  assert.equal(x.url(), new URL(HREFS[0]).href);
  await x.close();
  await page.waitForFunction(() => document.getElementById("count").textContent === "3 to send");
  await cards.nth(0).getByRole("button", { name: "Skip" }).tap();
  assert.equal(await count(), "2 to send");
  await reload();
  assert.equal(await count(), "2 to send");
  assert.equal(await page.locator("#done-count").innerText(), "Done (2)");
  await page.locator("#done-count").tap();
  assert.deepEqual(await text(page, "#done-list strong"), ["@GolfWRX", "@fifteen_chars__"]);
  await checkLayout(page);
  await shot("done");

  // Undo brings the card back to its place, and that lasts too.
  await page.getByRole("button", { name: "Undo, @GolfWRX" }).tap();
  assert.deepEqual(await text(page, ".who strong"), ["@GolfWRX", "@MyGolfSpy", "@practicalgolf"]);
  await reload();
  assert.equal(await count(), "3 to send");

  // By keyboard: the first stop is the first button, it shows its focus, and Skip hands over to the next card.
  await page.keyboard.press("Tab");
  const focused = () => page.evaluate(() => ({ text: document.activeElement.textContent, card: document.activeElement.closest(".card")?.dataset.target, ring: getComputedStyle(document.activeElement).outlineWidth }));
  assert.deepEqual(await focused(), { text: "Reply in X", card: LIST[0].target, ring: "3px" });
  await shot("focus");
  for (let i = 0; i < 3; i++) await page.keyboard.press("Tab");
  assert.equal((await focused()).text, "Skip");
  await page.keyboard.press("Enter");
  assert.deepEqual(await focused(), { text: "Quote in X", card: LIST[2].target, ring: "3px" });
  for (let i = 0; i < 2; i++) await page.locator(".card").first().getByRole("button", { name: "Skip" }).tap();
  assert.equal(await count(), "0 to send");
  assert.match(await page.locator("#words").innerText(), /That is all of them/);

  // A list that no longer names a post lets go of its mark.
  state.github = issue(slateBody(LIST.slice(0, 1)));
  await reload();
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("dogleg-send-done"))), { [LIST[0].target]: true });

  assert.deepEqual(state.errors, []);
  assert.ok(state.asked.every((url) => url === "https://api.github.com/repos/rathor21/dogleg-data/issues/191" || url.startsWith("https://x.com/")), "asks nobody else");
  await close();

  // Each way to have no list says so, and points at the issue. Look again recovers.
  const failures = {
    empty: [issue(slateBody([])), "0 to send", /Nothing is waiting/],
    offline: [null, "No list yet", /Check your connection/],
    limit: [{ status: 403, json: { message: "API rate limit exceeded" } }, "No list yet", /too many requests/],
    unreadable: [issue("no list"), "No list yet", /could not be read/],
    stranger: [issue(slateBody(LIST), "stranger"), "No list yet", /could not be read/],
  };
  for (const [name, [github, heading, words]] of Object.entries(failures)) {
    const broken = await phone(width, github);
    assert.equal(await broken.page.locator("#count").innerText(), heading, name);
    assert.match(await broken.page.locator("#words").innerText(), words, name);
    assert.equal(await broken.page.getByRole("link", { name: "Open the issue" }).getAttribute("href"), "https://github.com/rathor21/dogleg-data/issues/191");
    assert.equal(await broken.page.locator(".card").count(), 0);
    await checkLayout(broken.page);
    await broken.shot(name);
    broken.state.github = issue(slateBody(LIST));
    await broken.page.getByRole("button", { name: "Look again" }).tap();
    await broken.page.waitForFunction(() => document.getElementById("count").textContent === "4 to send");
    assert.deepEqual(broken.state.errors, [], name);
    await broken.close();
  }
  console.log(`${width} px: ok`);
}
await browser.close();
console.log(`screenshots in ${OUT}`);
