/*
 * A row of balls on a practice range from above, one per club, at their real spacing, with the yards between
 * neighbors. The mown stripes are the scale. ES module, no dependencies. It knows nothing about any one tool.
 *
 *   drawLadder(el, data)               draws into el (a <div class="picture">) and redraws when el changes
 *                                      width. Returns update(data) for new numbers.
 *   ladderSvg(data, { width, tall })   the same picture as an SVG string. Works in node, for share images.
 *
 *   data = {
 *     alt: "Twelve clubs on a range ...",   what the picture says, in words. Required.
 *     stripe: 10,                           yards across one mown stripe
 *     marks: [{ id: "7i", at: 141, label: "7i", on: true }],   shortest first. on: the reader's club, in red.
 *     gaps: [{ value: "11 yd", note: "too close" }],           one between each mark and the next. A note
 *                                                              turns the tile pink. short: the
 *                                                              note when six or more need room.
 *   }
 *
 * Names stand above the range and gaps below it, or left and right on a phone. Tiles slide apart, and a line ties
 * each one to its spot. A name tile carries data-club, so a page can listen for a tap on it.
 */

const MIN_PX = 14;
const WIDE_FROM = 640;
const WIDE = { box: [820, 372], along: [52, 768], range: [118, 236], names: 52, gaps: 312, digits: 32, tile: 46, gapTile: 62, ends: [2, 818], ball: 10 };
const TALL = { box: [390, 560], along: [524, 36], range: [142, 236], names: 88, gaps: 388, digits: 26, tile: 36, gapTile: 36, ends: [2, 554], ball: 9 };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const n = (v) => v.toFixed(1);

// Middles as close to the wanted ones as they fit, in order, at least gap apart and inside the ends.
function spread(wanted, sizes, gap, [lo, hi]) {
  const at = [];
  wanted.forEach((w, i) => { at[i] = Math.max(w, i ? at[i - 1] + (sizes[i - 1] + sizes[i]) / 2 + gap : lo + sizes[i] / 2); });
  for (let i = at.length - 1; i >= 0; i--) at[i] = Math.min(at[i], i < at.length - 1 ? at[i + 1] - (sizes[i] + sizes[i + 1]) / 2 - gap : hi - sizes[i] / 2);
  return at;
}

export function ladderSvg(data, { width = 820, tall = width < WIDE_FROM } = {}) {
  if (!data.alt) throw new Error("ladderSvg needs data.alt, the picture in words");
  const D = tall ? TALL : WIDE;
  const [bw, bh] = D.box, maxWidth = tall ? 440 : 900;
  const words = Math.max(tall ? 15 : 16, MIN_PX / (Math.min(width, maxWidth) / bw));
  const { marks, gaps, stripe } = data;
  const ats = marks.map((m) => m.at), lo = Math.min(...ats), hi = Math.max(...ats);
  const span = Math.max(hi - lo, stripe * 3), start = (lo + hi - span) / 2; // one club alone still gets a range
  const px = (D.along[1] - D.along[0]) / span; // pixels a yard, below zero on a phone where far is up
  const along = (yd) => D.along[0] + (yd - start) * px;
  const middle = (D.range[0] + D.range[1]) / 2;
  const xy = (a, c) => (tall ? [c, a] : [a, c]);
  const pt = (a, c) => xy(a, c).map(n).join(" ");
  const line = (points, style) => `<path d="M${points.join("L")}" fill="none" ${style}/>`;

  // The mown stripes, counted from the shortest club.
  const from = Math.min(...D.along) - (tall ? 34 : 50), to = Math.max(...D.along) + (tall ? 34 : 50);
  const [c0, c1] = D.range, id = "ladder-range";
  const slab = (a0, a1, fill, extra = "") => {
    const [x, y] = xy(Math.min(a0, a1), c0), long = Math.abs(a1 - a0);
    return `<rect x="${n(x)}" y="${n(y)}" width="${n(tall ? c1 - c0 : long)}" height="${n(tall ? long : c1 - c0)}" fill="${fill}" ${extra}/>`;
  };
  let stripes = "";
  for (let k = -12; k * stripe < span + 12 * stripe; k += 2) {
    const a = along(start + k * stripe), b = along(start + (k + 1) * stripe);
    if (Math.max(a, b) > from && Math.min(a, b) < to) stripes += slab(a, b, "var(--fair)");
  }

  // In order along the picture, left to right or top to bottom.
  const order = (list) => [...list].sort((a, b) => a.a - b.a);
  const names = order(marks.map((m) => ({ ...m, a: along(m.at), w: String(m.label).length * D.digits * 0.42 + (tall ? 16 : 20) })));
  const crowded = !tall && gaps.filter((g) => g.note).length > 5; // six full notes do not fit in one row
  const steps = order(gaps.map((full, i) => {
    const g = { ...full, note: crowded ? full.short ?? full.note : full.note };
    const text = tall && g.note ? `${g.value} ` : g.value;
    const num = String(text).length * D.digits * 0.4, note = g.note ? g.note.length * words * 0.56 : 0;
    return { ...g, i, a: along((marks[i].at + marks[i + 1].at) / 2), num, w: (tall ? num + note : Math.max(num, note)) + 16 };
  }));
  const nameMids = spread(names.map((m) => m.a), names.map((m) => (tall ? D.tile : m.w)), 5, D.ends);
  const stepMids = spread(steps.map((g) => g.a), steps.map((g) => (tall ? D.gapTile : g.w)), 5, D.ends);

  const tile = (x, y, w, h, fill, inner, attrs) => `<g ${attrs} transform="translate(${n(x)} ${n(y)})"><rect y="3" width="${n(w)}" height="${n(h)}" rx="4" fill="var(--gd)"/><rect width="${n(w)}" height="${n(h)}" rx="4" fill="${fill}"/>${inner}</g>`;
  const digits = (x, y, s, anchor = "middle") => `<text class="digits" x="${n(x)}" y="${n(y)}" text-anchor="${anchor}" font-size="${D.digits}" fill="var(--ink)">${esc(s)}</text>`;
  const small = (x, y, s, anchor = "middle") => `<text x="${n(x)}" y="${n(y)}" text-anchor="${anchor}" font-size="${n(words)}" fill="var(--ink)">${esc(s)}</text>`;

  let ties = "", tiles = "", balls = "";
  names.forEach((m, i) => {
    const at = nameMids[i], edge = tall ? D.names : D.names + D.tile / 2;
    const color = m.on ? "var(--red)" : "var(--gd)", w = m.on ? 5 : 2.5;
    ties += line([pt(at, edge), pt(m.a, c0 - (tall ? 6 : 8)), pt(m.a, middle)], `stroke="${color}" stroke-width="${w}" stroke-linejoin="round"`);
    const x = tall ? D.names - m.w : at - m.w / 2, y = tall ? at - D.tile / 2 : D.names - D.tile / 2;
    tiles += tile(x, y, m.w, D.tile, "var(--tile)", digits(m.w / 2, D.tile / 2 + D.digits * 0.36, m.label), `class="tag" data-club="${esc(m.id)}" style="cursor:pointer"`);
    const [bx, by] = xy(m.a, middle);
    balls += `<circle class="ball${m.on ? " is-on" : ""}" cx="${n(bx)}" cy="${n(by)}" r="${m.on ? D.ball + 3 : D.ball}" fill="${m.on ? "var(--red)" : "#fff"}" stroke="${m.on ? "#fff" : "var(--gd)"}" stroke-width="3"/>`;
  });
  const inner = D.gaps - Math.max(0, ...steps.map((g) => g.w)); // on a phone the gap tiles share a left edge
  const rail = c1 - (tall ? 18 : 22);
  steps.forEach((g, i) => {
    const at = stepMids[i], a = along(marks[g.i].at), b = along(marks[g.i + 1].at);
    ties += line([pt(a, rail), pt(b, rail)], `stroke="var(--gd)" stroke-width="3"`) + line([pt(a, rail - 6), pt(a, rail + 6)], `stroke="var(--gd)" stroke-width="3"`) + line([pt(b, rail - 6), pt(b, rail + 6)], `stroke="var(--gd)" stroke-width="3"`);
    ties += line([pt(g.a, rail), pt(g.a, c1 + (tall ? 6 : 8)), pt(at, tall ? inner : D.gaps - D.gapTile / 2)], `stroke="var(--gd)" stroke-width="2.5" stroke-linejoin="round"`);
    const fill = g.note ? "var(--pink)" : "var(--tile)";
    if (tall) tiles += tile(inner, at - D.gapTile / 2, g.w, D.gapTile, fill, digits(8, D.gapTile / 2 + D.digits * 0.36, g.value, "start") + (g.note ? small(g.w - 8, D.gapTile / 2 + words * 0.35, g.note, "end") : ""), 'class="tag"');
    else {
      const h = g.note ? D.gapTile : D.tile;
      tiles += tile(at - g.w / 2, D.gaps - D.gapTile / 2, g.w, h, fill, digits(g.w / 2, D.digits * 0.98, g.value) + (g.note ? small(g.w / 2, h - 8, g.note) : ""), 'class="tag"');
    }
  });

  const round = slab(from, to, "#fff", 'rx="16"');
  return `<svg viewBox="0 0 ${bw} ${bh}" role="img" aria-label="${esc(data.alt)}" style="max-width:${maxWidth}px">` +
    `<clipPath id="${id}">${round}</clipPath>${slab(from, to, "var(--semi)", 'rx="16"')}<g clip-path="url(#${id})">${stripes}</g>` +
    `${ties}${balls}<g class="tiles">${tiles}</g></svg>`;
}

export function drawLadder(el, data) {
  let drawn = 0;
  const draw = () => {
    drawn = Math.round(el.clientWidth);
    if (drawn) el.innerHTML = ladderSvg(data, { width: drawn });
  };
  new ResizeObserver(() => { if (Math.round(el.clientWidth) !== drawn) draw(); }).observe(el);
  draw();
  return (next) => { data = next; draw(); };
}
