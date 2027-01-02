// The aim in a golfer's words. `leftIn` is inches left of the middle of the hole, minus is right of it.
// Cups count from the edge of the hole, as three of the four caddies and teachers in S44 do. Inches count from the middle.
// These say where a line points or how far to move it. They never say where to aim.

const CUP = 4.25, EDGE = CUP / 2; // inches: the width of a hole, and from its middle to its edge
const HALVES = 3; // cups counted in halves. Past that, whole cups
const MOST = 40; // cups. The widest putt in the game starts 33 cups out, so past this the number says nothing
const FEET_FROM = 23.5; // inches, then feet
const HOLD = 0.25; // of a step: how far past its boundary a word on the tag stays

const halfUp = (x) => Math.floor(x + 0.5);
const side = (x) => (x > 0 ? "left" : "right");
const cups = (n) => `${n % 1 ? `${Math.floor(n) || ""}½` : n} cup${n > 1 ? "s" : ""}`;
/** To the nearest half cup, and past three to the nearest whole one. */
const nearest = (n) => (n < HALVES + 0.5 ? Math.min(HALVES, halfUp(2 * n) / 2) : halfUp(n));

/** Where the line points: "Center", "Inside left", "Left edge", "½ cup left", or "9 in left". Null is a line that points away from the hole. */
export function aimWords(leftIn, unit) {
  if (leftIn === null) return "Away";
  const off = Math.abs(leftIn), way = side(leftIn);
  if (unit === "inches") return halfUp(off) ? `${off < FEET_FROM ? `${halfUp(off)} in` : `${halfUp(off / 12)} ft`} ${way}` : "Center";
  if (off < EDGE / 4) return "Center";
  if (off < EDGE * 3 / 4) return `Inside ${way}`;
  const n = nearest((off - EDGE) / CUP);
  return n < 0.5 ? `${way === "left" ? "Left" : "Right"} edge` : n > MOST ? `Way ${way}` : `${cups(n)} ${way}`;
}

/** How far to move the aim: "1 cup more left", "good" for 0. `offIn` is inches at the hole, plus is left, and null when the aim is far off. */
export function moveWords(offIn, unit) {
  if (offIn === null) return "far";
  const off = Math.abs(offIn);
  if (!off) return "good";
  const far = unit === "inches" ? `${halfUp(off)} in` : nearest(off / CUP) > MOST ? "far" : cups(Math.max(0.5, nearest(off / CUP)));
  return `${far} more ${side(offIn)}`;
}

/** Inches from one word to the next, around `off`. */
function step(off, unit) {
  if (unit === "inches") return off < FEET_FROM ? 1 : 12;
  return off < EDGE * 3 / 4 ? EDGE / 2 : off < EDGE + HALVES * CUP ? CUP / 2 : CUP;
}

/**
 * aimWords() for the tag. A word stays until the line is a quarter of a step past its boundary, so a thumb that trembles there
 * does not flick between two words. `clear()` forgets the word when the pull ends.
 */
export function steadyAim() {
  let said = null;
  return {
    words(leftIn, unit) {
      const now = aimWords(leftIn, unit);
      if (said === now || leftIn === null) return (said = now);
      const slack = HOLD * step(Math.abs(leftIn), unit);
      if (said !== aimWords(leftIn - slack, unit) && said !== aimWords(leftIn + slack, unit)) said = now;
      return said;
    },
    clear() { said = null; },
  };
}
