// Runs in the page for green3d.mjs: shows any putt of any file through the page's own scene.js and rolling.js, with a clock it moves by hand,
// and reads the pixels back. It knows createScene(), watch(), loadGame() and window.nineView, and nothing else of the view.
import { behindBall, canSee, onGround, project, STEEPER } from "./camera.js";
import { loadGame, loadJson } from "./course.js";
import * as G from "./greens.js";
import { watch } from "./rolling.js";
import { createScene } from "./scene.js";

const W = 358, H = 398, FRAME = 1000 / 60;
const realNow = performance.now.bind(performance), realRaf = requestAnimationFrame.bind(window), nap = (ms) => new Promise((done) => setTimeout(done, ms));
let T = null, queue = [];
const tick = (ms = FRAME) => { T += ms; const now = queue; queue = []; for (const fn of now) fn?.(T); };
function takeClock() {
  T = realNow();
  performance.now = () => T;
  window.requestAnimationFrame = (fn) => queue.push(fn);
  window.cancelAnimationFrame = (n) => { if (queue[n - 1]) queue[n - 1] = null; };
}

// What may draw: everything, or the ground alone on magenta, so a hole in it shows. The ground is the one thing drawn with an index.
let alone = false, pictures = 0;
const P = WebGL2RenderingContext.prototype, { clear, drawArrays, drawArraysInstanced } = P;
P.clear = function (bits) { pictures++; if (alone) { const was = this.getParameter(this.COLOR_CLEAR_VALUE); this.clearColor(1, 0, 1, 1); clear.call(this, bits | this.COLOR_BUFFER_BIT); this.clearColor(...was); } else clear.call(this, bits); };
// ?fault= puts one fault in what is drawn or read, to show that the look finds it.
const fault = new URLSearchParams(location.search).get("fault"), { drawElements } = P;
let drawn = 0;
P.drawElements = function (mode, count, ...a) {
  drawn++;
  if (fault === "blank" && drawn > 60) return;
  drawElements.call(this, mode, fault === "holes" ? Math.max(0, count - 900) : count, ...a);
  if (fault !== "fight" || pictures % 2) return;
  this.enable(this.SCISSOR_TEST); // every other picture, thin strips of another surface win
  for (let y = 20; y < 380; y += 12) { this.scissor(40, y, 90, 1); this.clearColor(0.1, 0.1, 0.1, 1); clear.call(this, this.COLOR_BUFFER_BIT); }
  this.disable(this.SCISSOR_TEST);
};
P.drawArrays = function (...a) { if (!alone) drawArrays.apply(this, a); };
P.drawArraysInstanced = function (...a) { if (!alone) drawArraysInstanced.apply(this, a); };

const view = document.getElementById("view"), scene = createScene(view, document.getElementById("tag")), paper = Object.assign(document.createElement("canvas"), { width: W, height: H }), ink = paper.getContext("2d", { willReadFrequently: true });
const deep = () => document.querySelector("#play canvas:not(#view)"), is3d = () => window.nineView?.view === "3d";
const pixels = () => { ink.drawImage(is3d() ? deep() : view, fault === "shift" ? 3 : 0, 0, W, H); if (fault === "dull" && is3d()) { ink.fillStyle = "rgb(110 190 90 / .6)"; ink.fillRect(0, 0, W, H); } return ink.getImageData(0, 0, W, H).data; };
const luma = (d) => { const out = new Uint8Array(W * H); for (let i = 0; i < out.length; i++) out[i] = (d[4 * i] * 77 + d[4 * i + 1] * 150 + d[4 * i + 2] * 29) >> 8; return out; };

let rows, putt = null, last = null;
const draw = (f) => { last = f; scene.draw(f); };
const again = () => scene.draw({ ...last, at: [...last.at] }); // the same picture, asked for once more

/** The holes of a file as { hole, ball, cup, mode }. */
async function open(file) {
  rows ??= new Map((await loadJson("famous")).putts.map((p) => [p.id, p]));
  const famous = file.replace(/^famous-/, ""), holes = file === "practice" ? (await loadGame("practice", {}, rows)).holes : famous !== file ? (await loadGame("famous", { famous }, rows)).holes : (await loadGame("regular", { regular: file, ninth: null }, rows)).holes;
  return holes.flatMap((hole, k) => Object.entries(hole.putts).map(([mode, { ball, hole: cup }]) => ({ hole, ball, cup, mode, name: `${file} ${k + 1} ${mode}` })));
}
const files = new Map();
const holesOf = async (file) => { if (!files.has(file)) files.set(file, await open(file)); return files.get(file); };

function show(p, more = {}) {
  putt = p;
  scene.show({ hole: p.hole, ball: p.ball, cup: p.cup, major: p.mode === "major", plain: false, tint: { flag: "#f6b3c6", ball: "#ffffff" }, unit: "cups", rules: rulesOf(p), toward: null, ...more });
  draw({ phase: "aim", at: p.ball, aim: null, peek: null, lesson: null, grid: false, beat: null });
}
/** What the round's rules say for this putt, under the newest row. */
const rulesOf = (p) => (G.gameRules ? G.gameRules(G.rulesFor("20991231"), p.mode) : { key: 1, stimp: p.mode === "major" ? 12 : 10, gimmeFt: p.mode === "major" ? 0 : 2, cup: 1 });

/** Shows a putt until the 3D view is on, then takes the clock. */
async function start(file, ms = 60000) {
  const { TINTS } = await import("./record.js");
  scene.resize();
  const [first] = await holesOf(file);
  first.tint = TINTS[0];
  show(first, { tint: TINTS[0] });
  let told = realNow();
  for (const end = realNow() + ms; realNow() < end && !is3d(); ) {
    if (realNow() - told > 2500) { told = realNow(); show({ ...first, ball: [...first.ball] }, { tint: TINTS[0] }); } // a view that took long to load waits for the next putt
    await new Promise(realRaf); draw({ phase: "aim", at: first.ball, aim: null, peek: null, lesson: null, grid: false, beat: null });
  }
  await nap(500);
  takeClock();
  return { view: window.nineView?.view, why: window.nineView?.why, level: window.nineView?.level };
}

// ---------------------------------------------------------------- what is looked for

/** Pixels where the ray must meet ground and there is none. The cup is a hole by right. */
function gaps(cam) {
  alone = true;
  again();
  const d = pixels();
  alone = false;
  again();
  const { hole, cup } = putt, lip = project(cam, ...cup, G.height(hole, ...cup) * STEEPER, 0.05), rim = lip ? Math.max(9, 0.3 * cam.k / lip[2]) : 0;
  let bad = 0, ground = 0, at = null;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = 4 * (y * W + x), magenta = d[i] > 200 && d[i + 1] < 60 && d[i + 2] > 200;
    if (!magenta) ground++;
    const a = (x + 0.5 - W / 2) / cam.k, b = (H * 0.52 - y - 0.5) / cam.k, v = [0, 1, 2].map((j) => cam.f[j] + cam.r[j] * a + cam.u[j] * b);
    if (!magenta || v[2] / Math.hypot(v[0], v[1]) > -0.08 || (lip && Math.hypot(x - lip[0], y - lip[1]) < rim)) continue;
    bad++;
    at ??= [x, y];
  }
  return { bad, at, ground: ground / (W * H) };
}

/**
 * Of three pictures 1 ms apart, the share of pixels that flash in the middle one, and the most that one block of the picture jumps in it.
 * The camera moves by a small part of a pixel between them, so moving grass changes a little and two surfaces that fight for a pixel change a lot.
 */
function flips(a, b, c) {
  const n = 40, across = Math.ceil(W / n), blocks = Array.from({ length: across * Math.ceil(H / n) }, () => [0, 0, 0, 0]);
  let flash = 0;
  for (let i = 0; i < a.length; i++) {
    const k = blocks[Math.floor(i / W / n) * across + Math.floor(i % W / n)];
    k[0] += a[i]; k[1] += b[i]; k[2] += c[i]; k[3]++;
    if (Math.abs(a[i] - c[i]) < 14 && Math.abs(b[i] - a[i]) > 36 && Math.abs(b[i] - c[i]) > 36) flash++;
  }
  return { share: flash / a.length, jump: Math.max(...blocks.map(([p, q, r, m]) => (Math.abs(q - p) + Math.abs(q - r) - Math.abs(p - r)) / 2 / m)) };
}
const spread = (v) => { let s = 0, q = 0; for (const x of v) { s += x; q += x * x; } return Math.sqrt(q / v.length - (s / v.length) ** 2); };

/** How far the eye is over the ground, and where the ball is on screen. */
function stand(at) {
  const cam = window.nineView.cam, { hole } = putt, over = cam.eye[2] - G.height(hole, cam.eye[0], cam.eye[1]) * STEEPER;
  const ball = project({ ...cam, W, H }, ...at, G.height(hole, ...at) * STEEPER + 0.02);
  return { over, ball: ball && ball[0] > -4 && ball[0] < W + 4 && ball[1] > -4 && ball[1] < H + 4, eye: [...cam.eye], f: [...cam.f], fine: [...cam.eye, ...cam.f, cam.k].every(Number.isFinite) };
}

/** The picture of now, with the pixels that flashed in red. */
function marked([a, b, c]) {
  const d = ink.getImageData(0, 0, W, H);
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - c[i]) < 14 && Math.abs(b[i] - a[i]) > 36 && Math.abs(b[i] - c[i]) > 36) d.data.set([255, 0, 0, 255], 4 * i);
  ink.putImageData(d, 0, 0);
  return paper.toDataURL();
}

/** The white blob nearest a spot on screen: its middle and its foot. */
function blob(d, [ex, ey], reach) {
  let n = 0, sx = 0, foot = 0;
  for (let y = Math.max(0, Math.round(ey - reach * 1.6)); y < Math.min(H, ey + reach); y++) for (let x = Math.max(0, Math.round(ex - reach)); x < Math.min(W, ex + reach); x++) {
    const i = 4 * (y * W + x), least = Math.min(d[i], d[i + 1], d[i + 2]);
    if (least < 178) continue;
    n++; sx += x + 0.5; foot = Math.max(foot, y + 1);
  }
  return n ? { n, x: sx / n, foot } : null;
}

/** One putt: the aiming view, then a roll that goes in or stays out. */
async function look(file, index, { holed = true, colors = true } = {}) {
  const p = (await holesOf(file))[index], { stimp, cup: wide } = rulesOf(p), faults = [], say = (what) => faults.push(what), tint = (await import("./record.js")).TINTS[0];
  show(p, { tint });
  for (let n = 0; n < 4; n++) tick();
  const flatCam = behindBall(p.hole, p.ball, p.cup, W, H), out = { name: p.name, faults };
  if (!is3d()) { say(`the view is 2D: ${window.nineView?.why}`); return out; }
  const { cam } = window.nineView, mine = { ...cam, W, H, ground: p.hole };
  // The same pixel for the same ground, in both views.
  let off = 0;
  for (let i = -4; i <= 4; i++) for (let j = 0; j <= 10; j++) {
    const x = p.ball[0] + flatCam.ux * j * flatCam.L / 9 + flatCam.uy * i * 0.6, y = p.ball[1] + flatCam.uy * j * flatCam.L / 9 - flatCam.ux * i * 0.6, a = onGround(flatCam, x, y), b = onGround(mine, x, y);
    if (a && b && a[0] > 0 && a[0] < W && a[1] > 0 && a[1] < H) off = Math.max(off, Math.hypot(a[0] - b[0], a[1] - b[1]));
  }
  if (off > 1) say(`a point on the ground is ${off.toFixed(1)} px from where 2D has it`);
  const still = pixels(), s = spread(luma(still));
  out.spread = s;
  if (s < 8) say(`a blank picture, spread ${s.toFixed(1)}`);
  // The ball itself, moved up the line: the drawing, not the numbers.
  let ballOff = 0;
  for (const t of [0, 0.25, 0.5]) {
    const at = [p.ball[0] + (p.cup[0] - p.ball[0]) * t, p.ball[1] + (p.cup[1] - p.ball[1]) * t];
    if (!canSee(flatCam, ...at)) continue;
    draw({ ...last, at });
    const e = onGround(flatCam, ...at), size = Math.max(4, 0.0213 * flatCam.k / e[2] * 2), b = blob(pixels(), [e[0], e[1] - size], size + 7);
    if (!b) say(`no ball at ${Math.round(100 * t)}% of the way`);
    else ballOff = Math.max(ballOff, Math.abs(b.x - e[0]), Math.max(0, Math.abs(b.foot - e[1]) - 2.5));
  }
  if (ballOff > 1.5) say(`the ball is drawn ${ballOff.toFixed(1)} px from its place`);
  draw({ ...last, at: p.ball });
  const g = gaps(cam);
  if (g.bad) say(`${g.bad} px of the ground are missing in the aiming view, first at ${g.at}`);
  if (g.ground < 0.35) say(`the ground covers ${Math.round(100 * g.ground)}% of the picture`);
  if (colors && p.mode !== "major") out.colors = bands(p, flatCam, still);
  // A still picture stays still.
  const a = luma(pixels());
  tick(); again();
  const b = luma(pixels());
  let moved = 0;
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 6) moved++;
  if (moved > 20) say(`${moved} px change with nothing moving`);

  const v = G.solve(p.hole, p.ball, p.cup, stimp, wide) ?? [flatCam.ux * 2, flatCam.uy * 2], c = Math.cos(holed ? 0 : 0.07), z = Math.sin(holed ? 0 : 0.07), f = holed ? 1 : 0.94;
  const r = G.roll(p.hole, p.ball, [(v[0] * c - v[1] * z) * f, (v[0] * z + v[1] * c) * f], p.cup, stimp, wide), path = r.path.map((q) => [q[1], q[2]]);
  let done = false, cuts = 0;
  const seen = { over: Infinity, share: 0, jump: 0, turn: 0, gone: 0 }, spy = { get glides() { return scene.glides; }, draw: (q) => { last = q ?? last; scene.draw(q); } };
  watch({ scene: spy, path, holed: r.holed, cup: p.cup, look: (way) => { cuts++; scene.show({ ...p, major: p.mode === "major", plain: false, tint, unit: "cups", rules: rulesOf(p), toward: way }); }, alive: () => !done, next: (fn) => requestAnimationFrame(fn), over: () => { done = true; } });
  const seconds = path.length * G.DT, marks = [0.12, 0.4, 0.7, 0.92].map((m) => m * seconds * 1000), began = T;
  let from = null;
  const step = (ms) => {
    tick(ms);
    const w = last.phase === "roll" || last.phase === "cup" ? stand(last.at) : null;
    if (!w) return null;
    if (!w.fine) say("the camera has a number that is none");
    seen.over = Math.min(seen.over, w.over);
    if (last.phase === "roll" && !w.ball) seen.gone++;
    if (from && ms === FRAME) seen.turn = Math.max(seen.turn, Math.acos(Math.min(1, w.f[0] * from.f[0] + w.f[1] * from.f[1] + w.f[2] * from.f[2])) * 180 / Math.PI);
    from = w;
    return w;
  };
  while (T - began < seconds * 1000 + 1700 && !done) {
    if (marks.length && T - began >= marks[0]) {
      marks.shift();
      step(FRAME);
      const three = [0, 1, 2].map(() => { step(1); return luma(pixels()); }), k = flips(...three), worst = k.share > Math.max(0.002, seen.share), dull = spread(three[1]);
      if (worst) out.picture = marked(three);
      seen.share = Math.max(seen.share, k.share);
      seen.jump = Math.max(seen.jump, k.jump);
      if (dull < 4) say(`a blank frame ${((T - began) / 1000).toFixed(1)} s into the roll`);
      if (is3d() && last.phase === "roll") { const h = gaps(window.nineView.cam); if (h.bad) say(`${h.bad} px of the ground are missing ${((T - began) / 1000).toFixed(1)} s into the roll, first at ${h.at}`); }
    } else step(110);
    if (!is3d()) { say(`the view fell back in mid-roll: ${window.nineView.why}`); break; }
    if (T - began > seconds * 1000 + 1500) break;
  }
  done = true;
  Object.assign(out, { holed: r.holed, off, ballOff, ...seen, cuts });
  if (seen.over < 0.1) say(`the eye is ${seen.over.toFixed(2)} m over the ground`);
  if (seen.gone) say(`the ball leaves the picture in ${seen.gone} frames`);
  if (seen.share > 0.002) say(`${(100 * seen.share).toFixed(2)}% of the pixels flash for one frame`);
  if (seen.jump > 12) say(`the picture jumps by ${seen.jump.toFixed(1)} for one frame`);
  if (seen.turn > 5) say(`the camera turns ${seen.turn.toFixed(1)} degrees in one frame`);
  if (cuts) say("the 3D view cut to the cup");
  return out;
}

/** The mean color of the green by how steep it is, where the player sees it. */
function bands(p, cam, d) {
  const sums = Array.from({ length: 5 }, () => [0, 0, 0, 0]);
  for (let y = 4; y < H; y += 5) for (let x = 4; x < W; x += 5) {
    // From the pixel to the ground by small steps along the ray.
    const a = (x + 0.5 - W / 2) / cam.k, b = (H * 0.52 - y - 0.5) / cam.k, v = [0, 1, 2].map((j) => cam.f[j] + cam.r[j] * a + cam.u[j] * b);
    let hit = null;
    for (let t = 0.6; t < 14; t += 0.06) { const q = cam.eye.map((e, j) => e + v[j] * t); if (q[2] < G.height(p.hole, q[0], q[1]) * STEEPER) { hit = q; break; } }
    if (!hit || !G.onGreen(p.hole, hit[0], hit[1]) || Math.hypot(hit[0] - p.ball[0], hit[1] - p.ball[1]) < 0.4 || Math.hypot(hit[0] - p.cup[0], hit[1] - p.cup[1]) < 1.2) continue;
    const s = 100 * Math.hypot(...G.slope(p.hole, hit[0], hit[1])), k = s < 1 ? 0 : s < 2 ? 1 : s < 3 ? 2 : s < 4.5 ? 3 : 4, i = 4 * (y * W + x);
    for (let c = 0; c < 3; c++) sums[k][c] += d[i + c];
    sums[k][3]++;
  }
  return sums;
}
/** The same colors from the 2D view, for a page opened with ?view=2d. */
async function flat(file, index) {
  const p = (await holesOf(file))[index], tint = (await import("./record.js")).TINTS[0];
  if (p.mode === "major") return Array.from({ length: 5 }, () => [0, 0, 0, 0]); // no slope colors there
  scene.resize();
  show(p, { tint });
  return bands(p, behindBall(p.hole, p.ball, p.cup, W, H), pixels());
}

/** Rolls a putt as the player pulled it: `turn` radians off the line that goes in, `pace` times as far. Stops the clock at each share in `at` and gives the whole picture. */
async function strip(file, index, { edge = false, slides = false, turn = 0, pace = 1, at = [0, 0.1, 0.25, 0.4, 0.6, 0.8, 0.92, 1, 1.1] } = {}) {
  const p = (await holesOf(file))[index], { stimp, cup: wide } = rulesOf(p), tint = (await import("./record.js")).TINTS[0];
  if (T === null) { scene.resize(); takeClock(); }
  show(p, { tint });
  for (let n = 0; n < 4; n++) tick();
  const both = Object.assign(document.createElement("canvas"), { width: W, height: H }), c = both.getContext("2d"), shot = () => { if (deep()) c.drawImage(deep(), 0, 0, W, H); c.drawImage(view, 0, 0, W, H); return both.toDataURL("image/jpeg", 0.9); };
  const v = G.solve(p.hole, p.ball, p.cup, stimp, wide), k = Math.sqrt(pace), hit = (t) => { const a = Math.cos(t), b = Math.sin(t); return G.roll(p.hole, p.ball, [(v[0] * a - v[1] * b) * k, (v[0] * b + v[1] * a) * k], p.cup, stimp, wide); };
  if (edge) while (hit(turn + 0.0005).holed) turn += 0.0005; // the widest line that still drops
  if (slides) while (hit(turn).holed) turn += 0.0005; // and the first one that does not
  const r = hit(turn), path = r.path.map((q) => [q[1], q[2]]), out = [], began = T, ms = path.length * G.DT * 1000;
  let done = false;
  watch({ scene, path, holed: r.holed, cup: p.cup, look: (way) => scene.show({ ...p, major: p.mode === "major", plain: false, tint, unit: "cups", rules: rulesOf(p), toward: way }), alive: () => !done, next: (fn) => requestAnimationFrame(fn), over: () => { done = true; } });
  for (const share of at) { while (T - began < share * ms + (share > 1 ? (share - 1) * 9000 : 0)) tick(); out.push(shot()); }
  done = true;
  // How far to the side of the middle the ball was heading when it was taken.
  const from = r.path.at(-2), prior = r.path.at(-6), hx = from[1] - prior[1], hy = from[2] - prior[2], aside = Math.abs((p.cup[0] - from[1]) * hy - (p.cup[1] - from[2]) * hx) / Math.hypot(hx, hy);
  return { name: p.name, holed: r.holed, offGreen: r.off_green, seconds: ms / 1000, takenIn: aside / G.IN, out };
}
/** The hole's width on screen just before the ball gets there, seen from close by, against a real one's. The inside of a hole is no green. */
async function holeSize(file, index) {
  const p = (await holesOf(file))[index], { stimp, cup: wide } = rulesOf(p), tint = (await import("./record.js")).TINTS[0];
  if (T === null) { scene.resize(); takeClock(); }
  show(p, { tint });
  for (let n = 0; n < 4; n++) tick();
  const v = G.solve(p.hole, p.ball, p.cup, stimp, wide), r = G.roll(p.hole, p.ball, v, p.cup, stimp, wide), path = r.path.map((q) => [q[1], q[2]]), began = T, spy = { get glides() { return scene.glides; }, draw: (q) => { last = q ?? last; scene.draw(q); } };
  let done = false, close = false;
  watch({ scene: spy, path, holed: true, cup: p.cup, look: (way) => { close = true; scene.show({ ...p, major: false, plain: false, tint, unit: "cups", rules: rulesOf(p), toward: way }); }, alive: () => !done, next: (fn) => requestAnimationFrame(fn), over: () => { done = true; } });
  // Up to the picture in which the ball is a quarter of a meter away.
  while (T - began < 20000 && !((is3d() || close) && Math.hypot(last.at[0] - p.cup[0], last.at[1] - p.cup[1]) < 0.25)) tick();
  const cam = is3d() ? { ...window.nineView.cam, W, H } : scene.cam, z = G.height(p.hole, ...p.cup) * STEEPER, s = project(cam, ...p.cup, z), want = 2 * G.RH * cam.k / s[2], d = pixels(), y = Math.round(s[1]);
  const green = (x) => { const i = 4 * (y * W + x); return d[i + 1] > d[i] + 12 && d[i + 1] > d[i + 2] + 12; };
  let l = Math.round(s[0]), h = l;
  while (l > 0 && !(green(l - 1) && green(l - 2))) l--;
  while (h < W - 1 && !(green(h + 1) && green(h + 2))) h++;
  done = true;
  return { name: p.name, want, widest: h - l + 1 };
}

window.bench = { strip, holeSize, start, look, flat, holes: async (file) => (await holesOf(file)).map((p) => p.name) };
