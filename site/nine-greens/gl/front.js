// The one view play.js talks to. The 2D view is on screen from the first moment and stays the truth: it takes the pointer, sets the
// aiming camera and, once 3D runs, draws the arrows, the aim line and the numbers over it. The 3D view comes in behind it when it is
// warm and quick enough, in a quiet moment, and goes the same way at the first sign of trouble. The round never notices.
//
// In the address: ?view=2d or ?view=3d, ?q=0 to 4 for one level that holds, ?fps=1 for the counts. ?view=3d takes a software renderer
// and still steps down. ?q holds even when frames are slow. Both fall back when 3D cannot run at all.
import { GL_ON } from "./on.js";
import { BUDGET, over } from "./budget.js";
import { KEY, LIMITS, TRIAL, createQuality, readLevel, writeLevel } from "./quality.js";

const FADE_MS = 350, PACE_FRAMES = 14, REST_MS = 400, AGAIN_MS = 1500;
const today = () => Math.floor(Date.now() / 864e5);
const nextFrame = () => new Promise((done) => requestAnimationFrame(done));

function remembered() {
  try { return readLevel(localStorage.getItem(KEY), today()); } catch { return null; }
}
function remember(level) {
  try { localStorage.setItem(KEY, writeLevel(level, today())); } catch { /* storage is blocked: the next visit finds out again */ }
}

/** What the address asks for: { off, any, pinned, fps }. */
export function wishes(search) {
  const q = new URLSearchParams(search), view = q.get("view"), level = /^[0-4]$/.test(q.get("q") ?? "") ? Number(q.get("q")) : null;
  return { off: view === "2d" || level === 0, any: view === "3d" || level > 0, pinned: view === "2d" ? null : level || null, fps: q.get("fps") === "1" };
}

/** `flat` is the 2D view on `canvas`. Returns a view with the same parts that also knows 3D. */
export function withDepth(canvas, flat) {
  const wish = wishes(location.search), stay = remembered(), still = matchMedia("(prefers-reduced-motion: reduce)");
  let deep = null, land = null, live = false, look = null, frame = null, quality = null, last = 0, losses = 0, loading = false, begun = false, looping = 0;
  const seen = { view: "2d", why: "", level: 0, frames: [], worst: 0, pace: 0, loadMs: 0, sliceMs: 0, trials: {}, counts: null, cam: null };
  const meter = wish.fps ? createMeter(canvas, seen, BUDGET) : null;

  // ---------------------------------------------------------------- in and out

  const quiet = () => frame?.phase === "aim" && !frame.aim && !document.hidden;

  async function load() {
    if (loading || deep || live) return;
    loading = true;
    try {
      const began = performance.now();
      seen.pace = await pace();
      if (seen.pace > LIMITS.mostMs && wish.pinned === null) return leave("the 2D view is slow here too");
      const { createDeep } = await import("./view3d.js");
      quality = createQuality({ start: stay, pinned: wish.pinned, pace: seen.pace });
      land = Object.assign(document.createElement("canvas"), { id: "land" });
      land.setAttribute("aria-hidden", "true");
      land.addEventListener("webglcontextlost", lost);
      canvas.before(land);
      deep = createDeep({ canvas: land, anyKind: wish.any, level: quality.level });
      deep.size(canvas.clientWidth, canvas.clientHeight);
      deep.show(look);
      const mine = deep;
      for (const wait of deep.warm()) {
        await calm(wait === "wait");
        if (deep !== mine) return;
      }
      if (!(await rate(mine))) return;
      seen.loadMs = Math.round(performance.now() - began);
      const putt = look.ball, late = seen.loadMs > BUDGET.loadMs; // too late for the putt on screen: that one stays 2D
      do await calm(); while (deep === mine && late && look.ball === putt);
      if (deep === mine) enter();
    } catch (e) {
      leave(e.message, losses ? null : 0);
    } finally {
      loading = false;
    }
  }

  /** The usual time from one frame of this screen to the next, with the 2D view alone. */
  async function pace() {
    const gaps = [];
    for (let k = 0, t = await nextFrame(); k < PACE_FRAMES; k++) {
      const now = await nextFrame();
      gaps.push(now - t);
      t = now;
    }
    return gaps.sort((a, b) => a - b)[PACE_FRAMES >> 1];
  }

  /** Waits for a frame in which the player is doing nothing. Never works on the 3D view while a ball rolls or a thumb pulls. */
  async function calm(only = false) {
    const t = performance.now();
    if (!only && calm.from) seen.sliceMs = Math.max(seen.sliceMs, t - calm.from);
    do await nextFrame(); while (!quiet());
    calm.from = performance.now();
  }

  /** Times real frames behind the 2D picture, at one level after the other. False when none is quick enough. */
  async function rate(mine) {
    for (;;) {
      const costs = [];
      deep.level = quality.level;
      for (let k = 0, before = 0; k < TRIAL; k++) {
        await calm();
        if (deep !== mine) return false;
        const cost = deep.trial(), now = performance.now();
        costs.push(Math.max(cost, before ? now - before - seen.pace : 0));
        before = now;
      }
      calm.from = 0;
      seen.trials[deep.level] = Math.round(costs.slice(2).sort((a, b) => a - b)[(TRIAL - 2) >> 1] * 10) / 10;
      const settled = quality.trial(costs);
      if (quality.level === 0) return leave(`a frame takes ${seen.trials[deep.level]} ms at the plainest level`, 0);
      if (settled) break;
    }
    deep.level = quality.level;
    const much = over(deep.counts);
    if (much.length) return leave(`over the budget: ${much.join(", ")}`, 0);
    if (wish.pinned === null) remember(quality.level);
    return true;
  }

  function enter() {
    live = true;
    Object.assign(seen, { view: "3d", why: "", level: deep.level, counts: deep.counts, cam: deep.cam });
    deep.size(canvas.clientWidth, canvas.clientHeight);
    deep.show(look);
    deep.draw(frame, performance.now());
    flat.over(true, still.matches ? 0 : FADE_MS);
    flat.draw(frame);
    loop();
    canvas.dispatchEvent(new CustomEvent("depth", { detail: "3d", bubbles: true }));
  }

  /** Back to the 2D view, now. `level` is what the next visit starts from, or null to leave that alone. */
  function leave(why, level = null) {
    const was = live, old = deep;
    live = false;
    deep = null;
    Object.assign(seen, { view: "2d", why, level: 0, cam: null });
    if (was) {
      flat.over(false);
      flat.draw(frame);
    }
    land?.removeEventListener("webglcontextlost", lost);
    land?.remove();
    land = null;
    old?.end();
    if (level !== null && wish.pinned === null && !(wish.any && level === 0)) remember(level);
    if (was) canvas.dispatchEvent(new CustomEvent("depth", { detail: "2d", bubbles: true }));
    return false;
  }

  /** The browser took the GPU away. The round goes on in 2D at once. 3D gets one more try, from the start, on the next quiet putt. */
  function lost(e) {
    e.preventDefault();
    leave("the context was lost");
    if (++losses < 2) setTimeout(load, AGAIN_MS);
  }

  function change(level, why) {
    if (level === seen.level) return;
    if (level === 0) return leave(why, 0);
    deep.level = seen.level = level;
    if (wish.pinned === null) remember(level);
  }

  // ---------------------------------------------------------------- frames

  /** While the camera is on its way back, frames come from here. play.js sends one only when something of its own changes. */
  function loop() {
    if (looping) return;
    looping = requestAnimationFrame(function step(now) {
      looping = 0;
      if (!live) return;
      const fading = flat.fading();
      if (!deep.settled()) paint(now);
      else if (fading) flat.draw(frame);
      if (live && (fading || !deep.settled())) loop();
    });
  }

  function paint(now) {
    const before = deep.settled();
    try {
      deep.draw(frame, now);
    } catch (e) {
      return leave(e.message, 0);
    }
    const clear = frame.phase === "aim" && deep.settled();
    if (clear) flat.draw(frame);
    else flat.wipe();
    if (!before && !deep.settled()) loop();
  }

  function time(now) {
    const ms = now - last;
    last = now;
    if (ms === now || ms <= 0) return; // the first frame of a roll
    if (ms < LIMITS.gapMs) {
      seen.frames.push(ms);
      seen.worst = Math.max(seen.worst, ms);
      if (seen.frames.length > 600) seen.frames.shift();
    }
    change(quality.frame(ms), "frames were failing");
  }

  return {
    get cam() { return flat.cam; },
    get height() { return flat.height; },
    /** True while the 3D view runs: the ball rolls on into the cup and nothing cuts. */
    get glides() { return live; },
    settled: () => !live || deep.settled(),
    show(next) {
      look = next;
      flat.show(next);
      if (!deep || flat.cam.close) return; // a cut to the cup is the 2D view's own
      try {
        deep.show(next);
      } catch (e) {
        leave(e.message, 0);
      }
    },
    resize() {
      const changed = flat.resize();
      if (changed && deep) {
        deep.size(canvas.clientWidth, canvas.clientHeight);
        deep.refit();
        if (live) paint(performance.now());
      }
      return changed;
    },
    /** Without a frame it paints the last one again. */
    draw(next) {
      const now = performance.now(), again = !next, rolls = (f) => f?.phase === "roll" || f?.phase === "cup", rolled = rolls(frame);
      frame = next ?? frame;
      if (!frame) return;
      if (!live) flat.draw(next);
      if (!live && frame.phase === "aim") begin();
      if (live && rolls(next)) time(now);
      else if (live && rolled && !again) judge();
      if (live) {
        if (frame.phase === "aim" && frame.aim) deep.snap(); // the thumb is down: no waiting for the camera
        paint(now);
        if (live && !deep.settled()) loop();
      }
      meter?.();
    },
  };

  /** The putt is over. If its frames were slow the next one is plainer. The change waits until the words are up. */
  function judge() {
    const level = quality.rest();
    last = 0;
    if (level !== seen.level) setTimeout(() => {
      if (!live) return;
      change(level, "frames were slow at the plainest level");
      if (live) paint(performance.now());
    }, REST_MS);
  }

  /** A hand on the green gets the aiming view at once, wherever the camera is on its way back. */
  function handOn() {
    if (!live || frame?.phase !== "aim" || deep.settled()) return;
    deep.snap();
    paint(performance.now());
  }

  /** Loads once the page has done its own work. */
  function begin() {
    if (begun || !GL_ON || wish.off || (stay === 0 && !wish.any)) return;
    begun = true;
    const go = () => (globalThis.requestIdleCallback ?? ((fn) => setTimeout(fn, 200)))(() => load(), { timeout: 1500 });
    if (document.readyState === "complete") go();
    else addEventListener("load", go, { once: true });
    canvas.addEventListener("pointerdown", handOn);
    canvas.addEventListener("keydown", handOn);
    document.addEventListener("visibilitychange", () => {
      last = 0;
      if (document.hidden || !live) return;
      deep.stale();
      paint(performance.now());
    });
  }
}

/** ?fps=1: a line of numbers over the view, and the same numbers as `nineView` for a script. */
function createMeter(canvas, seen, budget) {
  const line = Object.assign(document.createElement("output"), { id: "fps" });
  line.style.cssText = "position:absolute;right:0;bottom:0;z-index:2;padding:2px 6px;background:rgb(7 58 40 / .8);color:#fff;font:14px/1.3 monospace;pointer-events:none;white-space:pre";
  canvas.parentElement.append(line);
  globalThis.nineView = { ...seen, budget };
  Object.defineProperties(globalThis.nineView, Object.fromEntries(Object.keys(seen).map((k) => [k, { get: () => seen[k], enumerable: true }])));
  let shown = 0;
  return () => {
    const now = performance.now();
    if (now - shown < 250) return;
    shown = now;
    const f = seen.frames.slice(-120).sort((a, b) => a - b), ms = f.length ? f[f.length >> 1].toFixed(1) : "-";
    line.textContent = `${seen.view} q${seen.level}  ${ms} ms  worst ${seen.worst.toFixed(0)}\n${seen.counts ? `${seen.counts.draws} draws  ${Math.round(seen.counts.triangles / 1000)}k tri  ${(seen.counts.textureBytes / 1048576).toFixed(1)} MB` : seen.why}`;
  };
}
