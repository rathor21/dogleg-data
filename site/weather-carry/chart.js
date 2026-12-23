/*
 * The two charts behind the weather answer: the change in carry for one club as a line, with what other people
 * published as a band. drawChart(el, data) draws into el and redraws when el changes width. data comes from charts()
 * in words.js: { title, unit, axis, line: [[x, y]], band: [[x, low, high]], today: [x, text] }.
 */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const n1 = (v) => v.toFixed(1);
const stepFor = (span, count) => { const raw = span / count, p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 5, 10].map((m) => m * p).find((s) => s >= raw); };
const num = (v, d = 0) => v.toLocaleString("en-US", { maximumFractionDigits: d }).replace("-", "\u2212");

function chartSvg({ title, unit, axis, line, band, today }, W) {
  const H = 270, L = 48, R = 16, T = 34, B = 52;
  const xs = line.map((p) => p[0]), ys = [...line.map((p) => p[1]), ...band.flatMap((b) => [b[1], b[2]]), 0];
  const [x0, x1] = [xs[0], xs[xs.length - 1]];
  const pad = (Math.max(...ys) - Math.min(...ys)) * 0.08 || 1;
  const [y0, y1] = [Math.min(...ys) - pad, Math.max(...ys) + pad];
  const X = (x) => L + ((x - x0) / (x1 - x0)) * (W - L - R), Y = (y) => T + ((y1 - y) / (y1 - y0)) * (H - T - B);
  const ticks = (lo, hi, count) => { const s = stepFor(hi - lo, count); return Array.from({ length: Math.floor(hi / s + 1e-9) - Math.ceil(lo / s - 1e-9) + 1 }, (_, i) => (Math.ceil(lo / s - 1e-9) + i) * s); };
  const say = (x, y, s, anchor, more = "") => `<text x="${n1(x)}" y="${n1(y)}" text-anchor="${anchor}" font-size="14" fill="var(--ink)" ${more}>${esc(s)}</text>`;
  const path = (pts) => "M" + pts.map(([x, y]) => `${n1(X(x))} ${n1(Y(y))}`).join("L");
  const tx = X(Math.min(x1, Math.max(x0, today[0])));
  const word = `Today, ${today[1]}`;
  const right = tx + word.length * 8 + 8 < W;
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(title)}. The band is what others published.">`
    + ticks(y0, y1, 5).map((v) => `<path d="M${L} ${n1(Y(v))}H${W - R}" stroke="${Math.abs(v) < 1e-9 ? "var(--ink)" : "var(--line)"}" stroke-width="${Math.abs(v) < 1e-9 ? 1.5 : 1}"/>${say(L - 8, Y(v) + 5, (v > 0 ? "+" : "") + num(v, 1), "end")}`).join("")
    + ticks(x0, x1, W > 420 ? 6 : 4).map((v) => (X(v) > W - 22 ? "" : say(X(v), H - B + 20, num(v), "middle"))).join("") + say(W - R, H - 8, axis, "end") + say(4, 14, unit, "start")
    + `<path d="${path([...band.map(([x, lo]) => [x, lo]), ...[...band].reverse().map(([x, , hi]) => [x, hi])])}Z" fill="var(--h20)" fill-opacity=".22" stroke="var(--h20)" stroke-opacity=".6"/>`
    + `<path d="M${n1(tx)} ${T - 8}V${H - B}" stroke="var(--gd)" stroke-width="2" stroke-dasharray="4 5"/>${right ? say(Math.max(tx, 34), T - 14, word, "start") : say(tx, T - 14, word, "end")}`
    + `<path d="${path(line)}" fill="none" stroke="var(--red)" stroke-width="4" stroke-linejoin="round"/></svg>`;
}

export function drawChart(el, data) {
  let width = 0;
  const draw = () => { width = el.clientWidth; if (width) el.innerHTML = chartSvg(data, width); };
  new ResizeObserver(() => { if (el.clientWidth !== width) draw(); }).observe(el);
  draw();
  return (next) => { data = next; draw(); };
}
