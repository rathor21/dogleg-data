/*
 * The sliders, one native range input per number, so the keyboard, touch and screen readers work the way
 * they do everywhere. Settings come from the slider block of each METRICS entry in tiles.js. The four
 * that change a shot the most go on the first screen, the rest in "More settings".
 */
import { METRICS, SLIDER_METRICS, DEG, fmt, show } from "./tiles.js";
import { clamp, snap } from "./state.js";
import { fillTrack } from "../assets/js/dd.js";

/** onInput() runs on every change of a slider or a switch. */
export function createSliders({ model, store, first, more, onInput }) {
  const { state } = store;
  const sliders = SLIDER_METRICS.map((metric) => {
    const m = METRICS[metric];
    const { stateKey: key, step, dom, first: isFirst, label = m.label, plain = m.plain } = m.slider;
    const [lo, hi] = model.domain[dom];
    const wrap = document.createElement("div");
    wrap.className = "field slider";
    wrap.innerHTML = `<label for="sl-${key}">${label}</label><b aria-hidden="true"></b>`
      + `<input type="range" id="sl-${key}" min="${lo}" max="${hi}" step="${step}">${plain ? `<small>${plain}</small>` : ""}`;
    (isFirst ? first : more).append(wrap);
    const input = wrap.querySelector("input");
    input.addEventListener("input", () => {
      const v = clamp(snap(parseFloat(input.value), step), lo, hi);
      if (v === state[key]) return;
      state[key] = v;
      store.afterSliderChange(key);
      onInput();
    });
    return { metric, key, input, value: wrap.querySelector("b"), dec: m.slider.dec };
  });

  const follow = { loft: document.querySelector("#loft-follow"), path: document.querySelector("#path-follow") };
  const note = { loft: document.querySelector("#loft-note"), path: document.querySelector("#path-note") };
  follow.loft.addEventListener("change", () => { store.setLoftFollows(follow.loft.checked); onInput(); });
  follow.path.addEventListener("change", () => { store.setPathFollows(follow.path.checked); onInput(); });

  /** What the loft does when the attack angle moves, and where it sits now. */
  function loftNote(c) {
    const out = [];
    if (!state.loftFollows) out.push(`The loft stays at ${fmt(state.dynLoft, 1)}${DEG}.`);
    else if (state.club === "driver") {
      const chart = store.chartLoft();
      const off = Math.abs(state.loftOffset) >= 0.05 ? `, ${fmt(Math.abs(state.loftOffset), 1)}${DEG} ${state.loftOffset > 0 ? "above" : "below"} it` : ", the same";
      out.push(`TrackMan's driver chart puts the best loft at ${fmt(chart.dynLoft, 1)}${DEG} for this speed and attack angle. Yours is ${fmt(state.dynLoft, 1)}${DEG}${off}.`);
      if (chart.extrapolated) out.push("This attack angle is past the end of the chart, so the loft here is an estimate.");
      if (chart.speedClamped) out.push("The chart covers 75 to 120 mph, so the loft holds at its edge.");
    } else out.push(`Each degree the club moves up adds ${model.data.model.coupling.loft_per_attack}${DEG} of loft. This is an estimate.`);
    const effective = c.values.dyn_loft_deg.disp;
    if (Math.abs(effective - state.dynLoft) >= 0.05) out.push(`The face angle changes the loft at the ball to ${fmt(effective, 1)}${DEG}, which is the number a launch monitor shows.`);
    return out.join(" ");
  }
  function pathNote() {
    if (!state.pathFollows) return `The path stays at ${show("path_deg", state.path)}.`;
    const plane = store.swingPlane();
    const each = Math.tan(((90 - plane) * Math.PI) / 180).toFixed(2);
    return `Each degree the club moves down turns the path ${each}${DEG} ${state.hand === "l" ? "left" : "right"}, on a swing plane of ${fmt(plane, 0)}${DEG}. This is an estimate.`;
  }

  return {
    render(c) {
      for (const { metric, key, input, value, dec } of sliders) {
        if (parseFloat(input.value) !== state[key]) input.value = state[key];
        fillTrack(input);
        const text = show(metric, state[key], dec);
        value.textContent = text;
        input.setAttribute("aria-valuetext", text.replace(DEG, " degrees"));
      }
      follow.loft.checked = state.loftFollows;
      follow.path.checked = state.pathFollows;
      note.loft.textContent = loftNote(c);
      note.path.textContent = pathNote();
    },
  };
}
