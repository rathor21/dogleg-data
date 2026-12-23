/*
 * Charts in an article. ES module, no dependencies.
 *
 *   figureHtml(id, chart, { tag })              the figure around a chart: finding, unit, drawing, source, links
 *   drawCharts(charts)                          draws every [data-chart] at its own width, and again when that changes
 *
 *   A page keeps its charts in charts.js: { worth: {
 *     title: "The finding, as a sentence",
 *     unit: "What the numbers count",
 *     source: "Who measured it. Estimate where it is one.",
 *     draw: ({ width, height }) => "<svg ...>",  height is set for the images only
 *     anchor: "fig-start",                        optional: the id of the figure, when it is not chart-<id>
 *     file: ["chart1_name", 2680, 1920],         optional: the image to download and its size, see scripts/seo/chart-images.mjs
 *   } }
 *
 * scripts/seo/prerender.mjs writes the figures into the page, so they are there without a script, and
 * scripts/seo/chart-images.mjs makes the images from the same draw().
 */

const PAGE_WIDTH = 700; // the width prerender draws at

export function figureHtml(id, { title, unit, source, draw, file, anchor = `chart-${id}` }, { tag = "h3" } = {}) {
  const save = file ? ` <a href="../assets/img/${file[0]}.png" download>Download the image</a>` : "";
  return `<${tag} class="figure-title">${title}</${tag}><p class="chart-unit">${unit}</p>` +
    `<div class="picture chart" data-chart="${id}">${draw({ width: PAGE_WIDTH })}</div>` +
    `<figcaption>${source}</figcaption><p class="figure-links"><a href="#${anchor}">Link to this chart</a>${save}</p>`;
}

export function drawCharts(charts, root = document) {
  for (const el of root.querySelectorAll("[data-chart]")) {
    const { draw } = charts[el.dataset.chart];
    let drawn = 0;
    const run = () => {
      const width = Math.round(el.clientWidth);
      if (!width || width === drawn) return;
      drawn = width;
      el.innerHTML = draw({ width });
    };
    new ResizeObserver(run).observe(el);
    run();
  }
}
