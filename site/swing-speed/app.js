/*
 * Tool 021, swing speed gain calculator: the page. Reads the URL state, runs view.js on speed.js, and draws the
 * headline, the before and after strip, the ladder and the rule of thumb figure. Every number comes from speed.js.
 */

import {
  SPEED_MPH, GAIN_MPH, SMASH_RANGE, ballFromClub, ballRange, clubFromBall, stateFromUrl, urlFromState, smashText, ValueError,
} from "./speed.js";
import { pageView } from "./view.js";

const $ = (id) => document.getElementById(id);
const NBSP = "\u00a0";
let st = null;
let v = null;

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}
const sref = (n) => `<a class="sref" href="#${n.toLowerCase()}">${n}</a>`;
const srcs = (...ns) => `<span class="srcs">(${ns.map(sref).join(", ")})</span>`;
const nw = (s) => `<span class="nw">${esc(s)}</span>`;
const MODELED = '<span class="tag tag-mod">MODELED</span>';

/** The club speed for the current state, or null when a ball speed does not convert inside the range. */
function clubNow(s = st) {
  if (s.kind === "club") return s.speed;
  try {
    return clubFromBall(s.speed, s.smash);
  } catch (e) {
    if (e instanceof ValueError) return null;
    throw e;
  }
}
const speedRange = () => (st.kind === "club" ? SPEED_MPH : ballRange(st.smash));
const round2 = (x) => Math.round(x * 100) / 100;

// ------------------------------------------------------------------ render

function renderInputs() {
  $("k-club").setAttribute("aria-pressed", String(st.kind === "club"));
  $("k-ball").setAttribute("aria-pressed", String(st.kind === "ball"));
  $("speed-h").textContent = `Driver ${st.kind === "ball" ? "ball" : "club"} speed now`;
  const [lo, hi] = speedRange();
  const sIn = $("speed-in");
  if (document.activeElement !== sIn || !sIn.classList.contains("bad")) {
    if (document.activeElement !== sIn) sIn.value = v.speed_text;
    sIn.classList.remove("bad");
  }
  $("speed-dn").disabled = st.speed <= lo;
  $("speed-up").disabled = st.speed >= hi;
  $("conv").textContent = v.convert ? `That is ${v.convert}.` : "";
  for (const b of $("gain-presets").querySelectorAll("[data-g]")) b.setAttribute("aria-pressed", String(Number(b.dataset.g) === st.gain));
  if (document.activeElement !== $("gain-in")) $("gain-in").value = v.gain_text;
  $("gain-dn").disabled = st.gain <= GAIN_MPH[0];
  $("gain-up").disabled = st.gain >= GAIN_MPH[1];
  $("u-yd").setAttribute("aria-pressed", String(st.units === "yd"));
  $("u-m").setAttribute("aria-pressed", String(st.units === "m"));
  if (document.activeElement !== $("smash-in")) $("smash-in").value = v.smash_text;
  $("smash-dn").disabled = !smashOk(round2(st.smash - 0.01));
  $("smash-up").disabled = !smashOk(round2(st.smash + 0.01));
  $("smash-note").innerHTML = st.kind === "ball"
    ? `Converts your ball speed to club speed. Average man 1.44${NBSP}${srcs("S9")}`
    : `Sets the ball speed column. Average man 1.44${NBSP}${srcs("S9")}`;
}

function renderAnswer() {
  $("headline").innerHTML = `${nw(v.head_gain)}: about <span class="nw h-num">${esc(v.head_dist)}</span> longer, worth about <span class="nw h-num">${esc(v.head_strokes)}</span> a round`;
  $("head-src").innerHTML = `<span><b>${esc(v.head_dist)}</b> total: ball flight model ${MODELED}</span>`
    + `<span><b>${esc(v.head_strokes)}</b>: amateur value of distance${NBSP}${srcs("S16")}</span>`;
  $("tour-line").innerHTML = v.tour_line ? `${esc(v.tour_line)}${NBSP}<span class="srcs">(${sref("S16")}, PGA Tour row)</span>` : "";
}

function renderStrip() {
  const s = v.strip;
  $("strip-ctx").textContent = `${v.speed_text} ${st.kind} speed, ${v.gain_text}`;
  $("ball-head").innerHTML = `Ball mph <span class="nw">at ${esc(v.smash_text)}</span>`;
  $("carry-head").textContent = s.carry_head;
  $("total-head").textContent = s.total_head;
  $("s-after-l").textContent = s.after_label;
  for (let i = 0; i < 4; i++) {
    $(`s-now-${i}`).textContent = s.now[i];
    $(`s-after-${i}`).textContent = s.after[i];
    $(`s-gain-${i}`).textContent = s.gain[i];
  }
  $("per-mph").innerHTML = `Per mph of club speed: ${esc(v.thumb_own)} ${MODELED}${NBSP}${srcs("S8")}`;
  const conv = st.kind === "ball"
    ? `You typed ${esc(v.speed_text)} ball speed: ${esc(v.convert)}, half up. The gain is club speed; the ball column adds the gain times your smash. `
    : `Ball speed is club speed times your smash, half up. `;
  $("strip-note").innerHTML = `${conv}Strokes: ${esc(v.strokes_math)}${NBSP}${srcs("S16")}.${v.tour_note ? ` ${esc(v.tour_note)}` : ""}`;
}

function renderLadder() {
  $("ladder-body").innerHTML = v.ladder.map((r) => {
    const src = r.group === "you" ? '<span class="you-src">yours</span>' : sref(r.src);
    return `<tr class="g-${r.group}"><th scope="row">${esc(r.label)}</th>`
      + `<td class="num">${r.club}</td><td class="num">${r.ball}</td><td class="src-col">${src}</td></tr>`;
  }).join("");
}

function renderThumb() {
  $("thumb-own").textContent = v.thumb_own;
  $("thumb-span").textContent = `${v.thumb_span.charAt(0).toUpperCase()}${v.thumb_span.slice(1)}, from the 004 ball flight model.`;
}

function update() {
  v = pageView(st);
  renderInputs();
  renderAnswer();
  renderStrip();
  renderLadder();
  renderThumb();
  const url = `${location.pathname}?${urlFromState(st)}${location.hash}`;
  if (url !== `${location.pathname}${location.search}${location.hash}`) history.replaceState(null, "", url);
}

// ------------------------------------------------------------------ inputs

function smashOk(s) {
  if (!(SMASH_RANGE[0] - 1e-9 <= s && s <= SMASH_RANGE[1] + 1e-9)) return false;
  return clubNow({ ...st, smash: s }) !== null;
}

function setErr(id, msg) {
  $(id).textContent = msg || "";
}

/** A typed speed: whole mph, inside the club range or the ball range at this smash. */
function typedSpeed(text) {
  const m = /^\s*(\d{1,3})\s*(mph)?\s*$/i.exec(text);
  const [lo, hi] = speedRange();
  const msg = st.kind === "club" ? `Type a whole club speed from ${lo} to ${hi} mph.` : v.ball_range;
  if (!m) return { err: msg };
  const n = Number(m[1]);
  if (n < lo || n > hi) {
    // a ball speed outside the range: say which club speed it converts to, and keep the last answer and URL
    if (st.kind === "ball") return { err: `${n} mph ball speed is ${Math.floor(n / st.smash + 0.5)} mph club speed at smash ${v.smash_text}, outside 75 to 125 mph. Type a ball speed from ${lo} to ${hi} mph.` };
    return { err: msg };
  }
  return { n };
}

function bind() {
  $("k-club").addEventListener("click", () => {
    if (st.kind === "club") return;
    const cs = clubNow();
    st.kind = "club";
    st.speed = cs;
    setErr("speed-err", "");
    update();
  });
  $("k-ball").addEventListener("click", () => {
    if (st.kind === "ball") return;
    st.kind = "ball";
    const b = ballFromClub(st.speed, st.smash);
    // the ball speed that converts back to this club speed (always the case for a whole club speed in range)
    st.speed = clubNow({ ...st, speed: b }) === null ? ballFromClub(94, st.smash) : b;
    setErr("speed-err", "");
    update();
  });
  const stepSpeed = (dir) => () => {
    const [lo, hi] = speedRange();
    const n = st.speed + dir;
    setErr("speed-err", "");
    if (n >= lo && n <= hi) {
      st.speed = n;
      update();
    }
  };
  $("speed-dn").addEventListener("click", stepSpeed(-1));
  $("speed-up").addEventListener("click", stepSpeed(1));
  const sIn = $("speed-in");
  sIn.addEventListener("change", () => {
    const p = typedSpeed(sIn.value);
    setErr("speed-err", p.err);
    sIn.classList.toggle("bad", !!p.err);
    if (p.n !== undefined) {
      st.speed = p.n;
      update();
    }
  });
  sIn.addEventListener("blur", () => {
    if (!sIn.classList.contains("bad")) sIn.value = v.speed_text;
  });

  $("gain-presets").addEventListener("click", (e) => {
    const b = e.target.closest("[data-g]");
    if (!b) return;
    st.gain = Number(b.dataset.g);
    setErr("gain-err", "");
    update();
  });
  const stepGain = (dir) => () => {
    const n = st.gain + dir;
    setErr("gain-err", "");
    if (n >= GAIN_MPH[0] && n <= GAIN_MPH[1]) {
      st.gain = n;
      update();
    }
  };
  $("gain-dn").addEventListener("click", stepGain(-1));
  $("gain-up").addEventListener("click", stepGain(1));
  const gIn = $("gain-in");
  gIn.addEventListener("change", () => {
    const m = /^\s*\+?\s*(\d{1,2})\s*(mph)?\s*$/i.exec(gIn.value);
    const n = m ? Number(m[1]) : NaN;
    const ok = n >= GAIN_MPH[0] && n <= GAIN_MPH[1];
    setErr("gain-err", ok ? "" : `Type a whole gain from ${GAIN_MPH[0]} to ${GAIN_MPH[1]} mph of club speed.`);
    gIn.classList.toggle("bad", !ok);
    if (ok) {
      st.gain = n;
      update();
    }
  });
  gIn.addEventListener("blur", () => {
    if (!gIn.classList.contains("bad")) gIn.value = v.gain_text;
  });

  $("u-yd").addEventListener("click", () => ((st.units = "yd"), update()));
  $("u-m").addEventListener("click", () => ((st.units = "m"), update()));

  const stepSmash = (dir) => () => {
    const s = round2(st.smash + dir * 0.01);
    setErr("smash-err", "");
    if (smashOk(s)) {
      st.smash = s;
      update();
    }
  };
  $("smash-dn").addEventListener("click", stepSmash(-1));
  $("smash-up").addEventListener("click", stepSmash(1));
  const smIn = $("smash-in");
  smIn.addEventListener("change", () => {
    const m = /^\s*(\d\.\d{1,2})\s*$/.exec(smIn.value);
    const s = m ? Number(m[1]) : NaN;
    let err = "";
    if (!(s >= SMASH_RANGE[0] && s <= SMASH_RANGE[1])) err = `Type a smash factor from ${smashText(SMASH_RANGE[0])} to ${smashText(SMASH_RANGE[1])}.`;
    else if (!smashOk(s)) err = `At smash ${smashText(s)}, ${st.speed} mph ball speed falls outside 75 to 125 mph club speed. Change the ball speed first.`;
    setErr("smash-err", err);
    smIn.classList.toggle("bad", !!err);
    if (!err) {
      st.smash = s;
      update();
    }
  });
  smIn.addEventListener("blur", () => {
    if (!smIn.classList.contains("bad")) smIn.value = v.smash_text;
  });

  $("copy-btn").addEventListener("click", async () => {
    const link = `${location.origin}${location.pathname}?${urlFromState(st)}`;
    try {
      await navigator.clipboard.writeText(link);
      $("copy-msg").textContent = "Link copied.";
    } catch {
      $("copy-msg").textContent = "Copy the address bar to share.";
    }
  });
}

function start() {
  st = stateFromUrl(location.search);
  bind();
  update();
  $("app-loading").hidden = true;
  $("app").hidden = false;
  window.__speedReady = true;
  if (location.hash) {
    const t = document.getElementById(location.hash.slice(1));
    if (t) t.scrollIntoView();
  }
}

try {
  start();
} catch (e) {
  $("app-loading").hidden = true;
  $("app-error").hidden = false;
  throw e;
}
