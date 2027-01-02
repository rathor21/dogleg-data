// The line to a live match: one WebSocket, opened again by itself after a drop. It sends and passes on frames and knows no rules.
// workers/live/README.md has the protocol. Nothing goes out but what a match needs: a key made for this match, the day, and each putt.
import { newCode } from "./groups.js";

const HOST = "live.doglegdata.com", OURS = ["doglegdata.com", "www.doglegdata.com"], VERSION = 1;
const ASK_MS = 3000; // for the answer to "are you up?"
const PING_MS = 15000, SILENT_MS = 8000; // how often a quiet line is tried, and how long an answer may take
const RECEIPT_MS = 4000; // the same right after a frame of ours
const AGAIN_MS = [300, 1000, 2000, 4000, 8000]; // before each try to come back
const NO = 4000; // the server's own close. Coming back would change nothing

/** Where the server is, or null where there is none: another host, or a page on this machine that names no server of its own with ?live=. */
function base() {
  if (OURS.includes(location.hostname)) return `s://${HOST}`;
  const port = location.hostname === "127.0.0.1" && /^\d{2,5}$/.exec(new URLSearchParams(location.search).get("live") ?? "")?.[0];
  return port ? `://127.0.0.1:${port}` : null;
}

/** True while the server answers. Asked when a player opens the box, not on every visit. */
export async function liveUp() {
  const at = base();
  if (!at || !globalThis.WebSocket) return false;
  try {
    const res = await fetch(`http${at}/ok`, { signal: AbortSignal.timeout(ASK_MS), credentials: "omit" }), got = res.ok && await res.json();
    return got?.ok === true && got.v === VERSION;
  } catch {
    return false;
  }
}

const memory = new Map(); // for a browser with its storage shut
/** The key of this browser's seat in a match, made once. A reload needs it to get the seat back. */
function keyOf(code) {
  const name = `dd-nine-greens-live:${code}`;
  let key = memory.get(code);
  try { key ??= sessionStorage.getItem(name); } catch { /* blocked */ }
  if (!/^[a-z0-9]{16}$/.test(key ?? "")) key = newCode() + newCode().slice(0, 4);
  memory.set(code, key);
  try { sessionStorage.setItem(name, key); } catch { /* blocked */ }
  return key;
}

/**
 * Opens the line to the match `code`. `heard(frame)` gets each frame, `line(up)` whether the line stands. `over(why)` is the last word: the server's
 * reason, and then nothing comes back. Gives { send, leave }. What is sent while the line is down is lost: the room frame that greets a return says what stands.
 */
export function connect({ code, day, heard, line = () => {}, over = () => {} }) {
  const key = keyOf(code);
  let ws = null, tries = 0, done = false, timer = 0, quiet = 0, why = "";

  const stop = () => { clearTimeout(timer); clearTimeout(quiet); };
  const send = (frame) => {
    if (ws?.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(frame));
    watch(0, RECEIPT_MS); // a putt that went into a dead line goes out again in seconds
    return true;
  };
  /** A phone that changes from Wi-Fi to its carrier keeps a dead line that looks open. So a quiet one is tried. */
  function watch(ms = PING_MS, wait = SILENT_MS) {
    clearTimeout(quiet);
    const mine = ws;
    quiet = setTimeout(() => {
      if (mine !== ws || mine.readyState !== WebSocket.OPEN) return;
      mine.send("ping");
      quiet = setTimeout(() => lost(mine), wait);
    }, ms);
  }
  function lost(mine) {
    if (mine !== ws) return;
    clearTimeout(quiet);
    ws = null;
    mine.close();
    if (done) return;
    line(false);
    clearTimeout(timer);
    timer = setTimeout(open, AGAIN_MS[Math.min(tries++, AGAIN_MS.length - 1)]);
  }
  function open() {
    const mine = ws = new WebSocket(`ws${base()}/match/${code}`);
    quiet = setTimeout(() => lost(mine), SILENT_MS); // it may hang on its way up too
    mine.onopen = () => {
      if (mine !== ws) return mine.close();
      send({ t: "hi", v: VERSION, day, key });
    };
    mine.onmessage = ({ data }) => {
      if (mine !== ws) return;
      watch();
      if (data === "pong") return;
      let frame;
      try { frame = JSON.parse(data); } catch { return; }
      if (frame?.t === "no") return void (why = String(frame.why));
      if (frame?.t === "room") {
        tries = 0;
        line(true);
      }
      heard(frame);
    };
    mine.onclose = (e) => {
      if (mine !== ws || done) return;
      if (e.code !== NO && !why) return lost(mine);
      done = true;
      stop();
      over(why || "bad");
    };
  }
  /** The page is back in sight, or the signal is: no waiting for the next try. */
  const wake = () => {
    if (done || document.hidden) return;
    if (ws?.readyState === WebSocket.OPEN) return watch(0);
    if (ws) return;
    clearTimeout(timer);
    tries = 0;
    open();
  };
  document.addEventListener("visibilitychange", wake);
  addEventListener("online", wake);
  open();
  return {
    send,
    /** The player left by choice: the seat goes to whoever comes next. Never on a closing page, since a reload wants it back. */
    leave() {
      if (done) return;
      done = true;
      stop();
      document.removeEventListener("visibilitychange", wake);
      removeEventListener("online", wake);
      send({ t: "bye" });
      ws?.close(1000);
    },
  };
}
