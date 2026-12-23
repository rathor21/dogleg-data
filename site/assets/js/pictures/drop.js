/*
 * Where a golfer may drop: the hole from above with a tag on each option, and the relief areas close up.
 * ES modules, no dependencies. It knows the Rules' shapes and nothing about scores.
 *
 *   drawDrop(el, data), drawAreas(el, data)   draw into a <div class="picture">, redraw when it changes width,
 *                                             and return update(data).
 *   dropSvg(data, { width }), areasSvg(...)   the same pictures as SVG strings.
 *
 *   dropSvg data = {
 *     alt,                                 the picture in words. Required.
 *     scene: "red" | "yellow" | "unplayable" | "bunker" | "lost",
 *     mark: "Ball crossed at 150 yd",      the words beside the spot the Rule counts from
 *     options: [{ at: "side" | "line" | "last",   beside the ball, back on the line, or the last shot's spot
 *                 back: 0.17,              how far behind the ball, as a share of the distance to the hole
 *                 lie: "tee" | "fairway" | "rough" | "sand" | "recovery",
 *                 best, value, name, spot }],     red marker, then the three lines of the tag
 *   }
 *   areasSvg data = { alt, scene, ref, hole, best, ids: ["sd", "line", ...], last: [line, line], lastTee }
 *
 * dropSvg is a sketch, so it is not to scale: the ball sits at a fixed place and the drops move behind it.
 */

const WIDE_FROM = 560;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const n = (v) => v.toFixed(1);
const letters = (s, size) => String(s).length * size * 0.55; // about the width of Libre Franklin 600

function wrap(text, width, size) {
  const lines = [""];
  for (const word of String(text).split(" ")) { // a no-break space holds
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (letters(longer, size) <= width || !lines.at(-1)) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}
const text = (x, y, lines, { size, anchor = "start", weight = 600, gap = 1.2, cls = "" }) =>
  lines.map((l, i) => `<text${cls && ` class="${cls}"`} x="${n(x)}" y="${n(y + i * size * gap)}" text-anchor="${anchor}" font-size="${size}" style="font-weight:${weight}" fill="var(--ink)">${esc(l)}</text>`).join("");
const frame = (W, H, alt, inside) => `<svg viewBox="0 0 ${n(W)} ${n(H)}" role="img" aria-label="${esc(alt)}" style="max-width:${n(W)}px;overflow:hidden;border-radius:10px">${inside}</svg>`;
const tree = (x, y, r) => `<g fill="#2c7a4d"><circle cx="${n(x - r * 0.6)}" cy="${n(y + r * 0.25)}" r="${n(r * 0.72)}"/><circle cx="${n(x + r * 0.62)}" cy="${n(y + r * 0.2)}" r="${n(r * 0.7)}"/><circle cx="${n(x)}" cy="${n(y - r * 0.4)}" r="${n(r * 0.78)}" fill="#3f9c66"/></g>`;
const stakes = (points, color) => points.map(([x, y]) => `<path d="M${n(x)} ${n(y + 4)}v-17" stroke="var(--gd)" stroke-width="7"/><path d="M${n(x)} ${n(y + 3)}v-15" stroke="${color}" stroke-width="4"/>`).join("");

export function dropSvg(data, { width = 700 } = {}) {
  if (!data.alt) throw new Error("dropSvg needs data.alt, the picture in words");
  const W = Math.min(820, width), wide = W >= WIDE_FROM;
  const words = wide ? 17 : 15, digits = wide ? 40 : 34;
  const { scene } = data;
  const water = scene === "red" || scene === "yellow";
  const cx = wide ? W * 0.35 : (W < 300 ? 72 : W * 0.31) + (scene !== "lost" ? 0 : W < 300 ? 22 : 28), green = 64;
  const side = wide ? 40 : 32;

  // Each tag's words. The picture grows when the tags need more room.
  const tagW = wide ? Math.min(270, W - cx - side - 90) : Math.max(148, W - cx - side - 40);
  const tags = data.options.map((o) => {
    const name = wrap(o.name, tagW - 18, words);
    const lines = [...name, ...wrap(o.spot, tagW - 18, words)];
    return { ...o, lines, bold: name.length, tall: digits + lines.length * words * 1.2 + 18 };
  });
  const H = Math.max(wide ? 470 : 500, tags.reduce((sum, t) => sum + t.tall + 10, 6));
  const yBall = scene === "bunker" ? 178 : 190, yLast = H - 42, low = H - 104;

  // Each drop's place. Two drops on the line never sit on top of each other.
  let floor = yBall + 42;
  const spots = tags.map((o) => {
    if (o.at === "side") return { ...o, x: cx + side, y: yBall + (water ? 15 : 0) }; // outside the penalty area
    if (o.at === "last") return { ...o, x: cx, y: yLast };
    return { ...o, x: cx, y: yBall + 42 + (low - yBall - 42) * Math.min(1, o.back * 1.3) };
  });
  const line = spots.filter((o) => o.at === "line").sort((a, b) => a.y - b.y);
  for (const o of line) { o.y = Math.min(low, Math.max(floor, o.y)); floor = o.y + 46; }
  for (let i = line.length - 1, top = low + 46; i >= 0; i--) { line[i].y = Math.min(line[i].y, top - 46); top = line[i].y; }

  // The ground.
  const fw = wide ? 116 : scene === "lost" ? 80 : 90;
  const outX = cx - fw / 2 - 22; // the out of bounds line
  const top = { red: 44, yellow: 44, unplayable: 90, bunker: 70, lost: -110 }[scene]; // where the fairway ends, from the ball
  const fairway = `M${n(cx)} ${yLast}V${yBall + top + fw / 2}`;
  let ground = `<rect width="${n(W)}" height="${H}" rx="10" fill="var(--semi)"/><path d="${fairway}" fill="none" stroke="var(--fair)" stroke-width="${fw}" stroke-linecap="round"/>`;
  if (water) {
    const right = scene === "red" ? cx + side + (wide ? 60 : 34) : W;
    const bank = yBall - 72;
    ground += scene === "red"
      ? `<path d="M0 ${bank}H${n(right - 60)}C${n(right + 8)} ${bank} ${n(right + 14)} ${yBall - 4} ${n(right - 40)} ${yBall}H0z" fill="var(--water)"/>`
      : `<rect y="${bank}" width="${n(W)}" height="${yBall - bank}" fill="var(--water)"/>`;
    const color = scene === "red" ? "var(--red)" : "#f5c518";
    const end = scene === "red" ? right - 40 : W;
    ground += `<path d="M0 ${yBall}H${n(end)}" stroke="var(--gd)" stroke-width="5"/><path d="M0 ${yBall}H${n(end)}" stroke="${color}" stroke-width="3"/>` +
      stakes([[22, yBall], [cx - 44, yBall], ...(scene === "yellow" ? [[cx + 88, yBall]] : [])], color);
  }
  if (scene === "bunker") {
    const inside = line.filter((o) => o.lie === "sand").at(-1)?.y ?? yBall;
    ground += `<rect x="${n(cx - 62)}" y="${yBall - 34}" width="${n(62 + side + 44)}" height="${n(inside - yBall + 68)}" rx="34" fill="var(--sand)" stroke="#d9c79c" stroke-width="3"/>`;
  }
  if (scene === "lost") {
    const ox = outX;
    ground += tree(ox - 26, yBall + 40, 16) + tree(ox - 24, yBall + 96, 17) + `<path d="M${n(ox)} 156V${H - 60}" stroke="#fff" stroke-width="3" stroke-dasharray="2 9"/>` + stakes([[ox, 236], [ox, 318], [ox, 400]], "#fff");
    if (data.options.length > 1) ground += `<path d="M${n(ox + 4)} ${yBall}H${n(cx + fw / 2)}V${low}H${n(ox + 4)}z" fill="#fff" opacity=".35"/>`;
  }
  ground += `<ellipse cx="${n(cx)}" cy="${green}" rx="${wide ? 62 : 52}" ry="31" fill="var(--grn)"/><path d="M${n(cx)} ${green}v-44" stroke="var(--gd)" stroke-width="4"/><path d="M${n(cx + 2)} ${green - 44}l28 10-28 10z" fill="var(--red)"/>`;

  // The line from the hole through the ball, for the drops that go back on it.
  const onLine = scene !== "lost" && line.length;
  if (onLine) {
    ground += `<path d="M${n(cx)} ${green + 6}V${yBall}" stroke="var(--gd)" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round"/>` +
      `<path d="M${n(cx)} ${yBall}V${low + 26}" stroke="var(--gd)" stroke-width="3" stroke-dasharray="7 6"/><path d="M${n(cx - 8)} ${low + 22}h16l-8 13z" fill="var(--gd)"/>`;
  }

  // What the ball would sit on, then the marks.
  const FILL = { fairway: "var(--fair)", rough: "var(--semi)", sand: "var(--sand)" };
  const under = spots.map((o) => o.lie === "tee"
    ? `<rect x="${n(o.x - 26)}" y="${n(o.y - 17)}" width="52" height="34" rx="4" fill="var(--grn)"/>`
    : o.lie === "recovery" ? tree(o.x - 17, o.y - 9, 14) + tree(o.x + 13, o.y - 15, 13)
    : (o.at === "side" && water) ? `<path d="M${n(o.x - 24)} ${n(yBall + 3)}v10a24 24 0 0 0 48 0v-10z" fill="${FILL[o.lie]}"/>`
    : `<circle cx="${n(o.x)}" cy="${n(o.y)}" r="24" fill="${FILL[o.lie]}"/>`).join("");
  const bx = scene === "lost" ? outX - 24 : cx;
  const cross = `<path d="M${n(bx - 8)} ${yBall - 8}l16 16m0-16l-16 16" stroke="#fff" stroke-width="8" stroke-linecap="round"/><path d="M${n(bx - 8)} ${yBall - 8}l16 16m0-16l-16 16" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/>`;
  const bush = scene === "unplayable" ? tree(cx - 14, yBall - 12, 22) : "";
  const room = scene === "lost" ? cx - fw / 2 - 2 : cx - (water || scene === "unplayable" ? 18 : 14);
  const mark = wrap(data.mark, room - 12, words);
  const labelY = water ? yBall - 14 - (mark.length - 1) * words * 1.2 - 8 : scene === "bunker" ? 118 : (scene === "lost" ? 146 : 158) - (mark.length - 1) * words * 1.2;
  const label = text(12, labelY, mark, { size: words });

  // The tags stand in a column of their own, in the order of the drops, and slide apart.
  const column = [...spots].sort((a, b) => a.y - b.y || b.x - a.x);
  let from = 6;
  for (const t of column) { t.top = Math.max(from, t.y - t.tall / 2); from = t.top + t.tall + 10; }
  for (let i = column.length - 1, to = H - 6; i >= 0; i--) { column[i].top = Math.min(column[i].top, to - column[i].tall); to = column[i].top - 10; }
  const tx = wide ? Math.min(W - tagW - 8, cx + side + 90) : W - tagW - 6;
  const tagSvg = column.map((t) => `<path d="M${n(t.x + 10)} ${n(t.y)}L${n(tx)} ${n(Math.min(t.top + t.tall - 12, Math.max(t.top + 12, t.y)))}" stroke="var(--gd)" stroke-width="2.5"/>` +
    `<g class="tag" transform="translate(${n(tx)} ${n(t.top)})"><rect y="4" width="${n(tagW)}" height="${n(t.tall)}" rx="4" fill="var(--gd)"/><rect width="${n(tagW)}" height="${n(t.tall)}" rx="4" fill="var(--tile)"/>` +
    `<text class="digits" x="10" y="${n(digits * 0.95)}" font-size="${digits}" fill="var(--ink)">${esc(t.value)}</text>` +
    text(10, digits + words * 0.95 + 5, t.lines.slice(0, t.bold), { size: words, weight: 800 }) + text(10, digits + words * 0.95 + 5 + t.bold * words * 1.2, t.lines.slice(t.bold), { size: words }) + "</g>").join("");
  const balls = spots.map((o) => `<circle class="ball" cx="${n(o.x)}" cy="${n(o.y)}" r="${o.best ? 11 : 9}" fill="${o.best ? "var(--red)" : "#fff"}" stroke="${o.best ? "#fff" : "var(--gd)"}" stroke-width="4"/>`).join("");
  return frame(W, H, data.alt, ground + under + bush + cross + label + tagSvg + balls);
}

export function areasSvg(data, { width = 460 } = {}) {
  if (!data.alt) throw new Error("areasSvg needs data.alt, the picture in words");
  const W = Math.min(480, width), slim = W < 340, tight = W < 420, H = 424, bottom = 352;
  const size = slim ? 14 : 16, CL = slim ? 19 : 25; // one club-length
  const { scene } = data, has = (id) => data.ids.includes(id);
  const water = scene === "red" || scene === "yellow";
  const cx = scene === "lost" ? W * 0.76 : W * 0.5, y0 = scene === "bunker" ? 150 : scene === "lost" ? 160 : 128;
  const area = (id) => `class="area" fill="${id === data.best ? "var(--red)" : "#fff"}" fill-opacity="${id === data.best ? 0.32 : 0.75}" stroke="${id === data.best ? "var(--red)" : "var(--gd)"}" stroke-width="3"${id === "line_out" || id === "e5" ? ' stroke-dasharray="8 5"' : ""}`;
  const say = (x, y, lines, anchor = "start", bold = false) => text(x, y, lines, { size, anchor, weight: bold ? 800 : 600 });
  let s = `<rect width="${n(W)}" height="${H}" rx="10" fill="var(--rough)"/>`;

  if (water) {
    const color = scene === "red" ? "var(--red)" : "#f5c518";
    const edge = `M0 100C${n(cx - 80)} 100 ${n(cx - 50)} ${y0} ${n(cx)} ${y0}S${n(cx + 80)} 100 ${n(W)} 100`;
    s += `<path d="M0 34H${n(W)}V100C${n(cx + 80)} 100 ${n(cx + 50)} ${y0} ${n(cx)} ${y0}S${n(cx - 80)} 100 0 100z" fill="var(--water)"/><path d="${edge}" fill="none" stroke="var(--gd)" stroke-width="6"/><path d="${edge}" fill="none" stroke="${color}" stroke-width="3.5"/>`;
    s += say(10, 58, [scene === "red" ? "Red area" : "Yellow area"], "start", true) + say(10, 80, [slim ? "Ball crossed" : data.ref]);
  } else if (scene === "bunker") {
    s += `<rect x="8" y="92" width="${n(W - 16)}" height="180" rx="40" fill="var(--sand)" stroke="#d9c79c" stroke-width="3"/>` + say(28, 258, ["Bunker"], "start", true) + say(cx - 14, 122, [data.ref], "end");
  } else if (scene === "lost") {
    s += `<rect y="34" width="${n(W * 0.28)}" height="${bottom - 34}" fill="var(--fair)"/>` + say(10, 58, ["Fairway"], "start", true) + say(cx - 10, 138, slim ? ["Lost or out"] : [data.ref], "end");
  } else s += say(cx - 14, 106, [data.ref], "end");

  s += `<text x="${n(W / 2)}" y="22" text-anchor="middle" font-size="${size}" style="font-weight:600" fill="var(--ink)">${esc(data.hole)}</text>` +
    `<path d="M${n(cx)} ${y0 - 8}V42" stroke="var(--gd)" stroke-width="2.5"/><path d="M${n(cx - 7)} 44h14l-7-12z" fill="var(--gd)"/>` +
    `<path d="M8 ${y0 + 3}Q${n(W / 2)} ${y0 - 5} ${n(W - 8)} ${y0 + 3}" fill="none" stroke="var(--gd)" stroke-width="2" stroke-dasharray="2 6"/>`;

  const side = has("lateral") ? "lateral" : has("lateral_in") ? "lateral_in" : null;
  if (side) {
    s += `<path d="M${n(cx - 2 * CL)} ${y0}A${2 * CL} ${2 * CL} 0 0 0 ${n(cx + 2 * CL)} ${y0}Z" ${area(side)}/>` + say(cx - 2 * CL - 8, y0 + 30, slim || (tight && scene === "bunker") ? ["Lateral", "2 club-", "lengths"] : ["Lateral drop", "2 club-lengths"], "end", side === data.best);
  }
  if (scene !== "lost") {
    s += `<path d="M${n(cx)} ${y0 + 8}V${bottom - 8}" stroke="var(--gd)" stroke-width="2.5" stroke-dasharray="7 6"/><path d="M${n(cx - 7)} ${bottom - 10}h14l-7 12z" fill="var(--gd)"/>` +
      say(cx + 14, bottom - 2, ["no limit back"]) + say(W - (scene === "bunker" ? 20 : 10), y0 + 26, ["not nearer", "the hole"], "end");
  }
  const circle = (id, y, words, left) => `<circle cx="${n(cx)}" cy="${y}" r="${CL}" ${area(id)}/>` + say(cx + (left ? -1 : 1) * (CL + 9), y - 4, words, left ? "end" : "start", id === data.best);
  if (has("line")) s += circle("line", 246, slim ? ["Back-on-", "the-line", "1 club-length"] : ["Back-on-the-line", "1 club-length"]);
  if (has("line_in")) s += circle("line_in", 232, tight ? ["In the bunker", "1 club-length"] : ["Back, in the bunker", "1 club-length"]);
  if (has("line_out")) s += circle("line_out", 306, slim ? ["Outside it", "2 strokes"] : ["Back, outside it", "2 strokes in total"], true);
  if (scene === "lost") {
    const edge = W * 0.28;
    if (has("e5")) {
      s += `<rect x="${n(edge - 2 * CL)}" y="${y0}" width="${n(cx - edge + 4 * CL)}" height="${bottom - y0 - 8}" ${area("e5")}/><circle cx="${n(edge)}" cy="${y0}" r="6" fill="var(--gd)"/>` +
        say(edge + 6, y0 + 26, slim ? ["Fairway point"] : ["Nearest fairway point"]) + say((edge + cx) / 2, 250, slim ? ["E-5 drop", "2 strokes", "2 club-lengths", "past each point"] : ["E-5 fairway drop, 2 strokes", "2 club-lengths past", "each point"], "middle", data.best === "e5");
    } else s += say(W * 0.62, 250, ["E-5 is off, so", "stroke and distance", "is your one option"], "middle");
    s += say(10, y0 - 36, ["not nearer", "the hole"]);
  }
  s += `<circle cx="${n(cx)}" cy="${y0}" r="7" fill="#fff" stroke="var(--gd)" stroke-width="4"/>`;

  // The last spot is far off this drawing, so it gets a strip of its own.
  s += `<path d="M0 366H${n(W)}" stroke="var(--gd)" stroke-width="2.5" stroke-dasharray="2 6"/>`;
  s += data.lastTee ? `<rect x="12" y="384" width="30" height="20" rx="3" ${area("sd")}/>` : `<circle cx="27" cy="394" r="11" ${area("sd")}/>`;
  s += say(54, slim ? 384 : 390, slim ? wrap(data.last.join(" "), W - 60, size) : data.last, "start", data.best === "sd");
  return frame(W, H, data.alt, s);
}

function drawer(svg) {
  return (el, data) => {
    let drawn = 0;
    const draw = () => {
      drawn = Math.round(el.clientWidth);
      if (drawn) el.innerHTML = svg(data, { width: drawn });
    };
    new ResizeObserver(() => { if (Math.round(el.clientWidth) !== drawn) draw(); }).observe(el);
    draw();
    return (next) => { data = next; draw(); };
  };
}
export const drawDrop = drawer(dropSvg);
export const drawAreas = drawer(areasSvg);
