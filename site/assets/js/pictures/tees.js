/*
 * A straight par 4 from above with every tee box on the card, the one to play in red, and where the drive lands.
 * ES module, no dependencies. It knows nothing about any one tool.
 *
 *   drawTees(el, data)               draws into el (a <div class="picture">) and redraws when el changes
 *                                    width. Returns update(data) for new numbers.
 *   teesSvg(data, { width, tall })   the same picture as an SVG string. Works in node.
 *
 *   data = {
 *     alt: "A par 4 ...",            what the picture says, in words. Required.
 *     tees: [{ at: 386,              yards from the pin
 *              value: "6,000", label: "Back", on: true }],
 *     ball: { at: 161, value: "225 yd", label: "your drive" },   where the drive from the red tee stops
 *   }
 *
 * Tiles stand on both sides of the hole in turn and slide apart, and a line ties each one to its spot.
 */

import { spread } from "./strip.js";

const WIDE = { box: [820, 440], from: 46, to: 736, middle: 220, across: 2.3, digits: 44, words: 17, tile: [92, 72], ends: [4, 816], rows: [50, 388], green: 62, pole: 64, box2: [13, 24], chars: 14 };
const TALL = { box: [390, 540], from: 506, to: 76, middle: 195, across: 1.7, digits: 36, words: 16, tile: [84, 62], ends: [4, 532], cols: [4, 386], green: 46, pole: 48, box2: [10, 20], chars: 14 };
const FAIRWAY = 36, ROUGH = 20; // yards across, and on each side

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const n = (v) => v.toFixed(1);

/** One line, or two when the name is long. A word that still does not fit is cut. */
function lines(label, max) {
  const out = [""];
  for (const word of String(label).split(" ")) {
    const next = `${out.at(-1)} ${word}`.trim();
    if (next.length <= max || !out.at(-1)) out[out.length - 1] = next; else if (out.length < 2) out.push(word); else out[1] += ` ${word}`;
  }
  return out.map((l) => (l.length > max ? `${l.slice(0, max - 1).trim()}\u2026` : l));
}

export function teesSvg(data, { width = 820, tall = width < 640 } = {}) {
  if (!data.alt) throw new Error("teesSvg needs data.alt, the picture in words");
  const D = tall ? TALL : WIDE;
  const [bw, bh] = D.box, maxWidth = tall ? 440 : 900;
  const words = Math.max(D.words, 14.2 / (Math.min(width, maxWidth) / bw));
  const start = Math.max(...data.tees.map((t) => t.at));
  const along = (yd) => D.from + ((start - yd) / start) * (D.to - D.from);
  const step = Math.sign(D.to - D.from);
  const xy = (a, c) => (tall ? [c, a] : [a, c]);
  const pt = (a, c) => xy(a, c).map(n).join(" ");
  const half = (FAIRWAY / 2) * D.across, edge = half + ROUGH * D.across, pin = along(0);
  const slab = (a0, a1, h, look, r) => {
    const [x, y] = xy(Math.min(a0, a1), D.middle - h), long = Math.abs(a1 - a0);
    return `<rect x="${n(x)}" y="${n(y)}" width="${n(tall ? 2 * h : long)}" height="${n(tall ? long : 2 * h)}" rx="${r}" ${look}/>`;
  };

  const ballAt = Math.max(0, data.ball.at);
  const order = [...data.tees].sort((p, q) => q.at - p.at);
  const spots = order.map((t, i) => ({ ...t, dir: i % 2 ? 1 : -1 }));
  // The drive's tile goes on the side with fewer tiles beside it.
  const near = (dir) => Math.min(...spots.filter((s) => s.dir === dir).map((s) => Math.abs(s.at - ballAt)), 1e9);
  spots.push({ ...data.ball, at: ballAt, ball: true, dir: near(-1) > near(1) ? -1 : 1 });
  const tags = spots.map((s) => {
    const text = lines(s.label, D.chars);
    return { ...s, a: along(s.at), text, w: Math.max(D.tile[0], Math.max(...text.map((l) => l.length)) * words * 0.6 + 16, String(s.value).length * D.digits * 0.42 + 18), h: D.tile[1] + (text.length - 1) * words * 1.15 + words - D.words };
  });
  for (const dir of [-1, 1]) {
    const row = tags.filter((t) => t.dir === dir).sort((p, q) => p.a - q.a);
    const mids = spread(row.map((t) => t.a), row.map((t) => (tall ? t.h + 4 : t.w)), 8, D.ends);
    row.forEach((t, i) => {
      if (tall) { t.x = dir < 0 ? D.cols[0] + t.w / 2 : D.cols[1] - t.w / 2; t.y = mids[i]; } else { t.x = mids[i]; t.y = D.rows[dir < 0 ? 0 : 1]; }
    });
  }

  const on = tags.find((t) => t.on);
  const tile = (t) => `<g class="tag" transform="translate(${n(t.x - t.w / 2)} ${n(t.y - t.h / 2)})">` +
    `<rect y="4" width="${n(t.w)}" height="${n(t.h)}" rx="4" fill="var(--${t.on ? "red" : "gd"})"/><rect width="${n(t.w)}" height="${n(t.h)}" rx="4" fill="var(--tile)"/>` +
    `<text class="digits" x="${n(t.w / 2)}" y="${n(D.digits * 0.93)}" text-anchor="middle" font-size="${D.digits}" fill="var(--ink)">${esc(t.value)}</text>` +
    t.text.map((l, i) => `<text x="${n(t.w / 2)}" y="${n(t.h - 9 - (t.text.length - 1 - i) * words * 1.15)}" text-anchor="middle" font-size="${n(words)}" fill="var(--ink)">${esc(l)}</text>`).join("") + "</g>";
  const tie = (t) => `<path d="M${pt(t.a, D.middle)}L${n(t.x)} ${n(t.y)}" stroke="var(--${t.on ? "red" : "gd"})" stroke-width="3"/>`;
  const box = (t) => slab(t.a - D.box2[0], t.a + D.box2[0], D.box2[1], `class="${t.on ? "tee is-on" : "tee"}" fill="var(--${t.on ? "red" : "grn"})" stroke="#fff" stroke-width="2.5"`, 3);
  // The fairway starts past the forward tees, and always holds the ball.
  const fairway = along(Math.min(start - 25, Math.max(ballAt + 25, Math.min(...order.map((t) => t.at)) - 14)));
  const [gx, gy] = xy(pin, D.middle), [bx, by] = xy(along(ballAt), D.middle);
  const tees = tags.filter((t) => !t.ball);

  return `<svg viewBox="0 0 ${bw} ${bh}" role="img" aria-label="${esc(data.alt)}" style="max-width:${maxWidth}px">` +
    slab(D.from - step * 30, pin + step * (D.green + 14), edge, 'fill="var(--semi)"', 26) + slab(fairway, pin, half, 'fill="var(--fair)"', 20) +
    `<circle cx="${n(gx)}" cy="${n(gy)}" r="${D.green}" fill="var(--grn)"/>` +
    tags.filter((t) => !t.on).map(tie).join("") + tie(on) +
    `<path d="M${pt(along(ballAt), D.middle)}L${pt(pin, D.middle)}" fill="none" stroke="var(--gd)" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>` +
    `<path class="drive" d="M${pt(on.a, D.middle)}L${pt(along(ballAt), D.middle)}" fill="none" stroke="var(--red)" stroke-width="6"/>` +
    tees.filter((t) => !t.on).map(box).join("") + box(on) +
    `<path d="M${n(gx)} ${n(gy)}v-${D.pole}" stroke="var(--gd)" stroke-width="4"/><path class="flag" d="M${n(gx + 2)} ${n(gy - D.pole)}l${tall ? "28 10-28 11" : "36 13-36 14"}z" fill="var(--pink)" stroke="var(--gd)" stroke-width="1.5"/>` +
    `<circle class="ball" cx="${n(bx)}" cy="${n(by)}" r="10" fill="#fff" stroke="var(--gd)" stroke-width="4"/>` +
    `<g class="tiles">${tags.map(tile).join("")}</g></svg>`;
}

export function drawTees(el, data) {
  let drawn = 0;
  const draw = () => {
    drawn = Math.round(el.clientWidth);
    if (drawn) el.innerHTML = teesSvg(data, { width: drawn });
  };
  new ResizeObserver(() => { if (Math.round(el.clientWidth) !== drawn) draw(); }).observe(el);
  draw();
  return (next) => { data = next; draw(); };
}
