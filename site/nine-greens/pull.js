// The player's hands. A drag or the arrow keys become an aim: { a: angle on the ground, m: meters to the dot }.

const LEAST_PX = 10, LEAST_BACK = 5; // a shorter pull does nothing, and neither does one that is not behind where it began
const KEY_TURN = 0.006, KEY_PACE = 0.08, BIG = 5; // radians and meters for one key press, and Shift
const farthest = (L) => 2.8 * L + 1;

/** Row 1: a pull of 22% of the view reaches the cup's distance, and the line turns 0.6 degrees for each degree of the pull. */
function firstPull({ right, back, height, L }) {
  return { a: -Math.atan2(right, back) * 0.6, m: Math.min(farthest(L), Math.hypot(right, back) / (height * 0.22) * L) };
}

// Row 2, picked with analysis/023-nine-greens/thumb.mjs.
const REACH = 0.26; // of the view: the pull that reaches the cup's distance
const GAIN = 0.0019; // each px of thumb moves the end of the line, at the cup, by this times the length of the putt and a meter more: about 0.4 inch from 14 ft
const SOFT = 0.35; // of that pull: under this the line stops turning faster, so it does not swing about as the pull begins

/** Back sets the distance and sideways turns the line. Pulling farther the same way keeps the line, as a slingshot does. */
function easyPull({ right, back, height, L }) {
  const reach = back / (height * REACH);
  return { a: -Math.atan(right * GAIN * (L + 1) / L / Math.max(SOFT, reach)), m: Math.min(farthest(L), reach * L) };
}

/**
 * Thumb travel in CSS pixels as an aim: { a: the angle left of the line to the cup, m: meters to the dot }. `back` is how far the thumb went down
 * the screen, and `right` how far to the left, since the line goes the other way. Null for a pull too short to putt. `height` is the view's, `L`
 * the meters to the cup.
 */
export function pullAim({ right, back, height, L, rules }) {
  if (back <= LEAST_BACK || Math.hypot(right, back) < LEAST_PX) return null;
  return (rules?.key >= 2 ? easyPull : firstPull)({ right, back, height, L });
}

// The thumb. It trembles while it holds still, and it slips a few pixels as it lifts.
const SLACK = 1; // px: the line waits for a move farther than this, so a tremble does not shake it
const LIFT_MS = 50, HELD_MS = 180, HELD_PX = 8; // a thumb that kept within 8 px until 50 ms before it lifted meant that place

/** The place the line follows: the thumb's, less the slack. */
export function follow(at, thumb) {
  const dx = thumb[0] - at[0], dy = thumb[1] - at[1], far = Math.hypot(dx, dy);
  return far <= SLACK ? at : [thumb[0] - dx * SLACK / far, thumb[1] - dy * SLACK / far];
}

/** Where the thumb was as it let go at `t`: the middle of where it held still before it lifted, or the last place of a thumb on the move.
 *  `track` is rows of time in ms, x and y, oldest first. */
export function letGo(track, t) {
  const last = track.at(-1), end = t - LIFT_MS, begin = t - HELD_MS;
  let k = track.findLastIndex((p) => p[0] <= begin);
  if (k < 0) return [last[1], last[2]];
  const held = [];
  for (; k < track.length && track[k][0] <= end; k++) held.push(track[k]);
  const spread = (i) => Math.max(...held.map((p) => p[i])) - Math.min(...held.map((p) => p[i]));
  if (Math.hypot(spread(1), spread(2)) > HELD_PX) return [last[1], last[2]];
  const lasts = held.map((p, i) => (held[i + 1]?.[0] ?? end) - Math.max(begin, p[0])), all = end - begin;
  return [1, 2].map((i) => held.reduce((sum, p, n) => sum + p[i] * lasts[n], 0) / all);
}

/**
 * view() returns { cam, height, rules } while a putt may be hit, else null.
 * onAim(aim or null, byKey) runs on each change, onPutt(aim) on release or Enter, onShort() on a pull that never went far enough.
 * A thumb brought back to where it began calls a pull off, as Escape does: onBack(true) while letting go would, onBack(false) when it pulls
 * again, and onCancel() once it is off.
 */
export function listen(canvas, { view, onAim, onPutt, onShort, onCancel = () => {}, onBack = () => {} }) {
  let from = null, aim = null, out = false, track = [], at = null; // out: this pull has shown a line
  const set = (next, byKey = false) => onAim((aim = next), byKey);
  const drop = () => { from = aim = null; };
  const aimFor = ([x, y], v) => {
    const got = pullAim({ right: from[0] - x, back: y - from[1], height: v.height, L: v.cam.L, rules: v.rules });
    return got && { a: Math.atan2(v.cam.uy, v.cam.ux) + got.a, m: got.m };
  };
  const callOff = () => {
    from = null;
    set(null);
    onCancel();
  };

  canvas.addEventListener("pointerdown", (e) => {
    if (!view() || e.button || !e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    from = at = [e.clientX, e.clientY];
    track = [[e.timeStamp, ...from]];
    out = false;
    set(null);
  });
  canvas.addEventListener("pointermove", (e) => {
    const v = from && e.isPrimary && view();
    if (!v) return;
    track.push([e.timeStamp, e.clientX, e.clientY]);
    while (track.length > 2 && track[1][0] < e.timeStamp - 2 * HELD_MS) track.shift();
    at = follow(at, [e.clientX, e.clientY]);
    const next = aimFor(at, v), had = aim;
    set(next);
    if (out && Boolean(next) !== Boolean(had)) onBack(!next);
    out ||= next !== null;
  });
  const release = (e, putt) => {
    if (!from || !e.isPrimary) return;
    const v = view(), hit = v && aimFor(letGo(track, e.timeStamp), v);
    if (v && out && !(putt && hit)) return callOff();
    from = null;
    set(null);
    if (!v || !putt) return;
    if (hit) onPutt(hit);
    else onShort();
  };
  canvas.addEventListener("pointerup", (e) => release(e, true));
  canvas.addEventListener("pointercancel", (e) => release(e, false));

  canvas.addEventListener("keydown", (e) => {
    const v = view();
    if (!v || !/^(Arrow|(Enter|Escape)$)/.test(e.key)) return;
    if (e.key === "Escape") {
      if (!aim && !from) return;
      e.preventDefault();
      return callOff();
    }
    e.preventDefault();
    const now = aim ?? { a: Math.atan2(v.cam.uy, v.cam.ux), m: v.cam.L };
    if (e.key === "Enter") {
      if (e.repeat) return;
      if (!aim) return set(now, true); // the first Enter shows the line, the next one putts
      from = null;
      set(null);
      return onPutt(now);
    }
    const f = e.shiftKey ? BIG : 1;
    const turn = { ArrowLeft: KEY_TURN, ArrowRight: -KEY_TURN }[e.key] ?? 0, pace = { ArrowUp: KEY_PACE, ArrowDown: -KEY_PACE }[e.key] ?? 0;
    set({ a: now.a + turn * f, m: Math.max(0.3, Math.min(farthest(v.cam.L), now.m + pace * f)) }, true);
  });
  return { drop };
}
