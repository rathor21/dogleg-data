/*
 * The practice page: reads the address and the controls, then puts the words from words.js on screen.
 * shuffler.js is the model. index.html holds the first shot of the default session until this runs.
 *
 * Address keys: b balls, c clubs, t flags for each club, l handicap level, o order, s the seed of the shuffle,
 * r the results so far as h and m. A link with no l starts at the level of the reader's handicap.
 */

import { flip, getHcp, stepper } from "../assets/js/dd.js";
import { drawRange } from "../assets/js/pictures/range.js";
import { BALLS, BALL_STEP, CLUBS, CLUB_KEYS, LEVELS, MAX_CLUBS, ORDERS, defaultOrder, defaultSeed, stateFromUrl, urlFromState } from "./shuffler.js";
import { sessionOf } from "./view.js";
import { levelOf, words } from "./words.js";

const $ = (id) => document.getElementById(id);
const asked = new URLSearchParams(location.search);
let st = stateFromUrl(location.search);
if (!LEVELS.includes(asked.get("l"))) {
  st.level = levelOf(getHcp());
  if (!ORDERS.includes(asked.get("o"))) st.order = defaultOrder(st.level);
}
if (st.seed === null) {
  const d = new Date();
  st.seed = defaultSeed(d.getFullYear(), d.getMonth() + 1, d.getDate());
}
let sess = sessionOf(st);
let wiped = null; // { state, from }: the session a new setting cleared, kept until the next result
let doneAt = 0, range;

// ---------------------------------------------------------------- the page

function render() {
  const w = words(st, sess);
  const before = $("shot").querySelector(".tile")?.textContent;
  $("shot").innerHTML = w.answer();
  const tile = $("shot").querySelector(".tile");
  if (range && tile.textContent !== before) flip(tile);
  $("facts").innerHTML = w.facts();
  $("facts").hidden = w.v.done;
  $("caution").textContent = w.caution();
  $("hit-btn").hidden = $("miss-btn").hidden = w.v.done;
  $("new-btn").hidden = !w.v.done;
  $("undo-btn").hidden = !st.results;
  $("next-up").innerHTML = w.upcoming();
  $("next-up").hidden = $("up-h").hidden = !$("next-up").children.length;
  if (range) range(w.picture());
  else range = drawRange($("range"), w.picture());

  balls.set(st.balls);
  for (const [id, key, value] of [["order", "v", st.order], ["presets", "b", st.balls], ["targets", "v", st.targets], ["level", "v", st.level]]) {
    for (const b of $(id).children) b.setAttribute("aria-pressed", String(b.dataset[key] === String(value)));
  }
  for (const b of $("clubs").children) b.setAttribute("aria-pressed", String(st.clubs.includes(b.dataset.c)));
  $("clubs-count").textContent = w.v.clubs_count;
  $("order-note").innerHTML = $("strip-note").innerHTML = w.orderNote;
  $("default-note").innerHTML = w.defaultNote;
  $("seed").textContent = w.seed;
  const n = st.results.length;
  $("wipe").hidden = !n;
  $("wipe").textContent = `A new setting starts a new list and clears your ${n === 1 ? "result" : `${n} results`}. You can bring ${n === 1 ? "it" : "them"} back.`;
  for (const box of document.querySelectorAll("[data-restore]")) {
    const on = wiped?.from === box.dataset.restore;
    box.hidden = !on;
    const k = wiped?.state.results.length;
    box.innerHTML = on ? `<span role="status">New list. Your last session had ${k} result${k === 1 ? "" : "s"}.</span><button type="button" class="btn is-plain" data-back>Bring it back</button>` : "";
  }

  $("score-lead").textContent = w.summary;
  $("score-table").innerHTML = w.score();
  $("strip-lead").innerHTML = w.stripLine;
  $("parts").innerHTML = w.strip();
  $("print-list").innerHTML = w.print();
  for (const tr of $("why-body").children) {
    const on = tr.dataset.level === st.level;
    tr.classList.toggle("is-on", on);
    tr.lastElementChild.textContent = on ? "You" : "";
  }
  history.replaceState(history.state, "", `?${urlFromState(st)}${location.hash}`);
}

// ---------------------------------------------------------------- hit, miss, undo, new session

function log(letter) {
  if (st.results.length >= st.balls) return;
  st.results += letter;
  wiped = null;
  render();
  if (st.results.length < st.balls) return;
  doneAt = Date.now(); // Hit and Miss are gone, so the focus moves to the result
  $("shot").focus({ preventScroll: true });
}
$("hit-btn").addEventListener("click", () => log("h"));
$("miss-btn").addEventListener("click", () => log("m"));
$("undo-btn").addEventListener("click", () => {
  st.results = st.results.slice(0, -1);
  render();
  if (!st.results) $("hit-btn").focus({ preventScroll: true });
});

// A new setting starts a new list at ball 1. The session it clears stays one tap away until the next result.
function change(patch, from = "setup") {
  if (st.results) wiped = { state: st, from };
  st = { ...st, ...patch, results: "" };
  sess = sessionOf(st);
  $("again-msg").textContent = "";
  render();
}
function newSeed() {
  let s;
  do s = 1 + Math.floor(Math.random() * 999999); while (s === st.seed);
  return s;
}
$("new-btn").addEventListener("click", () => {
  if (Date.now() - doneAt < 600) return; // the second half of a double tap on the last ball
  change({ seed: newSeed() }, "answer");
  $("shot").focus({ preventScroll: true });
});
document.addEventListener("click", (e) => {
  if (!e.target.closest("[data-back]")) return;
  st = wiped.state;
  sess = sessionOf(st);
  wiped = null;
  render();
  $("shot").focus({ preventScroll: true });
});

// ---------------------------------------------------------------- the setup

const balls = stepper($("balls"), {
  value: st.balls, min: BALLS[0], max: BALLS[1], step: BALL_STEP, label: "Number of balls",
  onChange(n) {
    const five = Math.round(n / BALL_STEP) * BALL_STEP; // the list deals in fives
    if (five !== st.balls) change({ balls: five }, "answer");
    else if (five !== n) balls.set(five);
  },
});
$("clubs").innerHTML = CLUBS.map(([k, name]) => `<button type="button" class="btn is-plain" data-c="${k}">${name}</button>`).join("");
$("clubs").addEventListener("click", (e) => {
  const k = e.target.closest("[data-c]")?.dataset.c;
  if (!k) return;
  const on = st.clubs.includes(k);
  const problem = on && st.clubs.length === 1 ? "Keep one club or more." : !on && st.clubs.length === MAX_CLUBS ? `${MAX_CLUBS} clubs is the most. Take one out first.` : "";
  $("clubs-err").textContent = problem;
  if (!problem) change({ clubs: CLUB_KEYS.filter((c) => (c === k ? !on : st.clubs.includes(c))) });
});
const pick = (id, fn) => $(id).addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b && b.getAttribute("aria-pressed") !== "true") fn(b.dataset.v ?? b.dataset.b);
});
pick("order", (x) => change({ order: x }, "answer"));
pick("presets", (x) => change({ balls: Number(x) }));
pick("targets", (x) => change({ targets: Number(x) }));
// A reader still on the old level's starting order moves to the new level's. An order they picked stays.
pick("level", (x) => change({ level: x, order: st.order === defaultOrder(st.level) ? defaultOrder(x) : st.order }));
$("again-btn").addEventListener("click", () => {
  change({ seed: newSeed() });
  $("again-msg").textContent = st.order === "blocked" ? "Blocked order stays the same for every seed." : "New order, same setup.";
});

render();
