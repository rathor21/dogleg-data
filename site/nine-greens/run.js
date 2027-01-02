// The board after a run of Sudden Death: how many in a row, the player's best, a Tour pro and a friend, and the way back in.
// sudden.js has the rules and the numbers. The button to go again is the big one, since that is what the player came to this screen for.
import { prizeHtml } from "./prize.js";
import { reveal } from "./reveal.js";
import { LADDER, PERFECT, PRO, dareText, outFrom, said, versus } from "./sudden.js";

const $ = (id) => document.getElementById(id);
const touch = matchMedia("(pointer: coarse)");
const canSend = () => touch.matches && Boolean(navigator.share);
const SHOWN = 9; // tiles of the ladder, as on a card

const fill = (id, html) => {
  $(id).innerHTML = html;
  $(id).hidden = !html;
};

/** The last putts of the run by length, and the one that ended it. */
function ladder(made) {
  const end = Math.min(made, LADDER.length - 1), from = Math.max(0, end - SHOWN + 1);
  return LADDER.slice(from, end + 1).map((ft, i) => `<li style="--i:${i}" class="${from + i < made ? "is-one" : "is-out"}"><b>${from + i < made ? "1" : "✕"}</b><span>${ft}′</span></li>`).join("");
}

/**
 * made: putts holed in a row. best: the most so far, this run included. isBest: this run set it. dare: the friend's run or null. open: today's nine has no score yet.
 * state: what medals() takes, this run included. before: the best before the run.
 */
export function showRun({ made, best, isBest, dare, seed, day, open, state, before }) {
  $("run-made").textContent = String(made);
  $("run-unit").textContent = "in a row";
  $("run-best").textContent = isBest ? "New best!" : `Best: ${best}`;
  $("run-best").classList.toggle("is-quiet", !isBest);
  $("run-said").textContent = said(made);
  $("run-said").style.setProperty("--letters", said(made).length);
  $("run-how").textContent = made === LADDER.length ? PERFECT : `${outFrom(made)} ${PRO}`;
  $("run-ladder").innerHTML = ladder(made);
  fill("run-duel", dare ? versus(made, dare.made) : "");
  $("run-duel").classList.toggle("is-won", Boolean(dare) && made > dare.made);
  fill("run-prize", prizeHtml({ state, was: { ...state, sudden: before }, next: false }));
  $("run-dare").dataset.copy = dareText({ d: day, seed, made });
  $("run-dare").textContent = made ? "Dare a friend" : "Send it to a friend";
  $("run-new").hidden = !dare;
  $("run-today").hidden = !open;
}

/** The board on screen arrives in beats: the run counts up in the red tile. */
export function revealRun(made, landed) {
  reveal($("run"), { counter: $("run-made"), sums: Array.from({ length: made }, (_, i) => i + 1), landed });
}

/** `again(fresh)` starts a run, on new putts when `fresh`. `today()` opens today's nine. */
export function wireRun({ again, today }) {
  $("run-again").addEventListener("click", () => again(false));
  $("run-new").addEventListener("click", () => again(true));
  $("run-today").addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    today();
  });
  // A phone opens its share sheet. Elsewhere dd.js copies the words, and tally.js counts either by data-copy.
  $("run-dare").addEventListener("click", (e) => {
    if (!canSend()) return;
    e.stopPropagation();
    navigator.share({ text: $("run-dare").dataset.copy }).catch(() => {}); // the player closed the sheet
  });
}
