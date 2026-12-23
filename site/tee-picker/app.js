/*
 * The tee picker page: reads the address and the controls, then puts the words from words.js on screen.
 * tees.js is the model. index.html holds the answer for a 225-yard drive until this runs. The address keys
 * d, g, hb, y, n, p4, hi, cr, sl, par and m are in view.js. Every length is kept in yards.
 */

import { flip, getIndex, numberField, setIndex, stepper } from "../assets/js/dd.js";
import { drawTees } from "../assets/js/pictures/tees.js";
import { INDEX_RANGE, PAR_RANGE, RATING_RANGE, SLOPE_RANGE } from "../shots-received/shots.js";
import { DRIVE_INPUT, MAX_SETS, PAR4_INPUT, SET_YARDS, band } from "./tees.js";
import { NAME_MAX, YD_M, cleanName, defaultName, driveOf, parseQuery, toQuery } from "./view.js";
import { groupOf, indexIn, words } from "./words.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const clamp = (x, [lo, hi]) => Math.min(hi, Math.max(lo, x));
const shown = (yd) => (st.m ? Math.round(yd * YD_M) : Number(yd.toFixed(1)));
const yards = (x) => (st.m ? x / YD_M : x);
const limits = ([lo, hi]) => (st.m ? { min: Math.ceil(lo * YD_M), max: Math.floor(hi * YD_M) } : { min: lo, max: hi });

let st, mine, drive, hcp, hi, hole, before = null, showIndex, drawn = false;

function put(id, html) {
  const el = $(id);
  const was = el.querySelector(".tile")?.textContent;
  if (el.innerHTML !== html) el.innerHTML = html;
  const tile = el.querySelector(".tile");
  if (drawn && tile && tile.textContent !== was) flip(tile);
}

function render() {
  const w = words({ ...st, hi: mine });
  put("answer", w.answer());
  put("ladder-table", w.ladder());
  put("hc-out", w.handicap());
  put("coach-card", w.coach());
  for (const [id, text] of Object.entries({ "picture-note": w.pictureNote, "ladder-note": w.ladderNote, "ap-lead": w.approachLead, longleaf: w.longleaf })) $(id).textContent = text;
  if (hole) hole(w.picture); else hole = drawTees($("hole"), w.picture);
  st.y.forEach((_, i) => {
    const row = $(`set-${i}`), a = w.approach[i];
    row.classList.toggle("is-on", w.verdicts[i].on);
    row.querySelector("p").textContent = w.verdicts[i].text + (w.verdicts[i].on ? (w.verdicts[i].fits ? ". Play this one." : ". The closest you have.") : "");
    for (const tr of [$(`ap-${i}`), $(`hc-${i}`)]) { tr.classList.toggle("is-on", a.on); tr.querySelector("th").textContent = a.name; }
    $(`p4-${i}`).placeholder = a.hint;
    $(`left-${i}`).textContent = a.left;
    $(`club-${i}`).textContent = a.club;
    $(`ch-${i}`).innerHTML = w.exact[i];
  });
  $("add-set").disabled = w.full;
  $("no-drive").textContent = st.hb ? "Type my own drive" : "I don't know my drive";
  $("no-drive").setAttribute("aria-expanded", String(!!st.hb));
  $("average").hidden = !st.hb;
  $("plus-in").checked = mine < 0;
  for (const b of $("who").children) b.setAttribute("aria-pressed", String(b.dataset.who === st.g));
  for (const b of $("units").children) b.setAttribute("aria-pressed", String((b.dataset.unit === "m") === st.m));
  drawn = true;
  const rated = showIndex || [...st.cr, ...st.sl, ...st.par].some((x) => x !== null);
  history.replaceState(history.state, "", `?${toQuery({ ...st, hi: rated ? mine : null })}`.replace(/^\?$/, location.pathname) + location.hash);
}

// ---------------------------------------------------------------- the drive, or an average for it

function showDrive() {
  const { min, max } = limits(DRIVE_INPUT);
  drive.setRange(min, max, shown(driveOf(st).yd));
}
function makeDrive() {
  $("drive").innerHTML = "";
  const { min, max } = limits(DRIVE_INPUT);
  drive = stepper($("drive"), { value: shown(driveOf(st).yd), min, max, step: 5, decimals: st.m ? 0 : 1, label: "Drive", onChange: (x) => { Object.assign(st, { d: clamp(yards(x), DRIVE_INPUT), hb: null }); render(); } });
}
function useAverage() {
  st.d = null;
  st.hb = groupOf(st.g, hcp.value);
  showDrive();
  render();
}
/** One index for the whole page. The two boxes that show it move together. */
function setMine(i) {
  mine = i;
  showIndex = true;
  setIndex(i);
  if (hi.value !== i) hi.setRange(...INDEX_RANGE, i);
  if (hcp.value !== i) hcp.setRange(...INDEX_RANGE, i);
  if (st.hb) useAverage(); else render();
}

// ---------------------------------------------------------------- the sets on the card

function change(i, key, value) {
  st.custom = true;
  st[key][i] = value;
  render();
}
/** Builds the three lists that have a row for each set. Runs when a set comes or goes, or the units change. */
function drawSets() {
  const box = (id, label, mode = "decimal") => `<input id="${id}" type="text" inputmode="${mode}" autocomplete="off" aria-label="${esc(label)}">`;
  $("set-list").innerHTML = st.y.map((_, i) => `<div class="set-row" id="set-${i}"><label class="field"><span>Name</span><input id="nm-${i}" type="text" maxlength="${NAME_MAX}" autocomplete="off" spellcheck="false" value="${esc(st.n[i])}"></label>` +
    `<label class="field"><span>Length</span><input id="yd-${i}" type="text" inputmode="numeric" autocomplete="off"></label><button class="btn is-plain" type="button" data-remove="${i}" aria-label="Remove ${esc(st.n[i])}"${st.y.length < 2 ? " disabled" : ""}>Remove</button><p></p></div>`).join("");
  $("ap-body").innerHTML = st.y.map((_, i) => `<tr id="ap-${i}"><th scope="row"></th><td>${box(`p4-${i}`, `${st.n[i]}, par 4 length`)}</td><td id="left-${i}"></td><td id="club-${i}"></td></tr>`).join("");
  $("hc-body").innerHTML = st.y.map((_, i) => `<tr id="hc-${i}"><th scope="row"></th><td>${box(`cr-${i}`, `${st.n[i]}, Course Rating`)}</td><td>${box(`sl-${i}`, `${st.n[i]}, Slope Rating`, "numeric")}</td><td>${box(`par-${i}`, `${st.n[i]}, par`, "numeric")}</td><td id="ch-${i}"></td></tr>`).join("");
  const wire = (id, range, key, i, whole, length) => numberField($(id), { ...(length ? limits(range) : { min: range[0], max: range[1] }), whole, patient: true, onChange: (v) => { st[key][i] = v === null ? null : length ? clamp(yards(v), range) : v; render(); } })
    .set(st[key][i] === null ? "" : length ? shown(st[key][i]) : st[key][i]);
  st.y.forEach((_, i) => {
    $(`nm-${i}`).addEventListener("input", (e) => change(i, "n", cleanName(e.target.value) || defaultName(i, true)));
    numberField($(`yd-${i}`), { ...limits(SET_YARDS), patient: true, onChange: (v) => { if (v !== null) change(i, "y", clamp(yards(v), SET_YARDS)); } }).set(shown(st.y[i]));
    wire(`p4-${i}`, PAR4_INPUT, "p4", i, false, true);
    wire(`cr-${i}`, RATING_RANGE[18], "cr", i, false);
    wire(`sl-${i}`, SLOPE_RANGE, "sl", i, true);
    wire(`par-${i}`, PAR_RANGE[18], "par", i, true);
  });
}
const LISTS = ["y", "n", "p4", "cr", "sl", "par"];
function editSets(patch) {
  patch();
  drawSets();
  render();
}
function setUnits(m) {
  st.m = m;
  for (const e of document.querySelectorAll(".unit-word, #drive-unit")) e.textContent = m ? "meters" : "yards";
  for (const e of document.querySelectorAll(".unit-short")) e.textContent = m ? "m" : "yd";
  makeDrive();
  drawSets();
}

try {
  st = parseQuery(location.search.slice(1));
  showIndex = st.hi !== null;
  mine = st.hi ?? getIndex();
  setUnits(st.m);
  const index = { min: INDEX_RANGE[0], max: INDEX_RANGE[1], decimals: 1, plus: true, onChange: setMine };
  hi = stepper($("hi"), { ...index, value: mine, label: "Handicap Index" });
  hcp = stepper($("hcp"), { ...index, value: st.hb ? indexIn(st.hb, mine) : mine, label: "Handicap" });
  $("no-drive").addEventListener("click", () => {
    if (!st.hb) { before = st.d; useAverage(); return; }
    Object.assign(st, { hb: null, d: before });
    showDrive();
    render();
    $("drive").querySelector("input").focus();
  });
  for (const b of $("who").children) b.addEventListener("click", () => { st.g = b.dataset.who; useAverage(); });
  for (const b of $("units").children) b.addEventListener("click", () => { setUnits(b.dataset.unit === "m"); render(); });
  $("plus-in").addEventListener("change", (e) => setMine(e.target.checked ? -Math.min(-INDEX_RANGE[0], Math.abs(mine)) : Math.abs(mine)));
  $("add-set").addEventListener("click", () => {
    if (st.y.length >= MAX_SETS) return;
    editSets(() => {
      st.custom = true;
      st.y.push(clamp(Math.round(band(driveOf(st).yd).mid_yd / 100) * 100, SET_YARDS));
      st.n.push(defaultName(st.y.length - 1, true));
      for (const k of LISTS.slice(2)) st[k].push(null);
    });
    $(`nm-${st.y.length - 1}`).select();
  });
  $("reset-sets").addEventListener("click", () => editSets(() => { const fresh = parseQuery(""); for (const k of ["custom", ...LISTS]) st[k] = fresh[k]; }));
  $("set-list").addEventListener("click", (e) => {
    const at = e.target.closest("[data-remove]")?.dataset.remove;
    if (at === undefined || st.y.length < 2) return;
    editSets(() => { st.custom = true; for (const k of LISTS) st[k].splice(Number(at), 1); });
  });
  render();
} catch (error) {
  $("app-error").hidden = false;
  throw error;
}
