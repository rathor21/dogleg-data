// The screen after a round: the red tile, the numbers beside it, the picture, sharing, and "You vs. everyone".
import { rankLine, shareText } from "./greens.js";
import { stopsPicture } from "./maps.js";
import * as V from "./view.js";

const $ = (id) => document.getElementById(id);
const SITE = "https://doglegdata.com/nine-greens/";

/** round: the finished round. missFt: how far its first putts missed, null on an example. note: a line on what counted. */
export function showResult({ mode, day, course, round, missFt, tint, note, average, opened }) {
  const scores = round.holes.map((h) => h.n), r = V.result({ mode, scores, missFt, course });
  $("level").textContent = r.tile;
  $("level").classList.toggle("is-long", r.tile.length > 3);
  $("unit").innerHTML = V.keep(r.line);
  $("nickname").textContent = r.name;
  $("nickname").hidden = r.name.toLowerCase() === r.tile.toLowerCase(); // "Tour pro" on the tile says it, so the tagline takes the big type
  $("tagline").textContent = r.tagline;
  $("facts").innerHTML = V.facts({ ...r, left: V.missFeet(round.holes) });
  $("misses").innerHTML = V.missLine(round.holes);
  $("average").innerHTML = V.keep([opened ? V.unlockLine(opened) : "", average].filter(Boolean).join(" "));
  $("counted").textContent = note;
  for (const id of ["misses", "average", "counted"]) $(id).hidden = !$(id).textContent;
  $("share").dataset.copy = shareText(mode, scores, day, missFt, course);
  $("challenge").dataset.copy = `${SITE}?d=${day}${mode === "major" ? "&m=major" : ""}`;
  drawStops(round, tint);
}

export function drawStops(round, tint) {
  const box = $("stops");
  if (!box) return; // the share cards keep the score board and drop the rest
  const W = Math.round(box.clientWidth), H = Math.round(box.clientHeight);
  if (W && H) box.innerHTML = stopsPicture(round.holes, W, H, tint);
}

/** The rank, once the score service has answered. Without an answer the page stays as it is. */
export function showRank(round, leaveOut) {
  const { rank, holes } = round, enough = rank && rank.rounds >= 50;
  $("rank").hidden = !rank && !leaveOut;
  $("rank-line").textContent = rank ? rankLine(holes.reduce((a, h) => a + h.n, 0), rank.totals) + (enough ? "." : "") : "Your score stays in this browser.";
  $("rank-more").textContent = enough ? `${V.roundsLine(rank.rounds)} ${V.ONES_NOTE}` : "";
  $("stored").hidden = !rank;
  return enough ? rank.one_putts.map((n) => Math.min(100, Math.round(100 * n / rank.rounds))) : null;
}

/** A phone opens its share sheet. Everywhere else dd.js copies the text. */
$("share").addEventListener("click", (e) => {
  if (!navigator.share || !matchMedia("(pointer: coarse)").matches) return;
  e.stopPropagation();
  navigator.share({ text: $("share").dataset.copy }).catch(() => {});
});
