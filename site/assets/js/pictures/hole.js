/*
 * The yardage-book hole: a golf hole seen from above with number tiles pinned to it.
 * ES module, no dependencies. It knows nothing about any one tool.
 *
 *   drawHole(el, data)              draws into el (a <div class="picture">) and redraws when el changes
 *                                   width. Returns update(data) for new numbers.
 *   holeSvg(data, { width, tall })  the same picture as an SVG string. Works in node, for share images.
 *
 *   data = {
 *     alt: "Strokes lost: approach 2.0, ...",      what the picture says, in words. Required.
 *     tiles: [{
 *       at: "tee" | "fairway" | "around" | "green",  the part of the hole the tile is pinned to
 *       value: "2.0",                                the number, as text
 *       label: "Approach",                           the words under it
 *       weight: 2.0,                                 optional: a bigger dot for a bigger number, 0 to 5
 *       answer: true,                                optional: red. One tile per picture.
 *     }]
 *   }
 *
 * The wide drawing is for boxes of 640px and up, the tall one for phones and narrow columns.
 * Text grows inside the drawing as the box shrinks, so it never shows under 14px.
 *
 * Pattern for the other pictures in this folder: draw<Name>(el, data) returns update(data),
 * <name>Svg(data, options) returns a string, data.alt is required, colors come from dd.css.
 */

const MIN_PX = 14;
const WIDE_FROM = 640;

const WIDE = {
  box: [820, 470], stroke: 170, digits: 58, words: 17, tile: [158, 88], dot: [8, 6], flagpole: 78, pennant: "42 15-42 16", sandScale: 1, teeBox: [38, 360, 46, 40],
  line: "M62 380H210Q300 380 340 300T480 210H752",
  fairway: "M150 380H210Q300 380 340 300T480 210H600",
  rough: "M62 380H210Q300 380 340 300T480 210H690",
  green: [692, 206, 112, 88], flag: [752, 208], sand: [508, 296],
  water: "M448 40C480 6 560 10 580 48S566 116 524 116 424 74 448 40Z",
  // each part: the dot on the hole, then the middle of its tile
  parts: { tee: [150, 380, 150, 250], fairway: [388, 240, 318, 118], around: [560, 250, 560, 396], green: [690, 208, 690, 62] },
};
const TALL = {
  box: [390, 500], stroke: 92, digits: 46, words: 16, tile: [148, 74], dot: [6, 2.6], flagpole: 56, pennant: "32 11-32 12", sandScale: 0.62, teeBox: [64, 450, 40, 30],
  line: "M84 468V340Q84 262 170 236T256 120V84",
  fairway: "M84 420V340Q84 262 170 236T256 150V140",
  rough: "M84 470V340Q84 262 170 236T256 120V100",
  green: [256, 88, 74, 62], flag: [278, 86], sand: [146, 124],
  water: "M22 128C46 98 110 104 122 140S96 204 58 200 0 162 22 128Z",
  parts: { tee: [84, 392, 218, 410], fairway: [170, 236, 306, 318], around: [256, 164, 314, 224], green: [244, 88, 76, 46] },
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function tileSvg(D, scale, t) {
  const [w0, h0] = D.tile;
  const [bw, bh] = D.box;
  const words = Math.max(D.words, MIN_PX / scale);
  // About 0.56 of the letter height per letter in Libre Franklin 600, plus a margin.
  const w = Math.max(w0, String(t.label).length * words * 0.56 + 16, String(t.value).length * D.digits * 0.4 + 20);
  const h = h0 + (words - D.words);
  const [, , x, y] = D.parts[t.at];
  const left = clamp(x - w / 2, 2, bw - w - 2);
  const top = clamp(y - h / 2, 2, bh - h - 6);
  const ink = t.answer ? "#fff" : "var(--ink)";
  return `<g transform="translate(${left.toFixed(1)} ${top.toFixed(1)})">` +
    `<rect y="4" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="4" fill="var(--gd)"/>` +
    `<rect width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="4" fill="${t.answer ? "var(--red)" : "var(--tile)"}"/>` +
    `<text class="digits" x="${(w / 2).toFixed(1)}" y="${(D.digits * 0.93).toFixed(1)}" text-anchor="middle" font-size="${D.digits}" fill="${ink}">${esc(t.value)}</text>` +
    `<text x="${(w / 2).toFixed(1)}" y="${(h - 9).toFixed(1)}" text-anchor="middle" font-size="${words.toFixed(1)}" fill="${ink}">${esc(t.label)}</text></g>`;
}

export function holeSvg(data, { width = 820, tall = width < WIDE_FROM } = {}) {
  if (!data.alt) throw new Error("holeSvg needs data.alt, the picture in words");
  const D = tall ? TALL : WIDE;
  const [bw, bh] = D.box;
  const maxWidth = tall ? 440 : 900; // a phone drawing blown up to a tablet's width pushes the page down
  const scale = Math.min(width, maxWidth) / bw;
  for (const t of data.tiles) if (!D.parts[t.at]) throw new Error(`holeSvg: no part called ${t.at}`);
  const [gx, gy, rx, ry] = D.green;
  const [fx, fy] = D.flag;
  const [tx, ty, tw, th] = D.teeBox;

  const pins = data.tiles.map((t) => {
    const [x, y, lx, ly] = D.parts[t.at];
    const r = D.dot[0] + clamp(t.weight ?? 0, 0, 5) * D.dot[1] * (tall ? 1 : 0.9);
    return `<path d="M${x} ${y}L${lx} ${ly}" stroke="var(--gd)" stroke-width="3"/>` +
      `<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}" fill="${t.answer ? "var(--red)" : "#fff"}" stroke="var(--gd)" stroke-width="4"/>`;
  }).join("");

  return `<svg viewBox="0 0 ${bw} ${bh}" role="img" aria-label="${esc(data.alt)}" style="max-width:${maxWidth}px">` +
    `<path d="${D.rough}" fill="none" stroke="var(--semi)" stroke-width="${D.stroke}" stroke-linecap="round"/>` +
    `<path d="${D.fairway}" fill="none" stroke="var(--fair)" stroke-width="${D.stroke * 0.6}" stroke-linecap="round"/>` +
    `<path d="${D.water}" fill="var(--water)"/>` +
    `<ellipse cx="${gx}" cy="${gy}" rx="${rx}" ry="${ry}" fill="var(--grn)"/>` +
    `<path transform="translate(${D.sand}) scale(${D.sandScale})" d="M0 0c10-16 34-18 48-6s28 4 40 14-2 30-22 30-24-8-42-6-34-14-24-32z" fill="var(--sand)" stroke="#d9c79c" stroke-width="3"/>` +
    `<rect x="${tx}" y="${ty}" width="${tw}" height="${th}" rx="4" fill="var(--grn)"/>` +
    `<path d="${D.line}" fill="none" stroke="var(--gd)" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>` +
    `<path d="M${fx} ${fy}v-${D.flagpole}" stroke="var(--gd)" stroke-width="4"/>` +
    `<path d="M${fx + 2} ${fy - D.flagpole}l${D.pennant}z" fill="var(--red)"/>` +
    pins + data.tiles.map((t) => tileSvg(D, scale, t)).join("") + `</svg>`;
}

export function drawHole(el, data) {
  let drawn = 0;
  const draw = () => {
    drawn = Math.round(el.clientWidth);
    if (drawn) el.innerHTML = holeSvg(data, { width: drawn });
  };
  new ResizeObserver(() => { if (Math.round(el.clientWidth) !== drawn) draw(); }).observe(el);
  draw();
  return (next) => { data = next; draw(); };
}
