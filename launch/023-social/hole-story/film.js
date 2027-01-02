// The edit: what the hole says, where each ball goes, and the light over one day. Every frame is a pure function of time.
import { makeWorld, R, TOP, BALL, CX, CY } from "./world.js";

const LENGTH = 24, FPS = 30;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
const seg = (t, a, b) => clamp((t - a) / (b - a)), ease = (k) => k * k * (3 - 2 * k);

// ---- what the hole says: [from, to, words] ----
const LINES = [
  [0, 2.0, "It’s hard being a golf hole."],
  [2.5, 3.75, "So close."],
  [4.5, 5.7, "Less close."],
  [7.35, 8.55, "Oh, come on."],
  [9.75, 11.35, "Don’t look at me."],
  [12.3, 14.0, "Maybe tomorrow."],
  [17.0, 18.2, "There you are."],
  [18.35, 19.75, "Eight more of us are waiting."],
];

// ---- the balls: each has a time window and a path ----
const ground = TOP + BALL, AWAY = [0, 0, -900];
const LIP = { r: 3.95, v: 25, turn: 1.22 * 2 * Math.PI, a0: 2.2 };
LIP.arc = LIP.r * LIP.turn / LIP.v;
const HANG = { a: 0.35, r: R + 0.12, stop: 15.35, drop: 16.55 };
const BALLS = [
  { from: 2.05, to: 2.95, at: (t) => { const s = (t - 2.45) * 33; return [s, -3.3 + s * .12, ground]; } },
  { from: 3.95, to: 5.0, at: (t) => { const k = seg(t, 4.0, 4.85); return [mix(-62, 62, k), 18 - 10 * k, 92 + 20 * Math.sin(k * Math.PI)]; } },
  { from: 5.85, to: 8.2, at: (t) => {
    const s = t - 6.3, a = s < 0 ? LIP.a0 : LIP.a0 + LIP.turn * Math.min(1, s / LIP.arc), past = s < 0 ? s : Math.max(0, s - LIP.arc);
    const dip = ease(clamp(s / .25)) * ease(clamp((LIP.arc - s) / .2)), x = LIP.r * Math.cos(a), y = LIP.r * Math.sin(a), run = past * LIP.v * (s > 0 ? 1.1 : 1);
    return [x - Math.sin(a) * run, y + Math.cos(a) * run, ground - dip * (.56 + .05 * Math.sin(s * 22))];
  } },
  { from: 14.3, to: 99, at: (t) => {
    const c = Math.cos(HANG.a), s = Math.sin(HANG.a), k = seg(t, 14.35, HANG.stop);
    if (t < HANG.drop) { // rolls up slower and slower, stops on the edge, leans, thinks about it
      const lean = .10 * Math.sin((t - HANG.stop) * 7) * seg(t, HANG.stop, HANG.stop + .2) * Math.exp(-(t - HANG.stop) * 1.4), go = ease(seg(t, HANG.drop - .28, HANG.drop));
      const r = HANG.r + 11 * (1 - k) ** 2.2 + lean - go * .75;
      return [r * c, r * s, ground - go * .10];
    }
    const u = t - HANG.drop, rest = 4.98, fall = .30, z0 = ground - .10, hop = [[fall, .17, 1.15], [fall + .17, .12, .5], [fall + .29, .08, .18]];
    let z = u < fall ? mix(z0, rest, (u / fall) ** 2) : rest;
    for (const [a, d, h] of hop) if (u > a && u < a + d) z = rest + h * 4 * ((u - a) / d) * (1 - (u - a) / d);
    const r0 = HANG.r - .75, r = r0 * Math.exp(-u * 4.5) * Math.cos(u * 13);
    return [r * c, r * s, z];
  } },
];
const ballAt = (t) => BALLS.find((b) => t >= b.from && t < b.to)?.at(t) ?? AWAY;

// Spin: each ball rolls without slipping, so its turn is the sum of its path. Stepped once at load.
const STEP = 1 / 240, spins = [];
{
  let m = [1, 0, 0, 0, 1, 0, 0, 0, 1], last = AWAY;
  for (let i = 0; i <= LENGTH / STEP; i++) {
    const p = ballAt(i * STEP), dx = p[0] - last[0], dy = p[1] - last[1], d = Math.hypot(dx, dy);
    if (d > 1e-6 && d < 4) { // m holds world-to-ball, so the inverse turn goes on the right
      const a = -d / BALL, x = -dy / d, y = dx / d, c = Math.cos(a), s = Math.sin(a), k = 1 - c;
      const r = [c + x * x * k, x * y * k, -y * s, x * y * k, c + y * y * k, x * s, y * s, -x * s, c]; // columns
      m = [0, 1, 2].flatMap((j) => [0, 1, 2].map((i2) => m[i2] * r[j * 3] + m[3 + i2] * r[j * 3 + 1] + m[6 + i2] * r[j * 3 + 2]));
    }
    spins.push(m); last = p;
  }
}

// ---- one day of light: [time, zenith, haze, sun color, sun strength, ambient, stars, sun height (deg), sun compass (deg)] ----
const DAY = [
  [0, [.10, .34, .78], [.62, .80, .95], [1, .93, .78], 1.5, 1.25, 0, 64, 205],
  [8.4, [.11, .34, .76], [.66, .80, .93], [1, .92, .76], 1.5, 1.22, 0, 57, 236],
  [11.3, [.15, .32, .66], [.86, .76, .68], [1, .76, .48], 1.4, 1.05, 0, 48, 252],
  [12.0, [.20, .18, .42], [1.0, .46, .24], [1, .45, .2], .9, .72, 0, 25, 268],
  [12.5, [.035, .05, .15], [.13, .12, .26], [1, .4, .2], 0, .50, .8, 12, 270],
  [13.7, [.018, .03, .10], [.06, .08, .20], [.6, .7, 1], 0, .46, 1, 12, 270],
  [14.4, [.16, .22, .48], [.98, .58, .46], [1, .6, .4], .3, .68, .1, 30, 236],
  [15.3, [.14, .36, .74], [.90, .78, .68], [1, .84, .62], 1.2, 1.1, 0, 52, 222],
  [24, [.12, .36, .78], [.78, .84, .90], [1, .9, .72], 1.5, 1.2, 0, 62, 212],
];
function light(t) {
  const i = Math.max(0, DAY.findIndex((d, n) => n === DAY.length - 1 || t < DAY[n + 1][0])), a = DAY[i], b = DAY[Math.min(i + 1, DAY.length - 1)];
  const k = ease(seg(t, a[0], b[0] === a[0] ? a[0] + 1 : b[0])), m = a.map((v, n) => Array.isArray(v) ? v.map((x, j) => mix(x, b[n][j], k)) : mix(v, b[n], k));
  const el = m[7] * Math.PI / 180, az = m[8] * Math.PI / 180;
  return { uZen: m[1], uHaze: m[2], uSunC: m[3], uSunI: m[4], uAmb: m[5], uStars: m[6], uSun: [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)] };
}

// ---- the four golfers arrive one by one, stare, glance at each other, and leave together ----
const ARRIVE = [8.65, 8.95, 9.2, 9.4], LEAVE = 11.45;
const back = (k) => k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;
const lean = (t) => ARRIVE.map((a, i) => back(seg(t, a, a + .42)) * (1 - ease(seg(t, LEAVE + i * .05, LEAVE + .38 + i * .05))));
const blink = (t) => Math.max(...[9.95, 10.95, 11.12].map((b) => 1 - clamp(Math.abs(t - b) / .07)));
const gaze = (t) => { const k = ease(seg(t, 10.25, 10.33)) * (1 - ease(seg(t, 10.72, 10.8))); return [.95 * k, -.25 * (1 - k)]; };

function scene(t) {
  const ball = ballAt(t), l = lean(t), cover = ease(seg(t, HANG.drop + .28, HANG.drop + .7));
  const rush = 9 * ease(seg(t, 11.5, 12.6)) * .16 + 9 * ease(seg(t, 13.6, 15)) * .16;
  return { ...light(t), uTime: t, uWind: 1, uCloud: t * .035 + rush, uStarTurn: (t - 12) * .55,
    uMoon: [mix(-.62, .6, seg(t, 12.1, 14.2)), .30 - .55 * (seg(t, 12.1, 14.2) - .5) ** 2 - .08, ease(seg(t, 12.2, 12.6)) * (1 - ease(seg(t, 13.9, 14.3)))],
    uPole: seg(t, 1.0, 1.75), uHeads: Math.max(...l) > 0 ? clamp(l.reduce((a, b) => a + b) / 4) : 0, uLean: l, uBlink: blink(t), uGaze: gaze(t),
    uBall: ball, uSpin: spins[Math.min(spins.length - 1, Math.round(t / STEP))], uCover: cover, uCorona: cover * (1 + .06 * Math.sin(t * 1.9)) };
}

const c = document.getElementById("v").getContext("2d"), world = makeWorld();
const layer = () => { const k = Object.assign(document.createElement("canvas"), { width: 1080, height: 1920 }); return k.getContext("2d"); };
const acc = layer(), glow = layer();
await Promise.all(['150px "League Gothic"', '600 50px "Libre Franklin"', '800 50px "Libre Franklin"'].map((f) => document.fonts.load(f)));

function say(words, y, font, color, alpha, shade = .55) {
  c.save(); c.globalAlpha = alpha; c.font = font; c.fillStyle = color; c.textAlign = "center"; c.textBaseline = "alphabetic";
  c.shadowColor = `rgba(0,0,0,${shade})`; c.shadowBlur = 22; c.fillText(words, CX, y); c.restore();
}

/** Passes for each frame: 4 smooth the edges, 12 also blur what moves fast. */
const passes = (t) => { const a = ballAt(t), b = ballAt(t + .5 / FPS), v = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / Math.min(a[2], 60); return v > .008 && a[2] > 0 || t > 1 && t < 1.8 ? 12 : 4; };
const halton = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

window.DURATION = LENGTH;
window.renderAt = (t) => {
  const n = passes(t);
  for (let i = 0; i < n; i++) {
    world.draw({ ...scene(t + i / n * .5 / FPS), uJit: [halton(i + 1, 2) - .5, halton(i + 1, 3) - .5] });
    acc.globalAlpha = 1 / (i + 1); acc.drawImage(world.canvas, 0, 0);
  }
  c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; c.drawImage(acc.canvas, 0, 0);
  // bloom: the bright part, blurred, added back
  const cover = seg(t, HANG.drop + .28, HANG.drop + .7);
  for (const [blur, a] of [[14, .22 + .25 * cover], [60, .16 + .5 * cover]]) {
    glow.globalCompositeOperation = "copy"; glow.filter = `brightness(1.15) contrast(1.9) blur(${blur}px)`; glow.drawImage(acc.canvas, 0, 0);
    c.globalCompositeOperation = "screen"; c.globalAlpha = a; c.drawImage(glow.canvas, 0, 0);
  }
  c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
  for (const [a, b, words] of LINES) { const k = (a === 0 ? 1 : seg(t, a, a + .12)) * (1 - seg(t, b - .15, b)); if (k > 0) say(words, 1290, '600 62px "Libre Franklin"', "#fff", k); }
  const k = (d) => ease(seg(t, 19.95 + d, 20.3 + d));
  say("Nine Greens", CY + 50, '168px "League Gothic"', "#fff", k(0), 0);
  say("A daily putting game I made.", 1258, '600 54px "Libre Franklin"', "#fff", k(.45));
  say("Free. No download.", 1326, '600 44px "Libre Franklin"', "#cfd6cf", k(.45));
  say("doglegdata.com/nine-greens", 1404, '800 46px "Libre Franklin"', "#f6b3c6", k(.9));
};
window.READY = true;
