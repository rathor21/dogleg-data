/*
 * Tool 019, swing tempo trainer: browser port of analysis/019-swing-tempo/tempo.py. Arithmetic only: the tone
 * schedule, the ratio, frames to seconds, the steady beat, the ratio lock and the URL state.
 * tests/parity.mjs replays export.py's fixture against this file to 1e-9 s. Change one, change both.
 */

export const FPS = 30;
export const MODES = Object.freeze(["full", "putt"]);
export const DEFAULT_MODE = "full";
export const PRESET_KEYS = Object.freeze({ full: Object.freeze(["18-6", "21-7", "24-8", "27-9", "30-10"]), putt: Object.freeze(["sam"]) });
export const DEFAULT_PRESET = Object.freeze({ full: "24-8", putt: "sam" });
export const BACK_MS = Object.freeze([400, 2000]);
export const DOWN_MS = Object.freeze([150, 800]);
export const PAUSE_S = Object.freeze([2, 10]);
export const DEFAULT_PAUSE_S = 4;
export const SOUNDS = Object.freeze(["tones", "beat"]);
export const KINDS = Object.freeze(["takeaway", "top", "impact"]);
// S15: SAM PuttLab tour mean, n=99: 670 ms back, 317 ms from the top to impact.
export const SAM_MS = Object.freeze([670, 317]);

const TOL_MS = 1e-6;

export class ValueError extends Error {
  constructor(msg) {
    super(msg);
    this.name = "ValueError";
  }
}

// ------------------------------------------------------------------ checks

function num(x, name = "value") {
  if (typeof x !== "number") throw new ValueError(`${name} must be a number, got ${String(x)}`);
  if (!Number.isFinite(x)) throw new ValueError(`${name} must be finite, got ${x}`);
  return x;
}
function inMs(x, box, name) {
  num(x, name);
  if (!(box[0] - TOL_MS <= x * 1000 && x * 1000 <= box[1] + TOL_MS)) throw new ValueError(`${name} ${x} s is outside ${box[0]} to ${box[1]} ms`);
  return x;
}
const back = (x) => inMs(x, BACK_MS, "backswing");
const down = (x) => inMs(x, DOWN_MS, "downswing");
function pause(x) {
  num(x, "pause");
  if (!(PAUSE_S[0] <= x && x <= PAUSE_S[1])) throw new ValueError(`pause ${x} s is outside ${PAUSE_S[0]} to ${PAUSE_S[1]} s`);
  return x;
}
function count(n, name) {
  if (typeof n !== "number" || !Number.isInteger(n) || n < 1) throw new ValueError(`${name} must be a whole number of at least 1, got ${String(n)}`);
  return n;
}

// ------------------------------------------------------------------ rounding and texts

/** abs(x) rounded to 9 decimals, then half up to dp decimals, as a whole number of 10^-dp units (tempo.py _scaled). */
function scaled(x, dp) {
  const [whole, frac] = Math.abs(x).toFixed(9).split(".");
  const n = Number(whole) * 1e9 + Number(frac);
  const unit = 10 ** (9 - dp);
  const a = n + Math.floor(unit / 2);
  return (a - (a % unit)) / unit;
}

export function roundHalfUp(x, dp = 0) {
  num(x, "x");
  if (!Number.isInteger(dp) || dp < 0 || dp > 9) throw new ValueError(`dp must be a whole number from 0 to 9, got ${dp}`);
  const k = scaled(x, dp);
  if (k === 0) return 0;
  const v = k / 10 ** dp;
  return x < 0 ? -v : v;
}

/** The text of roundHalfUp(x, dp) with exactly dp decimals. */
export function fixed(x, dp) {
  const k = scaled(x, dp);
  const sign = x < 0 && k !== 0 ? "-" : "";
  if (dp === 0) return `${sign}${k}`;
  const p = 10 ** dp;
  return `${sign}${Math.floor(k / p)}.${String(k % p).padStart(dp, "0")}`;
}

export function framesToS(frames, fps = FPS) {
  num(frames, "frames");
  num(fps, "fps");
  if (frames < 0 || fps <= 0) throw new ValueError(`frames must be 0 or more and fps above 0, got ${frames}, ${fps}`);
  return frames / fps;
}

/** [back_frames, down_frames] for a full swing key, null for sam. */
export function presetFrames(key) {
  if (key === "sam") return null;
  if (!PRESET_KEYS.full.includes(key)) throw new ValueError(`unknown preset ${String(key)}`);
  return key.split("-").map(Number);
}

export function presetMode(key) {
  for (const m of MODES) if (PRESET_KEYS[m].includes(key)) return m;
  throw new ValueError(`unknown preset ${String(key)}`);
}

export function presetTimes(key) {
  if (typeof key !== "string") throw new ValueError(`unknown preset ${String(key)}`);
  if (key === "sam") return [SAM_MS[0] / 1000, SAM_MS[1] / 1000];
  const [b, d] = presetFrames(key);
  return [framesToS(b), framesToS(d)];
}

export function ratio(backS, downS) {
  return back(backS) / down(downS);
}

export function timeText(s) {
  return `${fixed(num(s, "time"), 2)} s`;
}

export function ratioText(backS, downS) {
  return `${fixed(ratio(backS, downS), 1)} to 1`;
}

export function countText(backS, downS) {
  return `${timeText(back(backS))} back, ${timeText(down(downS))} down: ${ratioText(backS, downS)}`;
}

// ------------------------------------------------------------------ schedules

export function periodS(backS, downS, pauseS) {
  return back(backS) + down(downS) + pause(pauseS);
}

/** Three tones a rep: takeaway at k * period, top at + backS, impact at + backS + downS. */
export function schedule(backS, downS, pauseS, reps) {
  const b = back(backS), d = down(downS);
  const period = periodS(b, d, pauseS);
  const n = count(reps, "reps");
  const out = [];
  for (let k = 0; k < n; k++) {
    const base = k * period;
    out.push({ t: base, kind: "takeaway", rep: k });
    out.push({ t: base + b, kind: "top", rep: k });
    out.push({ t: base + b + d, kind: "impact", rep: k });
  }
  return out;
}

export function beat(downS) {
  const d = down(downS);
  const bpm = 60 / d;
  return { beat_s: d, bpm, bpm_text: `${fixed(bpm, 0)} bpm` };
}

export function beatSchedule(downS, n) {
  const d = down(downS);
  const k = count(n, "n");
  const out = [];
  for (let i = 0; i < k; i++) out.push(i * d);
  return out;
}

// ------------------------------------------------------------------ the ratio lock

const ms = (x) => roundHalfUp(x * 1000);
const clamp = (v, box) => Math.min(box[1], Math.max(box[0], v));

/** tempo.py locked_edit: the edited time takes valueS (whole ms), the other moves to hold the ratio; at a range end
 *  the other stops and the edited time moves back to match. Returns [backS, downS] in whole ms. */
export function lockedEdit(which, valueS, backS, downS) {
  if (which !== "back" && which !== "down") throw new ValueError(`which must be 'back' or 'down', got ${String(which)}`);
  const b = back(backS), d = down(downS);
  const r = b / d;
  let v = ms(num(valueS, "value"));
  const own = which === "back" ? BACK_MS : DOWN_MS;
  const other = which === "back" ? DOWN_MS : BACK_MS;
  if (!(own[0] <= v && v <= own[1])) throw new ValueError(`${which} ${valueS} s is outside ${own[0]} to ${own[1]} ms`);
  let o = roundHalfUp(which === "back" ? v / r : v * r);
  if (!(other[0] <= o && o <= other[1])) {
    o = clamp(o, other);
    v = clamp(roundHalfUp(which === "back" ? o * r : o / r), own);
  }
  const [nb, nd] = which === "back" ? [v, o] : [o, v];
  return [nb / 1000, nd / 1000];
}

// ------------------------------------------------------------------ URL state

const WHOLE = /^[0-9]{1,6}$/;

/** First value of each key. No percent decoding: every value the page writes is plain ASCII. */
function query(qs) {
  let s = typeof qs === "string" ? qs : "";
  if (s.startsWith("?")) s = s.slice(1);
  const out = new Map();
  for (const part of s.split("&")) {
    if (!part) continue;
    const i = part.indexOf("=");
    const k = i < 0 ? part : part.slice(0, i);
    const v = i < 0 ? "" : part.slice(i + 1);
    if (!out.has(k)) out.set(k, v);
  }
  return out;
}
const whole = (v) => (v === undefined || !WHOLE.test(v) ? null : Number(v));

export function stateFromUrl(qs) {
  const q = query(qs);
  const mode = MODES.includes(q.get("m")) ? q.get("m") : DEFAULT_MODE;
  let preset = PRESET_KEYS[mode].includes(q.get("t")) ? q.get("t") : DEFAULT_PRESET[mode];
  const b = whole(q.get("b")), d = whole(q.get("d"));
  let backS, downS;
  if (b !== null && d !== null && BACK_MS[0] <= b && b <= BACK_MS[1] && DOWN_MS[0] <= d && d <= DOWN_MS[1]) {
    preset = null;
    backS = b / 1000;
    downS = d / 1000;
  } else {
    [backS, downS] = presetTimes(preset);
  }
  const p = whole(q.get("p"));
  return {
    mode,
    preset,
    back_s: backS,
    down_s: downS,
    lock: q.get("l") !== "0",
    pause_s: p !== null && PAUSE_S[0] <= p && p <= PAUSE_S[1] ? p : DEFAULT_PAUSE_S,
    sound: q.get("s") === "beat" ? "beat" : "tones",
  };
}

/** The share link's query string: only what differs from the default, in a fixed key order. */
export function urlFromState(st) {
  const parts = [];
  if (st.mode !== DEFAULT_MODE) parts.push(`m=${st.mode}`);
  if (st.preset === null) parts.push(`b=${ms(st.back_s)}`, `d=${ms(st.down_s)}`);
  else if (st.preset !== DEFAULT_PRESET[st.mode]) parts.push(`t=${st.preset}`);
  if (!st.lock) parts.push("l=0");
  if (st.pause_s !== DEFAULT_PAUSE_S) parts.push(`p=${st.pause_s}`);
  if (st.sound === "beat") parts.push("s=beat");
  return parts.join("&");
}
