// A putt on its way: the view follows the ball and calls back when it is over. A ball that comes close to the hole gets a close look at half
// speed, and until it is at the rim nothing on screen tells whether it drops. The 2D view cuts to the cup for it. The 3D view slides there.
import { DT, RH, RULES } from "./greens.js";

const SLOW = 0.5; // the close look plays at half speed
const MOST_S = 0.36; // and takes at most this much longer on the way to the rim: a ball that dies at the hole is slow by itself
const RATTLE = 0.4; // how far the ball has fallen when it is heard in the cup, of 1
const SILENT = { roll() {}, drop() {} };
const REAL = { now: () => performance.now(), wait: (fn, ms) => setTimeout(fn, ms), buzz: (ms) => navigator.vibrate?.(ms) };
const SLOW_IN = 0.2; // s of the roll the 3D view takes to slow down, since it has no cut to hide the change
const PAST_S = 0.2, SLOW_OUT = 0.25; // s of the roll a miss stays slow after the rim, and takes to get back to full speed
const FALL_MS = 420;
const CUT_M = 0.5, GONE_M = 0.3; // the close look begins when the ball is this close, and ends when a miss is this far past
const CLOSE_M = 3 * RH; // from the middle of the hole: one cup from its edge
const RIM_M = RH * Math.max(...RULES.map(({ cup }) => cup.regular)); // the hole at its widest: no ball drops before it is this close
const OUT_S = 0.35, OUT_ZOOM = 1.1; // the 2D view comes back closer than it was, and eases out
export const PACE_ZOOM = 0.7;
const BUZZ_MS = 25;

const ease = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };

/**
 * The close look a path gets, as steps of it, or null for a ball that stays more than one cup from the edge of the hole. `cut` is where the look
 * begins, `lip` where the ball is at the rim, or as near as it gets, and `gone` where a miss is well past.
 * It never asks whether the ball drops. It runs while the ball is on screen, so it makes no lists.
 */
export function nearing(path, cup) {
  const n = path.length - 1, cx = cup[0], cy = cup[1];
  const far = (j) => { const p = path[j], x = p[0] - cx, y = p[1] - cy; return Math.sqrt(x * x + y * y); };
  let near = 0, least = Infinity;
  for (let j = 0; j <= n; j++) { const d = far(j); if (d < least) { least = d; near = j; } }
  if (!near || least > CLOSE_M) return null; // a ball that only rolls away was never on its way in
  let cut = near, lip = 0, gone = near;
  while (cut > 0 && far(cut) < CUT_M) cut--;
  /** Does the ball touch the rim between step j and the next? */
  const rim = (j) => {
    const a = path[j], b = path[j + 1], dx = b[0] - a[0], dy = b[1] - a[1], x = a[0] - cx, y = a[1] - cy, q = dx * dx + dy * dy;
    const w = q ? Math.max(0, Math.min(1, -(x * dx + y * dy) / q)) : 0, ox = x + w * dx, oy = y + w * dy;
    return ox * ox + oy * oy < RIM_M * RIM_M;
  };
  while (lip < near && !rim(lip)) lip++;
  while (gone < n && far(gone) < GONE_M) gone++;
  return { cut, lip: Math.max(1, lip), gone };
}

/**
 * Plays the path of a putt in real time. `look(way)` turns the scene to the cup and `look()` back, `alive()` is false once something else took the screen,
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
  const close = nearing(path, cup), cut = close?.cut ?? Infinity;
  let began = null;

  const seen = (q, closer = 0) => {
    const here = at(q), u = Math.min(1, q / n * 1.5); // the 2D view's zoom ends well before the ball does
    scene.draw({ phase: "roll", at: here, trail: path, step: q, falls: holed, lip: close?.lip, upTo: Math.floor(q) + 1, zoom: 1 + PACE_ZOOM * u * u * (3 - 2 * u) + closer, focus: here });
  };

  /** The close look: the last stretch slowed down, then the ball falls in, or slides by and rolls on. A view that turns 2D on the way cuts to the cup then. */
  function closeLook(from) {
    const { lip, gone } = close, [x, y] = at(cut), d = Math.hypot(cup[0] - x, cup[1] - y) || 1;
    const way = (lip - cut) * DT, slow = Math.max(SLOW, way / (way + MOST_S)), back = Math.min(gone, lip + PAST_S / DT);
    const since = (step, q) => (q - step) * DT;
    let q = scene.glides ? Math.min(from, holed ? n - 1 : n) : cut, before = clock.now(), flat = false, atCup = false, rattled = false;

    /** One frame of a ball that drops. True when it lies in the cup. */
    const falls = () => {
      const end = flat ? n : n - 1, fall = since(end, q) / slow * 1000 / FALL_MS, rolls = fall < 0;
      if (rolls && !flat) seen(q);
      else scene.draw({ phase: "cup", at: rolls ? at(q) : cup, trail: path, step: Math.min(q, n), falls: true, lip, drop: rolls ? null : Math.min(1, fall) });
      if (fall >= RATTLE && !rattled) {
        rattled = true;
        heard.drop();
      }
      return fall >= 1;
    };
    /** One frame of a ball that stays out. True when it has stopped. */
    const slides = () => {
      q = Math.min(q, n);
      if (atCup && q >= gone && q < n) {
        atCup = false;
        look();
      }
      if (atCup) scene.draw({ phase: "cup", at: at(q), trail: path, step: q, falls: false, lip, drop: null });
      else seen(q, flat ? OUT_ZOOM * (1 - ease(since(gone, q) / Math.min(OUT_S, Math.max(DT, since(gone, n))))) : 0);
      return q >= n;
    };
    const step = (t) => {
      if (!alive()) return;
      const pace = 1 - (1 - slow) * (flat || !scene.glides ? 1 : ease(since(cut, q) / SLOW_IN)) * (holed ? 1 : 1 - ease(since(back, q) / SLOW_OUT));
      q += Math.max(0, t - before) / 1000 / DT * pace;
      before = t;
      if (!flat && !scene.glides) {
        flat = true;
        atCup = holed || q < gone;
        if (atCup) look([(cup[0] - x) / d, (cup[1] - y) / d]);
      }
      const done = holed ? falls() : slides();
      heard.roll(q < (holed && !flat ? n - 1 : n) ? speed(q) * pace : 0);
      if (!done) return next(step);
      if (holed) {
        clock.buzz(BUZZ_MS); // this file never runs with reduced motion
        return after(250);
      }
      clock.wait(() => {
        if (!alive()) return;
        if (atCup) look();
        over();
      }, 450);
    };
    step(before);
  }

  next(function step(t) {
    if (!alive()) return;
    began ??= t;
    const q = Math.min(n, (t - began) / 1000 / DT); // real time: the ball is never sped up
    if (q >= cut) return closeLook(q);
    seen(q);
    heard.roll(q < n ? speed(q) : 0);
    if (q < n) next(step);
    else after(450);
  });
}
