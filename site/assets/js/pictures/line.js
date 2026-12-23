/*
 * A putt from above: the ball at the bottom, the hole at the top, the line it starts on, and a fan of the
 * lines a golfer starts on. ES module, no dependencies. It knows nothing about any one tool.
 *
 *   drawLine(el, data)          draws into el (a <div class="picture">) and redraws when el changes width.
 *                               Returns update(data).
 *   lineSvg(data, { width })    the same picture as an SVG string.
 *
 *   data = {
 *     alt: "A putt from above ...",     the picture in words. Required.
 *     length: 3.05,                     ball to hole. Every length is in one unit.
 *     start: 0.83,                      degrees off the aim line, + is right
 *     spread: 0.87,                     optional: one standard deviation of the starts, in degrees. The light
 *                                       fan is one each side of the start line and the faint fan is two.
 *     hole: 0.054, open: 0.041,         half the hole's width, and half the width that catches the ball
 *     startTile, holeTile, openTile: { value, label },   number tiles
 *   }
 *
 * Left and right are drawn wider than life so a small angle shows, and the picture prints how much. The drawing
 * uses real pixels, so its text keeps its size. From 640px up the tiles stand beside the green. Below that
 * they stand above and under it.
 */

const WIDE_FROM = 640;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const n = (v) => v.toFixed(1);
const tan = (deg) => Math.tan((clamp(deg, -80, 80) * Math.PI) / 180);

export function lineSvg(data, { width = 820 } = {}) {
  if (!data.alt) throw new Error("lineSvg needs data.alt, the picture in words");
  const W = Math.min(900, width), wide = W >= WIDE_FROM;
  const digits = wide ? 46 : 36, words = wide ? 17 : 15, th = digits + words + 17;
  const size = (t) => Math.max(wide ? 92 : 74, String(t.value).length * digits * 0.36 + 20, String(t.label).length * words * 0.5 + 18);
  const tile = (t, x, y) => {
    const w = size(t);
    return `<g class="tag" transform="translate(${n(x - w / 2)} ${n(y)})"><rect y="4" width="${n(w)}" height="${th}" rx="4" fill="var(--gd)"/>` +
      `<rect width="${n(w)}" height="${th}" rx="4" fill="var(--tile)"/><text class="digits" x="${n(w / 2)}" y="${n(digits * 0.94)}" text-anchor="middle" font-size="${digits}" fill="var(--ink)">${esc(t.value)}</text>` +
      `<text x="${n(w / 2)}" y="${th - 9}" text-anchor="middle" font-size="${words}" fill="var(--ink)">${esc(t.label)}</text></g>`;
  };
  const { length: L, start, spread = 0, hole, open } = data;
  const side = start < 0 ? -1 : 1; // the hole's tile and the start's tile stand on the side the ball starts

  // The green, with a rim on each side like the other greens on the site.
  const gutter = wide ? 196 : 12;
  const [gx, gy, gw, gh] = [gutter, wide ? 14 : th + 30, W - 2 * gutter, wide ? 410 : 380];
  const p = (x, y) => `${n(gx + x * gw)} ${n(gy + y * gh)}`;
  const green = `M${p(0.5, 0)}C${p(0.8, -0.01)} ${p(0.97, 0.05)} ${p(0.985, 0.25)}S${p(0.94, 0.55)} ${p(0.98, 0.76)}S${p(0.8, 1.01)} ${p(0.52, 1)}S${p(0.03, 0.98)} ${p(0.015, 0.76)}S${p(0.07, 0.45)} ${p(0.02, 0.24)}S${p(0.2, 0.01)} ${p(0.5, 0)}Z`;
  const cx = gx + gw / 2, yHole = gy + 96, yBall = gy + gh - 36;
  const ky = (yBall - yHole) / L, far = (yBall - gy + 20) / ky;
  const reach = Math.max(3.2 * hole, 1.12 * (Math.abs(L * tan(start)) + hole), 1.05 * L * tan(Math.abs(start) + spread));
  const kx = (gw / 2 - 18) / reach, times = kx / ky;
  const x = (along, deg) => cx + along * tan(deg) * kx, y = (along) => yBall - along * ky;
  const fan = (k, opacity) => `<path class="fan" d="M${n(cx)} ${n(yBall)}L${n(x(far, start - k * spread))} ${n(y(far))}H${n(x(far, start + k * spread))}z" fill="#fff" opacity="${opacity}"/>`;
  const rx = hole * kx, ry = clamp(rx * 0.3, 8, 26), ro = open * kx;
  const xAt = x(L, start), yBar = yHole - ry - 16;
  const lead = (...q) => `<path d="M${q.map((a) => a.map(n).join(" ")).join("L")}" fill="none" stroke="var(--gd)" stroke-width="2.5"/>`;

  const [ht, ot, st] = [data.holeTile, data.openTile, data.startTile];
  const near = (t, s) => clamp(s < 0 ? size(t) / 2 + 1 : W - size(t) / 2 - 1, size(t) / 2 + 1, W - size(t) / 2 - 1);
  const [hX, oX, sX] = [near(ht, side), near(ot, -side), near(st, side)];
  const hY = wide ? yHole - th / 2 + 12 : 0, oY = wide ? yBar - th / 2 + 4 : 0;
  const sAlong = L * 0.3, sFrom = [x(sAlong, start), y(sAlong)];
  const sY = wide ? sFrom[1] - th / 2 : gy + gh + 22;
  const edge = (X, t, s) => X - s * (size(t) / 2);
  const tiles = (wide
    ? lead([xAt, yHole], [edge(hX, ht, side), yHole + 12]) + lead([cx - side * (ro + 2), yBar], [edge(oX, ot, -side), yBar]) + lead(sFrom, [edge(sX, st, side), sFrom[1]])
    : lead([xAt, yHole], [hX, th]) + lead([cx - side * ro * 0.6, yBar], [oX, th]) + lead(sFrom, [sX, sY])) +
    tile(ht, hX, hY) + tile(ot, oX, oY) + tile(st, sX, sY);
  const dot = (X, Y) => `<circle cx="${n(X)}" cy="${n(Y)}" r="6" fill="#fff" stroke="var(--gd)" stroke-width="3"/>`;

  const t = times >= 10 ? Math.round(times) : Math.round(times * 2) / 2;
  const [nx, anchor] = side > 0 ? [2, "start"] : [W - 2, "end"];
  const under = !wide && W < size(st) + 172; // no room beside the start's tile
  const note = ["Left and right drawn", `${t} times as wide`].map((s, i) => `<text class="scale" x="${nx}" y="${n((wide ? gy + gh - 22 : gy + gh + (under ? th + 48 : 42)) + i * 20)}" text-anchor="${anchor}" font-size="${wide ? 16 : 15}" fill="var(--gd)">${s}</text>`).join("");
  const H = wide ? gy + gh + 14 : sY + th + (under ? 56 : 6);
  return `<svg viewBox="0 0 ${n(W)} ${n(H)}" role="img" aria-label="${esc(data.alt)}" style="max-width:${n(W)}px">` +
    `<clipPath id="dd-line"><path d="${green}"/></clipPath>` +
    `<path d="${green}" fill="none" stroke="var(--semi)" stroke-width="${wide ? 26 : 20}"/><path d="${green}" fill="var(--grn)" stroke="var(--fair)" stroke-width="${wide ? 12 : 10}"/>` +
    `<g clip-path="url(#dd-line)">${spread ? fan(2, 0.2) + fan(1, 0.3) : ""}` +
    `<path d="M${n(cx)} ${n(yBall)}V${gy}" stroke="#fff" stroke-width="3" stroke-dasharray="8 7"/></g>` +
    `<ellipse class="hole" cx="${n(cx)}" cy="${n(yHole)}" rx="${n(rx)}" ry="${n(ry)}" fill="var(--gd)"/>` +
    `<path class="open" d="M${n(cx - ro)} ${n(yBar - 8)}v16M${n(cx + ro)} ${n(yBar - 8)}v16M${n(cx - ro)} ${n(yBar)}H${n(cx + ro)}" stroke="var(--tile)" stroke-width="5"/>` +
    `<g clip-path="url(#dd-line)"><path d="M${n(cx)} ${n(yBall)}L${n(x(far, start))} ${n(y(far))}" stroke="#fff" stroke-width="9"/><path class="start" d="M${n(cx)} ${n(yBall)}L${n(x(far, start))} ${n(y(far))}" stroke="var(--red)" stroke-width="5"/></g>` +
    tiles + dot(xAt, yHole) + dot(...sFrom) +
    `<circle class="ball" cx="${n(cx)}" cy="${n(yBall)}" r="${wide ? 12 : 10}" fill="#fff" stroke="var(--gd)" stroke-width="4"/>${note}</svg>`;
}

export function drawLine(el, data) {
  let drawn = 0;
  const draw = () => {
    drawn = Math.round(el.clientWidth);
    if (drawn) el.innerHTML = lineSvg(data, { width: drawn });
  };
  new ResizeObserver(() => { if (Math.round(el.clientWidth) !== drawn) draw(); }).observe(el);
  draw();
  return (next) => { data = next; draw(); };
}
