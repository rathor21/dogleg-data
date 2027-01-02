// The buttons, folds and named links of the games, by the names site/assets/js/tally.js counts them under. The report lists the ones nobody uses, and
// scripts/org/test/features.test.mjs fails on one without a name, so no feature of a game ships uncounted.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = fileURLToPath(new URL("../../site", import.meta.url));
export const GAMES = ["nine-greens", "games"]; // the folders that hold games

/** Every button, fold and named link in a file, HTML or a script that writes HTML: { tag, name, filled, share }. name is null without one. A name that a script fills in is no name, and `filled` says so: it could carry what a player did. */
export function controls(text) {
  const made = [...text.matchAll(/createElement\("(?:button|details)"\).*/g)].map(([line]) => ({ tag: line, name: null, filled: false, share: false }));
  return [...text.matchAll(/<(?:button|details|a)\b(?:\$\{[^}]*\}|\$(?!\{)|[^>$])*>/g)].map(([tag]) => {
    const value = (key) => new RegExp(`\\s${key}="([^"]*)"`).exec(tag)?.[1], name = value("data-feature") || value("id") || null, filled = Boolean(name?.includes("${"));
    return { tag, filled, name: filled ? null : name, share: /\sdata-copy\b/.test(tag) };
  }).filter((c) => c.name || c.filled || !c.tag.startsWith("<a")).concat(made); // most links only lead somewhere
}

/** The controls in these folders of the site, or in all of it, with the file each is in. A share button counts as a share, so it is left out. */
export function siteControls(dirs = ["."], site = SITE) {
  const files = dirs.filter((dir) => existsSync(join(site, dir))).flatMap((dir) => readdirSync(join(site, dir), { recursive: true }).map((file) => join(dir, file)));
  return files.filter((file) => /\.(html|js)$/.test(file) && !/(^|\/)tests\//.test(file))
    .flatMap((file) => controls(readFileSync(join(site, file), "utf8")).filter((c) => !c.share).map((c) => ({ file, ...c })));
}

export const gameFeatures = (site) => [...new Set(siteControls(GAMES, site).map((c) => c.name).filter(Boolean))].sort();
