// The drawings of the medals. No page access. Each is a frame that tells the tier by its shape (a ball, a rosette, a star with ribbons) and a small
// golf emblem on it. A locked one is the same drawing pressed out of one dull green.
const COLOR = { w: "#fbfbf6", s: "#d3d6c9", g: "#0c5239", d: "#073a28", n: "#3f9c66", f: "#86c589", y: "#9fd4ea", a: "#f3e7cd", p: "#f6b3c6", q: "#d97c99", r: "#c8141e", k: "#8f0d15", o: "#f2c14e", b: "#ad7719", i: "#141414" };
const LIGHT = "#5f8f7b", MID = "#437562", DARK = "#0a4631", RIM = "#0e553d";
const LOCKED = { w: LIGHT, s: MID, g: DARK, d: DARK, n: MID, f: LIGHT, y: LIGHT, a: LIGHT, p: LIGHT, q: MID, r: MID, k: DARK, o: LIGHT, b: MID, i: MID };
/** A dark emblem stands on a pale ground, so a locked one keeps that ground lighter and the emblem darker. */
const lockedOn = (ground) => (/[pyf]/.test(ground) ? { ground: "#2a6450", c: { ...LOCKED, i: "#052b1e" } } : { ground: DARK, c: LOCKED });

const disc = (x, y, r, fill, more = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${more}/>`;
const fill = (d, color, more = "") => `<path d="${d}" fill="${color}"${more}/>`;
const line = (d, color, width, more = "") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${more}/>`;
const box = (x, y, w, h, r, color, more = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"${more}/>`;
const turn = (deg, art, x = 0, y = 0) => `<g transform="translate(${x} ${y}) rotate(${deg})">${art}</g>`;
const oval = (x, y, rx, ry, color) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}"/>`;
const ball = (c, x, y, r) => disc(x, y, r, c.w) + [[-0.35, -0.3], [0.2, -0.45], [0.5, 0], [-0.05, 0.05], [-0.5, 0.25], [0.3, 0.45], [-0.1, 0.55]].map(([dx, dy]) => disc(+(x + dx * r).toFixed(1), +(y + dy * r).toFixed(1), +(r * 0.1).toFixed(1), c.s)).join("");
const star = (x, y, r, color, points = 5, inner = 0.42) => fill(`M${Array.from({ length: 2 * points }, (_, i) => {
  const a = Math.PI * (i / points - 0.5), at = i % 2 ? r * inner : r;
  return `${(x + at * Math.cos(a)).toFixed(1)} ${(y + at * Math.sin(a)).toFixed(1)}`;
}).join("L")}Z`, color);

// Each emblem is drawn round 0, 0 and keeps within 34 of it.
const EMBLEMS = {
  "first-tee": ["g", (c) => line("M-22 -17q-5 9 0 18M-30 -22q-8 14 0 28M22 -17q5 9 0 18M30 -22q8 14 0 28", c.p, 3.5) + fill("M-12 9H12L4 17L2.5 33H-2.5L-4 17Z", c.o) + ball(c, 0, -7, 16)],
  "warm-up": ["r", (c) => line("M-16 -14q-5 -6 0 -11t0 -9M-3 -14q-5 -6 0 -11t0 -9M10 -14q-5 -6 0 -11t0 -9", c.p, 3.5) + line("M15 0h5a8 8 0 0 1 0 16h-5", c.w, 5) + box(-23, -7, 40, 33, 6, c.w) + line("M-7 20V0", c.i, 2.5) + fill("M-7 -2L9 4L-7 10Z", c.n)],
  "clean-card": ["n", (c) => turn(-7, box(-21, -28, 42, 55, 3, c.w) + fill("M-21 -25a3 3 0 0 1 3 -3h36a3 3 0 0 1 3 3v8h-42z", c.g) + line("M-15 -8h30M-15 3h30M-15 14h30", c.s, 2.5)) + line("M-13 4L-2 16L21 -14", c.r, 8) + star(-27, -21, 9, c.w, 4, 0.3)],
  "hat-trick": ["p", (c) => line("M7 -2V-32", c.w, 3.5) + fill("M7 -33L27 -26L7 -18Z", c.r) + ball(c, -9, -12, 9) + fill("M-19 2H19L15 30H-15Z", c.i) + fill("M-18.3 7H18.3L17.3 14H-17.3Z", c.r) + box(-28, -3, 56, 7, 3.5, c.i)],
  "made-the-cut": ["g", (c) => line("M-33 -6H33", c.o, 3, ' stroke-dasharray="5 6"') + line("M-11 15L13 -28", c.s, 7) + line("M11 15L-13 -28", c.w, 7) + disc(-16, 23, 8, "none", ` stroke="${c.p}" stroke-width="5.5"`) + disc(16, 23, 8, "none", ` stroke="${c.p}" stroke-width="5.5"`) + disc(0, -4, 2.6, c.i)],
  "pro-am": ["y", (c) => line("M-31 -6q-3 -8 6 -12M31 -6q3 -8 -6 -12", c.i, 4) + fill("M-33 -9H-2V-2C-2 16 -30 16 -31 1Z", c.i) + fill("M33 -9H2V-2C2 16 30 16 31 1Z", c.i) + line("M-5 -7H5", c.i, 5) + line("M-25 -2l-2 6M-18 -3l-3 9M10 -2l-2 6M17 -3l-3 9", c.w, 2.6) + star(21, -23, 10, c.w, 4, 0.3)],
  "still-breathing": ["r", (c) => line("M-34 4H-20L-12 -20L0 24L8 -6L12 4H18", c.w, 5) + ball(c, 24, 4, 10)],
  "road-trip": ["y", (c) => box(-34, 27, 68, 5, 2.5, c.n) + line("M-19 -20L-22 6M14 -20L21 2", c.i, 3) + box(-26, -25, 46, 6, 3, c.w) + fill("M-29 2H-8V10H8L12 0H24Q31 4 31 18H-29Z", c.r) + box(-20, -6, 6, 12, 3, c.i) + disc(-17, 20, 8.5, c.i) + disc(18, 20, 8.5, c.i) + disc(-17, 20, 3.2, c.w) + disc(18, 20, 3.2, c.w)],
  "full-week": ["p", (c) => box(-27, -22, 54, 50, 5, c.w) + fill("M-27 -9V-17a5 5 0 0 1 5 -5H22a5 5 0 0 1 5 5V-9Z", c.r) + line("M-13 -28v10M13 -28v10", c.i, 4) + [-16.5, -5.5, 5.5, 16.5].map((x) => disc(x, 2, 4.4, c.n)).join("") + [-11, 0, 11].map((x) => disc(x, 15, 4.4, c.n)).join("")],
  regular: ["n", (c) => turn(-6, box(-31, -21, 62, 44, 6, c.r) + box(-27, -9, 54, 25, 2, c.w) + line("M-16 -15.5H16", c.w, 3.5) + line("M-20 7c4 -14 8 -12 6 -2s5 4 8 -2s5 -6 5 0s6 5 9 -1s4 -3 5 1s4 1 7 -1", c.i, 3))],
  heater: ["k", (c) => fill("M3 -35C5 -19 26 -13 26 8A26 26 0 0 1 -26 8C-26 -5 -17 -10 -15 -23C-8 -19 -5 -13 -5 -8C1 -14 4 -25 3 -35Z", c.o) + fill("M1 -14C3 -5 16 -1 16 11A16 16 0 0 1 -16 11C-16 2 -9 -1 -8 -7C-5 -5 -4 -3 -3 0C0 -3 2 -8 1 -14Z", c.r) + ball(c, 0, 14, 11)],
  "snake-charmer": ["g", (c) => line("M-20 27H20", c.f, 11) + line("M-13 16H14", c.n, 11) + line("M9 7C-18 6 -4 -4 -1 -12", c.f, 10) + fill("M0 -33C15 -33 17 -15 6 -6C3 -3 -3 -3 -6 -6C-17 -15 -15 -33 0 -33Z", c.f) + disc(-5, -22, 3, c.i) + disc(5, -22, 3, c.i) + line("M0 -13V-6M0 -6l-4 5M0 -6l4 5", c.r, 2.6) + line("M-14 27h1M-3 27h1M8 27h1M19 27h1", c.n, 5)],
  ninth: ["d", (c) => oval(-14, 29, 15, 4, c.i) + line("M-15 28V-32", c.w, 4) + fill("M-13 -33C0 -39 8 -25 30 -31V1C10 7 0 -7 -13 -1Z", c.r) + disc(8, -20, 6, "none", ` stroke="${c.w}" stroke-width="4.6"`) + line("M14 -19C14 -12 11 -8 6 -7", c.w, 4.6) + ball(c, 12, 24, 8)],
  "high-five": ["r", (c) => line("M-12 -4V-19M-3.5 -6V-25M5 -5V-23M13 -2V-15", c.w, 7.6) + line("M-14 10L-23 0", c.w, 7.6) + fill("M-16 -6H17V12C17 23 11 26 0 26S-16 20 -16 10Z", c.w) + box(-13, 20, 28, 10, 3, c.g) + line("M-1 3q7 4 13 1M-2 10q7 4 12 1", c.s, 2.4) + line("M-27 -17l-5 -3M-20 -27l-4 -5M22 -24l5 -5M27 -13l6 -2", c.o, 3.6)],
  "scratch-that": ["g", (c) => oval(0, 0, 21, 31, c.w) + oval(0, 0, 9.5, 19, c.g) + line("M-29 15L26 -24L-24 23L30 -12", c.r, 6)],
  "name-dropper": ["r", (c) => line("M-27 -24v12M-17 -30v10M26 -4v12", c.p, 3.5) + turn(38, fill("M-8 -4H8L5 31H-5Z", c.i) + box(-3, 5, 6, 8, 3, c.o) + disc(0, -14, 14, c.w) + line("M-12 -19H12M-13 -11H13M-6 -26V-3M6 -26V-3", c.s, 2.2) + box(-12, -5, 24, 7, 3, c.o), 2, 4)],
  "highlight-reel": ["d", (c) => box(-32, -24, 64, 48, 4, c.w) + [-25, -12.5, 0, 12.5, 25].map((x) => box(x - 3.5, -21, 7, 6, 1.5, c.i) + box(x - 3.5, 15, 7, 6, 1.5, c.i)).join("") + box(-29, -12, 58, 24, 2, c.n) + fill("M-7 -10L12 0L-7 10Z", c.w)],
  "well-traveled": ["n", (c) => line("M-10 -18v-6a4 4 0 0 1 4 -4H6a4 4 0 0 1 4 4v6", c.i, 5) + box(-31, -18, 62, 45, 7, c.b) + box(-31, -18, 62, 45, 7, "none", ` stroke="${c.o}" stroke-width="4"`) + turn(-12, fill("M-9 -9L10 0L-9 9Z", c.r), -14, -1) + ball(c, 13, -4, 9) + turn(8, box(-10, -5, 20, 10, 2, c.y), 9, 15) + disc(-15, 15, 6, c.p)],
  "season-ticket": ["g", (c) => turn(-18, fill("M-34 -19H34V-7a7 7 0 0 0 0 14V19H-34V7a7 7 0 0 0 0 -14Z", c.o) + line("M14 -14V16", c.b, 3, ' stroke-dasharray="3.5 6"') + line("M-16 13V-13", c.i, 3) + fill("M-15 -14L3 -7L-15 0Z", c.r) + star(23.5, 0, 5.5, c.b))],
  creature: ["f", (c) => disc(-16, -19, 7.5, c.b) + disc(16, -19, 7.5, c.b) + disc(-16, -19, 3.5, c.p) + disc(16, -19, 3.5, c.p) + oval(0, 23, 32, 9, c.i) + fill("M-20 22V-4C-20 -36 20 -36 20 -4V22Z", c.b) + oval(0, 6, 13, 10, c.a) + disc(-8, -11, 4, c.i) + disc(8, -11, 4, c.i) + disc(-7, -12.3, 1.3, c.w) + disc(9, -12.3, 1.3, c.w) + oval(0, 0, 4.6, 3.2, c.i) + box(-5, 8, 10, 9, 1.5, c.w) + line("M0 9v7", c.s, 1.6) + fill("M-33 21H33C31 31 -31 31 -33 21Z", c.n)],
  "ice-veins": ["d", (c) => fill("M0 -33L29 -17V16L0 33L-29 16V-17Z", c.y) + fill("M0 -33L29 -17L0 -1L-29 -17Z", c.w) + fill("M0 -1L29 -17V16L0 33Z", c.n, ' opacity=".35"') + line("M-22 -9V6M-14 -4V2M14 -19L2 -26", c.w, 3.2) + ball(c, 0, 13, 13)],
  "major-champion": ["r", (c) => line("M-17 -20H-28C-28 -5 -20 0 -13 1M17 -20H28C28 -5 20 0 13 1", c.o, 5) + fill("M-19 -28H19C19 -3 12 8 0 8S-19 -3 -19 -28Z", c.o) + box(-3.5, 6, 7, 12, 1, c.b) + box(-14, 17, 28, 6, 2, c.o) + box(-18, 22, 36, 8, 2, c.i) + star(0, -11, 10, c.w)],
  "day-job": ["g", (c) => fill("M0 -20L-22 -32L-29 -18L-9 -2ZM0 -20L22 -32L29 -18L9 -2Z", c.w) + fill("M-7 -22H7L5 -11H-5Z", c.k) + fill("M-5 -11H5L12 20L0 33L-12 20Z", c.r) + line("M-5 1L8 -5M-8 12L11 3M-9 22L12 13", c.p, 3.4)],
  fixture: ["g", (c) => line("M-20 24v7M20 24v7", c.b, 5) + fill("M-21 8V-16a14 14 0 0 1 14 -14H7a14 14 0 0 1 14 14V8Z", c.q) + box(-17, 2, 34, 15, 4, c.p) + box(-31, -6, 14, 32, 7, c.p) + box(17, -6, 14, 32, 7, c.p) + box(-20, 14, 40, 12, 3, c.q) + ball(c, 0, -6, 9)],
  everybody: ["r", (c) => disc(-19, -2, 8, c.p) + fill("M-33 24C-33 6 -5 6 -5 24Z", c.p) + disc(19, -2, 8, c.p) + fill("M33 24C33 6 5 6 5 24Z", c.p) + disc(0, -2, 10.5, c.w) + fill("M-18 29C-18 6 18 6 18 29Z", c.w) + star(0, -24, 10, c.o)],
  "nine-for-nine": ["g", (c) => [-20, 0, 20].map((y) => [-20, 0, 20].map((x) => disc(x, y, 9.4, c.i) + disc(x, y - 0.6, 7.4, c.w)).join("")).join("")],
  unkillable: ["k", (c) => box(-13, 8, 26, 22, 5, c.w) + disc(0, -6, 25, c.w) + [[-6, -25], [6, -25], [-15, -19], [15, -19], [0, -18], [-21, -9], [21, -9]].map(([x, y]) => disc(x, y, 2.3, c.s)).join("") + oval(-9.5, -4, 6.5, 7.5, c.i) + oval(9.5, -4, 6.5, 7.5, c.i) + fill("M0 5L4 12H-4Z", c.i) + line("M-5 20v9M0 20v9M5 20v9", c.i, 2.4) + disc(-9.5, -4, 2.2, c.r) + disc(9.5, -4, 2.2, c.r)],
  "green-jacket": ["p", (c) => turn(0, `<g transform="scale(.86)">${fill("M-12 -28L-26 -21Q-32 -17 -33 -5L-36 22H-25L-22 2V33H22V2L25 22H36L33 -5Q32 -17 26 -21L12 -28L0 8Z", c.n)}${fill("M-12 -28Q0 -21 12 -28L0 10Z", c.w)}${fill("M-3.5 -22H3.5L5 -6L0 5L-5 -6Z", c.r)}${[-1, 1].map((s) => fill(`M${12 * s} -29L${20 * s} -13L${14 * s} -10L${17 * s} -5L0 13L${6 * s} -10Z`, c.g)).join("")}${disc(0, 19, 2.8, c.o)}${disc(0, 27, 2.8, c.o)}${star(13, 4, 5, c.o)}</g>`)],
  lifer: ["d", (c) => disc(-21, -21, 8.5, "none", ` stroke="${c.o}" stroke-width="6"`) + line("M-6 -6L2 2", c.s, 4) + turn(45, box(-7, -4.5, 14, 9, 4.5, "none", ` stroke="${c.s}" stroke-width="3.4"`), -9.5, -9.5) + ball(c, 12, 12, 20)],
};

const PETALS = Array.from({ length: 12 }, (_, i) => [60 + 45 * Math.cos(i * Math.PI / 6), 60 + 45 * Math.sin(i * Math.PI / 6)].map((v) => +v.toFixed(1)));
const field = (color, shine) => disc(60, 60, 41, color) + (shine ? fill("M31 31A41 41 0 0 1 89 89Z", "#fff", ' opacity=".09"') : "");
const edge = (on) => (on ? "" : ` stroke="${MID}" stroke-width="2.5"`);

const FRAMES = {
  easy: (c, on, inner) => (on ? disc(60, 63, 53, c.s) + disc(60, 60, 53, c.w) + disc(60, 60, 46, "none", ` stroke="${c.f}" stroke-width="3"`) : disc(60, 60, 52, RIM, edge(on))) + inner,
  hard(c, on, inner) {
    const petals = (dy, color) => PETALS.map(([x, y]) => disc(x, y + dy, 13, color)).join("") + disc(60, 60 + dy, 48, color);
    return (on ? petals(2.5, c.q) + petals(-1, c.p) + disc(60, 60, 45.5, c.w) : PETALS.map(([x, y]) => disc(x, y, 13, RIM, edge(on))).join("") + disc(60, 60, 50, RIM)) + inner;
  },
  rare(c, on, inner) {
    const tails = fill("M40 84L19 130L35 127L46 140L66 96Z", on ? c.r : DARK, edge(on)) + fill("M80 84L101 130L85 127L74 140L54 96Z", on ? c.k : DARK, edge(on));
    const burst = (dy, color, more = "") => `<g transform="translate(0 ${dy})"${more}>${star(60, 60, 60, color, 18, 0.86)}</g>`;
    return `<g transform="translate(9 .5) scale(.85)">${tails}${on ? burst(3.5, c.b) + burst(0, c.o) + disc(60, 60, 46, c.b) + disc(60, 60, 44.5, c.w) : burst(0, RIM, edge(on))}${inner}</g>`;
  },
};

/** One medal as an <svg>, square. It brings its own colors, so it sits on any background. */
export function draw(id, tier, earned) {
  const [name, art] = EMBLEMS[id], { c, ground } = earned ? { c: COLOR, ground: COLOR[name] } : lockedOn(name);
  return `<svg class="medal is-${tier}${earned ? "" : " is-locked"}" viewBox="0 0 120 120" aria-hidden="true" focusable="false">${FRAMES[tier](c, earned, `${field(ground, earned)}<g transform="translate(60 60)">${art(c)}</g>`)}</svg>`;
}
