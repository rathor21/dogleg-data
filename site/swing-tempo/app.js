/*
 * Tool 019, swing tempo trainer: the page. Reads the URL state, runs view.js on tempo.js and data/reference.json, and
 * draws the count, the visual count, the presets and inputs, where the times sit, the 3 to 1 figures and the coach
 * card. Sound comes from audio.js, which books every tone on the AudioContext clock. requestAnimationFrame here only
 * moves the visual count's fill; it never sets a tone's time.
 */

import {
  BACK_MS, DOWN_MS, PAUSE_S, DEFAULT_PRESET, presetTimes, lockedEdit, roundHalfUp, stateFromUrl, urlFromState,
} from "./tempo.js";
import { pageView, PRESET_INFO } from "./view.js";
import { createPlayer } from "./audio.js";

const $ = (id) => document.getElementById(id);
let st = null;
let ref = null;
let v = null;
const player = createPlayer();
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

// ------------------------------------------------------------------ helpers

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}
const sref = (n) => `<a class="sref" href="#${n.toLowerCase()}">${n}</a>`;
const NBSP = "\u00a0";
/** S-numbers in view texts become links; a bracket of them stays on one line, tied to the word before it. */
const linkRefs = (s) => esc(s).replace(/ \(([^()]*?\b[SG]\d{1,2}\b[^()]*)\)/g, (_, inner) => `${NBSP}<span class="srcs">(${inner.replace(/\b[SG]\d{1,2}\b/g, (k) => sref(k))})</span>`);
/** A number and its unit never break: "0.80 s", "225 bpm", "3.0 to 1", "4 s" (playbook, tool 013 c8). */
const keepNumbers = (html) => html.replace(/((?:± )?\d+(?:\.\d+)? (?:s|bpm|to 1|to \d+(?:\.\d+)? s)|\d+(?:\.\d+)? to \d+(?:\.\d+)?)(?![\w])/g, '<span class="nw">$1</span>');
const pct = (x) => `${(100 * x).toFixed(3)}%`;
const NUM_RE = /^\s*(\d+(\.\d*)?|\.\d+)\s*s?\s*$/i;

function fieldText(el, value) {
  if (document.activeElement === el) return;
  el.value = value;
}
function markBad(key, msg) {
  $(`${key}-in`).classList.toggle("bad", !!msg);
  $(`${key}-err`).textContent = msg || "";
}

// ------------------------------------------------------------------ the count and the inputs

function renderAnswer() {
  $("lead").innerHTML = keepNumbers(linkRefs(v.lead));
  // Two lines: the times, then the ratio beside the play button.
  $("big").innerHTML = `<span class="b-t"><span class="nw">${esc(v.back_text)}</span> back, <span class="nw">${esc(v.down_text)}</span> down:</span> <span class="b-r nw">${esc(v.ratio_text)}</span>`;
  $("preset-line").innerHTML = st.preset === null
    ? `<span class="pl-you">${esc(v.preset_label)}</span>`
    : `<span class="pl-name">${keepNumbers(esc(v.preset_label))}</span>${NBSP}<span class="srcs">(${sref(v.preset_src)})</span>`;
  $("answer").dataset.custom = String(st.preset === null);
}

function renderInputs() {
  fieldText($("b-in"), `${v.back_field} s`);
  fieldText($("d-in"), `${v.down_field} s`);
  $("p-out").textContent = v.pause_field;
  const bms = roundHalfUp(st.back_s * 1000), dms = roundHalfUp(st.down_s * 1000);
  $("b-dn").disabled = bms <= BACK_MS[0];
  $("b-up").disabled = bms >= BACK_MS[1];
  $("d-dn").disabled = dms <= DOWN_MS[0];
  $("d-up").disabled = dms >= DOWN_MS[1];
  $("p-dn").disabled = st.pause_s <= PAUSE_S[0];
  $("p-up").disabled = st.pause_s >= PAUSE_S[1];
  $("l-on").setAttribute("aria-pressed", String(st.lock));
  $("l-off").setAttribute("aria-pressed", String(!st.lock));
  $("lock-note").textContent = st.lock
    ? "On: change one time and the other moves to keep the ratio. Turn it off to type two measured times."
    : "Off: each time moves alone.";
  $("m-full").setAttribute("aria-pressed", String(st.mode === "full"));
  $("m-putt").setAttribute("aria-pressed", String(st.mode === "putt"));
  $("s-tones").setAttribute("aria-pressed", String(st.sound === "tones"));
  $("s-beat").setAttribute("aria-pressed", String(st.sound === "beat"));
  $("preset-h").innerHTML = st.mode === "full"
    ? `Counts in frames at 30 fps${NBSP}<span class="srcs">(${sref("S5")}, ${sref("S6")})</span>`
    : `Putting, tour mean${NBSP}<span class="srcs">(${sref("S15")})</span>`;
  $("chips").dataset.n = String(v.chips.length);
  $("chips").innerHTML = v.chips.map((c) => {
    const [b, d] = presetTimes(c.key);
    const label = `${PRESET_INFO[c.key].label}: ${roundHalfUp(b, 2).toFixed(2)} s back, ${roundHalfUp(d, 2).toFixed(2)} s down`;
    return `<button type="button" class="chip" data-key="${c.key}" aria-pressed="${c.on}" aria-label="${esc(label)}">${esc(c.chip)}</button>`;
  }).join("");
  $("chips").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => setPreset(b.dataset.key)));
  $("chips-note").innerHTML = st.mode === "putt"
    ? `No chip or pitch count: no source measures one${NBSP}<span class="srcs">(${sref("G3")})</span>.`
    : "";
}

// ------------------------------------------------------------------ the visual count

function renderCount() {
  const b = st.back_s, d = st.down_s, total = b + d;
  const x1 = b / total;
  $("tk-back").style.width = pct(x1);
  $("tk-down").style.left = pct(x1);
  $("tk-down").style.width = pct(1 - x1);
  const xs = [0, x1, 1];
  const names = v.marks.map(([n], i) => `<span class="tk-l tk-l${i}" data-x="${xs[i]}">${esc(n)}</span>`);
  const times = v.marks.map(([, t], i) => `<span class="tk-l tk-l${i} nw" data-x="${xs[i]}">${esc(t)}</span>`);
  $("tk-names").innerHTML = names.join("");
  $("tk-times").innerHTML = times.join("");
  const ticks = xs.map((x) => `<span class="tk-mark" style="left:${pct(x)}"></span>`);
  if (st.sound === "beat") {
    for (let k = 1; k * d < total - 1e-9; k++) ticks.push(`<span class="tk-beat" style="left:${pct((k * d) / total)}"></span>`);
  }
  $("tk-ticks").innerHTML = ticks.join("");
  $("track").setAttribute("aria-label", `Visual count: ${v.marks.map(([n, t]) => `${n} at ${t}`).join(", ")}.`);
  $("count").dataset.sound = st.sound;
  $("vis-note").innerHTML = st.sound === "beat"
    ? `<span class="vn-big">${keepNumbers(esc(v.beat_line))}</span><span class="vn-sub">${keepNumbers(esc(v.beats_line))}</span>`
    : `<span class="vn-sub">${keepNumbers(esc(v.period_line))}</span>`;
  layoutMarks();
  renderPhase(null);
}

/** Mark labels: takeaway from the left edge, impact to the right edge, top centred on its mark and kept clear of both;
 *  when the downswing is too short for both labels, impact drops to a second line (playbook, tool 008: clear space). */
function layoutMarks() {
  for (const row of [$("tk-names"), $("tk-times")]) {
    const W = row.clientWidth;
    const [l0, l1, l2] = row.children;
    if (!W || !l2) continue;
    const w0 = l0.offsetWidth, w1 = l1.offsetWidth, w2 = l2.offsetWidth;
    const x1 = Number(l1.dataset.x) * W;
    l0.style.left = "0px";
    l2.style.left = `${W - w2}px`;
    l2.classList.remove("low");
    let left1 = Math.min(Math.max(x1 - w1 / 2, w0 + 8), W - w2 - 8 - w1);
    if (left1 < w0 + 8 || Math.abs(left1 + w1 / 2 - x1) > w1) {
      left1 = Math.max(w0 + 8, Math.min(x1 - w1 / 2, W - w1));
      l2.classList.add("low");
    }
    l1.style.left = `${left1}px`;
    row.classList.toggle("has-low", l2.classList.contains("low"));
  }
}

let raf = null;
let lastPhase = "";
function renderPhase(phase) {
  const word = phase === null
    ? (st.sound === "beat" ? "Press play: a steady beat, one downswing apart." : "Press play, then swing on the tones: takeaway, top, impact.")
    : phase;
  if (word !== lastPhase) {
    $("phase").textContent = word;
    lastPhase = word;
  }
  $("count").classList.toggle("is-playing", phase !== null);
}

function frame() {
  raf = null;
  const t = player.elapsed();
  if (t === null) return;
  const b = st.back_s, d = st.down_s;
  let phase, fill = 0;
  if (t < 0) phase = "Ready";
  else if (st.sound === "beat") {
    phase = `Beat ${Math.floor(t / d) % 4 + 1}`;
    fill = ((t % (b + d)) / (b + d));
  } else {
    const p = t % (b + d + st.pause_s);
    if (p < b) phase = "Backswing";
    else if (p < b + d) phase = "Downswing";
    else phase = "Pause, reset the club";
    fill = Math.min(p, b + d) / (b + d);
    if (p >= b + d) fill = 0;
  }
  renderPhase(phase);
  // With reduced motion the phase name carries the count and the fill stays still.
  $("tk-fill").style.width = reduced.matches ? "0%" : pct(fill);
  raf = requestAnimationFrame(frame);
}

function setPlaying(on) {
  $("play").setAttribute("aria-pressed", String(on));
  $("play-word").textContent = on ? "Stop" : "Play";
  $("play").setAttribute("aria-label", on ? "Stop the count" : `Play the count: ${v.count}`);
  if (on) {
    if (raf === null) raf = requestAnimationFrame(frame);
  } else {
    if (raf !== null) cancelAnimationFrame(raf);
    raf = null;
    $("tk-fill").style.width = "0%";
    renderPhase(null);
  }
}

// ------------------------------------------------------------------ where this sits

function renderWhere() {
  $("where-line").innerHTML = keepNumbers(linkRefs(v.where_line));
  const tMax = Math.max(1.5, Math.ceil((st.back_s + st.down_s) * 2) / 2);
  const tStep = tMax > 2 ? 1 : 0.5;
  const R0 = 1.5, R1 = 4.0;
  const rx = (r) => (Math.min(R1, Math.max(R0, r)) - R0) / (R1 - R0);
  const ticks = [];
  for (let s = 0; s <= tMax + 1e-9; s += tStep) ticks.push(s);
  $("w-taxis").innerHTML = ticks.map((s, i) => `<span class="ax${i === 0 ? " ax-first" : i === ticks.length - 1 ? " ax-last" : ""}" style="left:${pct(s / tMax)}">${i === ticks.length - 1 ? `${s.toFixed(1)} s` : s === 0 ? "0" : s.toFixed(1)}</span>`).join("");
  $("w-raxis").innerHTML = [2, 3].map((r) => `<span class="ax ax-guide" style="left:${pct(rx(r))}">${r} to 1</span>`).join("");
  const guides = [2, 3].map((r) => `<span class="w-guide" style="left:${pct(rx(r))}"></span>`).join("");
  $("w-body").innerHTML = v.rows.map((p) => {
    const src = p.src ? `${NBSP}<span class="srcs">(${sref(p.src)})</span>` : "";
    const back = `<span class="w-b" style="width:${pct(p.back_s / tMax)}"></span>`;
    const down = p.down_s === null
      ? `<span class="w-d" style="left:${pct(p.back_s / tMax)};width:${pct(p.down_lo_s / tMax)}"></span><span class="w-dr" style="left:${pct((p.back_s + p.down_lo_s) / tMax)};width:${pct((p.down_hi_s - p.down_lo_s) / tMax)}"></span>`
      : `<span class="w-d" style="left:${pct(p.back_s / tMax)};width:${pct(p.down_s / tMax)}"></span>`;
    const off = p.ratio > R1 ? " off-hi" : p.ratio < R0 ? " off-lo" : "";
    return `<div class="w-row${p.mine ? " mine" : ""} k-${p.kind}" role="row">
      <span class="w-name" role="cell"><b>${esc(p.label)}</b><span class="w-kind">${esc(p.kind_text)}${src}</span></span>
      <span class="w-time" role="cell"><span class="w-bar">${back}${down}</span><span class="w-tx">${keepNumbers(esc(p.times))}</span></span>
      <span class="w-ratio" role="cell"><span class="w-track">${guides}<span class="w-dot${off}" style="left:${pct(rx(p.ratio))}"></span></span><span class="w-tx">${esc(p.ratio_text)} to 1</span></span>
    </div>`;
  }).join("");
}

// ------------------------------------------------------------------ 3 to 1, coach

function renderRatio() {
  $("ratio-body").innerHTML = v.ratios.map((x) => {
    const tag = x.verified === "no" ? ` <span class="tag tag-unv">UNVERIFIED</span>` : "";
    const range = x.range ? `<span class="u">${esc(x.range)}</span>` : "";
    return `<tr class="${x.verified === "no" ? "unv" : ""}"><th scope="row">${esc(x.label)}${tag}</th><td class="num"><span class="nw">${esc(x.value)}</span>${range}</td><td class="src"><span class="srcs">(${sref(x.src)})</span></td></tr>`;
  }).join("");
}

function renderCoach() {
  $("coach-card").innerHTML = v.coach.map(([k, val]) => `<div class="co-row"><dt>${esc(k)}</dt><dd>${keepNumbers(linkRefs(val))}</dd></div>`).join("");
}

// ------------------------------------------------------------------ main loop

function update(restart = true) {
  v = pageView(st, ref);
  renderAnswer();
  renderInputs();
  renderCount();
  renderWhere();
  renderRatio();
  renderCoach();
  const q = urlFromState(st);
  const url = `${location.pathname}${q ? `?${q}` : ""}${location.hash}`;
  if (url !== `${location.pathname}${location.search}${location.hash}`) history.replaceState(null, "", url);
  if (restart && player.playing) player.play(st);
  if (player.playing) $("play").setAttribute("aria-label", `Stop the count`);
  else $("play").setAttribute("aria-label", `Play the count: ${v.count}`);
}

function setPreset(key) {
  st.preset = key;
  [st.back_s, st.down_s] = presetTimes(key);
  markBad("b", "");
  markBad("d", "");
  update();
}

function setTime(which, x) {
  if (st.lock) {
    [st.back_s, st.down_s] = lockedEdit(which, x, st.back_s, st.down_s);
  } else {
    const ms = roundHalfUp(x * 1000);
    if (which === "back") st.back_s = ms / 1000;
    else st.down_s = ms / 1000;
  }
  st.preset = null;
  update();
}

function bindTime(key, which, box) {
  const el = $(`${key}-in`);
  const lo = (box[0] / 1000).toFixed(2), hi = (box[1] / 1000).toFixed(2);
  el.addEventListener("input", () => {
    const m = NUM_RE.exec(el.value);
    const x = m ? Number(m[1]) : NaN;
    const ms = Number.isFinite(x) ? roundHalfUp(x * 1000) : NaN;
    const ok = Number.isFinite(ms) && ms >= box[0] && ms <= box[1];
    markBad(key, ok ? "" : `Type a time from ${lo} to ${hi} s.`);
    if (ok) setTime(which, ms / 1000);
  });
  el.addEventListener("blur", () => {
    markBad(key, "");
    update(false);
  });
  // A step moves to the next hundredth from the time on screen: 0.27 goes to 0.28 or 0.26.
  const step = (dir) => () => {
    const cur = which === "back" ? st.back_s : st.down_s;
    const h = roundHalfUp(cur, 2) * 100;
    const ms = Math.min(box[1], Math.max(box[0], roundHalfUp(h + dir) * 10));
    markBad(key, "");
    setTime(which, ms / 1000);
  };
  $(`${key}-dn`).addEventListener("click", step(-1));
  $(`${key}-up`).addEventListener("click", step(1));
}

function bind() {
  $("play").addEventListener("click", () => {
    if (player.playing) {
      player.stop();
      setPlaying(false);
      return;
    }
    try {
      player.play(st);
      setPlaying(true);
    } catch (e) {
      $("phase").textContent = "This browser cannot play sound. The visual count still runs with the times above.";
    }
  });
  bindTime("b", "back", BACK_MS);
  bindTime("d", "down", DOWN_MS);
  $("l-on").addEventListener("click", () => { st.lock = true; update(false); });
  $("l-off").addEventListener("click", () => { st.lock = false; update(false); });
  $("p-dn").addEventListener("click", () => { st.pause_s = Math.max(PAUSE_S[0], st.pause_s - 1); update(); });
  $("p-up").addEventListener("click", () => { st.pause_s = Math.min(PAUSE_S[1], st.pause_s + 1); update(); });
  $("s-tones").addEventListener("click", () => { st.sound = "tones"; update(); });
  $("s-beat").addEventListener("click", () => { st.sound = "beat"; update(); });
  const setMode = (m) => () => {
    if (st.mode === m) return;
    st.mode = m;
    setPreset(DEFAULT_PRESET[m]);
  };
  $("m-full").addEventListener("click", setMode("full"));
  $("m-putt").addEventListener("click", setMode("putt"));
  $("copy-btn").addEventListener("click", async () => {
    const q = urlFromState(st);
    try {
      await navigator.clipboard.writeText(`${location.origin}${location.pathname}${q ? `?${q}` : ""}`);
      $("copy-msg").textContent = "Link copied.";
    } catch (e) {
      $("copy-msg").textContent = "Copy the address bar to share.";
    }
  });
  let last = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === last) return;
    last = window.innerWidth;
    layoutMarks();
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutMarks);
}

async function start() {
  const r = await fetch(new URL("data/reference.json", import.meta.url));
  if (!r.ok) throw new Error(`reference.json: HTTP ${r.status}`);
  ref = await r.json();
  st = stateFromUrl(location.search);
  $("app").hidden = false;
  bind();
  update(false);
  $("app-loading").hidden = true;
  window.__tempoReady = true;
}

start().catch((e) => {
  $("app-loading").hidden = true;
  $("app-error").hidden = false;
  throw e;
});
