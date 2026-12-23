/*
 * The shots received page: reads the address and the controls, then puts the words from words.js on screen.
 * shots.js is the model. index.html holds the answer for a 15 index on the sample tee until this runs.
 */

import { flip, getIndex, numberField, setIndex, stepper } from "../assets/js/dd.js";
import { HOLE_PAR_RANGE, INDEX_RANGE, PAR_RANGE, RATING_RANGE, SLOPE_RANGE } from "./shots.js";
import { MAX_TEES, SAMPLE, formatOptions, goodIndexes, goodPars, index, readList, readState, toQuery, words } from "./words.js";

const $ = (id) => document.getElementById(id);
const TEE = { cr: RATING_RANGE, sr: SLOPE_RANGE, par: PAR_RANGE };
const range = (k) => (k === "sr" ? SLOPE_RANGE : TEE[k][st.n]);
let st, mine, theirs, own, other = null, drawn = false;
const boxes = {};

function put(id, html) {
  const el = $(id);
  const before = el.querySelector(".tile")?.textContent;
  if (el.innerHTML !== html) el.innerHTML = html;
  const tile = el.querySelector(".tile");
  if (drawn && tile && tile.textContent !== before) flip(tile);
}

function render() {
  const w = words(st);
  put("answer", w.answer());
  put("board", w.card());
  put("tee-table", w.tees());
  put("bar", w.bar());
  put("sums", w.sums());
  put("match-out", w.match());
  put("strip-list", w.strip());
  for (const [id, text] of Object.entries({ "card-title": w.cardTitle, "card-note": w.cardNote, "tees-note": w.teesNote, formula: w.formula, "strip-note": w.stripNote, "allow-now": w.allowNow })) $(id).textContent = text;
  for (const id of ["card-title", "board", "card-note", "bar", "sums"]) $(id).hidden = !w.ready;
  document.querySelector("#tees .table-wrap").hidden = !w.ready;
  $("tee-add").disabled = st.tees.length >= MAX_TEES;
  $("nine").textContent = st.n === 9 ? "Play 18 holes" : "Play 9 holes";
  $("pct-field").hidden = st.f !== "custom";
  $("plus-in").checked = st.i < 0;
  if (st.o !== null) $("o-plus").checked = st.o < 0;
  for (const tr of document.querySelectorAll("#allowances tr[data-f]")) {
    tr.classList.toggle("is-on", tr.dataset.f === w.allow.format);
    if (tr.dataset.f === "individual_stroke") tr.lastElementChild.textContent = w.allow.pct;
  }
  drawn = true;
  history.replaceState(history.state, "", `?${toQuery(st)}${location.hash}`);
}
const set = (patch) => { Object.assign(st, patch); render(); };

// ---------------------------------------------------------------- the card's stroke indexes and pars

function say(id, text) {
  $(`${id}-in`).setAttribute("aria-invalid", String(!!text));
  $(`${id}-error`).textContent = text;
  $(`${id}-error`).hidden = !text;
}
function readCard() {
  const [siText, hpText] = [$("si-in").value.trim(), $("hp-in").value.trim()];
  const si = readList(siText, st.n), hp = readList(hpText, st.n);
  const goodSi = si && goodIndexes(si, st.n), goodHp = goodSi && hp && goodPars(hp, si);
  const count = (text) => text.split(/[\s,;]+/).filter(Boolean).length;
  say("si", !siText || goodSi ? "" : count(siText) < st.n ? `${count(siText)} of ${st.n} holes so far.` : `Type ${st.n} different stroke indexes from 1 to 18, in hole order.`);
  say("hp", !hpText || goodHp ? "" : !goodSi ? "Type the stroke indexes first." : count(hpText) < st.n ? `${count(hpText)} of ${st.n} holes so far.` : `Type ${st.n} pars from ${HOLE_PAR_RANGE[0]} to ${HOLE_PAR_RANGE[1]}, in hole order.`);
  set({ si: goodSi ? si : null, hp: goodHp ? hp : null });
}

// ---------------------------------------------------------------- 18 or 9 holes, and other tees

function fillTee() {
  for (const k of ["cr", "sr", "par"]) {
    boxes[k].setRange(...range(k));
    boxes[k].set(st[k] === null ? "" : k === "cr" ? st[k].toFixed(Math.max(1, String(st[k]).split(".")[1]?.length ?? 0)) : String(st[k]));
    $(`${k}-in`).placeholder = st.n === 9 ? "9-hole" : "";
  }
}
function setHoles(n) {
  const now = { cr: st.cr, sr: st.sr, par: st.par };
  Object.assign(st, { n, si: null, hp: null, tees: [] }, other ?? (n === 18 ? SAMPLE : { cr: null, sr: null, par: null }));
  other = now;
  for (const id of ["si", "hp"]) { $(`${id}-in`).value = ""; say(id, ""); }
  fillTee();
  drawTees();
  render();
  scrollTo({ top: 0 });
  if (st.cr === null) $("cr-in").focus({ preventScroll: true });
}
function drawTees() {
  const names = { cr: "Course Rating", sr: "Slope Rating", par: "Par" };
  $("tee-edit").innerHTML = st.tees.map((t, k) => `<div class="tee-row" data-k="${k}"><p>Tee ${k + 2}</p>` +
    Object.entries(names).map(([key, name]) => `<label class="field"><span>${name}</span><input id="t${k}-${key}" data-key="${key}" type="text" inputmode="${key === "cr" ? "decimal" : "numeric"}" autocomplete="off"></label>`).join("") +
    `<button class="btn is-plain" type="button" data-remove aria-label="Remove tee ${k + 2}">Remove</button></div>`).join("");
  st.tees.forEach((t, k) => {
    for (const key of ["cr", "sr", "par"]) {
      numberField($(`t${k}-${key}`), { min: range(key)[0], max: range(key)[1], whole: key !== "cr", patient: true, onChange: (v) => { t[key] = v; render(); } }).set(t[key] ?? "");
    }
  });
}

try {
  st = readState(location.search, getIndex());
  $("f-in").innerHTML = formatOptions();
  $("f-in").value = st.f;
  $("sf-in").checked = st.sf;
  $("si-in").value = st.si?.join(" ") ?? "";
  $("hp-in").value = st.hp?.join(" ") ?? "";
  const [min, max] = INDEX_RANGE;
  mine = stepper($("index"), { value: st.i, min, max, decimals: 1, plus: true, label: "Handicap Index", onChange: (i) => { setIndex(i); set({ i }); } });
  for (const k of ["cr", "sr", "par"]) boxes[k] = numberField($(`${k}-in`), { min: range(k)[0], max: range(k)[1], whole: k !== "cr", patient: true, onChange: (v) => set({ [k]: v }) });
  fillTee();
  own = numberField($("pct-in"), { min: 1, max: 100, patient: true, onChange: (v) => { if (v !== null) set({ pct: v }); } });
  own.set(st.pct);
  theirs = numberField($("o-in"), { min, max, plus: true, patient: true, onChange: (o) => set({ o: $("o-plus").checked && o > 0 && -o >= min ? -o : o }) });
  theirs.set(st.o === null ? "" : index(st.o));
  $("f-in").addEventListener("change", (e) => set({ f: e.target.value }));
  $("sf-in").addEventListener("change", (e) => set({ sf: e.target.checked }));
  $("plus-in").addEventListener("change", (e) => { mine.set(e.target.checked ? -Math.min(-min, Math.abs(st.i)) : Math.abs(st.i)); render(); });
  $("o-plus").addEventListener("change", (e) => {
    if (st.o === null) return;
    st.o = e.target.checked ? -Math.min(-min, Math.abs(st.o)) : Math.abs(st.o);
    theirs.set(index(st.o));
    render();
  });
  $("nine").addEventListener("click", () => setHoles(st.n === 9 ? 18 : 9));
  for (const id of ["si-in", "hp-in"]) $(id).addEventListener("input", readCard);
  $("tee-add").addEventListener("click", () => { st.tees.push({ cr: null, sr: null, par: null }); drawTees(); render(); $(`t${st.tees.length - 1}-cr`).focus(); });
  $("tee-edit").addEventListener("click", (e) => {
    const row = e.target.closest("[data-remove]")?.closest("[data-k]");
    if (row) { st.tees.splice(Number(row.dataset.k), 1); drawTees(); render(); }
  });
  drawTees();
  render();
} catch (error) {
  $("app-error").hidden = false;
  throw error;
}
