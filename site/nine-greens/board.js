// The parts around the view: the sign with the course and the hole, the card of holes, the story before a famous putt.
import { flip } from "../assets/js/dd.js";
import { PLACES } from "./places.js";
import { ARROW, MOST_ARROWS } from "./slopes.js";
import * as V from "./view.js";

const $ = (id) => document.getElementById(id);

/** The sign flips where the course changes: on each hole of a Saturday, and at the famous 9th. */
export function showSign({ mode, k, hole }) {
  const s = V.sign({ mode, k, hole }), was = $("sign-course").textContent;
  $("sign-word").textContent = s.word;
  $("sign-hole").textContent = s.number;
  $("sign-course").textContent = s.course;
  $("sign-course").classList.toggle("is-long", s.course.length > 18);
  $("hole-said").textContent = `${s.word} ${s.number}, ${s.course}. `;
  if (was && was !== s.course) flip($("sign-course").parentElement);
  $("hole-cap").innerHTML = V.keep(`${hole.famous ? `The ${V.nth(hole.number)} at ${s.course}` : `Hole ${hole.number}`}, par ${hole.par}, about ${Math.round(hole.yards / 5) * 5} yards.`);
  $("fact").textContent = hole.famous ? "We set the ball and the hole from reports of the putt." : PLACES[s.course]?.fact ?? "";
}

/** The gauge beside the length: arrows up or down as on the green, as many and in the same color, and a word. `climb` is from slopes.js. None for a level putt. */
export function showClimb({ up, step }) {
  $("climb").hidden = !step;
  $("putt").dataset.step = step;
  if (!step) return;
  const arrow = (k) => `<path d="M${k * 13 + 3} ${up > 0 ? 11 : 3}l5 ${up > 0 ? -8 : 8} 5 ${up > 0 ? 8 : -8}"${k < step ? ` stroke="${ARROW[step]}"` : ""}/>`;
  $("climb").innerHTML = `<svg viewBox="0 0 55 14" aria-hidden="true">${Array.from({ length: MOST_ARROWS }, (_, k) => arrow(k)).join("")}</svg><span>${V.STEEP[step]}</span>`;
}

/** The story before a famous putt lies over the view until the player takes the putt on. Null takes it away. */
export function showTale(story) {
  $("tale").hidden = !story;
  $("play").inert = $("act").inert = Boolean(story);
  if (story) for (const [part, text] of Object.entries(story)) $(`tale-${part}`).textContent = text;
}

/** Ends of a run: a one-putt beside another has no edge on that side, so the two join up. */
const joins = (ones, i) => (!ones[i] ? "" : ` is-one${ones[i - 1] ? " joins-left" : ""}${ones[i + 1] ? " joins-right" : ""}`);

/** A slot for each hole, filled with its putts once they are in. `k` is the hole in play. */
export function showCard({ mode, nine, round, k }) {
  if (mode === "sudden") return showLadder({ nine, k, made: round.holes.filter((h) => h.holed).length });
  const many = nine.holes.length, total = V.soFar(round.holes.map((h) => h.n).concat(round.strokes));
  $("so-far").textContent = total.putts;
  $("so-far-word").textContent = total.word;
  $("card").hidden = many === 1;
  $("card").style.setProperty("--n", many);
  const made = nine.holes.map((_, i) => round.holes[i]?.n === 1);
  $("card").innerHTML = nine.holes.map((h, i) => {
    const n = round.holes[i]?.n, now = i === k, name = mode === "practice" ? `Putt ${i + 1}` : `Hole ${V.onCard(h)}`, ft = nine.lengths[i];
    const words = `${name}, ${ft} ft${n ? `, ${n} ${n === 1 ? "putt" : "putts"}` : ""}`;
    return `<li class="${now ? "is-now" : ""}${n ? " is-in" : ""}${now && n ? " is-new" : ""}${joins(made, i)}"><span class="sr-only">${words}</span><b aria-hidden="true">${n ?? (now ? "•".repeat(round.strokes) : "")}</b></li>`;
  }).join("");
}

const WINDOW = 9, AHEAD = 4; // tiles on the card, and how many of them are still to come

/** The card of a run: the putts around the one in play by their feet, each a foot longer. The ones holed join up. */
function showLadder({ nine, k, made }) {
  const from = Math.max(0, Math.min(k + AHEAD + 1 - WINDOW, nine.holes.length - WINDOW));
  $("so-far").textContent = String(made);
  $("so-far-word").textContent = "in a row";
  $("card").hidden = false;
  $("card").style.setProperty("--n", WINDOW);
  $("card").innerHTML = nine.lengths.slice(from, from + WINDOW).map((ft, i) => {
    const at = from + i, holed = at < made, now = at === k;
    return `<li class="${now ? "is-now" : ""}${now && holed ? " is-new" : ""}${holed ? " is-in" : ""}${joins({ [at - 1]: at > 0 && at - 1 < made, [at]: holed, [at + 1]: at + 1 < made }, at)}"><span class="sr-only">Putt ${at + 1}, ${ft} ft${holed ? ", holed" : ""}</span><b aria-hidden="true">${ft}′</b></li>`;
  }).join("");
}

/** The row of games. Each button says what a tap does or how its game went today: `states` holds what gameState() gave, by mode. */
export function showGames(states) {
  for (const b of $("modes").children) {
    const { state, words } = states[b.dataset.mode], opened = b.dataset.state === "locked" && state !== "locked", label = b.querySelector("span");
    b.dataset.state = state;
    if (label.textContent !== words) label.textContent = words;
    if (opened) flip(b);
  }
}
