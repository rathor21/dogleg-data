// The charts of the tee shot article. Every number comes from article-data.js, and every one is an estimate. No page access.

import { barsSvg, gridSvg } from "../assets/js/pictures/bars.js";
import { linesSvg } from "../assets/js/pictures/lines.js";
import { DATA } from "./article-data.js";

const zip = (xs, ys) => xs.map((x, i) => [x, ys[i]]);
const name = (h) => (h === 0 ? "Scratch" : `${h} handicap`);
const SOURCE = "Our model, fitted to Shot Scope averages. Every number is an estimate.";
// Darker for the better golfer. The 10 handicap is red, because it is the answer. It runs on top of the 5 handicap line.
const SHADE = { 0: "#073a28", 5: "#9cc9ae", 10: "var(--red)", 15: "#23804f", 20: "#3f9c66", 25: "#5fae80", 30: "#6f9c80" };
const signed = (v) => `${v < 0 ? "\u2212" : "+"}${Math.abs(v).toFixed(2)}`;
// Small charts side by side, as many as get 270px each.
const columns = (width, count) => (width >= 1100 ? count : width >= 628 ? 2 : 1);
const panels = (list, width) => `<div class="panels" style="--n:${columns(width, list.length)}">${list.map(([title, svg]) => `<div><p>${title}</p>${svg}</div>`).join("")}</div>`;
const split = (width, height, count) => { const n = columns(width, count), rows = Math.ceil(count / n); return { width: Math.floor((width - (n - 1) * 28) / n), height: height && Math.floor((height - (rows - 1) * 22) / rows - 38) }; };

export const QUOTE = { ...DATA.quote, said: Math.round(DATA.quote.need / 5) * 5 }; // to the nearest 5 yards

export const CHARTS = {
  need: {
    title: "Your handicap sets the drive you need more than the hole does",
    unit: "Yards off the tee to score within a tenth of a stroke of your handicap",
    source: SOURCE.replace("Every", "*The 30 handicap is past the Shot Scope data. Every"),
    file: ["002_chart1_cost_line", 2680, 1920],
    draw: ({ width, height }) => {
      const { holes } = DATA.need, at = (h) => DATA.need[h][holes.indexOf(400)];
      return linesSvg({
        alt: `The drive each handicap needs on par 4s from 300 to 480 yards. On a 400-yard hole: ${DATA.tiers.map((h) => `${name(h)} ${at(h).toFixed(0)} yards`).join(", ")}.`,
        x: { min: 300, max: 480, ticks: [300, 340, 380, 420, 460], title: "Length of the par 4, yards" },
        y: { min: 160, max: 280, ticks: [160, 200, 240, 280], title: "Drive you need, yards" },
        lines: [0, 5, 15, 20, 25, 30, 10].map((h) => ({ points: zip(holes, DATA.need[h]), name: (width < 480 && h ? String(h) : name(h)) + (h === 30 ? "*" : ""), color: SHADE[h], width: h === 5 ? 9 : h === 10 ? 4 : 3, dash: h === 30 ? "7 5" : undefined })),
        dots: [{ x: QUOTE.hole, y: DATA.need[10][holes.indexOf(QUOTE.hole)], color: "var(--red)" }],
        notes: [{ x: QUOTE.hole, y: DATA.need[10][holes.indexOf(QUOTE.hole)], text: `About ${QUOTE.said}`, at: "below" }],
      }, { width, height: height ?? (width > 520 ? 290 : undefined) });
    },
  },
  flat: {
    title: "Give back 16 to 24 yards and you lose a tenth of a stroke",
    unit: "Strokes over or under your handicap's average on a 400-yard par 4, by drive",
    source: `${SOURCE} The shaded part is every drive within a tenth of a stroke.`,
    file: ["002_chart2_flat_zone", 2680, 1920],
    draw: ({ width, height }) => {
      const { drives, score, typical, need } = DATA.flat;
      return panels(Object.keys(score).map((h) => {
        const over = score[h].map((s) => s - typical[h]);
        const spare = DATA.average[h] - need[h];
        return [`${h} handicap: ${spare.toFixed(0)} yards to spare`, linesSvg({
          alt: `A ${h} handicap on a 400-yard par 4. The average drive of ${DATA.average[h].toFixed(0)} yards matches the average score. A drive of ${need[h].toFixed(0)} costs a tenth of a stroke.`,
          x: { min: 150, max: 310, ticks: [150, 200, 250, 300], title: "Drive, yards" },
          y: { min: -0.5, max: 0.7, ticks: [-0.4, 0, 0.4], title: "Strokes", text: (v) => (v ? signed(v).slice(0, 4) : "0") },
          lines: [{ points: zip(drives, over), name: "", color: "var(--g)", width: 4 }],
          band: [need[h], 310],
          dots: [{ x: need[h], y: DATA.flat.margin, color: "var(--red)" }, { x: DATA.average[h], y: 0, color: "var(--tour)" }],
          notes: [{ x: need[h], y: DATA.flat.margin, text: `Needs ${need[h].toFixed(0)}`, at: "left" }, { x: DATA.average[h], y: 0, text: `Hits ${DATA.average[h].toFixed(0)}`, at: "corner" }],
        }, { ...split(width, height, 4), ...(height ? {} : { height: 230 }) })];
      }), width);
    },
    citeZoom: 1.05,
  },
  shorter: {
    title: "You pay for a shorter tee shot on the approach",
    unit: "Strokes lost on a 400-yard par 4, 15 handicap",
    source: `${SOURCE} The drives compare with the average 236-yard drive.`,
    file: ["002_chart3_decomposition", 2680, 1920],
    draw: ({ width, height }) => {
      const { drives, clubs } = DATA.shorter, size = split(width, height, 2);
      const CLUB = { wood: "3-wood", hybrid: "Hybrid", iron: "4-iron" };
      return panels([
        ["Driver, but shorter", barsSvg({
          alt: `Strokes lost with driver at each distance. ${Object.entries(drives).map(([d, v]) => `${d} yards: ${signed(v)}`).join(", ")}.`, min: -0.12, max: 0.36, text: signed,
          groups: Object.entries(drives).map(([d, v]) => ({ label: `${d} yards`, bars: [{ value: v, color: v > 0 ? "var(--red)" : "var(--h10)" }] })),
        }, size)],
        ["A shorter club", barsSvg({
          alt: `Strokes lost against driver. ${Object.entries(clubs).map(([c, v]) => `${CLUB[c]}: ${signed(v.net)}, after ${signed(v.approach)} for the longer approach`).join(". ")}.`, max: 0.36, text: signed,
          groups: Object.entries(clubs).map(([c, v]) => ({ label: CLUB[c], bars: [{ value: v.approach, name: "approach", color: "#a9b3ac" }, { value: v.net, name: "in all", color: "var(--red)" }] })),
        }, size)],
      ], width);
    },
  },
  wood: {
    title: "A 3-wood costs you an eighth of a stroke at most",
    unit: "Strokes lost with 3-wood in place of driver",
    source: SOURCE,
    file: ["002_chart4_club_map", 2680, 1920],
    draw: ({ width, height }) => {
      const { holes } = DATA.wood, all = DATA.tiers.flatMap((h) => DATA.wood[h]);
      return gridSvg({
        alt: `Strokes lost with 3-wood by handicap and hole length. Every number is between ${Math.min(...all).toFixed(2)} and ${Math.max(...all).toFixed(2)}.`,
        corner: width < 480 ? "Hcp" : "Handicap", title: "Length of the par 4, yards", cols: holes.map((h, i) => (width >= 480 || i % 2 === 0 ? h : "")),
        rows: DATA.tiers.map((h) => ({ label: String(h), values: DATA.wood[h] })), max: 0.16, text: (v) => (width < 480 ? v.toFixed(2).slice(1) : v.toFixed(2)),
      }, { width, height });
    },
  },
  out: {
    title: "How many lost balls make the 3-wood pay?",
    unit: "Extra drives out of bounds, on top of the other club's, on a 400-yard par 4",
    source: `${SOURCE} A ball out of bounds costs 2 strokes.`,
    file: ["002_chart6_bailout", 2680, 1920],
    draw: ({ width, height }) => {
      const each = (p) => Math.round(100 / p);
      const bar = (club, label, color) => (h) => ({ value: DATA.out[club][h], name: `${label}, 1 in ${each(DATA.out[club][h])}`, color });
      const [wood, hybrid] = [bar("wood", "3-wood", "var(--red)"), bar("hybrid", "hybrid", "var(--h20)")];
      return barsSvg({
        alt: `The share of driver tee shots lost out of bounds that evens up a safer club. ${DATA.tiers.map((h) => `${name(h)}: 1 in ${each(DATA.out.wood[h])} for a 3-wood, 1 in ${each(DATA.out.hybrid[h])} for a hybrid`).join(". ")}.`,
        max: 10.5, text: (v) => `${v.toFixed(1)}%`, groups: DATA.tiers.map((h) => ({ label: name(h), bars: [wood(h), hybrid(h)] })),
      }, { width, height });
    },
  },
  quote: { // the number to share. It is the answer at the top of the page, so the page does not draw it twice.
    title: "230 yards off the tee is enough for a 10 handicap",
    unit: `On a ${QUOTE.hole}-yard par 4`,
    source: SOURCE,
    file: ["002_chart5_quote_card", 2680, 1920],
    draw: ({ width, height }) => `<div class="answer" style="width:${width}px;height:${height}px;padding:${height > 380 ? 40 : 14}px 30px;display:grid;grid-template-columns:auto 1fr;gap:40px;align-items:center;background:var(--rough);color:var(--gd);border-radius:6px">` +
      `<div class="tile is-red" style="--size:${Math.min(210, height * 0.62)}px;margin:0">${QUOTE.said}</div><div><p class="unit" style="font-size:22px;line-height:1.3">yards off the tee scores within a tenth of a stroke of a typical ${QUOTE.handicap} handicap</p>` +
      `<p style="font-size:18px;margin-top:14px">That is ${(QUOTE.average - QUOTE.need).toFixed(0)} yards under the average ${QUOTE.handicap} handicap drive, and it leaves ${QUOTE.hole - QUOTE.said} in.</p></div></div>`,
  },
};
