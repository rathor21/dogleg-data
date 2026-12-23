/*
 * Finds the best aim off the page's main thread, so a drag or a tap never waits on it. Each Lane runs one
 * search at a time in worker.js. A newer request replaces a queued one, so a burst of taps costs one search.
 * Without workers the same search runs on the main thread.
 */

export class Lane {
  constructor(M, data) {
    this.M = M;
    this.busy = this.queued = null;
    this.seq = 0;
    this.cache = new Map(); // the last few results, so a repeated input answers at once
    try {
      this.w = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
      this.w.onmessage = ({ data: r }) => { if (this.busy && r.id === this.busy.id) this.finish(this.busy, r); };
      this.w.onerror = (e) => { e.preventDefault(); this.fail(); };
      this.w.postMessage({ type: "init", data });
    } catch { this.w = null; }
  }

  /** job = { hole, h, d, opts, full }. Resolves to null when a newer job took its place. */
  run(job) {
    const key = JSON.stringify(job);
    return new Promise((resolve) => {
      this.queued?.resolve(null);
      this.queued = null;
      if (this.cache.has(key)) return resolve(this.cache.get(key));
      this.queued = { job, key, resolve };
      if (!this.busy) this.next();
    });
  }

  next() {
    const b = this.queued;
    this.queued = null;
    if (!b) return;
    this.busy = b;
    b.id = ++this.seq;
    if (this.w) return this.w.postMessage({ ...b.job, id: b.id });
    setTimeout(() => {
      let r;
      try { r = this.search(b.job); } catch (e) { r = { error: String(e.message) }; }
      this.finish(b, r);
    }, 0);
  }

  search({ hole, h, d, opts, full }) {
    const best = this.M.bestAim(hole, h, d, opts);
    const at = (aim) => this.M.evaluate(hole, h, d, aim, opts);
    return full ? { best, flag: at(hole.pin), center: at([0, 0]), bestEval: at(best.aim) } : { best };
  }

  finish(b, r) {
    if (this.busy !== b) return;
    this.busy = null;
    if (!r.error) {
      this.cache.set(b.key, r);
      if (this.cache.size > 8) this.cache.delete(this.cache.keys().next().value);
    }
    b.resolve(r);
    this.next();
  }

  // The worker did not load or crashed: run on the main thread from now on.
  fail() {
    this.w?.terminate();
    this.w = null;
    const b = this.busy;
    this.busy = null;
    if (b && this.queued) b.resolve(null);
    else if (b) this.queued = b;
    this.next();
  }
}
