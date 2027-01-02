// The board after a run of Sudden Death: how many in a row, against the player's best, real golfers and a friend, and the way back in.
// sudden.js has the rules and the numbers. The button to go again comes first, since that is what the player came to this screen for.
import { getHcp } from "../assets/js/dd.js";
import { oneDecimal, tile } from "./greens.js";
import { openShare } from "./share.js";
import { LADDER, PERFECT, dareLink, dareText, inARow, outFrom, said, versus } from "./sudden.js";
import * as V from "./view.js";

const $ = (id) => document.getElementById(id);
let offer = null; // what the button shares, for the run on screen

const fill = (id, html) => {
  $(id).innerHTML = html;
  $(id).hidden = !html;
};

/**
 * made: putts holed in a row. best: the most so far, this run included. isBest: this run set it. dare: the friend's run or null.
 * pull: the putt that missed, as theirs.js packs it, or "". spot: the last putt of the run. how: what went wrong with it. open: today's nine has no score yet.
 */
export function showRun({ made, best, isBest, dare, seed, day, spot, how, open, pull }) {
  const hcp = getHcp();
  $("run-made").textContent = String(made);
  $("run-unit").textContent = `${made === 1 ? "putt" : "putts"} in a row${isBest ? ". Your best yet" : ""}.`;
  $("run-said").textContent = said(made);
  fill("run-how", V.keep(made === LADDER.length ? PERFECT : `${outFrom(spot, made)} ${how}`));
  fill("run-duel", dare ? versus(made, dare.made) : "");
  $("run-facts").innerHTML = `<li><b>${best}</b>your best</li><li><b>${oneDecimal(inARow("tour"))}</b>Tour pro</li><li><b>${oneDecimal(inARow(hcp))}</b>${hcp ? `${tile(hcp)} handicap` : "scratch golfer"}</li>`;
  const run = { d: day, seed, made, pull };
  offer = { text: dareText(run), link: dareLink(run), card: { mode: "sudden", made, day: V.dayWords(day), course: null, greens: [spot.hole] } };
  $("run-dare").dataset.copy = offer.text;
  $("run-dare").textContent = made ? "Dare a friend to beat it" : "Send the game to a friend";
  $("run-new").hidden = !dare;
  $("run-today").hidden = !open;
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
  // tally.js counts the share by data-copy. The click stops here, or dd.js would copy the words at the same time.
  $("run-dare").addEventListener("click", (e) => {
    e.stopPropagation();
    openShare(offer);
  });
}
