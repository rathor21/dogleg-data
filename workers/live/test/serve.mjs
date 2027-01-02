// What the served tests share: the Worker on Cloudflare's local runtime, and players
// on real WebSockets. Nothing here calls Cloudflare.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";

import { newCode } from "../../../site/nine-greens/groups.js";

const HERE = fileURLToPath(new URL("..", import.meta.url));
export const SITE = "https://doglegdata.com";
export const PUTT = "VKhG2a";
export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const today = () => new Date().toISOString().slice(0, 10).replaceAll("-", "");

/** Wrangler on a port of its own. `log()` is all it has printed. */
export async function serve({ port, entry = "src/worker.mjs", vars = [] }) {
  const child = spawn("npx", ["--yes", "wrangler", "dev", entry, "--port", String(port), "--inspector-port", "0", ...vars.flatMap((v) => ["--var", v])], {
    cwd: HERE, detached: true, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, CI: "1", WRANGLER_HIDE_BANNER: "true", WRANGLER_SEND_METRICS: "false" },
  });
  let text = "";
  for (const out of [child.stdout, child.stderr]) out.on("data", (d) => (text += d));
  const base = `http://127.0.0.1:${port}`;
  const stop = async () => {
    if (child.exitCode === null && child.signalCode === null) {
      process.kill(-child.pid, "SIGTERM");
      await once(child, "exit");
    }
  };
  for (let i = 0; i < 240; i++) {
    if (child.exitCode !== null) break;
    if (await fetch(`${base}/ok`).then((r) => r.ok, () => false)) return { base, stop, log: () => text };
    await sleep(250);
  }
  await stop();
  throw new Error(`wrangler did not start:\n${text}`);
}

/** One player's page: every frame it got, and a way to wait for the next that fits. */
export class Player {
  frames = [];
  #waiting = [];

  constructor(base, code, { key = newCode() + "0000", origin = SITE, day = today() } = {}) {
    Object.assign(this, { base, code, key, day });
    this.ws = new WebSocket(`${base.replace("http", "ws")}/match/${code}`, { headers: { origin } });
    this.opened = new Promise((done, fail) => {
      this.ws.onopen = done;
      this.ws.onerror = () => fail(new Error("no connection"));
    });
    this.closed = new Promise((done) => (this.ws.onclose = (e) => done({ code: e.code, reason: e.reason })));
    this.ws.onmessage = ({ data }) => {
      const at = performance.now(), frame = data === "pong" ? { t: "pong" } : JSON.parse(data);
      frame.at = at;
      this.frames.push(frame);
      this.#waiting = this.#waiting.filter(({ fits, done }) => !(fits(frame) && (done(frame), true)));
    };
  }

  send(frame) {
    this.ws.send(typeof frame === "string" ? frame : JSON.stringify(frame));
  }

  /** The next frame of this type that fits, from now on. */
  next(t, fits = () => true) {
    return new Promise((done, fail) => {
      const late = setTimeout(() => fail(new Error(`no ${t} frame within 5 s; last were ${JSON.stringify(this.frames.slice(-3))}`)), 5000);
      this.#waiting.push({ fits: (f) => f.t === t && fits(f), done: (f) => (clearTimeout(late), done(f)) });
    });
  }

  async join() {
    await this.opened;
    const room = this.next("room");
    this.send({ t: "hi", v: 1, day: this.day, key: this.key });
    const { seat } = await room;
    this.seat = seat;
    return this;
  }

  strike(m, h, p = PUTT) {
    this.send({ t: "strike", m, h, p });
  }

  async leave() {
    this.ws.close();
    return this.closed;
  }
}

/** `n` players in one match, just dealt. */
export async function match(base, n) {
  const code = newCode(), players = [];
  for (let i = 0; i < n; i++) players.push(await new Player(base, code).join());
  const started = Promise.all(players.map((p) => p.next("room", (r) => r.state === "play")));
  players[0].send({ t: "start" });
  const [{ m }] = await started;
  return { code, players, m };
}
