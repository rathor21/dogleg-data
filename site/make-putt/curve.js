/*
 * Make percent by putt length: Tour pros in ink, the reader in red, and the counted bands as steps behind.
 * curveSvg(data, { width }) returns a string. drawCurve(el, data) draws it and returns update(data).
 *
 *   data = { alt, ft, h, metric, reader: false while the reader's line is hidden, steps: [handicaps with Arccos bands] }
 */

import { AMATEUR_FT, LENGTH_FT, S2, S6, S6_BANDS, SA_TOUR, p1, saFor } from "./makeputt.js";
import { FT_M } from "./view.js";

const PAD = { l: 48, r: 12, t: 12, b: 48 };
const [LO, HI] = LENGTH_FT.map(Math.log);
const n = (v) => v.toFixed(1);

export function curveSvg({ alt, ft, h, metric, reader, steps }, { width: W }) {
  const H = Math.round(Math.min(380, Math.max(290, W * 0.5)));
  const X = (x) => PAD.l + ((Math.log(x) - LO) / (HI - LO)) * (W - PAD.l - PAD.r);
  const Y = (p) => PAD.t + (1 - p / 100) * (H - PAD.t - PAD.b);
  const curve = (sa, [lo, hi]) => Array.from({ length: 91 }, (_, i) => Math.exp(Math.log(lo) + (Math.log(hi / lo) * i) / 90))
    .map((x, i) => `${i ? "L" : "M"}${n(X(x))} ${n(Y(100 * p1(x, sa)))}`).join("");
  const step = (lo, hi, p, style) => `<path class="step-line" d="M${n(X(Math.max(lo, LENGTH_FT[0])))} ${n(Y(p))}H${n(X(hi ?? LENGTH_FT[1]))}" stroke-width="8" ${style}/>`;
  const text = (x, y, s, extra = "") => `<text x="${n(x)}" y="${n(y)}" font-size="15" fill="var(--ink)" ${extra}>${s}</text>`;
  const ticks = metric ? [1, 2, 3, 4, 6, 12].map((m) => [m / FT_M, m]) : [2, 3, 5, 8, 14, 20, 40].map((f) => [f, f]);

  const grid = [0, 25, 50, 75, 100].map((p) => `<path d="M${PAD.l} ${n(Y(p))}H${W - PAD.r}" stroke="var(--line)"/>` + text(PAD.l - 8, Y(p) + 5, `${p}%`, 'text-anchor="end"')).join("");
  const axis = ticks.map(([x, s]) => text(X(x), H - PAD.b + 20, s, `text-anchor="${x > 38 ? "end" : "middle"}"`)).join("") +
    text((PAD.l + W - PAD.r) / 2, H - 6, `Putt length, ${metric ? "meters" : "feet"}`, 'text-anchor="middle"');
  const dot = (sa, color) => `<circle cx="${n(X(ft))}" cy="${n(Y(100 * p1(ft, sa)))}" r="6" fill="${color}" stroke="#fff" stroke-width="2"/>`;
  const mine = reader ? saFor(h) : null;
  const [, end] = AMATEUR_FT;
  // The names stay near their lines and step aside for the dashed marker.
  const mark = X(ft), clear = (from, to) => mark < from - 5 || mark > to + 5;
  const you = W < 640 ? "You" : `You, ${h}`, wide = (s) => s.length * 8.6;
  const tourAt = clear(X(5.4), X(5.4) + wide("Tour pros")) ? X(5.4) : mark + 8;
  const beside = X(end) + 4;
  const youName = clear(beside, beside + wide(you)) ? text(beside, W < 640 ? Y(0) - 5 : Y(100 * p1(end, mine ?? SA_TOUR)) + 8, you) : text(X(end) - 4, Y(0) - 5, you, 'text-anchor="end"');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${alt}">${grid}${axis}` +
    S2.map(([, lo, hi, p]) => step(lo, hi, p, 'stroke="var(--line)"')).join("") +
    (reader ? steps.flatMap((k) => S6_BANDS.map(([lo, hi], i) => step(lo, hi, S6[k][i], 'stroke="var(--you)" opacity=".28"'))).join("") : "") +
    `<path class="mark" d="M${n(X(ft))} ${PAD.t}V${H - PAD.b}" stroke="var(--ink)" stroke-dasharray="3 5"/>` +
    `<path class="line" d="${curve(SA_TOUR, LENGTH_FT)}" fill="none" stroke="var(--tour)" stroke-width="3"/>` +
    (reader ? `<path class="line" d="${curve(mine, AMATEUR_FT)}" fill="none" stroke="var(--you)" stroke-width="4"/>` : "") +
    dot(SA_TOUR, "var(--tour)") + (reader && ft <= end ? dot(mine, "var(--you)") : "") +
    `<g class="names" paint-order="stroke" stroke="#fff" stroke-width="5" stroke-linejoin="round">${text(tourAt, Y(84), "Tour pros")}` +
    (reader ? youName : "") + "</g></svg>";
}

export function drawCurve(el, data) {
  let drawn = 0;
  const draw = () => {
    drawn = Math.round(el.clientWidth);
    if (drawn) el.innerHTML = curveSvg(data, { width: drawn });
  };
  new ResizeObserver(() => { if (Math.round(el.clientWidth) !== drawn) draw(); }).observe(el);
  draw();
  return (next) => { data = next; draw(); };
}
