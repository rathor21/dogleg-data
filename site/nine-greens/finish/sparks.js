// The fireworks: when each shell goes off, where, in which color, and how a spark flies. finish/sky.js draws them over the 3D green.
// The light version at the end of this file draws them on a canvas of its own: over the 2D green, and behind the words of a result.
export const SHOW_MS = 2900;
export const RISE = 0.38; // seconds a shell climbs before it goes off
export const LIFE = 1.35; // seconds the longest spark burns
const DRAG = 2.6, FALL = 0.46; // how soon a spark slows down, and how far it falls, for a shell of size 1

// When, s. Across, -1 to 1 of half the picture. Up, 0 to 1 of the sky. Size, of the shorter side of the picture. And the color, by its place in palette().
// No more than three go off in any one second, the limit for flashes that are safe for everyone.
export const SHELLS = [
  { t: 0.42, x: -0.08, y: 0.60, size: 0.40, color: 0, core: 1 },
  { t: 0.80, x: 0.54, y: 0.64, size: 0.31, color: 2, core: 1 },
  { t: 1.18, x: -0.60, y: 0.66, size: 0.33, color: 3, core: 1 },
  { t: 1.54, x: 0.12, y: 0.70, size: 0.44, color: 0, core: 3 },
];

const SITE = ["#fbfbf6", "#f6b3c6", "#c8141e", "#f3e7cd", "#9fd4ea"]; // tile white, azalea, the red of the answer, sand and water
const parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const bright = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b;

/** Four colors, shares of 1: the player's flag first, then the site's own that differ from it. A black flag burns silver, since black gives no light. */
export function palette(flag) {
  const mine = parts(flag), first = bright(mine) < 0.3 ? mine.map(() => 0.78) : mine;
  const far = (c) => Math.hypot(...c.map((v, i) => v - first[i])) > 0.12, [white, ...rest] = SITE.map(parts);
  return [first, white, ...rest.filter(far)].slice(0, 4);
}

/** How far a spark has come after `s` seconds, of its shell's size, and how far it has fallen. */
export const flown = (s) => (1 - Math.exp(-DRAG * s)) * 1.02;
export const fallen = (s) => FALL * (s - (1 - Math.exp(-DRAG * s)) / DRAG);
/** The same two for the GPU. */
export const FLIGHT = `
float flown(float s) { return (1. - exp(-${DRAG.toFixed(2)} * s)) * 1.02; }
float fallen(float s) { return ${FALL.toFixed(2)} * (s - (1. - exp(-${DRAG.toFixed(2)} * s)) / ${DRAG.toFixed(2)}); }
`;
/** How bright a shell is `s` seconds after it went off: a flash, then a glow that is gone when its sparks are. */
export const glow = (s) => (s < 0 || s > LIFE ? 0 : (0.75 * Math.exp(-9 * s) + 0.42 * Math.exp(-1.6 * s)) * (1 - (s / LIFE) ** 3));

// ---------------------------------------------------------------- the light version

const EACH = 44, INNER = 14; // sparks of a shell, and how many of them are its core
const TAIL = 0.13; // seconds of flight that a streak shows

/** Which way each spark flies and how fast. Made once: every shell is this one, turned. */
function scatter() {
  const way = new Float32Array(EACH * 2);
  for (let i = 0; i < EACH; i++) {
    const core = i < INNER, n = core ? INNER : EACH - INNER, a = (i + (core ? 0.5 : 0)) / n * 2 * Math.PI, fast = core ? 0.42 + 0.14 * (i % 2) : 0.80 + 0.22 * ((i * 7) % 5) / 4;
    way[2 * i] = Math.cos(a) * fast;
    way[2 * i + 1] = Math.sin(a) * fast;
  }
  return way;
}

/** Plays the show on a canvas laid into `box`, under its text when `under`. Returns what takes it away. No new objects while it runs. */
export function lightShow(box, flag, { under = false } = {}) {
  const canvas = document.createElement("canvas"), W = box.clientWidth, H = box.clientHeight, dpr = Math.min(2, devicePixelRatio || 1), way = scatter();
  const inks = palette(flag).map((c) => `rgb(${c.map((v) => Math.round(v * 255)).join(" ")})`), least = Math.min(W, H);
  canvas.className = under ? "sparks is-under" : "sparks";
  canvas.ariaHidden = "true";
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  box.append(canvas);
  const c = canvas.getContext("2d");
  c.scale(dpr, dpr);
  c.lineCap = "round";
  let frame = 0, began = null;

  function sparks(from, to, s, x, y, size, ink, wide, alpha) {
    const back = Math.max(0, s - TAIL * (1 + s)), far = flown(s) * size, near = flown(back) * size, down = fallen(s) * size, up = fallen(back) * size;
    c.beginPath();
    for (let i = from; i < to; i++) {
      c.moveTo(x + way[2 * i] * near, y + way[2 * i + 1] * near + up);
      c.lineTo(x + way[2 * i] * far, y + way[2 * i + 1] * far + down);
    }
    c.strokeStyle = ink;
    c.lineWidth = wide;
    c.globalAlpha = alpha;
    c.stroke();
  }

  function draw(now) {
    began ??= now;
    const t = (now - began) / 1000;
    c.clearRect(0, 0, W, H);
    for (let k = 0; k < SHELLS.length; k++) {
      const { t: at, x: across, y: up, size: share, color, core } = SHELLS[k], s = t - at, x = W * (0.5 + across / 2), y = H * (0.92 - up * 0.84), size = least * share;
      if (s > -RISE && s < 0) {
        const p = 1 + s / RISE, high = 1 - (1 - p) ** 1.7, before = 1 - Math.min(1, 1.12 - p) ** 1.7;
        c.beginPath();
        c.moveTo(x, H + (y - H) * before);
        c.lineTo(x, H + (y - H) * high);
        c.strokeStyle = inks[1];
        c.lineWidth = 2;
        c.globalAlpha = 0.8 * p;
        c.stroke();
      }
      if (s < 0 || s > LIFE) continue;
      const left = (1 - (s / LIFE) ** 2.2) * (under ? 0.7 : 1), wide = Math.max(1.4, size / 48) * (0.6 + 0.4 * left);
      sparks(INNER, EACH, s, x, y, size, inks[color], wide, left);
      sparks(0, INNER, s, x, y, size, inks[core], wide, left * 0.9);
    }
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame);
    canvas.remove();
  };
}
