/*
 * A driving range from above with two landing spots: a striped range ball, and the strip where a real ball comes
 * down. ES module, no dependencies.
 *
 *   drawTwoBalls(el, data)               draws into el (a <div class="picture">) and redraws when el changes
 *                                        width. Returns update(data) for new numbers.
 *   twoBallsSvg(data, { width, tall })   the same picture as an SVG string. Works in node, for share images.
 *
 *   data = {
 *     alt: "A driving range ...",          what the picture says, in words. Required.
 *     ticks: [{ at: 50, label: "50" }],    yards from the tee, and the name on the line
 *     range: { at: 165, value: "165 yd", label: "range ball" },            optional
 *     real: { from: 173, to: 177, value: "Real ball", label: "lands here" },   optional
 *   }
 *
 * Each ball has its own lane, so a gap of two yards still shows. Tiles stand outside the range.
 */

const MIN_PX = 14;
const WIDE_FROM = 560;
const WIDE = { box: [820, 380], along: [46, 780], across: [110, 270], tiles: [6, 296], digits: 38, words: 17, tile: 70, ball: 13 };
const TALL = { box: [390, 470], along: [432, 30], across: [118, 268], tiles: [2, 388], digits: 30, words: 15, tile: 58, ball: 11 };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const n = (v) => v.toFixed(1);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function twoBallsSvg(data, { width = 820, tall = width < WIDE_FROM } = {}) {
  if (!data.alt) throw new Error("twoBallsSvg needs data.alt, the picture in words");
  const D = tall ? TALL : WIDE;
  const [W, H] = D.box, maxWidth = tall ? 440 : 900;
  const words = Math.max(D.words, MIN_PX / (Math.min(width, maxWidth) / W)), tileH = D.tile + words - D.words;
  const { range, real, ticks } = data;
  const far = Math.max(range?.at ?? 0, real?.to ?? 0) * 1.05;
  const along = (yd) => D.along[0] + (yd / far) * (D.along[1] - D.along[0]);
  const [c0, c1] = D.across, step = Math.sign(D.along[1] - D.along[0]);
  const lane = { real: c0 + (c1 - c0) * 0.32, range: c0 + (c1 - c0) * 0.72 }, tee = (lane.real + lane.range) / 2;
  const xy = (a, c) => (tall ? [c, a] : [a, c]);
  const pt = (a, c) => xy(a, c).map(n).join(" ");
  const slab = (a0, a1, b0, b1, style) => {
    const [x, y] = xy(Math.min(a0, a1), Math.min(b0, b1)), long = Math.abs(a1 - a0), wide = Math.abs(b1 - b0);
    return `<rect x="${n(x)}" y="${n(y)}" width="${n(tall ? wide : long)}" height="${n(tall ? long : wide)}" ${style}/>`;
  };
  const rule = (d, style = "") => `<path d="${d}" fill="none" stroke="var(--gd)" stroke-width="3" ${style}/>`;
  const start = D.along[0] - step * 34, stop = D.along[1] + step * 26;

  // The first tile stands above the range, or left of it on a phone. The second stands on the other side.
  const tile = (t, a, first) => {
    const w = Math.max(tall ? 70 : 96, String(t.value).length * D.digits * 0.4 + 22, String(t.label).length * words * 0.56 + 18);
    const x = tall ? (first ? D.tiles[0] : D.tiles[1] - w) : clamp(a - w / 2, 2, W - w - 2);
    const y = tall ? clamp(a - tileH / 2, 2, H - tileH - 6) : D.tiles[first ? 0 : 1];
    return { mid: tall ? [first ? x + w : x, y + tileH / 2] : [x + w / 2, first ? y + tileH : y],
      svg: `<g class="tag" transform="translate(${n(x)} ${n(y)})"><rect y="4" width="${n(w)}" height="${n(tileH)}" rx="4" fill="var(--gd)"/><rect width="${n(w)}" height="${n(tileH)}" rx="4" fill="var(--tile)"/>` +
        `<text class="digits" x="${n(w / 2)}" y="${n(D.digits)}" text-anchor="middle" font-size="${D.digits}" fill="var(--ink)">${esc(t.value)}</text>` +
        `<text x="${n(w / 2)}" y="${n(tileH - 9)}" text-anchor="middle" font-size="${n(words)}" fill="var(--ink)">${esc(t.label)}</text></g>` };
  };
  const path = (a, c) => rule(`M${pt(D.along[0], tee)}L${pt(D.along[0] + (a - D.along[0]) * 0.3, c)}L${pt(a, c)}`, 'stroke-dasharray="2 9" stroke-linecap="round" stroke-linejoin="round"');

  let lines = "", balls = "", tiles = "", zone = "";
  if (real) {
    const mid = along((real.from + real.to) / 2), thick = Math.max(8, Math.abs(along(real.to) - along(real.from)));
    if (real.to > real.from) zone = slab(mid - thick / 2, mid + thick / 2, c0 + 6, (c0 + c1) / 2 + (c1 - c0) * 0.02, 'class="zone" rx="3" fill="var(--red)"');
    const t = tile(real, mid, true);
    lines += path(mid - step * (thick / 2), lane.real) + rule(`M${n(t.mid[0])} ${n(t.mid[1])}L${pt(mid, zone ? c0 + 6 : lane.real)}`);
    balls += `<circle class="ball" cx="${n(xy(mid, lane.real)[0])}" cy="${n(xy(mid, lane.real)[1])}" r="${D.ball}" fill="#fff" stroke="var(--gd)" stroke-width="3"/>`;
    tiles += t.svg;
  }
  if (range) {
    const a = along(range.at), [x, y] = xy(a, lane.range), t = tile(range, a, false), r = D.ball;
    lines += path(a, lane.range) + rule(`M${n(t.mid[0])} ${n(t.mid[1])}L${pt(a, lane.range)}`);
    // Range balls carry stripes, so it cannot pass for the real one.
    balls += `<g transform="translate(${n(x)} ${n(y)})"><circle class="ball" r="${r}" fill="#ffe27a" stroke="var(--gd)" stroke-width="3"/><path d="M${n(-r * 0.92)} ${n(-r * 0.32)}H${n(r * 0.92)}M${n(-r * 0.92)} ${n(r * 0.32)}H${n(r * 0.92)}" stroke="var(--gd)" stroke-width="2.5"/></g>`;
    tiles += t.svg;
  }
  const marks = ticks.filter((t) => t.at < far * 0.99).map((t) => {
    const a = along(t.at), edge = tall ? [c1 - 7, a - 6] : [a - 7, c1 - 9];
    const clear = !range || Math.abs(along(range.at) - a) > (tall ? 24 : 40);
    return rule(`M${pt(a, c0)}L${pt(a, c1)}`, 'style="stroke:#fff;stroke-width:2"') + (clear ? `<text x="${n(edge[0])}" y="${n(edge[1])}" text-anchor="end" font-size="${n(words)}" fill="var(--gd)">${esc(t.label)}</text>` : "");
  }).join("");
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(data.alt)}" style="max-width:${maxWidth}px">` +
    slab(start, stop, c0, c1, 'rx="16" fill="var(--semi)"') + slab(D.along[0], stop - step * 12, c0 + 12, c1 - 12, 'rx="10" fill="var(--fair)"') + marks + zone +
    slab(D.along[0] - 14, D.along[0] + 14, tee - 24, tee + 24, 'rx="4" fill="var(--grn)"') + lines + balls + `<g class="tiles">${tiles}</g></svg>`;
}

export function drawTwoBalls(el, data) {
  let drawn = 0;
  const draw = () => {
    drawn = Math.round(el.clientWidth);
    if (drawn) el.innerHTML = twoBallsSvg(data, { width: drawn });
  };
  new ResizeObserver(() => { if (Math.round(el.clientWidth) !== drawn) draw(); }).observe(el);
  draw();
  return (next) => { data = next; draw(); };
}
