// The charts of the fairway and rough article. Every number comes from article-data.js. No page access.

import { barsSvg, gridSvg } from "../assets/js/pictures/bars.js";
import { linesSvg } from "../assets/js/pictures/lines.js";
import { DATA } from "./article-data.js";

const zip = (xs, ys) => xs.map((x, i) => [x, ys[i]]);
const pct = (v) => `${v.toFixed(0)}%`;
// Light and deep rough are the normal number times 0.5 and 1.7, so some land on a half. Those keep it.
export const yards = (v) => (Math.abs(v % 1 - 0.5) < 1e-9 ? v.toFixed(1) : v.toFixed(0));
const NAME = { tour: "Tour pro", 0: "Scratch", 10: "10 handicap", 20: "20 handicap", 30: "30 handicap" };
const COLOR = { tour: "var(--tour)", 0: "var(--soft)", 10: "var(--h10)", 20: "var(--h20)", 30: "var(--h30)" };
const LIE = { fairway: "var(--h10)", light: "#e99a9e", moderate: "var(--red)", deep: "#7c0b12" };
// A phone has no room for "handicap" at the end of each line.
const ends = (who, width) => (who === "tour" ? (width < 480 ? "Tour" : NAME.tour) : who === 0 ? NAME[0] : width < 480 ? String(who) : NAME[who]);

const WHO = ["tour", 10, 20, 30];
const line = (who, points, width) => ({ points, name: ends(who, width) + (who === 30 ? "*" : ""), color: COLOR[who], width: who === "tour" ? 4 : 3, dash: who === 30 ? "7 5" : undefined });

function pattern({ width: W, height }) {
  const stacked = W < 520;
  const side = stacked ? W : (W - 20) / 2;
  const H = height ?? (stacked ? 2 * (Math.min(side, 330) + 84) : side + 72);
  const size = stacked ? H / 2 - 84 : Math.min(side, H - 72);
  const view = 44, k = size / (2 * view), g = DATA.green;
  const one = (lie, name, share, i) => {
    const cx = (stacked ? 0 : i * (side + 20)) + side / 2, top = stacked ? i * (H / 2) : 0, cy = top + 46 + size / 2;
    const dots = DATA.spots[lie].filter(([x, y]) => Math.abs(x) < view - 1 && Math.abs(y) < view - 1).map(([x, y]) => {
      const on = Math.hypot(x, y) <= g;
      return `<circle cx="${(cx + x * k).toFixed(1)}" cy="${(cy - y * k).toFixed(1)}" r="${on ? 4.2 : 3.2}" ${on ? 'fill="#fff" stroke="var(--gd)" stroke-width="1.5"' : 'fill="var(--gd)" opacity=".5"'}/>`;
    }).join("");
    return `<text x="${cx.toFixed(1)}" y="${top + 30}" text-anchor="middle" fill="var(--ink)"><tspan class="digits value" font-size="32">${pct(share)}</tspan><tspan dx="8" font-size="16">${name}</tspan></text>` +
      `<rect x="${(cx - size / 2).toFixed(1)}" y="${top + 46}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" rx="6" fill="var(--semi)"/>` +
      `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(g * k).toFixed(1)}" fill="var(--grn)"/>${dots}` +
      `<g transform="translate(${(cx - size / 2).toFixed(1)} ${(top + 46 + size + 16).toFixed(1)})"><path d="M0 -5V0H${(10 * k).toFixed(1)}V-5" fill="none" stroke="var(--gd)" stroke-width="2"/><text x="${(10 * k + 8).toFixed(1)}" y="3" font-size="14" fill="var(--ink)">10 yd</text></g>`;
  };
  const { fairway, rough_moderate: rough } = DATA.pattern;
  return `<svg viewBox="0 0 ${W} ${H.toFixed(1)}" role="img" aria-label="Two round greens with the same 20 handicap shot pattern from 150 yards. From the fairway ${pct(fairway)} of shots stop on the green. From normal rough ${pct(rough)} do.">` +
    one("fairway", "from the fairway", fairway, 0) + one("rough", "from the rough", rough, 1) + "</svg>";
}

export const CHARTS = {
  worth: {
    title: "The fairway is worth far more to a Tour pro",
    unit: "Yards closer a rough ball has to be to match a fairway ball",
    source: "Tour: Mark Broadie, 2011. Handicaps: Lou Stagner and Arccos. *The 30 handicap line is an estimate.",
    file: ["chart1_handicap_breakeven", 2680, 1920],
    draw: ({ width, height }) => linesSvg({
      alt: `What the fairway is worth by distance. From 150 yards it is worth ${WHO.map((w) => `${yards(DATA.at150[w])} yards to a ${NAME[w]}`).join(", ")}.`,
      x: { min: 20, max: 250, ticks: [50, 100, 150, 200, 250], title: "Yards from the fairway ball to the pin" },
      y: { min: -10, max: 80, ticks: [0, 20, 40, 60, 80], title: "Yards" },
      lines: WHO.map((w) => line(w, zip(DATA.worth.yards, DATA.worth[w]), width)),
      dots: WHO.map((w) => ({ x: 150, y: DATA.at150[w], color: COLOR[w] })),
      notes: [{ x: 150, y: DATA.at150.tour, text: `${yards(DATA.at150.tour)} yards`, at: "corner" }, { x: 150, y: DATA.at150[10], text: `${yards(DATA.at150[30])} to ${yards(DATA.at150[10])}`, at: "above" }],
      mark: 150,
    }, { width, height: height ?? (width > 520 ? 280 : undefined) }), // short, so the first laptop screen holds it
  },
  flat: {
    title: "A Tour pro scores about the same from 60 yards as from 90",
    unit: "Average strokes to finish the hole, PGA Tour",
    source: "Mark Broadie, 2011, Table 9. Over 8 million PGA Tour shots, 2003 to 2010.",
    draw: ({ width, height }) => {
      const { yards: at, fairway, rough } = DATA.tour, i = at.indexOf(60), j = at.indexOf(90);
      return linesSvg({
        alt: `Average strokes to finish for a Tour pro. From the fairway it goes from ${fairway[i].toFixed(2)} at 60 yards to ${fairway[j].toFixed(2)} at 90. The rough adds about the same amount at every distance.`,
        x: { min: 10, max: 260, ticks: [50, 100, 150, 200, 250], title: "Yards to the pin" },
        y: { min: 2, max: 4, ticks: [2, 2.5, 3, 3.5, 4], title: "Strokes to finish", text: (v) => v.toFixed(1) },
        lines: [{ points: zip(at, rough), name: "Rough", color: "var(--red)", dash: "7 5" }, { points: zip(at, fairway), name: "Fairway", color: LIE.fairway, width: 4 }],
        dots: [{ x: 60, y: fairway[i], color: LIE.fairway }, { x: 90, y: fairway[j], color: LIE.fairway }],
        notes: [{ x: 90, y: fairway[j], text: `${fairway[i].toFixed(2)} at 60, ${fairway[j].toFixed(2)} at 90`, at: "under" }],
        band: [60, 140],
      }, { width, height });
    },
  },
  close: {
    title: "Every handicap is at its best from about 115 to 135 yards",
    unit: "How far the usual fairway shot stops from the hole, as a share of the distance",
    source: "Lou Stagner and Arccos, newsletter 71, 2024. Medians, fairway shots only.",
    draw: ({ width, height }) => linesSvg({
      alt: `Distance left to the hole as a percent of the shot. The low point is near 125 yards for all three handicaps. At 223 yards it is ${DATA.closeness[0].at(-1)}% for scratch, ${DATA.closeness[10].at(-1)}% for a 10 handicap and ${DATA.closeness[20].at(-1)}% for a 20 handicap.`,
      x: { min: 50, max: 225, ticks: [50, 100, 150, 200], title: "Yards to the pin" },
      y: { min: 0, max: 35, ticks: [0, 10, 20, 30], title: "Percent of the distance", text: (v) => `${v}%` },
      lines: [20, 10, 0].map((w) => line(w, zip(DATA.closeness.yards, DATA.closeness[w]), width)),
      band: [115, 135],
    }, { width, height }),
  },
  rough: {
    title: "Deep rough makes the fairway worth more",
    unit: "Yards the fairway is worth from 150 yards out",
    source: "Normal rough: Broadie 2011 for the Tour, Stagner and Arccos for handicaps. Light, deep and the 30 handicap row are estimates.",
    file: ["chart2_severity_scramble", 2700, 1440],
    draw: ({ width, height }) => {
      const kinds = [["Light", "light"], ["Normal", "moderate"], ["Deep", "deep"]];
      const rows = WHO.map((w) => ({ label: NAME[w], note: w === 30 ? "estimate" : undefined, values: kinds.map(([, k]) => DATA.at150[w] * DATA.rough[k]) }));
      return gridSvg({
        alt: `What the fairway is worth from 150 yards in light, normal and deep rough. ${rows.map((r) => `${r.label}: ${r.values.map(yards).join(", ")}`).join(". ")}.`,
        corner: "Golfer", title: "Kind of rough", cols: kinds.map(([name]) => name), rows, max: 127.5, text: yards,
      }, { width, height });
    },
  },
  gap: {
    title: "Ten yards closer does not make up for the rough on one shot",
    unit: "Greens hit: fairway ball from 125 yards, rough ball from 115",
    source: "Our simulation, from Arccos and PGA Tour miss distances. Every number is an estimate.",
    file: ["chart4_tenyard_gap", 2600, 1480],
    draw: ({ width, height }) => {
      const kinds = [["fairway", "Fairway", LIE.fairway], ["rough_light", "Light rough", LIE.light], ["rough_moderate", "Normal rough", LIE.moderate], ["rough_deep", "Deep rough", LIE.deep]];
      const groups = DATA.gap.tiers.map((t, i) => ({ label: NAME[t], bars: kinds.map(([k, name, color]) => ({ value: DATA.gap[k][i], name, color })) }));
      return barsSvg({ alt: `Greens hit from 125 yards in the fairway against 115 in the rough. ${groups.map((g) => `${g.label}: ${g.bars.map((b) => `${pct(b.value)} ${b.name.toLowerCase()}`).join(", ")}`).join(". ")}.`, max: 80, text: pct, groups }, { width, height });
    },
  },
  pattern: {
    title: "The same shot pattern finds fewer greens from the rough",
    unit: `A 20 handicap from 150 yards. White dots stop on the green. ${DATA.spots.fairway.length} shots each.`,
    source: "Our simulation, from Arccos miss distances. An estimate. The worst misses land outside the picture.",
    file: ["chart5_landing_pattern", 2800, 1520],
    draw: pattern,
  },
  greens: {
    title: "The rough costs a Tour pro more greens than it costs you",
    unit: "Greens hit from 150 yards, fairway against normal rough",
    source: "Our simulation, from Arccos and PGA Tour miss distances. Every number is an estimate.",
    file: ["chart3_montecarlo_gir", 2500, 1440],
    draw: ({ width, height }) => {
      const groups = DATA.same.tiers.map((t, i) => ({ label: NAME[t], bars: [{ value: DATA.same.fairway[i], name: "Fairway", color: LIE.fairway }, { value: DATA.same.rough_moderate[i], name: "Rough", color: LIE.moderate }] }));
      return barsSvg({ alt: `Greens hit from 150 yards. ${groups.map((g) => `${g.label}: ${pct(g.bars[0].value)} from the fairway, ${pct(g.bars[1].value)} from the rough`).join(". ")}.`, max: 80, text: pct, groups }, { width, height });
    },
  },
};
