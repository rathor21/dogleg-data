/*
 * Bars and shaded grids for the articles. ES module, no dependencies, no page access.
 *
 *   barsSvg(data, { width, height })     bars that run left to right, in groups, each with its number at its end
 *   data = {
 *     alt: "...",                        what the chart says, in words. Required.
 *     max, min: 0,                       the ends of the scale
 *     text: (v) => `${v}%`,              how a number prints
 *     groups: [{ label: "10 handicap", note: "estimate", bars: [{ value, name: "Fairway", color, text }] }],
 *   }                                    note, name and text are optional
 *
 *   gridSvg(data, { width, height })     a grid of numbers, darker for more
 *   data = { alt, corner: "Handicap", title: "Yards on the hole", cols: ["Light", ...],
 *            rows: [{ label, note, values: [..] }], max, text: (v) => "0.12" }
 *
 * height is optional. Text is 15px, 14px in a tight grid, at the width you pass. The title over the chart belongs to the page.
 */

const n = (v) => v.toFixed(1);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const wide = (s, size = 15) => String(s).length * size * 0.6;
const write = (x, y, s, extra = "", size = 15) => `<text x="${n(x)}" y="${n(y)}" font-size="${size}" fill="var(--ink)" ${extra}>${esc(s)}</text>`;
const start = (alt, W, H) => `<svg viewBox="0 0 ${W} ${n(H)}" role="img" aria-label="${esc(alt)}">`;

export function barsSvg({ alt, groups, max, min = 0, text = String }, { width: W, height }) {
  if (!alt) throw new Error("barsSvg needs data.alt, the chart in words");
  const beside = W >= 520 || Math.max(...groups.map((g) => wide(g.label))) < W * 0.28; // names on the left, or over their bars when that is too tight
  const left = beside ? Math.max(...groups.flatMap((g) => [wide(g.label), wide(g.note ?? "", 14)])) + 16 : 0;
  const ends = groups.flatMap((g) => g.bars.map((b) => `${b.text ?? text(b.value)}  ${b.name ?? ""}`));
  const right = Math.max(...ends.map((s) => wide(s))) + 14;
  const before = min < 0 ? wide(text(min)) + 10 : 0;
  const count = groups.reduce((k, g) => k + g.bars.length, 0);
  const head = beside ? 0 : 25;
  let bar = groups[0].bars.length > 1 ? 24 : 32, gap = 20;
  if (height) { const k = (height - 4 - groups.length * (head + (groups[0].bars.length - 1) * 3)) / (count * bar + (groups.length - 1) * gap); bar = Math.min(64, bar * k); gap = Math.min(40, gap * k); }
  const X = (v) => left + before + ((v - min) / (max - min)) * (W - left - before - right);
  let y = 0, out = "";
  for (const g of groups) {
    const tall = g.bars.length * (bar + 3) - 3;
    if (beside) {
      const mid = y + tall / 2 + 5 - (g.note ? 8 : 0);
      out += write(left - 14, mid, g.label, 'text-anchor="end"') + (g.note ? write(left - 14, mid + 17, g.note, 'text-anchor="end" class="soft"', 14) : "");
    } else out += write(0, y + 15, g.note ? `${g.label}, ${g.note}` : g.label);
    y += head;
    for (const b of g.bars) {
      const [a, z] = [X(Math.min(0, b.value)), X(Math.max(0, b.value))];
      out += `<rect class="bar" x="${n(a)}" y="${n(y)}" width="${n(Math.max(1, z - a))}" height="${n(bar)}" fill="${b.color}"/>`;
      const said = b.text ?? text(b.value);
      out += b.value < 0 ? write(a - 7, y + bar / 2 + 6, said, 'text-anchor="end" class="value"', 17)
        : `<text x="${n(z + 7)}" y="${n(y + bar / 2 + 6)}" font-size="15" fill="var(--ink)"><tspan class="value" font-size="17">${esc(said)}</tspan>${b.name ? `<tspan class="soft" dx="6">${esc(b.name)}</tspan>` : ""}</text>`;
      y += bar + 3;
    }
    y += gap - 3;
  }
  const H = height ?? y - gap + 4;
  return start(alt, W, H) + (min < 0 ? `<path d="M${n(X(0))} 0V${n(Math.min(H, y - gap))}" stroke="var(--ink)"/>` : "") + out + "</svg>";
}

export function gridSvg({ alt, corner, title, cols, rows, max, text = String }, { width: W, height }) {
  if (!alt) throw new Error("gridSvg needs data.alt, the chart in words");
  const tight = W / (cols.length + 2) < 62, size = tight ? 14 : 17;
  const left = Math.max(wide(corner, 14), ...rows.map((r) => Math.max(wide(r.label), wide(r.note ?? "", 14)))) + 10;
  const top = 50, cell = (W - left) / cols.length;
  const row = height ? (height - top) / rows.length : tight ? 44 : 50;
  let out = write(left + (W - left) / 2, 15, title, 'text-anchor="middle"') + write(0, 40, corner, 'class="soft"', 14);
  cols.forEach((c, i) => { out += write(left + (i + 0.5) * cell, 40, c, 'text-anchor="middle"', tight ? 14 : 15); });
  rows.forEach((r, k) => {
    const y = top + k * row;
    out += write(0, y + row / 2 + (r.note ? -3 : 5), r.label) + (r.note ? write(0, y + row / 2 + 14, r.note, 'class="soft"', 14) : "");
    r.values.forEach((v, i) => {
      out += `<rect class="cell" x="${n(left + i * cell)}" y="${n(y)}" width="${n(cell - 2)}" height="${n(row - 2)}" fill="color-mix(in srgb, var(--g) ${Math.round(5 + 55 * Math.min(1, v / max))}%, #fff)"/>` +
        `<text class="value" x="${n(left + (i + 0.5) * cell - 1)}" y="${n(y + row / 2 + size / 3)}" font-size="${size}" text-anchor="middle" fill="var(--ink)">${esc(text(v))}</text>`;
    });
  });
  return start(alt, W, top + rows.length * row) + out + "</svg>";
}
