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
// extractors). It also sets an "abstract" on the page's WebPage JSON-LD node.
// A page may have no section: the real greens page has none.
// Rerunning with unchanged models leaves every file byte for byte the same.
//
// A page on the new design (dd.css) uses answersSection() for its section and can add slots: see writeSlots().

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createModel } from "../../site/ball-flight/flight.js";
import { createGapping } from "../../site/club-gapping/gapping.js";
import { DEFAULTS as CLUB_START, createView as createClubView } from "../../site/club-gapping/view.js";
import * as Air from "../../site/weather-carry/air.js";
import { clubTable } from "../../site/weather-carry/carry.js";
import { parseQuery as weatherQuery, words as weatherWords } from "../../site/weather-carry/words.js";
import { createView as createStrokesView } from "../../site/strokes-benchmark/view.js";
import { createAim } from "../../site/aim-sandbox/aim.js";
import { readAddress as readAimAddress } from "../../site/aim-sandbox/state.js";
import { words as aimWords } from "../../site/aim-sandbox/words.js";
import { createHole, readAddress as readAugusta } from "../../site/augusta-12/tool-model.js";
import { assumed as augustaAssumed, parts as augustaParts, words as augustaWords } from "../../site/augusta-12/tool-words.js";
import * as Putt from "../../site/putting-speed/putt.js";
import { pageView as puttView, parseQuery as puttQuery } from "../../site/putting-speed/view.js";
import { readState as speedState, words as speedWords } from "../../site/putting-speed/words.js";
import * as Shots from "../../site/shots-received/shots.js";
import { SAMPLE as SHOTS_TEE, readState as shotsState, words as shotsWords } from "../../site/shots-received/words.js";
import * as Tees from "../../site/tee-picker/tees.js";
import { CLUB_NAME, pageView as teeView, parseQuery as teeQuery } from "../../site/tee-picker/view.js";
import { words as teeWords } from "../../site/tee-picker/words.js";
import * as Range from "../../site/range-ball/rangeball.js";
import { pageView as rangeView, parseQuery as rangeQuery, fmt as rangeFmt } from "../../site/range-ball/view.js";
import { words as rangeWords } from "../../site/range-ball/words.js";
import * as Putts from "../../site/make-putt/makeputt.js";
import { pageView as puttsView, parseQuery as puttsQuery, fmt as puttsFmt, LADDER_FT as PUTTS_LADDER } from "../../site/make-putt/view.js";
import { threeByHandicap, words as puttWords, worstMiss } from "../../site/make-putt/words.js";
import * as Ace from "../../site/hole-in-one/ace.js";
import { pageView as aceView, parseQuery as aceQuery } from "../../site/hole-in-one/view.js";
import { START_PAR3S as ACE_PAR3S, words as aceWords } from "../../site/hole-in-one/words.js";
import * as Start from "../../site/putt-start-line/startline.js";
import { pageView as startView, parseQuery as startQuery, fmt as startFmt } from "../../site/putt-start-line/view.js";
import { readState as startState, words as startWords } from "../../site/putt-start-line/words.js";
import * as Up from "../../site/uphill-yardage/elevation.js";
import { pageView as upView, parseQuery as upQuery, signed as upSigned, PLAYER_INFO as UP_PLAYERS } from "../../site/uphill-yardage/view.js";
import { words as upWords } from "../../site/uphill-yardage/words.js";
import * as Tempo from "../../site/swing-tempo/tempo.js";
import { pageView as tempoView, PRESET_INFO as TEMPO_PRESETS } from "../../site/swing-tempo/view.js";
import { words as tempoWords } from "../../site/swing-tempo/words.js";
import * as Drop from "../../site/drop-options/relief.js";
import { pageView as dropView, CHIPS as DROP_CHIPS, LIE_TEXT as DROP_LIES } from "../../site/drop-options/view.js";
import { words as dropWords } from "../../site/drop-options/words.js";
import * as Speed from "../../site/swing-speed/speed.js";
import { pageView as speedView } from "../../site/swing-speed/view.js";
import { words as swingWords } from "../../site/swing-speed/words.js";
import * as Smash from "../../site/smash-factor/smash.js";
import { pageView as smashView, parseQuery as smashQuery } from "../../site/smash-factor/view.js";
import { words as smashWords } from "../../site/smash-factor/words.js";
import { createTee } from "../../site/tee-height/tee.js";
import { pageView as heightView, parseQuery as heightQuery } from "../../site/tee-height/view.js";
import { readState as heightState, words as heightWords } from "../../site/tee-height/words.js";
import * as Shuffle from "../../site/practice-shuffler/shuffler.js";
import { pageView as shuffleView } from "../../site/practice-shuffler/view.js";
import { words as shuffleWords } from "../../site/practice-shuffler/words.js";
import * as Nine from "../../site/nine-greens/greens.js";
import * as NineView from "../../site/nine-greens/view.js";
import * as Green from "../../site/real-greens/view.js";
import { stamp } from "./game-files.mjs";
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
  const v = createClubView(G)(CLUB_START);
  const HS = [0, 5, 10, 15, 20, 25, 30];
  const bag = (h, golfer) => new Map(G.bagTable(G.driverSpeed(h, golfer).mph).map((r) => [r.club, r]));
  const men = HS.map((h) => bag(h, "men"));
  const shot = (club, h, golfer) => G.carryByHandicap(club, h, golfer);
  const yd = (club, h, golfer) => {
    const r = shot(club, h, golfer);
    return `${n0(r.yd)}${r.basis === "measured" ? "" : " <small>estimate</small>"}`;
  };
  const hybrid = bag(15, "men");
  const answer =
    `A 15-handicap man carries a 7-iron about ${n0(shot("7i", 15, "men").yd)} yards, as measured by Shot Scope. ` +
    `A scratch man carries it ${n0(shot("7i", 0, "men").yd)} yards and a 25-handicap ${n0(shot("7i", 25, "men").yd)} yards. ` +
    `A 15-handicap woman carries a 7-iron about ${n0(shot("7i", 15, "women").yd)} yards. ` +
    `Long clubs bunch up: we estimate that the 15-handicap man's hybrid and 3-iron land ${n0(hybrid.get("hybrid").gapYd)} yards apart.`;
  const head = (first, list) => `<thead><tr><th scope="col">${first}</th>${list.map((x) => `<th scope="col">${x}</th>`).join("")}</tr></thead>\n<tbody>`;
  const speeds = (golfer) => HS.map((h) => {
    const ds = G.driverSpeed(h, golfer);
    return `${n1(ds.mph)}${ds.basis === "measured" ? "" : " <small>estimate</small>"}`;
  });
  const row = (name, cells) => `<tr><th scope="row">${name}</th>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`;
  const section = answersSection({
    title: "How far should I hit my 7 iron for my handicap?",
    lead: answer,
    tables: [
      { id: "answers-seven-cap", long: true, title: "7-iron and pitching wedge carry by handicap", caption: "Yards of carry. Shot Scope averages, through Golf Monthly. The source does not say if the wedge numbers are for men or women.", html: head("Handicap", ["7-iron, men", "7-iron, women", "Pitching wedge"]) + HS.map((h) => row(h, [yd("7i", h, "men"), yd("7i", h, "women"), yd("pw", h, "men")])).join("\n") + "</tbody>" },
      { id: "answers-men-cap", long: true, title: "Every club, men", caption: "Yards of carry by handicap, from our ball flight model with a standard set of lofts. Every carry is an estimate, and most run short of what Shot Scope measured.", html: head("Club", HS.map((h) => (h === 0 ? "Scratch" : h))) + [row("Driver speed, mph", speeds("men")), ...G.clubIds.map((c) => row(G.clubName(c), men.map((m) => n0(m.get(c).carryYd))))].join("\n") + "</tbody>" },
      { id: "answers-women-cap", long: true, title: "Driver and 7-iron, women", caption: "Yards of carry by handicap from the same model. Every carry is an estimate.", html: head("Handicap", ["Driver speed, mph", "Driver carry", "7-iron carry"]) + HS.map((h, i) => row(h, [speeds("women")[i], n0(bag(h, "women").get("driver").carryYd), n0(bag(h, "women").get("7i").carryYd)])).join("\n") + "</tbody>" },
    ],
    source: `Carry from Shot Scope, through Golf Monthly. Driver speed from TrackMan. <a href="#sources">Where the numbers come from</a> has every source and the limits. Set your own bag <a href="#main">in the tool above</a>.`,
  });
  const why = v.why();
  return { file: "club-gapping/index.html", section, slots: { answer: v.answer(), note: v.pictureNote, bagNote: v.bagNote, bag: v.bag(), whyTitle: why.title, whyText: why.text, checkText: v.checkText, check: v.check() }, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- 005 weather carry

function weatherCarry(model) {
  const PLAYER = "amateur";
  const row = (cond) => {
    const t = clubTable(model, PLAYER, { tempF: cond.tempF, elevFt: cond.elevFt, rh: Air.STANDARD_RH });
    const by = new Map(t.rows.map((r) => [r.club, r]));
    return { i7: by.get("7i"), dr: by.get("driver") };
  };
  const temps = [40, 50, 60, 70, 80, 90].map((t) => ({ label: `${t}\u00b0F`, ...row({ tempF: t, elevFt: 0 }) }));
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
    `At 5,000 feet, about Denver's elevation, an amateur's 7-iron carries about ${n0(denver.i7.change_yd)} yards farther than at sea level (${signed(denver.i7.change_pct, 1)}%) and the driver about ${n0(denver.dr.change_yd)} yards farther, an estimate. ` +
    `At 40\u00b0F the same 7-iron carries about ${n1(Math.abs(cold.i7.change_yd))} yards shorter than on a 70\u00b0F day, and the driver about ${n1(Math.abs(cold.dr.change_yd))} yards shorter.`;

  const head = (first) => `<thead><tr><th scope="col">${first}</th><th scope="col">7-iron carry, yd</th><th scope="col">7-iron change, yd</th><th scope="col">7-iron change, %</th><th scope="col">Driver carry, yd</th><th scope="col">Driver change, yd</th><th scope="col">Driver change, %</th></tr></thead>`;
  const body = (rows) => rows.map((r) => `<tr><th scope="row">${esc(r.label)}</th>${[r.i7, r.dr].map((c) => `<td>${n0(c.today_yd)}</td><td>${signed(c.change_yd, 1)}</td><td>${signed(c.change_pct, 1)}</td>`).join("")}</tr>`).join("\n");
  const section = answersSection({
    title: "How much farther does a golf ball go at altitude, and how much shorter in the cold?",
    lead: answer,
    tables: [
      { id: "answers-temp-cap", title: "Golf ball distance in cold and hot weather, at sea level", caption: "Carry for an average amateur's 7-iron and driver by air temperature, at sea level with 50% humidity. Each change is against a 70\u00b0F day. Every number is an estimate.", html: `${head("Temperature")}\n<tbody>${body(temps)}</tbody>` },
      { id: "answers-elev-cap", title: "Golf ball distance at altitude, at 70\u00b0F", caption: "Carry for the same two clubs by elevation, at 70\u00b0F with 50% humidity. Each change is against sea level. Every number is an estimate.", html: `${head("Elevation")}\n<tbody>${body(elevs)}</tbody>` },
    ],
    source: `From our ball flight model, with the same swing in both kinds of air. The temperature of the ball, wind and roll are left out. <a href="#sources">Where the numbers come from</a> has every source and the limits. Set your own day <a href="#main">in the tool above</a>.`,
  });
  const w = weatherWords(weatherQuery("", model), model);
  const slots = { answer: w.answer(), day: `${w.conditions()}.`, card: w.card() };
  return { file: "weather-carry/index.html", section, slots, answer, anchor: afterMain };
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

// ---------------------------------------------------------------- 009 shots received

function shotsReceived() {
  // The page's own first screen, checked against results/published.json.
  const w = shotsWords(shotsState(""));
  const pub = readResults("009-shots-received/results/published.json").default;
  const { cr, sr, par } = SHOTS_TEE;
  const ch = (i) => Shots.courseHandicap(i, cr, sr, par);
  const get = (i, format) => Shots.playingHandicap(ch(i), Shots.FORMATS[format]);
  mustMatch("shots-received default card", `${w.cardTitle}.`, pub.card.summary);
  mustMatch("shots-received default Course Handicap", n1(ch(15)), pub.course_handicap_text);
  for (const r of pub.strip) mustMatch(`shots-received index ${r.index}`, String(get(r.index, "individual_stroke")), String(r.playing_handicap));
  const answer =
    `A 15 index gets ${pub.playing_handicap} shots in individual stroke play on a sample tee with a Course Rating of ${cr}, a Slope Rating of ${sr} and a par of ${par}. ` +
    `The Course Handicap there is ${pub.course_handicap_text}, and the Rules of Handicapping recommend ${pub.inputs.allowance_pct}% of it. In a singles match at 100% the same golfer gets ${pub.playing_handicap_100}.`;
  const rows = [0, 5, 10, 15, 20, 25, 30, 36, 45, 54].map((i) =>
    `<tr><th scope="row">${i}</th><td>${n1(ch(i))}</td>${["individual_stroke", "fourball_stroke", "singles_match"].map((f) => `<td>${get(i, f)}</td>`).join("")}</tr>`);
  const section = answersSection({
    title: "How many shots does a 15 handicap get?",
    lead: answer,
    tables: [{
      id: "answers-cap", long: true, title: "Shots by Handicap Index",
      caption: `On the sample tee: Course Rating ${cr}, Slope Rating ${sr}, par ${par}. Your own tee changes every number.`,
      html: `<thead><tr><th scope="col">Index</th><th scope="col">Course Handicap</th><th scope="col">Stroke play, 95%</th><th scope="col">Four-ball stroke play, 85%</th><th scope="col">Singles match, 100%</th></tr></thead>\n<tbody>${rows.join("\n")}</tbody>`,
    }],
    source: `From the USGA and R&amp;A Rules of Handicapping, Rules 6.1 and 6.2 and Appendix C. The sample tee is the worked example in Rule 6.1b, and we assume its par. <a href="#sources">Where the numbers come from</a> has every rule. Type your own tee <a href="#main">in the tool above</a>.`,
  });
  const slots = { answer: w.answer(), cardTitle: w.cardTitle, card: w.card(), cardNote: w.cardNote, tees: w.tees(), teesNote: w.teesNote, bar: w.bar(), sums: w.sums(), formula: w.formula, allowNow: w.allowNow };
  return { file: "shots-received/index.html", section, slots, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- 013 tee picker

function teePicker() {
  // The lead prints the page's own default screen (view.js), checked against results/published.json.
  const v = teeView(teeQuery(""));
  const pub = readResults("013-tee-picker/results/published.json").default.view;
  for (const k of ["drive_text", "band_text", "pick_name", "pick_len_text", "proof", "headline"]) mustMatch(`tee-picker default ${k}`, v[k], pub[k]);
  const at = Tees.plan(v.drive_yd, Tees.DEFAULT_SETS.map(([name, yards]) => ({ name, yards })));
  const pick = at.sets[at.pick], left = pick.approach;
  const answer =
    `With a ${v.drive_text}-yard drive, carry plus roll, play from ${v.band_text} yards, says the Tee It Forward chart from the PGA of America and the USGA. ` +
    `On a card with the USGA's five suggested lengths, 3,600 to 6,800 yards, that is the ${v.pick_len_text}-yard set. ` +
    `From there a par 4 of about ${n0(pick.par4_yd)} yards leaves you ${n0(left.left_yd)} yards, a ${CLUB_NAME[left.club]}, by our estimate.`;

  // The eight chart rows, with the set the default card points to. Checked against results/bands.csv.
  const card = Tees.DEFAULT_SETS.map(([name, yards]) => ({ name, yards }));
  const rows = Tees.CHART.map(([d]) => {
    const p = Tees.plan(d, card);
    const pick = p.sets[p.pick];
    return { d, lo: p.band.lo_yd, hi: p.band.hi_yd, pick: pick.name, yards: pick.yards, verdict: pick.status === "in" ? "inside" : `${n0(pick.gap_yd)} ${pick.status === "short" ? "shorter" : "longer"}` };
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
  const section = answersSection({
    title: "What tees should you play for your driving distance?",
    lead: answer,
    tables: [{
      id: "answers-cap", long: true, title: "Tees by driving distance",
      caption: "The rows of the Tee It Forward chart, and the closest set on a sample card of 3,600, 4,400, 5,200, 6,000 and 6,800 yards.",
      html: `<thead><tr><th scope="col">Drive</th><th scope="col">18 holes</th><th scope="col">Closest set</th></tr></thead>\n<tbody>${rows.map((r) => `<tr><th scope="row">${r.d} yards</th><td>${n0(r.lo)} to ${n0(r.hi)}</td><td>${n0(r.yards)} <small>${r.verdict}</small></td></tr>`).join("\n")}</tbody>`,
    }],
    source: `Chart: PGA of America and USGA, Tee It Forward, 2011, a guideline. Set lengths: the USGA's suggested setup. <a href="#sources">Where the numbers come from</a> has every source and the limits. Type your own drive and card <a href="#main">in the tool above</a>.`,
  });
  const w = teeWords(teeQuery(""));
  const slots = { answer: w.answer(), note: w.pictureNote, ladderNote: w.ladderNote, ladder: w.ladder(), coach: w.coach() };
  return { file: "tee-picker/index.html", section, slots, answer, anchor: afterMain };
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
  const TESTER = { S1: "Golf Monthly", S2: "GOLF.com", S4: "Golf Digest" };
  const robot = [["Driver", Range.OFFSETS.driver], ["5-iron", Range.OFFSETS.mid], ["Pitching wedge", Range.OFFSETS.wedge]]
    .map(([club, off]) => ({ who: "GOLF.com robot", club, prem: "Not given", rng: "Not given", gap: `${Math.abs(off)} yards ${off > 0 ? "shorter" : "longer"}` }));
  const drv = Range.ratios("driver").map((r) => r.gap_pct);
  const w = rangeWords(rangeQuery(""), model);
  const answer = `Range balls carried ${rangeFmt(Math.min(...drv), 0)} to ${rangeFmt(Math.max(...drv), 0)} percent shorter than a premium ball with a driver in three tests, by Golf Monthly, GOLF.com and Golf Digest. ` +
    `With a mid iron they came up ${w.pct} percent short, so a ${v.carry_text}-yard range carry works out to about ${v.band_text} yards with a real ball. ` +
    `Wedge tests disagree: a robot hit the range ball ${Math.abs(Range.OFFSETS.wedge)} yards farther with a pitching wedge.`;
  const section = answersSection({
    title: "How much shorter are range balls than real balls?",
    lead: answer,
    tables: [{
      id: "answers-cap", title: "Every test we found",
      caption: "Carry in yards with a premium ball and a range ball in four published tests. The robot test printed only the yards between them.",
      html: `<thead><tr><th scope="col">Test</th><th scope="col">Club</th><th scope="col">Real ball</th><th scope="col">Range ball</th><th scope="col">The range ball is</th></tr></thead>\n<tbody>${[...rows.map((r) => ({ ...r, who: TESTER[r.src] })), ...robot].map((r) => `<tr><th scope="row">${r.who}</th><td>${r.club}</td><td>${r.prem}</td><td>${r.rng}</td><td>${r.gap}</td></tr>`).join("\n")}</tbody>`,
    }],
    source: `Each test is one tester or a robot with one make of range ball. None covers limited flight balls, woods or hybrids. <a href="#sources">Where the numbers come from</a> has every source and the limits. Set your own carry <a href="#main">in the tool above</a>.`,
  });
  const slots = { answer: w.answer(), note: w.pictureNote, testsTitle: w.testsTitle, tests: w.tests(), testsNote: w.testsNote, whyText: w.whyText, why: w.why(), speedText: w.speedText, coach: w.coach() };
  return { file: "range-ball/index.html", section, slots, answer, anchor: afterMain };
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
    `From 150 yards a ${v.hcp} handicap makes about ${v.hcp_text.replace("1 in", "1 ace in")} tee shots, by our estimate from Shot Scope's average misses on par 3s. ` +
    `A PGA Tour player makes about ${v.tour_text}, an estimate from the PGA Tour's 2026 numbers. ` +
    `The famous ${avg.toLocaleString("en-US")} to 1 for an average player comes from the National Hole in One Registry, which gives no method.`;

  const HC = [0, 5, 10, 15, 20, 25, 30];
  const rows = [100, 125, 150, 175, 200, 225, 250].map((yd) => {
    const tour = Ace.oddsText(Ace.make(yd, 0).tour_n);
    mustMatch(`hole-in-one ${yd} yd tour`, tour, cell(yd, "tour_n"));
    const hcps = HC.map((h) => {
      const text = Ace.oddsText(Ace.make(yd, h).hcp_n);
      if (col(`hcp_${h}_n`) >= 0) mustMatch(`hole-in-one ${yd} yd hcp ${h}`, text, cell(yd, `hcp_${h}_n`));
      return text;
    });
    return `<tr><th scope="row">${yd} yards</th>${[...hcps, tour].map((t) => `<td>${t}</td>`).join("")}</tr>`;
  });
  const section = answersSection({
    title: "What are my odds of a hole in one?",
    lead: answer,
    tables: [{
      id: "answers-cap", long: true, title: "Hole-in-one odds by handicap and length",
      caption: "Odds of an ace with one tee shot on a green at 10 on the stimp. Every number is an estimate. We have no data under 125 yards or past 225, or for a 30 handicap, so those hold or carry on the last line.",
      html: `<thead><tr><th scope="col">Hole</th>${HC.map((h) => `<th scope="col">${h === 0 ? "Scratch" : `${h} handicap`}</th>`).join("")}<th scope="col">Tour pros</th></tr></thead>\n<tbody>${rows.join("\n")}</tbody>`,
    }],
    source: `Average misses from Shot Scope, through Golf Monthly, and from the PGA Tour, 2026. Real odds are longer, because we leave out bounce and spin. <a href="#sources">Where the numbers come from</a> has every source and the limits. Set your own hole <a href="#main">in the tool above</a>.`,
  });
  const w = aceWords({ ...aceQuery(""), n: ACE_PAR3S });
  const slots = { answer: w.answer(), note: w.pictureNote, claims: w.claims(), counts: w.counts(), ladderNote: w.ladderNote, ladder: w.ladder(), tighter: w.tighter, patternText: w.patternText, catchText: w.catchText, coach: w.coach() };
  return { file: "hole-in-one/index.html", section, slots, answer, anchor: afterMain };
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
  const row = (p, id) => {
    const r = rows.get(`${p}|${id}`);
    if (!r) throw new Error(`uphill-yardage: no results row for ${p} ${id}`);
    const flat = String(Math.floor(E.carryTo(id, p, 0) + 0.5));
    mustMatch(`uphill-yardage ${p} ${id} level carry`, flat, String(Math.floor(Number(r.flat_yd) + 0.5)));
    const cells = Up.TABLE_H_YD.map((h, i) => {
      const x = E.changeYd(id, p, h);
      const t = x === null ? "does not reach" : upSigned(x);
      mustMatch(`uphill-yardage ${p} ${id} ${h} yd`, t, r[cols[i]] === "" ? "does not reach" : upSigned(Number(r[cols[i]])));
      return t === "does not reach" ? "No reach" : t;
    });
    return `<tr><th scope="row">${UP_PLAYERS[p].name}, ${id === "7i" ? "7-iron" : id === "pw" ? "wedge" : "driver"}</th><td>${flat}</td>${cells.map((t) => `<td>${t}</td>`).join("")}</tr>`;
  };
  const yards = (t) => t.replace(/ yd$/, "");
  const w = upWords(E, upQuery(""));
  const answer =
    `A green 30 feet above you plays about ${yards(c7.pga)} to ${yards(c7.amateur)} yards longer with a 7-iron, by our estimate. ` +
    `At 150 yards to a green 30 feet up, an average amateur's shot plays like ${w.n(w.s.plays_like_yd)} yards and takes a 4-iron. ` +
    `A green 30 feet below you plays about ${w.n(E.changeYd("7i", "amateur", -10))} yards shorter. ` +
    "Higher shots lose less to a rise. In a round, Rule 4.3a does not let you measure slope.";
  if (w.s.club !== "4i") throw new Error("uphill-yardage: the default club is not the 4-iron");
  const section = answersSection({
    title: "How much club for an uphill shot?",
    lead: answer,
    tables: [{
      id: "answers-cap", long: true, title: "How a hill changes your carry",
      caption: "Yards of carry gained or lost against level ground. Negative is shorter. Every number is an estimate: no published test measures carry to a raised green.",
      html: `<thead><tr><th scope="col">Golfer and club</th><th scope="col">Level carry</th>${Up.TABLE_H_YD.map((h) => `<th scope="col">${Math.abs(h) * 3} ft ${h > 0 ? "up" : "down"}</th>`).join("")}</tr></thead>\n<tbody>${Up.PLAYERS.flatMap((p) => ["driver", "7i", "pw"].map((id) => row(p, id))).join("\n")}</tbody>`,
    }],
    source: `Our ball flight model in still air, with TrackMan's 2023 Tour averages. The average amateur has no handicap source. <a href="#sources">Where the numbers come from</a> has every source and the limits. Set your own shot <a href="#main">in the tool above</a>.`,
  });
  return { file: "uphill-yardage/index.html", section, slots: { answer: w.answer(), note: w.pictureNote, tableTitle: w.tableTitle, table: w.table(), thumbsNote: w.thumbsNote, thumbs: w.thumbs(), coach: w.coach(), sight: w.sight }, answer, anchor: afterMain };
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
    const sub = k === "sam" ? "tour average, 99 players" : "frames at 30 fps";
    return `<tr><th scope="row">${esc(k === "sam" ? "Putting" : info.chip)} <small>${esc(sub)}</small></th>${cells.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`;
  }).join("\n");
  const h = pub.headline;
  const [pb, pd] = Tempo.presetTimes("sam");
  mustMatch("swing-tempo putting ratio", Tempo.ratioText(pb, pd), h.putt_ratio);
  mustMatch("swing-tempo 24/8 bpm", Tempo.beat(Tempo.presetTimes("24-8")[1]).bpm_text, h.bpm_24_8);
  const answer =
    `A good full swing tempo is a count near 3 to 1: tour players take about ${v.back_text} from takeaway to the top and ${v.down_text} from the top to impact, the 24/8 count from the book Tour Tempo. ` +
    `Measured tour ratios run from ${h.s1_ratio} to ${h.s7_ratio}, and the putting stroke runs near ${h.putt_ratio}. ` +
    "No source shows that changing your ratio improves results. In the one study of skilled and less skilled golfers, the backswing time and its spread differed, and the study tested no ratio.";
  const section = answersSection({
    title: "What is a good golf swing tempo?",
    lead: esc(answer),
    tables: [{ id: "answers-cap", title: "Swing tempo counts in seconds", caption: "Tour Tempo counts and the tour putting average. The backswing runs from takeaway to the top, and the downswing from the top to impact. The steady beat ticks one downswing apart.", html: `<thead><tr><th scope="col">Count</th><th scope="col">Backswing</th><th scope="col">Downswing</th><th scope="col">To impact</th><th scope="col">Ratio</th><th scope="col">Steady beat</th></tr></thead>\n<tbody>${body}</tbody>` }],
    source: `Frame counts from the book Tour Tempo, as a 2006 study reports them. 18/6 comes from the Tour Tempo app. Putting comes from SAM PuttLab data on 99 tour players. <a href="#sources">Where the numbers come from</a> has every source and the limits. Hear a count or set your own times <a href="#main">in the tool above</a>.`,
  });
  const w = tempoWords(Tempo.stateFromUrl(""), ref);
  const slots = { answer: w.answer(), facts: w.facts(), source: w.source, pause: w.pause, where: w.where, rows: w.rows(), ratios: w.ratios(), coach: w.coach };
  return { file: "swing-tempo/index.html", section, slots, answer, anchor: afterMain };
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
    `${v.head_math} strokes to hole out for a ${v.baseline_label} (an estimate from PGA Tour shots), ${v.gap} at ${spot(next.id)}. ` +
    "Each relief option costs 1 penalty stroke, apart from the drop outside a bunker and the E-5 fairway drop at 2, so compare where each option lets you drop, then check the Rules for where you may drop.";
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
    return `<tr><th scope="row">${esc(where)}</th><td class="l">${esc(r.name)}<small>${esc(`${r.yd} yd, ${r.lie}`)}</small></td><td>${esc(r.rule)}</td>` +
      `<td>${esc(cells.tour.row.total_text)}</td><td>${esc(r.total_text)}</td><td class="l">${esc(cells["15"].gap)}</td></tr>`;
  }).join("\n");
  const section = answersSection({
    title: "Where do I drop, and which relief option is best?",
    lead: esc(answer),
    tables: [{ id: "answers-cap", title: "The best option in five situations", caption: "Penalty strokes plus the expected strokes to hole out from the drop. Tour totals come from PGA Tour shots. Every 15 handicap total is an estimate from them.", html: `<thead><tr><th scope="col">Situation</th><th scope="col" class="l">Best option</th><th scope="col">Rule</th><th scope="col">Tour total</th><th scope="col">15 handicap total</th><th scope="col" class="l">For a 15 handicap</th></tr></thead>\n<tbody>${body}</tbody>` }],
    source: `Expected strokes from Mark Broadie's study of PGA Tour shots, 2003 to 2010. Relief options from the Rules of Golf. The table compares expected scores. The Rules decide where you may drop. <a href="#sources">Where the numbers come from</a> has every source and the limits. Set your own spots <a href="#main">in the tool above</a>.`,
  });
  const w = dropWords(st);
  const slots = { answer: w.answer(), options: w.options, table: w.table(), optionsNote: w.optionsNote, place: w.place, rules: w.rules(), areas: w.areas };
  return { file: "drop-options/index.html", section, slots, answer, anchor: afterMain };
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
    `An average amateur who swings the driver at ${a.club_now} mph and gains ${st.gain} mph hits it about ${a.total_gain} yards farther, an estimate from our ball flight model. ` +
    `That is ${a.per_mph_total} yards of total and ${a.per_mph_carry} yards of carry for each mph, worth about ${a.strokes_round} ${a.strokes_round === "1.0" ? "stroke" : "strokes"} a round on average in R&A and USGA data. ` +
    "The figures of up to 3 yards per mph that TrackMan and FlightScope print are ceilings. In controlled trials, training added 2.3 mph of club speed on average, with low certainty.";
  const want = new Map(pub.answers.map((r) => [r.key, r]));
  const rows = [...Speed.LADDER].filter((r) => r[2] >= Speed.SPEED_MPH[0] && r[2] <= Speed.SPEED_MPH[1]).sort((x, y) => y[2] - x[2]);
  const body = rows.map(([key, label, club]) => {
    const r = Speed.answer(club, 5);
    const w = want.get(key);
    if (!w) throw new Error(`swing-speed: no answers row for ${key}`);
    for (const k of ["total_now", "total_gain", "carry_gain", "per_mph_total", "per_mph_carry", "strokes_round"]) mustMatch(`swing-speed ${key} ${k}`, String(r[k]), String(w[k]));
    const cells = [String(club), String(r.total_now), `+${r.total_gain}`, `+${r.carry_gain}`, r.per_mph_total, r.strokes_round];
    return `<tr><th scope="row">${esc(label)}</th>${cells.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`;
  }).join("\n");
  const section = answersSection({
    title: "How much distance does 5 mph of swing speed add?",
    lead: esc(answer),
    tables: [{ id: "answers-cap", title: "Yards from 5 more mph, by average driver speed", caption: "What 5 more mph of driver club speed adds at each published average speed. Every distance is an estimate, in yards.", html: `<thead><tr><th scope="col">Driver average</th><th scope="col">Club speed, mph</th><th scope="col">Total now</th><th scope="col">Total gained</th><th scope="col">Carry gained</th><th scope="col">Total per mph</th><th scope="col">Strokes a round</th></tr></thead>\n<tbody>${body}</tbody>` }],
    source: `Speeds are TrackMan averages. Distances come from our ball flight model with an average amateur's swing. Strokes come from R&amp;A and USGA amateur rounds. <a href="#sources">Where the numbers come from</a> has every source and the limits. Set your own speed <a href="#main">in the tool above</a>.`,
  });
  const w = swingWords(st);
  const slots = { answer: w.answer(), strip: w.strip(), math: w.math(), tour: w.tour(), ladder: w.ladder(), own: w.own() };
  return { file: "swing-speed/index.html", section, slots, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- 011 smash factor check

function smashFactor(model) {
  // The default screen is checked against results/published.json. The averages are the published ones in smash.js.
  const sm = Smash.createSmash(model, readJson("smash-factor/data/smash.json"));
  const st = smashQuery("");
  const v = smashView(sm, st);
  const pub = readResults("011-smash-factor/results/published.json").default.view;
  for (const k of ["smash_text", "headline", "gap_text", "user_carry_text"]) mustMatch(`smash-factor default ${k}`, v[k], pub[k]);
  const { men, women } = Smash.RUNGS;
  const range = (rungs) => { const s = rungs.map((r) => r.smash); return `${n2(Math.min(...s))} to ${n2(Math.max(...s))}`; };
  const of = (key) => n2(men.find((r) => r.key === key).smash);
  const answer =
    `A good smash factor with a driver is about ${of("14.5")} for an average golfer and ${of("scratch")} for a scratch golfer, from TrackMan's averages. By handicap the averages run ${range(men)} for men and ${range(women)} for women. ` +
    `Smash factor is ball speed divided by club speed. At ${v.cs_text} mph, a step from ${v.smash_text} to ${v.chosen_smash_text} adds about ${v.rungs.find((r) => r.chosen).carry_gain_text.slice(1)} yards of carry, an estimate.`;
  const rows = (group, rungs) => rungs.map((r) => `<tr><th scope="row">${group}, ${r.label.toLowerCase()}</th><td>${n2(r.smash)}</td><td>${r.club_speed_mph}</td><td>${r.ball_speed_mph}</td></tr>`);
  const clubs = v.tour.map((t) => `<tr><th scope="row">${t.club_name[0].toUpperCase()}${t.club_name.slice(1).replace(/^( [wi])/, "-$1").replace("- ", "-")}</th><td>${t.smash_text}</td></tr>`);
  const section = answersSection({
    title: "What is a good smash factor for my handicap?",
    lead: answer,
    tables: [
      { id: "answers-cap", title: "Driver smash factor by handicap", caption: "TrackMan Combine averages. TrackMan prints no sample size, and nothing for handicaps past its bogey golfers.", html: `<thead><tr><th scope="col">Golfers</th><th scope="col">Smash factor</th><th scope="col">Club speed, mph</th><th scope="col">Ball speed, mph</th></tr></thead>\n<tbody>${[...rows("Men", men), ...rows("Women", women)].join("\n")}</tbody>` },
      { id: "answers-tour-cap", title: "Smash factor by club on the PGA Tour", caption: "PGA Tour averages from TrackMan, 2023. No amateur average is published for irons and wedges.", html: `<thead><tr><th scope="col">Club</th><th scope="col">Smash factor</th></tr></thead>\n<tbody>${clubs.join("\n")}</tbody>` },
    ],
    source: `Averages from TrackMan. Carry comes from our ball flight model. <a href="#sources">Where the numbers come from</a> has every source and the limits. Set your own speeds <a href="#main">in the tool above</a>.`,
  });
  const w = smashWords(sm, st, 15);
  const slots = { answer: w.answer(), groupsLine: w.groupsLine(), groups: w.groups(), robot: w.robot(), face: w.face(), lab: w.v.lab_line, clubs: w.clubs(), labSmash: w.lab() };
  return { file: "smash-factor/index.html", section, slots, answer, anchor: afterMain };
}

// ---------------------------------------------------------------- 010 tee height lab

function teeHeight(model) {
  // The old default screen and a half-inch move each way are checked against results/published.json.
  const tee = createTee(model, readJson("tee-height/data/tee.json"));
  const pub = readResults("010-tee-height/results/published.json");
  const view = (q) => heightView(tee, heightQuery(q));
  const base = view("");
  mustMatch("tee-height default carry", base.carry_usual_text, pub.default.view.carry_usual_text);
  const [down, up] = [["t=0.8", "phone-range-lower-half"], ["t=1.8", "phone-raise-tee"]].map(([q, id]) => {
    const v = view(q);
    for (const k of ["change_text", "strike_change_text", "attack_change_text", "carry_new_text"]) mustMatch(`tee-height ${q} ${k}`, v[k], pub.scenarios[id].view[k]);
    return v;
  });
  const abs = (t) => t.replace(/^[+\u2212]/, "");
  const answer =
    `No single tee height wins with a driver. In an R&A and USGA test of 20 skilled players, a golfer's normal tee height did not predict distance. ` +
    `At the 2021 US Open the tees averaged about 1.3 inches from the ground to the bottom of the ball, and ran from 0.881 to 1.669 inches. ` +
    `For a ${base.cs_text} mph swing, half an inch lower than 1.3 costs about ${abs(down.change_text)} yards of carry and half an inch higher adds about ${abs(up.change_text)}, by our estimate.`;
  const rows = [0.6, 0.8, 1, 1.2, 1.3, 1.4, 1.6].map((t) => {
    const v = view(`t=${t}`);
    const move = (text) => (v.equal ? "0" : `${v.lower ? "-" : "+"}${text}`);
    return `<tr><th scope="row">${v.t_text} in</th><td>${v.equal ? v.carry_usual_text : v.carry_new_text}</td><td>${v.equal ? "0" : v.change_text.replace("\u2212", "-")}</td><td>${move(v.strike_change_text)}</td><td>${move(v.attack_change_text)}</td></tr>`;
  });
  const section = answersSection({
    title: "How high should you tee your driver?",
    lead: esc(answer),
    tables: [{ id: "answers-cap", title: "What a new tee height changes", caption: `Against a usual tee of 1.3 inches, for a driver at ${base.cs_text} mph with an average amateur's swing. Carry is an estimate. A minus sign means shorter, lower on the face, or more down.`, html: `<thead><tr><th scope="col">New tee</th><th scope="col">Carry, yd</th><th scope="col">Change, yd</th><th scope="col">Strike, mm</th><th scope="col">Attack angle, degrees</th></tr></thead>\n<tbody>${rows.join("\n")}</tbody>` }],
    source: `The changes in strike and attack angle come from an R&amp;A and USGA test, and the carry from our ball flight model. <a href="#sources">Where the numbers come from</a> has every source and the limits. Set your own tee <a href="#main">in the tool above</a>.`,
  });
  const w = heightWords(tee, heightState(""));
  const slots = { answer: w.answer(), levers: w.levers(), leversLine: w.leversLine(), setNote: w.setNote(), check: w.check(), checkLine: w.checkLine(), clubNote: w.clubNote(), usOpen: w.usOpen(), thumb: w.thumbText() };
  return { file: "tee-height/index.html", section, slots, answer, anchor: afterMain };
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
    `Mix your clubs and targets instead of hitting one club over and over, and expect a worse range score for it. Across ${R.all.studies} studies, people kept more from mixed practice: a medium effect, SMD ${n2(R.all.smd)} (95% range ${range(R.all)}). ` +
    `In applied sport settings the effect was small and not significant, ${n2(R.applied.smd)} (${range(R.applied)}). ` +
    `A review counts ${R.golf_trials.trials} golf trials on practice order, all ${R.golf_trials.task}, and we found none that measured score or handicap.`;
  const names = { all: ["Kept later, all studies", "medium"], lab: ["Kept later, laboratory", "larger than in applied settings"], applied: ["Kept later, applied settings", "small, not significant"], transfer_applied: ["New task, applied settings", "small, not significant"] };
  const want = new Map(csv("research.csv").map((r) => [r.key, r]));
  const body = Object.entries(names).map(([k, [name, reading]]) => {
    const r = R[k];
    const w = want.get(k);
    mustMatch(`practice-shuffler ${k}`, `${n2(r.smd)} ${range(r)} ${r.source}`, `${w.smd} ${w.low} to ${w.high} ${w.source}`);
    return `<tr><th scope="row">${esc(name)}</th><td>${n2(r.smd)}</td><td>${range(r)}</td><td class="l">${esc(reading)}</td></tr>`;
  }).join("\n");
  const rules = csv("rules.csv").map((w) => {
    const row = [w.level, String(Shuffle.maxRun(w.level)), Shuffle.defaultOrder(w.level)];
    mustMatch(`practice-shuffler rule ${w.level}`, row.join(), [w.level, w.max_run, w.default_order].join());
    return `${row[1]} for a ${row[0]} handicap`;
  });
  const section = answersSection({
    title: "How should I practice golf at the range?",
    lead: `${esc(answer)}</p>\n  <p class="answers-lead">The tool starts with ${esc(v.summary)}: a blocked start of 10 balls, then no club twice in a row. Coach advice from a researcher caps balls in a row at ${rules.slice(0, 2).join(", ")} and ${rules[2]}.`,
    tables: [{ id: "answers-cap", title: "Mixed practice against blocked practice", caption: "The standardized mean difference (SMD) between mixed (random) and blocked practice, with its 95% range. Above 0 favors mixed practice.", html: `<thead><tr><th scope="col">What was tested</th><th scope="col">SMD</th><th scope="col">95% range</th><th scope="col" class="l">Reading</th></tr></thead>\n<tbody>${body}</tbody>` }],
    source: `What people kept comes from Czy&#380; and others, Scientific Reports 2024. The new task comes from Czy&#380; and others, Frontiers in Psychology 2024. The golf trials come from Barzyk and Gruber 2024. The starting clubs, flags and order are design choices. <a href="#sources">Where the numbers come from</a> has every source and the limits. Build your own session <a href="#main">in the tool above</a>.`,
  });
  const w = shuffleWords(Shuffle.stateFromUrl(pub.url));
  const slots = { answer: w.answer(), caution: w.caution(), upcoming: w.upcoming(), summary: w.summary, score: w.score(), stripLine: w.stripLine, orderNote: w.orderNote, strip: w.strip() };
  return { file: "practice-shuffler/index.html", section, slots, answer, anchor: afterMain };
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

// ---------------------------------------------------------------- 023 Nine Greens, a game. Its numbers are on how/, and the game page gets the hashes of its scripts

function nineGreens() {
  const results = (name) => {
    const [head, ...lines] = readFileSync(join(SITE, "..", "analysis", "023-nine-greens", "results", name), "utf8").trim().split(/\r?\n/).map((l) => l.split(","));
    return lines.map((l) => Object.fromEntries(head.map((k, i) => [k, l[i]])));
  };
  const putts = (mode, who) => Nine.oneDecimal(Nine.expectedPutts(mode, who));
  for (const r of results("expected.csv")) mustMatch(`nine-greens ${r.mode} ${r.who}`, putts(r.mode, r.who === "tour" ? "tour" : Number(r.who)), Nine.oneDecimal(Number(r.putts)));
  const count = results("count.csv"), tried = count.reduce((n, r) => n + Number(r.putts), 0);
  const daily = results("daily.csv"), inAll = (key) => daily.reduce((n, r) => n + Number(r[key]), 0);
  // Each course once, from the files the game loads. The famous putts bring theirs.
  const calendar = readJson("nine-greens/data/days.json").days, famous = readJson("nine-greens/data/famous.json").putts;
  const files = [...new Set(calendar.flatMap((d) => [d.regular, d.major]))];
  const surveys = new Map([...famous.map((p) => `famous-${p.id}`), ...files].flatMap((f) => readJson(`nine-greens/data/${f}.json`).surveys).map((s) => [s.course, s]));
  // The levels on the page are the ones export.py wrote.
  const today = Nine.RULES.at(-1);
  for (const [name, rules] of ["levels.csv", "levels_2.csv", "levels_3.csv"].map((name, i) => [name, Nine.RULES[i]])) for (const r of results(name)) {
    const lv = Nine.level(r.mode, Number(r.putts), r.miss_ft === "" ? null : Number(r.miss_ft), 0, rules);
    mustMatch(`nine-greens level ${r.mode} ${r.putts} ${r.miss_ft}`, [lv.key, lv.number ?? "", lv.name].join(), [r.key, r.number, r.name].join());
  }
  // The sums the page works out in words.
  const scratch = Nine.scratchScore("regular", today), handicap = (putts, ft, mode = "regular") => Nine.level(mode, putts, ft, 0, today).number;
  mustMatch("nine-greens the sum in words", String([15, 17, 3, 6, 12, 0, 15, 30]), String([scratch, Nine.scratchScore("major", today), today.sum.each, today.sum.missMost, handicap(17, 2), handicap(13, 2), handicap(18, 2), handicap(22, 3)]));
  const answer =
    `Putt nine real greens in Nine Greens, a free daily game, and your round gets a handicap. Add your putts to your average miss in feet: ${scratch} is a scratch golfer, 20 is a 15 handicap and 25 is a 30 handicap. ` +
    `From eight of those distances and a 6-footer, a real 15 handicap takes about ${putts("regular", 15)} putts, a scratch golfer ${putts("regular", 0)}, a 30 handicap ${putts("regular", 30)} and a Tour pro ${putts("regular", "tour")}, estimates from Arccos averages and PGA Tour shot data.`;
  const section = answersSection({
    title: "What handicap do you putt like?",
    lead: answer,
    tables: [{
      id: "answers-cap", long: true, title: "The levels in Nine Greens", caption: "Putts on nine greens plus the average miss in feet, beside the putts real golfers of that level take from eight of those distances and a 6-footer. A plus handicap is better than 0. The last column is an estimate.",
      html: NineView.levelTable(),
    }, {
      id: "answers-hcp-cap", long: true, title: "How many putts real golfers take, by handicap",
      caption: `Every number is an estimate, for first putts of ${Nine.LENGTHS.regular.slice(0, -1).join(", ")} and ${Nine.LENGTHS.regular.at(-1)} feet. The Major has longer putts.`,
      html: NineView.byHandicap(),
    }],
    source: `Estimates from Arccos averages and PGA Tour shot data. No source gives long three-putts past a 15 handicap, so the figures for 16 to 30 are likely low. <a href="#sources">Where the numbers come from</a> has every source and the limits. Play today's nine <a href="../">in the game</a>.`,
  });
  const slots = {
    gap: Nine.oneDecimal(Nine.expectedPutts("regular", 30) - Nine.expectedPutts("regular", 15)), "by-length": NineView.byLength(), count: NineView.countTable(count), "count-n": n0(tried),
    "daily-n": n0(inAll("putts")), "daily-count": n0(inAll("count_holed")), "daily-straight": n0(inAll("straight_holed")),
    surveys: NineView.surveyTable([...surveys.values()].sort((a, b) => a.course.localeCompare(b.course))),
  }; // none lists the golfers or the famous putts: finding out is the game (Sunny, 2027-01-02)
  return { file: "nine-greens/how/index.html", section, slots, answer, anchor: afterMain };
}

/** The page that shows how a survey becomes a green. Its numbers are export.py's; site/real-greens/tests checks them against the course files. */
function realGreens() {
  const [head, ...rows] = readFileSync(join(SITE, "..", "analysis", "023-nine-greens", "results", "real_greens.csv"), "utf8").trim().split(/\r?\n/).map((l) => l.split(","));
  const greens = rows.map((r) => Object.fromEntries(head.map((k, i) => [k === "rise_in" ? "rise" : k, /^(index|hole|heights|rise_in)$/.test(k) ? Number(r[i]) : r[i]])));
  const g = Green.pick(greens, "");
  const answer = `Each green in Nine Greens starts as U.S. Geological Survey lidar heights, one for every meter. ${Green.title(g)} has ${g.heights} of them, surveyed in ${g.flown.slice(0, 4)}. We smooth them, draw a line for every 4 inches of height, color the slope, and choose the ball and hole spots ourselves. The ground is drawn 2.5 times steeper than it is, and the ball rolls on the real slope.`;
  return { file: "real-greens/index.html", answer, slots: { options: Green.options(greens, g.slug), heights: String(g.heights), unit: Green.unit(g), facts: Green.facts(g), source: Green.source(g), table: Green.table(greens), greens: `<script type="application/json" id="greens">${JSON.stringify(greens)}</script>` } };
}

// ---------------------------------------------------------------- page writing

// Anchors return the index just past where the block goes on the first run.
function afterMain(html) {
  const i = html.indexOf("</main>\n");
  if (i < 0) throw new Error("no </main> found");
  return i + "</main>\n".length;
}

// A page with no section gets no block, and loses one it had.
function writeBlock(html, section, anchor) {
  const block = section && `${START}\n${NOTE}\n${section}\n${END}`;
  const s = html.indexOf(START);
  const e = html.indexOf(END);
  if (!block && s >= 0 && e > s) return html.slice(0, s - 1) + html.slice(e + END.length + 1); // with the line breaks the first run put around it
  if (s >= 0 && e > s) return html.slice(0, s) + block + html.slice(e + END.length);
  if (s >= 0 || e >= 0) throw new Error("only one prerender marker found");
  if (!block) return html;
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
const pages = [clubGapping(model), weatherCarry(model), strokesBenchmark(), aimSandbox(), augustaAim(), puttingSpeed(), shotsReceived(), teePicker(), rangeBall(model), makePutt(), holeInOne(), puttStartLine(), uphillYardage(model), swingTempo(), dropOptions(), swingSpeed(), practiceShuffler(), nineGreens(), realGreens(), teeShot(), fairwayWorth()];
pages.push(smashFactor(model), teeHeight(model));
for (const p of pages) {
  const code = strip([p.section, p.answer, ...Object.values(p.slots ?? {})].join(" ")).match(/.{0,60}\b(NaN|undefined|Infinity)\b.{0,20}/);
  if (code) throw new Error(`${p.file}: a code value in generated text: ${code[0]}`);
  if (/\u2014/.test([p.section, ...Object.values(p.slots ?? {})].join(""))) throw new Error(`${p.file}: em dash in generated text`);
  const path = join(SITE, p.file);
  const before = readFileSync(path, "utf8");
  let html = writeSlots(writeBlock(before, p.section, p.anchor), p.slots);
  const ab = writeAbstract(html, strip(p.answer));
  html = ab.html;
  if (html !== before) writeFileSync(path, html);
  console.log(`${p.file}: ${html === before ? "unchanged" : "updated"} (${ab.note})`);
  console.log(`  ${strip(p.answer)}`);
}

stamp(SITE);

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
