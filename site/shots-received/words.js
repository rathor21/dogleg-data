/*
 * What the shots received page says, as text and HTML, from the model in shots.js. No DOM, so
 * scripts/seo/prerender.mjs writes the same words into index.html that app.js puts on screen.
 * It also holds the address keys: i, n, cr, sr, par, f, pct, sf, si, hp, t2, t3, t4, o (CONTRACT.md, "The page").
 * The number formats and the sentence about where shots fall match page_view() in
 * analysis/009-shots-received/export.py, which writes results/published.json.
 */

import * as M from "./shots.js";
import { scorecardHtml } from "../assets/js/pictures/scorecard.js";

export const SAMPLE = Object.freeze({ cr: 73.1, sr: 132, par: 72 }); // S9 ratings, par 72 assumed
export const START_INDEX = 15;
export const MAX_TEES = 3; // extra tees to compare
export const SMALL_FIELD = 30; // Interpretation C/1
const STRIP_MAX = M.INDEX_RANGE[1];
const START_FORMAT = "individual_stroke";
const MINUS = "\u2212";
const FORMATS = {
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
const GROUPS = [["Stroke play", Object.keys(FORMATS).slice(0, 7)], ["Match play", ["singles_match", "fourball_match"]]];

// ---------------------------------------------------------------- number formats

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const units = (x, d = 1) => Math.floor(Math.abs(x) * 10 ** d + 0.5 + 1e-9);
const one = (x) => (units(x) / 10).toFixed(1);
/** A Handicap Index or a Course Handicap. A plus one is stored under zero and prints with "+". */
export const index = (i) => (i < 0 && units(i) ? "+" : "") + one(i);
const change = (x) => (units(x) === 0 ? "0.0" : (x > 0 ? "+" : MINUS) + one(x));
const pctText = (a) => String(units(a * 100) / 10);
const rating = (r) => (Number.isInteger(r) ? r.toFixed(1) : String(r));
const plusWhole = (p) => (p < 0 ? `+${-p}` : String(p));
const shots = (n) => `${n} ${n === 1 ? "shot" : "shots"}`;
const a15 = (t) => `${/^(8|11(?!\d)|18(?!\d))/.test(t) ? "an" : "a"} ${t}`;

// ---------------------------------------------------------------- which holes, in a sentence

const NUMBER = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven"];
const ORDINAL = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"];

function runs(list, down = false) {
  const s = [...list].sort((a, b) => (down ? b - a : a - b)), step = down ? -1 : 1, out = [];
  for (const v of s) {
    const last = out.at(-1);
    if (last && v === last[1] + step) last[1] = v; else out.push([v, v]);
  }
  const parts = out.flatMap(([a, b]) => (a === b ? [String(a)] : Math.abs(b - a) === 1 ? [String(a), String(b)] : [`${a} to ${b}`]));
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}

/** "One shot on every hole and a second on stroke index 1." */
export function cardText(strokes, si, unit) {
  const total = strokes.reduce((a, b) => a + b, 0);
  if (total === 0) return "No shots on any hole.";
  const back = total < 0, mags = strokes.map(Math.abs), q = Math.min(...mags);
  const top = si.filter((_, i) => mags[i] === q + 1);
  const where = top.length ? `on ${unit(top)} ${runs(top, back)}` : "";
  const given = back ? " given back" : "";
  if (q === 0) return `One shot${given} ${where}.`;
  const every = `${NUMBER[q]} ${q === 1 ? "shot" : "shots"}${given} on every hole`;
  return where ? `${every} and a ${ORDINAL[q + 1]} ${where}.` : `${every}.`;
}

/** " on stroke indexes 1 to 9" or ": 2 on stroke indexes 1 to 3 and 1 on 4 to 18" */
function matchWhere(strokes, si, unit) {
  const at = (k) => si.filter((_, i) => strokes[i] === k);
  const [hi, lo] = [...new Set(strokes)].filter(Boolean).sort((a, b) => b - a);
  const most = `on ${unit(at(hi))} ${runs(at(hi))}`;
  if (!lo) return hi === 1 ? ` ${most}` : `: ${hi} ${most}`;
  return `: ${hi} ${most} and ${lo} on ${runs(at(lo))}`;
}

// ---------------------------------------------------------------- the address

const inside = (v, [lo, hi]) => v !== null && v >= lo && v <= hi;
export function teeOk(t, n) {
  try { M.courseHandicap(0, t.cr, t.sr, t.par, n); return true; } catch { return false; }
}
/** Stroke indexes or pars typed with commas or spaces. null when they do not fit n holes. */
export function readList(text, n) {
  const list = String(text).trim().split(/[\s,;]+/).map(Number);
  return list.length === n && list.every(Number.isInteger) ? list : null;
}
export function goodIndexes(list, n) {
  try { M.allocate(0, list); return list.length === n; } catch { return false; }
}
export function goodPars(list, si) {
  try { M.netScores(0, list, si); return true; } catch { return false; }
}

/** An address with any key in it opens what it always opened. A bare one starts from the reader's own index. */
export function readState(query, own = START_INDEX) {
  const p = new URLSearchParams(query);
  const num = (k) => (p.get(k)?.trim() && Number.isFinite(Number(p.get(k))) ? Number(p.get(k)) : null);
  const n = p.get("n") === "9" ? 9 : 18;
  const start = n === 18 ? SAMPLE : { cr: null, sr: null, par: null };
  const pick = (k, range, whole) => { const v = num(k); return inside(v, range) && (!whole || Number.isInteger(v)) ? v : start[k]; };
  const st = {
    n, i: inside(num("i"), M.INDEX_RANGE) ? num("i") : p.size && !p.has("h") ? START_INDEX : own,
    cr: pick("cr", M.RATING_RANGE[n]), sr: pick("sr", M.SLOPE_RANGE, true), par: pick("par", M.PAR_RANGE[n], true),
    f: p.get("f") in FORMATS || p.get("f") === "custom" ? p.get("f") : START_FORMAT,
    pct: inside(num("pct"), [1, 100]) ? num("pct") : 100,
    sf: p.get("sf") === "1", si: null, hp: null, tees: [],
    o: inside(num("o"), M.INDEX_RANGE) ? num("o") : null,
  };
  const si = p.get("si") && readList(p.get("si"), n);
  if (si && goodIndexes(si, n)) st.si = si;
  const hp = st.si && p.get("hp") && readList(p.get("hp"), n);
  if (hp && goodPars(hp, st.si)) st.hp = hp;
  for (const k of ["t2", "t3", "t4"]) {
    const [cr, sr, par, more] = (p.get(k) ?? "").split(",").map((x) => (x.trim() === "" ? NaN : Number(x)));
    if (more === undefined && teeOk({ cr, sr, par }, n)) st.tees.push({ cr, sr, par });
  }
  return st;
}

export function toQuery(st) {
  const q = [`i=${st.i}`], start = st.n === 18 ? SAMPLE : {};
  if (st.n === 9) q.push("n=9");
  for (const k of ["cr", "sr", "par"]) if (st[k] !== null && st[k] !== start[k]) q.push(`${k}=${st[k]}`);
  if (st.f !== START_FORMAT) q.push(`f=${st.f}`);
  if (st.f === "custom") q.push(`pct=${st.pct}`);
  if (st.sf) q.push("sf=1");
  if (st.si) q.push(`si=${st.si.join(",")}`);
  if (st.hp) q.push(`hp=${st.hp.join(",")}`);
  st.tees.filter((t) => teeOk(t, st.n)).forEach((t, k) => q.push(`t${k + 2}=${t.cr},${t.sr},${t.par}`));
  if (st.o !== null) q.push(`o=${st.o}`);
  return q.join("&");
}

export const formatOptions = () => GROUPS.map(([g, keys]) => `<optgroup label="${g}">${keys.map((k) => `<option value="${k}">${cap(FORMATS[k])}, ${pctText(M.FORMATS[k])}%</option>`).join("")}</optgroup>`).join("") + '<option value="custom">My own allowance</option>';

// ---------------------------------------------------------------- the page

const WAIT = "Type the Course Rating, Slope Rating and par at the top to fill this in.";

/** Everything the page says for one state. */
export function words(st) {
  const { i, n, cr, sr, par, f } = st;
  const ready = cr !== null && sr !== null && par !== null;
  const allow = f === "custom" ? st.pct / 100 : M.allowance(f, st.sf);
  const pct = `${pctText(allow)}%`;
  const small = f === "individual_stroke" && st.sf;
  const format = f === "custom" ? "at your own allowance" : `in ${FORMATS[f]}${small ? `, field under ${SMALL_FIELD}` : ""}`;
  const sample = n === 18 && cr === SAMPLE.cr && sr === SAMPLE.sr && par === SAMPLE.par;
  const nine = n === 9;
  const parts = ready ? M.breakdown(i, cr, sr, par, n) : null;
  const ch = parts?.course_handicap;
  const ph = ready ? M.playingHandicap(ch, allow) : null;
  const full = ready ? M.playingHandicap(ch, 1) : null;
  const ranked = nine && !st.si;
  const si = st.si ?? Array.from({ length: n }, (_, k) => k + 1);
  const unit = (list) => (ranked ? (list.length === 1 ? "rank" : "ranks") : list.length === 1 ? "stroke index" : "stroke indexes");
  const strokes = ready ? M.allocate(ph, si) : null;
  const who = `${a15(index(i))} index`;
  const teeText = ready ? `${sample ? "the sample tee" : nine ? "your 9 holes" : "your tee"}: Course Rating ${rating(cr)}, Slope Rating ${sr}, par ${par}` : "";
  const setup = ready ? `${cap(who)} ${format}, at ${pct}, on ${teeText}.` : WAIT;

  function answer() {
    if (!ready) {
      return `<div class="tile is-red is-words">${nine ? "9 holes" : "Your tee"}</div><p class="unit">Type the ${nine ? "9-hole " : ""}Course Rating, Slope Rating and par from your scorecard to see your shots.</p>` +
        `${nine ? "<p>The 18-hole numbers do not carry over to 9 holes.</p>" : ""}<p class="source">From the Rules of Handicapping.</p>`;
    }
    const added = ch - parts.base;
    const facts = [
      [change(added), units(added) === 0 ? "change from this tee" : added > 0 ? "added by this tee" : "taken off by this tee"],
      [index(ch), "your Course Handicap"], [pct, f === "custom" ? "your own allowance" : "allowance for this format"],
    ];
    const holes = nine ? "for 9 holes " : "";
    const what = ph < 0 ? `${ph === -1 ? "shot" : "shots"} you give back to the course ${holes}${format}` : `${ph === 1 ? "shot" : "shots"} ${holes}${format}`;
    const say = [
      sample ? "This is a sample tee. Type the numbers from your own scorecard." : st.si ? "" : "Add your card's stroke indexes to see your shots hole by hole.",
      ph < 0 ? `A plus handicap gives shots back, from ${nine ? "the highest stroke index" : "stroke index 18"} down.` : nine && i !== 0 ? "Nine holes use half your index." : "",
    ].filter(Boolean).join(" ");
    return `<div class="tile is-red">${Math.abs(ph)}</div><p class="unit">${what}</p><ul class="facts is-three">${facts.map(([k, label]) => `<li><b>${k}</b>${label}</li>`).join("")}</ul>` +
      `${say ? `<p>${say}</p>` : ""}<p class="source">From the Rules of Handicapping${f === "custom" ? "" : `, which recommend the ${pct}`}.</p>`;
  }

  // ---------------------------------------------------------------- the card

  const net = st.hp && ready ? M.netScores(ch, st.hp, si) : null;
  const sum = (key) => net.reduce((s, r) => s + r[key], 0);
  function card() {
    if (!ready) return "";
    const nines = nine ? [[0, 9]] : [[0, 9], [9, 18]];
    return scorecardHtml({ parts: nines.map(([a, b]) => {
      const cut = (list) => list.slice(a, b);
      const shotRow = { name: ph < 0 ? "Given back" : "Shots", shots: true, cells: cut(strokes) };
      if (!st.si) return { caption: ranked ? "Your nine holes, ranked by stroke index" : `Stroke indexes ${a + 1} to ${b}`, rows: [{ name: ranked ? "Rank" : "Stroke index", head: true, cells: cut(si) }, shotRow] };
      return { caption: `Holes ${a + 1} to ${b}`, rows: [
        { name: "Hole", head: true, cells: cut(si.map((_, k) => k + 1)) },
        { name: "Stroke index", cells: cut(si) },
        ...(net ? [{ name: "Par", cells: cut(st.hp) }] : []), shotRow,
        ...(net ? [{ name: "Net par", cells: cut(net.map((r) => r.net_par)) }, { name: "Net double bogey", cells: cut(net.map((r) => r.net_double_bogey)) }] : []),
      ] };
    }) });
  }
  const cardTitle = ready ? cardText(strokes, si, unit).replace(/\.$/, "") : "";
  const cardNote = !ready ? "" : [
    st.si ? "Shots go to stroke index 1 first and start over after every hole has one."
      : ranked ? "Rank your nine holes by the stroke indexes on your card, lowest first."
      : "Find these stroke indexes on your scorecard. The first shot goes to 1.",
    net ? `Net par and net double bogey use your full Course Handicap, ${plusWhole(full)}. In all: par ${sum("par")}, net par ${sum("net_par")}, net double bogey ${sum("net_double_bogey")}.` : "",
  ].filter(Boolean).join(" ");

  // ---------------------------------------------------------------- folds

  const chSigned = ready && ch < 0 && units(ch) ? `${MINUS}${one(ch)}` : ready ? one(ch) : "";
  const baseSigned = ready && parts.base < 0 && units(parts.base) ? `${MINUS}${one(parts.base)}` : ready ? one(parts.base) : "";
  function bar() {
    if (!ready) return "";
    const stops = [0, parts.base, parts.base + parts.slope_part, ch], lo = Math.min(...stops), span = Math.max(...stops) - lo || 1;
    const x = (v) => (((v - lo) / span) * 100).toFixed(2);
    const seg = (cls, from, to, text) => {
      const w = (Math.abs(to - from) / span) * 100;
      return w < 0.2 ? "" : `<span class="${cls}${to < from ? " is-off" : ""}" style="left:${x(Math.min(from, to))}%;width:${w.toFixed(2)}%">${w > 11 ? text : ""}</span>`;
    };
    return `<div class="sum-bar" role="img" aria-label="${nine ? "Half your index" : "Your index"} ${baseSigned}, slope ${change(parts.slope_part)}, rating ${change(parts.rating_part)}, Course Handicap ${chSigned}.">` +
      seg("p-base", 0, parts.base, baseSigned) + seg("p-slope", parts.base, parts.base + parts.slope_part, change(parts.slope_part)) + seg("p-rating", parts.base + parts.slope_part, ch, change(parts.rating_part)) + "</div>";
  }
  function sums() {
    if (!ready) return "";
    const row = (key, name, small, v, on) => `<tr${on ? ' class="is-on"' : ""}><th scope="row">${key ? `<i class="key ${key}"></i>` : ""}${name} <small>${small}</small></th><td>${v}</td></tr>`;
    return `<thead><tr><th scope="col">Part</th><th scope="col">Shots</th></tr></thead>\n<tbody>` + [
      row("p-base", nine ? "Half your index" : "Your index", `${nine ? "Rule 6.1b" : "Rule 6.1a"}${i < 0 ? ". A plus index counts as a number under zero" : ""}`, baseSigned),
      row("p-slope", `Slope ${sr}`, `Over ${M.STANDARD_SLOPE} adds to ${i < 0 ? "a plus index" : "your index"}, under it takes away (Rule 6.1a)`, change(parts.slope_part)),
      row("p-rating", `Rating ${rating(cr)}, par ${par}`, "A rating over par adds shots, one under takes them away (Rule 6.1a)", change(parts.rating_part)),
      row("", "Course Handicap", `The three added up, not rounded yet${ch < 0 && units(ch) ? `. You write it ${index(ch)}` : ""}`, chSigned, true),
      row("", `Times ${pct}`, `The allowance ${format.replace(/^in /, "for ").replace(/^at /, "is ")} (Rule 6.2a)`, `${ch * allow < 0 && units(ch * allow, 2) ? MINUS : ""}${(units(ch * allow, 2) / 100).toFixed(2)}`),
      row("", "Rounded", "To the nearest whole number, with .5 going up (Rule 6.2a)", ph < 0 ? `${-ph} back` : shots(ph), true),
    ].join("\n") + "</tbody>";
  }
  const base = i < 0 && units(i) ? `(${MINUS}${one(i)})` : one(i);
  const formula = ready ? `${base} ${nine ? "\u00f7 2 " : ""}\u00d7 ${sr} \u00f7 ${M.STANDARD_SLOPE} + (${rating(cr)} ${MINUS} ${par}) = ${chSigned}` : WAIT;

  const others = ready ? st.tees.map((t, k) => ({ ...t, name: `Tee ${k + 2}` })).filter((t) => teeOk(t, n)).map((t) => {
    const c = M.courseHandicap(i, t.cr, t.sr, t.par, n), p = M.playingHandicap(c, allow);
    return { ...t, ch: c, ph: p, vs: p - ph };
  }) : [];
  function tees() {
    if (!ready) return "";
    const back = (p) => (p < 0 ? `${-p} back` : p);
    const row = (t, k) => `<tr${k ? "" : ' class="is-on"'}><th scope="row">${t.name} <small>${rating(t.cr)}, ${t.sr}, par ${t.par}</small></th><td>${index(t.ch)}</td><td>${back(t.ph)}</td>${!others.length ? "" : `<td>${!k ? "this tee" : t.vs === 0 ? "same" : t.vs < 0 ? `${-t.vs} fewer` : `${t.vs} more`}</td>`}</tr>`;
    const list = [{ name: sample ? "Sample tee" : "Your tee", cr, sr, par, ch, ph }, ...others];
    return `<thead><tr><th scope="col">Tee</th><th scope="col">Course Handicap</th><th scope="col">Shots</th>${others.length ? '<th scope="col">Change</th>' : ""}</tr></thead>\n<tbody>${list.map(row).join("\n")}</tbody>`;
  }
  const teesNote = !ready ? WAIT : others.length
    ? `${others.map((t) => `${t.name} gives ${t.vs === 0 ? "the same number of shots as" : `${Math.abs(t.vs)} ${t.vs < 0 ? "fewer" : "more"} ${Math.abs(t.vs) === 1 ? "shot" : "shots"} than`} ${sample ? "the sample tee" : "your tee"}.`).join(" ")} All for ${who} ${format}, at ${pct}.`
    : "The same index gets more shots from a tee with a higher Slope Rating, or a Course Rating further over par.";

  function match() {
    if (!ready) return `<p>${WAIT}</p>`;
    const isMatch = f === "singles_match" || f === "fourball_match" || f === "custom";
    const hint = isMatch ? `You are set to ${f === "custom" ? "your own allowance" : FORMATS[f]}, at ${pct}.` : `You are set to ${FORMATS[f]}, at ${pct}. For a match, set Format at the top to singles (${pctText(M.FORMATS.singles_match)}%) or four-ball (${pctText(M.FORMATS.fourball_match)}%).`;
    if (st.o === null) return `<p>${hint}</p>`;
    const och = M.courseHandicap(st.o, cr, sr, par, n), oph = M.playingHandicap(och, allow);
    const m = M.matchStrokes(ph, oph), given = Math.max(m.a, m.b), them = index(st.o);
    const where = given ? matchWhere(M.allocate(given, si), si, unit) : "";
    const line = !given ? `A level match. You and the ${them} both play off zero.`
      : m.b ? `The ${them} gets ${shots(m.b)}${where}. You (${index(i)}) play off zero.`
      : `You (${index(i)}) get ${shots(m.a)}${where}. The ${them} plays off zero.`;
    return `<ul class="facts is-three"><li><b>${given}</b>${!given ? "shots either way" : `${given === 1 ? "shot" : "shots"} ${m.b ? "they get" : "you get"}`}</li><li><b>${plusWhole(ph)}</b>your Playing Handicap</li><li><b>${plusWhole(oph)}</b>their Playing Handicap</li></ul>` +
      `<p><b>${line}</b></p><p>This is on ${teeText}. ${hint} Course Handicaps: you ${index(ch)}, them ${index(och)}. The lower Playing Handicap plays off zero and the other player gets the difference (Appendix C).</p>`;
  }

  function strip() {
    if (!ready) return "";
    const near = i >= 0 ? Math.round(i) : null;
    return Array.from({ length: STRIP_MAX + 1 }, (_, k) => {
      const p = M.playingHandicap(M.courseHandicap(k, cr, sr, par, n), allow);
      return `<li${k === near ? ' class="is-on"' : ""}><small>Index ${k}</small> <b>${plusWhole(p)}</b></li>`;
    }).join("\n");
  }
  const stripNote = !ready ? WAIT : `Shots ${format}, at ${pct}, on ${teeText}.${i >= 0 ? ` The pink one is nearest to you.` : ""}${M.playingHandicap(M.courseHandicap(0, cr, sr, par, n), allow) < 0 ? " A number with + gives shots back." : ""}`;

  const allowNow = !ready ? WAIT : `Your Course Handicap on this tee is ${index(ch)}. At ${pct} ${format}${small ? "," : ""} you ${ph < 0 ? `give ${-ph} back` : `get ${ph}`}${allow === 1 ? "" : `, and at 100% you would ${full < 0 ? `give ${-full} back` : `get ${full}`}`}.`;

  return { ready, setup, answer, card, cardTitle, cardNote, bar, sums, formula, tees, teesNote, match, strip, stripNote, allowNow, allow: { format: f, pct: `${pctText(M.allowance("individual_stroke", st.sf))}%${st.sf ? ` (field under ${SMALL_FIELD})` : ""}` } };
}
