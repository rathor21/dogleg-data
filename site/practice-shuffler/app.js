/*
 * Tool 022, range session shuffler: the page. Reads the URL state, runs view.js on shuffler.js, and draws the next
 * shot, the setup, the strip, the scorecard and the print list. Every number comes from shuffler.js.
 */

import {
  BALLS, BALL_STEP, CLUBS, CLUB_KEYS, MAX_CLUBS, TARGET_LABEL, defaultOrder, defaultSeed, stateFromUrl, urlFromState,
} from "./shuffler.js";
import { pageView, sessionOf } from "./view.js";

const $ = (id) => document.getElementById(id);
const NBSP = "\u00a0";
let st = null;
let sess = null; // the shot list for st; rebuilt when the setup changes, not on a result
let v = null;
let wiped = null; // { state, from }: the session a setup change or a new session cleared, until the next result
let doneAt = 0;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/** Text to HTML: "(S15, S16)" becomes source links, and a number keeps its unit on its line. */
const rich = (s) => esc(s)
  .replace(/ ?\(((?:[SG]\d+(?:, )?)+)\)/g, (_, ids) => `${NBSP}<span class="srcs">(${ids.split(", ").map((n) => `<a class="sref" href="#${n.toLowerCase()}">${n}</a>`).join(", ")})</span>`)
  .replace(/(\d+) (balls?|clubs?|targets?|of|yd|m)\b/g, `$1${NBSP}$2`)
  .replace(/\bof (\d+)/g, `of${NBSP}$1`)
  .replace(/\d-(?:iron|wood)|50\u00a0yd pitch|Putt \d\u00a0m/g, '<span class="nw">$&</span>');

// ------------------------------------------------------------------ render

function renderAnswer() {
  $("ns-top").textContent = v.head_top;
  $("ns-club").textContent = v.head_club;
  $("ns-flag").textContent = v.head_flag;
  $("next-shot").classList.toggle("is-done", v.done);
  $("hm").hidden = v.done;
  $("done-acts").hidden = !v.done;
  $("tally-note").innerHTML = rich(v.tally_note);
  $("tally").innerHTML = rich(v.tally);
  $("undo-btn").hidden = !st.results;
}

function press(id, attr, value) {
  for (const b of $(id).querySelectorAll(`[data-${attr}]`)) b.setAttribute("aria-pressed", String([].concat(value).map(String).includes(b.dataset[attr])));
}

function renderSetup() {
  $("summary").innerHTML = rich(v.summary);
  press("ball-presets", "b", st.balls);
  press("targets", "v", st.targets);
  press("level", "v", st.level);
  press("order", "v", st.order);
  press("clubs", "c", st.clubs);
  if (document.activeElement !== $("balls-in")) $("balls-in").value = String(st.balls);
  $("balls-dn").disabled = st.balls <= BALLS[0];
  $("balls-up").disabled = st.balls >= BALLS[1];
  $("clubs-count").textContent = v.clubs_count;
  $("clubs-text").innerHTML = rich(v.clubs_text);
  $("order-note").innerHTML = rich(v.order_note);
  $("default-note").innerHTML = rich(v.default_note);
  $("seed").textContent = v.seed_text;
  const n = st.results.length;
  $("wipe").hidden = !n;
  $("wipe").textContent = n ? `A new setting starts a new list and clears your ${n === 1 ? "result" : `${n} results`}. You can bring ${n === 1 ? "it" : "them"} back.` : "";
}

function renderRestore() {
  for (const from of ["answer", "setup"]) {
    const box = $(`restore-${from}`);
    const on = !!wiped && wiped.from === from;
    box.hidden = !on;
    if (!on) {
      box.textContent = "";
      continue;
    }
    const n = wiped.state.results.length;
    box.innerHTML = `<span role="status">New list. Your last session had ${n} result${n === 1 ? "" : "s"}.</span><button type="button" class="btn" data-restore>Bring it back</button>`;
  }
}

const STATE_WORD = { hit: ", hit", miss: ", missed", next: ", next" };
function chip(b) {
  return `<li class="chip${b.state ? ` c-${b.state}` : ""}"${b.state === "next" ? ' aria-current="step"' : ""}><b>${b.n}</b> <span>${b.flag}</span>`
    + `${b.state ? `<span class="sr-only">${STATE_WORD[b.state]}</span>` : ""}</li>`;
}
function renderStrip() {
  $("strip-ctx").innerHTML = rich(v.strip_line);
  $("strip-note").innerHTML = rich(v.order_note);
  $("key").hidden = !st.results;
  $("key-next").hidden = v.done;
  $("app").classList.toggle("long", st.balls > 60);
  $("parts").innerHTML = v.parts.map((p) => {
    const runs = p.runs.map((r) => {
      const n = r.balls.length;
      const fit = n >= 10 ? "r-10" : n > 4 ? "r-5" : "r-1";
      return `<li class="run ${fit}" style="--n:${n}"><p class="run-h"><b>${esc(r.label)}</b>${r.size ? `<span>, ${esc(r.size)}</span>` : ""}</p>`
        + `<ol class="chips">${r.balls.map(chip).join("")}</ol></li>`;
    }).join("");
    return `<div class="part${p.start ? " part-start" : ""}"><h3 class="part-h"><b>${esc(p.title)}</b>${p.note ? ` <span>${rich(p.note)}</span>` : ""}</h3><ol class="runs">${runs}</ol></div>`;
  }).join("");
}

function renderScore() {
  $("score-ctx").innerHTML = rich(v.summary);
  const row = (r, cls) => `<tr${cls}><th scope="row">${esc(r.label)}</th>${r.empty
    ? `<td colspan="3" class="none">${esc(r.empty)}</td>`
    : `<td class="num">${r.hits}</td><td class="num">${r.balls}</td><td class="num">${r.pct}</td>`}</tr>`;
  $("score-body").innerHTML = v.card.rows.map((r) => row(r, "")).join("") + row(v.card.total, ' class="total"');
}

function renderWhy() {
  for (const tr of $("why-body").children) {
    const on = tr.dataset.level === st.level;
    tr.classList.toggle("you", on);
    tr.lastElementChild.innerHTML = on ? '<span class="you-tag">Your level</span>' : "";
  }
}

/** The printed shot list: one line per ball with a box to tick. Built with the setup, shown by @media print. */
function renderPrint() {
  $("print-list").innerHTML = `<h2>Range session: ${esc(v.summary)}</h2><p>${esc(v.clubs_text)}. ${esc(v.seed_text)}. Tick a box for each hit.</p>`
    + v.parts.map((p) => `<h3>${esc(p.title)}</h3><ol>${p.runs.flatMap((r) => r.balls.map((b) => `<li><i></i><b>${b.n}</b> ${esc(r.label)}, ${TARGET_LABEL[b.flag]}</li>`)).join("")}</ol>`).join("");
}

function writeUrl() {
  const url = `${location.pathname}?${urlFromState(st)}${location.hash}`;
  if (url !== `${location.pathname}${location.search}${location.hash}`) history.replaceState(null, "", url);
}

function update(newList) {
  if (newList) sess = sessionOf(st);
  v = pageView(st, sess);
  renderAnswer();
  renderSetup();
  renderRestore();
  renderStrip();
  renderScore();
  if (newList) {
    renderWhy();
    renderPrint();
  }
  writeUrl();
}

// ------------------------------------------------------------------ actions

function log(letter) {
  if (st.results.length >= st.balls) return;
  st.results += letter;
  wiped = null;
  update(false);
  if (v.done) {
    // Hit and Miss leave the page: keep the reader's place on the headline, away from New session
    doneAt = Date.now();
    $("next-shot").focus({ preventScroll: true });
  }
}
function undo() {
  st.results = st.results.slice(0, -1);
  update(false);
  if (!st.results) $("hit-btn").focus({ preventScroll: true });
}
/** Any setup change starts a new list at ball 1. The session it clears stays one tap away until the next result. */
function change(patch, from = "setup") {
  if (st.results) wiped = { state: st, from };
  st = { ...st, ...patch, results: "" };
  $("copy-msg").textContent = "";
  update(true);
}
function restore() {
  st = wiped.state;
  wiped = null;
  $("balls-err").textContent = "";
  $("balls-in").value = String(st.balls);
  update(true);
  $("next-shot").focus({ preventScroll: true });
}
/** Another seed of six digits or fewer, never the current one. */
function newSeed() {
  let s;
  do s = 1 + Math.floor(Math.random() * 999999);
  while (s === st.seed);
  return s;
}

function toggle(btn, panel, label) {
  const open = btn.getAttribute("aria-expanded") !== "true";
  btn.setAttribute("aria-expanded", String(open));
  if (panel) panel.hidden = !open;
  label.textContent = open ? "Close" : "Change";
  return open;
}

function bind() {
  $("hit-btn").addEventListener("click", () => log("h"));
  $("miss-btn").addEventListener("click", () => log("m"));
  $("undo-btn").addEventListener("click", undo);
  $("new-btn").addEventListener("click", () => {
    if (Date.now() - doneAt < 600) return; // the second half of a double tap on the last ball
    change({ seed: newSeed() }, "answer");
    $("next-shot").focus({ preventScroll: true });
  });
  $("app").addEventListener("click", (e) => e.target.closest("[data-restore]") && restore());

  $("fold").addEventListener("click", () => $("setup").classList.toggle("open", toggle($("fold"), null, $("fold-c"))));
  $("clubs-btn").addEventListener("click", () => toggle($("clubs-btn"), $("club-grid"), $("clubs-c")));

  const setBalls = (n) => {
    $("balls-err").textContent = "";
    $("balls-in").classList.remove("bad");
    $("balls-in").value = String(n);
    if (n !== st.balls) change({ balls: n });
  };
  $("ball-presets").addEventListener("click", (e) => {
    const b = e.target.closest("[data-b]");
    if (b) setBalls(Number(b.dataset.b));
  });
  $("balls-dn").addEventListener("click", () => setBalls(Math.max(BALLS[0], st.balls - BALL_STEP)));
  $("balls-up").addEventListener("click", () => setBalls(Math.min(BALLS[1], st.balls + BALL_STEP)));
  const bIn = $("balls-in");
  bIn.addEventListener("change", () => {
    const n = /^\s*\d{1,3}\s*$/.test(bIn.value) ? Number(bIn.value) : NaN;
    const ok = n >= BALLS[0] && n <= BALLS[1] && n % BALL_STEP === 0;
    bIn.classList.toggle("bad", !ok);
    if (ok) setBalls(n);
    else $("balls-err").textContent = `Type a number of balls from ${BALLS[0]} to ${BALLS[1]}, in steps of ${BALL_STEP}.`;
  });

  $("clubs").innerHTML = CLUBS.map(([k, label]) => `<button type="button" data-c="${k}" aria-pressed="false">${esc(label)}</button>`).join("");
  $("clubs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-c]");
    if (!b) return;
    const k = b.dataset.c;
    const on = st.clubs.includes(k);
    let err = "";
    if (on && st.clubs.length === 1) err = "Keep one club or more.";
    else if (!on && st.clubs.length === MAX_CLUBS) err = `${MAX_CLUBS} clubs is the most. Take one out first.`;
    $("clubs-err").textContent = err;
    if (!err) change({ clubs: CLUB_KEYS.filter((c) => (c === k ? !on : st.clubs.includes(c))) });
  });

  const seg = (id, fn) => $(id).addEventListener("click", (e) => {
    const b = e.target.closest("[data-v]");
    if (b && b.getAttribute("aria-pressed") !== "true") fn(b.dataset.v);
  });
  seg("targets", (x) => change({ targets: Number(x) }));
  // a reader still on the old level's starting order moves to the new level's; an order they picked stays
  seg("level", (x) => change({ level: x, order: st.order === defaultOrder(st.level) ? defaultOrder(x) : st.order }));
  seg("order", (x) => change({ order: x }));

  $("again-btn").addEventListener("click", () => {
    change({ seed: newSeed() });
    $("copy-msg").textContent = st.order === "blocked" ? "Blocked order stays the same for every seed." : "New order, same setup.";
  });
  $("print-btn").addEventListener("click", () => window.print());
  $("copy-btn").addEventListener("click", async () => {
    const link = `${location.origin}${location.pathname}?${urlFromState(st)}`;
    try {
      await navigator.clipboard.writeText(link);
      $("copy-msg").textContent = st.results ? "Link copied, results included." : "Link copied.";
    } catch {
      $("copy-msg").textContent = "Copy the address bar to share.";
    }
  });
  // Back to an entry an in-page source link left behind: its address holds an older state, so write the current one
  window.addEventListener("popstate", writeUrl);
}

function start() {
  st = stateFromUrl(location.search);
  if (st.seed === null) {
    const d = new Date();
    st.seed = defaultSeed(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }
  bind();
  update(true);
  $("app-loading").hidden = true;
  $("app").hidden = false;
  window.__shufflerReady = true;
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
