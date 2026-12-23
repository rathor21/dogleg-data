/*
 * The putting green from above: a hole, distance rings around it, and number tiles pinned to the rings.
 * ES module, no dependencies. It knows nothing about any one tool.
 *
 *   drawGreen(el, data)              draws into el (a <div class="picture">) and redraws when el changes
 *                                    width. Returns update(data) for new numbers.
 *   greenSvg(data, { width, tall })  the same picture as an SVG string. Works in node, for share images.
 *
 *   data = {
 *     alt: "A putting green ...",    what the picture says, in words. Required.
 *     span: 20,                      the distance from the hole to the far edge. Every distance below is in
 *                                    the same unit, feet or anything else. Nothing may lie past it.
 *     rings: [{ at: 10,              distance from the hole. Pass them in any order, six at most.
 *               value: "17%",        optional: the number. Without it the ring gets a small name tag.
 *               label: "10 ft" }],   the words under the number, short
 *     answer: { at, value, label },  optional: the red ring and the big red tile
 *     ball: { at: 8, side: 0 },      optional: where the ball lies. side moves it across the line, + is right of
 *                                    the hole as the golfer sees it. Without it the ball sits on the answer's ring.
 *     path: [[8, 0], [4, 1], [0, 0]] optional: the roll, as [distance, side] points. A straight line without it.
 *   }
 *
 * Wide (640px and up): the hole is on the left, the tiles stand in a row above. Tall: the hole is at the
 * top, the tiles stand in a column on the left. Tiles that would touch slide apart, and a line ties each
 * one to its ring. The answer stands on the other side. No tile covers the green.
 */

const MIN_PX = 14;
const WIDE_FROM = 640;

// "along" runs from the hole to the ball. "across" is the other way, and the tiles stand on its low side.
const WIDE = {
  box: [820, 470], hole: [92, 224], reach: 672, digits: 52, words: 17, tile: [92, 78], answer: [138, 104], answerDigits: 74,
  line: 9, dot: 66, answerAt: 412, ends: [6, 814], flagpole: 74, pennant: "-40 14 40 15", pennantX: -2,
  green: "M24 233C14 152 66 121 190 124S420 113 560 118 806 126 800 224 716 331 560 324 330 340 206 331 34 321 24 233Z",
};
const TALL = {
  box: [390, 500], hole: [175, 76], reach: 384, digits: 38, words: 16, tile: [74, 62], answer: [104, 80], answerDigits: 52,
  line: 4, dot: 52, answerAt: 334, ends: [4, 494], flagpole: 56, pennant: "32 11-32 12", pennantX: 2,
  green: "M178 22C239 14 262 60 259 150S268 300 262 380 245 484 179 482 98 460 101 370 92 230 100 140 116 30 178 22Z",
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const n = (v) => v.toFixed(1);

// Middles as close to the wanted ones as they fit, in order, at least gap apart and inside the ends.
function spread(wanted, sizes, gap, [lo, hi]) {
  const at = [];
  wanted.forEach((w, i) => { at[i] = Math.max(w, i ? at[i - 1] + (sizes[i - 1] + sizes[i]) / 2 + gap : lo + sizes[i] / 2); });
  for (let i = at.length - 1; i >= 0; i--) at[i] = Math.min(at[i], i < at.length - 1 ? at[i + 1] - (sizes[i] + sizes[i + 1]) / 2 - gap : hi - sizes[i] / 2);
  return at;
}

// About 0.56 of the letter height per letter in Libre Franklin 600, plus a margin.
function size(D, words, t, red) {
  const [w, h] = red ? D.answer : D.tile;
  const digits = red ? D.answerDigits : D.digits;
  const text = String(t.label).length * words * 0.56 + 16;
  if (t.value === undefined) return { w: text, h: words + 14, digits: 0 };
  return { w: Math.max(w, text, String(t.value).length * digits * 0.42 + 18), h: h + words - D.words, digits };
}

function tileSvg(t, { w, h, digits }, words, x, y, red) {
  const ink = red ? "#fff" : "var(--ink)";
  return `<g transform="translate(${n(x - w / 2)} ${n(y - h / 2)})">` +
    `<rect y="4" width="${n(w)}" height="${n(h)}" rx="4" fill="var(--gd)"/>` +
    `<rect width="${n(w)}" height="${n(h)}" rx="4" fill="${red ? "var(--red)" : "var(--tile)"}"/>` +
    (digits ? `<text class="digits" x="${n(w / 2)}" y="${n(digits * 0.93)}" text-anchor="middle" font-size="${digits}" fill="${ink}">${esc(t.value)}</text>` : "") +
    `<text x="${n(w / 2)}" y="${n(h - (digits ? 9 : 10))}" text-anchor="middle" font-size="${n(words)}" fill="${ink}">${esc(t.label)}</text></g>`;
}

export function greenSvg(data, { width = 820, tall = width < WIDE_FROM } = {}) {
  if (!data.alt) throw new Error("greenSvg needs data.alt, the picture in words");
  const D = tall ? TALL : WIDE;
  const [bw, bh] = D.box;
  const maxWidth = tall ? 440 : 900;
  const words = Math.max(D.words, MIN_PX / (Math.min(width, maxWidth) / bw));
  const [hx, hy] = D.hole;
  const px = D.reach / data.span;
  // [along, across] in the picture's pixels, to x and y. A golfer behind the ball looks at the hole, so
  // right of the hole is up in the wide drawing and right in the tall one.
  const xy = (along, across) => (tall ? [hx + across, hy + along] : [hx + along, hy + across]);
  const spot = ([at, side = 0]) => xy(at * px, (tall ? side : -side) * px);
  const { answer } = data;
  const rings = [...(data.rings ?? [])].sort((a, b) => a.at - b.at);
  for (const r of [...rings, ...(answer ? [answer] : [])]) if (!(r.at > 0 && r.at <= data.span)) throw new Error(`greenSvg: ${r.at} is outside 0 to ${data.span}`);

  const circle = (at, style) => `<circle cx="${hx}" cy="${hy}" r="${n(at * px)}" fill="none" ${style}/>`;
  const sizes = rings.map((r) => size(D, words, r, false));
  // The dot where a tile's line meets its ring: a fixed way across the putt, or the ring's side when it is small.
  const dots = rings.map((r) => { const R = r.at * px, a = Math.min(D.dot, R); return [Math.sqrt(R * R - a * a), -a]; });
  const base = tall ? hy : hx;
  const middles = spread(dots.map(([along]) => base + along), sizes.map((s) => (tall ? s.h + 4 : s.w)), 6, D.ends);
  const tiles = rings.map((r, i) => {
    const edge = D.line + (tall ? sizes[i].w : sizes[i].h) / 2;
    return tall ? [edge, middles[i]] : [middles[i], edge];
  });

  let red = "", redLine = "";
  if (answer) {
    const s = size(D, words, answer, true);
    const [ax, ay] = spot([answer.at]);
    const x = clamp(tall ? D.answerAt : ax, s.w / 2 + 2, bw - s.w / 2 - 2);
    const y = clamp(tall ? ay : D.answerAt, s.h / 2 + 2, bh - s.h / 2 - 6);
    redLine = `<path d="M${n(ax)} ${n(ay)}L${n(x)} ${n(y)}" stroke="var(--gd)" stroke-width="3"/>`;
    red = tileSvg(answer, s, words, x, y, true);
  }
  const ball = data.ball ?? (answer && { at: answer.at });
  const roll = data.path ?? (ball && [[ball.at, ball.side], [0, 0]]);
  const id = tall ? "dd-green-tall" : "dd-green-wide";

  return `<svg viewBox="0 0 ${bw} ${bh}" role="img" aria-label="${esc(data.alt)}" style="max-width:${maxWidth}px">` +
    `<clipPath id="${id}"><path d="${D.green}"/></clipPath>` +
    `<path d="${D.green}" fill="var(--grn)" stroke="var(--semi)" stroke-width="${tall ? 30 : 40}" stroke-linejoin="round"/>` +
    `<path class="surface" d="${D.green}" fill="var(--grn)" stroke="var(--fair)" stroke-width="${tall ? 14 : 18}" stroke-linejoin="round"/>` +
    `<g class="rings" clip-path="url(#${id})">${rings.map((r) => circle(r.at, 'stroke="var(--rough)" stroke-width="2"')).join("")}` +
    (answer ? circle(answer.at, 'stroke="var(--tile)" stroke-width="10"') + circle(answer.at, 'stroke="var(--red)" stroke-width="5"') : "") + "</g>" +
    dots.map((d, i) => { const [x, y] = xy(...d); return `<path d="M${n(x)} ${n(y)}L${tiles[i].map(n).join(" ")}" stroke="var(--gd)" stroke-width="2.5"/><circle cx="${n(x)}" cy="${n(y)}" r="5" fill="#fff" stroke="var(--gd)" stroke-width="3"/>`; }).join("") +
    redLine +
    (roll ? `<path d="M${roll.map((p) => spot(p).map(n).join(" ")).join("L")}" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="1 9" stroke-linecap="round" stroke-linejoin="round"/>` : "") +
    `<ellipse cx="${hx}" cy="${hy}" rx="10" ry="8" fill="var(--gd)"/>` +
    `<path d="M${hx} ${hy}v-${D.flagpole}" stroke="var(--gd)" stroke-width="4"/>` +
    `<path class="flag" d="M${hx + D.pennantX} ${hy - D.flagpole}l${D.pennant}z" fill="var(--red)"/>` +
    (ball ? `<circle class="ball" cx="${n(spot([ball.at, ball.side])[0])}" cy="${n(spot([ball.at, ball.side])[1])}" r="${tall ? 9 : 11}" fill="#fff" stroke="var(--gd)" stroke-width="4"/>` : "") +
    `<g class="tiles">${rings.map((r, i) => tileSvg(r, sizes[i], words, ...tiles[i], false)).join("")}${red}</g></svg>`;
}

export function drawGreen(el, data) {
  let drawn = 0;
  const draw = () => {
    drawn = Math.round(el.clientWidth);
    if (drawn) el.innerHTML = greenSvg(data, { width: drawn });
  };
  new ResizeObserver(() => { if (Math.round(el.clientWidth) !== drawn) draw(); }).observe(el);
  draw();
  return (next) => { data = next; draw(); };
}
