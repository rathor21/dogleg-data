// The answer to the friend whose link the player came from: what the big button under a finished nine says, the words it sends, and the rematch.
// Today's nine counts once, so a rematch is a run of Sudden Death: the player sets a number, and the link deals the friend the same putts.
// No page access. after.js puts the answer on the button and run.js sends the rematch.

/**
 * match: what duel() in versus.js gave for two cards of nine holes. day: in words.
 * A win is sent at once: { button, text, picture }. Without one the player has nothing to send yet: { button, rematch }, the words for the run to come.
 */
export function answerTo({ winner, you, friend }, { mode, day }) {
  if (winner === "you") return { button: "Rub it in", text: `${you} putts to your ${friend}. ${mode === "major" ? "The Major on Nine Greens" : "Nine Greens"}, ${day}.`, picture: `I won, ${you} to ${friend}` };
  const [button, score] = winner === "tie" ? ["Settle it", `All square at ${you}.`] : ["Ask for a rematch", `You got me, ${friend} to ${you}.`];
  return { button, rematch: `${score} Sudden Death, same putts for both. Your turn:` };
}

let asked = ""; // the words of the rematch the player is setting a number for. A reload forgets them

/** "" ends it. */
export const askRematch = (words) => { asked = words; };
export const rematch = () => asked;
