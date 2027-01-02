// The page behind each shared score, as a chat app reads it: the files alone, no script run. Run with: node --test site/nine-greens/tests/beat.test.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import test from "node:test";
import { PAGES, html } from "../../../scripts/seo/beat-pages.mjs";
import { shareLink } from "../greens.js";
import { LADDER, dareLink } from "../sudden.js";

const SITE = new URL("../../", import.meta.url), DAY = "20270102", GAME = "/nine-greens/";
/** The page at a link on our site, as a plain fetch gives it. */
const fetched = (link) => readFileSync(new URL(`.${new URL(link).pathname}index.html`, SITE), "utf8");
const meta = (page, name) => page.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)">`))?.[1];
/** A card of nine holes that adds up to `putts`. */
const card = (putts) => Array.from({ length: 9 }, (_, k) => Math.floor((putts + k) / 9));

function says(link, title) {
  const page = fetched(link), image = meta(page, "og:image");
  assert.equal(meta(page, "og:title"), title, link);
  assert.ok(image.startsWith("https://doglegdata.com/"), link);
  const png = readFileSync(new URL(`.${new URL(image).pathname}`, SITE));
  assert.equal(png.toString("latin1", 1, 4), "PNG", image);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630], image);
  assert.deepEqual([meta(page, "og:image:width"), meta(page, "og:image:height")], ["1200", "630"], link);
}

test("a shared nine, Major and famous putt say their putts in the chat", () => {
  for (const mode of ["regular", "major"]) for (let putts = 9; putts <= 30; putts++) says(shareLink(mode, DAY, card(putts)), `${putts} putts. ${putts === 9 ? "Match" : "Beat"} that.`);
  for (let n = 1; n <= 9; n++) says(shareLink("famous", DAY, [n]), n === 1 ? "1 putt. Match that." : `${n} putts. Beat that.`);
});

test("a dare says its run", () => {
  for (let made = 1; made <= LADDER.length; made++) says(dareLink({ d: DAY, seed: 5, made }), `${made} in a row. ${made === LADDER.length ? "Match" : "Beat"} that.`);
});

test("a score without a page links to the game itself", () => {
  for (const link of [shareLink("regular", DAY, card(31)), shareLink("major", DAY, card(81)), dareLink({ d: DAY, seed: 5, made: 0 })]) assert.equal(new URL(link).pathname, GAME);
});

test("no page reaches a search result or sends an app to an address without the card", () => {
  const map = readFileSync(new URL("sitemap.xml", SITE), "utf8"), robots = readFileSync(new URL("robots.txt", SITE), "utf8");
  assert.ok(!map.includes("/beat/"));
  assert.ok(!/^Disallow: *\S/m.test(robots), "a crawler that may not open a page never sees its noindex");
  for (const { slug } of PAGES) {
    const page = fetched(`https://doglegdata.com${GAME}beat/${slug}/`);
    assert.equal(meta(page, "robots"), "noindex", slug);
    assert.ok(!/og:url|rel="canonical"/.test(page), slug);
  }
});

test("the pages load nothing, and are what the script writes", () => {
  const folder = new URL("nine-greens/beat/", SITE);
  assert.deepEqual(readdirSync(folder).sort(), PAGES.map((p) => p.slug).sort());
  for (const one of PAGES) {
    const page = readFileSync(new URL(`${one.slug}/index.html`, folder), "utf8");
    assert.equal(page, html(one), "run node scripts/seo/beat-pages.mjs");
    assert.ok(!/<link|\bsrc=|@import|url\(/.test(page), one.slug);
  }
});

test("all the pictures together stay under 1 MB", () => {
  const bytes = PAGES.reduce((sum, { slug }) => sum + statSync(new URL(`nine-greens/beat/${slug}/share.png`, SITE)).size, 0);
  assert.ok(bytes < 1e6, `${bytes} bytes`);
});
