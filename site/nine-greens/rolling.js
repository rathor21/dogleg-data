// A putt on its way: the view follows the ball, and calls back when it is over. Every ball that comes to the cup plays slowly there, in or out,
// so nobody knows before the ball does. The 2D view cuts to the cup for it. The 3D view slides over it, so nothing cuts.
import { DT } from "./greens.js";

const SLOW = 0.5; // the stretch by the cup plays at half speed
const EASE_MS = 300; // in and out of it, where no cut hides the change
const NEAR_M = 0.5, NEAR_LINE = 0.25; // that stretch: this close to the cup, for a ball whose way from there goes by the cup within this much
const NEAR_MS = 1.8; // and no faster, m/s: the cup takes nothing above 1.63, so a faster ball is going by and everyone can see it
const RATTLE = 0.4; // how far the ball has fallen when it is heard in the cup, of 1
const FALL_MS = 420, DOWN_MS = 200, STOP_MS = 200; // the fall, and the breath after it or after a ball that stops
const SILENT = { roll() {}, drop() {} };
const REAL = { wait: (fn, ms) => setTimeout(fn, ms) };
export const PACE_ZOOM = 0.7;

/**
 * The slow stretch of a path: { from, past, off }, the step where the ball comes near the cup, the one where it is closest, and how close that is, in
 * meters. Null for a ball that goes by wide or stops far off. Whether one counts is settled by where it heads as it comes near, never by what comes after.
 */
export function nearCup(path, cup, holed) {
  const n = path.length - 1, off = (i) => Math.hypot(path[i][0] - cup[0], path[i][1] - cup[1]);
  let from = 0;
  if (holed) for (from = n; from > 0 && off(from - 1) < NEAR_M;) from--;
  else while (from <= n && off(from) >= NEAR_M) from++;
  if (from > n) return null;
  let past = from;
  if (holed) past = n;
  else {
    const i = Math.max(1, from), dx = path[i][0] - path[i - 1][0], dy = path[i][1] - path[i - 1][1], gx = cup[0] - path[i - 1][0], gy = cup[1] - path[i - 1][1], d = Math.hypot(dx, dy);
    if (!d || d / DT > NEAR_MS || gx * dx + gy * dy <= 0 || Math.abs(gx * dy - gy * dx) / d > NEAR_LINE) return null;
    for (let j = from; j <= n && off(j) < NEAR_M; j++) if (off(j) < off(past)) past = j;
  }
  return { from, past, off: off(past) };
}

/** How close the ball comes to the middle of the cup anywhere on its way, in meters, between the steps too. */
export function closest(path, [cx, cy]) {
  let least = Infinity;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = path[i - 1], dx = path[i][0] - a, dy = path[i][1] - b, q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, ((cx - a) * dx + (cy - b) * dy) / q)) : 0;
    least = Math.min(least, Math.hypot(a + t * dx - cx, b + t * dy - cy));
  }
  return least;
}

/**
 * Plays the path of a putt in real time. `look(way)` turns the scene to the cup, and back with no way. `alive()` is false once something else took
 * the screen, `next(fn)` asks for a frame and `over()` runs a moment after the ball has stopped or dropped.
 * `clock` has the wait at the end. film.js has one of its own, since it draws as fast as it can.
 * `others` are balls that left at the same time: { path, holed, ball }. They roll by the same clock, and the last one to stop ends the putt.
 * `heard` gets the speed the ball is seen to roll at on each frame, 0 when it stops, and the moment it hits the cup.
 */
export function watch({ scene, path, holed, cup, look, alive, next, over, heard = SILENT, clock = REAL, others = [] }) {
  const n = path.length - 1, near = nearCup(path, cup, holed);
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
  const longest = Math.max(0, ...others.map((o) => o.path.length - 1));
  let all = 0; // steps since the balls left, past the end of this one too
  let q = 0, pace = 1, before = null, cut = false, fall = 0, rattled = false;

  /** The balls beside this one. One that has dropped is gone. */
  const beside = () => others.filter((o) => !o.holed || all < o.path.length - 1).map((o) => {
    const j = Math.min(o.path.length - 1, Math.floor(all)), a = o.path[j], b = o.path[Math.min(o.path.length - 1, j + 1)], w = Math.min(1, all - Math.floor(all));
    return { at: [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w], ball: o.ball };
  });

  function draw() {
    const more = others.length ? { others: beside() } : null;
    const here = at(q), u = Math.min(1, q / n * 1.5); // the 2D view's zoom ends well before the ball does
    if (fall) scene.draw({ phase: "cup", at: cup, trail: path, step: q, falls: true, drop: Math.min(1, fall), ...more });
    else if (cut) scene.draw({ phase: "cup", at: here, trail: path, step: q, falls: holed, drop: null, ...more });
    else scene.draw({ phase: "roll", at: here, trail: path, step: q, falls: holed, upTo: Math.floor(q) + 1, zoom: 1 + PACE_ZOOM * u * u * (3 - 2 * u), focus: here, ...more });
  }

  next(function step(t) {
    if (!alive()) return;
    const ms = before === null ? 0 : Math.max(0, t - before), slow = near && q >= near.from && q <= near.past;
    before = t;
    if (slow && !cut && !scene.glides) {
      const [x, y] = at(q), d = Math.hypot(cup[0] - x, cup[1] - y) || 1;
      [cut, pace] = [true, SLOW];
      look([(cup[0] - x) / d, (cup[1] - y) / d]);
    } else pace = slow ? Math.max(SLOW, pace - (1 - SLOW) * ms / EASE_MS) : Math.min(1, pace + (1 - SLOW) * ms / EASE_MS);
    q = Math.min(n, q + ms / 1000 / DT * pace); // never faster than real time
    all += ms / 1000 / DT * pace;
    const drops = holed && q >= (cut || !scene.glides ? n : n - 1), done = (drops ? fall >= 1 : q >= n) && all >= longest;
    if (drops) fall = Math.max(1e-3, fall + ms / FALL_MS);
    if (cut && !holed && (q >= n || (q > near.past && Math.hypot(at(q)[0] - cup[0], at(q)[1] - cup[1]) > NEAR_M))) {
      cut = false;
      look(null);
    }
    draw();
    heard.roll(drops || q >= n ? 0 : speed(q) * pace);
    if (fall >= RATTLE && !rattled) {
      rattled = true;
      heard.drop();
    }
    if (!done) next(step);
    else after(holed ? DOWN_MS : STOP_MS);
  });
}
