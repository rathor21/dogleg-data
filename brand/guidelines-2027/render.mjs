#!/usr/bin/env node
// Draws board.png from board.html. Needs Playwright (a global install will do) and ffmpeg.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const here = import.meta.dirname, out = path.join(here, "board.png"), raw = path.join(here, ".raw.png");
const globals = execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim();
const { chromium } = createRequire(`${globals}/`)("playwright");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto(pathToFileURL(path.join(here, "board.html")).href);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: raw, fullPage: true });
await browser.close();
// 256 colors with fine dither keeps the photos clean and the file small.
execFileSync("ffmpeg", ["-v", "error", "-y", "-i", raw, "-vf", "split[a][b];[a]palettegen=256[p];[b][p]paletteuse=dither=sierra2_4a", out]);
fs.rmSync(raw);
console.log(out, fs.statSync(out).size);
