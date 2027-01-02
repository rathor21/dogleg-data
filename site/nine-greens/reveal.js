// How a result arrives: the holes turn over one by one while the putts count up, the red tile lands, then the name, the golfer and the prize.
// result.css has the moves and waits on .is-revealing. Every part is in its place from the start, so nothing shifts and every button works.
const still = matchMedia("(prefers-reduced-motion: reduce)");
const TILE_MS = 100, LANDS_MS = 1050, END_MS = 2500; // the same beats as in result.css
const SKIP = ["pointerdown", "keydown"];

let finish = () => {};

/** `box` holds the result, `counter` shows each of `sums` in turn, and `landed` runs when the red tile lands. A tap or a key goes to the end at once. */
export function reveal(box, { counter = null, sums = [], landed = () => {} } = {}) {
  finish();
  let lands = landed;
  const land = () => { lands(); lands = () => {}; };
  if (still.matches || document.hidden) return land();
  const step = Math.min(TILE_MS, LANDS_MS / (sums.length + 1)), timers = [];
  const count = (n) => { if (counter) counter.dataset.count = n; }; // drawn over the real number, which a screen reader gets from the start
  const skip = (e) => { if (!e.repeat) finish(); }; // a key still held from the last putt skips nothing
  finish = () => {
    finish = () => {};
    timers.forEach(clearTimeout);
    for (const type of SKIP) removeEventListener(type, skip, { capture: true });
    box.classList.remove("is-revealing");
    counter?.removeAttribute("data-count");
    land();
  };
  for (const type of SKIP) addEventListener(type, skip, { capture: true, passive: true });
  box.classList.add("is-revealing");
  count(0);
  sums.forEach((n, i) => timers.push(setTimeout(count, step * (i + 1), n)));
  timers.push(setTimeout(land, LANDS_MS), setTimeout(() => finish(), END_MS));
}

/** Ends a reveal that is still on. */
export const endReveal = () => finish();
