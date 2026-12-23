/*
 * Two flights from the side, then a close-up from above of where the two balls finish, with the yards
 * between them. For a change too small to see on a whole flight. ES module, no dependencies.
 *
 *   drawLanding(el, data)      draws into el (a <div class="picture">) and redraws when el changes size.
 *                              It fills the height CSS gives el, or 430px. Returns update(data).
 *   landingSvg(data, { width, height })   the same picture as an SVG string. Works in node.
 *
 *   data = {
 *     alt: "Two drives from the side. ...",       what the picture says, in words. Required.
 *     from: { x, z, end, value, label },          the shot to compare with, in blue. x and z are equal-length
 *                                                 lists of yards downrange and yards high. end is where the ball
 *                                                 stops, in yards. value and label go on its tile.
 *     to: { x, z, end, value, label },            the answer, in red. Leave it out when nothing changed.
 *     gap: "10 yards longer",                     the words on the bracket between the two balls
 *     unit: "yd", per: 1,                         the unit of the marks, and how many of it make a yard
 *     closeUp: "Where they stop"                  the name of the close-up
 *   }
 *
 * The flights keep one scale both ways, or the height is drawn up to twice as tall, and the picture says so.
 * Drawn at real size, so no text shows under 14px. Colors come from dd.css.
 */

const RED = "var(--red)", BLUE = "var(--h20)";
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const n1 = (v) => v.toFixed(1);
const last = (a) => a[a.length - 1];
const say = (x, y, s, attrs = "") => `<text x="${n1(x)}" y="${n1(y)}" font-size="14" fill="var(--gd)" ${attrs}>${esc(s)}</text>`;
const wide = (s, size) => String(s).length * size * 0.56; // a safe width for a line of the text face

/** The gap between marks: the smallest round number that leaves each one `room` px. */
const stepFor = (px, room) => [1, 2, 5, 10, 20, 25, 50, 100].find((s) => s * px >= room) ?? 200;

export function landingSvg(data, { width = 690, height = 430 } = {}) {
  if (!data.alt) throw new Error("landingSvg needs data.alt, the picture in words");
  const W = Math.round(width), H = Math.round(height);
  const { from, to, unit = "yd", per = 1 } = data;
  const big = W >= 560 && H >= 380;
  const low = H < 280; // a phone held sideways
  const shots = to ? [from, to] : [from];
  const digits = big ? 44 : low ? 28 : 34, words = big ? 16 : 14;
  const tileH = digits + words + (big ? 22 : 17);

  // ---- the close-up, at the bottom
  const stripH = tileH + (low ? 68 : big ? 132 : 112);
  const top = H - stripH;
  const mid = to ? (from.end + to.end) / 2 : from.end;
  const gap = to ? Math.abs(to.end - from.end) : 0;
  const span = Math.max(40 / per, gap * 2.6); // yards across the close-up
  const kx = W / span;
  const X = (yd) => W / 2 + (yd - mid) * kx;
  const fairY = top + tileH + (low ? 12 : 20), fairH = H - fairY - 24;
  const ballY = fairY + (low ? 10 : big ? 20 : 16);
  const step = stepFor(kx / per, 62);
  const lo = Math.ceil(((mid - span / 2) * per) / step), hi = Math.floor(((mid + span / 2) * per) / step);
  const strip = `<rect y="${n1(top)}" width="${W}" height="${n1(stripH)}" rx="6" fill="var(--semi)"/>`
    + `<rect y="${n1(fairY - 8)}" width="${W}" height="${n1(fairH + 8)}" fill="var(--fair)"/>`
    + Array.from({ length: Math.max(0, hi - lo + 1) }, (_, i) => (lo + i) * step).map((d) => {
      const x = X(d / per);
      const label = `${d} ${unit}`;
      return `<path d="M${n1(x)} ${n1(fairY - 8)}V${n1(H - 24)}" stroke="#fff" stroke-width="2" opacity=".6"/>`
        + (x > wide(label, 14) / 2 + 4 && x < W - wide(label, 14) / 2 - 4 ? say(x, H - 7, label, 'text-anchor="middle"') : "");
    }).join("");

  // Each tile hangs on its own side of the midpoint, so no change in distance can make them touch.
  const order = shots.map((s, i) => ({ ...s, color: i || !to ? RED : BLUE })).sort((a, b) => a.end - b.end);
  const tiles = order.map((s, i) => {
    const w = Math.max(String(s.value).length * digits * 0.4, wide(s.label, words)) + 22;
    const x = !to ? W / 2 - w / 2 : i ? clamp(Math.max(X(s.end) - 18, W / 2 + 4), 6, W - w - 6) : clamp(Math.min(X(s.end) + 18, W / 2 - 4) - w, 6, W - w - 6);
    const y = top + (low ? 4 : 8);
    const c = X(s.end);
    return `<path d="M${n1(c)} ${n1(y + tileH - 6)}V${n1(ballY)}" stroke="var(--gd)" stroke-width="2.5"/>`
      + `<g data-tile transform="translate(${n1(x)} ${n1(y)})"><rect y="4" width="${n1(w)}" height="${tileH}" rx="4" fill="var(--gd)"/><rect width="${n1(w)}" height="${tileH}" rx="4" fill="var(--tile)"/><rect width="${n1(w)}" height="6" rx="3" fill="${s.color}"/>`
      + `<text class="digits" x="${n1(w / 2)}" y="${n1(digits + 3)}" text-anchor="middle" font-size="${digits}" fill="var(--ink)">${esc(s.value)}</text>`
      + `<text x="${n1(w / 2)}" y="${n1(tileH - 8)}" text-anchor="middle" font-size="${words}" fill="var(--ink)">${esc(s.label)}</text></g>`
      + `<circle data-end cx="${n1(c)}" cy="${n1(ballY)}" r="${low ? 7 : 9}" fill="${s.color}" stroke="#fff" stroke-width="3"/>`;
  }).join("");
  let bracket = "";
  if (to && gap * kx > 1) {
    const y = ballY + (low ? 14 : 22), [a, b] = [X(order[0].end), X(order[1].end)];
    const size = big ? 18 : low ? 14 : 16;
    const w = wide(data.gap, size) + 12;
    const x = clamp((a + b) / 2, w / 2 + 6, W - w / 2 - 6);
    const ty = y + size + (low ? 3 : 8);
    bracket = `<path data-gap d="M${n1(a)} ${n1(y - 7)}v14M${n1(b)} ${n1(y - 7)}v14M${n1(a)} ${n1(y)}H${n1(b)}" fill="none" stroke="var(--gd)" stroke-width="3"/>`
      + (ty < H - 28 ? `<rect x="${n1(x - w / 2)}" y="${n1(ty - size)}" width="${n1(w)}" height="${size + 7}" fill="var(--fair)"/><text x="${n1(x)}" y="${n1(ty)}" text-anchor="middle" font-size="${size}" style="font-weight:800" fill="var(--gd)">${esc(data.gap)}</text>` : "");
  }

  // ---- the flights, above it
  const link = low ? 14 : 34; // room for the lines that open the close-up
  const ground = top - link;
  const x0 = 16;
  const far = Math.max(...shots.map((s) => Math.max(s.end, last(s.x)))) * 1.04;
  const high = Math.max(...shots.map((s) => s.z.reduce((m, z) => Math.max(m, z), 0)));
  const k = (W - x0 - 12) / far;
  const room = (ground - (ground > 90 ? 40 : 16)) / high; // the words in the corner stay above the flight
  const kz = clamp(room, Math.min(k, room), 2 * k);
  const pt = (x, z) => `${n1(x0 + x * k)} ${n1(ground - z * kz)}`;
  const line = (s) => {
    const n = Math.max(1, Math.floor(s.x.length / 70));
    const pts = Array.from(s.x, (x, i) => (i % n && i < s.x.length - 1 ? null : pt(x, s.z[i]))).filter(Boolean);
    if (s.end > last(s.x) + 0.5) pts.push(pt(s.end, 0)); // the roll
    return `M${pts.join("L")}`;
  };
  const width1 = big ? 6 : 5;
  const flights = shots.map((s, i) => `<path d="${line(s)}" fill="none" stroke="#fff" stroke-width="${width1 + 4}" stroke-linejoin="round" stroke-linecap="round" opacity=".8"/>`
    + `<path data-flight="${i}" d="${line(s)}" fill="none" stroke="${i || !to ? RED : BLUE}" stroke-width="${width1}" stroke-linejoin="round" stroke-linecap="round"/>`).join("");
  const a = clamp(x0 + (mid - span / 2) * k, 0, W), b = clamp(x0 + (mid + span / 2) * k, 0, W);
  const tall = kz / k;
  const note = tall > 1.05 ? `Height drawn ${tall > 1.95 ? "twice" : `${n1(tall)} times`} as tall` : "";
  const mstep = stepFor(k / per, 70);
  const named = data.closeUp && !low ? W - 10 - wide(data.closeUp, 14) : W; // where the name of the close-up begins
  const marks = Array.from({ length: Math.floor((far * per) / mstep) }, (_, i) => (i + 1) * mstep)
    .filter((d) => (d / per) * k + x0 < Math.min(a, named - 6) - 26).map((d) => `<path d="M${n1(x0 + (d / per) * k)} ${n1(ground)}v7" stroke="var(--gd)" stroke-width="2"/>${low ? "" : say(x0 + (d / per) * k, ground + 22, `${d} ${unit}`, 'text-anchor="middle"')}`).join("");
  const sky = `<rect width="${W}" height="${n1(ground)}" rx="6" fill="#fff"/><path d="M0 ${n1(ground)}H${W}V${n1(top + 6)}H0Z" fill="var(--rough)"/><path d="M0 ${n1(ground)}H${W}" stroke="var(--grn)" stroke-width="4"/>`
    + `<path d="M${n1(a)} ${n1(ground)}H${n1(b)}L${W} ${n1(top + 1)}H0Z" fill="var(--semi)"/><path d="M${n1(a)} ${n1(ground)}H${n1(b)}" stroke="var(--gd)" stroke-width="6"/>`;
  const closeUp = data.closeUp && !low ? say(W - 10, top - 8, data.closeUp, 'text-anchor="end"') : "";
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(data.alt)}">${sky}${marks}`
    + (note && ground > 90 ? say(10, 20, note) : "") + `${flights}<circle cx="${x0}" cy="${n1(ground)}" r="5" fill="#fff" stroke="var(--gd)" stroke-width="2.5"/>${strip}${closeUp}${bracket}${tiles}</svg>`;
}

export function drawLanding(el, data) {
  let drawn = "";
  const size = () => ({ width: el.clientWidth, height: el.clientHeight > 150 ? el.clientHeight : 430 });
  const draw = () => {
    const { width, height } = size();
    drawn = `${width} ${height}`;
    if (width) el.innerHTML = landingSvg(data, { width, height });
  };
  new ResizeObserver(() => { const { width, height } = size(); if (drawn !== `${width} ${height}`) draw(); }).observe(el);
  draw();
  return (next) => { data = next; draw(); };
}
