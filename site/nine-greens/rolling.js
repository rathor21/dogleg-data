// A putt on its way: the view follows the ball to the cup, and calls back when it is over. The 2D view cuts to the cup when the ball is
// about to fall. The 3D view slides over it, so nothing cuts.
import { DT } from "./greens.js";

const SLOW = 0.5; // the last stretch plays at half speed
const RATTLE = 0.4; // how far the ball has fallen when it is heard in the cup, of 1
const SILENT = { roll() {}, drop() {} };
const REAL = { now: () => performance.now(), wait: (fn, ms) => setTimeout(fn, ms), buzz: (ms) => navigator.vibrate?.(ms) };
const SLOW_IN = 300; // ms the 3D view takes to get there, since it has no cut to hide the change
const FALL_MS = 420;
const CUT_M = 0.5; // the view cuts to the cup when the ball is this close
export const PACE_ZOOM = 0.7;
const BUZZ_MS = 25;

/**
 * Plays the path of a putt in real time. `look(way)` turns the scene to the cup, `alive()` is false once something else took the screen,
 * `next(fn)` asks for a frame and `over()` runs a moment after the ball has stopped or dropped.
 * `clock` is the time all of it runs by. film.js has one of its own, which is as quick as the frames can be drawn.
 * `heard` gets the speed the ball is seen to roll at on each frame, 0 when it stops, and the moment it hits the cup.
 */
export function watch({ scene, path, holed, cup, look, alive, next, over, heard = SILENT, clock = REAL }) {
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
  const after = (ms) => clock.wait(() => alive() && over(), ms);
  let cut = Infinity, began = null;
  if (holed) for (cut = n; cut > 0 && Math.hypot(path[cut][0] - cup[0], path[cut][1] - cup[1]) < CUT_M;) cut--;

  const seen = (q) => {
    const here = at(q), u = Math.min(1, q / n * 1.5); // the 2D view's zoom ends well before the ball does
    scene.draw({ phase: "roll", at: here, trail: path, step: q, falls: holed, upTo: Math.floor(q) + 1, zoom: 1 + PACE_ZOOM * u * u * (3 - 2 * u), focus: here });
  };

  /** The last stretch at half speed, and the ball falling in. A view that turns 2D on the way cuts to the cup then. */
  function drop(from) {
    const [x, y] = at(cut), d = Math.hypot(cup[0] - x, cup[1] - y) || 1, start = clock.now();
    let q = scene.glides ? Math.min(from, n - 1) : cut, before = start, cuts = false, rattled = false;
    const step = (t) => {
      if (!alive()) return;
      const glides = scene.glides && !cuts, slow = glides ? Math.min(1, (t - start) / SLOW_IN) : 1, pace = 1 - (1 - SLOW) * slow * slow * (3 - 2 * slow);
      q += Math.max(0, t - before) / 1000 / DT * pace;
      before = t;
      if (!glides && !cuts) {
        cuts = true;
        look([(cup[0] - x) / d, (cup[1] - y) / d]);
      }
      const end = glides ? n - 1 : n, fall = (q - end) / SLOW * DT * 1000 / FALL_MS, rolls = fall < 0;
      if (rolls && glides) seen(q);
      else scene.draw({ phase: "cup", at: rolls ? at(q) : cup, trail: path, step: Math.min(q, n), falls: true, drop: rolls ? null : Math.min(1, fall) });
      heard.roll(rolls ? speed(q) * pace : 0);
      if (fall >= RATTLE && !rattled) {
        rattled = true;
        heard.drop();
      }
      if (fall < 1) return next(step);
      clock.buzz(BUZZ_MS); // this file never runs with reduced motion
      after(250);
    };
    step(start);
  }

  next(function step(t) {
    if (!alive()) return;
    began ??= t;
    const q = Math.min(n, (t - began) / 1000 / DT); // real time: the ball is never sped up
    if (q >= cut) return drop(q);
    seen(q);
    heard.roll(q < n ? speed(q) : 0);
    if (q < n) next(step);
    else after(450);
  });
}
