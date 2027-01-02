// The edit: the testimony, the four shots, and the putt. Every frame is a pure function of time.
import { makeWorld, R, BALL } from "./world.js";

const FPS = 30, T = { stake: 2.9, putt: 5.6, after: 10.1, wide: 12.9, black: 15.6, end: 20 };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, mix3 = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
const ease = (k) => k * k * (3 - 2 * k), seg = (t, a, b) => clamp((t - a) / (b - a));

// ---- sworn testimony: [question at, answer at, both gone at, question, answer] ----
const QA = [
  [0, 1.05, 2.8, "How long was the putt?", "Four feet. Straight."],
  [3.0, 3.95, 5.5, "What was riding on it?", "Five dollars."],
  [10.3, 11.25, 12.8, "What did you say when it missed?", "I said it was good."],
  [13.0, 14.35, 15.6, "Did anyone else say it was good?", "No."],
];

// ---- the putt, in slow motion. It comes at the camera, catches the right edge, goes around the back and leaves the way it came ----
const LIP = { r: 3.75, turn: 3.62 }, START = [3.75, 118], V1 = 22, V0 = 80; // cm and cm a second, as the film shows them
const ROLL = 2 * (START[1]) / (V0 + V1), ARC = LIP.r * LIP.turn / 16, OUT = 1.35, LEAVE = 20;
function putt(t) {
  const s = t - T.putt;
  if (s <= 0) return [...START, BALL];
  if (s < ROLL) return [START[0], START[1] - V0 * s + (V0 - V1) * s * s / (2 * ROLL), BALL];
  const u = s - ROLL, a = -LIP.turn * Math.min(1, u / ARC), c = Math.cos(a), n = Math.sin(a);
  const dip = (BALL - Math.sqrt(BALL ** 2 - (R - LIP.r) ** 2)) * ease(clamp(u / .1)) * ease(clamp((ARC - u) / .1)) * (1 + .12 * Math.sin(u * 40));
  const k = clamp((u - ARC) / OUT), run = LEAVE * OUT * (k - k * k / 2);
  return [LIP.r * c + n * run, LIP.r * n - c * run, BALL - dip];
}
const REST = putt(T.after), STEP = 1 / 240, spins = [];
{ // it rolls without slipping, so its turn is the sum of its path
  let m = [1, 0, 0, 0, 1, 0, 0, 0, 1], last = putt(0);
  for (let i = 0; i <= T.end / STEP; i++) {
    const p = putt(i * STEP), dx = p[0] - last[0], dy = p[1] - last[1], d = Math.hypot(dx, dy);
    if (d > 1e-7) {
      const a = -d / BALL, x = -dy / d, y = dx / d, c = Math.cos(a), s = Math.sin(a), k = 1 - c;
      const r = [c + x * x * k, x * y * k, -y * s, x * y * k, c + y * y * k, x * s, y * s, -x * s, c];
      m = [0, 1, 2].flatMap((j) => [0, 1, 2].map((n) => m[n] * r[j * 3] + m[3 + n] * r[j * 3 + 1] + m[6 + n] * r[j * 3 + 2]));
    }
    spins.push(m); last = p;
  }
}

// ---- four shots, one slow move each ----
const base = { light: [-.86, .34, .40], pool: 95, poolAt: [0, 50], key: 1 };
const SHOTS = [
  { from: 0, at: (t) => { const k = t / T.stake, eye = mix3([14, 165, 15.5], [12, 157, 14.3], k); return { eye, look: [2.2, 60, -9], focal: 1800, focus: eye[1] - 118, aperture: .42, poolAt: [0, 70], pool: 110 }; } },
  { from: T.stake, at: (t) => { const k = seg(t, T.stake, T.putt); return { eye: [mix(-15, -11, k), -30, 9], look: [1, 14, -4.5], focal: 1650, focus: 33, aperture: .5, poolAt: [0, 30] }; } },
  { from: T.putt, at: (t) => { const k = ease(seg(t, T.putt, T.after - .4)), b = putt(t), eye = mix3([-3, -50, 19], [-4, -45, 21], k); return { eye, look: [.5, 9, 2.6], focal: 1900, focus: Math.hypot(...eye.map((v, i) => v - b[i])) * .98, aperture: .45, poolAt: [0, 25] }; } },
  { from: T.after, at: (t) => { const k = seg(t, T.after, T.wide); return { eye: [REST[0] - 21 + 3 * k, REST[1] + 17, 5.2], look: [REST[0] + 6, REST[1] - 12, -1.5], focal: 1900, focus: 26, aperture: .5, poolAt: [0, 10], light: [-.55, -.70, .36] }; } },
  { from: T.wide, at: (t) => { const k = seg(t, T.wide, T.black); return { eye: [-40, -250 - 26 * k, 95 + 7 * k], look: [0, 30, 30], focal: 1700, focus: 270, aperture: .5, pool: 62, poolAt: [0, 8] }; } },
];
const shotAt = (t) => (u) => ({ ...base, ...SHOTS.findLast((s) => t >= s.from).at(u), ball: putt(u), spin: spins[Math.min(spins.length - 1, Math.round(u / STEP))] });

const c = document.getElementById("v").getContext("2d"), world = makeWorld();
await Promise.all([400, 600].map((w) => document.fonts.load(`${w} 50px "Libre Franklin"`)));
function say(words, x, y, size, weight, color, alpha = 1) {
  if (alpha <= 0) return;
  c.save(); c.globalAlpha = alpha; c.font = `${weight} ${size}px "Libre Franklin"`; c.fillStyle = color; c.shadowColor = "rgba(0,0,0,.8)"; c.shadowBlur = 18; c.fillText(words, x, y); c.restore();
}

window.DURATION = T.end;
window.renderAt = (t) => {
  if (t < T.black) {
    const moving = t >= T.putt && t < T.after;
    world.frame(shotAt(t), t, moving ? 32 : 24, moving ? .5 / FPS : 0);
    c.drawImage(world.canvas, 0, 0);
    if (t < T.stake) say("Sworn testimony. Re: the putt on 18.", 90, 300, 36, 400, "#d9c9c4");
    for (const [q, a, out, ask, answer] of QA) if (t < out) {
      if (t >= q) { say("Q.", 90, 1330, 54, 400, "#d9c9c4"); say(ask, 160, 1330, 54, 400, "#f1e6e1"); }
      if (t >= a) { say("A.", 90, 1420, 54, 600, "#fff"); say(answer, 160, 1420, 54, 600, "#fff"); }
      if (t >= q) break;
    }
    return;
  }
  c.fillStyle = "#000"; c.fillRect(0, 0, 1080, 1920);
  const s = t - T.black;
  if (s > .5) say("I made a putting game.", 90, 820, 72, 600, "#fff");
  if (s > 1.5) say("Some of you need it.", 90, 912, 72, 600, "#fff");
  if (s > 2.5) { say("Nine Greens. New every day. Free, no download.", 90, 1040, 38, 400, "#d9c9c4"); say("doglegdata.com/nine-greens", 90, 1108, 50, 600, "#f1e6e1"); }
};
window.READY = true;
