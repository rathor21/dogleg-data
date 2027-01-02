// Wires the page: the green, the picture that stays on screen, and the five steps that scroll past it.
import "../assets/js/dd.js"; // the copy buttons and the visit count
import { dayEntry } from "../nine-greens/greens.js";
import { loadGame, loadJson } from "../nine-greens/course.js";
import { openMemory } from "../nine-greens/memory.js";
import { createPicture } from "./picture.js";
import * as V from "./view.js";

const $ = (id) => document.getElementById(id);
const greens = JSON.parse($("greens").textContent), steps = [...document.querySelectorAll(".stop")];
const still = matchMedia("(prefers-reduced-motion: reduce)"), picture = createPicture($("picture"));
let green = V.pick(greens, location.search), turn = 0, said = -1;

/** Where the reader is, 0 to 4. A step holds its picture while it is read, and the next one comes in between the two. */
function place() {
  const line = innerHeight * (matchMedia("(max-width: 860px)").matches ? 0.78 : 0.55), tops = steps.map((s) => s.getBoundingClientRect().top);
  const k = Math.max(0, tops.findLastIndex((t) => t <= line));
  if (k === steps.length - 1) return k;
  const t = 1 - (tops[k + 1] - line) / (innerHeight * 0.25);
  return k + (still.matches ? 0 : Math.max(0, Math.min(1, t)));
}

function follow() {
  const at = place(), k = Math.round(at);
  picture.step(at);
  if (k === said) return;
  said = k;
  $("picture").setAttribute("aria-label", V.pictures(green)[k]);
}

/** Loads a green and prints its words. `file` and `index` name its hole, `row` its words. */
async function open(row) {
  const mine = ++turn;
  const { holes } = await loadGame("major", { major: `${row.slug}-front` }, new Map()); // a nine as it is in its file, with no famous putt on the 9th
  if (mine !== turn) return;
  green = row;
  $("heights").textContent = row.heights;
  $("unit").textContent = V.unit(row);
  V.figures(row).forEach((text, i) => { $("facts").children[i].firstChild.textContent = text; });
  $("source").textContent = V.source(row);
  picture.show(holes[row.index]);
  said = -1;
  follow();
  $("app-error").hidden = true;
}

const fail = () => { $("app-error").hidden = false; };

/** The course of today's nine, once the reader has putted there. A link that names a green wins. */
async function playedToday() {
  if (new URLSearchParams(location.search).has("c")) return null;
  const d = new Date(), day = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const memory = openMemory();
  if (!memory.round(day, "regular")?.holes.length) return null;
  const entry = dayEntry(await loadJson("days"), day);
  return greens.find((g) => g.course === entry.course) ?? null;
}

$("green").addEventListener("change", (e) => {
  const row = greens.find((g) => g.slug === e.target.value), url = new URL(location.href);
  url.searchParams.set("c", row.slug);
  history.replaceState(null, "", url);
  open(row).catch(fail);
});

let asked = false;
addEventListener("scroll", () => {
  if (asked) return;
  asked = true;
  requestAnimationFrame(() => { asked = false; follow(); });
}, { passive: true });
new ResizeObserver(() => { picture.resize(); follow(); }).observe($("picture"));
still.addEventListener("change", follow);

green = (await playedToday().catch(() => null)) ?? green;
$("green").value = green.slug;
await open(green).catch(fail);
