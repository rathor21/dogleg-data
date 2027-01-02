// Presses "Share my score" in Nine Greens, then each app in the box, and reads what the app and the clipboard get.
// Run it with: node scripts/design/nine-greens-share-check.mjs [<query of one round>]
// It fails if the clipboard does not hold a 1080 by 1350 PNG, if the box hides the picture, cuts "Close" off or leaves the screen, if a browser without a picture clipboard
// does not say how to copy it, if the picture misses the day or the putts or has words under 56 px,
// if the words lose the friend's link, if the share sheet gets no picture, if a story is not a 1080 by 1920 PNG sent alone with the link on the clipboard,
// or if Messages or Messenger opens without the link. Sudden Death and the groups press their own buttons in their own checks.

import { openSite } from "./page-check.mjs";

const SIZES = [[320, 568], [375, 553], [390, 664], [390, 844], [568, 320], [844, 390], [820, 1180], [1440, 900]];
const only = process.argv[2]; // one round, such as "?r=121222121&d=20270101"
const ROUNDS = ["?r=121222121&d=20270101", "?r=111112111&d=20270106", "?r=232322332&d=20270107", "?r=222212222&d=20270102", "?m=major&r=221232212&d=20270104", "?m=famous&r=1&d=20270103", "?m=famous&r=9&d=20270105"];
const site = await openSite();
let states = 0;

/** The page opens at noon on the day in the query, since it has no result for a day to come. January 2, 2027 is a Saturday: nine courses. */
async function result(query, prepare) {
  const [, y, m, d] = /d=(\d{4})(\d\d)(\d\d)/.exec(query), noon = new Date(y, m - 1, d, 12).getTime(), day = `January ${+d}`;
  const page = await site.open(`nine-greens/${query}`, 390, async (p) => {
    await p.evaluateOnNewDocument((now) => { const Real = Date; window.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } }; }, noon);
    await p.evaluateOnNewDocument(() => {
      const write = CanvasRenderingContext2D.prototype.fillText, words = window.words = [];
      CanvasRenderingContext2D.prototype.fillText = function (text, ...at) { if (this.canvas.height >= 1350) words.push([text, parseInt(/(\d+)px/.exec(this.font)[1], 10)]); return write.call(this, text, ...at); };
    });
    await prepare(p);
  });
  await page.waitForSelector(".game.is-over");
  page.day = day;
  return page;
}
const allow = (page) => page.browserContext().setPermission("*", { permission: { name: "clipboard-read" }, state: "granted" }, { permission: { name: "clipboard-write" }, state: "granted" });
const press = async (page) => {
  await page.bringToFront();
  await page.click("#share");
  await page.waitForSelector("#share-box[open]", { timeout: 5000 });
};
const storyDrawn = (page) => page.waitForFunction(() => document.getElementById("share-picture").naturalHeight === 1920 && document.getElementById("share-steps").checkVisibility(), { timeout: 5000 });
const look = (page) => page.evaluate(() => {
  const box = document.getElementById("share-box").getBoundingClientRect(), image = document.getElementById("share-picture"), at = image.getBoundingClientRect();
  return { said: document.getElementById("share-said").textContent, inside: box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight, whole: document.getElementById("share-close").getBoundingClientRect().bottom <= box.bottom, size: [image.naturalWidth, image.naturalHeight], wide: at.width, ratio: at.width / at.height, send: !document.getElementById("share-send").hidden };
});

// One page at a time: a browser gives the clipboard to the page in front.
for (const query of only ? [only] : ROUNDS) {
  const say = (what) => site.problems.push(`"${query}": ${what}`), page = await result(query, allow);
  await press(page);
  const got = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read(), blob = await item.getType("image/png"), { width, height } = await createImageBitmap(blob);
    return { types: item.types.join(), width, height };
  }).catch((e) => ({ types: e.message }));
  if (got.types !== "image/png" || got.width !== 1080 || got.height !== 1350) say(`the clipboard holds ${JSON.stringify(got)}`);
  const seen = await look(page);
  if (!/copied/.test(seen.said)) say(`the box says "${seen.said}"`);
  if (/copied/i.test(await page.$eval("#share", (b) => b.textContent))) say("dd.js copied the words too");
  const words = await page.evaluate(() => window.words), putts = [.../[?&]r=(\d+)/.exec(query)[1]].reduce((a, b) => a + Number(b), 0), all = words.map(([text]) => text);
  if (words.some(([, px]) => px < 56)) say(`small words: ${JSON.stringify(words.filter(([, px]) => px < 56))}`);
  if (/undefined|null|NaN/.test(all.join()) || !all.some((t) => t.endsWith(page.day)) || !all.some((t) => t === String(putts) || t.startsWith(`${putts} putts`))) say(`the picture says ${all.join(" / ")}`);
  await page.click("#share-text");
  const text = await page.evaluate(() => navigator.clipboard.readText());
  if (!/doglegdata\.com\/nine-greens\/beat\/(famous-)?\d+\/\?d=\d{8}.*c=\d+$/.test(text)) say(`the words are "${text}"`);
  for (const [width, height] of SIZES) {
    await page.setViewport({ width, height });
    for (const phone of [true, false]) { // a phone has one button more
      await page.$eval("#share-send", (b, hide) => { b.hidden = hide; }, !phone);
      if (!(await look(page)).whole) say(`${width} x ${height}: "Close" is cut off${phone ? ', with "Send the picture" above it' : ""}`);
    }
    const at = await look(page);
    if (!at.inside || at.wide < 170 || Math.abs(at.ratio - 0.8) > 0.01) say(`${width} x ${height}: ${JSON.stringify(at)}`);
    states++;
  }
  for (const app of ["instagram", "facebook"]) {
    await page.setViewport({ width: 390, height: 844 });
    await page.click(`#share-${app}`);
    await storyDrawn(page);
    const link = await page.evaluate(() => navigator.clipboard.readText());
    if (link !== text.split("\n").at(-1)) say(`${app}: the clipboard holds "${link}"`);
    for (const [width, height] of SIZES) {
      await page.setViewport({ width, height });
      const at = await look(page), cut = await page.evaluate(() => document.getElementById("share-box").scrollHeight - document.getElementById("share-box").clientHeight);
      if (!at.inside || cut > 1 || Math.abs(at.ratio - 0.5625) > 0.01) say(`${app}, ${width} x ${height}: ${cut} px do not fit, ${JSON.stringify(at)}`);
      states++;
    }
    await page.click("#share-back");
  }
  const small = await page.evaluate(() => window.words.filter(([, px]) => px < 56));
  if (small.length) say(`small words on the story: ${JSON.stringify(small)}`);
  await page.click("#share-close");
  if (await page.evaluate(() => document.getElementById("share-box").open || document.activeElement.id !== "share")) say("closing the box does not go back to the button");
  await page.close();
}

const OTHERS = {
  "no picture clipboard": [() => { delete window.ClipboardItem; }, (s) => /Right-click/.test(s.said) && s.size[0] === 1080],
  "a clipboard that says no": [() => { Clipboard.prototype.write = () => Promise.reject(new Error("no")); }, (s) => /Right-click/.test(s.said) && s.size[0] === 1080],
  "a picture that fails": [() => { HTMLCanvasElement.prototype.toBlob = (done) => done(null); }, (s) => /did not draw/.test(s.said) && !s.send],
};
for (const [name, [fault, good]] of Object.entries(OTHERS)) {
  const page = await result(ROUNDS[0], (p) => p.evaluateOnNewDocument(fault));
  await press(page);
  const seen = await look(page);
  if (!good(seen)) site.problems.push(`${name}: ${JSON.stringify(seen)}`);
  states++;
  await page.close();
}

const phone = await result(ROUNDS[0], async (p) => {
  await allow(p);
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await p.evaluateOnNewDocument(() => {
    navigator.canShare = () => true;
    navigator.share = async (sent) => {
      const { width, height } = await createImageBitmap(sent.files[0]);
      window.toSheet = { keys: Object.keys(sent).sort().join(), title: sent.title, type: sent.files[0].type, bytes: sent.files[0].size, text: sent.text, width, height };
    };
  });
});
await press(phone);
await phone.click("#share-send");
const sheet = async () => (await phone.waitForFunction(() => window.toSheet, { timeout: 5000 }), phone.evaluate(() => { const got = window.toSheet; window.toSheet = null; return got; }));
const sent = await sheet();
if (sent?.type !== "image/png" || sent.bytes < 1e4 || !/nine-greens\/beat\/\d+\/\?d=/.test(sent.text)) site.problems.push(`the share sheet got ${JSON.stringify(sent)}`);
for (const app of ["instagram", "facebook"]) {
  await phone.click(`#share-${app}`);
  await storyDrawn(phone);
  await phone.click("#share-pick");
  const got = await sheet();
  // Any words or link beside the picture and Instagram offers a reel, with no story.
  if (got.keys !== "files,title" || got.title !== "" || got.type !== "image/png" || got.width !== 1080 || got.height !== 1920) site.problems.push(`${app}: the share sheet got ${JSON.stringify(got)}`);
  await phone.click("#share-back");
  states++;
}
const words = await phone.$eval("#share-text", (b) => b.dataset.copy), link = words.split("\n").at(-1);
await phone.evaluate(() => document.getElementById("share-box").addEventListener("click", (e) => { if (e.target.closest("a")) { e.preventDefault(); window.went = e.target.getAttribute("href"); } }, true)); // no app to open here
for (const [app, url] of [["messages", `sms:?&body=${encodeURIComponent(words)}`], ["messenger", `fb-messenger://share/?link=${encodeURIComponent(link)}`]]) {
  await phone.click(`#share-${app}`);
  await phone.waitForFunction(() => /^Words copied/.test(document.getElementById("share-said").textContent), { timeout: 5000 });
  const got = await phone.evaluate(async () => ({ went: window.went, copied: await navigator.clipboard.readText(), label: document.getElementById("share-messages").textContent }));
  if (got.went !== url || got.copied !== words || got.label !== "Messages") site.problems.push(`${app}: ${JSON.stringify(got)}`);
  states++;
}
await phone.close();

// A browser inside another app: no share sheet and no clipboard of either kind.
const inside = await result(ROUNDS[0], async (p) => {
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await p.evaluateOnNewDocument(() => {
    for (const key of ["share", "canShare"]) Object.defineProperty(navigator, key, { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
});
await press(inside);
if (await inside.$eval("#share-send", (b) => b.checkVisibility())) site.problems.push("no share sheet: More apps still shows");
for (const works of [true, false]) { // the old way to copy, then no way at all
  await inside.evaluate((ok) => { if (!ok) Document.prototype.execCommand = () => false; else { const run = Document.prototype.execCommand; Document.prototype.execCommand = function (...a) { window.picked = document.activeElement.value; return run.apply(this, a); }; } }, works);
  await inside.click("#share-instagram");
  await storyDrawn(inside);
  const got = await inside.evaluate(() => ({ said: document.getElementById("share-said").textContent, picked: window.picked, address: document.getElementById("share-address").checkVisibility() && document.getElementById("share-address").textContent, steps: document.getElementById("share-list").textContent, pick: document.getElementById("share-pick").checkVisibility() }));
  if (!/^Press and hold/.test(got.steps) || got.pick || (works ? got.said !== "Your link is copied" || got.picked !== link || got.address : got.said !== "Copy this link first" || got.address !== link)) site.problems.push(`no share sheet: ${JSON.stringify(got)}`);
  await inside.click("#share-back");
  states++;
}
await site.close("nine-greens share", states + 1);
