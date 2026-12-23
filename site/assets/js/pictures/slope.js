/*
 * One shot from the side to a green above or below the ball, with heights and distances at the same scale.
 * ES module, no dependencies. It knows nothing about any one tool.
 *
 *   drawSlope(el, data)               draws into el (a <div class="picture">) and redraws when el changes
 *                                     width. Returns update(data) for new numbers.
 *   slopeSvg(data, { width, tall })   the same picture as an SVG string. Works in node, for share images.
 *
 *   data = {
 *     alt: "A 150-yard shot ...",     what the picture says, in words. Required.
 *     pin: 150, rise: 10,             yards to the pin, and yards the green sits above (+) or below (-) the ball
 *     shot: [[0, 0], [1, 0.3], ...],  the flight to the green, in yards out and up
 *     flat: [[0, 0], ...],            the same swing over level ground
 *     reaches: true,                  false: the flight never gets up to the green, so it stops at the hill
 *     ticks: [{ at: 50, label: "50" }],
 *     club: { value: "4-iron", label: "average amateur" },       a tile tied to the flight
 *     gap: { value: "15 yd", label: "lost to the hill" },        optional: between the two landing spots
 *     height: { value: "30 ft", label: "up" },                   optional: between the ball's level and the green's
 *   }
 */

const MIN_PX = 14;
const WIDE_FROM = 560;
const WIDE = { box: [820, 380], left: 24, right: 142, digits: 40, words: 17, tile: 70, ball: 9 };
const TALL = { box: [390, 330], left: 14, right: 26, digits: 32, words: 15, tile: 58, ball: 7 };
const GROUND = 34; // the strip under the lowest ground, for the yards

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const n = (v) => v.toFixed(1);
const last = (list) => list[list.length - 1];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function heightAt(line, x) {
  for (let i = 1; i < line.length; i++) if (x <= line[i][0]) { const [[a, p], [b, q]] = [line[i - 1], line[i]]; return b === a ? q : p + ((q - p) * (x - a)) / (b - a); }
  return last(line)[1];
}

export function slopeSvg(data, { width = 820, tall = width < WIDE_FROM } = {}) {
  if (!data.alt) throw new Error("slopeSvg needs data.alt, the picture in words");
  const D = tall ? TALL : WIDE;
  const [W, H] = D.box, maxWidth = tall ? 520 : 900;
  const words = Math.max(D.words, MIN_PX / (Math.min(width, maxWidth) / W));
  const { pin, rise, flat, reaches } = data;

  // The hill: level at the ball, then up or down to a shelf that holds the landing spot and the pin.
  const end = last(reaches ? data.shot : flat)[0], far = Math.max(end, last(flat)[0], pin) * 1.06;
  const over = reaches ? data.shot.find(([, z]) => z >= rise)?.[0] ?? 0 : 0; // the hill stays under the flight
  const shelf = Math.max(Math.min(pin * 0.88, end * 0.92), over * 1.02), foot = shelf * (rise > 0 ? 0.5 : 0.45);
  const ground = [[0, 0], [foot, 0], [shelf, rise], [far, rise]];
  let shot = data.shot;
  if (!reaches) {
    const hit = flat.findIndex(([x, z], i) => i > 3 && z <= heightAt(ground, x));
    shot = flat.slice(0, hit < 0 ? flat.length : hit + 1);
  }
  const top = Math.max(rise, ...flat.map(([, z]) => z)), low = Math.min(0, rise);

  // One scale both ways, then the whole scene stands in the middle of the box.
  const tileH = D.tile + words - D.words, row = tileH + 34; // the tiles over the scene
  const foothold = tall && data.height ? tileH + 14 : 0; // on a phone the height tile stands under the scene
  const k = Math.min((W - D.left - D.right) / far, (H - row - GROUND - foothold - 8) / (top - low));
  const x0 = D.left + (W - D.left - D.right - far * k) / 2;
  const y0 = row + (H - row - GROUND - foothold - (top - low) * k) / 2;
  const X = (x) => x0 + x * k, Y = (z) => y0 + (top - z) * k;
  const path = (list) => `M${list.map(([x, z]) => `${n(X(x))} ${n(Y(z))}`).join("L")}`;
  const rule = (d, style = "") => `<path d="${d}" fill="none" stroke="var(--gd)" stroke-width="3" ${style}/>`;
  const bottom = Y(low) + GROUND, tilesY = y0 - row;

  const size = (t) => Math.max(tall ? 64 : 84, String(t.value).length * D.digits * 0.4 + 20, String(t.label).length * words * 0.56 + 18);
  const tile = (t, x, y) => {
    const w = size(t);
    return `<g class="tag" transform="translate(${n(x - w / 2)} ${n(y)})"><rect y="4" width="${n(w)}" height="${n(tileH)}" rx="4" fill="var(--gd)"/><rect width="${n(w)}" height="${n(tileH)}" rx="4" fill="var(--tile)"/>` +
      `<text class="digits" x="${n(w / 2)}" y="${n(D.digits * 0.94)}" text-anchor="middle" font-size="${D.digits}" fill="var(--ink)">${esc(t.value)}</text>` +
      `<text x="${n(w / 2)}" y="${n(tileH - 9)}" text-anchor="middle" font-size="${n(words)}" fill="var(--ink)">${esc(t.label)}</text></g>`;
  };

  let marks = "", tiles = "";
  const [hx, hz] = last(shot), fx = last(flat)[0];
  // The gap between the two landing spots, over the scene.
  let gapLeft = W;
  if (data.gap) {
    const [a, b] = [X(Math.min(hx, fx)), X(Math.max(hx, fx))], w = size(data.gap), y = tilesY + tileH + 18;
    const x = clamp((a + b) / 2, w / 2 + 2, W - w / 2 - 2);
    gapLeft = x - w / 2;
    marks += rule(`M${n(a)} ${n(y)}L${n(b)} ${n(y)}M${n((a + b) / 2)} ${n(y)}V${n(tilesY + tileH)}`) +
      rule(`M${n(X(hx))} ${n(y - 7)}V${n(Y(hz) - D.ball - 4)}M${n(X(fx))} ${n(y - 7)}V${n(Y(0) - (rise < 0 ? 0 : D.ball))}`, 'stroke-dasharray="2 5" style="stroke-width:2"') +
      rule(`M${n(a)} ${n(y - 7)}v14M${n(b)} ${n(y - 7)}v14`);
    tiles += tile(data.gap, x, tilesY);
  }
  // The club, tied to its flight.
  const w = size(data.club), cx = clamp(X(shot[Math.floor(shot.length * 0.42)][0]), w / 2 + 2, Math.max(w / 2 + 2, gapLeft - 8 - w / 2));
  const on = shot.reduce((best, p) => (Math.abs(X(p[0]) - cx) < Math.abs(X(best[0]) - cx) ? p : best));
  marks += rule(`M${n(cx)} ${n(tilesY + tileH)}L${n(X(on[0]))} ${n(Y(on[1]) - 3)}`);
  tiles += tile(data.club, cx, tilesY);
  // The height between the two levels, at the far end.
  if (data.height) {
    const x = X(far) + (tall ? 10 : 18), mid = (Y(0) + Y(rise)) / 2;
    marks += rule(`M${n(x - 7)} ${n(Y(0))}h14M${n(x - 7)} ${n(Y(rise))}h14M${n(x)} ${n(Y(0))}V${n(Y(rise))}`);
    const tw = size(data.height), tx = tall ? W - tw / 2 - 2 : Math.min(W - tw / 2 - 2, x + 16 + tw / 2), ty = tall ? bottom + 10 : clamp(mid - tileH / 2, 2, H - tileH - 6);
    marks += tall ? rule(`M${n(x)} ${n(Math.max(Y(0), Y(rise)))}V${n(ty)}`) : rule(`M${n(x)} ${n(mid)}H${n(tx - tw / 2)}`);
    tiles += tile(data.height, tx, ty);
  }

  const ticks = data.ticks.filter((t) => t.at <= far - 4).map((t) => rule(`M${n(X(t.at))} ${n(bottom - GROUND + 6)}v7`, 'style="stroke-width:2"') +
    `<text x="${n(X(t.at))}" y="${n(bottom - 6)}" text-anchor="middle" font-size="${n(words)}" fill="var(--ink)">${esc(t.label)}</text>`).join("");
  const green = Math.min(9, (far - pin) * 0.9), pole = Math.min(tall ? 34 : 46, (top - rise) * k + 26); // stays under the tiles
  const ball = (x, z, fill = "#fff") => `<circle class="ball" cx="${n(X(x))}" cy="${n(Y(z) - D.ball)}" r="${D.ball}" fill="${fill}" stroke="var(--gd)" stroke-width="3"/>`;
  const level = Math.abs(rise) > 1e-9;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(data.alt)}" style="max-width:${maxWidth}px">` +
    `<path d="${path(ground)}L${n(X(far))} ${n(bottom)}L${n(X(0) - 14)} ${n(bottom)}L${n(X(0) - 14)} ${n(Y(0))}Z" fill="var(--fair)" stroke="var(--fair)" stroke-width="6" stroke-linejoin="round"/>` + ticks +
    (level ? rule(`M${n(X(0))} ${n(Y(0))}H${n(X(far) + 8)}`, 'stroke-dasharray="7 6" style="stroke-width:2"') : "") +
    `<path d="M${n(X(Math.max(shelf, pin - green)))} ${n(Y(rise))}H${n(X(pin + green))}" stroke="var(--grn)" stroke-width="9" stroke-linecap="round"/>` +
    `<path d="M${n(X(pin))} ${n(Y(rise))}v-${pole}" stroke="var(--gd)" stroke-width="3.5"/><path class="flag" d="M${n(X(pin) + 1)} ${n(Y(rise) - pole)}l${tall ? "18 7-18 7" : "24 9-24 9"}z" fill="var(--red)"/>` +
    marks +
    (level && reaches ? rule(path(flat), 'stroke-dasharray="3 7" stroke-linecap="round"') : "") +
    `<path class="shot" d="${path(shot)}" fill="none" stroke="var(--red)" stroke-width="${tall ? 4.5 : 6}" stroke-linecap="round"/>` +
    ball(0, 0) + (level && reaches ? ball(fx, 0, "var(--fair)") : "") + ball(hx, hz) + `<g class="tiles">${tiles}</g></svg>`;
}

export function drawSlope(el, data) {
  let drawn = 0;
  const draw = () => {
    drawn = Math.round(el.clientWidth);
    if (drawn) el.innerHTML = slopeSvg(data, { width: drawn });
  };
  new ResizeObserver(() => { if (Math.round(el.clientWidth) !== drawn) draw(); }).observe(el);
  draw();
  return (next) => { data = next; draw(); };
}
