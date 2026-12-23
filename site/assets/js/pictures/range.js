/*
 * A driving range from above: the mat, one to three flags, and a line to the flag for the next shot.
 * ES module, no dependencies. It knows nothing about any one tool.
 *
 *   drawRange(el, data)          draws into el (a <div class="picture">) and redraws when el changes width.
 *                                Returns update(data).
 *   rangeSvg(data, { width })    the same picture as an SVG string.
 *
 *   data = {
 *     alt: "A driving range from above ...",     the picture in words. Required.
 *     reach: "far" | "middle" | "near" | "putt", how deep the flags stand. "putt" draws a putting green.
 *     next: "left" | "centre" | "right" | null,  the flag for the next shot
 *     flags: [{ at: "left", name: "Left", note: "2 of 3 hit" }],
 *   }
 *
 * A sketch, not to scale. Every flag keeps a tag above it, so the tags sit on one row.
 */

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const n = (v) => v.toFixed(1);
const SPREAD = { left: 0.18, centre: 0.5, right: 0.82 };
const DEPTH = { far: 0.33, middle: 0.46, near: 0.6, putt: 0.46 };

export function rangeSvg(data, { width = 700 } = {}) {
  if (!data.alt) throw new Error("rangeSvg needs data.alt, the picture in words");
  const W = Math.min(820, width), wide = W >= 520, H = wide ? 360 : 300;
  const words = wide ? 17 : 15, digits = wide ? 34 : 28, tagW = Math.min(wide ? 150 : 108, W / 3 - 6), tagH = digits + words + 18;
  const putt = data.reach === "putt";
  const mat = [W / 2, H - 34];
  const spot = (f) => [W * SPREAD[f.at], H * (DEPTH[data.reach] + (f.at === "centre" ? -0.03 : 0.02))];

  let ground;
  if (putt) {
    ground = `<rect width="${n(W)}" height="${H}" rx="10" fill="var(--semi)"/><rect x="${n(W * 0.04)}" y="${n(H * 0.3)}" width="${n(W * 0.92)}" height="${n(H * 0.66)}" rx="${n(H * 0.3)}" fill="var(--grn)" stroke="var(--fair)" stroke-width="10"/>`;
  } else {
    // Mown stripes and three greens, far to near, so a wedge flag looks closer than a driver flag.
    ground = `<rect width="${n(W)}" height="${H}" rx="10" fill="var(--fair)"/>` +
      [0, 2, 4, 6].map((i) => `<rect x="${n((W / 7) * i)}" width="${n(W / 7)}" height="${H}" fill="var(--semi)" opacity=".55"/>`).join("") +
      `<rect y="${H - 58}" width="${n(W)}" height="58" fill="#d9d9cf"/><path d="M0 ${H - 58}H${n(W)}" stroke="var(--tile)" stroke-width="4"/>` +
      data.flags.map((f) => { const [x, y] = spot(f); return `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${wide ? 50 : 34}" ry="${wide ? 19 : 14}" fill="var(--grn)"/>`; }).join("");
  }
  const bay = putt ? "" : `<rect x="${n(mat[0] - 34)}" y="${mat[1] - 19}" width="68" height="38" rx="4" fill="var(--g)"/>`;
  const aim = data.flags.find((f) => f.at === data.next);
  let line = "";
  if (aim) {
    const [x, y] = spot(aim);
    const d = `M${n(mat[0])} ${mat[1]}L${n(x)} ${n(y)}`;
    line = `<path d="${d}" stroke="#fff" stroke-width="10" stroke-linecap="round"/><path d="${d}" stroke="var(--red)" stroke-width="5" stroke-linecap="round"/>`;
  }
  const flags = data.flags.map((f) => {
    const [x, y] = spot(f), on = f === aim, top = 8, left = Math.min(W - tagW - 4, Math.max(4, x - tagW / 2));
    return `<path d="M${n(x)} ${n(y)}V${n(top + tagH)}" stroke="var(--gd)" stroke-width="3"/><ellipse cx="${n(x)}" cy="${n(y)}" rx="7" ry="4" fill="var(--gd)"/>` +
      (on ? `<circle cx="${n(x)}" cy="${n(y)}" r="${wide ? 17 : 14}" fill="none" stroke="#fff" stroke-width="7"/><circle cx="${n(x)}" cy="${n(y)}" r="${wide ? 17 : 14}" fill="none" stroke="var(--red)" stroke-width="4"/>` : "") +
      `<g class="tag" transform="translate(${n(left)} ${top})"><rect y="4" width="${n(tagW)}" height="${tagH}" rx="4" fill="var(--gd)"/><rect width="${n(tagW)}" height="${tagH}" rx="4" fill="var(--tile)"/>` +
      `<text class="digits" x="${n(tagW / 2)}" y="${n(digits * 0.95)}" text-anchor="middle" font-size="${digits}" fill="var(--ink)">${esc(f.name)}</text>` +
      `<text x="${n(tagW / 2)}" y="${tagH - 9}" text-anchor="middle" font-size="${words}" fill="var(--ink)">${esc(f.note)}</text></g>`;
  }).join("");
  const ball = `<circle class="ball" cx="${n(mat[0])}" cy="${mat[1]}" r="${wide ? 11 : 9}" fill="#fff" stroke="var(--gd)" stroke-width="4"/>`;
  return `<svg viewBox="0 0 ${n(W)} ${H}" role="img" aria-label="${esc(data.alt)}" style="max-width:${n(W)}px">${ground}${bay}${line}${flags}${ball}</svg>`;
}

export function drawRange(el, data) {
  let drawn = 0;
  const draw = () => {
    drawn = Math.round(el.clientWidth);
    if (drawn) el.innerHTML = rangeSvg(data, { width: drawn });
  };
  new ResizeObserver(() => { if (Math.round(el.clientWidth) !== drawn) draw(); }).observe(el);
  draw();
  return (next) => { data = next; draw(); };
}
