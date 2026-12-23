/*
 * A green from above with the hole in the middle and a hundred tee shots where they stop, to scale.
 * ES module, no dependencies. It knows nothing about any one tool.
 *
 *   drawScatter(el, data)               draws into el (a <div class="picture">) and redraws when el changes
 *                                       width. Returns update(data) for new numbers.
 *   scatterSvg(data, { width, tall })   the same picture as an SVG string. Works in node, for share images.
 *
 *   data = {
 *     alt: "A green from above ...",    what the picture says, in words. Required.
 *     sigma: 60,                        the spread of the shots, in feet. Shots fall in a round normal pattern.
 *     half: { at: 70, value: "70 ft", label: "half stop inside" },     the red ring, and its tile
 *     most: { at: 128, value: "128 ft", label: "9 in 10 inside" },     the dashed ring, and its tile
 *     green: 45,                        feet from the hole to the edge of the green
 *   }
 *
 * The scale follows the spread, so all hundred shots stay in the picture and the green looks smaller for a
 * wide pattern. The hole is drawn bigger than life, because at this scale it would not show.
 */

const MIN_PX = 14;
const WIDE_FROM = 560;
const WIDE = { box: [820, 440], center: [410, 220], reach: 212, digits: 40, words: 17, tile: 72, ball: 4.5 };
const TALL = { box: [390, 496], center: [195, 250], reach: 186, digits: 30, words: 15, tile: 58, ball: 3.8 };
const SHOTS = 100;
const TURN = 2.399963; // the golden angle, which spreads the shots evenly

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const n = (v) => v.toFixed(1);

export function scatterSvg(data, { width = 820, tall = width < WIDE_FROM } = {}) {
  if (!data.alt) throw new Error("scatterSvg needs data.alt, the picture in words");
  const D = tall ? TALL : WIDE;
  const [W, H] = D.box, [cx, cy] = D.center, maxWidth = tall ? 440 : 900;
  const words = Math.max(D.words, MIN_PX / (Math.min(width, maxWidth) / W)), tileH = D.tile + words - D.words;
  const stop = (i) => data.sigma * Math.sqrt(-2 * Math.log(1 - (i + 0.5) / SHOTS)); // the exact quantiles
  const k = (D.reach - D.ball - 3) / stop(SHOTS - 1);
  const shots = Array.from({ length: SHOTS }, (_, i) => `<circle cx="${n(cx + stop(i) * k * Math.cos(i * TURN))}" cy="${n(cy - stop(i) * k * Math.sin(i * TURN))}" r="${D.ball}"/>`).join("");
  const ring = (r, style) => `<circle cx="${cx}" cy="${cy}" r="${n(r * k)}" fill="none" ${style}/>`;

  // The tiles stand in the corners, clear of the rings, with a line to the nearest point of each ring.
  const tile = (t, left) => {
    const w = Math.max(String(t.value).length * D.digits * 0.4 + 22, String(t.label).length * words * 0.54 + 18);
    const x = left ? 2 : W - w - 2, y = left ? 2 : tall ? H - tileH - 6 : 2;
    const from = [left ? x + w - 12 : x + 12, tall && !left ? y : y + tileH];
    const dx = from[0] - cx, dy = from[1] - cy, d = Math.hypot(dx, dy), r = t.at * k;
    return { line: `<path d="M${n(from[0])} ${n(from[1])}L${n(cx + (dx / d) * r)} ${n(cy + (dy / d) * r)}" stroke="var(--gd)" stroke-width="3"/>`,
      svg: `<g class="tag" transform="translate(${n(x)} ${n(y)})"><rect y="4" width="${n(w)}" height="${n(tileH)}" rx="4" fill="var(--gd)"/><rect width="${n(w)}" height="${n(tileH)}" rx="4" fill="var(--tile)"/>` +
        `<text class="digits" x="${n(w / 2)}" y="${n(D.digits * 0.98)}" text-anchor="middle" font-size="${D.digits}" fill="var(--ink)">${esc(t.value)}</text>` +
        `<text x="${n(w / 2)}" y="${n(tileH - 9)}" text-anchor="middle" font-size="${n(words)}" fill="var(--ink)">${esc(t.label)}</text></g>` };
  };
  const tiles = [tile(data.half, true), tile(data.most, false)];
  const g = data.green * k, pole = tall ? 30 : 38;
  // The green is a little wider than deep, as most are.
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(data.alt)}" style="max-width:${maxWidth}px">` +
    `<circle cx="${cx}" cy="${cy}" r="${D.reach}" fill="var(--semi)"/>` +
    `<ellipse cx="${cx}" cy="${cy}" rx="${n(g * 1.22)}" ry="${n(g * 1.12)}" fill="var(--fair)"/><ellipse class="green" cx="${cx}" cy="${cy}" rx="${n(g * 1.06)}" ry="${n(g * 0.95)}" fill="var(--grn)"/>` +
    `<g fill="#fff" stroke="var(--gd)" stroke-width="1.3">${shots}</g>` +
    ring(data.most.at, 'stroke="var(--gd)" stroke-width="3" stroke-dasharray="8 7"') + ring(data.half.at, 'stroke="#fff" stroke-width="9"') + ring(data.half.at, 'stroke="var(--red)" stroke-width="5"') +
    tiles.map((t) => t.line).join("") +
    `<circle cx="${cx}" cy="${cy}" r="${tall ? 4.5 : 5.5}" fill="var(--gd)"/><path d="M${cx} ${cy}v-${pole}" stroke="var(--gd)" stroke-width="3.5"/><path class="flag" d="M${cx + 1} ${cy - pole}l${tall ? "17 7-17 7" : "22 9-22 9"}z" fill="var(--red)"/>` +
    `<g class="tiles">${tiles.map((t) => t.svg).join("")}</g></svg>`;
}

export function drawScatter(el, data) {
  let drawn = 0;
  const draw = () => {
    drawn = Math.round(el.clientWidth);
    if (drawn) el.innerHTML = scatterSvg(data, { width: drawn });
  };
  new ResizeObserver(() => { if (Math.round(el.clientWidth) !== drawn) draw(); }).observe(el);
  draw();
  return (next) => { data = next; draw(); };
}
