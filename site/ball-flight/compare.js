/*
 * Compare two shots. "Keep this as shot A" freezes the shot on screen, drawn in blue. The live shot is B, in
 * red. The table gives both, and the change from A to B, in the order the ball flies.
 *
 * A kept shot belongs to the hand it was hit with, so a change of hand clears it.
 */
import { METRICS, fmt, show } from "./tiles.js";

const ROWS = [["Starts", "launch_dir_deg"], ["Curves", "curve_yd"], ["Finishes", "side_yd"], ["Carries", "carry_yd"], ["Height", "max_height_yd"]];

export function createCompare({ words, onChange }) {
  const pinBtn = document.querySelector("#pin-btn");
  const clearBtn = document.querySelector("#clear-pin-btn");
  const body = document.querySelector("#cmp-body");
  const note = document.querySelector("#cmp-note");
  let now = null;
  let kept = null;

  const nameOf = (c) => c.s.classification?.name ?? "No carry";

  /** B minus A, from the numbers as they show, so the table always adds up. */
  function change(metric, a, b) {
    const { dec, ends, unit } = METRICS[metric];
    const d = Number((Number(b.toFixed(dec)) - Number(a.toFixed(dec))).toFixed(dec));
    if (d === 0) return "same";
    if (ends) return `${show(metric, d)}`;
    return `${fmt(d, dec, true)} ${unit}`;
  }

  pinBtn.addEventListener("click", () => {
    kept = { name: nameOf(now), values: now.values, shot: now.rangeShot, off: now.values.side_yd.disp, tiles: words.rangeTiles(now, "A") };
    onChange();
  });
  clearBtn.addEventListener("click", () => { kept = null; onChange(); });

  return {
    get kept() { return kept; },
    clear() { kept = null; },
    render(c) {
      now = c;
      clearBtn.hidden = !kept;
      pinBtn.textContent = kept ? "Replace shot A" : "Keep this as shot A";
      note.textContent = kept ? "Move the path or the face to change shot B." : "Set up the first shot, keep it as shot A, then change the swing.";
      const cell = (label, text) => `<td data-label="${label}">${text}</td>`;
      const row = (name, a, b, d) => `<tr><th scope="row">${name}</th>${cell("Shot A", a)}${cell("Shot B", b)}${cell("Change", d)}</tr>`;
      const none = "&ndash;";
      body.innerHTML = row("Shot", kept?.name ?? none, nameOf(c), kept ? (kept.name === nameOf(c) ? "same" : "new shape") : none)
        + ROWS.map(([name, k]) => row(name, kept ? show(k, kept.values[k].disp) : none, show(k, c.values[k].disp), kept ? change(k, kept.values[k].disp, c.values[k].disp) : none)).join("");
    },
  };
}
