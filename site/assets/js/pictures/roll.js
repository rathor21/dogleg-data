/*
 * A putt from the side, on its slope, and the hole from above with the part that catches the ball.
 * ES module, no dependencies. It knows nothing about any one tool.
 *
 *   drawRoll(el, data)          draws into el (a <div class="picture">) and redraws when el changes width.
 *                               Returns update(data).
 *   rollSvg(data, { width })    the same picture as an SVG string.
 *
 *   data = {
 *     alt: "A putt from the side ...",     the picture in words. Required.
 *     length: 10, past: 1.4,               ball to hole, and hole to where a miss stops, in one unit
 *     slope: -4,                           percent, + is uphill. The ground is drawn at its true slope.
 *     slopeLabel: "4% downhill",
 *     runs: false,                         true when the ball never stops. past is ignored and cup may be left out.
 *     start, hole, finish: { value, label },   number tiles. Leave one out to skip it.
 *     cup: { radius: 54, ball: 21.3,       the hole from above, in one unit of its own
 *            width: 82, offset: 0,         the width that catches the ball, and how far off center the ball comes in
 *            drops: true,
 *            tile: { value, label } },
 *   }
 *
 * The drawing uses real pixels, so 15px text stays 15px at every width. From 640px up the hole sits beside
 * its tile. Below that the tile goes under it.
 */

const WIDE_FROM = 640;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const n = (v) => v.toFixed(1);

export function rollSvg(data, { width = 820 } = {}) {
  if (!data.alt) throw new Error("rollSvg needs data.alt, the picture in words");
  const W = Math.min(900, width), wide = W >= WIDE_FROM;
  const digits = wide ? 46 : 36, words = wide ? 17 : 15;
  const th = digits + words + 17;
  const size = (t) => Math.max(wide ? 92 : 74, String(t.value).length * digits * 0.42 + 20, String(t.label ?? "").length * words * 0.5 + 18);
  const tile = (t, x, y) => {
    const w = size(t);
    return `<g class="tag" transform="translate(${n(x - w / 2)} ${n(y)})"><rect y="4" width="${n(w)}" height="${th}" rx="4" fill="var(--gd)"/>` +
      `<rect width="${n(w)}" height="${th}" rx="4" fill="var(--tile)"/><text class="digits" x="${n(w / 2)}" y="${n(digits * 0.94)}" text-anchor="middle" font-size="${digits}" fill="var(--ink)">${esc(t.value)}</text>` +
      `<text x="${n(w / 2)}" y="${th - 9}" text-anchor="middle" font-size="${words}" fill="var(--ink)">${esc(t.label)}</text></g>`;
  };
  const line = (...p) => `<path d="M${p.map((q) => q.map(n).join(" ")).join("L")}" fill="none" stroke="var(--gd)" stroke-width="2.5"/>`;

  // The side view. One foot sideways and one foot up take the same pixels, so the slope is the real one.
  const pad = wide ? 34 : 24, r = wide ? 11 : 9, pole = wide ? 50 : 42;
  const tilt = data.slope / 100;
  const mid = th + 16 + pole + 0.1 * (W / 2);
  const past = data.runs ? data.length * 0.6 : data.past;
  const px = (W - 2 * pad) / (data.length + past);
  const ground = (x) => mid - (x - W / 2) * tilt;
  const xBall = pad, xHole = pad + data.length * px, xEnd = W - pad;
  const roll = (x) => [x, ground(x) - r];
  const turf = (drop, w, color) => `<path d="M${n(12)} ${n(ground(12) + drop)}L${n(W - 12)} ${n(ground(W - 12) + drop)}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
  const side = turf(14, 24, "var(--semi)") + turf(11, 20, "var(--fair)") + turf(7, 14, "var(--grn)") +
    `<rect x="${n(xHole - 9)}" y="${n(ground(xHole) - 1)}" width="18" height="17" rx="3" fill="var(--gd)"/>` +
    `<path d="M${n(xHole)} ${n(ground(xHole))}v-${pole}" stroke="var(--gd)" stroke-width="4"/><path class="flag" d="M${n(xHole - 2)} ${n(ground(xHole) - pole)}l-30 10 30 11z" fill="var(--red)"/>` +
    `<path d="M${roll(xBall).map(n).join(" ")}L${roll(xHole).map(n).join(" ")}" stroke="#fff" stroke-width="8"/><path d="M${roll(xBall).map(n).join(" ")}L${roll(xHole).map(n).join(" ")}" stroke="var(--red)" stroke-width="4"/>` +
    (xEnd - xHole > 1 ? `<path d="M${roll(xHole).map(n).join(" ")}L${roll(xEnd).map(n).join(" ")}" stroke="var(--red)" stroke-width="4" stroke-dasharray="8 6"/>` : "");
  const dot = ([x, y], dashed) => `<circle class="ball" cx="${n(x)}" cy="${n(y)}" r="${r}" fill="#fff" stroke="var(--gd)" stroke-width="${dashed ? 2.5 : 4}"/>`;
  const [ex, ey] = roll(xEnd);
  const arrow = `<path d="M${n(ex - 8)} ${n(ey - 9 + 8 * tilt)}L${n(ex + 8)} ${n(ey - 8 * tilt)}L${n(ex - 8)} ${n(ey + 9 + 8 * tilt)}z" fill="var(--red)"/>`;

  // The two tiles over the ground slide apart when the hole is near the end of the roll.
  let top = "";
  const over = [data.hole && [data.hole, xHole, ground(xHole) - pole], data.finish && [data.finish, xEnd, ey - r]].filter(Boolean);
  if (over.length) {
    const w = over.map(([t]) => size(t));
    const x = over.map(([, want], i) => clamp(want, w[i] / 2 + 1, W - w[i] / 2 - 1));
    if (over.length > 1) x[0] = clamp(x[0], w[0] / 2 + 1, x[1] - (w[0] + w[1]) / 2 - 8);
    top = over.map(([t, at, y], i) => line([at, y], [x[i], th]) + tile(t, x[i], 0)).join("");
  }
  const low = mid + 0.1 * (W / 2) + 38;
  const under = data.start ? line([xBall, ground(xBall) + 14], [Math.max(xBall, 30), low]) + tile(data.start, size(data.start) / 2 + 1, low) : "";
  const slopeW = data.slopeLabel.length * (words + 1) * 0.56;
  const slopeAt = wide && data.start ? [2, low + th + 34, "start"] : [W - 2, low + 20, "end"];
  const slope = `<text x="${n(slopeAt[0])}" y="${n(slopeAt[1])}" text-anchor="${slopeAt[2]}" font-size="${words + 1}" fill="var(--gd)">${esc(data.slopeLabel)}</text>`;

  let H = data.start ? low + th + (wide ? 46 : 10) : low + 34, cup = "";
  if (data.cup) {
    // The hole from above. The ball comes in from the left, the way it rolls in the side view.
    const c = data.cup, h = wide ? 206 : 186;
    const tw = size(c.tile);
    const x0 = wide ? Math.max(size(data.start) + 40, slopeW + 30, W * 0.27) : 4, y0 = wide ? low - 6 : low + th + 26;
    const w = wide ? W - x0 - tw - 34 : W - 8;
    const k = Math.min(h * 0.37 / c.radius, (w - 104) / (2 * c.radius + 2 * c.ball));
    const R = c.radius * k, b = c.ball * k;
    const free = w - 2 * R - 2 * b - 66;
    const bx = x0 + 18 + Math.min(free / 3, 40) + b, hx = bx + b + 18 + Math.min(free / 3, 60) + R, hy = y0 + h / 2;
    const by = hy + c.offset * k, half = (c.width * k) / 2;
    const dim = hx + R + (c.drops ? 16 : 32);
    const stop = c.drops ? hx : hx + R + 14;
    const tx = wide ? W - tw / 2 - 1 : clamp(dim, tw / 2 + 1, W - tw / 2 - 1), ty = wide ? hy - th / 2 : y0 + h + 18;
    cup = `<path d="M${n(xHole)} ${n(ground(xHole) + 14)}L${n(x0 + 14)} ${n(y0 + 4)}H${n(x0 + w - 14)}z" fill="var(--semi)" opacity=".75"/>` +
      `<g class="cup"><rect x="${n(x0)}" y="${n(y0)}" width="${n(w)}" height="${h}" rx="44" fill="var(--grn)" stroke="var(--fair)" stroke-width="8"/>` +
      `<clipPath id="dd-cup"><circle cx="${n(hx)}" cy="${n(hy)}" r="${n(R)}"/></clipPath>` +
      `<circle cx="${n(hx)}" cy="${n(hy)}" r="${n(R)}" fill="var(--gd)"/>` +
      (half > 0 ? `<rect class="catch" x="${n(hx - R)}" y="${n(hy - half)}" width="${n(2 * R)}" height="${n(2 * half)}" fill="var(--pink)" clip-path="url(#dd-cup)"/>` : "") +
      `<circle cx="${n(hx)}" cy="${n(hy)}" r="${n(R)}" fill="none" stroke="var(--tile)" stroke-width="4"/>` +
      `<path d="M${n(bx)} ${n(by)}H${n(stop)}" stroke="var(--red)" stroke-width="5"/>` +
      `<path d="M${n(stop - 9)} ${n(by - 9)}l10 9-10 9" fill="none" stroke="var(--red)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<circle cx="${n(bx)}" cy="${n(by)}" r="${n(b)}" fill="#fff" stroke="var(--gd)" stroke-width="4"/>` +
      (half > 0 ? `<path d="M${n(dim - 7)} ${n(hy - half)}h14M${n(dim - 7)} ${n(hy + half)}h14M${n(dim)} ${n(hy - half)}V${n(hy + half)}" stroke="var(--tile)" stroke-width="4"/>` : "") + "</g>" +
      (wide ? line([half > 0 ? dim + 3 : hx + R + 22, hy], [tx - tw / 2, hy]) : line(half > 0 ? [dim, hy + half + 3] : [hx, hy + R + 3], [half > 0 ? dim : tx, ty])) + tile(c.tile, tx, ty);
    H = wide ? Math.max(H, y0 + h + 6) : ty + th + 6;
  }
  return `<svg viewBox="0 0 ${n(W)} ${n(H)}" role="img" aria-label="${esc(data.alt)}" style="max-width:${n(W)}px">` +
    cup + side + (data.runs ? arrow : dot(roll(xEnd), true)) + dot(roll(xBall)) + top + under + slope + "</svg>";
}

export function drawRoll(el, data) {
  let drawn = 0;
  const draw = () => {
    drawn = Math.round(el.clientWidth);
    if (drawn) el.innerHTML = rollSvg(data, { width: drawn });
  };
  new ResizeObserver(() => { if (Math.round(el.clientWidth) !== drawn) draw(); }).observe(el);
  draw();
  return (next) => { data = next; draw(); };
}
