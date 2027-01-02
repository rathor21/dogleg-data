// The answer to the friend whose link a player came from. Run with: node --test site/nine-greens/tests/answer.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { answerTo, askRematch } from "../answer.js";
import { daySeed, nextRun, status } from "../sudden.js";
import { duel } from "../versus.js";

const FIFTEEN = "212122212", SEVENTEEN = "222222221", OTHER_FIFTEEN = "122222121";
const answer = (mine, theirs, mode = "regular") => answerTo(duel(mine, theirs), { mode, day: "January 2" });

test("a win goes out at once, with both totals in the words and on the picture", () => {
  assert.deepEqual(answer(FIFTEEN, SEVENTEEN), { button: "Rub it in", text: "15 putts to your 17. Nine Greens, January 2.", picture: "I won, 15 to 17" });
  assert.match(answer(FIFTEEN, SEVENTEEN, "major").text, /^15 putts to your 17\. The Major on Nine Greens, January 2\.$/);
});

test("a loss and a tie ask for a rematch, and never claim a win", () => {
  assert.deepEqual(answer(SEVENTEEN, FIFTEEN), { button: "Ask for a rematch", rematch: "You got me, 15 to 17. Sudden Death, same putts for both. Your turn:" });
  assert.deepEqual(answer(FIFTEEN, OTHER_FIFTEEN), { button: "Settle it", rematch: "All square at 15. Sudden Death, same putts for both. Your turn:" });
});

test("the run says it is a rematch while one is asked for, and a friend's own dare comes first", () => {
  assert.equal(status(null), "");
  askRematch(answer(SEVENTEEN, FIFTEEN).rematch);
  assert.match(status(null), /Rematch/);
  assert.match(status({ made: 4 }), /A friend holed 4 in a row/);
  askRematch("");
  assert.equal(status(null), "");
});

test("the run of a rematch leaves today's run where it was", () => {
  const today = "20270106";
  for (const kept of [null, { d: today, made: 3, out: false, before: 5 }]) {
    const first = nextRun({ dare: null, kept, today });
    assert.deepEqual([first.daily, first.seed, first.made], [true, daySeed(today), kept?.made ?? 0]);
    askRematch(answer(SEVENTEEN, FIFTEEN).rematch);
    const run = nextRun({ dare: null, kept, today });
    assert.deepEqual([run.daily, run.made, run.d], [false, 0, today]);
    assert.notEqual(run.seed, daySeed(today));
    askRematch("");
    assert.deepEqual(nextRun({ dare: null, kept, today }), first);
  }
});
