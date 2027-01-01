import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { fileURLToPath } from "node:url";

import { gameFiles, stamped } from "../../seo/game-files.mjs";

const site = fileURLToPath(new URL("../../../site", import.meta.url));

it("Nine Greens lists the hash of each script as it is now", () => {
  const same = readFileSync(`${site}/nine-greens/index.html`, "utf8") === stamped(site);
  assert.ok(same, "a script the game loads has changed: run node scripts/seo/game-files.mjs and commit site/nine-greens/index.html");
});

it("the list holds what the game loads at once, late and from other folders", () => {
  const files = gameFiles(site);
  for (const f of ["nine-greens/play.js", "nine-greens/service.js", "nine-greens/gl/view3d.js", "nine-greens/finish/opening.js", "assets/js/dd.js", "make-putt/makeputt.js"]) assert.ok(files.includes(f), f);
});
