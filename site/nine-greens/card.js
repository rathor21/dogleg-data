// The picture a player shares: one of the day's greens as a two-color contour poster, with the level on a red disc over it.
// It is read in a message bubble a quarter of its size, so no words are under 56 px. For a story it is taller: more green on top, where the app
// puts the player's name, and room under the address for the sticker with the link.
import { TOP_SHOWN, golfer, height, onGreen, oneDecimal } from "./greens.js";
import { inARow } from "./sudden.js";

const W = 1080, H = 1350, EDGE = 56;
const STORY_H = 1920, STORY_TOP = 250;
const RED = "#c8141e", DARK = "#073a28", NIGHT = "#04251a", GREEN = "#0c5239", PINK = "#f6b3c6", WATER = "#9fd4ea", TILE = "#fbfbf6", INK = "#141414";
// `bands` take turns from low ground to high, and `share` is how much of each pair the second one gets.
// `art` is the height of the picture: the text panel fills the rest. `accent` marks the one-putts and the address.
const LOOKS = {
  regular: { art: 826, bands: [PINK, DARK], share: 0.5, panel: DARK, text: TILE, accent: PINK },
  saturday: { art: 826, bands: [WATER, DARK], share: 0.5, panel: DARK, text: TILE, accent: WATER },
  major: { art: 826, bands: [NIGHT, PINK], share: 0.25, panel: NIGHT, text: TILE, accent: PINK },
  famous: { art: 750, bands: [PINK, GREEN], share: 0.5, panel: PINK, text: DARK, accent: DARK },
  sudden: { art: 826, bands: [TILE, GREEN], share: 0.5, panel: GREEN, text: TILE, accent: PINK },
};

const GOTHIC = (px) => `400 ${px}px "League Gothic"`;
const SANS = (px) => `800 ${px}px "Libre Franklin"`;

// ---------------------------------------------------------------- the picture
const PX_PER_M = 30, CELL = 6, LINES = 15;

/** One of the three greens with the most rise and fall on today's course. The date picks which, so a course that comes back looks new. */
function pickGreen({ greens, course, day }) {
  const relief = (g) => {
    const z = [];
    for (let x = -g.reach; x < g.reach; x++) for (let y = -g.reach; y < g.reach; y++) if (onGreen(g, x, y)) z.push(height(g, x, y));
    return Math.max(...z) - Math.min(...z);
  };
  const home = greens.filter((g) => course === null || g.course === course).map((g) => [relief(g), g]).sort((a, b) => b[0] - a[0]).slice(0, 3);
  return home[Number(day.split(" ").at(-1)) % home.length][1];
}

/** Heights on a coarse grid over the picture, `tall` pixels high, smoothed so the lines flow. */
function survey(green, tall) {
  const nx = Math.ceil(W / CELL) + 2, ny = Math.ceil(tall / CELL) + 2;
  let z = Float32Array.from({ length: nx * ny }, (_, k) => height(green, ((k % nx) * CELL - W / 2) / PX_PER_M, (tall / 2 - Math.floor(k / nx) * CELL) / PX_PER_M));
  const R = 3, clamp = (v, top) => Math.max(0, Math.min(top, v));
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 0], [0, 1], [1, 0], [0, 1]]) {
    z = z.map((_, k) => {
      const i = k % nx, j = Math.floor(k / nx);
      let sum = 0;
      for (let d = -R; d <= R; d++) sum += z[clamp(j + d * dy, ny - 1) * nx + clamp(i + d * dx, nx - 1)];
      return sum / (2 * R + 1);
    });
  }
  return { z, nx };
}

/** Flat bands of equal height, in two colors. The edges are softened by one pixel. */
function paintBands(c, green, { art: tall, bands, share }) {
  const { z, nx } = survey(green, tall), sorted = Float32Array.from(z).sort();
  const low = sorted[Math.floor(z.length * 0.03)], step = (sorted[Math.floor(z.length * 0.97)] - low) / LINES;
  const level = new Float32Array((W + 1) * (tall + 1));
  for (let y = 0, n = 0; y <= tall; y++) for (let x = 0; x <= W; x++) {
    const i = Math.floor(x / CELL), j = Math.floor(y / CELL), a = x / CELL - i, b = y / CELL - j, k = j * nx + i;
    const here = (z[k] * (1 - a) + z[k + 1] * a) * (1 - b) + (z[k + nx] * (1 - a) + z[k + nx + 1] * a) * b;
    const v = Math.max(0.5, Math.min(LINES - 0.5, (here - low) / step)), pair = Math.floor(v / 2), t = v / 2 - pair;
    level[n++] = 2 * pair + (t < 1 - share ? t / (1 - share) : 1 + (t - 1 + share) / share);
  }
  const rgb = bands.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  const image = c.createImageData(W, tall);
  for (let y = 0; y < tall; y++) for (let x = 0; x < W; x++) {
    const n = y * (W + 1) + x, v = level[n], band = Math.floor(v), up = v - band > 0.5;
    const perPixel = Math.hypot(level[n + 1] - v, level[n + W + 1] - v) || 1e-9;
    const blend = Math.max(0, 0.5 - (up ? band + 1 - v : v - band) / perPixel);
    const own = rgb[band % rgb.length], next = rgb[Math.max(0, band + (up ? 1 : -1)) % rgb.length];
    for (let k = 0; k < 3; k++) image.data[(y * W + x) * 4 + k] = own[k] + (next[k] - own[k]) * blend;
    image.data[(y * W + x) * 4 + 3] = 255;
  }
  c.putImageData(image, 0, 0);
}

// ---------------------------------------------------------------- words
/** Writes one line, made smaller when it is wider than `max`. `y` is the baseline. Returns its width. */
function write(c, text, x, y, { font = GOTHIC, size, max = W - 2 * EDGE, color, align = "left" }) {
  c.font = font(size);
  c.font = font(Math.min(size, Math.floor(size * max / c.measureText(text).width)));
  c.fillStyle = color;
  c.textAlign = align;
  c.fillText(text, x, y);
  return c.measureText(text).width;
}

/** The number as big as the disc allows, with its ink centered on x, y. */
function writeBig(c, text, x, y, tallest, radius) {
  c.font = GOTHIC(400);
  c.textAlign = "left";
  const box = () => {
    const m = c.measureText(text);
    return { w: m.actualBoundingBoxRight + m.actualBoundingBoxLeft, h: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, m };
  };
  const { w, h } = box();
  c.font = GOTHIC(Math.floor(400 * Math.min(tallest / h, radius / Math.hypot(w / 2, h / 2))));
  const { w: w2, h: h2, m } = box();
  c.fillStyle = TILE;
  c.fillText(text, x - w2 / 2 + m.actualBoundingBoxLeft, y + h2 / 2 - m.actualBoundingBoxDescent);
}

/** Two lines as even as they can be. */
function halve(c, text) {
  const words = text.split(" ");
  c.font = GOTHIC(100);
  const wide = (k) => Math.max(...[words.slice(0, k), words.slice(k)].map((part) => c.measureText(part.join(" ")).width));
  const k = words.slice(1).map((_, i) => i + 1).reduce((best, i) => (wide(i) < wide(best) ? i : best));
  return [words.slice(0, k).join(" "), words.slice(k).join(" ")];
}

// ---------------------------------------------------------------- the parts
function disc(c, { art }, { above = "", big, below = "" }) {
  const x = 650, y = art / 2 + 12, r = art / 2 - 63;
  c.fillStyle = RED;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
  if (above) write(c, above, x, y - 192, { size: 98, color: TILE, align: "center" });
  writeBig(c, big, x, y + (!below ? 24 : above ? -8 : -40), above ? 312 : 360, r - 44);
  if (below) write(c, below, x, y + 238, { size: 98, color: TILE, align: "center" });
}

function levelDisc(c, { tile, number }, look) {
  if (number === 0) return disc(c, look, { above: "I putted like", big: tile });
  disc(c, look, { above: `I putted like ${golfer({ number }).split(" ")[0]}`, big: tile, below: "handicap" });
}

/** Lines of words on a white plate, `y` its top, against the left edge of the card or the right edge. */
function plate(c, lines, { y, tall, right = false }) {
  c.font = GOTHIC(96);
  const wide = EDGE + Math.max(...lines.map((line) => c.measureText(line).width)) + 34, left = right ? W - wide : 0;
  c.fillStyle = TILE;
  c.fillRect(left, y, wide, tall);
  lines.forEach((line, k) => write(c, line, left + (right ? 34 : EDGE), y + tall - 30 - 96 * (lines.length - 1 - k), { size: 96, color: INK }));
}

/** Nine numbers in a row. A one-putt sits in a circle, as a birdie does on a scorecard. */
function scorecard(c, scores, y, look) {
  const gap = (W - 2 * EDGE) / 9;
  scores.forEach((n, k) => {
    const x = EDGE + gap * (k + 0.5);
    if (n === 1) {
      c.fillStyle = look.accent;
      c.beginPath();
      c.arc(x, y, 49, 0, 7);
      c.fill();
    }
    write(c, String(n), x, y + 35, { size: 96, color: n === 1 ? look.panel : look.text, align: "center" });
  });
}

function roundPanel(c, { scores, putts: total, top, course, day, like, won }, look) {
  scorecard(c, scores, 918, look);
  if (won || like) {
    write(c, won ?? `I putted like ${like}`, EDGE, 1096, { size: 120, color: look.text });
    return write(c, `${total} putts${top !== null && top <= TOP_SHOWN ? `, top ${top}%` : ""}. ${course ?? "Saturday mix"}, ${day}`, EDGE, 1202, { size: 84, color: look.accent });
  }
  const putts = write(c, `${total} putts`, EDGE, 1096, { size: 120, color: look.text }), ones = scores.filter((n) => n === 1).length;
  const side = top !== null && top <= TOP_SHOWN ? `Top ${top}% today` : `${ones || "No"} one-putt${ones === 1 ? "" : "s"}`;
  write(c, side, W - EDGE, 1096, { size: 120, max: W - 2 * EDGE - putts - 50, color: look.accent, align: "right" });
  write(c, `${course ?? "Saturday mix"}, ${day}`, EDGE, 1202, { size: 84, color: look.text });
}

function famousPanel(c, { famous, putts, course, day }, look) {
  const story = `I ${putts === "1" ? "holed" : `took ${putts} on`} ${famous.player}’s ${famous.ft}-footer`;
  halve(c, story).forEach((line, k) => write(c, line, EDGE, 894 + k * 134, { size: 150, color: look.text }));
  write(c, `${famous.year} ${famous.event}`, EDGE, 1126, { size: 84, color: look.text });
  write(c, `${course}, ${day}`, EDGE, 1208, { size: 84, color: look.text });
}

function suddenPanel(c, { made }, look) {
  write(c, "Each putt is a foot longer.", EDGE, 966, { size: 130, color: look.text });
  write(c, "Miss and you’re out.", EDGE, 1092, { size: 130, color: look.text });
  write(c, made ? `A Tour pro averages ${oneDecimal(inARow("tour"))}. Your turn.` : "Your turn.", EDGE, 1202, { size: 84, color: look.accent });
}

/** card: what result() in view.js gave, with { mode, day, course, scores, top, famous, greens, like, won }. `like` is the golfer the player putted like, or null. `won` takes that line, in a match with a friend: "I won, 15 to 17". `day` is in words, `course` is null for nine holes from nine courses.
 *  A run of Sudden Death is { mode: "sudden", made, day, course: null, greens }, with the green it ended on. `story` draws the tall one. */
export async function drawCard(card, story = false) {
  await Promise.allSettled([GOTHIC(96), SANS(60)].map((font) => document.fonts.load(font))); // a canvas does not wait for a font
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: story ? STORY_H : H }), c = canvas.getContext("2d");
  const famous = card.mode === "famous", look = LOOKS[card.mode === "regular" && card.course === null ? "saturday" : card.mode];
  c.fillStyle = look.panel;
  c.fillRect(0, 0, W, canvas.height);
  paintBands(c, pickGreen(card), story ? { ...look, art: look.art + STORY_TOP } : look);
  if (story) c.translate(0, STORY_TOP);
  if (card.mode === "sudden") disc(c, look, { above: card.made ? "I holed" : "", big: String(card.made), below: "in a row" });
  else if (famous) disc(c, look, { big: card.tile, below: card.putts === "1" ? "putt" : "putts" });
  else levelDisc(c, card, look);
  const second = { major: "The Major", sudden: "Sudden Death" }[card.mode];
  plate(c, second ? ["Nine Greens", second] : ["Nine Greens"], { y: 0, tall: second ? 256 : 158 });
  if (card.name && card.name !== card.tile) plate(c, [card.name], { y: look.art - 130, tall: 130, right: true });
  ({ famous: famousPanel, sudden: suddenPanel }[card.mode] ?? roundPanel)(c, card, look);
  write(c, "doglegdata.com/nine-greens", EDGE, H - EDGE, { font: SANS, size: 60, color: look.accent });
  return canvas;
}
