/*
 * Tool 008 search worker: runs aim.js bestAim off the page's main thread, so typing, tapping and
 * dragging never wait on a search. Plain ES module, no build step. app.js posts
 * {type: "init", data} once (data/aim.json), then {id, hole, h, d, opts, full} jobs; each reply
 * carries the job id. With full set, the reply adds the flag, center and best-aim evaluations.
 */
import { createAim } from "./aim.js";

let M = null;
self.onmessage = (ev) => {
  const m = ev.data;
  if (m.type === "init") {
    M = createAim(m.data);
    return;
  }
  try {
    const t0 = performance.now();
    const best = M.bestAim(m.hole, m.h, m.d, m.opts);
    const out = { id: m.id, best };
    if (m.full) {
      out.flag = M.evaluate(m.hole, m.h, m.d, m.hole.pin, m.opts);
      out.center = M.evaluate(m.hole, m.h, m.d, [0, 0], m.opts);
      out.bestEval = M.evaluate(m.hole, m.h, m.d, best.aim, m.opts);
    }
    out.ms = performance.now() - t0;
    self.postMessage(out);
  } catch (e) {
    self.postMessage({ id: m.id, error: String((e && e.message) || e) });
  }
};
