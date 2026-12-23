/*
 * Starts the ball flight article. Loads the live model from flight.js, writes every data-num from
 * article-numbers.js, and draws the charts. If the model does not load, the page keeps the numbers and the main
 * charts that were written into the HTML, and the detailed charts show a note.
 */
import { drawCharts } from "../assets/js/article.js";
import { loadModel } from "./flight.js";
import { computeNumbers } from "./article-numbers.js";
import { createCharts } from "./charts.js";
import { startTable } from "./fig-start.js";
import { drawCurve } from "./fig-curve.js";
import { drawAttack } from "./fig-attack.js";
import { drawDriver } from "./fig-driver.js";
import { drawWindows } from "./fig-windows.js";
import { drawPresets } from "./fig-presets.js";

const FIGS = { curve: drawCurve, attack: drawAttack, driver: drawDriver, windows: drawWindows, presets: drawPresets };

function failed(err) {
  console.error("Ball flight article: model failed to load", err);
  for (const host of document.querySelectorAll("[data-fig] .fig-plot, [data-fig] .table-wrap")) {
    host.textContent = "This chart did not load. Reload the page to try again. The numbers in the text are right without it.";
  }
}

async function main() {
  const model = await loadModel();
  const nums = new Map(computeNumbers(model).map((n) => [n.key, n.text]));
  for (const el of document.querySelectorAll("[data-num]")) {
    const v = nums.get(el.dataset.num);
    if (v === undefined) console.warn("Unknown data-num key", el.dataset.num);
    else el.textContent = v;
  }
  drawCharts(createCharts(model));
  startTable(document.getElementById("start-table"), model);
  for (const fig of document.querySelectorAll("[data-fig]")) FIGS[fig.dataset.fig](fig, model);
  document.documentElement.dataset.figuresReady = "true";
}

main().catch(failed);
