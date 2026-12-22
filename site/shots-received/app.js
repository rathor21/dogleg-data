/*
 * Tool 009 page: how many shots do I get? Renders the converter from the model in shots.js.
 * Every number on screen is computed here from shots.js (the port of shots.py). The text
 * builders below mirror page_view() in analysis/009-shots-received/export.py, which writes the
 * same strings to results/published.json. Contract: analysis/009-shots-received/CONTRACT.md, "The page".
 */
import * as M from "/shots-received/shots.js";

const SAMPLE = { cr: 73.1, sr: 132, par: 72 }; // S9 sample ratings, par 72 assumed
const SMALL_FIELD_PLAYERS = 30; // S3 note, Interpretation C/1
const STRIP_MAX = 36;
const MAX_EXTRA_TEES = 3;
const MINUS = "\u2212";
const DEFAULT_F = "individual_stroke";

const FORMAT_LABELS = {
  individual_stroke: "individual stroke play",
  individual_stableford: "individual Stableford",
  individual_par_bogey: "individual par or bogey",
  individual_max_score: "individual maximum score",
  fourball_stroke: "four-ball stroke play",
  fourball_stableford: "four-ball Stableford",
  fourball_par_bogey: "four-ball par or bogey",
  singles_match: "singles match play",
  fourball_match: "four-ball match play",
};
const FORMAT_GROUPS = [
  ["Stroke play", ["individual_stroke", "individual_stableford", "individual_par_bogey", "individual_max_score", "fourball_stroke", "fourball_stableford", "fourball_par_bogey"]],
  ["Match play", ["singles_match", "fourball_match"]],
];
const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven"];
const ORDINALS = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"];

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- formatting (mirrors export.py)
const tenths = (x) => Math.floor(Math.abs(x) * 10 + 0.5 + 1e-9);
const fmt1 = (x) => { const k = tenths(x); return `${Math.floor(k / 10)}.${k % 10}`; };
const fmtIndex = (i) => (i < 0 && tenths(i) ? "+" : "") + fmt1(i);
const fmtCh = fmtIndex;
const fmtPart = (x) => { const k = tenths(x); return k === 0 ? "0.0" : (x > 0 ? "+" : MINUS) + fmt1(x); };
const fmtPct = (a) => { const k = tenths(a * 100); return k % 10 === 0 ? String(k / 10) : `${Math.floor(k / 10)}.${k % 10}`; };
const shotsWord = (n) => (n === 1 ? `${n} shot` : `${n} shots`);
const fmtRating = (r) => (Number.isInteger(r) ? r.toFixed(1) : String(r));
const fmtPh = (p) => (p < 0 ? `+${-p}` : String(p));

function compress(nums, desc = false) {
  const s = [...nums].sort((a, b) => (desc ? b - a : a - b));
  const step = desc ? -1 : 1;
  const runs = [];
  for (const v of s) {
    if (runs.length && v === runs[runs.length - 1][1] + step) runs[runs.length - 1][1] = v;
    else runs.push([v, v]);
  }
  const parts = [];
  for (const [a, b] of runs) {
    if (a === b) parts.push(String(a));
    else if (Math.abs(b - a) === 1) parts.push(String(a), String(b));
    else parts.push(`${a} to ${b}`);
  }
  return parts.length === 1 ? parts[0] : parts.slice(0, -1).join(", ") + " and " + parts[parts.length - 1];
}
function whereText(strokes, si, unitPl, unitSi) {
  const groups = new Map();
  strokes.forEach((k, i) => { if (k) { const a = Math.abs(k); if (!groups.has(a)) groups.set(a, []); groups.get(a).push(si[i]); } });
  if (!groups.size) return "";
  const keys = [...groups.keys()].sort((a, b) => b - a);
  const unit = (l) => (l.length === 1 ? unitSi : unitPl);
  if (keys.length === 1) {
    const l = groups.get(keys[0]);
    return keys[0] === 1 ? `on ${unit(l)} ${compress(l)}` : `${keys[0]} on ${unit(l)} ${compress(l)}`;
  }
  const [hi, lo] = keys;
  return `${hi} on ${unit(groups.get(hi))} ${compress(groups.get(hi))} and ${lo} on ${compress(groups.get(lo))}`;
}
const joinWhere = (w) => (w.startsWith("on ") ? " " + w : ": " + w);
function cardText(strokes, si, unitPl, unitSi) {
  const total = strokes.reduce((a, b) => a + b, 0);
  if (total === 0) return "No shots on any hole.";
  const give = total < 0;
  const mags = strokes.map(Math.abs);
  const q = Math.min(...mags);
  const top = si.filter((_, i) => mags[i] === q + 1);
  const unit = top.length === 1 ? unitSi : unitPl;
  const noun = q === 1 ? "shot" : "shots";
  const verb = give ? " given back" : "";
  if (q === 0) return `${give ? "One shot given back" : "One shot"} on ${unit} ${compress(top, give)}.`;
  if (!top.length) return `${WORDS[q]} ${noun}${verb} on every hole.`;
  return `${WORDS[q]} ${noun}${verb} on every hole and a ${ORDINALS[q + 1]} on ${unit} ${compress(top, give)}.`;
}

// ---------------------------------------------------------------- state
const S = {
  i: 15.0, n: 18,
  tee: { 18: { ...SAMPLE }, 9: { cr: null, sr: null, par: null } },
  f: DEFAULT_F, pct: 100, sf: false,
  si: null, hp: null, siText: "", hpText: "",
  tees: [], // {cr, sr, par} as text, for the editor
  o: null,
};
const bad = new Set(); // input ids holding a value the model rejects

const curTee = () => S.tee[S.n];
function allowanceNow() {
  return S.f === "custom" ? S.pct / 100 : M.allowance(S.f, S.sf);
}
function formatPhrase() {
  const a = allowanceNow();
  if (S.f === "custom") return `at a custom allowance (${fmtPct(a)}%)`;
  const extra = S.f === "individual_stroke" && S.sf ? ", field under 30 players" : "";
  return `in ${FORMAT_LABELS[S.f]} (${fmtPct(a)}%${extra})`;
}
const isSample = () => S.n === 18 && curTee().cr === SAMPLE.cr && curTee().sr === SAMPLE.sr && curTee().par === SAMPLE.par;

function teeOk(cr, sr, par, n) {
  try { M.courseHandicap(0, cr, sr, par, n); return true; } catch { return false; }
}
function validTees() {
  const out = [];
  for (const t of S.tees) {
    const cr = parseNum(t.cr), sr = parseNum(t.sr), par = parseNum(t.par);
    if (cr !== null && sr !== null && par !== null && teeOk(cr, sr, par, S.n)) out.push({ cr, sr, par });
  }
  return out;
}

// ---------------------------------------------------------------- the view (mirrors export.page_view)
function view() {
  const n = S.n, t = curTee();
  if (t.cr === null || t.sr === null || t.par === null) return { complete: false };
  const a = allowanceNow();
  const b = M.breakdown(S.i, t.cr, t.sr, t.par, n);
  const ch = b.course_handicap;
  const ph = M.playingHandicap(ch, a);
  const ph100 = M.playingHandicap(ch, 1.0);
  const phrase = formatPhrase();
  let first;
  if (ph > 0) first = `${shotsWord(ph)} ${phrase}.`;
  else if (ph === 0) first = `No shots ${phrase}.`;
  else first = `You give ${shotsWord(-ph)} back to the course ${phrase}.`;
  let second;
  if (ph100 >= 0) second = `Course Handicap ${fmtCh(ch)}; ${ph100} at 100%.`;
  else second = `Course Handicap ${fmtCh(ch)}; you give back ${-ph100} at 100%.`;
  const defaultSi = S.si === null;
  const si = defaultSi ? Array.from({ length: n }, (_, k) => k + 1) : S.si;
  const strokes = M.allocate(ph, si);
  const [unitPl, unitSi] = defaultSi && n === 9 ? ["ranks", "rank"] : ["stroke indexes", "stroke index"];
  const card = { by: defaultSi ? "stroke_index" : "hole", si, strokes, total: ph, summary: cardText(strokes, si, unitPl, unitSi) };
  if (S.hp !== null) {
    const rows = M.netScores(ch, S.hp, si);
    card.net = { ph100, rows, par_total: rows.reduce((s, r) => s + r.par, 0), net_par_total: rows.reduce((s, r) => s + r.net_par, 0), ndb_total: rows.reduce((s, r) => s + r.net_double_bogey, 0) };
  }
  const tees = [{ name: isSample() ? "Sample tee" : "Your tee", cr: t.cr, sr: t.sr, par: t.par, ch, ph, vs: 0 }];
  validTees().forEach((x, k) => {
    const c = M.courseHandicap(S.i, x.cr, x.sr, x.par, n);
    const p = M.playingHandicap(c, a);
    tees.push({ name: `Tee ${k + 2}`, cr: x.cr, sr: x.sr, par: x.par, ch: c, ph: p, vs: p - ph });
  });
  const strip = [];
  for (let k = 0; k <= STRIP_MAX; k++) strip.push({ index: k, ph: M.playingHandicap(M.courseHandicap(k, t.cr, t.sr, t.par, n), a) });
  let match = null;
  if (S.o !== null) {
    const och = M.courseHandicap(S.o, t.cr, t.sr, t.par, n);
    const oph = M.playingHandicap(och, a);
    const m = M.matchStrokes(ph, oph);
    const recv = M.allocate(Math.max(m.a, m.b), si);
    const me = fmtIndex(S.i), opp = fmtIndex(S.o);
    let line, receiver;
    if (m.a === 0 && m.b === 0) { receiver = null; line = `Level match: you (${me}) and the ${opp} both play off zero.`; }
    else if (m.b > 0) { receiver = "opponent"; line = `The ${opp} receives ${shotsWord(m.b)}${joinWhere(whereText(recv, si, unitPl, unitSi))}. You (${me}) play off zero.`; }
    else { receiver = "you"; line = `You (${me}) receive ${shotsWord(m.a)}${joinWhere(whereText(recv, si, unitPl, unitSi))}. The ${opp} plays off zero.`; }
    match = { opp, och, oph, m, receiver, line };
  }
  return { complete: true, a, b, ch, ph, ph100, headline: [first, second], card, tees, strip, match, unitPl };
}

// ---------------------------------------------------------------- parsing
function parseNum(s) {
  if (s === null || s === undefined) return null;
  const t = String(s).trim().replace(",", ".");
  if (t === "") return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : NaN;
}
function parseIndex(s) {
  const t = String(s).trim().replace(",", ".");
  if (t === "") return null;
  const plus = /^[+-]/.test(t);
  const v = Number(t.replace(/^[+-]\s*/, ""));
  if (!Number.isFinite(v) || v < 0) return NaN;
  return plus ? (v === 0 ? 0 : -v) : v;
}
function parseList(s) {
  const t = String(s).trim();
  if (!t) return null;
  const parts = t.split(/[\s,;]+/).filter(Boolean);
  const out = parts.map(Number);
  return out.every(Number.isFinite) ? out : NaN;
}
const inRange = (v, [lo, hi]) => v !== null && !Number.isNaN(v) && v >= lo && v <= hi;

// ---------------------------------------------------------------- URL state
function readURL() {
  const p = new URLSearchParams(location.search);
  const num = (k) => { if (!p.has(k) || p.get(k) === "") return null; const v = Number(p.get(k)); return Number.isFinite(v) ? v : null; };
  const i = num("i");
  S.i = i !== null && inRange(i, M.INDEX_RANGE) ? i : 15.0;
  S.n = p.get("n") === "9" ? 9 : 18;
  const n = S.n;
  const cr = num("cr"), sr = num("sr"), par = num("par");
  const t = { cr: null, sr: null, par: null };
  t.cr = cr !== null && inRange(cr, M.RATING_RANGE[n]) ? cr : n === 18 ? SAMPLE.cr : null;
  t.sr = sr !== null && Number.isInteger(sr) && inRange(sr, M.SLOPE_RANGE) ? sr : n === 18 ? SAMPLE.sr : null;
  t.par = par !== null && Number.isInteger(par) && inRange(par, M.PAR_RANGE[n]) ? par : n === 18 ? SAMPLE.par : null;
  S.tee[n] = t;
  const f = p.get("f") || DEFAULT_F;
  S.f = f in M.FORMATS || f === "custom" ? f : DEFAULT_F;
  const pct = num("pct");
  S.pct = pct !== null && pct >= 1 && pct <= 100 ? pct : 100;
  S.sf = p.get("sf") === "1";
  S.si = null; S.hp = null;
  S.siText = p.get("si") || ""; S.hpText = p.get("hp") || "";
  if (p.get("si")) {
    try {
      const si = p.get("si").split(",").map((x) => { const v = Number(x); if (!Number.isInteger(v)) throw new Error(); return v; });
      if (si.length === n) { M.allocate(0, si); S.si = si; }
    } catch { /* fall back to the default card */ }
  }
  if (p.get("hp") && S.si !== null) {
    try {
      const hp = p.get("hp").split(",").map((x) => { const v = Number(x); if (!Number.isInteger(v)) throw new Error(); return v; });
      M.netScores(0, hp, S.si); S.hp = hp;
    } catch { /* net rows stay hidden */ }
  }
  S.tees = [];
  for (const k of ["t2", "t3", "t4"]) {
    if (!p.get(k)) continue;
    const parts = p.get(k).split(",");
    if (parts.length !== 3) continue;
    const [a, b, c] = parts.map(Number);
    if (teeOk(a, b, c, n)) S.tees.push({ cr: String(a), sr: String(b), par: String(c) });
  }
  const o = num("o");
  S.o = o !== null && inRange(o, M.INDEX_RANGE) ? o : null;
}
function writeURL() {
  const p = new URLSearchParams();
  if (S.i !== 15) p.set("i", String(S.i));
  if (S.n === 9) p.set("n", "9");
  const t = curTee();
  const def = S.n === 18 ? SAMPLE : { cr: null, sr: null, par: null };
  for (const k of ["cr", "sr", "par"]) if (t[k] !== null && t[k] !== def[k]) p.set(k, String(t[k]));
  if (S.f !== DEFAULT_F) p.set("f", S.f);
  if (S.f === "custom") p.set("pct", String(S.pct));
  if (S.sf) p.set("sf", "1");
  if (S.si !== null) p.set("si", S.si.join(","));
  if (S.hp !== null) p.set("hp", S.hp.join(","));
  validTees().forEach((x, k) => p.set(`t${k + 2}`, `${x.cr},${x.sr},${x.par}`));
  if (S.o !== null) p.set("o", String(S.o));
  const q = p.toString().replace(/%2C/g, ",");
  try { history.replaceState(null, "", q ? `${location.pathname}?${q}` : location.pathname); } catch { /* file:// or sandboxed */ }
}

// ---------------------------------------------------------------- inputs
function setErr(id, msg) {
  const el = $(id), e = $(id.replace("-in", "-err"));
  if (msg) bad.add(id); else bad.delete(id);
  if (el) { el.classList.toggle("bad", !!msg); el.setAttribute("aria-invalid", msg ? "true" : "false"); }
  if (e) e.textContent = msg || "";
}
const rangeText = (r, dec) => `${r[0].toFixed(dec)} to ${r[1].toFixed(dec)}`;

function syncInputs() {
  const t = curTee();
  $("i-in").value = fmtIndex(S.i);
  $("plus-btn").setAttribute("aria-pressed", String(S.i < 0));
  for (const b of $("n-seg").querySelectorAll("button")) b.setAttribute("aria-pressed", String(Number(b.dataset.n) === S.n));
  $("cr-in").value = t.cr === null ? "" : fmtRating(t.cr);
  $("sr-in").value = t.sr === null ? "" : String(t.sr);
  $("par-in").value = t.par === null ? "" : String(t.par);
  for (const k of ["cr", "sr", "par"]) {
    $(`${k}-in`).classList.toggle("empty", t[k] === null);
    $(`${k}-in`).placeholder = S.n === 9 ? "9-hole" : "";
  }
  $("f-in").value = S.f;
  $("pct-in").value = String(S.pct);
  $("pct-fld").hidden = S.f !== "custom";
  $("sf-fld").hidden = S.f !== "individual_stroke";
  $("sf-in").checked = S.sf;
  $("si-in").value = S.si ? S.si.join(",") : S.siText;
  $("hp-in").value = S.hp ? S.hp.join(",") : S.hpText;
  $("o-in").value = S.o === null ? "" : fmtIndex(S.o);
  if (S.si !== null) $("card-more").open = true;
}

function onIndex() {
  const v = parseIndex($("i-in").value);
  if (!inRange(v, M.INDEX_RANGE)) return setErr("i-in", `Enter an Index from +${Math.abs(M.INDEX_RANGE[0]).toFixed(1)} to ${M.INDEX_RANGE[1].toFixed(1)}. Write a plus Index as +2.3.`), update(false);
  setErr("i-in", null);
  S.i = v;
  $("plus-btn").setAttribute("aria-pressed", String(v < 0));
  update();
}
function onTee(k) {
  const raw = $(`${k}-in`).value;
  const v = parseNum(raw);
  const n = S.n;
  let ok, msg;
  if (k === "cr") { ok = inRange(v, M.RATING_RANGE[n]); msg = `Enter a ${n === 9 ? "9-hole " : ""}Course Rating from ${rangeText(M.RATING_RANGE[n], 1)}.`; }
  else if (k === "sr") { ok = inRange(v, M.SLOPE_RANGE) && Number.isInteger(v); msg = `Enter a whole Slope Rating from ${M.SLOPE_RANGE[0]} to ${M.SLOPE_RANGE[1]}.`; }
  else { ok = inRange(v, M.PAR_RANGE[n]) && Number.isInteger(v); msg = `Enter a ${n === 9 ? "9-hole " : ""}par from ${M.PAR_RANGE[n][0]} to ${M.PAR_RANGE[n][1]}.`; }
  if (v === null) { curTee()[k] = null; setErr(`${k}-in`, null); $(`${k}-in`).classList.add("empty"); return update(); }
  $(`${k}-in`).classList.remove("empty");
  if (!ok) return setErr(`${k}-in`, msg), update(false);
  setErr(`${k}-in`, null);
  curTee()[k] = v;
  update();
}
function onPct() {
  const v = parseNum($("pct-in").value);
  if (!inRange(v, [1, 100])) return setErr("pct-in", "Enter an allowance from 1 to 100."), update(false);
  setErr("pct-in", null);
  S.pct = v;
  update();
}
function onOpp() {
  const raw = $("o-in").value;
  if (!raw.trim()) { setErr("o-in", null); S.o = null; return update(); }
  const v = parseIndex(raw);
  if (!inRange(v, M.INDEX_RANGE)) return setErr("o-in", `Enter an Index from +${Math.abs(M.INDEX_RANGE[0]).toFixed(1)} to ${M.INDEX_RANGE[1].toFixed(1)}, or leave it blank.`), update(false);
  setErr("o-in", null);
  S.o = v;
  update();
}
function onCardInputs() {
  const siRaw = $("si-in").value, hpRaw = $("hp-in").value;
  S.siText = siRaw; S.hpText = hpRaw;
  const n = S.n;
  let si = null;
  const sl = parseList(siRaw);
  if (sl === null) { setErr("si-in", null); }
  else {
    try {
      if (Number.isNaN(sl) || sl.length !== n) throw new M.ValueError("length");
      M.allocate(0, sl); si = sl; setErr("si-in", null);
    } catch { setErr("si-in", `Enter ${n} different stroke indexes from 1 to 18, in hole order.`); }
  }
  S.si = si;
  let hp = null;
  const hl = parseList(hpRaw);
  if (hl === null) setErr("hp-in", null);
  else if (si === null) setErr("hp-in", "Enter the stroke indexes first.");
  else {
    try {
      if (Number.isNaN(hl)) throw new M.ValueError("bad");
      M.netScores(0, hl, si); hp = hl; setErr("hp-in", null);
    } catch { setErr("hp-in", `Enter ${n} pars from ${M.HOLE_PAR_RANGE[0]} to ${M.HOLE_PAR_RANGE[1]}, in hole order.`); }
  }
  S.hp = hp;
  update();
}
function setHoles(n) {
  if (n === S.n) return;
  S.n = n;
  if (n === 18 && (S.tee[18].cr === null || S.tee[18].sr === null || S.tee[18].par === null)) S.tee[18] = { ...SAMPLE };
  if (S.si !== null && S.si.length !== n) { S.si = null; S.hp = null; S.siText = ""; S.hpText = ""; }
  S.tees = [];
  for (const k of ["cr-in", "sr-in", "par-in", "si-in", "hp-in"]) setErr(k, null);
  syncInputs();
  renderTeeEditor();
  update();
}

// ---------------------------------------------------------------- render
function ctxLine(v) {
  const t = curTee();
  const teeName = isSample() ? "Sample tee" : S.n === 9 ? "Your 9 holes" : "Your tee";
  return `Index <b>${esc(fmtIndex(S.i))}</b> &middot; ${teeName}: Rating <b>${esc(fmtRating(t.cr))}</b>, Slope <b>${t.sr}</b>, par <b>${t.par}</b> &middot; ${esc(S.f === "custom" ? "custom allowance" : FORMAT_LABELS[S.f])} <b>${fmtPct(v.a)}%</b>`;
}

function renderAnswer(v) {
  const main = $("ans-main"), sub = $("ans-sub");
  main.className = "ans-main";
  if (!v.complete) {
    $("ans-kicker").textContent = `${fmtIndex(S.i)} Index · 9 holes`;
    main.classList.add("prompt");
    main.textContent = "Type the 9-hole Course Rating, Slope Rating and par from your scorecard.";
    sub.textContent = "The 18-hole numbers do not carry over to 9 holes.";
    $("ans-where").textContent = "";
    $("tee-note").innerHTML = "";
    return;
  }
  $("ans-kicker").textContent = `${S.i < 0 ? "Plus " + fmtIndex(S.i).slice(1) : fmtIndex(S.i)} Index · ${isSample() ? "Sample tee" : S.n === 9 ? "9 holes" : "Your tee"}`;
  const [first, second] = v.headline;
  if (v.ph < 0) {
    main.classList.add("give");
    const m = first.match(/^You give (\d+) (shots? back to the course.*)$/);
    main.innerHTML = `You give <span class="big">${m[1]}</span> ${esc(m[2])}`;
  } else if (v.ph === 0) {
    main.innerHTML = `<span class="big">0</span> ${esc(first)}`.replace("<span class=\"big\">0</span> No shots", "<span class=\"big\">No</span> shots");
  } else {
    const m = first.match(/^(\d+) (.*)$/);
    main.innerHTML = `<span class="big">${m[1]}</span> ${esc(m[2])}`;
  }
  sub.textContent = second;
  $("ans-where").textContent = v.card.summary;
  const note = $("tee-note");
  if (isSample()) note.innerHTML = `<span class="tag">sample tee</span><span>Rating and Slope from the Rules of Handicapping worked example; par ${SAMPLE.par} assumed. Type your scorecard's numbers.</span>`;
  else note.innerHTML = `<span class="tag tag-user">your scorecard</span><span>${S.n === 9 ? "9-hole " : ""}numbers as you typed them.</span>`;
}

function markCell(k, give) {
  if (k === 0) return `<span class="mk mk-0">0</span>`;
  if (give) return `<span class="mk mk-g">${-k}</span>`;
  return `<span class="mk mk-${Math.min(k, 3)}">${k}</span>`;
}
function renderCard(v) {
  if (!v.complete) {
    $("card-ctx").textContent = "Waiting for the 9-hole Course Rating, Slope Rating and par.";
    $("card-sum").textContent = ""; $("sc").innerHTML = ""; $("card-legend").innerHTML = ""; $("card-src").textContent = "";
    return;
  }
  const c = v.card;
  const give = c.total < 0;
  $("card-ctx").innerHTML = ctxLine(v);
  const head = give ? `You give <b>${-c.total}</b> back.` : `<b>${shotsWord(c.total)}</b>.`;
  $("card-sum").innerHTML = `${head} ${esc(c.summary)}`;
  const n = c.si.length;
  const chunks = n === 18 ? [[0, 9], [9, 18]] : [[0, 9]];
  const shotsLabel = give ? "Given back" : "Shots";
  let html = "";
  chunks.forEach(([a, b], ci) => {
    const idx = Array.from({ length: b - a }, (_, k) => a + k);
    let rows = "";
    if (c.by === "stroke_index") {
      const lbl = S.n === 9 ? "Rank" : "Stroke index";
      const order = idx; // si is 1..n in order
      rows += `<tr class="hd"><th scope="row">${lbl}</th>${order.map((i) => `<td>${c.si[i]}</td>`).join("")}</tr>`;
      rows += `<tr><th scope="row">${shotsLabel}</th>${order.map((i) => `<td>${markCell(c.strokes[i], give)}</td>`).join("")}</tr>`;
    } else {
      rows += `<tr class="hd"><th scope="row">Hole</th>${idx.map((i) => `<td>${i + 1}</td>`).join("")}</tr>`;
      rows += `<tr class="si"><th scope="row">Stroke index</th>${idx.map((i) => `<td>${c.si[i]}</td>`).join("")}</tr>`;
      if (c.net) rows += `<tr><th scope="row">Par</th>${idx.map((i) => `<td>${c.net.rows[i].par}</td>`).join("")}</tr>`;
      rows += `<tr><th scope="row">${shotsLabel}</th>${idx.map((i) => `<td>${markCell(c.strokes[i], give)}</td>`).join("")}</tr>`;
      if (c.net) {
        rows += `<tr><th scope="row">Net par</th>${idx.map((i) => `<td>${c.net.rows[i].net_par}</td>`).join("")}</tr>`;
        rows += `<tr><th scope="row">Net double bogey</th>${idx.map((i) => `<td>${c.net.rows[i].net_double_bogey}</td>`).join("")}</tr>`;
      }
    }
    const cap = c.by === "stroke_index" ? (S.n === 9 ? "The nine holes ranked by their 18-hole stroke indexes" : ci === 0 ? "Stroke indexes 1 to 9" : "Stroke indexes 10 to 18") : n === 9 ? "Your nine holes" : ci === 0 ? "Holes 1 to 9" : "Holes 10 to 18";
    html += `<table><caption class="sr-only">${cap}</caption><colgroup><col class="lab">${idx.map(() => "<col>").join("")}</colgroup><tbody>${rows}</tbody></table>`;
  });
  $("sc").innerHTML = html;
  const lg = [];
  if (give) lg.push(`<span class="lg"><span class="mk mk-g">1</span> you give 1 shot back on this hole</span>`);
  else {
    lg.push(`<span class="lg"><span class="mk mk-1">1</span> one shot</span>`);
    if (c.strokes.some((k) => k >= 2)) lg.push(`<span class="lg"><span class="mk mk-2">2</span> two shots</span>`);
    if (c.strokes.some((k) => k >= 3)) lg.push(`<span class="lg"><span class="mk mk-3">3</span> three or more</span>`);
  }
  $("card-legend").innerHTML = lg.join("");
  let src = c.by === "stroke_index"
    ? (S.n === 9 ? "No stroke indexes entered: the card ranks your nine 1 to 9. Strokes go by the 18-hole stroke indexes, lowest first (Appendix E, S6b)." : "No stroke indexes entered: the card lists stroke indexes 1 to 18. Strokes go to stroke index 1 first and repeat past 18 (Appendix E, S6).")
    : "Strokes go to stroke index 1 first and repeat past 18 (Appendix E, S6).";
  if (give) src += " A plus handicap gives back from the highest stroke index down (S4).";
  if (c.net) src += ` Net par and net double bogey use the Course Handicap at 100%, ${fmtPh(c.net.ph100)} (Rule 3.1, S7). Totals: par ${c.net.par_total}, net par ${c.net.net_par_total}, net double bogey ${c.net.ndb_total}.`;
  else if (c.by === "hole") src += " Add pars per hole to see net par and net double bogey.";
  $("card-src").textContent = src;
}

function renderBreakdown(v) {
  if (!v.complete) {
    $("bd-ctx").textContent = "Waiting for the 9-hole Course Rating, Slope Rating and par.";
    $("wf").innerHTML = ""; $("wf").setAttribute("aria-label", "Breakdown bar, waiting for the 9-hole numbers."); $("bd-list").innerHTML = ""; $("bd-formula").textContent = "";
    return;
  }
  const t = curTee();
  const b = v.b;
  $("bd-ctx").innerHTML = ctxLine(v);
  const pts = [0, b.base, b.base + b.slope_part, b.course_handicap];
  const lo = Math.min(...pts), hi = Math.max(...pts);
  const span = hi - lo || 1;
  const X = (x) => ((x - lo) / span) * 100;
  const seg = (cls, from, to, label) => {
    const l = Math.min(X(from), X(to)), w = Math.abs(X(to) - X(from));
    if (w < 0.01) return "";
    return `<div class="wf-seg ${cls}${to < from ? " neg" : ""}" style="left:${l}%;width:${w}%">${w > 9 ? esc(label) : ""}</div>`;
  };
  const baseName = S.n === 9 ? "Half your Index" : "Your Index";
  const baseSigned = b.base < 0 ? MINUS + fmt1(b.base) : fmt1(b.base);
  $("wf").innerHTML =
    seg("wf-base", 0, b.base, baseSigned) +
    seg("wf-slope", b.base, b.base + b.slope_part, fmtPart(b.slope_part)) +
    seg("wf-rating", b.base + b.slope_part, b.course_handicap, fmtPart(b.rating_part)) +
    `<div class="wf-zero" style="left:${X(0)}%"></div><div class="wf-ch" style="left:${X(b.course_handicap)}%"></div>`;
  $("wf").setAttribute("aria-label", `Bar: ${baseName} ${baseSigned}, slope part ${fmtPart(b.slope_part)}, rating part ${fmtPart(b.rating_part)}, Course Handicap ${fmtCh(b.course_handicap)}.`);
  const plusNote = S.i < 0 ? ` A plus Index enters the formula as a negative number: ${fmtIndex(S.i)} counts as ${MINUS}${fmt1(S.i)}.` : "";
  const rows = [
    ["base", baseName, baseSigned, `${S.n === 9 ? "For 9 holes the formula starts from half your Index (Rule 6.1b)." : "The formula starts from your Handicap Index (Rule 6.1a)."}${plusNote}`],
    ["slope", "Slope part", fmtPart(b.slope_part), `Slope ${t.sr} against the standard ${M.STANDARD_SLOPE}. A Slope above ${M.STANDARD_SLOPE} adds to your Index, a Slope below takes away (Rule 6.1a, Appendix G).`],
    ["rating", "Rating part", fmtPart(b.rating_part), `Course Rating ${fmtRating(t.cr)} minus par ${t.par}. A rating above par adds shots, one below takes them away (Rule 6.1a).`],
  ];
  let html = rows.map(([k, name, val, cite]) => `<li class="bd-row"><span class="sw sw-${k}"></span><span class="k">${name}</span><span class="v">${esc(val)}</span><span class="cite">${esc(cite)}</span></li>`).join("");
  const chSigned = b.course_handicap < 0 && tenths(b.course_handicap) ? `${MINUS}${fmt1(b.course_handicap)}, written ${fmtCh(b.course_handicap)}` : fmtCh(b.course_handicap);
  html += `<li class="bd-row total"><span class="sw sw-ch"></span><span class="k">Course Handicap</span><span class="v">${esc(chSigned)}</span><span class="cite">The three parts added, kept unrounded until the allowance (Rule 6.1 note, S1b). At ${fmtPct(v.a)}% that gives ${esc(v.ph < 0 ? `${-v.ph} back` : shotsWord(v.ph))}.</span></li>`;
  $("bd-list").innerHTML = html;
  const idxTxt = b.base < 0 ? `(${MINUS}${fmt1(S.i)})` : fmt1(S.i);
  $("bd-formula").innerHTML = S.n === 9
    ? `<b>Formula:</b> ${esc(idxTxt)} &divide; 2 &times; ${t.sr} &divide; ${M.STANDARD_SLOPE} + (${esc(fmtRating(t.cr))} ${MINUS} ${t.par}) = ${esc(b.course_handicap < 0 ? MINUS + fmt1(b.course_handicap) : fmt1(b.course_handicap))}`
    : `<b>Formula:</b> ${esc(idxTxt)} &times; ${t.sr} &divide; ${M.STANDARD_SLOPE} + (${esc(fmtRating(t.cr))} ${MINUS} ${t.par}) = ${esc(b.course_handicap < 0 ? MINUS + fmt1(b.course_handicap) : fmt1(b.course_handicap))}`;
}

function renderTees(v) {
  $("tee-add").disabled = S.tees.length >= MAX_EXTRA_TEES || !v.complete;
  if (!v.complete) {
    $("tees-ctx").textContent = "Waiting for the 9-hole Course Rating, Slope Rating and par.";
    $("tee-body").innerHTML = ""; $("tee-sum").textContent = "";
    return;
  }
  $("tees-ctx").innerHTML = ctxLine(v);
  $("tee-ph-h").textContent = `Shots (${fmtPct(v.a)}%)`;
  $("tee-body").innerHTML = v.tees.map((t, k) => {
    const chg = k === 0 ? "&nbsp;" : t.vs === 0 ? "same" : t.vs < 0 ? `${-t.vs} fewer` : `${t.vs} more`;
    const cls = k === 0 ? "" : t.vs < 0 ? "fewer" : t.vs > 0 ? "more" : "";
    return `<tr><th scope="row">${esc(t.name)}</th><td class="num">${esc(fmtRating(t.cr))} / ${t.sr} / ${t.par}</td><td class="num">${esc(fmtCh(t.ch))}</td><td class="num big">${t.ph < 0 ? `${-t.ph} back` : t.ph}</td><td class="num col-chg ${cls}">${chg}</td></tr>`;
  }).join("");
  if (v.tees.length < 2) {
    $("tee-sum").textContent = "Add a tee to compare. The same Index gets more shots on a tee with a higher Slope or a Course Rating further above par.";
  } else {
    const first = v.tees[0];
    $("tee-sum").innerHTML = v.tees.slice(1).map((t) => {
      const d = t.vs === 0 ? "the same number of shots as" : `<b>${Math.abs(t.vs)}</b> ${t.vs < 0 ? "fewer" : "more"} ${Math.abs(t.vs) === 1 ? "shot than" : "shots than"}`;
      return `${esc(t.name)} gives ${d} ${esc(teeRef(first.name))}.`;
    }).join(" ");
  }
}
// "Your tee" reads "your tee"; any other name takes "the": "the sample tee".
function teeRef(name) {
  const low = name.toLowerCase();
  return low.startsWith("your ") ? low : `the ${low}`;
}
function renderTeeEditor() {
  const box = $("tee-edit");
  box.innerHTML = S.tees.map((t, k) => `
    <div class="tee-row" data-k="${k}">
      <span class="tn">Tee ${k + 2}</span>
      <div class="fld"><label class="field-label" for="t${k}-cr">Rating</label><input id="t${k}-cr" class="num-in" inputmode="decimal" autocomplete="off" data-k="${k}" data-f="cr" value="${esc(t.cr)}"></div>
      <div class="fld"><label class="field-label" for="t${k}-sr">Slope</label><input id="t${k}-sr" class="num-in" inputmode="numeric" autocomplete="off" data-k="${k}" data-f="sr" value="${esc(t.sr)}"></div>
      <div class="fld"><label class="field-label" for="t${k}-par">Par</label><input id="t${k}-par" class="num-in" inputmode="numeric" autocomplete="off" data-k="${k}" data-f="par" value="${esc(t.par)}"></div>
      <button type="button" class="btn btn-x" data-rm="${k}" aria-label="Remove tee ${k + 2}">Remove</button>
      <p class="err" id="t${k}-err"></p>
    </div>`).join("");
  markTeeErrors();
}
function markTeeErrors() {
  S.tees.forEach((t, k) => {
    const cr = parseNum(t.cr), sr = parseNum(t.sr), par = parseNum(t.par);
    const filled = cr !== null && sr !== null && par !== null;
    const ok = filled && teeOk(cr, sr, par, S.n);
    const e = $(`t${k}-err`);
    if (e) e.textContent = !filled ? "Type the Rating, Slope and par." : ok ? "" : `Rating ${rangeText(M.RATING_RANGE[S.n], 1)}, whole Slope ${M.SLOPE_RANGE[0]} to ${M.SLOPE_RANGE[1]}, par ${M.PAR_RANGE[S.n][0]} to ${M.PAR_RANGE[S.n][1]}.`;
  });
}

function renderMatch(v) {
  const isMatch = S.f === "singles_match" || S.f === "fourball_match";
  if (!v.complete) {
    $("match-fmt").textContent = "";
    $("match-line").className = "match-line prompt";
    $("match-line").textContent = "Waiting for the 9-hole Course Rating, Slope Rating and par.";
    $("match-tbl-wrap").hidden = true;
    return;
  }
  const fmtName = S.f === "custom" ? "Custom allowance" : cap(FORMAT_LABELS[S.f]);
  $("match-fmt").innerHTML = `<b>${esc(fmtName)}</b> at <b>${fmtPct(v.a)}%</b>, on the ${isSample() ? "sample tee" : "tee above"}.` + (isMatch || S.f === "custom" ? "" : ` For match play, pick singles (${fmtPct(M.FORMATS.singles_match)}%) or four-ball (${fmtPct(M.FORMATS.fourball_match)}%) in Format.`);
  const line = $("match-line");
  if (!v.match) {
    line.className = "match-line prompt";
    line.textContent = "Type your opponent's Index to see who receives strokes and on which stroke indexes.";
    $("match-tbl-wrap").hidden = true;
    return;
  }
  const m = v.match;
  line.className = "match-line";
  line.innerHTML = esc(m.line).replace(/(receives?|give) (\d+) shot/, (_, w, d) => `${w} <span class="n">${d}</span> shot`);
  $("match-tbl-wrap").hidden = false;
  $("match-body").innerHTML =
    `<tr><th scope="row">You</th><td class="num">${esc(fmtIndex(S.i))}</td><td class="num">${esc(fmtCh(v.ch))}</td><td class="num big">${esc(fmtPh(v.ph))}</td><td class="num big">${m.m.a}</td></tr>` +
    `<tr><th scope="row">Opponent</th><td class="num">${esc(m.opp)}</td><td class="num">${esc(fmtCh(m.och))}</td><td class="num big">${esc(fmtPh(m.oph))}</td><td class="num big">${m.m.b}</td></tr>`;
}

function renderStrip(v) {
  if (!v.complete) {
    $("strip-ctx").textContent = "Waiting for the 9-hole Course Rating, Slope Rating and par.";
    $("strip-list").innerHTML = ""; $("strip-legend").innerHTML = "";
    return;
  }
  $("strip-ctx").innerHTML = ctxLine(v).replace(/^Index <b>[^<]*<\/b> &middot; /, "") + ` &middot; top: shots, bottom: Index`;
  const maxAbs = Math.max(1, ...v.strip.map((s) => Math.abs(s.ph)));
  const cur = S.i >= 0 && S.i <= STRIP_MAX ? Math.round(S.i) : null;
  $("strip-list").innerHTML = v.strip.map((s) => {
    const give = s.ph < 0;
    const h = (Math.abs(s.ph) / maxAbs) * 100;
    const label = give ? `Index ${s.index}: gives ${-s.ph} back` : `Index ${s.index}: ${shotsWord(s.ph)}`;
    return `<li class="${s.index === cur ? "cur" : ""}${give ? " give" : ""}" aria-label="${label}"><span class="v">${fmtPh(s.ph)}</span><span class="bar" style="--h:${h.toFixed(1)}%"></span><span class="k">${s.index}</span></li>`;
  }).join("");
  const lg = [];
  if (cur !== null) lg.push(`<span class="lg">Highlighted: Index ${cur}, nearest to yours.</span>`);
  if (v.strip.some((s) => s.ph < 0)) lg.push(`<span class="lg">A number with + gives shots back to the course.</span>`);
  $("strip-legend").innerHTML = lg.join("");
}

function renderAllowances(v) {
  const sfOn = S.f === "individual_stroke" && S.sf;
  for (const tr of document.querySelectorAll("#allow-table tr[data-f]")) {
    tr.classList.toggle("on", tr.dataset.f === S.f);
    if (tr.dataset.f === "individual_stroke") {
      const td = tr.querySelector("td.num");
      if (td) td.textContent = sfOn ? `${fmtPct(M.SMALL_FIELD_ALLOWANCE)}% (field under ${SMALL_FIELD_PLAYERS})` : `${fmtPct(M.FORMATS.individual_stroke)}%`;
    }
  }
  if (!v.complete) { $("allow-now").textContent = "Type the 9-hole numbers to see your Course Handicap and Playing Handicap."; }
  else {
    const fmtName = S.f === "custom" ? "a custom allowance" : FORMAT_LABELS[S.f];
    const got = v.ph < 0 ? `give <b>${-v.ph}</b> back` : `get <b>${v.ph}</b>`;
    const full = v.ph100 < 0 ? `give <b>${-v.ph100}</b> back` : `get <b>${v.ph100}</b>`;
    $("allow-now").innerHTML = `On this tee your Course Handicap is <b>${esc(fmtCh(v.ch))}</b>. At <b>${fmtPct(v.a)}%</b> for ${esc(fmtName)} you ${got}${fmtPct(v.a) === "100" ? "" : `; at 100% you would ${full}`}.`;
  }
  const on = S.f === "individual_stroke" && S.sf;
  $("sf-note").innerHTML = `Field under ${SMALL_FIELD_PLAYERS} players: the Rules recommend ${fmtPct(M.SMALL_FIELD_ALLOWANCE)}% for individual stroke play (Interpretation C/1). ` + (on ? "<b>The setting is on</b>, so the page uses " + fmtPct(M.SMALL_FIELD_ALLOWANCE) + "%." : S.f === "individual_stroke" ? "Tick the box under Format to use it." : "It changes no other format.");
}

let lastView = null;
function update(ok = true) {
  const pending = !ok || bad.size > 0;
  for (const id of ["ans-main", "ans-sub", "card", "breakdown", "tees", "match", "strip"]) $(id).classList.toggle("pending", pending);
  if (!ok) return;
  const v = view();
  lastView = v;
  renderAnswer(v);
  renderCard(v);
  renderBreakdown(v);
  renderTees(v);
  renderMatch(v);
  renderStrip(v);
  renderAllowances(v);
  $("wf").hidden = !v.complete;
  document.querySelector("#tees .tbl-wrap").hidden = !v.complete;
  if (!bad.size) writeURL();
}

// ---------------------------------------------------------------- wiring
function buildFormatSelect() {
  const sel = $("f-in");
  sel.innerHTML = FORMAT_GROUPS.map(([g, keys]) => `<optgroup label="${g}">${keys.map((k) => `<option value="${k}">${cap(FORMAT_LABELS[k])}, ${fmtPct(M.FORMATS[k])}%</option>`).join("")}</optgroup>`).join("") + `<option value="custom">Custom allowance</option>`;
}
function fillConstants() {
  $("sf-players").textContent = String(SMALL_FIELD_PLAYERS);
  $("src-113").textContent = String(M.STANDARD_SLOPE);
  $("src-113b").textContent = String(M.STANDARD_SLOPE);
  $("src-cr").textContent = fmtRating(SAMPLE.cr);
  $("src-sr").textContent = String(SAMPLE.sr);
  $("src-par").textContent = String(SAMPLE.par);
  $("src-imin").textContent = Math.abs(M.INDEX_RANGE[0]).toFixed(1);
  $("src-imax").textContent = M.INDEX_RANGE[1].toFixed(1);
  $("src-imax2").textContent = M.INDEX_RANGE[1].toFixed(1);
  $("src-smin").textContent = String(M.SLOPE_RANGE[0]);
  $("src-smax").textContent = String(M.SLOPE_RANGE[1]);
}
function wire() {
  $("i-in").addEventListener("input", onIndex);
  $("i-in").addEventListener("blur", () => { if (!bad.has("i-in")) $("i-in").value = fmtIndex(S.i); });
  $("plus-btn").addEventListener("click", () => {
    if (S.i !== 0 && -S.i >= M.INDEX_RANGE[0]) S.i = -S.i;
    setErr("i-in", null);
    $("i-in").value = fmtIndex(S.i);
    $("plus-btn").setAttribute("aria-pressed", String(S.i < 0));
    update();
  });
  for (const b of $("n-seg").querySelectorAll("button")) b.addEventListener("click", () => setHoles(Number(b.dataset.n)));
  for (const k of ["cr", "sr", "par"]) $(`${k}-in`).addEventListener("input", () => onTee(k));
  $("f-in").addEventListener("change", () => { S.f = $("f-in").value; syncInputs(); update(); });
  $("pct-in").addEventListener("input", onPct);
  $("sf-in").addEventListener("change", () => { S.sf = $("sf-in").checked; update(); });
  $("si-in").addEventListener("input", onCardInputs);
  $("hp-in").addEventListener("input", onCardInputs);
  $("o-in").addEventListener("input", onOpp);
  $("tee-add").addEventListener("click", () => {
    if (S.tees.length >= MAX_EXTRA_TEES) return;
    S.tees.push({ cr: "", sr: "", par: "" });
    renderTeeEditor();
    update();
    const el = $(`t${S.tees.length - 1}-cr`);
    if (el) el.focus();
  });
  $("tee-edit").addEventListener("input", (e) => {
    const el = e.target;
    if (!el.dataset || el.dataset.k === undefined) return;
    S.tees[Number(el.dataset.k)][el.dataset.f] = el.value;
    markTeeErrors();
    update();
  });
  $("tee-edit").addEventListener("click", (e) => {
    const b = e.target.closest("[data-rm]");
    if (!b) return;
    S.tees.splice(Number(b.dataset.rm), 1);
    renderTeeEditor();
    update();
  });
  $("copy-btn").addEventListener("click", async () => {
    const msg = $("copy-msg");
    try { await navigator.clipboard.writeText(location.href); msg.textContent = "Link copied."; }
    catch { msg.textContent = "Copy the address bar to share this setup."; }
    setTimeout(() => { msg.textContent = ""; }, 4000);
  });
}

function start() {
  try {
    buildFormatSelect();
    fillConstants();
    readURL();
    syncInputs();
    renderTeeEditor();
    wire();
    $("app").hidden = false;
    $("app-loading").hidden = true;
    update();
    window.__shotsReady = true;
  } catch (e) {
    $("app-loading").hidden = true;
    $("app-error").hidden = false;
    throw e;
  }
}
start();
