// He needs one. Nine putts on a wall, eight misses, and the one that was left. Every frame is a pure function of time.
// ?size=story|post picks the frame, and renderAt(t, ending) the last card: "tournament" or "group".
import { makeWorld } from "../deposition-story/world.js";
import { lipOut, miss, spinOf } from "./roll.js";

const T = await (await fetch("times.json")).json();
const SIZES = { // rows: top and height. mid: where each row's hole sits. bar: top of the strip. low: the caption's baseline
  story: { w: 1080, h: 1920, rows: [[0, 712], [720, 372], [1100, 820]], mid: [575, 930, 1232], bar: 258, low: 1446, full: 1060, card: 420 },
  post: { w: 1024, h: 1280, rows: [[0, 452], [460, 342], [810, 470]], mid: [320, 640, 945], bar: 36, low: 1216, full: 775, card: 150 },
};
const size = SIZES[new URLSearchParams(location.search).get("size") ?? "story"], { w: W, h: H } = size, GAP = 8, COL = (W - 2 * GAP) / 3;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, mixAll = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
const ease = (k) => k * k * (3 - 2 * k), seg = (t, a, b) => clamp((t - a) / (b - a));

// ---- nine greens, in reading order. dead: when its box goes dark. A lip-out is out of the hole by then, or it reads as a make ----
const M = T.miss, LAST = 4;
const WARM = [1, 1, 1], DUSK = [.62, .55, 1.05], GOLD = [1.1, 1.25, .8], PLAIN = [.9, 1.12, .8], LUSH = [.66, 1.16, .72], DRY = [1.15, 1.18, .8];
const PUTTS = [
  { path: miss({ from: [-9, 96], to: [-1.5, 9], stop: M[0] }), dead: M[0], eye: [-9, -48, 24], look: [1, 14, 0], light: [-.86, .34, .4], air: WARM, turf: PLAIN, site: [0, 0], pin: 1, zoom: 1 }, // short
  { path: lipOut({ at: T.lips[1], v0: 20, v1: 10, side: -1, angle: .3, arc: 2.9, out: .7, rim: 14 }), dead: M[6], eye: [14, -46, 21], look: [-2, 16, 0], light: [.8, .42, .36], air: GOLD, turf: LUSH, site: [140, 60], pin: 0, zoom: 1 },
  { path: miss({ from: [-24, 92], to: [10, -3], bow: 15, stop: M[1] + .3 }), dead: M[1], eye: [-16, -46, 27], look: [2, 15, 0], light: [-.7, -.5, .42], air: DUSK, turf: DRY, site: [260, -90], pin: 1, zoom: 1 }, // low side
  { path: miss({ from: [3, 105], to: [14, -75], bow: 2, start: -.3, stop: 11.5 }), dead: M[3], eye: [-7, -62, 24], look: [3, 10, 0], light: [-.9, .1, .38], air: GOLD, turf: LUSH, site: [-180, 210], pin: 0, zoom: 1.25 }, // too hard
  { path: lipOut({ start: T.hit, at: T.lip, v0: 58, v1: 21 }), dead: Infinity, eye: [-3, -50, 19], look: [.5, 9, 2.6], light: [-.86, .34, .4], air: WARM, turf: WARM, site: [0, 0], pin: 0, zoom: 1 },
  { path: miss({ from: [6, 96], to: [-10.5, -1], bow: 5, stop: M[4] }), dead: M[4], eye: [14, -50, 25], look: [-2, 14, 0], light: [.75, -.45, .4], air: WARM, turf: PLAIN, site: [90, 300], pin: 1, zoom: 1.1 }, // high side
  { path: lipOut({ at: T.lips[0], v0: 21, v1: 12, angle: -.15, arc: 1.9, rim: 18, out: .6, leave: 20 }), dead: M[2], eye: [-13, -50, 21], look: [1, 15, 0], light: [-.8, .5, .4], air: DUSK, turf: LUSH, site: [330, 120], pin: 0, zoom: 1.1 },
  { path: miss({ from: [-4, 72], to: [-3, 8.3], bow: -4, stop: M[5] }), dead: M[5], eye: [12, -46, 26], look: [-1, 15, 0], light: [-.75, .3, .4], air: GOLD, turf: DRY, site: [-260, 40], pin: 0, zoom: 1.1 }, // short again
  { path: lipOut({ at: T.lips[2], v0: 17, v1: 8, side: -1, angle: -.08, arc: 3.3, out: .7, rim: 14 }), dead: M[7], eye: [7, -48, 20], look: [0, 15, 0], light: [.86, .3, .38], air: WARM, turf: PLAIN, site: [60, -240], pin: 0, zoom: 1.1 },
].map((p, i) => ({ ...p, spin: spinOf(p.path, T.cut), box: [(i % 3) * (COL + GAP), size.rows[Math.floor(i / 3)][0], COL, size.rows[Math.floor(i / 3)][1]], mid: [(i % 3) * (COL + GAP) + COL / 2, size.mid[Math.floor(i / 3)]] }));
const DRAIN = .5, GROWN = .9; // seconds: from a miss to a dark box, and for the last box to fill the frame

/** One box at time t. The last one grows from its place on the wall to the whole frame, and its lens with it. */
function shotOf(p, t) {
  const k = p.dead === Infinity ? ease(seg(t, T.grow, T.grow + GROWN)) : 0, focus = Math.hypot(...p.eye.map((v, i) => v - [0, 4, 0][i]));
  const near = t > T.grow + GROWN ? Math.hypot(...p.eye.map((v, i) => v - p.path(t)[i])) * .98 : focus;
  return (u) => ({ ...p, ball: p.path(u), spin: p.spin(u), box: mixAll(p.box, [0, 0, W, H], k), mid: mixAll(p.mid, [W / 2, size.full], k),
    focal: mix(COL * 1.82 * p.zoom, W * 1.76, k), focus: near, aperture: mix(.3, .45, k), pool: 95, poolAt: [0, 25], key: 1 });
}

// ---- type ----
const c = Object.assign(document.getElementById("v"), { width: W, height: H }).getContext("2d"), world = makeWorld(W, H);
await Promise.all([document.fonts.load('400 50px "League Gothic"'), ...[400, 600, 800].map((w) => document.fonts.load(`${w} 50px "Libre Franklin"`))]);
const BOTTLE = "#073a28", WHITE = "#fbfbf6", INK = "#141414", RED = "#c8141e", ORANGE = "#ff5f1f";
function type(words, x, y, font, color, { align = "left", shadow = false } = {}) {
  c.save(); c.font = font; c.fillStyle = color; c.textAlign = align;
  if (shadow) { c.shadowColor = "rgba(0,0,0,.85)"; c.shadowBlur = 16; }
  c.fillText(words, x, y); c.restore();
}
const display = (px) => `400 ${px}px "League Gothic"`, text = (px, w = 600) => `${w} ${px}px "Libre Franklin"`;
const box = (x, y, w, h, color, r = 8) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const say = (words) => type(words, W / 2, size.low, text(46), WHITE, { align: "center", shadow: true });

function strip(t) {
  const done = t >= T.flip, x = 48, y = size.bar, w = W - 96, h = 136;
  box(x, y, w, h, BOTTLE);
  type("YOUR COMMISH", x + 28, y + 73, display(66), WHITE);
  type("Projected to win", x + 28, y + 112, text(28), WHITE);
  box(x + 358, y + 14, 196, h - 28, WHITE, 6);
  type(done ? "0%" : "99%", x + 456, y + 108, display(110), RED, { align: "center" });
  type("YOU", x + w - 228, y + 90, display(66), WHITE, { align: "right" });
  box(x + w - 210, y + 14, 196, h - 28, WHITE, 6);
  type(done ? "100%" : "1%", x + w - 112, y + 108, display(110), INK, { align: "center" });
}

const ENDINGS = {
  tournament: ["Nine Greens tournaments. One link.", "24 hours. Fewest putts wins."],
  group: ["Nine Greens. Invite the league.", "Same greens, fewest putts today wins."],
};
const mark = new Path2D("M8 28V14Q8 8 14 8H21");
function card(t, ending) {
  const x = 72, y = size.card, big = W * .305;
  c.fillStyle = ORANGE; c.fillRect(0, 0, W, H);
  ["He wants", "a rematch."].forEach((line, i) => type(line, x, y + big * (.8 + .9 * i), display(big), INK));
  const low = y + big * 1.7 + 130;
  if (t >= T.details) ENDINGS[ending].forEach((line, i) => type(line, x, low + 66 * i, text(W * .044), INK));
  if (t >= T.address) {
    type("doglegdata.com/nine-greens", x, low + 180, text(W * .054, 800), INK);
    c.save(); c.translate(x - 8, low + 244); c.scale(2.2, 2.2); c.lineWidth = 5.5; c.lineCap = c.lineJoin = "round"; c.strokeStyle = c.fillStyle = INK;
    c.stroke(mark); c.beginPath(); c.arc(27, 8, 3.8, 0, 7); c.fill(); c.restore();
  }
}

window.SIZE = [W, H];
window.renderAt = (t, ending) => {
  if (t >= T.cut) return card(t, ending);
  const wall = t < T.grow + GROWN, live = PUTTS.filter((p, i) => i === LAST || (wall && t < p.dead + DRAIN)), slow = t >= T.hit;
  world.frame(live.map((p) => shotOf(p, t)), t, wall ? 20 : slow ? 32 : 24, wall ? .5 / T.fps : slow ? .5 / T.fps : 0, { edge: ease(seg(t, T.grow, T.grow + GROWN)) * .8 });
  c.fillStyle = BOTTLE; c.fillRect(0, 0, W, H);
  for (const p of live) {
    const b = shotOf(p, t)(t).box.map(Math.round), gone = seg(t, p.dead + DRAIN - .2, p.dead + DRAIN);
    c.globalAlpha = 1 - gone; c.drawImage(world.canvas, ...b, ...b); c.globalAlpha = 1;
  }
  if (wall) { // the last box keeps its frame while it grows over the dark ones
    const b = shotOf(PUTTS[LAST], t)(t).box;
    c.strokeStyle = BOTTLE; c.lineWidth = GAP * 2; c.strokeRect(b[0] - GAP, b[1] - GAP, b[2] + GAP * 2, b[3] + GAP * 2);
  }
  strip(t);
  if (t >= .5 && t < 2.9) say("Fantasy final. Your commish needs one.");
  if (t >= 5.4 && t < T.grow) say("Still 99%.");
  if (t >= T.hit + .4 && t < T.hit + 2.4) say("He already ordered the trophy.");
  if (t >= T.grow + GROWN && t < T.lip) { box(48, size.bar + 156, 128, 96, WHITE, 6); type("4 ft", 112, size.bar + 228, display(74), INK, { align: "center" }); }
};
window.READY = true;
