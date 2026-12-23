/*
 * The make-putt page: reads the address and the controls, then puts the words from words.js on screen.
 * makeputt.js is the model. index.html holds the 8-foot, handicap 15 answer until this runs.
 *
 * Address keys: d putt length in feet, h handicap, m=1 meters, v=1 the answer shows, g a guess in percent,
 * read here and never written back. A link that sets d with no v and no g asks for a guess first. That is
 * what the old page did, and it is how a coach sends a putt to a student.
 */

import { HCP_MAX, flip, handicap, numberField, stepper } from "../assets/js/dd.js";
import { drawGreen } from "../assets/js/pictures/green.js";
import { drawCurve } from "./curve.js";
import { parseQuery, toQuery } from "./view.js";
import { FT_M, LENGTH_FT, words } from "./words.js";

const $ = (id) => document.getElementById(id);
const HIDE = ["guess-hide", "drill-hide"]; // the same button in two folds
const query = new URLSearchParams(location.search);
const asked = parseQuery(location.search);

let { d, m: metric, g: guess } = asked;
let hidden = guess === null && !asked.v && (query.has("d") || query.has("v"));
let h, green, curve;

// ---------------------------------------------------------------- the page

function put(id, html) {
  const el = $(id);
  const before = el.querySelector(".tile")?.textContent;
  el.innerHTML = html;
  const tile = el.querySelector(".tile");
  if (green && tile && tile.textContent !== before) flip(tile);
}

function render() {
  const w = words({ d, h, metric, hidden, guess });
  put("answer", w.answer());
  put("ladder-table", w.ladder());
  put("counted", w.counted());
  put("half-table", w.half());
  put("three-table", w.three());
  put("drill-steps", w.drill());
  $("guess-result").textContent = w.guessText();
  $("guess-ask").textContent = `Out of 100 putts from ${w.long(d)}, how many go in for ${h === 0 ? "a scratch golfer" : "your handicap"}?`;
  for (const id of HIDE) $(id).textContent = hidden ? "Show the answer" : "Hide the answer";
  $("length-unit").textContent = metric ? "in meters" : "in feet";
  $("curve-title").textContent = w.chartTitle;
  $("curve-note").textContent = w.chartNote;
  const chart = { alt: `Make percent by putt length. ${w.chartTitle}`, ft: d, h, metric, reader: !hidden, steps: w.steps };
  if (green) { green(w.green()); curve(chart); } else {
    green = drawGreen($("green"), w.green());
    curve = drawCurve($("chart"), chart);
  }
  for (const b of $("units").children) b.setAttribute("aria-pressed", String((b.dataset.unit === "m") === metric));
  history.replaceState(history.state, "", `?${toQuery({ d, h, m: metric, v: !hidden, g: null })}${location.hash}`);
}

// ---------------------------------------------------------------- guess first

const box = numberField($("guess-in"), { min: 0, max: 100 });
function dropGuess() {
  guess = null;
  box.set("");
}
function check() {
  if (box.value === null) return $("guess-in").focus();
  guess = box.value;
  hidden = false;
  render();
}
function setHidden(next) {
  hidden = next;
  if (hidden) dropGuess();
  render();
}
if (guess !== null) box.set(String(guess));
$("guess").open = hidden || guess !== null;
$("guess-check").addEventListener("click", check);
$("guess-in").addEventListener("keydown", (e) => { if (e.key === "Enter") check(); });
for (const id of HIDE) $(id).addEventListener("click", () => setHidden(!hidden));
$("answer").addEventListener("click", (e) => {
  if (!e.target.closest("[data-answer]")) return;
  setHidden(false);
  $("answer").focus(); // the button that had the focus is gone
});

// ---------------------------------------------------------------- putt length and handicap

// The length stays in feet. The control shows it in the reader's unit.
function buildLength() {
  const [min, max] = LENGTH_FT.map((ft) => (metric ? Number((ft * FT_M).toFixed(1)) : ft));
  $("length").replaceChildren();
  stepper($("length"), {
    value: metric ? d * FT_M : d, min, max, step: metric ? 0.1 : 1, decimals: 1, label: `Putt length in ${metric ? "meters" : "feet"}`,
    onChange(v) {
      d = Math.min(LENGTH_FT[1], Math.max(LENGTH_FT[0], metric ? Number((v / FT_M).toFixed(6)) : v));
      dropGuess();
      render();
    },
  });
}
buildLength();
for (const b of $("units").children) {
  b.addEventListener("click", () => {
    metric = b.dataset.unit === "m";
    buildLength();
    render();
  });
}

handicap($("hcp"), {
  onChange(next) {
    if (h !== undefined) {
      dropGuess();
      $("too-high").hidden = true;
    } else if (asked.h > HCP_MAX) {
      $("too-high").textContent = `This link asked for a ${asked.h} handicap. Our numbers stop at ${HCP_MAX}, so this is a ${HCP_MAX} handicap.`;
      $("too-high").hidden = false;
    }
    h = next;
    render();
  },
});
