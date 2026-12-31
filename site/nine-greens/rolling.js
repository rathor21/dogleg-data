// A putt on its way: the view follows the ball, cuts to the cup when it is about to fall, and calls back when it is over.
import { DT } from "./greens.js";

const SLOW = 0.5; // the last stretch plays at half speed
const RATTLE = 0.4; // how far the ball has fallen when it is heard in the cup, of 1
const SILENT = { roll() {}, drop() {} };
const CUT_M = 0.5; // the view cuts to the cup when the ball is this close
export const PACE_ZOOM = 0.7;
const BUZZ_MS = 25;

/**
 * Plays the path of a putt in real time. `look(way)` turns the scene to the cup, `alive()` is false once something else took the screen,
 * `next(fn)` asks for a frame and `over()` runs a moment after the ball has stopped or dropped.
 * `heard` gets the speed the ball is seen to roll at on each frame, 0 when it stops, and the moment it hits the cup.
 */
export function watch({ scene, path, holed, cup, look, alive, next, over, heard = SILENT }) {
  const n = path.length - 1;
  const at = (q) => {
    const j = Math.min(n - 1, Math.floor(q)), w = q - j;
    return [path[j][0] + (path[j + 1][0] - path[j][0]) * w, path[j][1] + (path[j + 1][1] - path[j][1]) * w];
  };
  /** Meters a second at step q of the path. */
  const speed = (q) => {
    const j = Math.min(n - 1, Math.floor(q));
    return Math.hypot(path[j + 1][0] - path[j][0], path[j + 1][1] - path[j][1]) / DT;
  };
  const after = (ms) => setTimeout(() => alive() && over(), ms);
  let cut = Infinity, began = null;
  if (holed) for (cut = n; cut > 0 && Math.hypot(path[cut][0] - cup[0], path[cut][1] - cup[1]) < CUT_M;) cut--;

  /** The last stretch from over the cup, at half speed, and the ball falling in. */
  function drop() {
    const from = at(cut), dx = cup[0] - from[0], dy = cup[1] - from[1], d = Math.hypot(dx, dy) || 1;
    look([dx / d, dy / d]);
    began = null;
    let rattled = false;
    const step = (t) => {
      if (!alive()) return;
      began ??= t;
      const rolled = (t - began) / 1000 / DT * SLOW, fall = (rolled - (n - cut)) / SLOW * DT * 1000 / 420;
      scene.draw({ phase: "cup", at: fall < 0 ? at(cut + rolled) : cup, drop: fall < 0 ? null : Math.min(1, fall) });
      heard.roll(fall < 0 ? speed(cut + rolled) * SLOW : 0);
      if (fall >= RATTLE && !rattled) {
        rattled = true;
        heard.drop();
      }
      if (fall < 1) return next(step);
      navigator.vibrate?.(BUZZ_MS); // this file never runs with reduced motion
      after(250);
    };
    step(performance.now());
  }

  next(function step(t) {
    if (!alive()) return;
    began ??= t;
    const q = Math.min(n, (t - began) / 1000 / DT); // real time: the ball is never sped up
    if (q >= cut) return drop();
    const here = at(q), u = Math.min(1, q / n * 1.5); // the zoom ends well before the ball does
    scene.draw({ phase: "roll", at: here, trail: path, upTo: Math.floor(q) + 1, zoom: 1 + PACE_ZOOM * u * u * (3 - 2 * u), focus: here });
    heard.roll(q < n ? speed(q) : 0);
    if (q < n) next(step);
    else after(450);
  });
}
