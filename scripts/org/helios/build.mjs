#!/usr/bin/env node
// Joins src/ into helios.html, one file that opens from disk.
//   node scripts/org/helios/build.mjs

import { readFileSync, writeFileSync } from "node:fs";

const src = (name) => readFileSync(new URL(`./src/${name}`, import.meta.url), "utf8");
const MODULES = ["ledger.js", "live.js", "audio.js", "scene.js", "hud.js", "main.js"];

// Each module becomes a stretch of one script, so names must not repeat across files.
const names = new Map();
for (const file of MODULES) {
  for (const [, name] of src(file).matchAll(/^(?:export )?(?:async )?(?:function\*?|const|let|class) ([\w$]+)/gm)) {
    if (names.has(name)) throw new Error(`"${name}" is a top-level name in both ${names.get(name)} and ${file}`);
    names.set(name, file);
  }
}
const script = MODULES.map((file) => src(file).replace(/^import .* from "\.\/.*";\n/gm, "").replace(/^export /gm, ""))
  .join("\n")
  .replace("/*DATA*/ null", () => src("data.json").trim().replace(/</g, "\\u003c"));
if (/^(import|export) /m.test(script)) throw new Error("an import or export spans more than one line");

const page = src("index.html").replace("/*STYLE*/", () => src("style.css")).replace("/*SCRIPT*/", () => script);
writeFileSync(new URL("./helios.html", import.meta.url), page);
console.log(`helios.html, ${Math.round(page.length / 1024)} KB`);
