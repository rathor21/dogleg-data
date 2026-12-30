// Draws the agent-org carousel: slides/01.png to 10.png and carousel.pdf, 1080 x 1350.
//   CHROME_PATH=<chrome> node launch/agent-org-social/build.mjs
// Every number comes from stats.json (stats.mjs) or measured.json, so a slide cannot outlive its source.
// It fails if a font did not load, a slide overflows, or any text is under 40 px. LinkedIn shows a
// slide about 375 px wide on a phone, so 40 px here is 14 px there.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const json = (p) => JSON.parse(readFileSync(here(p), "utf8"));
const S = json("stats.json"), M = json("measured.json");
const data = (p, type) => `data:${type};base64,${readFileSync(here(`../../site/assets/brand/${p}`)).toString("base64")}`;
const hoursIn = (at) => (Date.parse(at) - Date.parse(S.first_spec)) / 3_600_000;
const spanHours = Math.round(S.hours_first_spec_to_last_live);

const tile = (big, label, red) => `<div class="stat"><b class="tile${red ? " red" : ""}">${big}</b><span>${label}</span></div>`;

function board() {
  return `<div class="board">${S.live.map((l) => `<i>${Number(l.tool)}</i>`).join("")}</div>`;
}

// One hole with a bend in it. The ball stops six times on its way from the spec to the live page.
function hole() {
  const stops = [[70, 440, "Spec"], [250, 440, "Tests"], [430, 440, "Build"], [628, 372, "Gate"], [700, 215, "Wait 4 h"], [780, 70, "Live"]];
  const line = "M70 440 H430 Q600 440 650 330 L780 70";
  return `<svg viewBox="0 0 936 516" class="pic"><rect width="936" height="516" rx="18" fill="var(--rough)"/>
    <path d="${line}" fill="none" stroke="var(--semi)" stroke-width="150" stroke-linecap="round"/><path d="${line}" fill="none" stroke="var(--fair)" stroke-width="104" stroke-linecap="round"/>
    <circle cx="780" cy="70" r="50" fill="var(--grn)"/><path d="${line}" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="4 14" stroke-linecap="round"/>
    ${stops.map(([x, y, name], i) => {
      const side = i > 3;
      return `<circle cx="${x}" cy="${y}" r="17" fill="${name === "Gate" ? "var(--red)" : "#fff"}" stroke="var(--gd)" stroke-width="4"/>
      <text x="${side ? x - 92 : name === "Gate" ? x + 104 : x}" y="${side ? y + 14 : name === "Gate" ? y + 34 : y - 92}" text-anchor="${side ? "end" : name === "Gate" ? "start" : "middle"}" class="lab">${name}</text>`;
    }).join("")}</svg>`;
}

function pace() {
  const W = 936, H = 500, L = 70, R = 20, T = 40, B = 70, max = 18;
  const x = (h) => L + (h / spanHours) * (W - L - R), y = (v) => H - B - (v / max) * (H - T - B);
  let d = `M${x(0)} ${y(0)}`;
  S.live.forEach((l, i) => (d += ` H${x(hoursIn(l.at)).toFixed(1)} V${y(i + 1).toFixed(1)}`));
  const days = [21, 22, 23].map((day) => [hoursIn(`2026-12-${day}T00:00:00Z`), `Dec ${day}`]);
  const last = [x(hoursIn(S.last_live)), y(S.tools_live)];
  return `<svg viewBox="0 0 ${W} ${H}" class="pic">
    ${[0, 6, 12, 18].map((v) => `<path d="M${L} ${y(v)}H${W - R}" stroke="#d9ddd6" stroke-width="2"/><text x="${L - 16}" y="${y(v) + 14}" text-anchor="end" class="ax">${v}</text>`).join("")}
    ${days.map(([h, name]) => `<path d="M${x(h)} ${T}V${H - B}" stroke="#d9ddd6" stroke-width="2" stroke-dasharray="6 8"/><text x="${x(h)}" y="${H - 16}" text-anchor="${name === "Dec 23" ? "end" : "middle"}" class="ax">${name}</text>`).join("")}
    <path d="${d}" fill="none" stroke="var(--red)" stroke-width="9" stroke-linejoin="round"/><circle cx="${last[0]}" cy="${last[1]}" r="15" fill="var(--red)"/>
    <text x="${x(31)}" y="${y(14.6)}" text-anchor="middle" class="lab">Tools live</text></svg>`;
}

function dots() {
  const back = new Set(Array.from({ length: S.gate.prs_sent_back }, (_, i) => i));
  return `<div class="dots">${Array.from({ length: S.gate.prs_judged }, (_, i) => `<i class="${back.has(i) ? "x" : ""}">${back.has(i) ? "×" : ""}</i>`).join("")}</div>`;
}

const strip = (...cells) => `<div class="strip">${cells.map(([big, label]) => `<div><b>${big}</b><span>${label}</span></div>`).join("")}</div>`;

// One square per clock hour. The darker it is, the more runs started in it.
function autopilot() {
  const { first_hour, by_hour, hours_with_no_run } = S.runs;
  if (hours_with_no_run) throw new Error("the slide says every hour had a run");
  const x0 = 158, cell = 32.4, row = 38, offset = new Date(first_hour).getUTCHours(), day = new Date(first_hour).getUTCDate();
  const rows = Math.ceil((offset + by_hour.length) / 24), shade = (k) => ["#bfe0b4", "#86c589", "#3f9c66", "#0c5239"][Math.min(k, 4) - 1];
  return `<svg viewBox="0 0 936 ${rows * row}" class="pic">
    ${by_hour.map((k, i) => `<rect x="${x0 + ((i + offset) % 24) * cell}" y="${Math.floor((i + offset) / 24) * row}" width="${cell - 4}" height="${row - 5}" rx="4" fill="${shade(k)}"/>`).join("")}
    ${[0, 5, 10].map((r) => `<text x="0" y="${r * row + 31}" class="ax">Dec ${day + r}</text>`).join("")}</svg>`;
}

// The sources feed a Python model and a browser version. Both must give the same numbers.
function twice() {
  const box = (x, y, w, text, fill, ink) => `<rect x="${x}" y="${y}" width="${w}" height="104" rx="10" fill="${fill}"/><text x="${x + w / 2}" y="${y + 73}" text-anchor="middle" class="lab" style="fill:${ink}">${text}</text>`;
  const wire = (d) => `<path d="${d}" fill="none" stroke="var(--gd)" stroke-width="6"/>`;
  return `<svg viewBox="0 0 936 400" class="pic"><rect width="936" height="400" rx="18" fill="var(--rough)"/>
    ${wire("M240 200 C300 200 270 100 330 100")}${wire("M240 200 C300 200 270 300 330 300")}${wire("M640 100 C700 100 670 200 730 200")}${wire("M640 300 C700 300 670 200 730 200")}
    ${box(36, 148, 204, "Sources", "#fff", "var(--ink)")}${box(330, 48, 310, "Python model", "#fff", "var(--ink)")}${box(330, 248, 310, "Browser version", "#fff", "var(--ink)")}${box(730, 148, 170, "Match?", "var(--red)", "#fff")}</svg>`;
}

function learned() {
  const [before] = M.controls.tee_picker;
  const rows = [
    ["“4 more shots than the your tee”", "Reads each page in pairs of settings"],
    ["A code tag showing on a page", "Flags any tag a reader can see"],
    ["Buttons out of line", "Measures each row to 2 pixels"],
    [`${before} controls on one screen`, `Stops at ${M.controls.limit_first_screen}, with no text under ${M.controls.min_text_px} px`],
  ];
  return `<table><tr><th>Caught once</th><th>Now a script checks</th></tr>${rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join("")}</table>`;
}

function planted() {
  const B = M.planted, caught = B.by_tests + B.by_export_step_only;
  if (caught + B.missed !== B.planted) throw new Error("the planted-bug figures do not add up");
  const w = (v) => (v / B.planted) * 936;
  return `<div class="split"><div style="width:${w(caught)}px;background:var(--g)"></div><div style="width:${w(B.missed)}px;background:var(--red)"></div></div>
    <div class="row">${tile(caught, "caught")}${tile(B.missed, "missed", true)}</div>`;
}

const role = (name, does) => `<li><b>${name}</b><span>${does}</span></li>`;
const step = (i, head, text) => `<li><b class="tile">${i}</b><span><strong>${head}</strong>${text}</span></li>`;
const H = M.hidden_tests, P = M.proof, n = (x) => x.toLocaleString("en-US");

const slides = [
  { cls: "green", title: "Factory", lead: `I designed an analytics factory run by AI agents. It shipped ${S.tools_live} golf tools in ${spanHours} hours.`, body: board(), foot: "Tools 5 to 22 on doglegdata.com" },
  { title: "Crew", lead: "Three agents and five specialists.", body: hole() + `<ul class="roles">${role("Conductor", "Specs and builds. Can't merge.")}${role("Evaluator", "Writes the tests. Merges.")}${role("Publisher", "Posts on X. Can't touch code.")}</ul>` },
  { title: "Pace", lead: `From spec to live in ${S.cycle_hours.median} hours, with a 4-hour safety wait built in.`, body: strip([S.tools_live, "tools live"], [S.prs_merged, "PRs merged"], [S.reverts, "reverts"]) + pace(), foot: `Median of ${S.cycle_hours.tools} tools. PRs through Dec 30, UTC.` },
  { title: "Autopilot", lead: `An agent has checked for work every hour, ${S.runs.hours_in_a_row} hours in a row.`, body: strip([S.runs.total, "runs"], [Math.round(S.runs.hours_of_work), "hours of work"], [`${Math.round(S.peak_weekly_usage * 100)}%`, "of my weekly plan"]) + autopilot(), foot: "One square per hour. Plan use at its peak." },
  { title: "Proof", lead: "Every tool gets built twice. Both versions have to give the same numbers.", body: strip([n(P.tests), "tests"], [P.sources, "logged sources"], [`${P.tools} of ${P.tools}`, "tools match"]) + twice(), foot: "Python and JavaScript, compared by script" },
  { title: "Gate", lead: `The evaluator judged ${S.gate.prs_judged} changes and stopped ${S.gate.prs_sent_back} before they reached the site.`, body: dots() + `<ul class="list"><li>A 15% figure under the wrong label</li><li>Slope arrows missing on small laptops</li><li>Table numbers with no results file</li></ul>`, foot: `All ${S.gate.sent_back_then_merged} merged after fixes` },
  { title: "Hidden", lead: "The evaluator keeps some tests the builder never sees.", body: `<div class="row big">${tile(`${H.visible_passed} of ${H.visible}`, "tests in plain view")}${tile(`${H.hidden_passed} of ${H.hidden}`, "hidden tests", true)}</div><p class="say">Every test it could see passed. A hidden one caught an aim that wasn't the best. The tool shipped once it passed both sets.</p>`, foot: "Aim sandbox, first try" },
  { title: "Sabotage", lead: `To test the tests, I had Claude plant ${M.planted.planted} bugs in ${M.planted.tools} tools.`, body: planted() + `<p class="say">Each bug changed one number or one operator. The ${M.planted.missed} misses show which tests to write next.</p>`, foot: "One bug at a time, in a copy of the site" },
  { title: "Learn", lead: "When we catch a mistake, we turn it into a check.", body: learned(), foot: "These run before a tool can merge" },
  { cls: "green", title: "Copy it", lead: "What I'd set up first, in this order.", body: `<ol class="steps">${step(1, "Tests before the build", "Written by a different agent.")}${step(2, "One agent merges", "It never builds.")}${step(3, "Some tests stay hidden", "The builder can't aim at them.")}${step(4, "Turn mistakes into checks", "A script runs every time.")}</ol><img class="mascot" src="${data("mascot-run.png", "image/png")}">`, foot: "doglegdata.com" },
];

const css = `
:root{--g:#0c5239;--gd:#073a28;--tile:#fbfbf6;--ink:#141414;--red:#c8141e;--pink:#f6b3c6;--rough:#dcefd2;--semi:#bfe0b4;--fair:#86c589;--grn:#3f9c66}
*{box-sizing:border-box;margin:0;padding:0}@page{size:1080px 1350px;margin:0}
body{font:400 42px/1.32 "Libre Franklin";color:var(--ink)}
section{width:1080px;height:1350px;padding:58px 72px 52px;background:#fff;display:flex;flex-direction:column;position:relative;overflow:hidden;break-after:page}
section:last-child{break-after:auto}
section.green{background:var(--g);color:#fff}
h1{font:400 236px/.9 "League Gothic";color:var(--g);letter-spacing:-.5px}.green h1{color:#fff}
.lead{font-weight:600;font-size:50px;line-height:1.24;margin-top:44px;text-wrap:balance}
.body{flex:1;display:flex;flex-direction:column;justify-content:center;gap:34px;padding:22px 0}
footer{display:flex;align-items:center;gap:22px;font-size:40px;line-height:1.1}footer img{width:62px;height:62px}
.green footer img{outline:3px solid #ffffff55;border-radius:7px}
.pic{width:100%;display:block}.lab{font:400 58px "League Gothic";fill:var(--ink)}.ax{font:400 40px "Libre Franklin";fill:#4a504a}
.board{background:var(--gd);border-radius:14px;padding:22px;display:grid;grid-template-columns:repeat(6,1fr);gap:14px}
.board i{font:400 150px/1 "League Gothic";background:var(--tile);color:var(--ink);text-align:center;padding:16px 0 12px;border-radius:6px}
.roles,.list,.steps{list-style:none;display:grid;gap:12px}
.roles li{display:grid;grid-template-columns:250px 1fr;align-items:baseline}.roles b{font:400 62px/1 "League Gothic";color:var(--g)}
.dots{display:grid;grid-template-columns:repeat(15,1fr);gap:12px}.dots i{height:50px;border-radius:7px;background:var(--fair);font:800 46px/48px "Libre Franklin";text-align:center;color:#fff}.dots .x{background:var(--red)}
.list li{padding-left:34px;position:relative}.list li:before{content:"";position:absolute;left:0;top:20px;width:15px;height:15px;background:var(--red)}
.row{display:grid;grid-template-columns:1fr 1fr;gap:36px}.stat{display:flex;flex-direction:column;gap:16px}
.tile{font:400 190px/1 "League Gothic";background:var(--tile);border:5px solid var(--gd);border-radius:10px;color:var(--ink);text-align:center;padding:18px 10px 10px;display:block}
.tile.red{background:var(--red);border-color:var(--red);color:#fff}.stat span{font-weight:600}
.strip{display:grid;grid-template-columns:repeat(3,auto);justify-content:space-between;gap:26px}.strip b{display:block;font:400 124px/.95 "League Gothic";color:var(--g)}.strip span{font-weight:600;font-size:40px;line-height:1.1}
table{border-collapse:collapse;width:100%}th{font:400 60px/1 "League Gothic";text-align:left;color:var(--g);padding:0 0 18px}th:first-child{color:var(--red)}td{width:50%;vertical-align:top;padding:22px 30px 22px 0;border-top:4px solid #d9ddd6;line-height:1.22}td+td{font-weight:600;padding-right:0}
.split{display:flex;height:120px;gap:6px}.split div{border-radius:6px}
.steps{gap:30px}.steps li{display:grid;grid-template-columns:120px 1fr;gap:30px;align-items:center}.steps .tile{font-size:112px;padding:12px 0 6px;border:0}.steps strong{display:block;font-weight:800;font-size:50px;line-height:1.15}
.mascot{position:absolute;right:56px;bottom:40px;height:190px}`;

const mark = data("mark.svg", "image/svg+xml");
const html = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=League+Gothic&family=Libre+Franklin:wght@400;600;800&display=block"><style>${css}</style>
${slides.map((s) => `<section class="${s.cls ?? ""}"><h1>${s.title}</h1><p class="lead">${s.lead}</p><div class="body">${s.body}</div><footer><img src="${mark}"><span>${s.foot ?? "From our public GitHub repo"}</span></footer></section>`).join("\n")}`;

const chrome = [process.env.CHROME_PATH, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
const args = ["--no-sandbox", ...(process.env.HTTPS_PROXY ? [`--proxy-server=${process.env.HTTPS_PROXY}`] : [])];
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args });
const problems = [];
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1350, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: "networkidle0", timeout: 30_000 });
  problems.push(...await page.evaluate(async () => {
    await document.fonts.ready;
    const bad = [];
    for (const f of ['40px "League Gothic"', '400 40px "Libre Franklin"', '600 40px "Libre Franklin"', '800 40px "Libre Franklin"']) if (!(await document.fonts.load(f)).length) bad.push(`font not loaded: ${f}`);
    document.querySelectorAll("section").forEach((s, i) => {
      const box = s.getBoundingClientRect(), foot = s.querySelector("footer").getBoundingClientRect(), say = (m) => bad.push(`slide ${i + 1}: ${m}`);
      if (box.height !== 1350 || foot.bottom > box.bottom - 40) say("content pushes the footer off the slide");
      for (const e of s.querySelectorAll("*")) {
        const own = [...e.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent.trim()).join("");
        if (!own) continue;
        const r = e.getBoundingClientRect(), k = e.ownerSVGElement?.getScreenCTM().a ?? 1, px = parseFloat(getComputedStyle(e).fontSize) * k;
        if (px < 39.9) say(`${px.toFixed(1)} px text: ${own}`);
        if (r.left < 40 || r.right > 1040) say(`outside the margin: ${own}`);
        if (!e.closest("footer") && r.bottom > foot.top) say(`runs into the footer: ${own}`);
      }
    });
    return bad;
  }));
  mkdirSync(here("slides"), { recursive: true });
  const sections = await page.$$("section");
  for (const [i, s] of sections.entries()) await s.screenshot({ path: here(`slides/${String(i + 1).padStart(2, "0")}.png`) });
  await page.pdf({ path: here("carousel.pdf"), width: "1080px", height: "1350px", printBackground: true, preferCSSPageSize: true });
} finally {
  await browser.close();
}
const text = slides.map((s, i) => `${i + 1}. ${s.title}. ${s.lead} ${s.body.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()} ${s.foot ?? ""}`).join("\n");
writeFileSync(here("slides/text.txt"), text + "\n");
console.log(problems.length ? problems.join("\n") : `${slides.length} slides, no problems`);
process.exit(problems.length ? 1 : 0);
