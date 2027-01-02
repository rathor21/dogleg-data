// The board after a run of Sudden Death: how many in a row, the player's best, a Tour pro and a friend, and the way back in.
// sudden.js has the rules and the numbers. The button to go again is the big one, since that is what the player came to this screen for.
import { askRematch, rematch } from "./answer.js";
import { prizeOf } from "./prize.js";
import { reveal } from "./reveal.js";
import { openShare } from "./share.js";
import { LADDER, PERFECT, PRO, dareLink, dareText, outFrom, said, versus } from "./sudden.js";
import { dayWords } from "./view.js";

const $ = (id) => document.getElementById(id);
const SHOWN = 9; // tiles of the ladder, as on a card
let offer = null; // what the button shares, for the run on screen

const fill = (id, html) => {
  $(id).innerHTML = html;
  $(id).hidden = !html;
};

/** The last putts of the run by length, and the one that ended it. */
function ladder(made) {
  const end = Math.min(made, LADDER.length - 1), from = Math.max(0, end - SHOWN + 1);
  return LADDER.slice(from, end + 1).map((ft, i) => `<li style="--i:${i}" class="${from + i < made ? "is-one" : "is-out"}"><b>${from + i < made ? "1" : "✕"}</b><span>${ft}′</span></li>`).join("");
}

/** A word over the board, such as why The Major is locked. */
export const showRunNote = (html) => fill("run-note", html);

/**
 * made: putts holed in a row. best: the most so far, this run included. isBest: this run set it. dare: the friend's run or null. open: today's nine has no score yet.
 * daily: this is today's run, the one everybody gets. waits: today's run has still to be played.
 * pull: the putt that missed, as theirs.js packs it, or "". green: the one the run ended on, for the picture.
 * state: what medals() takes, this run included. before: the best before the run.
 */
export function showRun({ made, best, isBest, dare, daily, waits, seed, day, open, pull, green, state, before }) {
  showRunNote("");
  $("run-made").textContent = String(made);
  $("run-unit").textContent = "in a row";
  const news = isBest && (before > 0 || made > 2); // a first run of one is no news
  $("run-best").textContent = news ? "New best!" : `Best: ${best}`;
  $("run-best").classList.toggle("is-quiet", !news);
  $("run-day").hidden = !daily;
  $("run-said").textContent = said(made);
  $("run-said").style.setProperty("--letters", said(made).length);
  $("run-how").textContent = made === LADDER.length ? PERFECT : `${outFrom(made)} ${PRO}`;
  $("run-ladder").innerHTML = ladder(made);
  fill("run-duel", dare ? versus(made, dare.made) : "");
  $("run-duel").classList.toggle("is-won", Boolean(dare) && made > dare.made);
  fill("run-prize", prizeOf({ state, was: { ...state, sudden: before }, next: false }).html);
  const run = { d: day, seed, made, pull, daily };
  const back = made > 0 && rematch(); // a run of none has no number to beat, so the rematch waits for the next one
  offer = { text: back ? `${back}\n${dareLink(run)}` : dareText(run), link: dareLink(run), card: { mode: "sudden", made, day: dayWords(day), course: null, greens: [green] } };
  $("run-dare").dataset.copy = offer.text;
  $("run-dare").textContent = back ? "Send the rematch" : made ? "Dare a friend" : "Send it to a friend";
  $("run-new").textContent = waits ? "Play today's run" : "Play new putts";
  $("run-new").hidden = !dare && !(rematch() && waits);
  $("run-today").hidden = !open;
}

/** The board on screen arrives in beats: the run counts up in the red tile. */
export function revealRun(made, landed) {
  reveal($("run"), { counter: $("run-made"), sums: Array.from({ length: made }, (_, i) => i + 1), landed });
}

/** `again(fresh)` starts a run, and without the friend's putts or a rematch when `fresh`. `today()` opens today's nine. */
export function wireRun({ again, today }) {
  $("run-again").addEventListener("click", () => again(false));
  $("run-new").addEventListener("click", () => {
    askRematch("");
    again(true);
  });
  $("run-today").addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    today();
  });
  // tally.js counts the share by data-copy. The click stops here, or dd.js would copy the words at the same time.
  $("run-dare").addEventListener("click", (e) => {
    e.stopPropagation();
    openShare(offer);
  });
}
