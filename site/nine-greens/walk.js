// The walk from the ball to the hole and back, so the last yards of a long putt show their arrows from close by. A button starts it,
// a drag up or down looks along the line, and the same button goes back to the ball. No putt can be hit on the way.
// This file knows where on the walk the player is, 0 at the ball to 1 at the hole. camera.js says what they see from there.
import { clampTo } from "./camera.js";

export const WALK_FROM = 2.9; // meters: a shorter putt shows all its arrows from the ball
const START_MS = 900, METER_MS = 210; // how long the walk takes: this, and this for each meter
const KEY_STEP = 0.12;

const ease = (t) => t * t * (3 - 2 * t);

/** `length()` is the putt in meters, `redraw()` asks for a frame, and `changed(on)` hears when a walk starts and ends. */
export function createWalk({ button, view, still, length, redraw, changed }) {
  let on = false, spot = 0, from = 0, to = 0, began = null, hand = null;

  const ms = () => (still.matches ? 0 : Math.abs(to - from) * (START_MS + METER_MS * length()));
  function label() {
    const back = on && to > 0;
    button.classList.toggle("is-back", back);
    button.querySelector(".long").textContent = back ? "Back to the ball" : "Walk to the hole";
    button.querySelector(".short").textContent = back ? "To\u00a0the ball" : "To\u00a0the hole";
  }
  function go(next) {
    const starts = !on;
    [on, from, to, began] = [true, spot, next, performance.now()];
    label();
    if (starts) changed(true);
    redraw();
  }
  function leave() {
    [on, spot, began, hand] = [false, 0, null, null];
    label();
  }
  function look(next) {
    [spot, began, to] = [clampTo(next), null, 1];
    label();
    redraw();
  }

  button.addEventListener("click", () => go(on && to > 0 ? 0 : 1));
  view.addEventListener("pointerdown", (e) => {
    if (!on || hand) return;
    hand = { id: e.pointerId, y: e.clientY, spot };
    view.setPointerCapture(e.pointerId);
  });
  // The ground goes with the finger: down brings the hole nearer.
  view.addEventListener("pointermove", (e) => { if (hand?.id === e.pointerId) look(hand.spot + (e.clientY - hand.y) / (view.clientHeight * 0.8)); });
  for (const type of ["pointerup", "pointercancel"]) view.addEventListener(type, (e) => {
    if (hand?.id !== e.pointerId) return;
    hand = null;
    if (spot === 0) go(0); // back at the ball: the next pull is a putt
    else redraw(); // the picture is plainer while it moves
  });
  view.parentElement.addEventListener("keydown", (e) => {
    const step = { ArrowUp: KEY_STEP, ArrowDown: -KEY_STEP }[e.key];
    if (!on || !(step || e.key === "Escape")) return;
    e.preventDefault();
    if (!step || spot + step <= 0) go(0);
    else look(spot + step);
  });

  return {
    get on() { return on; },
    /** True while frames have to keep coming. */
    get moving() { return began !== null || hand !== null; },
    /** Where the player is at this moment, in ms of performance.now(). The step that ends at the ball ends the walk. */
    step(now) {
      if (began === null) return spot;
      const all = ms(), t = all ? clampTo((now - began) / all) : 1;
      spot = from + (to - from) * ease(t);
      if (t < 1) return spot;
      began = null;
      spot = to;
      if (to) return 1;
      leave();
      changed(false);
      return 0;
    },
    /** Another putt or another game. The view is set up again by the caller. */
    drop: leave,
  };
}
