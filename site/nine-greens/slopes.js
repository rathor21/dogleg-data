// One scale for how steep the ground is, the same on the green, on the maps and in the tile with the putt: 0 to 4 arrows, one for
// each 1% of slope, from white over yellow to orange. No red: red is the reader's line. The number of arrows says it without the color.
import { arrows, height } from "./greens.js";

export const MOST_ARROWS = 4;
export const ARROW = ["#ffffff", "#ffffff", "#ffe873", "#ffb41f", "#ff7d2b"]; // on the green and in the gauge, by number of arrows
export const ARROW_EDGE = "#06382a"; // around each, so orange reads on orange ground and white on pale
export const GROUND = ["#e6f5de", "#c3e6b0", "#9dd38c", "#f2cf63", "#e58a4e"]; // the same five steps as ground on a map. nine.css has them in the key
/** The step of a slope in percent, 0 to 4. */
export const stepOf = arrows;

/** The climb from the ball to the cup: meters up (minus is down), and its step. A rise that the tile gives in inches has one arrow at least. */
export function climb(ground, ball, cup) {
  const up = height(ground, ...cup) - height(ground, ...ball), run = Math.hypot(cup[0] - ball[0], cup[1] - ball[1]);
  const shows = Math.floor(Math.abs(up) / 0.0254 + 0.5) > 0;
  return { up, step: shows ? Math.max(1, stepOf(100 * Math.abs(up) / run)) : 0 };
}
