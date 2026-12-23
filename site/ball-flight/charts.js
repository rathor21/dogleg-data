// The three main charts of the ball flight article, from the live model. No page access, so prerender.mjs draws the same ones.
// The detailed charts with hover values are in fig-curve.js, fig-attack.js, fig-driver.js and fig-windows.js.

import { barsSvg } from "../assets/js/pictures/bars.js";
import { linesSvg } from "../assets/js/pictures/lines.js";
import { TRACKMAN_EXAMPLES, attackSweep, curveLines, startDirection } from "./article-data.js";

const SOURCE = "Our flight model, fitted to TrackMan averages. An estimate.";
const CLUB = { driver: ["Driver", "var(--red)"], "6i": ["6-iron", "var(--h10)"], pw: ["Wedge", "var(--h20)"] };
const deg = (v) => `${v.toFixed(1)}°`;

export function createCharts(model) {
  const start = startDirection(model), curves = curveLines(model).filter((l) => l.player === "pga"), sweep = attackSweep(model);
  return {
    start: {
      anchor: "fig-start",
      title: "Four degrees of face beats four degrees of path",
      unit: "How far right the ball starts, Tour player",
      source: SOURCE,
      draw: ({ width, height }) => {
        const groups = start.map((c) => {
          const at = (input) => c.rows.find((r) => r.input === input && r.value === 4).deg;
          return { label: c.label, bars: [{ value: at("face"), name: "face 4° right", color: "var(--red)" }, { value: at("path"), name: "path 4° right", color: "var(--h20)" }] };
        });
        return barsSvg({ alt: `Start direction. ${groups.map((g) => `${g.label}: ${g.bars.map((b) => `${deg(b.value)} with the ${b.name}`).join(", ")}`).join(". ")}.`, max: 3.5, text: deg, groups }, { width, height: height ?? (width > 520 ? 230 : undefined) });
      },
    },
    curve: {
      anchor: "fig-curve",
      title: "The driver curves most, by far",
      unit: "Yards of curve to the right, face open to the path, Tour player",
      source: `${SOURCE} The dots are two of TrackMan's own examples (2024). None covers a wedge.`,
      draw: ({ width, height }) => {
        const side = (l) => l.pts.filter((p) => p.f2p >= 0).map((p) => [p.f2p, p.curve]);
        const dots = TRACKMAN_EXAMPLES.filter((e) => e.tour === "pga" && e.f2p > 0).map((e) => ({ x: e.f2p, y: e.curve, color: CLUB[e.club][1] }));
        return linesSvg({
          alt: `Curve to the right with the face 0 to 6 degrees open to the path. At 2 degrees: ${curves.map((l) => `${CLUB[l.club][0]} ${Math.abs(l.pts.find((p) => p.f2p === 2).curve).toFixed(1)} yards`).join(", ")}.`,
          x: { min: 0, max: 6, ticks: [0, 1, 2, 3, 4, 5, 6], title: "Degrees the face is open to the path" },
          y: { min: 0, max: 60, ticks: [0, 20, 40, 60], title: "Yards of curve" },
          lines: curves.map((l) => ({ points: side(l), name: CLUB[l.club][0], color: CLUB[l.club][1], width: 4 })), dots,
        }, { width, height });
      },
    },
    attack: {
      anchor: "fig-attack",
      title: "Hitting up pays when the loft goes up with it",
      unit: "Carry in yards, Tour driver at 115 mph",
      source: "Our flight model, an estimate, and TrackMan's 2010 driver chart. The shaded part is past the chart's data.",
      draw: ({ width, height }) => {
        const of = (f) => sweep.rows.filter((r) => f(r) != null).map((r) => [r.attack, f(r)]);
        const first = sweep.rows[0], last = sweep.rows.at(-1), wide = width >= 480;
        return linesSvg({
          alt: `Carry by attack angle. With loft held it goes from ${first.carry.toFixed(0)} yards at 6 degrees down to ${last.carry.toFixed(0)} at 10 up. With loft following it goes from ${first.fol.carry.toFixed(0)} to ${last.fol.carry.toFixed(0)}.`,
          x: { min: -6, max: 10, ticks: wide ? [-6, -4, -2, 0, 2, 4, 6, 8, 10] : [-6, -2, 2, 6, 10], title: "Attack angle, degrees up" },
          y: { min: 250, max: 300, ticks: [250, 260, 270, 280, 290, 300], title: "Carry, yards" },
          lines: [
            { points: of((r) => r.fol.carry), name: wide ? "Loft goes up too" : "Loft up too", color: "var(--red)", width: 4 },
            { points: of((r) => r.tmCarry), name: "", color: "var(--h20)" },
            { points: of((r) => r.carry), name: "Loft held", color: "var(--tour)", dash: "7 5" },
          ],
          notes: [{ x: 5, y: sweep.rows.find((r) => r.attack === 5).tmCarry, text: "TrackMan chart", at: "left" }],
          band: [6, 10],
        }, { width, height });
      },
    },
  };
}
