// A friend's card makes the round a match: the heading says what to beat, and a flag says who is up after each hole. versus.js has the count and the words.
// A name here is text that somebody else typed, so it goes on the page as text.
import { dareHead, standingAfter, standingWords } from "./versus.js";

const $ = (id) => document.getElementById(id);
const QUESTION = $("question").textContent;

/** The heading for a `foe`, { card, name }, or the game's own question for null. `first` is the first hole, where the heading takes the place of the empty card. */
export function showDare(foe, first = false) {
  $("game").classList.toggle("is-match", Boolean(foe));
  $("game").classList.toggle("is-dared", Boolean(foe) && first);
  $("question").textContent = foe ? dareHead(foe) : QUESTION;
  $("question").style.setProperty("--letters", $("question").textContent.length);
}

/** The flag for the holes played so far, or null before there is anything to say. `settled` is true when a putt has just ended: only then may the flag pop. */
export function standingFlag(foe, scores, strokes, settled) {
  const at = standingAfter(scores, foe.card, strokes), words = at && standingWords(at, foe.name);
  if (!words) return null;
  const flag = document.createElement("b");
  flag.className = ["flag", at.toWin ? "is-to-win" : at.up > 0 && "is-up", settled && !strokes && at.taken && "is-new"].filter(Boolean).join(" ");
  flag.textContent = words;
  return flag;
}
