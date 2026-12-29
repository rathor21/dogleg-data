// The player's hands. A drag or the arrow keys become an aim: { a: angle on the ground, m: meters to the dot }.

const LEAST_PX = 10; // a shorter pull does nothing
const TURN = 0.6; // the line turns slower than the thumb, so small aims are easy
const KEY_TURN = 0.006, KEY_PACE = 0.08, BIG = 5; // radians and meters for one key press, and Shift

/**
 * view() returns { cam, height } while a putt may be hit, else null.
 * onAim(aim or null, byKey) runs on each change, onPutt(aim) on release or Enter, onShort() on a pull that was too small.
 */
export function listen(canvas, { view, onAim, onPutt, onShort }) {
  let from = null, aim = null;
  const set = (next, byKey = false) => onAim((aim = next), byKey);

  canvas.addEventListener("pointerdown", (e) => {
    if (!view() || e.button || !e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    from = [e.clientX, e.clientY];
    set(null);
  });
  canvas.addEventListener("pointermove", (e) => {
    const v = from && e.isPrimary && view();
    if (!v) return;
    const right = from[0] - e.clientX, back = e.clientY - from[1], px = Math.hypot(right, back);
    if (back <= 5 || px < LEAST_PX) return set(null);
    // A pull of 22% of the view reaches the cup's distance.
    set({ a: Math.atan2(v.cam.uy, v.cam.ux) - Math.atan2(right, back) * TURN, m: Math.min(2.8 * v.cam.L + 1, px / (v.height * 0.22) * v.cam.L) });
  });
  const release = (e, putt) => {
    if (!from || !e.isPrimary) return;
    from = null;
    const hit = aim;
    set(null);
    if (!view()) return;
    if (putt && hit) onPutt(hit);
    else if (putt) onShort();
  };
  canvas.addEventListener("pointerup", (e) => release(e, true));
  canvas.addEventListener("pointercancel", (e) => release(e, false));

  canvas.addEventListener("keydown", (e) => {
    const v = view();
    if (!v || !/^(Arrow|Enter$)/.test(e.key)) return;
    e.preventDefault();
    const now = aim ?? { a: Math.atan2(v.cam.uy, v.cam.ux), m: v.cam.L };
    if (e.key === "Enter") {
      if (e.repeat) return;
      if (!aim) return set(now, true); // the first Enter shows the line, the next one putts
      set(null);
      return onPutt(now);
    }
    const f = e.shiftKey ? BIG : 1;
    const turn = { ArrowLeft: KEY_TURN, ArrowRight: -KEY_TURN }[e.key] ?? 0, pace = { ArrowUp: KEY_PACE, ArrowDown: -KEY_PACE }[e.key] ?? 0;
    set({ a: now.a + turn * f, m: Math.max(0.3, Math.min(2.8 * v.cam.L + 1, now.m + pace * f)) }, true);
  });
  return { drop() { from = null; aim = null; } };
}
