/*
 * Tool 013, tee picker: the page. Reads the URL state, runs view.js on tees.js, and draws the answer,
 * the tee sets with their verdicts, the band ladder, the approach table, the handicap panel and the
 * first tee card.
 */

import { CHART, RA_DRIVE_YD, DRIVE_INPUT, SET_YARDS, PAR4_INPUT, MAX_SETS, band } from "./tees.js";
import {
  parseQuery, toQuery, pageView, driveOf, defaultName, cleanName, fmt, MINUS, YD_M, BAND_LABEL, NAME_MAX,
} from "./view.js";
import { INDEX_RANGE, SLOPE_RANGE, RATING_RANGE, PAR_RANGE } from "../shots-received/shots.js";

const $ = (id) => document.getElementById(id);
let st = null;
let hbOpen = false;

// ------------------------------------------------------------------ helpers

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}
const NUM_RE = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;
function parseNum(s) {
  const t = String(s).trim().replace(MINUS, "-").replace(/[\s,]/g, "");
  if (!NUM_RE.test(t)) return null;
  const x = Number(t);
  return Number.isFinite(x) ? x : null;
}
const sref = (n) => `<a class="sref" href="#s${n.toLowerCase()}">S${n}</a>`;
/** Turn "S5" or "S10b" references in view texts into links. A bracketed "(S5)" stays on one line (the .srcs span). */
const linkRefs = (s) => esc(s).replace(/(\()?\bS(\d{1,2}[a-z]?)\b(\))?/g, (_, o, n, c) => (o && c ? `<span class="srcs">(${sref(n)})</span>` : `${o || ""}${sref(n)}${c || ""}`));
const round6 = (x) => Number(x.toFixed(6));
const toYd = (x) => (st.m ? round6(x / YD_M) : x);
const shown = (yd) => (st.m ? yd * YD_M : yd);
const rangeText = (r) => (st.m ? `${Math.ceil(r[0] * YD_M)} to ${Math.floor(r[1] * YD_M)} m` : `${r[0]} to ${r[1]} yd`);
const inRange = (x, r) => x !== null && x >= r[0] - 1e-9 && x <= r[1] + 1e-9;
const clampTo = (x, r) => Math.min(Math.max(x, r[0]), r[1]);

function fieldText(el, value) {
  if (document.activeElement === el) return;
  el.value = value;
}
function markBad(el, errEl, msg) {
  el.classList.toggle("bad", !!msg);
  if (errEl) errEl.textContent = msg || "";
}
function makeCustom() {
  if (st.custom) return;
  st.n = st.n.map((n) => n);
  st.custom = true;
}

// ------------------------------------------------------------------ answer

function renderAnswer(v) {
  const tag = $("band-tag");
  tag.className = "tag " + (v.band_kind === "modeled" ? "tag-model" : "tag-src");
  tag.innerHTML = v.band_kind === "modeled" ? "modeled" : v.band_kind === "top" ? `chart top row, ${sref("1")}` : `chart row, ${sref("1")}`;
  $("band-big").textContent = v.band_text;
  $("band-u").textContent = v.unit;
  const cls = v.sets[v.pick].status === "in" ? "v-in" : v.sets[v.pick].status === "short" ? "v-short" : "v-long";
  $("ans-pick").innerHTML = `<span class="pk-k">${v.any_in ? "Play" : "Nearest"}</span><span class="pk-name">${esc(v.pick_name)}</span>`
    + `<span class="pk-len">${esc(v.pick_len_text)} ${esc(v.unit)}</span><span class="chip-v ${cls}">${esc(v.pick_verdict_text)}</span>`;
  $("ans-head").textContent = v.headline;
  $("ans-proof").innerHTML = linkRefs(v.proof);
}

function renderDrive(v) {
  fieldText($("d-in"), v.drive_field);
  $("d-unit").textContent = v.unit;
  const d = driveOf(st).yd;
  $("d-dn").disabled = d <= DRIVE_INPUT[0];
  $("d-up").disabled = d >= DRIVE_INPUT[1];
  $("d-dn").setAttribute("aria-label", `Shorter drive, 5 ${v.unit} down`);
  $("d-up").setAttribute("aria-label", `Longer drive, 5 ${v.unit} up`);
  $("d-src").innerHTML = v.drive_src === "band"
    ? linkRefs(`${v.drive_text} ${v.unit} is the ${v.hb_text} (S7), not your own drive.`)
    : "";
  $("m-off").setAttribute("aria-pressed", String(!st.m));
  $("m-on").setAttribute("aria-pressed", String(st.m));
  // handicap fallback
  $("hb-toggle").setAttribute("aria-expanded", String(hbOpen));
  $("hb-panel").hidden = !hbOpen;
  $("g-men").setAttribute("aria-pressed", String(st.g === "men"));
  $("g-women").setAttribute("aria-pressed", String(st.g === "women"));
  const chips = $("hb-chips");
  const keys = Object.keys(RA_DRIVE_YD[st.g]);
  if (chips.dataset.g !== st.g || chips.dataset.m !== String(st.m)) {
    chips.innerHTML = keys.map((k) => `<button type="button" data-k="${esc(k)}" aria-pressed="false">${esc(BAND_LABEL[k])}<span class="chip-yd">${esc(fmt(shown(RA_DRIVE_YD[st.g][k]), 1))}</span></button>`).join("");
    chips.dataset.g = st.g;
    chips.dataset.m = String(st.m);
  }
  for (const b of chips.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.k === st.hb));
}

// ------------------------------------------------------------------ tee sets

function buildSetRows() {
  const list = $("set-list");
  list.innerHTML = st.y.map((_, i) => `<div class="set-row" role="listitem" id="set-${i}">
      <input type="text" class="txt-in nm-in" id="nm-${i}" maxlength="${NAME_MAX}" autocomplete="off" spellcheck="false" aria-label="Name of set ${i + 1}">
      <input type="text" class="txt-in yd-in" id="yd-${i}" inputmode="decimal" autocomplete="off" spellcheck="false" aria-label="Length of set ${i + 1}">
      <div class="set-v" id="sv-${i}"></div>
      <button type="button" class="rm-b" id="rm-${i}" aria-label="Remove set ${i + 1}">&times;</button>
    </div>`).join("");
  list.dataset.n = String(st.y.length);
  st.y.forEach((_, i) => {
    const nm = $(`nm-${i}`), yd = $(`yd-${i}`);
    nm.addEventListener("input", () => {
      makeCustomNames();
      st.n[i] = cleanName(nm.value) || defaultName(i, st.custom);
      update();
    });
    nm.addEventListener("blur", () => update());
    yd.addEventListener("input", () => {
      const x = parseNum(yd.value);
      const ok = x !== null && inRange(toYd(x), SET_YARDS);
      markBad(yd, null, ok ? "" : "bad");
      yd.title = ok ? "" : `Type ${rangeText(SET_YARDS)}.`;
      if (!ok) return;
      makeCustom();
      st.y[i] = clampTo(toYd(x), SET_YARDS);
      update();
    });
    yd.addEventListener("blur", () => { markBad(yd, null, ""); yd.title = ""; update(); });
    $(`rm-${i}`).addEventListener("click", () => removeSet(i));
  });
}
// Names typed over a default card stay with their lengths once the card turns custom.
function makeCustomNames() {
  if (!st.custom) makeCustom();
}
function removeSet(i) {
  if (st.y.length <= 1) return;
  makeCustom();
  for (const k of ["y", "n", "p4", "cr", "sl", "par"]) st[k].splice(i, 1);
  update();
}
function addSet() {
  if (st.y.length >= MAX_SETS) return;
  makeCustom();
  const b = band(driveOf(st).yd);
  st.y.push(clampTo(Math.round(b.mid_yd / 100) * 100, SET_YARDS));
  st.n.push(defaultName(st.y.length - 1, true));
  for (const k of ["p4", "cr", "sl", "par"]) st[k].push(null);
  update();
}

function renderSets(v) {
  if ($("set-list").dataset.n !== String(st.y.length)) buildSetRows();
  $("sets-u").textContent = `18 holes, ${v.unit}`;
  v.sets.forEach((s, i) => {
    const row = $(`set-${i}`);
    row.classList.toggle("pick", s.pick);
    fieldText($(`nm-${i}`), s.name);
    fieldText($(`yd-${i}`), s.yards_field);
    $(`nm-${i}`).setAttribute("aria-label", `Name of set ${i + 1}`);
    $(`yd-${i}`).setAttribute("aria-label", `${s.name} length, 18 holes, ${v.unit}`);
    const cls = s.status === "in" ? "v-in" : s.status === "short" ? "v-short" : "v-long";
    $(`sv-${i}`).innerHTML = `<span class="chip-v ${cls}">${esc(s.verdict_text)}</span>${s.pick ? `<span class="pick-mark">${v.any_in ? "play this set" : "nearest set"}</span>` : ""}`;
    $(`rm-${i}`).disabled = st.y.length <= 1;
    $(`rm-${i}`).setAttribute("aria-label", `Remove ${s.name}`);
  });
  $("add-set").disabled = st.y.length >= MAX_SETS;
}

// ------------------------------------------------------------------ ladder

function niceStep(span, px) {
  for (const s of [500, 1000, 2000, 2500, 5000]) if ((s / span) * px >= 52) return s;
  return 5000;
}
function renderLadder(v) {
  const lad = $("lad");
  const yds = st.y;
  const lo = Math.floor(Math.min(CHART[0][1], ...yds) / 500) * 500;
  const hi = Math.ceil(Math.max(CHART[CHART.length - 1][2], ...yds) / 500) * 500;
  const x = (yd) => `${(((yd - lo) / (hi - lo)) * 100).toFixed(3)}%`;
  const b = band(driveOf(st).yd);
  const setLines = yds.map((y, i) => `<span class="lad-set${v.sets[i].pick ? " pick" : ""}" style="left:${x(y)}"></span>`).join("");
  const dash = (t) => esc(t).replace(" to ", "\u2013");
  const rows = CHART.map((r, i) => ({ drive: r[0], lo: r[1], hi: r[2], v: v.ladder[i] }));
  const html = [`<div class="lad-row lad-head" aria-hidden="true"><span class="lad-d">${esc(v.unit === "m" ? "m" : "yd")}</span><span></span><span class="lad-b">18 holes</span></div>`];
  const yourRow = v.ladder_yours
    ? `<div class="lad-row yours${v.ladder_yours.note === "modeled" ? " modeled" : ""}"><span class="lad-d">${esc(v.ladder_yours.drive_text)}</span><div class="lad-track"><span class="lad-band" style="left:${x(b.lo_yd)};width:${x(lo + b.hi_yd - b.lo_yd)}"></span>${setLines}</div><span class="lad-b">${dash(v.ladder_yours.band_text)}<small>${esc(v.ladder_yours.note)}</small></span></div>`
    : "";
  let placed = !yourRow;
  for (const r of rows) {
    if (!placed && b.drive_yd < r.drive) {
      html.push(yourRow);
      placed = true;
    }
    html.push(`<div class="lad-row${r.v.yours ? " yours" : ""}"><span class="lad-d">${esc(r.v.drive_text)}</span><div class="lad-track"><span class="lad-band" style="left:${x(r.lo)};width:${x(lo + r.hi - r.lo)}"></span>${setLines}</div><span class="lad-b">${dash(r.v.band_text)}</span></div>`);
  }
  if (!placed) html.push(yourRow);

  // axis ticks in the shown unit, then set labels in lanes so none collide
  lad.innerHTML = html.join("") + `<div class="lad-row lad-axis" aria-hidden="true"><span></span><div class="lad-track" id="lad-axis">${setLines}</div><span></span></div>`
    + `<div class="lad-row lad-labels" aria-hidden="true"><span></span><div class="lad-track" id="lad-lbls"></div><span></span></div>`;
  const axis = $("lad-axis");
  const px = axis.getBoundingClientRect().width || 200;
  const sLo = shown(lo), sHi = shown(hi);
  const step = niceStep(sHi - sLo, px);
  const ticks = [];
  for (let t = Math.ceil(sLo / step) * step; t <= sHi + 1e-9; t += step) ticks.push(`<span class="lad-tick" style="left:${(((t - sLo) / (sHi - sLo)) * 100).toFixed(3)}%">${esc(fmt(t, 0))}</span>`);
  axis.insertAdjacentHTML("beforeend", ticks.join(""));

  // Set labels under the axis. Where labels would collide they step down in lanes, each ending at its own line
  // (a staircase), and a leader runs from the axis down to the label. Shorter sets take the upper lanes, so no
  // leader passes behind another label. A label may hang left over the blank drive column.
  const order = yds.map((y, i) => i).sort((a, c) => yds[a] - yds[c]);
  const roomLeft = 44;
  const one = order.map((i) => `${v.sets[i].name} ${v.sets[i].yards_text}`.length * 7.3 + 10);
  const cxs = order.map((i) => ((yds[i] - lo) / (hi - lo)) * px);
  const fits = order.every((_, k) => k === 0 || cxs[k] - one[k] / 2 >= cxs[k - 1] + one[k - 1] / 2 + 6)
    && cxs[0] - one[0] / 2 >= -roomLeft && cxs[cxs.length - 1] + one[one.length - 1] / 2 <= px;
  const boxes = []; // { left, right, cx, lane }
  const out = [];
  const leads = [];
  order.forEach((i, k) => {
    const w = one[k], cx = cxs[k];
    let left = fits ? cx - w / 2 : cx - w, align = fits ? "" : " r";
    if (left < -roomLeft) { left = cx; align = " l"; }
    const right = left + w;
    // the lowest lane where this label hits no label, covers no deeper leader, and whose own leader clears every label above it
    let lane = 0;
    while (lane < boxes.length && boxes.some((p) => (p.lane === lane && p.left < right + 6 && left < p.right + 6)
      || (p.lane > lane && p.cx >= left && p.cx <= right)
      || (p.lane < lane && cx >= p.left && cx <= p.right))) lane++;
    boxes.push({ left, right, cx, lane });
    (out[lane] ||= []).push(`<span class="lad-lbl${align}${v.sets[i].pick ? " pick" : ""}" style="left:${x(yds[i])}"><b>${esc(v.sets[i].name)}</b> ${esc(v.sets[i].yards_text)}</span>`);
    leads.push(`<span class="lad-lead${v.sets[i].pick ? " pick" : ""}" style="left:${x(yds[i])};height:calc(${lane} * 1.5rem + .15rem)"></span>`);
  });
  $("lad-lbls").innerHTML = leads.join("") + Array.from(out, (l) => `<div class="lad-lane">${(l || []).join("")}</div>`).join("");
  $("ladder-ctx").textContent = v.ladder_caption;
  lad.setAttribute("aria-label", `Tee It Forward chart rows from 100 to 275 yd with your drive marked. ${v.ladder_caption} `
    + v.sets.map((s) => `${s.name} ${s.yards_text} ${v.unit}, ${s.verdict_text}`).join("; ") + ".");
}

// ------------------------------------------------------------------ approach

function buildApproachRows() {
  const body = $("ap-body");
  body.innerHTML = st.y.map((_, i) => `<tr id="ap-${i}"><th scope="row"><span class="s-name" id="ap-nm-${i}"></span><span class="s-len" id="ap-len-${i}"></span></th>`
    + `<td><input type="text" class="txt-in p4-in" id="p4-${i}" inputmode="decimal" autocomplete="off" spellcheck="false"><span class="p4-kind" id="p4k-${i}"></span></td>`
    + `<td class="num" id="ap-left-${i}"></td><td><span class="club" id="ap-club-${i}"></span></td></tr>`).join("");
  body.dataset.n = String(st.y.length);
  st.y.forEach((_, i) => {
    const el = $(`p4-${i}`);
    el.addEventListener("input", () => {
      if (el.value.trim() === "") {
        st.p4[i] = null;
        markBad(el, null, "");
        return update();
      }
      const x = parseNum(el.value);
      const ok = x !== null && inRange(toYd(x), PAR4_INPUT);
      markBad(el, null, ok ? "" : "bad");
      el.title = ok ? "" : `Type ${rangeText(PAR4_INPUT)}, or clear it for the default.`;
      if (!ok) return;
      st.p4[i] = clampTo(toYd(x), PAR4_INPUT);
      update();
    });
    el.addEventListener("blur", () => { markBad(el, null, ""); el.title = ""; update(); });
  });
}
function renderApproach(v) {
  if ($("ap-body").dataset.n !== String(st.y.length)) buildApproachRows();
  $("approach-ctx").innerHTML = linkRefs(v.approach_lead);
  $("ap-u1").textContent = v.unit;
  $("ap-u2").textContent = v.unit;
  v.approach.forEach((a, i) => {
    $(`ap-${i}`).classList.toggle("pick", a.pick);
    $(`ap-nm-${i}`).textContent = a.name;
    $(`ap-len-${i}`).innerHTML = `${esc(a.yards_text)} ${esc(v.unit)}${a.pick ? ` <span class="pick-mark">${v.any_in ? "pick" : "nearest"}</span>` : ""}`;
    const el = $(`p4-${i}`);
    fieldText(el, a.par4_field);
    el.setAttribute("aria-label", `${a.name} par 4 length, ${v.unit}`);
    const k = $(`p4k-${i}`);
    k.textContent = a.par4_kind;
    k.className = `p4-kind ${a.par4_default ? "k-def" : "k-typed"}`;
    $(`ap-left-${i}`).textContent = a.left_text;
    const c = $(`ap-club-${i}`);
    c.className = `club ${a.state === "club" && a.partial ? "partial" : a.state}`;
    c.innerHTML = esc(a.club_text) + (a.state === "club" && !a.partial ? `<small>carries ${esc(a.club_carry_text)} ${esc(v.unit)}</small>` : "");
  });
  $("longleaf").innerHTML = linkRefs(v.longleaf);
}

// ------------------------------------------------------------------ handicap

function parseIndex(s) {
  const t = String(s).trim().replace(MINUS, "-");
  if (t === "") return { empty: true };
  const v = parseNum(t);
  if (v === null) return { bad: true };
  const x = /^\+/.test(t) ? -Math.abs(v) : v; // a plus Index enters the formula as a negative number
  return inRange(x, INDEX_RANGE) ? { x: x === 0 ? 0 : x } : { bad: true };
}
function buildHandicapRows() {
  const body = $("hc-body");
  body.innerHTML = st.y.map((_, i) => `<tr id="hc-${i}"><th scope="row"><span class="s-name" id="hc-nm-${i}"></span></th>`
    + `<td><input type="text" class="txt-in cr-in" id="cr-${i}" inputmode="decimal" autocomplete="off" spellcheck="false"></td>`
    + `<td><input type="text" class="txt-in sl-in" id="sl-${i}" inputmode="numeric" autocomplete="off" spellcheck="false"></td>`
    + `<td><input type="text" class="txt-in par-in" id="par-${i}" inputmode="numeric" autocomplete="off" spellcheck="false"></td>`
    + `<td class="num" id="hc-ch-${i}"></td><td class="num" id="hc-chg-${i}"></td></tr>`).join("");
  body.dataset.n = String(st.y.length);
  const checks = {
    cr: (x) => inRange(x, RATING_RANGE[18]),
    sl: (x) => x !== null && x === Math.floor(x) && inRange(x, SLOPE_RANGE),
    par: (x) => x !== null && x === Math.floor(x) && inRange(x, PAR_RANGE[18]),
  };
  const hint = { cr: `Course Rating ${RATING_RANGE[18][0]} to ${RATING_RANGE[18][1]}`, sl: `Slope ${SLOPE_RANGE[0]} to ${SLOPE_RANGE[1]}`, par: `Par ${PAR_RANGE[18][0]} to ${PAR_RANGE[18][1]}` };
  st.y.forEach((_, i) => {
    for (const k of ["cr", "sl", "par"]) {
      const el = $(`${k}-${i}`);
      el.addEventListener("input", () => {
        if (el.value.trim() === "") {
          st[k][i] = null;
          markBad(el, null, "");
          return update();
        }
        const x = parseNum(el.value);
        const ok = checks[k](x);
        markBad(el, null, ok ? "" : "bad");
        el.title = ok ? "" : `Type a ${hint[k]}.`;
        st[k][i] = ok ? x : null;
        update();
      });
      el.addEventListener("blur", () => { markBad(el, null, ""); el.title = ""; update(); });
    }
  });
}
/** What an empty Course Handicap cell still needs, as a short prompt. */
function needText(i) {
  const miss = [st.cr[i] === null && "rating", st.sl[i] === null && "Slope", st.par[i] === null && "par"].filter(Boolean);
  if (miss.length) return `Type ${miss.length > 1 ? `${miss.slice(0, -1).join(", ")} and ${miss[miss.length - 1]}` : miss[0]}`;
  return "Type your Index";
}
function renderHandicap(v) {
  if ($("hc-body").dataset.n !== String(st.y.length)) buildHandicapRows();
  fieldText($("hi-in"), v.hi_text);
  v.handicap.forEach((h, i) => {
    $(`hc-${i}`).classList.toggle("pick", h.pick);
    $(`hc-nm-${i}`).textContent = h.name;
    fieldText($(`cr-${i}`), h.cr_field);
    fieldText($(`sl-${i}`), h.sl_field);
    fieldText($(`par-${i}`), h.par_field);
    $(`cr-${i}`).setAttribute("aria-label", `${h.name} Course Rating`);
    $(`sl-${i}`).setAttribute("aria-label", `${h.name} Slope Rating`);
    $(`par-${i}`).setAttribute("aria-label", `${h.name} par`);
    $(`hc-ch-${i}`).innerHTML = h.ready ? `${esc(h.ch_round_text)}<small>${esc(h.ch_text)}</small>` : `<span class="hc-need">${esc(needText(i))}</span>`;
    $(`hc-chg-${i}`).textContent = h.change_text;
  });
  $("hc-lines").innerHTML = v.handicap_lines.map((l) => `<p>${linkRefs(l)}</p>`).join("");
  $("hc-rule").innerHTML = linkRefs(v.rule_text);
}

// ------------------------------------------------------------------ coach card

function renderCoach(v) {
  // One <div> per row (valid in a <dl>): the row carries the rule, so label and value share one rule and one baseline.
  $("coach-card").innerHTML = v.coach.map(([k, val], i) => `<div class="cc-row"><dt>${esc(k)}</dt><dd${i === 2 ? ' class="big-dd"' : ""}>${esc(val)}</dd></div>`).join("");
}

// ------------------------------------------------------------------ main loop

function update() {
  const v = pageView(st);
  renderAnswer(v);
  renderDrive(v);
  renderSets(v);
  renderLadder(v);
  renderApproach(v);
  renderHandicap(v);
  renderCoach(v);
  const q = toQuery(st);
  const url = `${location.pathname}${q ? `?${q}` : ""}${location.hash}`;
  if (url !== `${location.pathname}${location.search}${location.hash}`) history.replaceState(null, "", url);
}

function bind() {
  const d = $("d-in");
  d.addEventListener("input", () => {
    const x = parseNum(d.value);
    const ok = x !== null && inRange(toYd(x), DRIVE_INPUT);
    markBad(d, $("d-err"), ok ? "" : `Type ${rangeText(DRIVE_INPUT)}.`);
    if (!ok) return;
    st.d = clampTo(toYd(x), DRIVE_INPUT);
    st.hb = null;
    update();
  });
  d.addEventListener("blur", () => { markBad(d, $("d-err"), ""); update(); });
  const stepBy = (dir) => () => {
    const cur = shown(driveOf(st).yd);
    const n = dir > 0 ? Math.floor(cur / 5 + 1e-9) + 1 : Math.ceil(cur / 5 - 1e-9) - 1;
    st.d = clampTo(toYd(n * 5), DRIVE_INPUT);
    st.hb = null;
    markBad(d, $("d-err"), "");
    update();
  };
  $("d-dn").addEventListener("click", stepBy(-1));
  $("d-up").addEventListener("click", stepBy(1));
  $("m-off").addEventListener("click", () => { st.m = false; update(); });
  $("m-on").addEventListener("click", () => { st.m = true; update(); });
  $("hb-toggle").addEventListener("click", () => { hbOpen = !hbOpen; update(); });
  const group = (g) => () => {
    st.g = g;
    if (st.hb && !Object.prototype.hasOwnProperty.call(RA_DRIVE_YD[g], st.hb)) st.hb = null;
    update();
  };
  $("g-men").addEventListener("click", group("men"));
  $("g-women").addEventListener("click", group("women"));
  $("hb-chips").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-k]");
    if (!b) return;
    if (st.hb === b.dataset.k) st.hb = null;
    else {
      st.hb = b.dataset.k;
      st.d = null;
    }
    markBad(d, $("d-err"), "");
    update();
  });
  $("add-set").addEventListener("click", addSet);
  $("reset-sets").addEventListener("click", () => {
    const fresh = parseQuery("");
    for (const k of ["custom", "y", "n", "p4", "cr", "sl", "par"]) st[k] = fresh[k];
    update();
  });
  $("copy-btn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      $("copy-msg").textContent = "Link copied.";
    } catch (e) {
      $("copy-msg").textContent = "Copy the address bar to share.";
    }
  });
  const hi = $("hi-in");
  hi.addEventListener("input", () => {
    const r = parseIndex(hi.value);
    markBad(hi, $("hi-err"), r.bad ? `Type an Index from +${Math.abs(INDEX_RANGE[0]).toFixed(1)} to ${INDEX_RANGE[1].toFixed(1)}.` : "");
    if (r.bad) return;
    st.hi = r.empty ? null : r.x;
    update();
  });
  hi.addEventListener("blur", () => { markBad(hi, $("hi-err"), ""); update(); });
  let last = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === last) return;
    last = window.innerWidth;
    renderLadder(pageView(st));
  });
}

function start() {
  st = parseQuery(location.search.slice(1));
  hbOpen = st.hb !== null;
  $("app").hidden = false;
  bind();
  update();
  $("app-loading").hidden = true;
  window.__teeReady = true;
}

try {
  start();
} catch (e) {
  $("app-loading").hidden = true;
  $("app-error").hidden = false;
  throw e;
}
