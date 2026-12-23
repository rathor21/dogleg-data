/*
 * A line chart: a few lines, each named at its right end. ES module, no dependencies.
 *
 *   drawLines(el, data)            draws into el and redraws when el changes width. Returns update(data).
 *   linesSvg(data, { width })      the same chart as an SVG string
 *
 *   data = {
 *     alt: "...",                                     what the chart says, in words. Required.
 *     x: { min, max, ticks: [100, 150], title: "Yards to the pin" },
 *     y: { min, max, ticks: [0, 20], title: "...", text: (v) => `${v}%` },     text is optional
 *     lines: [{ points: [[x, y], ...], name: "You, 15", color: "var(--you)", width: 4, dash: "6 5" }],
 *     dots: [{ x, y, color }],                        optional: points on a line
 *     mark: 150,                                      optional: a dotted line up the chart at this x
 *   }
 *
 * The title over the chart states the finding and belongs to the page.
 */

const n = (v) => v.toFixed(1);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const SIZE = 15;

export function linesSvg({ alt, x, y, lines, dots = [], mark }, { width: W }) {
  if (!alt) throw new Error("linesSvg needs data.alt, the chart in words");
  const H = Math.round(Math.min(400, Math.max(300, W * 0.5)));
  const text = y.text ?? String;
  const wide = (s) => String(s).length * SIZE * 0.62;
  const pad = { t: 34, b: 50, l: Math.max(...y.ticks.map((t) => wide(text(t)))) + 14, r: Math.max(...lines.map((l) => wide(l.name))) + 14 };
  const X = (v) => pad.l + ((v - x.min) / (x.max - x.min)) * (W - pad.l - pad.r);
  const Y = (v) => pad.t + (1 - (v - y.min) / (y.max - y.min)) * (H - pad.t - pad.b);
  const label = (px, py, s, extra = "") => `<text x="${n(px)}" y="${n(py)}" font-size="${SIZE}" fill="var(--ink)" ${extra}>${esc(s)}</text>`;

  // Names slide apart when two lines end close together.
  const names = lines.map((l) => ({ ...l, want: Y(l.points.at(-1)[1]) })).sort((a, b) => a.want - b.want);
  names.forEach((l, i) => { l.y = Math.max(l.want, i ? names[i - 1].y + SIZE + 4 : pad.t); });
  for (let i = names.length - 1; i >= 0; i--) names[i].y = Math.min(names[i].y, i < names.length - 1 ? names[i + 1].y - SIZE - 4 : H - pad.b);

  let last = -Infinity;
  const ticks = x.ticks.filter((t) => { const at = X(t); if (at - last < wide(t) + 10) return false; last = at; return true; });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(alt)}">` +
    y.ticks.map((t) => `<path d="M${n(pad.l)} ${n(Y(t))}H${n(W - pad.r)}" stroke="var(${t === 0 ? "--soft" : "--line"})"/>` + label(pad.l - 8, Y(t) + 5, text(t), 'text-anchor="end"')).join("") +
    ticks.map((t) => label(X(t), H - pad.b + 22, t, 'text-anchor="middle"')).join("") +
    label(0, 15, y.title) + label((pad.l + W - pad.r) / 2, H - 6, x.title, 'text-anchor="middle"') +
    (mark === undefined ? "" : `<path class="mark" d="M${n(X(mark))} ${pad.t}V${H - pad.b}" stroke="var(--ink)" stroke-dasharray="3 5"/>`) +
    lines.map((l) => `<path class="line" d="M${l.points.map(([a, b]) => `${n(X(a))} ${n(Y(b))}`).join("L")}" fill="none" stroke="${l.color}" stroke-width="${l.width ?? 3}"${l.dash ? ` stroke-dasharray="${l.dash}"` : ""} stroke-linejoin="round"/>`).join("") +
    dots.map((d) => `<circle cx="${n(X(d.x))}" cy="${n(Y(d.y))}" r="6" fill="${d.color}" stroke="#fff" stroke-width="2"/>`).join("") +
    `<g class="names">${names.map((l) => label(W - pad.r + 8, l.y + 5, l.name)).join("")}</g></svg>`;
}

export function drawLines(el, data) {
  let drawn = 0;
  const draw = () => {
    drawn = Math.round(el.clientWidth);
    if (drawn) el.innerHTML = linesSvg(data, { width: drawn });
  };
  new ResizeObserver(() => { if (Math.round(el.clientWidth) !== drawn) draw(); }).observe(el);
  draw();
  return (next) => { data = next; draw(); };
}
