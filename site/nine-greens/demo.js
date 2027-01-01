// Shows a new player the pull before the first putt: a ghost thumb slides down the green and the line follows it, over and over, until a real one lands.
// The line runs straight at the cup and past it, so it gives away neither the aim nor the distance. No page access.
import { pullAim } from "./pull.js";

const LOOP_MS = 3200, PULL = [0.16, 0.6], GONE = 0.86; // parts of a loop: the thumb lands, pulls, holds, and is gone
const FAR = 0.27; // of the view's height: how far down the thumb goes
export const START = [0.72, 0.62]; // where it lands, as parts of the view: clear of the ball, the flag and the small map, since a pull may start anywhere

const ease = (x) => x * x * (3 - 2 * x);
const part = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));

/** The thumb and the line at `ms` since the demo began: { down: px below START, show: 0 to 1, aim: { a, m } or null }. `a` is from the line to the cup. */
export function demoAt(ms, { height, L, rules }) {
  const t = (ms % LOOP_MS) / LOOP_MS, down = ease(part(t, ...PULL)) * FAR * height, gone = t >= GONE;
  return { down, show: gone ? 0 : Math.min(part(t, 0, 0.1), 1 - part(t, GONE - 0.08, GONE)), aim: gone ? null : pullAim({ right: 0, back: down, height, L, rules }) };
}
