/*
 * A swing as lengths of time: one bar back, one bar down, on a scale in seconds. The backswing is cut into boxes
 * as long as the downswing, so 3 to 1 reads as three boxes and one.
 * ES module, no dependencies. It knows nothing about any one tool.
 *
 *   drawTempo(el, data)          draws into el (a <div class="picture">) and redraws when el changes width.
 *                                Returns update(data). update.head(seconds) moves the play line, null hides it.
 *   tempoSvg(data, { width })    the same picture as an SVG string.
 *
 *   data = {
 *     alt: "Your swing as lengths of time ...",     the picture in words. Required.
 *     back: 0.8, down: 0.267,                       seconds
 *     labels: ["Backswing", "Downswing"],           under the bars
 *     marks: [{ name: "Takeaway", time: "0 s" }, { name: "Top", time: "0.80 s" }, { name: "Impact", time: "1.07 s" }],
 *   }
 */

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const n = (v) => v.toFixed(1);
const PAD = 14;

function scale(data, W) {
  const end = Math.max(1.5, Math.ceil((data.back + data.down) * 2 - 1e-9) / 2);
  return { end, x: (s) => PAD + (s / end) * (W - 2 * PAD) };
}

export function tempoSvg(data, { width = 700 } = {}) {
  if (!data.alt) throw new Error("tempoSvg needs data.alt, the picture in words");
  const W = Math.min(820, width), wide = W >= 520;
  const words = wide ? 17 : 15, digits = wide ? 40 : 32, tagW = Math.min(wide ? 118 : 100, (W - 16) / 3), tagH = digits + words + 17;
  const { end, x } = scale(data, W);
  const bar = wide ? 84 : 66, rise = 8, top = rise + tagH + (wide ? 58 : 44), low = top + bar, H = low + words * 2 + 54;
  const x0 = x(0), x1 = x(data.back), x2 = x(data.back + data.down);

  // The tags slide apart, so a short downswing never puts one on another.
  const at = [x0, x1, x2], left = [];
  at.forEach((want, i) => { left[i] = Math.max(i ? left[i - 1] + tagW + 8 : 0, want - tagW / 2); });
  for (let i = 2, limit = W; i >= 0; i--) { left[i] = Math.min(left[i], limit - tagW); limit = left[i] - 8; }
  const tags = data.marks.map((m, i) =>
    `<path d="M${n(at[i])} ${low}V${top - 14}L${n(Math.min(left[i] + tagW - 8, Math.max(left[i] + 8, at[i])))} ${rise + tagH}" fill="none" stroke="var(--gd)" stroke-width="3"/>` +
    `<g class="tag" transform="translate(${n(left[i])} ${rise})"><rect y="4" width="${n(tagW)}" height="${tagH}" rx="4" fill="var(--gd)"/><rect width="${n(tagW)}" height="${tagH}" rx="4" fill="var(--tile)"/>` +
    `<text class="digits" x="${n(tagW / 2)}" y="${n(digits * 0.95)}" text-anchor="middle" font-size="${digits}" fill="var(--ink)">${esc(m.time)}</text>` +
    `<text x="${n(tagW / 2)}" y="${tagH - 9}" text-anchor="middle" font-size="${words}" fill="var(--ink)">${esc(m.name)}</text></g>`).join("");

  // The boxes. A last box shorter than half a downswing gets no number.
  const box = x(data.down) - x0, count = Math.ceil(data.back / data.down - 1e-6);
  let boxes = "";
  for (let k = 0; k < count; k++) {
    const from = x0 + k * box, to = Math.min(x1, from + box);
    if (k) boxes += `<path d="M${n(from)} ${top}V${low}" stroke="var(--tile)" stroke-width="3"/>`;
    if (to - from > box * 0.5 && to - from >= 18) boxes += `<text class="digits" x="${n((from + to) / 2)}" y="${n(top + bar / 2 + digits * 0.36)}" text-anchor="middle" font-size="${digits}" fill="#fff">${k + 1}</text>`;
  }
  const bars = `<rect x="${n(x0)}" y="${top}" width="${n(x1 - x0)}" height="${bar}" fill="var(--g)"/>${boxes}<rect x="${n(x1)}" y="${top}" width="${n(x2 - x1)}" height="${bar}" fill="var(--red)"/>` +
    (box >= 18 ? `<text class="digits" x="${n((x1 + x2) / 2)}" y="${n(top + bar / 2 + digits * 0.36)}" text-anchor="middle" font-size="${digits}" fill="#fff">1</text>` : "");
  const name = (text, from, to) => {
    const w = text.length * (words + 1) * 0.62, mid = (from + to) / 2;
    return [Math.min(W - w / 2, Math.max(w / 2, mid)), w];
  };
  const [bx, bw] = name(data.labels[0], x0, x1), [dx, dw] = name(data.labels[1], x1, x2);
  const bAt = Math.max(bw / 2, Math.min(bx, dx - (bw + dw) / 2 - 12)), dAt = Math.max(dx, bAt + (bw + dw) / 2 + 12);
  const names = [[bAt, 0], [dAt, 1]].map(([where, i]) => `<text x="${n(where)}" y="${low + words + 9}" text-anchor="middle" font-size="${words + 1}" style="font-weight:800" fill="var(--ink)">${esc(data.labels[i])}</text>`).join("");

  const step = end > 2 && Number.isInteger(end) ? 1 : 0.5, axis = low + words + 28;
  let ticks = `<path d="M${n(x0)} ${axis}H${n(x(end))}" stroke="var(--gd)" stroke-width="2"/>`;
  for (let s = 0; s <= end + 1e-9; s += step) {
    ticks += `<path d="M${n(x(s))} ${axis - 5}v10" stroke="var(--gd)" stroke-width="2"/><text x="${n(x(s) + (s === 0 ? -6 : s + step > end + 1e-9 ? 8 : 0))}" y="${axis + words + 7}" text-anchor="${s === 0 ? "start" : s + step > end + 1e-9 ? "end" : "middle"}" font-size="${words}" fill="var(--ink)">${s === 0 ? "0" : `${s.toFixed(1)}${s + step > end + 1e-9 ? " s" : ""}`}</text>`;
  }
  const head = `<g class="head" visibility="hidden"><path d="M0 ${top - 10}V${low + 6}" stroke="#fff" stroke-width="9"/><path d="M0 ${top - 10}V${low + 6}" stroke="var(--ink)" stroke-width="5"/></g>`;
  return `<svg viewBox="0 0 ${n(W)} ${n(H)}" role="img" aria-label="${esc(data.alt)}" style="max-width:${n(W)}px">${tags}${bars}${names}${ticks}${head}</svg>`;
}

export function drawTempo(el, data) {
  let drawn = 0;
  const draw = () => {
    drawn = Math.round(el.clientWidth);
    if (drawn) el.innerHTML = tempoSvg(data, { width: drawn });
  };
  new ResizeObserver(() => { if (Math.round(el.clientWidth) !== drawn) draw(); }).observe(el);
  draw();
  const update = (next) => { data = next; draw(); };
  update.head = (seconds) => {
    const head = el.querySelector(".head");
    if (!head) return;
    head.setAttribute("visibility", seconds === null ? "hidden" : "visible");
    if (seconds !== null) head.setAttribute("transform", `translate(${n(scale(data, Math.min(820, drawn)).x(Math.min(seconds, data.back + data.down)))} 0)`);
  };
  return update;
}
