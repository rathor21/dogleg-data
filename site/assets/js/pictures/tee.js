/*
 * A teed ball and the driver that meets it, from the side, close up and to scale. ES module, no dependencies.
 *
 *   drawTee(el, data)     draws into el (a <div class="picture">) and redraws when el changes size. It fills the
 *                         height CSS gives el, or 430px. Returns update(data).
 *   teeSvg(data, { width, height })   the same picture as an SVG string. Works in node.
 *
 *   data = {
 *     alt: "A ball on a 0.8 in tee ...",        what the picture says, in words. Required.
 *     tee: { at, value, label },                height in inches from the ground to the bottom of the ball, and its tile
 *     usual: { at, value, label },              the tee to compare with, as a dashed ball. Leave it out for one tee.
 *     face: 53,                                 the height of the club face in mm
 *     strike: { at, was, value, label },        where the ball meets the face, in mm above its center, now and before
 *     soled: true,                              the club sits on the ground, for the rule of thumb. No strike then.
 *     notes: ["Tee height is measured ..."]     one or two short lines, written on the grass
 *   }
 *
 * At impact the club is drawn where the strike puts it: the ball stays on its tee and the face meets it there.
 * Drawn at real size, so no text shows under 14px. Colors come from dd.css.
 */

const MM = 25.4, BALL = 0.84 * MM; // the radius of the ball in mm
const LENGTH = 108; // the head from face to back, in mm. A sketch.
const LOFT = Math.tan((11 * Math.PI) / 180);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const n1 = (v) => v.toFixed(1);

export function teeSvg(data, { width = 690, height = 430 } = {}) {
  if (!data.alt) throw new Error("teeSvg needs data.alt, the picture in words");
  const W = Math.round(width), H = Math.round(height);
  const { tee, usual, strike, face, soled, notes = [] } = data;
  const big = W >= 560 && H >= 380, low = H < 280;
  const digits = big ? 44 : low ? 26 : 32, words = big ? 16 : 14;
  const tileH = digits + words + (low ? 13 : big ? 22 : 17);
  const oneLine = notes.length < 2 || notes.join("").length * 7.8 + 40 < W;
  const grass = oneLine ? 34 : 52;
  const ground = H - grass;
  const k = Math.min(ground / (soled ? 88 : 122), W / 170); // px in a mm
  const y = (mm) => ground - mm * k;

  const size = (t) => ({ w: Math.max(String(t.value).length * digits * 0.4, String(t.label).length * words * 0.56) + 20, h: tileH });
  const tags = [{ ...tee, color: "var(--red)" }, ...(usual ? [{ ...usual, color: "var(--h20)" }] : [])].map((t) => ({ ...t, ...size(t) }));
  const col = Math.max(...tags.map((t) => t.w));
  const r = BALL * k;
  const bx = W - col - r - (big ? 64 : 34) - (big ? 20 : 4); // the ball, left of the column of tiles
  const lift = tee.at * MM, center = lift + BALL;

  // ---- the club
  const mid = soled ? face / 2 : center - strike.at; // height of the middle of the face
  const at = soled ? face / 2 : strike.at;
  const plane = (mm) => bx - r - 1 - (mm - at) * LOFT * k; // x of the face, mm above its middle
  const [top, foot] = [face / 2, -face / 2];
  const X = (mm) => plane(0) - mm * k;
  const Y = (mm) => y(mid + mm);
  const head = `M${n1(plane(foot))} ${n1(Y(foot + 2))}L${n1(plane(top))} ${n1(Y(top - 2))}`
    + `C${n1(X(26))} ${n1(Y(top + 9))} ${n1(X(72))} ${n1(Y(top + 4))} ${n1(X(LENGTH))} ${n1(Y(2))}`
    + `C${n1(X(LENGTH + 5))} ${n1(Y(-8))} ${n1(X(LENGTH - 10))} ${n1(Y(foot))} ${n1(X(LENGTH - 38))} ${n1(Y(foot))}`
    + `L${n1(X(4))} ${n1(Y(foot))}Z`;
  const club = `<path d="M${n1(X(34))} ${n1(Y(top))}L${n1(X(78))} ${n1(Y(top + 90))}" stroke="var(--soft)" stroke-width="${n1(9 * k / 3)}"/>`
    + `<path class="head" d="${head}" fill="var(--gd)" stroke="#fff" stroke-width="2.5"/>`
    + `<path d="M${n1(plane(foot + 5))} ${n1(Y(foot + 5))}L${n1(plane(top - 5))} ${n1(Y(top - 5))}" stroke="var(--fair)" stroke-width="${big ? 6 : 4}" stroke-linecap="round"/>`;

  // ---- the balls and the tee
  const ball = (mm, ghost) => (ghost ? `<circle cx="${n1(bx)}" cy="${n1(y(mm + BALL))}" r="${n1(r)}" fill="#fff" fill-opacity=".35" stroke="var(--h20)" stroke-width="3" stroke-dasharray="7 6"/>`
    : `<circle class="ball" cx="${n1(bx)}" cy="${n1(y(mm + BALL))}" r="${n1(r)}" fill="#fff" stroke="var(--gd)" stroke-width="3"/>`
      + [[-0.45, -0.4], [0, -0.55], [0.45, -0.4], [-0.6, 0.05], [-0.18, -0.12], [0.26, -0.08], [0.62, 0.1], [-0.35, 0.4], [0.08, 0.34], [0.46, 0.5]].map(([dx, dy]) => `<circle cx="${n1(bx + dx * r)}" cy="${n1(y(mm + BALL) + dy * r)}" r="${n1(r * 0.06)}" fill="none" stroke="var(--line)" stroke-width="1.5"/>`).join(""));
  const cup = Math.min(4, lift * 0.5) * k;
  const peg = `<path d="M${n1(bx - 5 * k)} ${n1(y(lift))}h${n1(10 * k)}l${n1(-3.6 * k)} ${n1(cup)}V${n1(ground + 14)}h${n1(-2.8 * k)}V${n1(y(lift) + cup)}Z" fill="var(--pink)" stroke="var(--gd)" stroke-width="2"/>`;

  // ---- the heights, with a tile each in a column on the right, slid apart
  const order = [...tags].sort((a, b) => b.at - a.at);
  let edge = 6;
  for (const t of order) { t.y = Math.max(edge, y(t.at * MM) - t.h / 2); edge = t.y + t.h + 10; }
  edge = ground - 8;
  for (const t of [...order].reverse()) { t.y = Math.min(t.y, edge - t.h); edge = t.y - 10; }
  const tx = W - col - 6;
  const heights = order.map((t, i) => {
    const lx = bx + r + (big ? 16 : 10) + (t.color === "var(--red)" ? 0 : big ? 18 : 12);
    const ly = y(t.at * MM);
    return `<path d="M${n1(bx)} ${n1(ly)}H${n1(lx)}" stroke="${t.color}" stroke-width="2" stroke-dasharray="4 4"/>`
      + `<path d="M${n1(lx)} ${n1(ground)}V${n1(ly)}m-5 0h10" fill="none" stroke="${t.color}" stroke-width="4"/>`
      + `<path d="M${n1(lx)} ${n1(ly)}L${n1(tx + 4)} ${n1(clamp(ly, t.y + 8, t.y + t.h - 8))}" stroke="${t.color}" stroke-width="2.5"/>`;
  }).join("");
  const tile = (t, x) => `<g data-tile transform="translate(${n1(x)} ${n1(t.y)})"><rect y="4" width="${n1(t.w)}" height="${n1(t.h)}" rx="4" fill="var(--gd)"/><rect width="${n1(t.w)}" height="${n1(t.h)}" rx="4" fill="var(--tile)"/>${t.color ? `<rect width="${n1(t.w)}" height="6" rx="3" fill="${t.color}"/>` : ""}`
    + `<text class="digits" x="${n1(t.w / 2)}" y="${n1(digits + (low ? 0 : 3))}" text-anchor="middle" font-size="${digits}" fill="var(--ink)">${esc(t.value)}</text><text x="${n1(t.w / 2)}" y="${n1(t.h - 8)}" text-anchor="middle" font-size="${words}" fill="var(--ink)">${esc(t.label)}</text></g>`;

  // ---- the strike, on a tile inside the head, or the height of the face when the club is soled
  let hit = "";
  const inside = soled ? { value: `${data.faceText} mm`, label: "tall face" } : strike;
  if (inside.value) {
    const s = { ...inside, ...size(inside) };
    const beside = low && X(LENGTH) - s.w > 26; // a small head has no room for its tile, so it goes behind, or away
    const right = beside ? X(LENGTH) - 16 : plane(0) - (big ? 34 : 22);
    s.y = clamp(Y(0) - s.h / 2, 6, ground - s.h - 8);
    const x = Math.max(6, right - s.w);
    const dot = (mm, fill, rad) => `<circle cx="${n1(plane(mm))}" cy="${n1(Y(mm))}" r="${rad}" fill="${fill}" stroke="#fff" stroke-width="2.5"/>`;
    const leader = `M${n1(x + s.w)} ${n1(clamp(Y(at), s.y + 8, s.y + s.h - 8))}L${n1(plane(at))} ${n1(Y(at))}`;
    hit = (soled || (low && !beside) ? "" : `${beside ? `<path d="${leader}" stroke="var(--gd)" stroke-width="7"/>` : ""}<path d="${leader}" stroke="#fff" stroke-width="2.5"/>`)
      + (soled ? "" : (strike.was !== undefined ? dot(strike.was, "var(--h20)", big ? 7 : 5) : "") + dot(at, "var(--red)", big ? 9 : 7)) + (low && !beside && !soled ? "" : tile(s, x));
  }

  const crown = soled ? `<path d="M10 ${n1(Y(top))}H${n1(bx + r + 6)}" stroke="var(--red)" stroke-width="2" stroke-dasharray="6 5"/><text x="10" y="${n1(Y(top) - 8)}" font-size="14" fill="var(--gd)">Top of the club</text>` : "";
  const note = (s, x, yy, end) => `<text x="${x}" y="${yy}" font-size="14" fill="var(--gd)"${end ? ' text-anchor="end"' : ""}>${esc(s)}</text>`;
  const lines = oneLine ? notes.map((s, i) => note(s, i ? W - 10 : 10, H - 11, i > 0)) : notes.map((s, i) => note(s, 10, H - 31 + i * 20));
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(data.alt)}"><defs><clipPath id="tee-frame-${W}-${H}"><rect width="${W}" height="${H}" rx="6"/></clipPath></defs><g clip-path="url(#tee-frame-${W}-${H})">`
    + `<rect width="${W}" height="${H}" fill="#fff"/>${club}${crown}${usual ? ball(usual.at * MM, true) : ""}${peg}${ball(lift)}`
    + `<rect y="${n1(ground)}" width="${W}" height="${grass}" fill="var(--fair)"/><path d="M0 ${n1(ground)}H${W}" stroke="var(--grn)" stroke-width="4"/>`
    + `${heights}</g>${hit}${order.map((t) => tile(t, tx + (col - t.w) / 2)).join("")}${lines.join("")}</svg>`;
}

export function drawTee(el, data) {
  let drawn = "";
  const size = () => ({ width: el.clientWidth, height: el.clientHeight > 150 ? el.clientHeight : 430 });
  const draw = () => {
    const { width, height } = size();
    drawn = `${width} ${height}`;
    if (width) el.innerHTML = teeSvg(data, { width, height });
  };
  new ResizeObserver(() => { const { width, height } = size(); if (drawn !== `${width} ${height}`) draw(); }).observe(el);
  draw();
  return (next) => { data = next; draw(); };
}
