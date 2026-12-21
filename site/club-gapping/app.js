/*
 * Tool 006 page: state, URL, rendering. The model is gapping.js on top of the
 * 004 ball flight model (site/ball-flight/flight.js, loaded unchanged).
 *
 * URL keys (CONTRACT.md): h handicap 0-30 (15), g m|w (m), s driver mph override,
 * c selected club (7i), off removed clubs, tg target gap yd (10), u us|metric (us),
 * h2 second handicap, coach 1 opens the coach panel.
 */

import { loadModel } from "/ball-flight/flight.js";
import { createGapping, loadGappingData } from "/club-gapping/gapping.js";

const YD_TO_M = 0.9144;
const MPH_TO_KMH = 1.609344;
const BANDS = [0, 5, 10, 15, 20, 25, 30];
const SHORT = { driver: "Driver", "3w": "3w", "5w": "5w", hybrid: "Hybrid", "3i": "3i", "4i": "4i", "5i": "5i", "6i": "6i", "7i": "7i", "8i": "8i", "9i": "9i", pw: "PW" };

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

let G; // the gapping model
const state = { h: 15, g: "m", s: null, c: "7i", off: [], tg: 10, u: "us", h2: null, coach: false };

// ---------------------------------------------------------------- formatting

const metric = () => state.u === "metric";
const distUnit = () => (metric() ? "m" : "yd");
const speedUnit = () => (metric() ? "km/h" : "mph");
const dist = (yd, d = 0) => (metric() ? yd * YD_TO_M : yd).toFixed(d);
const distU = (yd, d = 0) => `${dist(yd, d)} ${distUnit()}`;
function trim1(v) {
  const r = Math.round(v * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}
const speed = (mph) => trim1(metric() ? mph * MPH_TO_KMH : mph);
const speedU = (mph) => `${speed(mph)} ${speedUnit()}`;
const hcp = (h) => trim1(h);
const golfer = () => (state.g === "w" ? "women" : "men");
const golferName = () => (state.g === "w" ? "Women" : "Men");
const minus = (v) => (v < 0 ? "\u2212" + v.toString().slice(1) : v);
function gapText(yd) {
  const v = metric() ? yd * YD_TO_M : yd;
  const s = (Math.round(v * 10) / 10).toFixed(1);
  return minus(s === "-0.0" ? "0.0" : s);
}

// ---------------------------------------------------------------- URL state

function readUrl() {
  const q = new URLSearchParams(location.search);
  const num = (k) => {
    if (!q.has(k) || q.get(k) === "") return null;
    const v = Number(q.get(k));
    return Number.isFinite(v) ? v : null;
  };
  const h = num("h");
  if (h !== null) state.h = clamp(h, 0, 30);
  if (q.get("g") === "w") state.g = "w";
  const s = num("s");
  if (s !== null) state.s = clamp(s, 60, 125);
  const c = q.get("c");
  if (c && G.clubIds.includes(c)) state.c = c;
  const off = (q.get("off") || "").split(",").filter((x) => G.clubIds.includes(x));
  state.off = off.length >= G.clubIds.length ? [] : [...new Set(off)];
  const tg = num("tg");
  if (tg !== null) state.tg = clamp(tg, 8, 15);
  if (q.get("u") === "metric") state.u = "metric";
  const h2 = num("h2");
  if (h2 !== null) state.h2 = clamp(h2, 0, 30);
  state.coach = q.get("coach") === "1";
}

function urlQuery() {
  const q = [];
  q.push(`h=${state.h}`, `g=${state.g}`);
  if (state.s !== null) q.push(`s=${state.s}`);
  q.push(`c=${state.c}`);
  if (state.off.length) q.push(`off=${state.off.join(",")}`);
  if (state.tg !== 10) q.push(`tg=${state.tg}`);
  if (state.u !== "us") q.push(`u=${state.u}`);
  if (state.h2 !== null) q.push(`h2=${state.h2}`);
  if (state.coach) q.push("coach=1");
  return q.join("&");
}

function writeUrl() {
  const url = `${location.pathname}?${urlQuery()}${location.hash}`;
  try {
    history.replaceState(null, "", url);
  } catch (e) {
    /* file:// or a sandbox without history access */
  }
}

// ---------------------------------------------------------------- model reads

function bag() {
  return G.clubIds.filter((c) => !state.off.includes(c));
}

function compute() {
  const gol = golfer();
  const ds = G.driverSpeed(state.h, gol);
  const mph = state.s === null ? ds.mph : state.s;
  const rows = G.bagTable(mph, bag(), state.tg);
  let b = null;
  if (state.h2 !== null) {
    const ds2 = G.driverSpeed(state.h2, gol);
    b = { h: state.h2, ds: ds2, mph: ds2.mph, rows: G.bagTable(ds2.mph, bag(), state.tg) };
  }
  return { gol, a: { h: state.h, ds, mph, rows, entered: state.s !== null }, b };
}

function basisText(ds, gol, h) {
  const src = gol === "men" ? "S1" : "S2";
  const link = `<a href="#s${src.slice(1)}">${src}</a>`;
  if (ds.basis === "measured") {
    if (gol === "men" && h === G.bogeyHandicapMen) {
      return `<span class="tag tag-measured">measured</span> TrackMan bogey golfer, ${link}, placed at 20 (<a href="#s16">S16</a>)`;
    }
    return `<span class="tag tag-measured">measured</span> TrackMan, ${link}`;
  }
  if (ds.basis === "interpolated") {
    const bogey = gol === "men" && h > 14.5;
    return `<span class="tag tag-interp">interpolated</span> TrackMan, ${link}` +
      (bogey ? `; bogey golfer placed at 20 (<a href="#s16">S16</a>)` : "");
  }
  const last = gol === "men" ? "20" : "15";
  return `<span class="badge-modeled">modeled</span> TrackMan line (${link}) extended past ${last}` +
    (gol === "men" ? `; bogey at 20 (<a href="#s16">S16</a>)` : "");
}

// ---------------------------------------------------------------- controls

function buildControls() {
  $("band-chips").innerHTML = BANDS.map((b) => `<button type="button" class="chip" data-band="${b}" aria-pressed="false" aria-label="Handicap ${b}">${b}</button>`).join("");
  const opts = ['<option value="">Compare: off</option>'].concat(Array.from({ length: 31 }, (_, i) => `<option value="${i}">Compare with hcp ${i}</option>`));
  $("h2-sel").innerHTML = opts.join("");
  $("bag-chips").innerHTML = G.clubIds.map((c) => `<button type="button" class="chip chip-club" data-club="${c}" aria-pressed="true" aria-label="${esc(G.clubName(c))} in the bag">${SHORT[c]}</button>`).join("");

  $("h-range").addEventListener("input", (e) => set({ h: Number(e.target.value) }));
  $("band-chips").addEventListener("click", (e) => {
    const b = e.target.closest("[data-band]");
    if (b) set({ h: Number(b.dataset.band) });
  });
  $("g-seg").addEventListener("click", (e) => {
    const b = e.target.closest("[data-g]");
    if (b) set({ g: b.dataset.g });
  });
  $("u-seg").addEventListener("click", (e) => {
    const b = e.target.closest("[data-u]");
    if (b) set({ u: b.dataset.u });
  });
  $("h2-sel").addEventListener("change", (e) => set({ h2: e.target.value === "" ? null : Number(e.target.value) }));
  $("coach-btn").addEventListener("click", () => set({ coach: !state.coach }));
  $("s-range").addEventListener("input", (e) => {
    const v = Number(e.target.value);
    set({ s: metric() ? clamp(Math.round((v / MPH_TO_KMH) * 2) / 2, 60, 125) : v });
  });
  $("s-num").addEventListener("change", (e) => {
    let v = Number(e.target.value);
    if (!Number.isFinite(v) || e.target.value === "") return render();
    if (metric()) v = v / MPH_TO_KMH;
    set({ s: clamp(Math.round(v * 10) / 10, 60, 125) });
  });
  $("s-reset").addEventListener("click", () => set({ s: null }));
  $("tg-range").addEventListener("input", (e) => set({ tg: Number(e.target.value) }));
  $("bag-chips").addEventListener("click", (e) => {
    const b = e.target.closest("[data-club]");
    if (!b) return;
    const c = b.dataset.club;
    const off = state.off.includes(c) ? state.off.filter((x) => x !== c) : state.off.concat(c);
    if (off.length >= G.clubIds.length) return; // keep one club in the bag
    set({ off });
  });
  $("gchart").addEventListener("click", (e) => {
    const b = e.target.closest("[data-club]");
    if (b) set({ c: b.dataset.club });
  });
  $("bag-table").addEventListener("click", (e) => {
    const b = e.target.closest("[data-club]");
    if (b) set({ c: b.dataset.club });
  });
  $("copy-btn").addEventListener("click", copyLink);
  $("print-btn").addEventListener("click", () => window.print());
}

async function copyLink() {
  const url = `${location.origin}${location.pathname}?${urlQuery()}`;
  let ok = false;
  try {
    await navigator.clipboard.writeText(url);
    ok = true;
  } catch (e) {
    ok = false;
  }
  $("copy-status").textContent = ok ? "Link copied" : "Copy the address bar";
  setTimeout(() => ($("copy-status").textContent = ""), 2500);
}

function set(patch) {
  Object.assign(state, patch);
  render();
}

function syncControls(m) {
  const { a } = m;
  $("h-range").value = String(Math.round(state.h));
  $("h-out").textContent = hcp(state.h);
  $("h-range").setAttribute("aria-valuetext", `Handicap ${hcp(state.h)}`);
  for (const b of $("band-chips").children) b.setAttribute("aria-pressed", String(Number(b.dataset.band) === state.h));
  for (const b of $("g-seg").children) b.setAttribute("aria-pressed", String(b.dataset.g === state.g));
  for (const b of $("u-seg").children) b.setAttribute("aria-pressed", String(b.dataset.u === state.u));
  $("h2-sel").value = state.h2 === null ? "" : String(Math.round(state.h2));

  const hcpSpeed = speedU(a.ds.mph);
  $("speed-line").innerHTML = a.entered
    ? `Driver club speed <b class="num-ink">${speedU(a.mph)}</b>, your entry. The handicap speed is ${hcpSpeed}.`
    : `Driver club speed <b class="num-ink">${hcpSpeed}</b>: ${basisText(a.ds, m.gol, state.h)}.`;

  // coach panel
  $("coach-btn").setAttribute("aria-expanded", String(state.coach));
  $("coach-body").hidden = !state.coach;
  $("coach").classList.toggle("open", state.coach);
  $("coach-status").innerHTML = `${golferName()} &middot; handicap ${hcp(state.h)} &middot; driver <b class="num-ink">${speedU(a.mph)}</b> ${a.entered ? "(your entry)" : "(from the handicap)"}`;
  const sr = $("s-range");
  if (metric()) {
    sr.min = String(Math.ceil(60 * MPH_TO_KMH));
    sr.max = String(Math.floor(125 * MPH_TO_KMH));
    sr.step = "1";
    sr.value = String(Math.round(a.mph * MPH_TO_KMH));
  } else {
    sr.min = "60";
    sr.max = "125";
    sr.step = "0.5";
    sr.value = String(a.mph);
  }
  sr.setAttribute("aria-valuetext", speedU(a.mph));
  if (document.activeElement !== $("s-num")) $("s-num").value = speed(a.mph);
  $("s-unit").textContent = speedUnit();
  $("s-reset").disabled = !a.entered;
  $("tg-range").value = String(state.tg);
  $("tg-out").textContent = `${distU(state.tg, metric() ? 1 : 1).replace(".0 ", " ")}`;
  $("tg-range").setAttribute("aria-valuetext", $("tg-out").textContent);
  for (const b of $("bag-chips").children) {
    const inBag = !state.off.includes(b.dataset.club);
    b.setAttribute("aria-pressed", String(inBag));
  }
}

// ---------------------------------------------------------------- headline

function headlineBlock(m, side) {
  const gol = m.gol;
  const club = state.c;
  const name = G.clubName(club);
  const s = side === "b" ? m.b : m.a;
  const model = G.bagTable(s.mph, [club], state.tg)[0].carryYd;
  const ref = G.referenceCarry(club, s.h, gol);
  const tagB = side === "b" ? `<span class="series-key key-b" aria-hidden="true"></span>` : m.b ? `<span class="series-key key-a" aria-hidden="true"></span>` : "";
  const speedNote = side === "a" && s.entered ? `${speedU(s.mph)}, your entry` : speedU(s.mph);
  let html = `<p class="hl-kicker">${tagB}${esc(name)} &middot; ${golferName()} &middot; handicap ${hcp(s.h)}</p>`;
  if (ref) {
    const nearest = ref.band === s.h ? "" : " (nearest published band)";
    html += `<div class="hl-measured">
        <p class="hl-q">Shot Scope golfers at this level carry it</p>
        <p class="hl-big"><span class="hl-num">${dist(ref.yd)}</span><span class="hl-unit">${distUnit()}</span></p>
        <p class="hl-src"><span class="tag tag-measured">measured</span> ${esc(ref.label)}${nearest}, <a href="#s${ref.sourceId.slice(1)}">${ref.sourceId}</a></p>
      </div>
      <div class="hl-model">
        <p class="hl-model-num"><span class="hl-num2">${dist(model)}</span> ${distUnit()} <span class="badge-modeled">modeled</span></p>
        <p class="hl-model-src">Dogleg Data model at ${speedNote} driver speed</p>
      </div>`;
    const d = ref.yd - model;
    const word = d >= 0 ? "short of" : "past";
    html += `<p class="hl-short">The model runs <b>${dist(Math.abs(d))} ${distUnit()}</b> ${word} Shot Scope's ${club === "pw" ? "wedge" : "7-iron"} here. <a href="#sources">Why the model and Shot Scope differ</a>.</p>`;
    if (ref.note) html += `<p class="hl-note">${esc(ref.note)}</p>`;
  } else {
    const r7 = G.referenceCarry("7i", s.h, gol);
    const m7 = G.bagTable(s.mph, ["7i"], state.tg)[0].carryYd;
    const why = club === "pw" ? "Shot Scope's pitching wedge figures do not state a gender, and the page shows them for men only." : `Shot Scope publishes no ${name.toLowerCase()} carry by handicap.`;
    html += `<div class="hl-measured hl-only-model">
        <p class="hl-q">The model's carry at ${speedNote} driver speed</p>
        <p class="hl-big"><span class="hl-num">${dist(model)}</span><span class="hl-unit">${distUnit()}</span> <span class="badge-modeled">modeled</span></p>
        <p class="hl-src">${why}</p>
      </div>`;
    if (r7) {
      const d = r7.yd - m7;
      html += `<p class="hl-short">The model runs <b>${dist(Math.abs(d))} ${distUnit()}</b> ${d >= 0 ? "short of" : "past"} Shot Scope's measured 7-iron (${dist(r7.yd)} ${distUnit()}, ${esc(r7.label)}, ${r7.sourceId}) at this speed, so read these carries as low. <a href="#sources">Why</a>.</p>`;
    }
  }
  return `<div class="hl-block hl-${side}">${html}</div>`;
}

function renderHeadline(m) {
  const el = $("headline");
  el.classList.toggle("two", !!m.b);
  el.innerHTML = headlineBlock(m, "a") + (m.b ? headlineBlock(m, "b") : "");
}

// ---------------------------------------------------------------- chart

function niceMax(v) {
  const step = v > 150 ? 50 : 25;
  return Math.ceil(v / step) * step;
}

function renderChart(m) {
  const series = [{ key: "a", rows: m.a.rows, h: m.a.h, entered: m.a.entered, mph: m.a.mph }];
  if (m.b) series.push({ key: "b", rows: m.b.rows, h: m.b.h, entered: false, mph: m.b.mph });
  const maxYd = Math.max(...series.flatMap((s) => s.rows.map((r) => r.carryYd)));
  const unitMax = niceMax((metric() ? maxYd * YD_TO_M : maxYd) * 1.12);
  const pct = (yd) => (((metric() ? yd * YD_TO_M : yd) / unitMax) * 100).toFixed(3);
  const step = unitMax > 150 ? 50 : 25;

  const holeAt = 1.5 * state.tg;
  $("chart-caveat").innerHTML = `Target gap <b class="num-ink">${distU(state.tg, 1).replace(".0 ", " ")}</b>: <span class="flag flag-overlap">overlap</span> under ${distU(6)}, <span class="flag flag-hole">hole</span> over ${distU(holeAt, 1).replace(".0 ", " ")}. Flags come from a standard amateur set's lofts, not your own clubs.`;
  $("chart-legend").innerHTML = series.map((s) => `<span class="lg"><span class="series-key key-${s.key}" aria-hidden="true"></span>Handicap ${hcp(s.h)}, ${speedU(s.mph)}${s.entered ? " (your entry)" : ""}</span>`).join("");

  const byClub = new Map();
  for (const s of series) s.rows.forEach((r, i) => {
    if (!byClub.has(r.club)) byClub.set(r.club, {});
    byClub.get(r.club)[s.key] = { r, next: s.rows[i + 1] || null };
  });

  let html = `<div class="gc-head" aria-hidden="true"><span>Club</span><span>Carry, ${distUnit()}</span><span>Gap to next</span></div>`;
  for (const club of bag()) {
    const e = byClub.get(club);
    const sel = club === state.c;
    const lines = series.map((s) => {
      const { r, next } = e[s.key];
      const w = pct(r.carryYd);
      let tip = "";
      if (next) {
        const lo = Math.min(r.carryYd, next.carryYd);
        const hi = Math.max(r.carryYd, next.carryYd);
        const cls = r.gapYd < 0 ? "tip tip-neg" : `tip ${r.flag ? "tip-" + r.flag : ""}`;
        tip = `<span class="${cls}" style="left:${pct(lo)}%;width:${(pct(hi) - pct(lo)).toFixed(3)}%"></span>`;
      }
      const gapCell = next
        ? `<span class="gc-gap${r.flag ? " flagged" : ""}"><span class="gnum">${gapText(r.gapYd)}</span>${r.flag ? `<span class="flag flag-${r.flag}">${r.flag}</span>` : ""}</span>`
        : `<span class="gc-gap gc-last">last club</span>`;
      return `<span class="gc-line gc-${s.key}"><span class="gc-track"><span class="gc-bar" style="width:${w}%"></span>${tip}<span class="gc-val" style="left:${w}%">${dist(r.carryYd)}</span></span>${gapCell}</span>`;
    }).join("");
    const lbl = series.map((s) => {
      const { r, next } = e[s.key];
      return `handicap ${hcp(s.h)}: carry ${distU(r.carryYd)}` + (next ? `, gap to ${G.clubName(next.club)} ${gapText(r.gapYd)} ${distUnit()}${r.flag ? ", " + r.flag : ""}` : "");
    }).join("; ");
    html += `<button type="button" class="gc-row${sel ? " sel" : ""}${m.b ? " two" : ""}" data-club="${club}" aria-pressed="${sel}" aria-label="${esc(G.clubName(club))}, ${esc(lbl)}"><span class="gc-name">${SHORT[club]}</span><span class="gc-lines">${lines}</span></button>`;
  }
  let ticks = "";
  for (let v = 0; v <= unitMax; v += step) ticks += `<span class="tick" style="left:${((v / unitMax) * 100).toFixed(3)}%">${v}</span>`;
  html += `<div class="gc-axis" aria-hidden="true"><span></span><span class="gc-ticks">${ticks}</span><span></span></div>`;
  $("gchart").innerHTML = html;
}

// ---------------------------------------------------------------- table

function renderTable(m) {
  const gol = m.gol;
  const two = !!m.b;
  const refFor = (club, h) => G.referenceCarry(club, h, gol);
  const hA = hcp(m.a.h);
  let head = `<thead><tr><th scope="col" class="l">Club</th><th scope="col">Club speed<br> <span class="u">${speedUnit()}</span></th><th scope="col">Carry${two ? ` <span class="hk">hcp ${hA}</span>` : ""}<br> <span class="u">${distUnit()}</span></th><th scope="col">Gap to next${two ? ` <span class="hk">hcp ${hA}</span>` : ""}<br> <span class="u">${distUnit()}</span></th>`;
  if (two) head += `<th scope="col" class="colb">Carry <span class="hk">hcp ${hcp(m.b.h)}</span><br> <span class="u">${distUnit()}</span></th><th scope="col" class="colb">Gap to next <span class="hk">hcp ${hcp(m.b.h)}</span><br> <span class="u">${distUnit()}</span></th>`;
  head += `<th scope="col">Shot Scope${two ? ` <span class="hk">hcp ${hA}${two ? " / " + hcp(m.b.h) : ""}</span>` : ""}<br> <span class="u">${distUnit()}</span></th></tr>`;
  const basis = `<tr class="basis-row"><td class="l"><span class="sr-only">Basis</span></td><td><span class="badge-modeled">modeled</span></td><td><span class="badge-modeled">modeled</span></td><td><span class="badge-modeled">modeled</span></td>` +
    (two ? `<td class="colb"><span class="badge-modeled">modeled</span></td><td class="colb"><span class="badge-modeled">modeled</span></td>` : "") +
    `<td><span class="tag tag-measured">measured</span></td></tr></thead>`;
  const bRows = two ? new Map(m.b.rows.map((r) => [r.club, r])) : null;
  const body = m.a.rows.map((r) => {
    const sel = r.club === state.c;
    let spd = speed(r.clubSpeedMph);
    if (r.club === "driver") {
      const tag = m.a.entered ? `<span class="cell-tag">entry</span>` : m.a.ds.basis === "measured" ? `<span class="cell-tag t-meas">${gol === "men" ? "S1" : "S2"}</span>` : m.a.ds.basis === "interpolated" ? `<span class="cell-tag t-interp">interp. ${gol === "men" ? "S1" : "S2"}</span>` : `<span class="cell-tag t-mod">modeled</span>`;
      spd = `${spd}${tag}`;
    }
    const gapCell = (row) => row.gapYd === null ? `<span class="muted">last</span>` : `${gapText(row.gapYd)}${row.flag ? `<span class="flag flag-${row.flag}">${row.flag}</span>` : ""}`;
    const refCell = (h) => {
      const ref = refFor(r.club, h);
      return ref ? `${dist(ref.yd)}<span class="cell-tag t-meas"><a href="#s${ref.sourceId.slice(1)}">${ref.sourceId}</a> &middot; ${ref.band}</span>` : null;
    };
    let ss = refCell(m.a.h);
    if (two) {
      const sb = refCell(m.b.h);
      ss = ss || sb ? `${ss || "<span class='muted'>none</span>"}<br>${sb || "<span class='muted'>none</span>"}` : null;
    }
    let tr = `<tr class="${sel ? "sel" : ""}"><th scope="row" class="l"><button type="button" class="club-btn" data-club="${r.club}" aria-pressed="${sel}">${esc(G.clubName(r.club))}</button></th><td>${spd}</td><td class="strong">${dist(r.carryYd)}</td><td>${gapCell(r)}</td>`;
    if (two) {
      const rb = bRows.get(r.club);
      tr += `<td class="colb strong">${dist(rb.carryYd)}</td><td class="colb">${gapCell(rb)}</td>`;
    }
    tr += `<td>${ss || `<span class="muted" aria-label="none published">none</span>`}</td></tr>`;
    return tr;
  }).join("");
  $("bag-table").innerHTML = `<caption class="sr-only">Club speed, carry and gap to the next club for each club in the bag</caption>${head}${basis}<tbody>${body}</tbody>`;
  const off = state.off.length ? ` Out of the bag: ${state.off.map((c) => G.clubName(c)).join(", ")}.` : "";
  $("table-note").innerHTML = `Club speeds: the 004 amateur set scaled by driver speed / 94 mph. Shot Scope column: carry at the nearest published band (band handicap after the S-number); the PW series does not state a gender.${off}`;
  $("print-head").textContent = `${golferName()}, handicap ${hcp(m.a.h)}, driver ${speedU(m.a.mph)}${m.a.entered ? " (entered)" : ""}, target gap ${distU(state.tg, 1)}. ${location.origin}${location.pathname}?${urlQuery()}`;
}

// ---------------------------------------------------------------- why figure

function whyPair() {
  const h = Math.round(state.h);
  const other = h <= 12 ? 25 : 0;
  return h < other ? [h, other] : [other, h];
}

function renderWhy(m) {
  const gol = m.gol;
  const [lo, hi] = whyPair();
  const clubs = G.clubIds;
  const sA = G.driverSpeed(lo, gol);
  const sB = G.driverSpeed(hi, gol);
  const tA = G.bagTable(sA.mph);
  const tB = G.bagTable(sB.mph);
  const g = (t, c) => t.find((r) => r.club === c).gapYd;
  const longA = g(tA, "4i");
  const longB = g(tB, "4i");
  const shortA = g(tA, "8i");
  const shortB = g(tB, "8i");
  $("why-copy").innerHTML = `
    <p>Slower swings squeeze the long end of the bag. At handicap ${hi} (${gol}, ${speedU(sB.mph)} driver speed) the model puts <b>${gapText(longB)} ${distUnit()}</b> between the 4-iron and the 5-iron. At handicap ${lo} (${speedU(sA.mph)}) the same pair sits <b>${gapText(longA)} ${distUnit()}</b> apart.</p>
    <p>The short irons hold their spacing better: the 8-iron to 9-iron gap runs ${gapText(shortB)} ${distUnit()} at handicap ${hi} and ${gapText(shortA)} ${distUnit()} at handicap ${lo}. In the model, a long iron's low loft needs speed to get the ball up. Take speed away and it loses height and carry faster than the lofted club below it, so the two start to land together. That is how a slow swinger's 4-iron and 5-iron fly about the same distance.</p>`;

  // SVG, drawn at the container's width so the text stays at its real size.
  const host = $("why-svg");
  const W = Math.max(280, Math.round(host.clientWidth || 560));
  const H = W < 480 ? 260 : 300;
  const pad = { l: 44, r: 14, t: 14, b: 50 };
  const xs = clubs.slice(0, -1);
  const vals = [...xs.map((c) => g(tA, c)), ...xs.map((c) => g(tB, c))].map((v) => (metric() ? v * YD_TO_M : v));
  const yMax = Math.max(20, Math.ceil(Math.max(...vals) / 5) * 5);
  const yMin = Math.min(0, Math.floor(Math.min(...vals) / 5) * 5);
  const X = (i) => pad.l + (i * (W - pad.l - pad.r)) / (xs.length - 1);
  const Y = (v) => pad.t + ((yMax - v) * (H - pad.t - pad.b)) / (yMax - yMin);
  const conv = (v) => (metric() ? v * YD_TO_M : v);
  let svg = `<svg class="why-chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="why-title why-desc">
    <title id="why-title">Gap to the next club, handicap ${lo} and handicap ${hi}</title>
    <desc id="why-desc">The 4-iron to 5-iron gap is ${gapText(longA)} ${distUnit()} at handicap ${lo} and ${gapText(longB)} ${distUnit()} at handicap ${hi}. The long clubs lose the most spacing.</desc>`;
  for (let v = yMin; v <= yMax; v += 5) {
    svg += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${Y(v)}" y2="${Y(v)}"/><text class="tk" x="${pad.l - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  }
  const ov = conv(6);
  svg += `<line class="ov-line" x1="${pad.l}" x2="${W - pad.r}" y1="${Y(ov)}" y2="${Y(ov)}"/><text class="ov-text" x="${W - pad.r}" y="${Y(ov) + 13}" text-anchor="end">overlap below ${dist(6)} ${distUnit()}</text>`;
  xs.forEach((c, i) => {
    const lab = W < 480 ? SHORT[c].replace("Driver", "Dr").replace("Hybrid", "Hy") : SHORT[c];
    svg += `<text class="tk" x="${X(i)}" y="${H - pad.b + 16}" text-anchor="middle">${lab}</text>`;
  });
  svg += `<text class="ax" x="${(pad.l + W - pad.r) / 2}" y="${H - 8}" text-anchor="middle">Club, gap to the next club down</text>`;
  svg += `<text class="ax" transform="translate(12 ${(pad.t + H - pad.b) / 2}) rotate(-90)" text-anchor="middle">Gap, ${distUnit()}</text>`;
  const line = (t, cls) => {
    const pts = xs.map((c, i) => `${X(i).toFixed(1)},${Y(conv(g(t, c))).toFixed(1)}`);
    let s = `<polyline class="${cls}" points="${pts.join(" ")}"/>`;
    xs.forEach((c, i) => (s += `<circle class="${cls}-dot" cx="${X(i).toFixed(1)}" cy="${Y(conv(g(t, c))).toFixed(1)}" r="4"/>`));
    return s;
  };
  svg += line(tA, "ln-a") + line(tB, "ln-b");
  // direct labels at the 4-iron point, where the two lines sit apart
  const i4 = xs.indexOf("4i");
  const yA = Y(conv(longA));
  const yB = Y(conv(longB));
  const up = yA < yB;
  svg += `<text class="lbl lbl-a" x="${X(i4)}" y="${up ? yA - 10 : yA + 18}" text-anchor="middle">hcp ${lo}</text>`;
  svg += `<text class="lbl lbl-b" x="${X(i4)}" y="${up ? yB + 18 : yB - 10}" text-anchor="middle">hcp ${hi}</text>`;
  svg += "</svg>";
  host.innerHTML = svg;
  $("why-cap").innerHTML = `<span class="lg"><span class="series-key key-a" aria-hidden="true"></span>Handicap ${lo}, ${speedU(sA.mph)}</span> <span class="lg"><span class="series-key key-b dashed" aria-hidden="true"></span>Handicap ${hi}, ${speedU(sB.mph)}</span> Full bag, ${gol}, driver speed from the handicap. Dogleg Data model <span class="badge-modeled">modeled</span>`;
}

// ---------------------------------------------------------------- sources

function renderSources(m) {
  const gol = m.gol;
  const ref = G.references.find((r) => r.club === "7i" && r.golfer === gol);
  const rows = ref.bands.map(([band, yd]) => {
    const ds = G.driverSpeed(band, gol);
    const model = G.bagTable(ds.mph, ["7i"])[0].carryYd;
    return { band, yd, model, d: yd - model, mph: ds.mph };
  });
  const lowBands = rows.filter((r) => r.band <= 15);
  const minD = Math.min(...lowBands.map((r) => r.d));
  const maxD = Math.max(...lowBands.map((r) => r.d));
  $("short-copy").innerHTML = `The model's ${gol === "men" ? "men's" : "women's"} 7-iron runs <b>${dist(minD)} to ${dist(maxD)} ${distUnit()} short</b> of Shot Scope's measured 7-iron at handicaps 0 to 15 (<a href="#s${ref.source_id.slice(1)}">${ref.source_id}</a>). The page shows the measured number as the answer and the model beside it.`;
  $("short-table").innerHTML = `<caption class="sr-only">Shot Scope 7-iron against the model, by handicap band</caption><thead><tr><th scope="col" class="l">Handicap</th><th scope="col">Driver<br> <span class="u">${speedUnit()}</span></th><th scope="col">Shot Scope<br> <span class="u">${distUnit()}</span></th><th scope="col">Model<br> <span class="u">${distUnit()}</span></th><th scope="col">Short by<br> <span class="u">${distUnit()}</span></th></tr></thead><tbody>${rows
    .map((r) => `<tr><th scope="row" class="l">${r.band}</th><td>${speed(r.mph)}</td><td>${dist(r.yd)}</td><td>${dist(r.model)}</td><td class="strong">${minus(dist(r.d))}</td></tr>`)
    .join("")}</tbody>`;
  if (gol === "men") {
    const pw = G.references.find((r) => r.club === "pw");
    const ds = pw.bands.filter(([b]) => b <= 15).map(([b, yd]) => yd - G.bagTable(G.driverSpeed(b, "men").mph, ["pw"])[0].carryYd);
    $("short-pw").innerHTML = `The pitching wedge runs ${dist(Math.min(...ds))} to ${dist(Math.max(...ds))} ${distUnit()} under Shot Scope's figures at handicaps 0 to 15 (<a href="#s6">S6</a>, gender not stated in the source).`;
  } else {
    $("short-pw").textContent = "Women: same set, lofts and attack angles as the men's amateur preset, driven by TrackMan's women's driver speeds (S2). Shot Scope gives women's carry for the 7-iron only (S5).";
  }
}

// ---------------------------------------------------------------- render

function render() {
  const m = compute();
  syncControls(m);
  renderHeadline(m);
  renderChart(m);
  renderTable(m);
  renderWhy(m);
  renderSources(m);
  writeUrl();
}

let lastW = 0;
function onResize() {
  const w = $("why-svg").clientWidth;
  if (Math.abs(w - lastW) > 4) {
    lastW = w;
    renderWhy(compute());
  }
}

async function main() {
  const [model, data] = await Promise.all([loadModel(), loadGappingData()]);
  G = createGapping(model, data);
  readUrl();
  buildControls();
  $("app-loading").hidden = true;
  $("app").hidden = false;
  render();
  lastW = $("why-svg").clientWidth;
  window.__gapReady = true;
  if (typeof ResizeObserver === "function") new ResizeObserver(onResize).observe($("why-svg"));
  if (state.coach && !location.hash && window.matchMedia("(max-width: 699px)").matches) {
    $("coach").scrollIntoView({ block: "start" });
  }
}

main().catch((e) => {
  console.error(e);
  $("app-loading").hidden = true;
  $("app-error").hidden = false;
});
