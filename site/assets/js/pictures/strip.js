/*
 * A straight hole from above, with every ball drawn at its real distance from the pin.
 * ES module, no dependencies. It knows nothing about any one tool.
 *
 *   drawStrip(el, data)              draws into el (a <div class="picture">) and redraws when el changes
 *                                    width. Returns update(data) for new numbers.
 *   stripSvg(data, { width, tall })  the same picture as an SVG string. Works in node, for share images.
 *
 *   data = {
 *     alt: "A 400-yard hole ...",    what the picture says, in words. Required.
 *     start: 400,                    yards from the pin to the near end of the picture
 *     end: 0,                        optional: yards past the pin that show, for a ball that runs by it
 *     tee: true,                     optional: a tee box at the start
 *     fairway: 36, rough: 22,        yards across the fairway, and across the rough on each side of it
 *     ticks: [{ at: 300, label: "100" }],   optional: thin lines across, named in the rough
 *     marks: [{ at: 180,             yards from the pin
 *               off: 0,              optional: yards off the middle, + is toward the "near" tiles
 *               side: "far",         "far" tiles stand above (left on a phone), "near" ones below (right)
 *               kind: "ball",        "ball", "line" (a red line across the hole), or "span" (a bracket from at
 *                                    down to the distance "to", with its tile at the middle)
 *               value: "220 yd", label: "My drive" }],
 *     gap: { from: 150, to: 129 },   optional: a red bar along the middle between two distances
 *   }
 *
 * Tiles that would touch slide apart, and a line ties each one to its spot. No tile covers the hole.
 */

const MIN_PX = 14;
const WIDE_FROM = 640;

// "along" runs from the tee to the pin, "across" from the far tiles to the near ones. across is pixels a yard.
const WIDE = { box: [820, 440], from: 52, to: 730, middle: 220, across: 2.3, digits: 48, words: 17, tile: [104, 76], ends: [4, 816], rows: [42, 394], green: 66, flagpole: 66 };
const TALL = { box: [390, 520], from: 474, to: 78, middle: 195, across: 1.6, digits: 38, words: 16, tile: [92, 64], ends: [4, 512], cols: [4, 386], green: 48, flagpole: 50 };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const n = (v) => v.toFixed(1);

// Middles as close to the wanted ones as they fit, in order, at least gap apart and inside the ends.
export function spread(wanted, sizes, gap, [lo, hi]) {
  const at = [];
  wanted.forEach((w, i) => { at[i] = Math.max(w, i ? at[i - 1] + (sizes[i - 1] + sizes[i]) / 2 + gap : lo + sizes[i] / 2); });
  for (let i = at.length - 1; i >= 0; i--) at[i] = Math.min(at[i], i < at.length - 1 ? at[i + 1] - (sizes[i] + sizes[i + 1]) / 2 - gap : hi - sizes[i] / 2);
  return at;
}

export function stripSvg(data, { width = 820, tall = width < WIDE_FROM } = {}) {
  if (!data.alt) throw new Error("stripSvg needs data.alt, the picture in words");
  const D = tall ? TALL : WIDE;
  const [bw, bh] = D.box;
  const maxWidth = tall ? 440 : 900;
  const words = Math.max(D.words, MIN_PX / (Math.min(width, maxWidth) / bw));
  const end = data.end ?? 0;
  const along = (yards) => D.from + ((data.start - yards) / (data.start + end)) * (D.to - D.from);
  const xy = (a, c) => (tall ? [c, a] : [a, c]);
  const pt = (a, c) => xy(a, c).map(n).join(" ");
  const half = (data.fairway / 2) * D.across;
  const edge = half + data.rough * D.across;
  const pin = along(0);
  const step = Math.sign(D.to - D.from); // +1 toward the pin in pixels, or -1
  const slab = (a0, a1, h, fill, r) => {
    const [x, y] = xy(Math.min(a0, a1), D.middle - h), long = Math.abs(a1 - a0);
    return `<rect x="${n(x)}" y="${n(y)}" width="${n(tall ? 2 * h : long)}" height="${n(tall ? long : 2 * h)}" rx="${r}" fill="${fill}"/>`;
  };
  const cross = (a, h, style) => `<path d="M${pt(a, D.middle - h)}L${pt(a, D.middle + h)}" fill="none" ${style}/>`;

  const spots = data.marks.map((m) => ({ ...m, a: along(m.kind === "span" ? (m.at + m.to) / 2 : m.at), c: D.middle + (m.off ?? 0) * D.across, dir: m.side === "near" ? 1 : -1 }));
  const drawn = spots.map((m) => ({
    ...m,
    w: Math.max(D.tile[0], String(m.label).length * words * 0.56 + 16, String(m.value).length * D.digits * 0.4 + 20),
    h: D.tile[1] + words - D.words,
  }));
  for (const dir of [-1, 1]) {
    const row = drawn.filter((m) => m.dir === dir).sort((p, q) => p.a - q.a);
    const mids = spread(row.map((m) => m.a), row.map((m) => (tall ? m.h + 4 : m.w)), 8, D.ends);
    row.forEach((m, i) => {
      if (tall) { m.x = dir < 0 ? D.cols[0] + m.w / 2 : D.cols[1] - m.w / 2; m.y = mids[i]; } else { m.x = mids[i]; m.y = D.rows[dir < 0 ? 0 : 1]; }
    });
  }

  const tile = (m) => `<g class="tag" transform="translate(${n(m.x - m.w / 2)} ${n(m.y - m.h / 2)})">` +
    `<rect y="4" width="${n(m.w)}" height="${n(m.h)}" rx="4" fill="var(--gd)"/><rect width="${n(m.w)}" height="${n(m.h)}" rx="4" fill="var(--tile)"/>` +
    `<text class="digits" x="${n(m.w / 2)}" y="${n(D.digits * 0.93)}" text-anchor="middle" font-size="${D.digits}" fill="var(--ink)">${esc(m.value)}</text>` +
    `<text x="${n(m.w / 2)}" y="${n(m.h - 9)}" text-anchor="middle" font-size="${n(words)}" fill="var(--ink)">${esc(m.label)}</text></g>`;
  // A bracket runs along the far half of the fairway and starts clear of the ball.
  const rail = D.middle - half * 0.55;
  const bracket = (m) => {
    const [a, b] = [along(m.at) + step * 15, along(m.to) - step * 3];
    const end = (x) => `M${pt(x, rail - 7)}L${pt(x, rail + 7)}`;
    return `<path class="span" d="${end(a)}${end(b)}M${pt(a, rail)}L${pt(b, rail)}" fill="none" stroke="var(--gd)" stroke-width="3"/>`;
  };
  // A line across the hole is tied at its edge, a ball at its own spot.
  const tie = (m) => `<path d="M${pt(m.a, m.kind === "line" ? D.middle + m.dir * edge : m.kind === "span" ? rail : m.c)}L${n(m.x)} ${n(m.y)}" stroke="var(--gd)" stroke-width="3"/>`;
  const dot = (m) => (m.kind !== "ball" ? "" : `<circle class="ball" cx="${n(xy(m.a, m.c)[0])}" cy="${n(xy(m.a, m.c)[1])}" r="10" fill="#fff" stroke="var(--gd)" stroke-width="4"/>`);

  // A tick keeps its name when no tile's line passes through it.
  const busy = spots.filter((m) => m.dir < 0).map((m) => m.a);
  const ticks = (data.ticks ?? []).map((t) => {
    const a = along(t.at), room = tall ? words * 0.8 : words * 1.3;
    // A narrow rough on a phone has no room for the name, so it stands outside.
    const out = tall && edge - half < String(t.label).length * words * 0.6;
    const [x, y] = xy(a, D.middle - edge + (out ? -5 : tall ? 3 : words));
    const free = Math.abs(a - pin) > D.green + room && !busy.some((b) => Math.abs(b - a) < room + 4) &&
      !(out && drawn.some((m) => m.dir < 0 && Math.abs(m.y - a) < m.h / 2 + words));
    return cross(a, half, 'stroke="var(--semi)" stroke-width="2"') +
      (free ? `<text x="${n(x)}" y="${n(tall ? y + words * 0.35 : y)}" text-anchor="${out ? "end" : tall ? "start" : "middle"}" font-size="${n(words)}" fill="var(--gd)">${esc(t.label)}</text>` : "");
  }).join("");

  const near = D.from - step * 30;
  const [gx, gy] = xy(pin, D.middle);
  const front = spots.filter((m) => m.kind === "ball" && !(m.off ?? 0)).map((m) => m.a);
  const path = data.tee || front.length ? `<path d="M${pt(data.tee ? D.from : front[0], D.middle)}L${pt(pin, D.middle)}" fill="none" stroke="var(--gd)" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>` : "";
  const fairwayFrom = data.tee ? along(Math.max(0, data.start - Math.min(60, data.start * 0.2))) : near;
  const gap = data.gap ? `<path class="gap" d="M${pt(along(data.gap.from), D.middle)}L${pt(along(data.gap.to), D.middle)}" fill="none" stroke="var(--red)" stroke-width="10"/>` + cross(along(data.gap.to), half * 0.8, 'stroke="var(--red)" stroke-width="6"') : "";

  return `<svg viewBox="0 0 ${bw} ${bh}" role="img" aria-label="${esc(data.alt)}" style="max-width:${maxWidth}px">` +
    slab(near, pin + step * (D.green + 14), edge, "var(--semi)", 26) +
    slab(fairwayFrom, pin, half, "var(--fair)", Math.min(20, half)) +
    ticks +
    `<ellipse class="green" cx="${n(gx)}" cy="${n(gy)}" rx="${D.green}" ry="${D.green}" fill="var(--grn)"/>` +
    (data.tee ? slab(D.from - 15, D.from + 15, 20, "var(--grn)", 4) : "") +
    path + gap +
    spots.filter((m) => m.kind === "line").map((m) => cross(m.a, edge, 'stroke="var(--tile)" stroke-width="12"') + cross(m.a, edge, 'class="line" stroke="var(--red)" stroke-width="7"')).join("") +
    `<path d="M${n(gx)} ${n(gy)}v-${D.flagpole}" stroke="var(--gd)" stroke-width="4"/><path class="flag" d="M${n(gx + 2)} ${n(gy - D.flagpole)}l${tall ? "30 10-30 11" : "38 13-38 14"}z" fill="var(--red)"/>` +
    spots.filter((m) => m.kind === "span").map(bracket).join("") + drawn.map(tie).join("") + drawn.map(dot).join("") + `<g class="tiles">${drawn.map(tile).join("")}</g></svg>`;
}

export function drawStrip(el, data) {
  let drawn = 0;
  const draw = () => {
    drawn = Math.round(el.clientWidth);
    if (drawn) el.innerHTML = stripSvg(data, { width: drawn });
  };
  new ResizeObserver(() => { if (Math.round(el.clientWidth) !== drawn) draw(); }).observe(el);
  draw();
  return (next) => { data = next; draw(); };
}
