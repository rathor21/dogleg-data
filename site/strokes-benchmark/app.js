/*
 * The strokes page: reads the address and the controls, then puts the words from view.js on screen.
 * benchmark.js is the model. index.html holds the handicap 15 answer until this runs.
 *
 * Address keys: h handicap, t goal, gir greens hit %, p putts, ud up and down %, d drive in yards,
 * tp three-putts a round, fw fairways %, db doubles or worse a round, u=metric. No stat means the average.
 */

import { flip, handicap, numberField, stepper } from "../assets/js/dd.js";
import { drawHole } from "../assets/js/pictures/hole.js";
import { STATS, createView, defaultGoal } from "./view.js";

const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);

function start(bench) {
  const view = createView(bench);
  const { YD_TO_M } = view.model;
  const typed = {}; // the reader's numbers by address key, drives in yards
  let metric = query.get("u") === "metric";
  let h, goal;

  // ---------------------------------------------------------------- my own numbers

  const isDrive = (s) => s.key === "d";
  const boxLimits = (s) => view.limits(s).map((v) => (metric && isDrive(s) ? Math.round(v * YD_TO_M) : v));
  const toYards = (s, v) => {
    const [lo, hi] = view.limits(s);
    return metric && isDrive(s) ? Math.min(hi, Math.max(lo, Number((v / YD_TO_M).toFixed(1)))) : v;
  };
  const inBox = (s) => (metric && isDrive(s) ? Math.round(typed.d * YD_TO_M) : typed[s.key]);

  const boxes = STATS.map((s) => {
    const [min, max] = boxLimits(s);
    const box = numberField($(`in-${s.key}`), {
      min, max,
      onChange(v) {
        if (v === null) delete typed[s.key];
        else typed[s.key] = toYards(s, v);
        render();
      },
    });
    const asked = query.get(s.key)?.trim();
    if (asked) {
      const [lo, hi] = view.limits(s);
      if (Number(asked) >= lo && Number(asked) <= hi) typed[s.key] = Number(asked);
      box.set(typed[s.key] === undefined ? asked : inBox(s));
      $("own").open = true;
    }
    return { s, box };
  });

  function setUnits(next) {
    metric = next;
    for (const { s, box } of boxes.filter((b) => isDrive(b.s))) {
      if (typed.d !== undefined) box.set(inBox(s));
      box.setRange(...boxLimits(s));
    }
    render();
  }
  for (const b of $("units").children) b.addEventListener("click", () => setUnits(b.dataset.unit === "metric"));
  $("clear").addEventListener("click", () => {
    for (const { s, box } of boxes) { delete typed[s.key]; box.set(""); }
    render();
  });

  function renderOwn() {
    for (const { s } of boxes) $(`avg-${s.key}`).textContent = `Average at ${h}: ${view.show(s, view.average(s, h).value, { metric })}`;
    for (const b of $("units").children) b.setAttribute("aria-pressed", String((b.dataset.unit === "metric") === metric));
    $("drive-unit").textContent = metric ? "m" : "yd";
  }

  // ---------------------------------------------------------------- the page

  let drawn; // redraws the hole
  function put(id, html) {
    const el = $(id);
    const before = el.querySelector(".tile.is-red")?.textContent;
    el.innerHTML = html;
    const tile = el.querySelector(".tile.is-red");
    if (drawn && tile && tile.textContent !== before) flip(tile);
  }

  function writeAddress() {
    const q = new URLSearchParams({ h });
    if (h > 0) q.set("t", goal);
    for (const s of STATS) if (typed[s.key] !== undefined) q.set(s.key, typed[s.key]);
    if (metric) q.set("u", "metric");
    history.replaceState(history.state, "", `?${q}${location.hash}`);
  }

  function render() {
    const v = view({ h, goal, typed, metric });
    put("answer", v.answer());
    put("parts", v.parts());
    put("table-lead", v.tableLead());
    put("averages", v.table());
    if (drawn) drawn(v.hole());
    else drawn = drawHole($("hole"), v.hole());
    renderOwn();
    writeAddress();
  }

  // ---------------------------------------------------------------- handicap and goal

  const goalStep = stepper($("goal"), { value: 0, min: 0, max: 29, label: "Goal handicap", onChange: (t) => { goal = t; render(); } });
  handicap($("hcp"), {
    onChange(next) {
      // A goal the reader picked stays. The default one moves with the handicap.
      const asked = h === undefined ? Number.parseInt(query.get("t"), 10) : goal === defaultGoal(h) ? NaN : goal;
      h = next;
      goal = asked >= 0 && asked < h ? asked : defaultGoal(h);
      goalStep.setRange(0, Math.max(0, h - 1), goal);
      $("goal-control").hidden = h === 0;
      render();
    },
  });
}

fetch(new URL("data/benchmark.json", import.meta.url))
  .then((r) => { if (!r.ok) throw new Error(`benchmark.json: ${r.status}`); return r.json(); })
  .then(start)
  .catch((e) => {
    console.warn(e);
    $("app-error").hidden = false;
    $("controls").hidden = $("own").hidden = true;
  });
