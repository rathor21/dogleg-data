/*
 * Nine windows: three heights by three shapes for the club on screen, from recipes.js. Each window is a small
 * map with a height bar, all nine on one scale, so a path is never far from its name and number. A tap loads that swing. "Fly all nine" flies them in order.
 *
 * Recipes are right-handed. For a left-handed golfer the path and the face are negated and the columns
 * swap sides, so a draw sits on the right, where it curves.
 */
import { WINDOW_KEYS, WINDOW_HEIGHTS, WINDOW_SHAPES } from "./state.js";
import { FT_PER_YD, show } from "./tiles.js";
import { createRecipes } from "./recipes.js";
import { drawFlight } from "../assets/js/pictures/flight.js";

const windowName = (key) => (key.charAt(0).toUpperCase() + key.slice(1)).replace("_", " ");
const PEOPLE = { pga: "PGA Tour player", lpga: "LPGA Tour player", amateur: "average amateur" };

export function createWindows({ store, model, onSelect }) {
  const { state } = store;
  const recipe = createRecipes(model);
  const grid = document.querySelector("#win-grid");
  const flyBtn = document.querySelector("#fly-all");
  const note = document.querySelector("#win-note");
  let built = "";
  let cells = [];
  let timers = [];

  /** The swing for a window, in the display frame for this hand. */
  function delivery(key) {
    const d = recipe(state.club, state.player, key);
    const sign = state.hand === "l" ? -1 : 1;
    // A recipe is a center strike at the address lie.
    return { ...d, path: sign * d.path + 0, face: sign * d.face + 0, lie: 0, strikeToe: 0, strikeUp: 0 };
  }

  function applyWindow(key) {
    store.switchClub(state.club);
    Object.assign(state, delivery(key));
    store.syncLoftOffset(); // the recipe is where following the attack angle starts from
    store.syncSwingDir();
    store.selectWindow(key);
  }

  function build() {
    const shapes = state.hand === "l" ? [...WINDOW_SHAPES].reverse() : WINDOW_SHAPES;
    const shots = Object.fromEntries(WINDOW_KEYS.map((k) => [k, store.compute({ ...state, ...delivery(k) })]));
    const all = Object.values(shots).map((c) => c.rangeShot);
    const frame = { far: Math.max(...all.map((s) => s.carry)), high: Math.max(...all.map((s) => s.maxHeight)), wide: Math.max(...all.flatMap((s) => Array.from(s.y, Math.abs))) * 1.15 };
    grid.innerHTML = "";
    cells = WINDOW_HEIGHTS.flatMap((h) => shapes.map((s) => `${h}_${s}`)).map((key) => {
      const c = shots[key];
      const feet = `${Math.round(c.rangeShot.maxHeight * FT_PER_YD)} ft`;
      const curve = Math.abs(c.values.curve_yd.disp) < 0.5 ? "no curve" : `curves ${show("curve_yd", c.values.curve_yd.disp, 0).replaceAll(" ", "\u00a0")}`;
      const el = Object.assign(document.createElement("button"), { type: "button", className: "win", innerHTML: `<span class="win-text"><b>${windowName(key)}</b><span class="digits">${feet}</span><small>${curve}</small></span><span class="picture"></span>` });
      el.addEventListener("click", () => { stop(); onSelect(key); });
      grid.append(el);
      return { key, el, picture: drawFlight(el.lastChild, { alt: `Flight of the ${windowName(key).toLowerCase()}, from above, with a bar for its height`, shots: [{ ...c.rangeShot, color: "red" }], tiles: [], frame }, { view: "thumb" }) };
    });
    const used = shots[WINDOW_KEYS[0]].norm;
    grid.setAttribute("aria-label", `Nine ${model.clubs.find((c) => c.id === state.club).name.toLowerCase()} shots for ${state.player === "lpga" ? "an" : state.player === "amateur" ? "an" : "a"} ${PEOPLE[state.player]} at ${Math.round(used.clubSpeed)} mph`);
  }

  function render() {
    const wanted = `${state.club} ${state.player} ${state.hand}`;
    if (built !== wanted) { stop(); built = wanted; build(); }
    for (const { key, el } of cells) el.setAttribute("aria-pressed", String(key === state.window));
    const swing = state.window && delivery(state.window);
    const moved = swing && ["path", "face", "attack", "dynLoft", "clubSpeed"].some((k) => Math.abs(state[k] - swing[k]) > 0.06);
    note.textContent = !swing ? "Tap a window to see how to hit it."
      : moved ? `You have moved this swing off the ${windowName(state.window).toLowerCase()}. Tap the window to load it again.`
        : "The bar is the height. The line is the curve from above. All nine share one scale and land on the target line.";
  }

  function stop() {
    timers.forEach(clearTimeout);
    timers = [];
    flyBtn.setAttribute("aria-pressed", "false");
    flyBtn.textContent = "Fly all nine";
    for (const { el } of cells) el.classList.remove("is-flying");
  }

  /** Each ball leaves a moment after the one before. With reduced motion the nine finished shots are already there. */
  function flyAll(speed) {
    stop();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    flyBtn.setAttribute("aria-pressed", "true");
    flyBtn.textContent = "Stop";
    WINDOW_KEYS.forEach((key, i) => {
      const cell = cells.find((c) => c.key === key);
      timers.push(setTimeout(() => {
        for (const { el } of cells) el.classList.toggle("is-flying", el === cell.el);
        cell.picture.fly(3 * speed);
      }, (i * 1000) / speed));
    });
    timers.push(setTimeout(stop, 10_000 / speed));
  }

  return { render, applyWindow, stop, toggle: (speed) => (timers.length ? stop() : flyAll(speed)) };
}
