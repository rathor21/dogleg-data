// The parts around the view: the sign with the course and the hole, the card of holes, the story before a famous putt.
import { flip } from "../assets/js/dd.js";
import { PLACES } from "./places.js";
import * as V from "./view.js";

const $ = (id) => document.getElementById(id);

/** The sign flips where the course changes: on each hole of a Saturday, and at the famous 9th. */
export function showSign({ mode, k, hole }) {
  const s = V.sign({ mode, k, hole }), was = $("sign-course").textContent;
  $("sign-word").textContent = s.word;
  $("sign-hole").textContent = s.number;
  $("sign-course").textContent = s.course;
  $("sign-course").classList.toggle("is-long", s.course.length > 18);
  $("sign-place").textContent = hole.famous?.place ?? PLACES[s.course]?.city ?? "";
  $("hole-said").textContent = `${s.word} ${s.number}, ${s.course}. `;
  if (was && was !== s.course) flip($("sign-course").parentElement);
  $("hole-cap").innerHTML = V.keep(`${hole.famous ? `The ${V.nth(hole.number)} at ${s.course}` : `Hole ${hole.number}`}, par ${hole.par}, about ${Math.round(hole.yards / 5) * 5} yards. The red ring marks the green.`);
  $("fact").textContent = hole.famous ? "We set the ball and the hole from reports of the putt." : PLACES[s.course]?.fact ?? "";
}

/** The story before a famous putt lies over the view until the player takes the putt on. Null takes it away. */
export function showTale(story) {
  $("tale").hidden = !story;
  $("play").inert = $("act").inert = Boolean(story);
  if (story) for (const [part, text] of Object.entries(story)) $(`tale-${part}`).textContent = text;
}

/** A tile for each hole: the putts, the length, and `ones`, how many of 100 one-putted it. `k` is the hole in play, -1 after the round. */
export function showCard({ mode, nine, round, k, ones = null }) {
  const over = k < 0, box = $(over ? "card-after" : "card"), many = nine.holes.length, total = V.soFar(round.holes.map((h) => h.n).concat(round.strokes));
  $("so-far").textContent = total.putts;
  $("so-far-word").textContent = total.word;
  $("card").hidden = over || many === 1;
  $("card-after").hidden = !over || many === 1;
  box.style.setProperty("--n", many);
  box.innerHTML = nine.holes.map((h, i) => {
    const n = round.holes[i]?.n, now = i === k, name = mode === "practice" ? `Putt ${i + 1}` : `Hole ${V.onCard(h)}`, ft = nine.lengths[i];
    const words = `${name}, ${ft} ft${n ? `, ${n} ${n === 1 ? "putt" : "putts"}` : ""}${ones ? `, ${ones[i]} of 100 one-putted it` : ""}`;
    return `<li class="${now ? "is-now" : ""}${n === 1 ? " is-one" : ""}"><span class="sr-only">${words}</span><b aria-hidden="true">${n ?? (now ? "·".repeat(round.strokes) : "")}</b><span aria-hidden="true">${ft}′</span>${ones ? `<i aria-hidden="true">${ones[i]}</i>` : ""}</li>`;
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

const BURST_MS = 900;

/** One short burst over the view, in the color of the flag. */
export function burst(color) {
  const box = document.createElement("div");
  box.className = "burst";
  box.ariaHidden = "true";
  for (let k = 0; k < 24; k++) {
    const bit = box.appendChild(document.createElement("i")), a = k * Math.PI / 12, far = 70 + 45 * (k % 3), x = Math.cos(a) * far * 1.4, y = Math.sin(a) * far;
    bit.style.background = color;
    bit.animate([{ transform: "none", opacity: 1 }, { opacity: 1, offset: 0.6 }, { transform: `translate(${x}px,${y + 30}px) rotate(${k * 50}deg)`, opacity: 0 }], { duration: BURST_MS, easing: "cubic-bezier(.1,.7,.3,1)", fill: "forwards" });
  }
  $("play").append(box);
  setTimeout(() => box.remove(), BURST_MS);
}
