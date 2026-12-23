/*
 * The chance a putt drops on start line alone, by length. Solid lines come from startline.js. Dotted lines are
 * make rates from the make-putt tool. chartSvg(data, { width }) returns a string. drawChart(el, data) draws it
 * and returns update(data).
 *
 *   data = { alt, st: a state from parseQuery(), checks: data/checks.json or null }
 */

import { FT, make, pMake } from "./startline.js";
import { presetSd } from "./view.js";

const n = (v) => v.toFixed(1);

export function chartSvg({ alt, st, checks }, { width: W }) {
  const names = W >= 560 ? { you: "You", tour: "Top Tour pros", elite: "Elite golfers", tour_pct: "Tour, every miss", hcp_15: "15 handicap, every miss" }
    : { you: "You", tour: "Top Tour", elite: "Elite", tour_pct: "Tour, all", hcp_15: "15, all" };
  const H = Math.round(Math.min(380, Math.max(300, W * 0.5)));
  const pad = { l: 48, r: W >= 560 ? 192 : 78, t: 12, b: 48 };
  const [lo, hi] = [Math.min(st.m ? 1 : 3, st.d), st.m ? 6 : 20];
  const toM = (x) => (st.m ? x : x * FT);
  const X = (x) => pad.l + ((x - lo) / (hi - lo)) * (W - pad.l - pad.r), Y = (p) => pad.t + (1 - p / 100) * (H - pad.t - pad.b);
  const text = (x, y, s, extra = "") => `<text x="${n(x)}" y="${n(y)}" font-size="15" fill="var(--ink)" ${extra}>${s}</text>`;
  const path = (pts, style) => `<path d="M${pts.map(([x, p]) => `${n(X(x))} ${n(Y(p))}`).join("L")}" fill="none" ${style}/>`;
  const sd = st.sd ?? presetSd(st.c);
  const start = make(toM(st.d), st.f, st.p, sd, st.v).start;
  const model = (mu, s) => Array.from({ length: 81 }, (_, i) => lo + ((hi - lo) * i) / 80).map((x) => [x, 100 * pMake(toM(x), mu, s, st.v)]);
  const real = (key) => checks.ft.map((ft, i) => [st.m ? ft * FT : ft, checks[key][i]]).filter(([x, p]) => p !== null && x >= lo - 1e-9 && x <= hi + 1e-9);
  const lines = [
    ...(checks ? [["tour_pct", real("tour_pct"), 'stroke="var(--tour)" stroke-width="2.5" stroke-dasharray="2 5"'], ["hcp_15", real("hcp_15"), 'stroke="var(--h10)" stroke-width="2.5" stroke-dasharray="2 5"']] : []),
    ["tour", model(0, presetSd("tour")), 'stroke="var(--tour)" stroke-width="3"'],
    ["elite", model(0, presetSd("elite")), 'stroke="var(--h20)" stroke-width="3"'],
    ["you", model(start, sd), 'stroke="var(--you)" stroke-width="4"'],
  ];
  // Names stand in a column on the right, in the order the lines end, and step apart when the lines meet.
  const ends = lines.map(([k, pts]) => ({ k, x: X(pts.at(-1)[0]), y: Y(pts.at(-1)[1]) })).sort((a, b) => a.y - b.y);
  ends.forEach((e, i) => { e.at = Math.max(e.y, i ? ends[i - 1].at + 19 : 0); });
  for (let i = ends.length - 1; i >= 0; i--) ends[i].at = Math.min(ends[i].at, i < ends.length - 1 ? ends[i + 1].at - 19 : H - pad.b - 4);
  const right = W - pad.r;
  const ticks = st.m ? [1, 2, 3, 4, 5, 6] : [3, 5, 10, 15, 20];
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${alt}">` +
    [0, 25, 50, 75, 100].map((p) => `<path d="M${pad.l} ${n(Y(p))}H${right}" stroke="var(--line)"/>${text(pad.l - 8, Y(p) + 5, p, 'text-anchor="end"')}`).join("") +
    ticks.map((x) => text(X(x), H - pad.b + 20, x, 'text-anchor="middle"')).join("") +
    text((pad.l + right) / 2, H - 6, `Putt length, ${st.m ? "meters" : "feet"}`, 'text-anchor="middle"') +
    `<path d="M${n(X(st.d))} ${pad.t}V${H - pad.b}" stroke="var(--ink)" stroke-dasharray="3 5"/>` +
    lines.map(([, pts, style]) => path(pts, style)).join("") +
    lines.slice(-3).map(([k]) => { const [mu, s] = k === "you" ? [start, sd] : [0, presetSd(k)]; return `<circle cx="${n(X(st.d))}" cy="${n(Y(100 * pMake(toM(st.d), mu, s, st.v)))}" r="6" fill="var(--${k === "elite" ? "h20" : k})" stroke="#fff" stroke-width="2"/>`; }).join("") +
    `<g class="names">${ends.map((e) => `<path d="M${n(e.x + 3)} ${n(e.y)}L${n(right + 12)} ${n(e.at)}" stroke="var(--line)" stroke-width="1.5"/>${text(right + 16, e.at + 5, names[e.k])}`).join("")}</g></svg>`;
}

export function drawChart(el, data) {
  let drawn = 0;
  const draw = () => {
    drawn = Math.round(el.clientWidth);
    if (drawn) el.innerHTML = chartSvg(data, { width: drawn });
  };
  new ResizeObserver(() => { if (Math.round(el.clientWidth) !== drawn) draw(); }).observe(el);
  draw();
  return (next) => { data = next; draw(); };
}
