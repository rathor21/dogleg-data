// The one view play.js talks to. The 2D view is the truth: it takes the pointer, sets the aiming camera and draws the arrows, the line and
// the numbers, over the 3D green where that runs. The first green is covered until 3D is warm, fails or is late. Late 3D waits for the next
// hole. It leaves at the first sign of trouble.
//
// In the address: ?view=2d or ?view=3d, ?q=0 to 4 for one level that holds, ?fps=1 for the counts. ?view=3d takes a software renderer.
import { GL_ON } from "./on.js";
import { BUDGET, over } from "./budget.js";
import { KEY, LIMITS, TRIAL, createQuality, readLevel, writeLevel } from "./quality.js";

const PACE_FRAMES = 14, REST_MS = 400, AGAIN_MS = 1500, SLICE_MS = 5;
const today = () => Math.floor(Date.now() / 864e5);
const rolls = (f) => f?.phase === "roll" || f?.phase === "cup";
const nextFrame = () => new Promise((done) => requestAnimationFrame(done));

function remembered() {
  try { return readLevel(localStorage.getItem(KEY), today()); } catch { return null; }
}
function remember(level) {
  try { localStorage.setItem(KEY, writeLevel(level, today())); } catch { /* storage is blocked: the next visit finds out again */ }
}

/** What the address asks for. */
export function wishes(search) {
  const q = new URLSearchParams(search), view = q.get("view"), level = /^[0-4]$/.test(q.get("q") ?? "") ? Number(q.get("q")) : null;
  return { off: view === "2d" || level === 0, any: view === "3d" || level > 0, pinned: view === "2d" ? null : level || null, fps: q.get("fps") === "1" };
}

/** `flat` is the 2D view on `canvas`. Returns a view with the same parts that also knows 3D. */
export function withDepth(canvas, flat) {
  const wish = wishes(location.search), stay = remembered(), file = !GL_ON || wish.off || (stay === 0 && !wish.any) ? null : import("./view3d.js");
  file?.catch(() => {}); // load() hears of it
  const early = file && pace(); // while the greens load, so nobody waits for it
  let deep = null, land = null, live = false, look = null, frame = null, quality = null, last = 0, losses = 0, loading = false, begun = false, looping = 0, owed = false;
  let waits = false, patience = 0, due = null; // the green is covered, the timer that ends it, and the hole 3D was too late for
  const seen = { view: "2d", why: "", level: 0, frames: [], worst: 0, pace: 0, loadMs: 0, sliceMs: 0, trials: {}, counts: null, cam: null };
  const meter = wish.fps ? createMeter(canvas, seen, BUDGET) : null;

  // ---------------------------------------------------------------- in and out

  const quiet = () => frame?.phase === "aim" && !frame.aim && !document.hidden;

  /** Covers the green while 3D loads, within the budget. In a hidden tab the time starts again. */
  function cover(on) {
    clearTimeout(patience);
    waits = on;
    canvas.parentElement.toggleAttribute("data-wait", on);
    if (on && !wish.any) patience = setTimeout(() => cover(document.hidden), BUDGET.loadMs);
  }

  async function load() {
    if (loading || deep || live) return;
    loading = true;
    try {
      const began = performance.now();
      seen.pace = await early;
      if (seen.pace > LIMITS.mostMs) seen.pace = await pace(); // that may be the page loading
      if (seen.pace > LIMITS.mostMs && !wish.any) return leave("the 2D view is slow here too");
      const { createDeep } = await file;
      quality = createQuality({ start: stay, pinned: wish.pinned, pace: seen.pace, asked: wish.any });
      land = Object.assign(document.createElement("canvas"), { id: "land" });
      land.setAttribute("aria-hidden", "true");
      land.addEventListener("webglcontextlost", lost);
      deep = createDeep({ canvas: land, anyKind: wish.any, level: quality.level });
      deep.size(canvas.clientWidth, canvas.clientHeight);
      deep.show(look);
      const mine = deep;
      let from = await calm();
      for (const steps of [deep.warm(), view.extra?.(deep) ?? []]) for (const wait of steps) {
        const ms = performance.now() - from;
        seen.sliceMs = Math.max(seen.sliceMs, ms);
        if (ms < SLICE_MS && !wait) continue; // short steps share a frame
        from = await calm();
        if (deep !== mine) return;
      }
      if (!(await rate(mine))) return;
      seen.loadMs = Math.round(performance.now() - began);
      await calm(); // a frame of its own
      if (deep !== mine) return;
      if (waits) enter();
      else due = look.hole;
    } catch (e) {
      leave(e.message, losses || land?.getContext("webgl2")?.isContextLost() ? null : 0);
    } finally {
      loading = false;
    }
  }

  /** The usual time from one frame of this screen to the next, without 3D. */
  async function pace() {
    const gaps = [];
    for (let k = 0, t = await nextFrame(); k < PACE_FRAMES; k++) {
      const now = await nextFrame();
      gaps.push(now - t);
      t = now;
    }
    return gaps.sort((a, b) => a - b)[PACE_FRAMES >> 1];
  }

  /** Waits for a frame in which the player is doing nothing. */
  async function calm() {
    do await nextFrame(); while (!quiet());
    return performance.now();
  }

  /** Times real frames nobody sees yet, at one level after the other. False when none is quick enough. */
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
    canvas.before(land);
    live = true;
    due = null;
    cover(false);
    Object.assign(seen, { view: "3d", why: "", level: deep.level, counts: deep.counts, cam: deep.cam });
    deep.size(canvas.clientWidth, canvas.clientHeight);
    deep.show(look);
    flat.over(true);
    view.entered?.(); // an opening is the first picture
    paint(performance.now());
    loop();
  }

  /** Back to the 2D view, now. `level` is what the next visit starts from, or null to leave that alone. */
  function leave(why, level = null) {
    const was = live, old = deep;
    live = false;
    deep = due = null;
    cover(false);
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
    return false;
  }

  /** The browser took the GPU away. The round goes on in 2D at once. 3D gets one more try, for the next hole. */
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

  /** Frames of our own: while the camera is on its way back, and for a picture that a timer asked for. */
  function loop() {
    if (looping) return;
    looping = requestAnimationFrame(function step(now) {
      looping = 0;
      if (!live) return;
      if (owed || !deep.settled()) paint(now);
      if (live && !deep.settled()) loop();
    });
  }

  function paint(now) {
    owed = false;
    try {
      deep.draw(frame, now);
    } catch (e) {
      return leave(e.message, 0);
    }
    const clear = (frame.phase === "aim" || frame.theirs) && deep.settled();
    if (clear) flat.draw(frame);
    else {
      flat.wipe();
      if (frame.others) flat.beside(frame, deep.cam); // friends' balls lie over the 3D picture, by its own camera
    }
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

  // finish.js may set extra(deep), steps to take before 3D shows, and entered(), called then.
  const view = {
    get cam() { return flat.cam; },
    get height() { return flat.height; },
    get names() { return flat.names; },
    where: (points) => flat.where(points, live ? deep.cam : null),
    /** True while the 3D view runs: the ball rolls on into the cup and nothing cuts. */
    get glides() { return live; },
    /** The 3D view while it runs. */
    get deep() { return live ? deep : null; },
    /** True while the green is covered and no putt may be hit. */
    get waits() { return waits; },
    settled: () => !live || deep.settled(),
    show(next) {
      look = next;
      flat.show(next);
      begin();
      if (!deep || flat.cam.close) return; // a cut to the cup is the 2D view's own
      try {
        deep.show(next);
      } catch (e) {
        leave(e.message, 0);
      }
    },
    resize() {
      if (!flat.resize()) return false;
      if (deep) {
        deep.size(canvas.clientWidth, canvas.clientHeight);
        deep.refit();
      }
      if (live) paint(performance.now()); // the 2D view's own last frame may be an old one
      else flat.draw(frame);
      return true;
    },
    /** Without a frame it paints the last one again. */
    draw(next) {
      const now = performance.now(), again = !next, rolled = rolls(frame);
      frame = next ?? frame;
      if (!frame) return;
      if (due && due !== look.hole && frame.phase === "aim") enter();
      if (!live) flat.draw(next);
      if (live && rolls(next)) time(now);
      else if (live && rolled && !again) judge();
      if (live) {
        if (frame.phase === "aim" && frame.aim) deep.snap(); // the thumb is down: no waiting for the camera
        owed = frame.phase === "rest" || again;
        if (owed || (frame.phase === "aim" && !deep.settled())) loop();
        else paint(now);
      }
      if (!rolls(frame)) meter?.(); // its own lists would count as the roll's
    },
  };
  return view;

  /** The putt is over. If its frames were slow the next one is plainer. The change waits until the words are up. */
  function judge() {
    const level = quality.rest();
    last = 0;
    if (level !== seen.level) setTimeout(() => {
      if (!live) return;
      change(level, "frames were slow at the plainest level");
      owed = true;
      loop();
    }, REST_MS);
  }

  /** A hand on the green gets the aiming view at once, wherever the camera is on its way back. */
  function handOn() {
    if (!live || frame?.phase !== "aim" || deep.settled()) return;
    deep.snap();
    paint(performance.now());
  }

  /** Loads for the first putt there is to see. */
  function begin() {
    if (begun || !file) return;
    begun = true;
    cover(true);
    load();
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
  const line = document.createElement("output");
  line.style.cssText = "position:absolute;right:0;bottom:0;z-index:2;padding:2px 6px;background:#073a28cc;color:#fff;font:14px/1.3 monospace;pointer-events:none;white-space:pre";
  canvas.parentElement.append(line);
  globalThis.nineView = Object.assign(seen, { budget });
  let shown = 0;
  return () => {
    const now = performance.now(), { counts: c, frames } = seen;
    if (now - shown < 250) return;
    shown = now;
    const f = frames.slice(-120).sort((a, b) => a - b);
    line.textContent = `${seen.view} q${seen.level}  ${f[f.length >> 1]?.toFixed(1) ?? "-"} ms  worst ${seen.worst.toFixed(0)}\n${c ? `${c.draws} draws  ${Math.round(c.triangles / 1000)}k tri  ${(c.textureBytes / 1048576).toFixed(1)} MB` : seen.why}`;
  };
}
