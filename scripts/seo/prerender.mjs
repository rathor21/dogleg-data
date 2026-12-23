// Prerender a static answer section into each tool page, so crawlers and AI answer engines
// that do not run JavaScript still read the tool's headline numbers.
//
//   node scripts/seo/prerender.mjs
//
// Every number comes from the page's own JS model (the same modules the browser loads), so
// the tables match the tool. The weather and aim tables are also checked cell by cell against
// the Python rows in analysis/<slug>/results/ ("answers", "answers_grid"): a mismatch throws
// before any page is written. After a model change, run that tool's export.py first. The script writes between <!-- prerender:start --> and
// <!-- prerender:end --> in each page. On the first run it inserts the markers: after </main>
// on the three tools whose <main> starts hidden (a hidden element drops out of many text
// extractors), and after the "What this answers" section on weather-carry, which already
// sits outside <main>. It also sets an "abstract" on the page's WebPage JSON-LD node.
// Rerunning with unchanged models leaves every file byte for byte the same.
//
// A page on the new design (dd.css) uses answersSection() for its section and can add slots: see writeSlots().

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createModel } from "../../site/ball-flight/flight.js";
import { createGapping } from "../../site/club-gapping/gapping.js";
import * as Air from "../../site/weather-carry/air.js";
import { clubTable } from "../../site/weather-carry/carry.js";
import { createView as createStrokesView } from "../../site/strokes-benchmark/view.js";
import { createAim } from "../../site/aim-sandbox/aim.js";
import { readAddress as readAimAddress } from "../../site/aim-sandbox/state.js";
import { words as aimWords } from "../../site/aim-sandbox/words.js";
import { createHole, readAddress as readAugusta } from "../../site/augusta-12/tool-model.js";
import { assumed as augustaAssumed, parts as augustaParts, words as augustaWords } from "../../site/augusta-12/tool-words.js";
import * as Putt from "../../site/putting-speed/putt.js";
import { pageView as puttView, parseQuery as puttQuery } from "../../site/putting-speed/view.js";
import { readState as speedState, words as speedWords } from "../../site/putting-speed/words.js";
import * as Tees from "../../site/tee-picker/tees.js";
import { pageView as teeView, parseQuery as teeQuery } from "../../site/tee-picker/view.js";
import * as Range from "../../site/range-ball/rangeball.js";
import { pageView as rangeView, parseQuery as rangeQuery, fmt as rangeFmt } from "../../site/range-ball/view.js";
import * as Putts from "../../site/make-putt/makeputt.js";
import { pageView as puttsView, parseQuery as puttsQuery, fmt as puttsFmt, LADDER_FT as PUTTS_LADDER } from "../../site/make-putt/view.js";
import { threeByHandicap, words as puttWords, worstMiss } from "../../site/make-putt/words.js";
import * as Ace from "../../site/hole-in-one/ace.js";
import { pageView as aceView, parseQuery as aceQuery } from "../../site/hole-in-one/view.js";
import * as Start from "../../site/putt-start-line/startline.js";
import { pageView as startView, parseQuery as startQuery, fmt as startFmt } from "../../site/putt-start-line/view.js";
import { readState as startState, words as startWords } from "../../site/putt-start-line/words.js";
import * as Up from "../../site/uphill-yardage/elevation.js";
import { pageView as upView, parseQuery as upQuery, signed as upSigned, PLAYER_INFO as UP_PLAYERS } from "../../site/uphill-yardage/view.js";
import * as Tempo from "../../site/swing-tempo/tempo.js";
import { pageView as tempoView, PRESET_INFO as TEMPO_PRESETS } from "../../site/swing-tempo/view.js";
import * as Drop from "../../site/drop-options/relief.js";
import { pageView as dropView, CHIPS as DROP_CHIPS, LIE_TEXT as DROP_LIES } from "../../site/drop-options/view.js";
import * as Speed from "../../site/swing-speed/speed.js";
import { pageView as speedView } from "../../site/swing-speed/view.js";
import * as Shuffle from "../../site/practice-shuffler/shuffler.js";
import { pageView as shuffleView } from "../../site/practice-shuffler/view.js";
import { createTeeShot, dataIn as teeShotData } from "../../site/tee-shot-distance/teeshot.js";
import { DEFAULTS as TEE_SHOT_START, createView as createTeeShotView } from "../../site/tee-shot-distance/view.js";
import { createWorth, dataIn as worthData } from "../../site/fairway-vs-rough/worth.js";
import { DEFAULTS as WORTH_START, createView as createWorthView } from "../../site/fairway-vs-rough/view.js";
import { figureHtml } from "../../site/assets/js/article.js";
import { CHARTS as FAIRWAY_CHARTS } from "../../site/fairway-vs-rough/charts.js";
import { createCharts as flightCharts } from "../../site/ball-flight/charts.js";
import { CHARTS as TEE_SHOT_CHARTS } from "../../site/tee-shot-distance/charts.js";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "site");
const readJson = (p) => JSON.parse(readFileSync(join(SITE, p), "utf8"));
const readResults = (p) => JSON.parse(readFileSync(join(SITE, "..", "analysis", p), "utf8"));
// Throws unless the text a cell prints is the text its results row would print.
function mustMatch(where, printed, fromResults) {
  if (printed !== fromResults) throw new Error(`${where}: page prints "${printed}", results file says "${fromResults}"`);
}
const START = "<!-- prerender:start -->";
const END = "<!-- prerender:end -->";
const NOTE = "<!-- Generated by scripts/seo/prerender.mjs from this page's own model. Edit the script and rerun it; hand edits here are overwritten. -->";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
// Plain text for JSON-LD: drop tags until none remain, drop stray angle brackets,
// then decode &nbsp; before &amp; so nothing is unescaped twice.
function strip(html) {
  let s = String(html);
  for (let prev = null; s !== prev; ) {
    prev = s;
    s = s.replace(/<[^>]*>/g, "");
  }
  return s.replace(/[<>]/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}
const n0 = (v) => Math.round(v).toLocaleString("en-US");
const n1 = (v) => v.toFixed(1);
const n2 = (v) => v.toFixed(2);
// Signed, with an ASCII minus so the number parses anywhere.
function signed(v, d) {
  const s = Math.abs(v).toFixed(d);
  if (Number(s) === 0) return s;
  return (v < 0 ? "-" : "+") + s;
}

// The search answers of a page on dd.css. Plain elements: dd.css styles them inside .answers.
// tables: [{ id, title, caption, html, long }], where html is a thead and a tbody.
function answersSection({ title, lead, tables, source }) {
  // t.long holds a row per handicap, with "estimate" beside the number.
  const table = (t) => `  <h3>${t.title}</h3>
  <div class="table-wrap" tabindex="0" role="region" aria-labelledby="${t.id}">
    <table${t.long ? ' class="data is-long"' : ""}>
<caption id="${t.id}">${t.caption}</caption>
${t.html}
    </table>
  </div>`;
  return `<section class="answers" id="answers" aria-labelledby="answers-h">
  <h2 id="answers-h">${title}</h2>
  <p class="answers-lead">${lead}</p>
${tables.map(table).join("\n")}
  <p class="source-line">${source}</p>
</section>`;
}

function flightModel() {
  const json = {};
  for (const n of ["model", "presets", "ideals", "windows", "camera"]) json[n] = readJson(`ball-flight/data/${n}.json`);
  return createModel(json);
}

// ---------------------------------------------------------------- 006 club gapping

function clubGapping(model) {
  const G = createGapping(model, readJson("club-gapping/data/gapping.json"));
  const HS = [0, 5, 10, 15, 20, 25, 30];
  const exactRef = (club, h, golfer) => {
    const r = G.referenceCarry(club, h, golfer);
    return r && r.band === h ? r : null;
  };
  const speedTag = (ds, golfer) => {
    const s = golfer === "men" ? "S1" : "S2";
    if (ds.basis === "measured") return `<span class="cell-tag t-meas">${s}</span>`;
    if (ds.basis === "interpolated") return `<span class="cell-tag t-interp">interp. ${s}</span>`;
    return `<span class="cell-tag t-mod">modeled</span>`;
  };
  const carryAt = (h, golfer) => {
    const ds = G.driverSpeed(h, golfer);
    return { ds, rows: new Map(G.bagTable(ds.mph).map((r) => [r.club, r])) };
  };
  const men = new Map(HS.map((h) => [h, carryAt(h, "men")]));
  const women = new Map(HS.map((h) => [h, carryAt(h, "women")]));

  const r15 = exactRef("7i", 15, "men");
  const r0 = exactRef("7i", 0, "men");
  const r25 = exactRef("7i", 25, "men");
  const w15 = exactRef("7i", 15, "women");
  const m15 = men.get(15).rows.get("7i").carryYd;
  const answer =
    `A 15-handicap man carries a 7-iron about ${r15.yd} yards (Shot Scope, measured). ` +
    `A scratch man carries it ${r0.yd} yards and a 25-handicap ${r25.yd} yards. ` +
    `A 15-handicap woman carries a 7-iron about ${w15.yd} yards (Shot Scope, measured).`;

  // Men: clubs down the side, handicaps across.
  const head = `<thead><tr><th scope="col" class="l">Club</th>${HS.map((h) => `<th scope="col">Hcp ${h} <span class="u">yd</span></th>`).join("")}</tr></thead>`;
  const speedRow = `<tr><th scope="row" class="l">Driver club speed <span class="u">mph</span></th>${HS.map((h) => {
    const ds = men.get(h).ds;
    return `<td>${n1(ds.mph)}${speedTag(ds, "men")}</td>`;
  }).join("")}</tr>`;
  const clubRows = G.clubIds.map((c) => `<tr><th scope="row" class="l">${esc(G.clubName(c))}</th>${HS.map((h) => `<td>${n0(men.get(h).rows.get(c).carryYd)}</td>`).join("")}</tr>`).join("");
  const refRow = (club, label) => `<tr><th scope="row" class="l">${label} <span class="tag tag-measured">measured</span></th>${HS.map((h) => {
    const r = exactRef(club, h, "men");
    return r ? `<td class="strong">${r.yd}<span class="cell-tag t-meas"><a href="#s${r.sourceId.slice(1)}">${r.sourceId}</a></span></td>` : `<td><span class="muted">none</span></td>`;
  }).join("")}</tr>`;
  const menTable = `<div class="table-wrap" tabindex="0" role="region" aria-labelledby="answers-men-cap">
      <table class="bag answers-table">
        <caption id="answers-men-cap">Carry by club and handicap, men, standard air, in yards. Model rows are modeled; Shot Scope rows are measured.</caption>
        ${head}
        <tbody>${speedRow}</tbody>
        <tbody>${clubRows}</tbody>
        <tbody>${refRow("7i", "7-iron, Shot Scope")}${refRow("pw", "Pitching wedge, Shot Scope")}</tbody>
      </table>
    </div>`;

  // Women: handicaps down the side.
  const wHead = `<thead><tr><th scope="col" class="l">Handicap</th><th scope="col">Driver club speed <span class="u">mph</span></th><th scope="col">Driver carry <span class="u">yd</span></th><th scope="col">7-iron carry, model <span class="u">yd</span></th><th scope="col">7-iron carry, Shot Scope <span class="u">yd</span></th></tr></thead>`;
  const wBody = HS.map((h) => {
    const { ds, rows } = women.get(h);
    const r = exactRef("7i", h, "women");
    return `<tr><th scope="row" class="l">${h}</th><td>${n1(ds.mph)}${speedTag(ds, "women")}</td><td>${n0(rows.get("driver").carryYd)}</td><td>${n0(rows.get("7i").carryYd)}</td><td class="strong">${r ? `${r.yd}<span class="cell-tag t-meas"><a href="#s${r.sourceId.slice(1)}">${r.sourceId}</a></span>` : `<span class="muted">none</span>`}</td></tr>`;
  }).join("");
  const womenTable = `<div class="table-wrap" tabindex="0" role="region" aria-labelledby="answers-women-cap">
      <table class="bag answers-table answers-narrow">
        <caption id="answers-women-cap">Driver and 7-iron carry by handicap, women, standard air, in yards.</caption>
        ${wHead}
        <tbody>${wBody}</tbody>
      </table>
    </div>`;

  const section = `<section class="card about answers" id="answers" aria-labelledby="answers-h">
  <h2 id="answers-h">How far should I hit my 7 iron for my handicap?</h2>
  <p class="answers-lead">${answer}</p>
  <p>The Dogleg Data ball flight model puts the 15-handicap man's 7-iron at ${n0(m15)} yards, short of Shot Scope. <a href="#sources">Why the two differ</a>.</p>
  <h3>Men, every club</h3>
  ${menTable}
  <h3>Women, driver and 7-iron</h3>
  ${womenTable}
  <p class="source-line">Measured: Shot Scope 7-iron (<a href="#s4">S4</a> men, <a href="#s5">S5</a> women) and pitching wedge (<a href="#s6">S6</a>, gender not stated) at published handicaps, TrackMan driver speed (<a href="#s1">S1</a>, <a href="#s2">S2</a>). Interp.: a straight line between two published handicaps. Modeled: every other carry, from the <a href="/ball-flight/">Dogleg Data ball flight model</a> at the handicap's driver speed. Use the tool above for metric units, any handicap or your own driver speed.</p>
</section>`;
  return { file: "club-gapping/index.html", section, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- 005 weather carry

function weatherCarry(model) {
  const PLAYER = "amateur";
  const row = (cond) => {
    const t = clubTable(model, PLAYER, { tempF: cond.tempF, elevFt: cond.elevFt, rh: Air.STANDARD_RH });
    const by = new Map(t.rows.map((r) => [r.club, r]));
    return { i7: by.get("7i"), dr: by.get("driver") };
  };
  const temps = [40, 50, 60, 70, 80, 90].map((t) => ({ label: `${t} F`, ...row({ tempF: t, elevFt: 0 }) }));
  const elevs = [
    [0, "Sea level"],
    [1000, "1,000 ft"],
    [2500, "2,500 ft"],
    [5000, "5,000 ft (Denver)"],
    [7000, "7,000 ft"],
  ].map(([e, label]) => ({ label, ...row({ tempF: 70, elevFt: e }) }));

  const cells = (r) => [n0(r.today_yd), signed(r.change_yd, 1), signed(r.change_pct, 1)].join(" ");
  const { answers } = readResults("005-weather-carry/results/005_results.json");
  for (const [mine, theirs] of [[temps, answers.by_temperature], [elevs, answers.by_elevation]]) {
    mustMatch("weather-carry rows", String(mine.length), String(theirs.length));
    mine.forEach((r, i) => {
      mustMatch(`weather-carry ${r.label} 7-iron`, cells(r.i7), cells(theirs[i].clubs["7i"]));
      mustMatch(`weather-carry ${r.label} driver`, cells(r.dr), cells(theirs[i].clubs.driver));
    });
  }

  const denver = elevs[3];
  const cold = temps[0];
  const answer =
    `At 5,000 feet, about Denver's elevation, an amateur's 7-iron carries about ${n0(denver.i7.change_yd)} yards farther than at sea level (${signed(denver.i7.change_pct, 1)}%) and the driver about ${n0(denver.dr.change_yd)} yards farther (modeled). ` +
    `At 40 F the same 7-iron carries about ${n1(Math.abs(cold.i7.change_yd))} yards shorter than on a 70 F day, and the driver about ${n1(Math.abs(cold.dr.change_yd))} yards shorter.`;

  const head = (first) => `<thead><tr><th scope="col">${first}</th><th scope="col" class="num">7-iron carry, yd</th><th scope="col" class="num">7-iron change, yd</th><th scope="col" class="num">7-iron change, %</th><th scope="col" class="num">Driver carry, yd</th><th scope="col" class="num">Driver change, yd</th><th scope="col" class="num">Driver change, %</th></tr></thead>`;
  const body = (rows) => rows.map((r) => `<tr><th scope="row">${esc(r.label)}</th><td class="num">${n0(r.i7.today_yd)}</td><td class="num">${signed(r.i7.change_yd, 1)}</td><td class="num">${signed(r.i7.change_pct, 1)}</td><td class="num">${n0(r.dr.today_yd)}</td><td class="num">${signed(r.dr.change_yd, 1)}</td><td class="num">${signed(r.dr.change_pct, 1)}</td></tr>`).join("");
  const table = (id, cap, first, rows) => `<div class="table-wrap answers-wrap" tabindex="0" role="region" aria-labelledby="${id}">
    <table class="field-table answers-table">
      <caption id="${id}">${cap}</caption>
      ${head(first)}
      <tbody>${body(rows)}</tbody>
    </table>
  </div>`;

  const section = `<section class="sources answers" id="answers" aria-labelledby="answers-title">
  <h2 id="answers-title">How much farther does a golf ball go at altitude, and how much shorter in the cold?</h2>
  <p class="answers-lead">${answer}</p>
  <p>Each change is against a standard day: 70&nbsp;F, sea level, 50% humidity. The swing stays the same; only the air changes.</p>
  <h3 class="field-h">Golf ball distance in cold and hot weather, at sea level</h3>
  ${table("answers-temp-cap", "Amateur 7-iron and driver carry by air temperature at sea level, 50% humidity, against a 70 F standard day", "Temperature", temps)}
  <h3 class="field-h">Golf ball distance at altitude, at 70 F</h3>
  ${table("answers-elev-cap", "Amateur 7-iron and driver carry by course elevation at 70 F, 50% humidity, standard pressure for the elevation, against sea level", "Elevation", elevs)}
  <p class="src-foot">Every number is modeled: the Dogleg Data ball flight model flies the amateur preset swing through air from the CIPM-2007 density equation (S1 to S5) at standard-atmosphere pressure (S10). Ball temperature, wind and roll are left out. The field figures above (S13 to S20) are measured rules of thumb and run a little higher. Use the tool for PGA Tour and LPGA Tour players, every club and your own conditions.</p>
</section>`;
  return { file: "weather-carry/index.html", section, answer, anchor: afterSection('id="how"') };
}

// ---------------------------------------------------------------- 007 strokes benchmark

function strokesBenchmark() {
  const view = createStrokesView(readJson("strokes-benchmark/data/benchmark.json"));
  const B = view.model;
  const CAT = { off_the_tee: "Off the tee", approach: "Approach", around_green: "Around the green", putting: "Putting" };
  const splits = [[20, 15], [15, 10]].map(([h, t]) => {
    const split = B.gapSplit(h, t);
    return { h, t, split, big: B.biggest(split) };
  });
  const [s2015, s1510] = splits;
  const answer =
    `A 20 handicap aiming for 15 loses the most strokes on ${CAT[s2015.big].toLowerCase()}: about ${n1(s2015.split[s2015.big])} of the 5. ` +
    `From 15 to 10, ${CAT[s1510.big].toLowerCase()} leads again with about ${n1(s1510.split[s1510.big])} of 5. Both are estimates from Arccos data. ` +
    `A 15 handicap hits ${n0(B.benchmark("gir_pct", 15).value)}% of greens in regulation and takes about ${n1(B.benchmark("putts", 15).value)} putts a round, from Shot Scope averages.`;

  const splitTable = `<thead><tr><th scope="col">Handicap</th>${B.CATEGORIES.map((c) => `<th scope="col">${CAT[c]}</th>`).join("")}<th scope="col">Biggest gap</th></tr></thead>
<tbody>${splits.map((s) => `<tr><th scope="row">${s.h} to ${s.t}</th>${B.CATEGORIES.map((c) => `<td>${n1(s.split[c])}</td>`).join("")}<td>${CAT[s.big]}</td></tr>`).join("\n")}</tbody>`;
  const section = answersSection({
    title: "Where do I lose strokes? Average stats by handicap",
    lead: answer,
    tables: [
      { id: "answers-split-cap", title: "Where the strokes go between handicaps", caption: "Strokes a round between two handicaps, by part of the game. An estimate from Arccos data, through Golf Monthly.", html: splitTable },
      { id: "answers-stats-cap", long: true, title: "Average stats by handicap", caption: "Shot Scope averages, through Golf Monthly. The 30 row is an estimate, and so is any number with an asterisk. Putts, three-putts and doubles are per round.", html: view.table([0, 5, 10, 15, 20, 25, 30]) },
    ],
    source: `Averages from Shot Scope, strokes from Arccos data. We count one handicap stroke as one stroke a round. <a href="#sources">Where the numbers come from</a> has every source and the limits. Type your own numbers <a href="#own">in the tool above</a>.`,
  });
  const v = view({ h: 15 }); // HCP_DEFAULT in site/assets/js/dd.js
  const slots = { answer: v.answer(), parts: v.parts(), "table-lead": v.tableLead(), table: v.table(), datasets: view.dataSets() };
  return { file: "strokes-benchmark/index.html", section, slots, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- 008 aim sandbox

function aimSandbox() {
  const D = readJson("aim-sandbox/data/aim.json");
  const M = createAim(D);
  const G = D.defaults.g; // water-right-pin-right
  const hole = M.preset(G);
  const [px, py] = hole.pin;
  const offset = (dx, dy) => {
    const parts = [];
    const lx = Math.round(Math.abs(dx)), ly = Math.round(Math.abs(dy));
    if (lx >= 1) parts.push(`${lx} yd ${dx < 0 ? "left" : "right"}`);
    if (ly >= 1) parts.push(`${ly} yd ${dy > 0 ? "long" : "short"}`);
    return parts.length ? `${parts.join(" and ")} of the flag` : "at the flag";
  };
  const rows = [];
  for (const h of [0, 10, 20, 30]) {
    for (const d of [100, 150, 200]) {
      const b = M.bestAim(hole, h, d, { ratio: D.ratio_default });
      rows.push({ h, d, b, where: offset(b.aim[0] - px, b.aim[1] - py) });
    }
  }
  const cells = (where, b) => [where, n2(b.expected), n2(b.flag_expected), n2(b.gain), b.verdict, b.at_edge].join(" | ");
  const grid = readResults("008-aim-sandbox/results/published.json").answers_grid;
  mustMatch("aim-sandbox rows", String(rows.length), String(grid.length));
  rows.forEach((r, i) => {
    const g = grid[i];
    mustMatch(`aim-sandbox row ${i}`, `${r.h} ${r.d}`, `${g.handicap} ${g.distance_yd}`);
    mustMatch(`aim-sandbox ${r.h} hcp ${r.d} yd`, cells(r.where, r.b), cells(offset(...g.offset_from_flag_yd), g));
  });
  const pick = rows.find((r) => r.h === 10 && r.d === 150);
  const water = hole.hazards.find((z) => z.kind === "water");
  const pinToWater = hole.width_yd / 2 - px + water.gap_yd;
  const answer = `A 10 handicap hitting 150 yards at a flag ${n0(pinToWater)} yards from water on the right should aim about ${pick.where}. ` +
    `That takes ${n2(pick.b.expected)} strokes on average against ${n2(pick.b.flag_expected)} aiming at the flag, by our estimate. ` +
    `The higher your handicap and the longer the shot, the farther from the water you should aim.`;
  const body = rows.map((r) => `<tr><th scope="row">${r.h}</th><td>${r.d} yd</td><td class="l nw">${r.where.replace(" and ", ", ").replace(" of the flag", "")}${r.b.verdict === "tossup" ? ", a toss-up" : ""}${r.b.at_edge ? ", as far as we look" : ""}</td><td>${n2(r.b.expected)}</td><td>${n2(r.b.flag_expected)}</td><td>${n2(r.b.gain)}</td></tr>`).join("\n");
  const section = answersSection({
    title: "Where should I aim on the green when there is water by the pin?",
    lead: answer,
    tables: [{
      id: "answers-cap", title: "Best aim by handicap and distance",
      caption: `The usual green on this page: ${n0(hole.width_yd)} yards wide and ${n0(hole.depth_yd)} deep, the flag ${n0(px)} yards right of the middle, and water ${n0(water.gap_yd)} yards off the right edge. Every number is an estimate.`,
      html: `<thead><tr><th scope="col">Handicap</th><th scope="col">Shot</th><th scope="col" class="l">Best aim, from the flag</th><th scope="col">Strokes, best aim</th><th scope="col">Strokes, at the flag</th><th scope="col">Saved</th></tr></thead>\n<tbody>${body}</tbody>`,
    }],
    source: `Shot spread from our Augusta 12th model and Arccos averages, and up and downs from Arccos. Inside ${D.tossup_strokes} strokes we call it a toss-up. Past a 20 handicap we carry the trend on. <a href="#sources">Where the numbers come from</a> has every source and the limits. Set your own shot <a href="#main">in the tool above</a>.`,
  });
  // The first screen and the folds, for the default shot.
  const S = readAimAddress("", D).S;
  const o = { ratio: S.r };
  const best = M.bestAim(hole, S.h, S.d, o);
  const at = (aim) => M.evaluate(hole, S.h, S.d, aim, o);
  const R = { best, flag: at(hole.pin), center: at([0, 0]), bestEval: at(best.aim), sens: M.bestAim(hole, S.h, S.d, { ...o, water_extra: D.water_sensitivity }) };
  const w = aimWords({ S, D, M, hole, R, cur: R.bestEval, aim: best.aim });
  const slots = { answer: w.answer(), why: w.why(), legend: w.legend(), cardsFor: `${w.setting()}. Every number is an estimate.`, compare: w.compare(), middle: w.middle(), waterCost: w.waterCost(), spreadFor: `${w.setting()}.`, pattern: w.pattern() };
  return { file: "aim-sandbox/index.html", section, slots, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- 003 the aim tool for Augusta's 12th

function augustaAim() {
  const grids = readJson("augusta-12/data/003_sandbox_grids.json");
  const geometry = readJson("augusta-12/data/003_chapters.json").geometry_yd;
  const hole = createHole(grids, geometry);
  const say = (tier, key) => {
    const b = hole.best(tier, key, false);
    return { ...b, off: augustaParts(b.at, grids.pins[key]).map(([v, way]) => `${v} yd ${way}`).join(", ") };
  };
  const PINS = ["left", "center", "sunday"];
  const rows = grids.tiers.map((t) => `<tr><th scope="row">${t}</th>${PINS.map((k) => { const b = say(t, k); return `<td class="nw">${b.off}<span class="m">${b.toss ? "toss-up" : `saves ${n2(b.saved)}`}</span></td>`; }).join("")}</tr>`);
  const sunday = say(15, "sunday");
  if (!grids.tiers.every((t) => say(t, "left").toss && say(t, "center").toss && !say(t, "sunday").toss)) throw new Error("augusta-12/tool.html: the lead no longer matches the tables");
  const answer = `At the Sunday flag, back right, a 15 handicap should aim ${sunday.off.replace(", ", " and ")} of it. That saves about ${n2(sunday.saved)} strokes against aiming at the flag, by our estimate. ` +
    "The left and center flags are toss-ups at every handicap from 0 to 20 in calm air, so go at them.";
  const section = answersSection({
    title: "Where should you aim on the 12th at Augusta National?",
    lead: answer,
    tables: [{ id: "answers-cap", title: "Best aim by handicap and flag", caption: "Yards from each flag on a calm day, and the strokes saved against aiming at the flag. Every number is an estimate. We have none past a 20 handicap.", html: `<thead><tr><th scope="col">Handicap</th><th scope="col">Left flag</th><th scope="col">Center flag</th><th scope="col">Sunday flag</th></tr></thead>\n<tbody>${rows.join("\n")}</tbody>` }],
    source: `Our model of the hole, with shot spread from Arccos and Shot Scope averages. Inside ${grids.tossup_threshold_strokes} strokes we call it a toss-up. <a href="#sources">Where the numbers come from</a> has every source and the limits. Set your own shot <a href="#main">in the tool above</a>.`,
  });
  const w = augustaWords({ S: { h: 15, ...readAugusta("") }, hole, grids, geometry });
  const slots = { answer: w.answer(), legend: w.legend(), why: w.why(), setting: w.setting(), compare: w.compare(), flags: w.flags(), assumed: augustaAssumed(grids) };
  return { file: "augusta-12/tool.html", section, slots, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- 012 putting speed

function puttingSpeed() {
  // The lead prints the page's own default screen (view.js), checked against results/published.json.
  const v = puttView(puttQuery(""));
  const pub = readResults("012-putting-speed/results/published.json").default.view;
  for (const k of ["hole_speed_text", "launch_text", "width_text", "hole_d_text", "limit_center_text", "len_text", "roll_text", "s_text"]) {
    mustMatch(`putting-speed default ${k}`, v[k], pub[k]);
  }
  const mph = (x) => n1(x * Putt.MPS_TO_MPH);
  // A flat putt on the same green with the same launch speed, in feet.
  const flat = (slope) => (Putt.rollPast(10, 3.048, Putt.launchSpeed(10, 3.048, 0.4318, slope), 0) + 3.048) / Putt.FT;
  const limit = Putt.maxRollPast(10, 0, 0) / Putt.FT;
  const answer =
    `Hit a level 10-foot putt like an ${n1(10 + 17 / 12)}-foot one and it stops 17 inches past the hole. On a stimp ${v.s_text} green it leaves the putter at ${mph(Putt.launchSpeed(10, 3.048, 0.4318, 0))} mph and reaches the hole at ${mph(Putt.holeSpeed(10, 0.4318, 0))} mph, estimates from Penner's physics of putting. ` +
    `A centered ball drops at up to ${mph(Putt.VC0)} mph. At your speed ${v.width_text} of the hole's ${v.hole_d_text} width catch the ball. ` +
    `Down a 4% slope the same putt needs the hit of a ${n1(flat(-4))}-foot flat one, and up it a ${n1(flat(4))}-foot one. Past ${n1(limit)} feet beyond the hole, even a centered ball lips out.`;

  // Stimp 7 to 13, the S4 table's range: a level 10 ft putt to finish 17 in past. Checked against results/grid.csv.
  const D = 10 * Putt.FT, R = 17 * Putt.IN;
  const rows = [7, 8, 9, 10, 11, 12, 13].map((s) => {
    const vh = Putt.holeSpeed(s, R, 0);
    return { s, v0: Putt.launchSpeed(s, D, R, 0), vh, w: Putt.effectiveWidth(vh), lim: Putt.maxRollPast(s, 0, 0), ns: Putt.noStopGradePct(s) };
  });
  const lines = readFileSync(join(SITE, "..", "analysis", "012-putting-speed", "results", "grid.csv"), "utf8").trim().split("\n");
  const head = lines[0].split(",");
  const col = (name) => head.indexOf(name);
  const grid = new Map(lines.slice(1).map((l) => l.split(",")).filter((c) => c[col("length_ft")] === "10" && c[col("slope_pct")] === "0.0" && c[col("roll_in")] === "17")
    .map((c) => [Number(c[col("stimp")]), c]));
  const cells = (v0, vh, w, lim, ns) => [n2(v0), n2(vh), n1(w * 100), n1(lim / Putt.FT), n1(ns)].join(" ");
  for (const r of rows) {
    const g = grid.get(r.s);
    if (!g) throw new Error(`putting-speed: no grid.csv row for stimp ${r.s}`);
    mustMatch(`putting-speed stimp ${r.s}`, cells(r.v0, r.vh, r.w, r.lim, r.ns),
      cells(...["launch_speed", "hole_speed", "effective_width_m", "max_roll_past_m", "no_stop_grade_pct"].map((k) => Number(g[col(k)]))));
  }
  const table = `<thead><tr><th scope="col">Stimp</th><th scope="col">Off the putter, mph</th><th scope="col">At the hole, mph</th><th scope="col">Hole that catches it, cm</th><th scope="col">Lips out past, ft</th><th scope="col">Never stops from, % downhill</th></tr></thead>
<tbody>${rows.map((r) => `<tr><th scope="row">${r.s}</th><td>${mph(r.v0)}</td><td>${mph(r.vh)}</td><td>${n1(r.w * 100)}</td><td>${n1(r.lim / Putt.FT)}</td><td>${n1(r.ns)}</td></tr>`).join("\n")}</tbody>`;
  const section = answersSection({
    title: "How fast should a putt reach the hole?",
    lead: answer,
    tables: [{ id: "answers-cap", title: "Putting speed by green speed", caption: "A straight, level 10-foot putt hit to finish 17 inches past. Every number is an estimate. Lips out past is for a ball in the middle of the hole.", html: table }],
    source: `Estimates from Penner's physics of putting, with a drop limit of 3.6 mph (1.63 m/s) for a centered ball and the flagstick out. 17 inches past is Dave Pelz's claim, and no source measured a best distance. <a href="#sources">Where the numbers come from</a> has every source and the limits. Set your own putt <a href="#main">in the tool above</a>.`,
  });
  const w = speedWords(speedState(""));
  const slots = { answer: w.answer(), ladderLead: w.ladderLead, ladder: w.ladder(), ladderLimit: w.ladderLimit, greensLead: w.greensLead, greens: w.greens(), slopeLead: w.slopeLead, slope: w.slope(), noStop: w.noStop, claims: w.claims(), drill: w.drill() };
  return { file: "putting-speed/index.html", section, slots, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- 013 tee picker

function teePicker() {
  // The lead prints the page's own default screen (view.js), checked against results/published.json.
  const v = teeView(teeQuery(""));
  const pub = readResults("013-tee-picker/results/published.json").default.view;
  for (const k of ["drive_text", "band_text", "pick_name", "pick_len_text", "proof", "headline"]) mustMatch(`tee-picker default ${k}`, v[k], pub[k]);
  const answer =
    `${v.headline.replace(" play ", " the PGA of America and USGA Tee It Forward chart (S1) says play ").replace("drive,", "total drive,")
      .replace(" On this card that is ", " On a card of the USGA's five suggested lengths, 3,600 to 6,800 yd (S4), that is ")} ` +
    `${v.proof.replace("(default, modeled)", "(modeled from Longleaf, S5)")}`;

  // The eight chart rows, with the set the default card points to. Checked against results/bands.csv.
  const card = Tees.DEFAULT_SETS.map(([name, yards]) => ({ name, yards }));
  const rows = Tees.CHART.map(([d]) => {
    const p = Tees.plan(d, card);
    const pick = p.sets[p.pick];
    return { d, lo: p.band.lo_yd, hi: p.band.hi_yd, pick: pick.name, yards: pick.yards, verdict: pick.status === "in" ? "in band" : `${n0(pick.gap_yd)} yd ${pick.status}` };
  });
  const lines = readFileSync(join(SITE, "..", "analysis", "013-tee-picker", "results", "bands.csv"), "utf8").trim().split("\n");
  const head = lines[0].split(",");
  const col = (name) => head.indexOf(name);
  const grid = new Map(lines.slice(1).map((l) => l.split(",")).map((c) => [Number(c[col("drive_yd")]), c]));
  for (const r of rows) {
    const g = grid.get(r.d);
    if (!g) throw new Error(`tee-picker: no bands.csv row for ${r.d} yd`);
    mustMatch(`tee-picker ${r.d} yd`, [n0(r.lo), n0(r.hi), r.pick].join(" "), [n0(Number(g[col("lo_yd")])), n0(Number(g[col("hi_yd")])), g[col("pick")]].join(" "));
  }
  const thead = `<thead><tr><th scope="col">Driver distance <span class="u">total, yd</span></th><th scope="col" class="num">18-hole length <span class="u">yd</span></th><th scope="col">Set on a five-set card</th></tr></thead>`;
  const tbody = rows.map((r) => `<tr><th scope="row">${r.d}</th><td class="num">${n0(r.lo)} to ${n0(r.hi)}</td><td>${esc(r.pick)} (${n0(r.yards)}), ${r.verdict}</td></tr>`).join("");
  const section = `<section class="card answers" id="answers" aria-labelledby="answers-h">
  <h2 id="answers-h">What tees should I play for my driving distance?</h2>
  <p class="answers-lead">${esc(answer)}</p>
  <div class="table-wrap" tabindex="0" role="region" aria-labelledby="answers-cap">
    <table class="tbl answers-table">
      <caption id="answers-cap">The Tee It Forward chart rows (S1), and the set each row points to on a card of 3,600, 4,400, 5,200, 6,000 and 6,800 yd (S4).</caption>
      ${thead}
      <tbody>${tbody}</tbody>
    </table>
  </div>
  <p class="source-line">Chart: PGA of America and USGA, Tee It Forward <span class="srcs">(<a class="sref" href="#s1">S1</a>)</span>, a guideline, rows every 25 yd. Set lengths: the USGA's suggested setup <span class="srcs">(<a class="sref" href="#s4">S4</a>)</span>; the names are ours. Between rows the tool above draws a straight line, labeled modeled. Use it for your own drive and card.</p>
</section>`;
  return { file: "tee-picker/index.html", section, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- 014 range ball converter

function rangeBall(model) {
  // The lead prints the page's own default screen (view.js), checked against results/published.json.
  const v = rangeView(rangeQuery(""), model);
  const pub = readResults("014-range-ball/results/published.json").default.view;
  for (const k of ["carry_text", "band_text", "headline"]) mustMatch(`range-ball default ${k}`, v[k], pub[k]);

  // One row per ratio test, checked against results/tests.csv, then the S3 robot's yard gaps.
  const lines = readFileSync(join(SITE, "..", "analysis", "014-range-ball", "results", "tests.csv"), "utf8").trim().split(/\r?\n/);
  const head = lines[0].split(",");
  const col = (name) => head.indexOf(name);
  const grid = new Map(lines.slice(1).map((l) => l.split(",")).map((c) => [c[col("id")], c]));
  const CLUB = { driver: "Driver", "7i": "7-iron", "6i": "6-iron", pw: "Pitching wedge", 50: "50\u00b0 wedge" };
  const rows = Range.GROUPS.flatMap((g) => Range.ratios(g)).map((r) => {
    const t = Range.TESTS.find((x) => x.id === r.id);
    const csv = grid.get(r.id);
    if (!csv) throw new Error(`range-ball: no tests.csv row for ${r.id}`);
    mustMatch(`range-ball ${r.id}`, `${t.premium_yd} ${t.range_yd} ${rangeFmt(r.gap_pct, 1)}`, `${csv[col("premium_yd")]} ${csv[col("range_yd")]} ${rangeFmt(Number(csv[col("gap_pct")]), 1)}`);
    return { src: t.source, club: CLUB[t.club], prem: t.premium_yd, rng: t.range_yd, gap: `${rangeFmt(r.gap_pct, 1)}% shorter` };
  });
  const s3 = [["Driver", Range.OFFSETS.driver], ["5-iron", Range.OFFSETS.mid], ["Pitching wedge", Range.OFFSETS.wedge]]
    .map(([club, off]) => ({ src: "S3", club, prem: "not printed", rng: "not printed", gap: `${Math.abs(off)} yd ${off > 0 ? "shorter" : "longer"} (robot)` }));
  const drv = Range.ratios("driver").map((r) => r.gap_pct);
  const answer = `Range balls carried ${rangeFmt(Math.min(...drv), 0)} to ${rangeFmt(Math.max(...drv), 0)} percent shorter than a premium ball with a driver in three launch monitor tests (S1, S2, S4). `
    + `${v.headline} At the wedge the tests split: the S3 robot had the range ball ${Math.abs(Range.OFFSETS.wedge)} yd longer with a pitching wedge.`;
  const thead = `<thead><tr><th scope="col">Test</th><th scope="col">Club</th><th scope="col" class="num">Premium carry <span class="u">yd</span></th><th scope="col" class="num">Range carry <span class="u">yd</span></th><th scope="col">Range ball</th></tr></thead>`;
  const tbody = [...rows, ...s3].map((r) => `<tr><th scope="row">${r.src}</th><td>${esc(r.club)}</td><td class="num">${r.prem}</td><td class="num">${r.rng}</td><td>${esc(r.gap)}</td></tr>`).join("");
  const section = `<section class="card answers" id="answers" aria-labelledby="answers-h">
  <h2 id="answers-h">How much shorter are range balls than real balls?</h2>
  <p class="answers-lead">${esc(answer)}</p>
  <div class="table-wrap" tabindex="0" role="region" aria-labelledby="answers-cap">
    <table class="tbl answers-table">
      <caption id="answers-cap">Carry with a premium ball and a range ball in four published tests (S1 to S4). S3 printed yard gaps only.</caption>
      ${thead}
      <tbody>${tbody}</tbody>
    </table>
  </div>
  <p class="source-line">Tests: Golf Monthly on a QuadMax <span class="srcs">(<a class="sref" href="#s1">S1</a>)</span>, GOLF.com on a GC Quad <span class="srcs">(<a class="sref" href="#s2">S2</a>)</span>, the GOLF.com robot <span class="srcs">(<a class="sref" href="#s3">S3</a>)</span> and Golf Digest at 10 shots per ball <span class="srcs">(<a class="sref" href="#s4">S4</a>)</span>. Each is one tester or robot with one range ball. No test covers limited flight balls, woods or hybrids. Use the tool above for your own carry.</p>
</section>`;
  return { file: "range-ball/index.html", section, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- 015 make-putt odds

function makePutt() {
  // The lead prints the page's own default length and handicap, revealed (view.js), checked against results/curves.csv.
  const v = puttsView({ ...puttsQuery(""), v: true });
  const lines = readFileSync(join(SITE, "..", "analysis", "015-make-putt", "results", "curves.csv"), "utf8").trim().split(/\r?\n/);
  const head = lines[0].split(",");
  const col = (name) => head.indexOf(name);
  const grid = new Map(lines.slice(1).map((l) => l.split(",")).map((c) => [Number(c[col("ft")]), c]));
  const pct = (x) => `${puttsFmt(x, 0)}%`;
  const cell = (ft, key) => {
    const g = grid.get(ft);
    if (!g) throw new Error(`make-putt: no curves.csv row for ${ft} ft`);
    return g[col(key)] === "" ? "no data" : pct(Number(g[col(key)]));
  };
  mustMatch("make-putt default tour", v.tour_text, cell(v.ft, "tour_pct"));
  mustMatch("make-putt default hcp", v.hcp_text, cell(v.ft, `hcp_${v.hcp}`));
  const [, lo, hi, made, tries] = Putts.S2.find(([, from, to]) => from < v.ft && v.ft <= to);
  const s6 = Putts.make(v.ft, v.hcp).s6[0];
  const answer =
    `From ${v.ft} feet a ${v.hcp} handicap makes about ${v.hcp_text} of putts, an estimate from Arccos averages. PGA Tour players make about half, by Mark Broadie's model of ShotLink data. ` +
    `In 2026 the PGA Tour counted ${puttsFmt(made, 2)}% made from ${lo} to ${hi} feet, over ${puttsFmt(tries, 0)} putts. Arccos has a ${v.hcp} handicap making ${s6.values[0][1]}% from ${s6.lo_ft} to ${s6.hi_ft} feet.`;

  const HC = [0, 5, 10, 15, 20, 25, 30];
  const rows = PUTTS_LADDER.map((ft) => {
    const tour = pct(Putts.make(ft, 0).tour_pct);
    mustMatch(`make-putt ${ft} ft tour`, tour, cell(ft, "tour_pct"));
    const cells = HC.map((h) => {
      const p = Putts.make(ft, h).hcp_pct;
      const text = p === null ? "no data" : pct(p);
      mustMatch(`make-putt ${ft} ft hcp ${h}`, text, cell(ft, `hcp_${h}`));
      return `<td>${text}</td>`;
    });
    const past = ft > Putts.AMATEUR_FT[1]; // no handicap has a number, so one cell says it
    return `<tr><th scope="row">${ft} ft</th><td>${tour}</td>${past ? `<td class="l" colspan="${HC.length}">No data past ${Putts.AMATEUR_FT[1]} feet</td>` : cells.join("")}</tr>`;
  });
  const bands = Putts.S2.map(([, from, to, p, n]) => `<tr><th scope="row">${from === 0 ? `Under ${to} ft` : to === null ? `Over ${from} ft` : `${from} to ${to} ft`}</th><td>${puttsFmt(p, 2)}%</td><td>${puttsFmt(n, 0)}</td></tr>`);
  const section = answersSection({
    title: "What percentage of putts should I make from this distance?",
    lead: answer,
    tables: [
      { id: "answers-cap", title: "Make percent by putt length and handicap", caption: "The share of putts that go in for Tour pros, then for each handicap from 0 to 30. Every number is an estimate. The handicap averages stop at 14 feet.", html: `<thead><tr><th scope="col">Length</th><th scope="col">Tour pros</th>${HC.map((h) => `<th scope="col" aria-label="${h} handicap">${h}</th>`).join("")}</tr></thead>\n<tbody>${rows.join("\n")}</tbody>` },
      { id: "answers-tour-cap", title: "What PGA Tour players made in 2026", caption: "Counted by the PGA Tour through December 21, 2026.", html: `<thead><tr><th scope="col">Putts from</th><th scope="col">Made</th><th scope="col">Putts counted</th></tr></thead>\n<tbody>${bands.join("\n")}</tbody>` },
    ],
    source: `Tour pros from Mark Broadie's model of 2003 to 2010 ShotLink data. Handicaps from Arccos averages up to 20, and from Shot Scope averages above that. <a href="#sources">Where the numbers come from</a> has every source and the limits. Set your own putt <a href="#main">in the tool above</a>.`,
  });
  const w = puttWords({ d: v.ft, h: v.hcp });
  const f = Putts.fit();
  const list = (xs) => `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;
  const miss = f.map((x) => x.rms_pts);
  const slots = {
    answer: w.answer(), ladder: w.ladder(), counted: w.counted(), half: w.half(), three: w.three(), threeHcp: threeByHandicap(), drill: w.drill(), miss: String(worstMiss()),
    fit: `The aim spread comes out at ${list(f.map((x) => puttsFmt(x.sa_deg, 2)))} degrees for a ${list(f.map((x) => x.hcp))} handicap. It misses the three bands by ${puttsFmt(Math.min(...miss), 1)} to ${puttsFmt(Math.max(...miss), 1)} points (root mean square).`,
  };
  return { file: "make-putt/index.html", section, slots, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- 016 hole-in-one odds

function holeInOne() {
  // The lead prints the page's own default screen (view.js), checked against results/published.json and results/grid.csv.
  const v = aceView(aceQuery(""));
  const pub = readResults("016-hole-in-one/results/published.json").default.view;
  for (const k of ["hcp_text", "tour_text", "len_text"]) mustMatch(`hole-in-one default ${k}`, v[k], pub[k]);
  const lines = readFileSync(join(SITE, "..", "analysis", "016-hole-in-one", "results", "grid.csv"), "utf8").trim().split(/\r?\n/);
  const head = lines[0].split(",");
  const col = (name) => head.indexOf(name);
  const grid = new Map(lines.slice(1).map((l) => l.split(",")).map((c) => [Number(c[col("yd")]), c]));
  const cell = (yd, key) => {
    const g = grid.get(yd);
    if (!g) throw new Error(`hole-in-one: no grid.csv row for ${yd} yd`);
    return Ace.oddsText(Number(g[col(key)]));
  };
  mustMatch("hole-in-one default hcp", v.hcp_text, cell(v.yd, `hcp_${v.hcp}_n`));
  mustMatch("hole-in-one default tour", v.tour_text, cell(v.yd, "tour_n"));
  const avg = Ace.CLAIMS.find(([src, who]) => src === "S1" && who === "average")[2];
  const answer =
    `From ${v.len_text} a ${v.hcp} handicap makes about ${v.hcp_text.replace("1 in", "1 ace in")} tee shots, modeled from Shot Scope par-3 misses by handicap (S10). ` +
    `A PGA Tour player makes about ${v.tour_text}, modeled from PGA Tour 2026 proximity (S7). ` +
    `The famous ${avg.toLocaleString("en-US")} to 1 for an average player (National Hole in One Registry, S1) comes with no method.`;

  const HC = [0, 10, 15, 20, 25];
  const rows = [100, 125, 150, 175, 200, 225, 250].map((yd) => {
    const r = Ace.make(yd, 0);
    const tour = Ace.oddsText(r.tour_n);
    mustMatch(`hole-in-one ${yd} yd tour`, tour, cell(yd, "tour_n"));
    const hcps = HC.map((h) => {
      const text = Ace.oddsText(Ace.make(yd, h).hcp_n);
      mustMatch(`hole-in-one ${yd} yd hcp ${h}`, text, cell(yd, `hcp_${h}_n`));
      return text;
    });
    return { yd, note: yd < Ace.S10_MID_YD[0] ? "held flat" : r.extrap ? "extended" : "", tour, hcps };
  });
  const thead = `<thead><tr><th scope="col">Length <span class="u">yd</span></th>${HC.map((h) => `<th scope="col" class="num">${h} hcp <span class="u">MODELED, S10</span></th>`).join("")}<th scope="col" class="num">PGA Tour <span class="u">MODELED, S7</span></th></tr></thead>`;
  const tbody = rows.map((r) => `<tr><th scope="row">${r.yd}${r.note ? ` <span class="u">${r.note}</span>` : ""}</th>${r.hcps.map((t) => `<td class="num">${t}</td>`).join("")}<td class="num">${r.tour}</td></tr>`).join("");
  const section = `<section class="card answers" id="answers" aria-labelledby="answers-h">
  <h2 id="answers-h">What are my odds of a hole in one?</h2>
  <p class="answers-lead">${esc(answer)}</p>
  <p class="answers-cap" id="answers-cap">Odds of an ace with one tee shot at stimp 10, by par-3 length: 0 to 25 handicap from Shot Scope par-3 misses (S10) and PGA Tour from 2026 proximity (S7), both modeled. Under 125 yd the model holds the odds flat; past 225 yd it runs the last line on, past the data.</p>
  <div class="table-wrap" tabindex="0" role="region" aria-labelledby="answers-cap">
    <table class="tbl answers-table">
      ${thead}
      <tbody>${tbody}</tbody>
    </table>
  </div>
  <p class="source-line">Model: a round pattern of tee shots centred on the pin, its spread set by the mean miss, times the area where a rolling ball still drops <span class="srcs">(<a class="sref" href="#s12">S12</a>)</span>. That area is an upper bound: no bounce, spin or fly-in, so real odds run longer. Misses: Shot Scope <span class="srcs">(<a class="sref" href="#s10">S10</a>)</span>, PGA Tour 2026 <span class="srcs">(<a class="sref" href="#s7">S7</a>)</span>. Use the tool above for your own length, handicap and green speed.</p>
</section>`;
  return { file: "hole-in-one/index.html", section, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- 017 putt start-line lab

function puttStartLine() {
  // The lead prints the page's own default screen (view.js), checked against results/published.json, and the
  // table is checked cell by cell against results/answers_ft.csv and results/ladder.csv.
  const v = startView(startQuery(""));
  const pub = readResults("017-putt-start-line/results/published.json");
  for (const k of ["start_text", "result_text", "chance_text", "len_text"]) mustMatch(`putt-start-line default ${k}`, v[k], pub.default.view[k]);
  const face = Start.make(4, 1, 0, 0.87, "dying");
  const path = Start.make(4, 0, -1, 0.87, "dying");
  mustMatch("putt-start-line face 1 open start", Start.degText(face.start), pub.headline.face_open_texts[0]);
  mustMatch("putt-start-line face 1 open miss", Start.missText(face.miss_m, "m"), pub.headline.face_open_texts[1]);
  mustMatch("putt-start-line path 1 out-to-in start", Start.degText(path.start), pub.headline.path_out_in_texts[0]);
  if (face.drops || !path.drops) throw new Error("putt-start-line: the headline pair no longer splits into a miss and a make");
  const read = (name) => {
    const lines = readFileSync(join(SITE, "..", "analysis", "017-putt-start-line", "results", name), "utf8").trim().split(/\r?\n/);
    const head = lines[0].split(",");
    return lines.slice(1).map((l) => Object.fromEntries(l.split(",").map((c, i) => [head[i], c])));
  };
  const answers = new Map(read("answers_ft.csv").map((r) => [Number(r.ft), r]));
  const ladder = new Map(read("ladder.csv").filter((r) => r.unit === "ft").map((r) => [Number(r.len), r]));
  const deg = (x) => startFmt(x, 2);
  const share = (x) => startFmt(100 * x, 0);
  const words = (t) => t.replace(/\bdeg\b/, "degrees");
  const answer =
    `You miss left or right because of where the putter face points. The face sets about ${share(Start.WF)}% of where a putt starts and the path ${share(1 - Start.WF)}%, in Karlsen's study and the SAM PuttLab software. Other sources give the face ${share(Start.WF_RANGE[0])} to ${share(Start.WF_RANGE[1])}%. ` +
    `Turn the face 1 degree open and the putt starts ${words(Start.degText(face.start))}. On a dying 4-meter putt that misses the hole by ${Start.missText(face.miss_m, "m")}. A path 1 degree out-to-in starts it ${words(Start.degText(path.start))}, and it drops. ` +
    `From 10 feet at firm speed, an average amateur's starts drop ${v.chance_text.replace(/ from .*$/, "").replace(/^About/, "about")} on start line alone, an estimate. Read, speed and the green add misses on top.`;
  const rows = Start.LADDER_FT.map((ft) => {
    const d = ft * Start.FT;
    const a = answers.get(ft), l = ladder.get(ft);
    if (!a || !l) throw new Error(`putt-start-line: no results row for ${ft} ft`);
    const dy = deg(Start.tolDeg(d, "dying")), fi = deg(Start.tolDeg(d, "firm"));
    mustMatch(`putt-start-line ${ft} ft dying`, dy, deg(Number(l.tol_dying)));
    mustMatch(`putt-start-line ${ft} ft firm`, fi, deg(Number(l.tol_firm)));
    const ps = Start.PRESETS.map(([k, sd]) => {
      const t = Start.pctText(Start.pMake(d, 0, sd, "firm"));
      mustMatch(`putt-start-line ${ft} ft ${k}`, t, Start.pctText(Number(a[`${k}_firm`])));
      return t;
    });
    return { ft, dy, fi, ps };
  });
  const names = { tour: "Top Tour pros", elite: "Elite golfers", hcp10: "10 handicap", amateur: "Average amateur" };
  const short = (t) => t.replace("more than 99 in 100", "99+").replace(/ in 100$/, "");
  const table = `<thead><tr><th scope="col">Length</th><th scope="col">Dying putt allows</th><th scope="col">Firm putt allows</th>${Start.PRESETS.map(([k, sd]) => `<th scope="col">${names[k]}, ${deg(sd)}\u00b0</th>`).join("")}</tr></thead>
<tbody>${rows.map((r) => `<tr><th scope="row">${r.ft} ft</th><td>${r.dy}\u00b0</td><td>${r.fi}\u00b0</td>${r.ps.map((t) => `<td>${short(t)}</td>`).join("")}</tr>`).join("\n")}</tbody>`;
  const section = answersSection({
    title: "Why do I miss putts left or right?",
    lead: answer,
    tables: [{ id: "answers-cap", title: "How much start error each putt length allows", caption: "The largest start error that still drops, then the putts out of 100 that drop at firm speed on start line alone, by how much a golfer's starts vary. Every number is an estimate. The first three groups are counted from the golfer's own aim, the average amateur from the target.", html: table }],
    source: `Estimates for a straight, flat putt with no error in read, speed or aim, so real make rates sit lower. <a href="#sources">Where the numbers come from</a> has every source and the limits. Set your own face, path and length <a href="#main">in the tool above</a>.`,
  });
  const w = startWords(startState(""));
  const slots = { answer: w.answer(), caption: w.caption, sum: w.sum(), readout: w.readout, width: w.widthNote, impact: w.impact, chanceLead: w.chanceLead, chance: w.chance(), ladder: w.ladder(), ladderYou: w.ladderYou, coach: w.coach };
  return { file: "putt-start-line/index.html", section, slots, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- 018 uphill and downhill yardage

function uphillYardage(model) {
  // The lead prints the page's own default screen (view.js), checked against results/published.json, and the
  // table is checked cell by cell against results/table.csv.
  const E = Up.createElevation(model, readJson("uphill-yardage/data/launch.json"));
  const v = upView(E, upQuery(""));
  const pub = readResults("018-uphill-yardage/results/published.json");
  for (const k of ["big", "change_line", "club_line", "lead", "h_text", "d_text"]) mustMatch(`uphill-yardage default ${k}`, v[k], pub.default.view[k]);
  const lines = readFileSync(join(SITE, "..", "analysis", "018-uphill-yardage", "results", "table.csv"), "utf8").trim().split(/\r?\n/);
  const head = lines[0].split(",");
  const rows = new Map(lines.slice(1).map((l) => Object.fromEntries(l.split(",").map((c, i) => [head[i], c]))).map((r) => [`${r.player}|${r.club}`, r]));
  const cols = ["h_m30", "h_m20", "h_m10", "h_p10", "h_p20", "h_p30"];
  const c7 = Object.fromEntries(Up.PLAYERS.map((p) => [p, Up.distText(-E.changeYd("7i", p, 10), "yd")]));
  for (const p of Up.PLAYERS) mustMatch(`uphill-yardage 7 iron +10 yd ${p}`, c7[p], pub.headline.change_7i_plus10_texts[p]);
  const body = Up.PLAYERS.map((p) => {
    const r = rows.get(`${p}|7i`);
    if (!r) throw new Error(`uphill-yardage: no results row for ${p} 7i`);
    const flat = String(Math.floor(E.carryTo("7i", p, 0) + 0.5));
    mustMatch(`uphill-yardage ${p} 7i level carry`, flat, String(Math.floor(Number(r.flat_yd) + 0.5)));
    const cells = Up.TABLE_H_YD.map((h, i) => {
      const x = E.changeYd("7i", p, h);
      const t = x === null ? "does not reach" : upSigned(x);
      mustMatch(`uphill-yardage ${p} 7i ${h} yd`, t, r[cols[i]] === "" ? "does not reach" : upSigned(Number(r[cols[i]])));
      return t;
    });
    const info = UP_PLAYERS[p];
    const src = info.ref ? `${info.src}, ${info.ref}` : info.src;
    return `<tr><th scope="row">${esc(info.name)} <span class="u">${esc(src)}</span></th><td class="num">${flat}</td>${cells.map((t) => `<td class="num">${esc(t)}</td>`).join("")}</tr>`;
  }).join("");
  const answer =
    `A green 30 ft (10 yd) above you plays about ${c7.pga.replace(/ yd$/, "")} to ${c7.amateur} longer with a 7 iron, modeled: Tour men ${c7.pga}, Tour women ${c7.lpga} and an average amateur ${c7.amateur}, from the Dogleg Data ball flight model with TrackMan 2023 Tour presets (S1, S2). ` +
    `At ${v.d_text} to a green ${v.h_text}, an average amateur's shot ${v.big.replace(/^Plays/, "plays")} with a ${v.club_line.replace(/^(\w+ \w+)/, (m) => m.toLowerCase())}. ` +
    "Higher, steeper flights lose less to a rise, and downhill gains less than uphill costs. Measuring elevation change is not allowed in a round under Rule 4.3a(1) (S11).";
  const thead = `<thead><tr><th scope="col">7 iron</th><th scope="col" class="num">Level carry <span class="u">yd</span></th>${Up.TABLE_H_YD.map((h) => `<th scope="col" class="num">${Math.abs(h)} yd ${h > 0 ? "up" : "down"} <span class="u">${Math.abs(h) * 3} ft</span></th>`).join("")}</tr></thead>`;
  const section = `<section class="card answers" id="answers" aria-labelledby="answers-h">
  <h2 id="answers-h">How much club for an uphill shot?</h2>
  <p class="answers-lead">${esc(answer)}</p>
  <p class="answers-cap" id="answers-cap">Change in 7 iron carry, yd, for a green above (up) or below (down) the ball, against the model's own level carry. Negative is shorter. MODELED: no published test measures carry to a raised green.</p>
  <div class="table-wrap" tabindex="0" role="region" aria-labelledby="answers-cap">
    <table class="tbl answers-table">
      ${thead}
      <tbody>${body}</tbody>
    </table>
  </div>
  <p class="source-line">Model: the 004 ball flight model in still, standard air, with the flight ending where the ball comes down through the green&rsquo;s height <span class="srcs">(<a class="sref" href="#s16">S16</a>)</span>. Tour presets from TrackMan 2023 <span class="srcs">(<a class="sref" href="#s1">S1</a>,</span> <span class="srcs"><a class="sref" href="#s2">S2</a>)</span>; the average amateur preset has no handicap source. Use the tool above for your own distance, height and player.</p>
</section>`;
  return { file: "uphill-yardage/index.html", section, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- 019 swing tempo trainer

function swingTempo() {
  // The lead prints the page's own default screen (view.js), checked against results/published.json, and the table
  // is checked cell by cell against results/presets.csv.
  const ref = readJson("swing-tempo/data/reference.json");
  const v = tempoView(Tempo.stateFromUrl(""), ref);
  const pub = readResults("019-swing-tempo/results/published.json");
  for (const k of ["count", "lead", "beat_line"]) mustMatch(`swing-tempo default ${k}`, v[k], pub.default.view[k]);
  const lines = readFileSync(join(SITE, "..", "analysis", "019-swing-tempo", "results", "presets.csv"), "utf8").trim().split(/\r?\n/);
  const head = lines[0].split(",");
  const rows = new Map(lines.slice(1).map((l) => Object.fromEntries(l.split(",").map((c, i) => [head[i], c]))).map((r) => [r.key, r]));
  const keys = [...Tempo.PRESET_KEYS.full, ...Tempo.PRESET_KEYS.putt];
  const body = keys.map((k) => {
    const r = rows.get(k);
    if (!r) throw new Error(`swing-tempo: no results row for ${k}`);
    const [b, d] = Tempo.presetTimes(k);
    const cells = [Tempo.timeText(b), Tempo.timeText(d), Tempo.timeText(b + d), Tempo.ratioText(b, d), Tempo.beat(d).bpm_text];
    const want = [Tempo.timeText(Number(r.back_s)), Tempo.timeText(Number(r.down_s)), Tempo.timeText(Number(r.back_s) + Number(r.down_s)),
      `${Tempo.fixed(Number(r.ratio), 1)} to 1`, `${Tempo.fixed(Number(r.bpm), 0)} bpm`];
    cells.forEach((c, i) => mustMatch(`swing-tempo ${k} column ${i}`, c, want[i]));
    const info = TEMPO_PRESETS[k];
    const sub = k === "sam" ? `SAM PuttLab tour mean, n=99, ${info.src}` : `frames at 30 fps, ${info.src}`;
    return `<tr><th scope="row">${esc(k === "sam" ? "Putting" : info.chip)} <span class="u">${esc(sub)}</span></th>${cells.map((c) => `<td class="num">${esc(c)}</td>`).join("")}</tr>`;
  }).join("");
  const h = pub.headline;
  const [pb, pd] = Tempo.presetTimes("sam");
  mustMatch("swing-tempo putting ratio", Tempo.ratioText(pb, pd), h.putt_ratio);
  mustMatch("swing-tempo 24/8 bpm", Tempo.beat(Tempo.presetTimes("24-8")[1]).bpm_text, h.bpm_24_8);
  const answer =
    `A good full swing tempo is a count near 3 to 1: tour players take about ${v.back_text} from takeaway to the top and ${v.down_text} from the top to impact, 24/8 frames at 30 fps (S5). ` +
    `Measured tour ratios run from ${h.s1_ratio} (S1) to ${h.s7_ratio} (S7), and the putting stroke runs near ${h.putt_ratio} (S15). ` +
    "No source shows that changing your ratio improves results (G2); in the one study of skilled and less skilled golfers, the backswing time and its spread differed, and the study tested no ratio (S10).";
  const section = `<section class="card answers" id="answers" aria-labelledby="answers-h">
  <h2 id="answers-h">What is a good golf swing tempo?</h2>
  <p class="answers-lead">${esc(answer)}</p>
  <p class="answers-cap" id="answers-cap">Tour Tempo counts in frames at 30 fps (S5, S6) and the tour putting mean (S15): backswing (takeaway to top), downswing (top to impact), the time to impact, the ratio, and a steady beat one downswing apart.</p>
  <div class="table-wrap" tabindex="0" role="region" aria-labelledby="answers-cap">
    <table class="tbl answers-table">
      <thead><tr><th scope="col">Count</th><th scope="col" class="num">Backswing</th><th scope="col" class="num">Downswing</th><th scope="col" class="num">To impact</th><th scope="col" class="num">Ratio</th><th scope="col" class="num">Steady beat</th></tr></thead>
      <tbody>${body}</tbody>
    </table>
  </div>
  <p class="source-line">Frame counts from Tour Tempo as S1 reports them <span class="srcs">(<a class="sref" href="#s5">S5</a>)</span>; 18/6 from the vendor&rsquo;s app <span class="srcs">(<a class="sref" href="#s6">S6</a>)</span>; putting from SAM PuttLab tour data, n=99 <span class="srcs">(<a class="sref" href="#s15">S15</a>)</span>. Use the tool above to hear a count or type your own times.</p>
</section>`;
  return { file: "swing-tempo/index.html", section, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- 020 drop options helper

function dropOptions() {
  // The lead prints the page's own default screen (view.js), checked against results/published.json; each table row
  // runs the page's model on a situation's preset and is checked against published.json "answers".
  const pub = readResults("020-drop-options/results/published.json");
  const v = dropView(Drop.stateFromUrl(""));
  for (const k of ["headline", "gap", "head_math"]) mustMatch(`drop-options default ${k}`, v[k], pub.default.view[k]);
  const st = Drop.stateFromUrl("");
  const lower = (s) => s.slice(0, 1).toLowerCase() + s.slice(1);
  const spot = (id) => `${st.spots[id][0]} yd in the ${DROP_LIES[st.spots[id][1]].toLowerCase()}`;
  const best = v.rows[0], next = v.rows[1];
  const answer =
    `At red stakes with the ball crossing the edge ${st.ref} yd out, ${lower(best.name)} at ${spot(best.id)} scores best: ` +
    `${v.head_math} strokes to hole out for a ${v.baseline_label} (MODELED from S11), ${v.gap} at ${spot(next.id)}. ` +
    "Each relief option costs 1 penalty stroke, apart from the drop outside a bunker and the E-5 fairway drop at 2 (S4, S6), so compare where each option lets you drop, then check the Rules for where you may drop.";
  const body = Object.keys(DROP_CHIPS).map((sit) => {
    const want = pub.answers[sit];
    const cells = {};
    for (const h of ["tour", "15"]) {
      const s2 = Drop.stateFromUrl(want[h].url);
      const rows = Drop.rank(s2.situation, s2.e5, s2.baseline, s2.ref, s2.spots);
      const hd = Drop.headline(rows);
      mustMatch(`drop-options ${sit} ${h} best`, rows[0].id, want[h].best);
      mustMatch(`drop-options ${sit} ${h} total`, rows[0].total_text, want[h].total_text);
      mustMatch(`drop-options ${sit} ${h} gap`, hd.gap, want[h].gap);
      cells[h] = { row: rows[0], gap: hd.gap, ref: s2.ref };
    }
    if (cells.tour.row.id !== cells["15"].row.id) throw new Error(`drop-options ${sit}: Tour and 15 pick different options`);
    const r = cells["15"].row;
    const where = `${DROP_CHIPS[sit]}${sit === "lost" ? ", E-5 in play" : ""}, ${cells["15"].ref} yd`;
    return `<tr><th scope="row">${esc(where)}</th><td>${esc(r.name)} <span class="u">${esc(`${r.yd} yd, ${r.lie}`)}</span></td><td class="nw">${esc(r.rule)}</td>` +
      `<td class="num">${esc(cells.tour.row.total_text)}</td><td class="num">${esc(r.total_text)}</td><td>${esc(cells["15"].gap)}</td></tr>`;
  }).join("");
  const section = `<section class="card answers" id="answers" aria-labelledby="answers-h">
  <h2 id="answers-h">Where do I drop, and which relief option is best?</h2>
  <p class="answers-lead">${esc(answer)}</p>
  <p class="answers-cap" id="answers-cap">The best option for each situation's worked example: penalty strokes plus expected strokes to hole out from the drop spot. Tour totals from PGA Tour shots (S11); 15 handicap totals MODELED from that table (G1).</p>
  <div class="table-wrap" tabindex="0" role="region" aria-labelledby="answers-cap">
    <table class="tbl answers-table">
      <thead><tr><th scope="col">Situation, distance to the hole</th><th scope="col">Best option and spot</th><th scope="col">Rule</th><th scope="col" class="num">Tour total</th><th scope="col" class="num">15 hcp total</th><th scope="col">15 hcp, next option</th></tr></thead>
      <tbody>${body}</tbody>
    </table>
  </div>
  <p class="source-line">Expected strokes from Broadie, PGA Tour 2003 to 2010 <span class="srcs">(<a class="sref" href="#s11">S11</a>)</span>; relief options from the Rules of Golf <span class="srcs">(<a class="sref" href="#s1">S1</a>, <a class="sref" href="#s3">S3</a>, <a class="sref" href="#s4">S4</a>, <a class="sref" href="#s5">S5</a>, <a class="sref" href="#s6">S6</a>)</span>. The table compares expected scores; the Rules decide where you may drop. Use the tool above to set your own spots.</p>
</section>`;
  return { file: "drop-options/index.html", section, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- 021 swing speed gain calculator

function swingSpeed() {
  // The lead prints the page's own default screen (view.js), checked against results/published.json; each table row
  // runs the page's model at a ladder speed with +5 mph and is checked against published.json "answers".
  const pub = readResults("021-swing-speed/results/published.json");
  const st = Speed.stateFromUrl("");
  const v = speedView(st);
  for (const k of ["headline", "per_mph", "strokes_math"]) mustMatch(`swing-speed default ${k}`, v[k], pub.default.view[k]);
  const a = Speed.answer(st.speed, st.gain, st.smash, st.kind, st.units);
  const answer =
    `For an average amateur driver at ${a.club_now} mph club speed, our ball flight model gives about ${a.per_mph_total} yd of total and ${a.per_mph_carry} yd of carry per mph (MODELED, S8). ` +
    `${a.headline}, at 0.098 strokes per yard of driving distance (S16, an average from amateur rounds). ` +
    "Vendor rules of thumb of up to 3 yd per mph are ceilings (S1, S3), and pooled controlled training trials measured +2.3 mph of club speed with low certainty (S20).";
  const want = new Map(pub.answers.map((r) => [r.key, r]));
  const rows = [...Speed.LADDER].filter((r) => r[2] >= Speed.SPEED_MPH[0] && r[2] <= Speed.SPEED_MPH[1]).sort((x, y) => y[2] - x[2]);
  const body = rows.map(([key, label, club, , src]) => {
    const r = Speed.answer(club, 5);
    const w = want.get(key);
    if (!w) throw new Error(`swing-speed: no answers row for ${key}`);
    for (const k of ["total_now", "total_gain", "carry_gain", "per_mph_total", "per_mph_carry", "strokes_round"]) mustMatch(`swing-speed ${key} ${k}`, String(r[k]), String(w[k]));
    const cells = [String(club), String(r.total_now), `+${r.total_gain}`, `+${r.carry_gain}`, r.per_mph_total, r.strokes_round];
    return `<tr><th scope="row">${esc(label)} <span class="u">${esc(src)}</span></th>${cells.map((c) => `<td class="num">${esc(c)}</td>`).join("")}</tr>`;
  }).join("");
  const section = `<section class="card answers" id="answers" aria-labelledby="answers-h">
  <h2 id="answers-h">How many yards is 1 mph of swing speed worth?</h2>
  <p class="answers-lead">${esc(answer)}</p>
  <p class="answers-cap" id="answers-cap">A 5 mph gain in driver club speed at each published average speed (S9, S10): total now, the yards gained in total and carry, total yards per mph, all MODELED with the 004 ball flight model&rsquo;s average amateur swing (S8), and the strokes a round at the amateur value of distance (S16).</p>
  <div class="table-wrap" tabindex="0" role="region" aria-labelledby="answers-cap">
    <table class="tbl answers-table">
      <thead><tr><th scope="col">Driver average</th><th scope="col" class="num">Club mph</th><th scope="col" class="num">Total yd now</th><th scope="col" class="num">+5 mph, total yd</th><th scope="col" class="num">+5 mph, carry yd</th><th scope="col" class="num">Total yd per mph</th><th scope="col" class="num">Strokes a round</th></tr></thead>
      <tbody>${body}</tbody>
    </table>
  </div>
  <p class="source-line">Speeds from the TrackMan Combine <span class="srcs">(<a class="sref" href="#s9">S9</a>)</span> and TrackMan 2023 Tour averages <span class="srcs">(<a class="sref" href="#s10">S10</a>)</span>; distances MODELED <span class="srcs">(<a class="sref" href="#s8">S8</a>)</span>; strokes from the R&amp;A and USGA value of distance, 0.0070 per yard per hole over 14 drives <span class="srcs">(<a class="sref" href="#s16">S16</a>)</span>. From 110 mph the tool also shows the Tour value, 0.0050 per yard per hole. Use the tool above for your own speed and gain.</p>
</section>`;
  return { file: "swing-speed/index.html", section, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- 022 range session shuffler

function practiceShuffler() {
  // The lead prints the research values and the default session (view.js, seed 20261222), checked against results/:
  // published.json for the session, research.csv and rules.csv for each table row.
  const dir = "022-practice-shuffler/results";
  const pub = readResults(`${dir}/published.json`).default;
  const v = shuffleView(Shuffle.stateFromUrl(pub.url));
  for (const k of ["summary", "strip_line", "order_note"]) mustMatch(`practice-shuffler default ${k}`, v[k], pub.view[k]);
  const csv = (name) => {
    const [head, ...lines] = readFileSync(join(SITE, "..", "analysis", dir, name), "utf8").trim().split("\n").map((l) => l.split(","));
    return lines.map((l) => Object.fromEntries(l.map((c, i) => [head[i], c])));
  };
  const R = Shuffle.RESEARCH;
  const range = (r) => `${n2(r.low)} to ${n2(r.high)}`;
  const answer =
    `Mix your clubs and targets instead of hitting one club over and over, and expect a worse range score for it. Across ${R.all.studies} studies, people kept more from mixed practice: a medium effect, SMD ${n2(R.all.smd)} (${range(R.all)}, S1). ` +
    `In applied sport settings the effect was small and not significant, ${n2(R.applied.smd)} (${range(R.applied)}, S2). ` +
    `A review counts ${R.golf_trials.trials} golf trials on practice order, all ${R.golf_trials.task} (S6), and we found none that measured score or handicap (G2).`;
  const names = { all: ["Kept later, all studies", "medium"], lab: ["Kept later, laboratory", "larger than in applied settings"], applied: ["Kept later, applied settings", "small, not significant"], transfer_applied: ["New task, applied settings", "small, not significant"] };
  const want = new Map(csv("research.csv").map((r) => [r.key, r]));
  const body = Object.entries(names).map(([k, [name, reading]]) => {
    const r = R[k];
    const w = want.get(k);
    mustMatch(`practice-shuffler ${k}`, `${n2(r.smd)} ${range(r)} ${r.source}`, `${w.smd} ${w.low} to ${w.high} ${w.source}`);
    return `<tr><th scope="row">${esc(name)} <span class="u">${esc(r.source)}</span></th><td class="num">${n2(r.smd)}</td><td class="num">${range(r)}</td><td>${esc(reading)}</td></tr>`;
  }).join("");
  const rules = csv("rules.csv").map((w) => {
    const row = [w.level, String(Shuffle.maxRun(w.level)), Shuffle.defaultOrder(w.level)];
    mustMatch(`practice-shuffler rule ${w.level}`, row.join(), [w.level, w.max_run, w.default_order].join());
    return `${row[1]} for a ${row[0]} handicap`;
  });
  const section = `<section class="card answers" id="answers" aria-labelledby="answers-h">
  <h2 id="answers-h">How should I practice golf at the range?</h2>
  <p class="answers-lead">${esc(answer)}</p>
  <p class="answers-lead">The tool starts with ${esc(v.summary)}: a blocked start of 10 balls, then no club twice in a row (S11). Coach advice from a researcher caps balls in a row at ${rules.slice(0, 2).join(", ")} and ${rules[2]} (S18).</p>
  <p class="answers-cap" id="answers-cap">Mixed (random) against blocked practice: the standardized mean difference (SMD) with its 95% range. Above 0 favors mixed practice.</p>
  <div class="table-wrap" tabindex="0" role="region" aria-labelledby="answers-cap">
    <table class="tbl answers-table">
      <thead><tr><th scope="col">What was tested</th><th scope="col" class="num">SMD</th><th scope="col" class="num">95% range</th><th scope="col">Reading</th></tr></thead>
      <tbody>${body}</tbody>
    </table>
  </div>
  <p class="source-line">Retention from Czy&#380; and others, Scientific Reports 2024 <span class="srcs">(<a class="sref" href="#s1">S1</a>, <a class="sref" href="#s2">S2</a>)</span>; transfer from Czy&#380; and others, Frontiers in Psychology 2024 <span class="srcs">(<a class="sref" href="#s5">S5</a>)</span>; golf trials from Barzyk and Gruber 2024 <span class="srcs">(<a class="sref" href="#s6">S6</a>)</span>. The starting clubs, targets and order are design choices.</p>
</section>`;
  return { file: "practice-shuffler/index.html", section, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- 002 tee shot distance

function teeShot() {
  const file = "tee-shot-distance/tool.html";
  const view = createTeeShotView(createTeeShot(teeShotData(readFileSync(join(SITE, file), "utf8"))));
  const v = view(TEE_SHOT_START);
  const need = (h, hole) => view({ h, hole }).need;
  const answer =
    `On a 400-yard par 4 a 15 handicap needs about ${v.need} yards off the tee to score with other 15 handicaps. ` +
    `A 5 handicap needs about ${need(5, 400)}, and a 25 handicap about ${need(25, 400)}. ` +
    `Hole length changes it little: on a 360-yard hole the 15 handicap needs about ${need(15, 360)}, and on a 440-yard hole about ${need(15, 440)}. ` +
    `Every number is an estimate, from a model fitted to Shot Scope averages.`;
  const section = answersSection({
    title: "How far should I drive it for my handicap?",
    lead: answer,
    tables: [{
      id: "answers-cap", title: "The drive you need by handicap and hole length",
      caption: "Yards off the tee, with roll, to score within a tenth of a stroke of the average for your handicap. The fairway is 36 yards wide. Every number is an estimate, and 30 is beyond the Shot Scope data.",
      html: view.everyHandicap([0, 5, 10, 15, 20, 25, 30], [300, 340, 380, 420, 460, 500]),
    }],
    source: `Averages from Shot Scope, through MyGolfSpy. <a href="#sources">Where the numbers come from</a> has every source and the limits. Set your own hole <a href="#main">in the tool above</a>.`,
  });
  return { file, section, slots: { answer: v.answer(), verdict: v.verdict(), clubs: v.board(), holes: v.table() }, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- 001 fairway vs. rough

function fairwayWorth() {
  const file = "fairway-vs-rough/dashboard.html";
  const model = createWorth(worthData(readFileSync(join(SITE, file), "utf8")));
  const view = createWorthView(model);
  const v = view(WORTH_START);
  const worth = (h, yards = 150) => view({ h, yards }).worth;
  const [low, high] = view.spread(100);
  const answer =
    `From 100 yards the fairway is worth ${low} to ${high} yards at every handicap from 0 to 30, so 100 yards in the fairway scores about the same as 70 yards in the rough. ` +
    `From 150 yards it is worth ${worth(0)} yards to a scratch golfer, ${worth(15)} to a 15 handicap and ${worth(30)} to a 30 handicap, against ${view({ tour: true }).worth} for a Tour pro. ` +
    `Handicaps up to 20 come from Arccos averages. The numbers past 20 are estimates.`;
  const hcps = [0, 5, 10, 15, 20, 25, 30];
  const G = (g, yards) => { const x = model.greens(g, yards); return `<td>${n0(x.fairway)}%</td><td>${n0(x.moderate)}%</td>`; };
  // The 150-yard column is chart 3 in the article. It must match the Python results.
  const chart3 = readResults("001-fairway-vs-rough/results/gir.json").chart3;
  chart3.tiers.forEach((t, i) => mustMatch(`fairway greens ${t}`, `<td>${n0(chart3.fairway[i])}%</td><td>${n0(chart3.rough_moderate[i])}%</td>`, G(model.golfer(t === "tour" ? t : Number(t)), 150)));
  const row = (name, who) => `<tr><th scope="row">${name}</th>${G(model.golfer(who), 100)}${G(model.golfer(who), 150)}</tr>`;
  const section = answersSection({
    title: "Is the fairway worth giving up distance?",
    lead: answer,
    tables: [
      { id: "answers-cap", long: true, title: "What the fairway is worth by handicap and distance", caption: "Yards closer a ball in normal rough has to be to give the same average score. A minus means the rough ball scores better.", html: view.everyHandicap(hcps, [50, 75, 100, 125, 150, 175, 200, 225, 250]) },
      { id: "answers-greens-cap", long: true, title: "Greens hit from the fairway and the rough", caption: "Every number is an estimate from our simulation, in normal rough. Our penalty for amateurs in the rough is a guess, and it may be too big.", html: `<thead><tr><th scope="col">Handicap</th><th scope="col">Fairway, 100 yards</th><th scope="col">Rough, 100 yards</th><th scope="col">Fairway, 150 yards</th><th scope="col">Rough, 150 yards</th></tr></thead>\n<tbody>${[...hcps.map((h) => row(h, h)), row("Tour pro", "tour")].join("\n")}</tbody>` },
    ],
    source: `Yards from Arccos averages (Lou Stagner) and PGA Tour averages (Mark Broadie, 2011). <a href="#sources">Where the numbers come from</a> has every source and the limits. Set your own distance <a href="#main">in the tool above</a>.`,
  });
  return { file, section, slots: { answer: v.answer(), verdict: v.scramble(), greens: v.greens(), "greens-table": v.greensTable(), table: v.table() }, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- page writing

// Anchors return the index just past where the block goes on the first run.
function afterMain(html) {
  const i = html.indexOf("</main>\n");
  if (i < 0) throw new Error("no </main> found");
  return i + "</main>\n".length;
}
function afterSection(attr) {
  return (html) => {
    const open = html.indexOf(attr);
    if (open < 0) throw new Error(`no section with ${attr}`);
    const close = html.indexOf("</section>\n", open);
    if (close < 0) throw new Error(`no </section> after ${attr}`);
    return close + "</section>\n".length;
  };
}

function writeBlock(html, block, anchor) {
  const s = html.indexOf(START);
  const e = html.indexOf(END);
  if (s >= 0 && e > s) return html.slice(0, s) + block + html.slice(e + END.length);
  if (s >= 0 || e >= 0) throw new Error("only one prerender marker found");
  const at = anchor(html);
  return html.slice(0, at) + "\n" + block + "\n" + html.slice(at);
}

// Fills <!-- slot:name --> ... <!-- /slot:name --> with what the page's own view.js prints at the
// default handicap, so the first screen and the tables are there before the script runs.
function writeSlots(html, slots = {}) {
  for (const [name, text] of Object.entries(slots)) {
    const open = `<!-- slot:${name} -->`;
    const s = html.indexOf(open);
    const e = html.indexOf(`<!-- /slot:${name} -->`);
    if (s < 0 || e < s) throw new Error(`no slot called ${name}`);
    html = html.slice(0, s + open.length) + text + html.slice(e);
  }
  return html;
}

// Sets "abstract" on the WebPage node: one line right after its "description" line, in the
// same indent, so the rest of the JSON-LD keeps its exact text. The result must still parse.
function writeAbstract(html, answer) {
  const open = '<script type="application/ld+json">\n';
  const s = html.indexOf(open);
  if (s < 0) return { html, note: "no JSON-LD" };
  const body0 = s + open.length;
  const e = html.indexOf("\n</script>", body0);
  const lines = html.slice(body0, e).split("\n");
  const pageAt = lines.findIndex((l) => /"@type": "WebPage"/.test(l));
  if (pageAt < 0) return { html, note: "no WebPage node" };
  const descAt = lines.findIndex((l, i) => i > pageAt && /^\s*"description": /.test(l));
  if (descAt < 0) return { html, note: "no WebPage description" };
  const indent = lines[descAt].match(/^\s*/)[0];
  const line = `${indent}"abstract": ${JSON.stringify(answer)},`;
  if (/^\s*"abstract": /.test(lines[descAt + 1] || "")) lines[descAt + 1] = line;
  else lines.splice(descAt + 1, 0, line);
  const text = lines.join("\n");
  const ld = JSON.parse(text);
  const page = ld["@graph"].find((n) => n["@type"] === "WebPage");
  if (page.abstract !== answer) throw new Error("abstract did not land on the WebPage node");
  return { html: html.slice(0, body0) + text + html.slice(e), note: "abstract set" };
}

const model = flightModel();
const pages = [clubGapping(model), weatherCarry(model), strokesBenchmark(), aimSandbox(), augustaAim(), puttingSpeed(), teePicker(), rangeBall(model), makePutt(), holeInOne(), puttStartLine(), uphillYardage(model), swingTempo(), dropOptions(), swingSpeed(), practiceShuffler(), teeShot(), fairwayWorth()];
for (const p of pages) {
  if (/\u2014/.test(p.section + Object.values(p.slots ?? {}).join(""))) throw new Error(`${p.file}: em dash in generated text`);
  const path = join(SITE, p.file);
  const before = readFileSync(path, "utf8");
  const block = `${START}\n${NOTE}\n${p.section}\n${END}`;
  let html = writeSlots(writeBlock(before, block, p.anchor), p.slots);
  const ab = writeAbstract(html, strip(p.answer));
  html = ab.html;
  if (html !== before) writeFileSync(path, html);
  console.log(`${p.file}: ${html === before ? "unchanged" : "updated"} (${ab.note})`);
  console.log(`  ${strip(p.answer)}`);
}

// Articles have no search block. Each chart in the page's charts.js goes into its slot, "chart-<name>".
const articles = [["fairway-vs-rough/index.html", FAIRWAY_CHARTS], ["tee-shot-distance/index.html", TEE_SHOT_CHARTS], ["ball-flight/index.html", flightCharts(model)]];
for (const [file, charts] of articles) {
  const path = join(SITE, file);
  const before = readFileSync(path, "utf8");
  const html = writeSlots(before, Object.fromEntries(Object.entries(charts).filter(([id]) => before.includes(`slot:chart-${id} `)).map(([id, c]) => [`chart-${id}`, figureHtml(id, c)])));
  if (/\u2014/.test(html)) throw new Error(`${file}: em dash in the page`);
  if (html !== before) writeFileSync(path, html);
  console.log(`${file}: ${html === before ? "unchanged" : "updated"} (${(html.match(/data-chart=/g) ?? []).length} charts)`);
}
