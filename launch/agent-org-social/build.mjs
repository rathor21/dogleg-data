// Draws the agent-org carousel: slides/01.png to 10.png and carousel.pdf, 1080 x 1350.
//   CHROME_PATH=<chrome> node launch/agent-org-social/build.mjs
// Every figure comes from stats.json (stats.mjs) or measured.json, so a slide cannot outlive its source.
// It fails if a font did not load, text leaves the margins or overlaps other text, or any text is under 32 px.
// Sunny's call for this deck: brand colors, flowcharts of the agents, no golf pictures.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const json = (p) => JSON.parse(readFileSync(here(p), "utf8"));
const S = json("stats.json"), M = json("measured.json");
const n = (x) => x.toLocaleString("en-US");
const passedFirst = S.gate.prs_judged - S.gate.prs_sent_back;
const launched = `${Math.floor((S.runs.total + M.subagent_launches.at_least) / 100) * 100}+`, lines = `${Math.floor(S.lines_of_code_added / 1000)}K`;
const usage = `${Math.round(S.peak_weekly_usage * 100)}%`;

const L = 72, R = 1008, W = R - L;
// Set per slide in the CSS below: green for the first and last slide, white for the rest.
const WHITE = "var(--fg)", GREY = "var(--soft)", DIM = "var(--line)", SLAB = "var(--box)", GO = "var(--go)", STOP = "var(--stop)", BLUE = "var(--loop)";

// ---------------------------------------------------------------- drawing

const text = (x, y, s, { size = 36, fill = WHITE, weight = 500, anchor = "start", mono = false, cls = "" } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}" class="${mono ? "mono " : ""}${cls}">${s}</text>`;
const slab = (x, y, w, h, { stroke = DIM, fill = SLAB, r = 16 } = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
const wire = (d, color = GREY, width = 4, extra = "") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const dot = (x, y, color = WHITE, r = 11) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const head = { down: (x, y) => `M${x - 14} ${y - 15}L${x} ${y}L${x + 14} ${y - 15}`, right: (x, y) => `M${x - 15} ${y - 14}L${x} ${y}L${x - 15} ${y + 14}`, left: (x, y) => `M${x + 15} ${y - 14}L${x} ${y}L${x + 15} ${y + 14}` };
const arrow = (d, way, x, y, color, width = 4) => wire(d, color, width) + wire(head[way](x, y), color, width);
const rule = (y, x1 = L, x2 = R) => `<path d="M${x1} ${y}H${x2}" stroke="var(--line)" stroke-width="2"/>`;

// Figures in a row. Each column is as wide as its label needs.
function strip(y, cells) {
  const need = cells.map(([big, label]) => Math.max(label.length * 19, String(big).length * 38)), spare = (W - need.reduce((a, b) => a + b, 0)) / (cells.length - 1);
  let x = L;
  return cells.map(([big, label, color = WHITE], i) => {
    const out = (i ? `<path d="M${x - spare / 2} ${y - 50}V${y + 48}" stroke="${DIM}" stroke-width="2"/>` : "") + text(x, y, big, { size: 62, mono: true, weight: 600, fill: color }) + text(x, y + 46, label, { size: 32, fill: GREY });
    x += need[i] + spare;
    return out;
  }).join("");
}

// ---------------------------------------------------------------- slides

const agents = [
  { name: "Conductor", does: ["Plans and builds.", "Never merges."], subs: [["Researcher", "sources"], ["Builder", "code"], ["Writer", "copy"], ["Artist", "images"], ["Search specialist", "SEO"]] },
  { name: "Evaluator", does: ["Tests and merges.", "Never builds."], subs: [["Judge", "screenshots"]] },
  { name: "Publisher", does: ["Reports and ranks.", "Never edits code."], subs: [["Scoreboard writer", "KPIs"], ["Post judge", "drafts"], ["Comment judge", "drafts"]] },
];
const subagents = agents.flatMap((a) => a.subs).length;

function cover() {
  const crew = agents[0].subs.map(([name]) => name), top = 560, gap = 92, mid = top + 2 * gap;
  const lanes = crew.map((name, i) => {
    const y = top + i * gap;
    const threads = [-24, -16, -8, 0, 8, 16, 24].map((o) => wire(`M440 ${y + o}C570 ${y + o} 570 ${mid + o / 3 + (i - 2) * 9} 690 ${mid + o / 3 + (i - 2) * 9}`, WHITE, 2, 'opacity=".55"')).join("");
    return text(L, y + 13, name, { size: 38 }) + wire(`M440 ${y - 28}V${y + 28}`, WHITE, 6) + threads + dot([492, 520, 484, 528, 500][i], y + (i - 2) * -3, WHITE, 8);
  }).join("");
  return lanes + slab(690, top - 60, 96, 4 * gap + 120) + `<path d="M690 ${mid - 27}C735 ${mid - 27} 745 ${mid - 4} 790 ${mid - 4}V${mid + 4}C745 ${mid + 4} 735 ${mid + 27} 690 ${mid + 27}Z" fill="${WHITE}"/>` +
    wire(`M788 ${mid}H1080`, GO, 8) + [840, 874, 936, 962, 1012].map((x) => dot(x, mid, GO, 13)).join("") +
    text(738, top + 4 * gap + 112, "Evaluator gate", { anchor: "middle", size: 38, weight: 600 }) + text(936, mid + 72, "Live", { anchor: "middle", size: 44, weight: 600, fill: GO }) +
    strip(1196, [[launched, "agents launched", GO], [S.prs_merged, "PRs merged"], [lines, "lines of code"]]);
}

function orgChart() {
  const pill = 60, gap = 10, cardX = 128, cardW = 350, pillX = 546;
  let y = 458, out = slab(L, 326, W, 92, { stroke: GO }) + text(L + 30, 384, "Me", { size: 42, weight: 700, fill: GO }) + text(R - 30, 383, "goals, rules, budget, taste", { size: 34, fill: GREY, anchor: "end" });
  const mids = [];
  for (const a of agents) {
    const h = Math.max(a.subs.length * (pill + gap) - gap, 156), mid = y + h / 2;
    mids.push(mid);
    out += slab(cardX, mid - 78, cardW, 156) + text(cardX + 28, mid - 26, a.name, { size: 42, weight: 700 }) + a.does.map((d, i) => text(cardX + 28, mid + 18 + i * 40, d, { size: 32, fill: GREY })).join("");
    const first = mid - (a.subs.length * (pill + gap) - gap) / 2;
    a.subs.forEach(([name, job], i) => {
      const py = first + i * (pill + gap), pm = py + pill / 2;
      out += wire(`M${cardX + cardW} ${mid}C${cardX + cardW + 50} ${mid} ${pillX - 50} ${pm} ${pillX} ${pm}`, DIM, 3) + slab(pillX, py, R - pillX, pill, { r: 30 }) +
        text(pillX + 28, pm + 12, name, { size: 32 }) + text(R - 28, pm + 12, job, { size: 32, fill: GREY, anchor: "end" });
    });
    y += h + 30;
  }
  return wire(`M92 418V${mids.at(-1)}`, GO, 4) + mids.map((m) => wire(`M92 ${m}H${cardX}`, GO, 4) + dot(cardX, m, GO, 8)).join("") + out + text(L, 1258, "They hand work off through GitHub issues.", { size: 34, fill: GREY });
}

function assembly() {
  const steps = [
    ["Idea", "Studies what people search for", "Conductor"],
    ["Spec", "Logs every source, plans the page", "Conductor"],
    ["Tests", "Written before any code exists", "Evaluator"],
    ["Build", "Five subagents, one at a time", "Conductor"],
    ["Gate", "Fail goes back, five tries at most", "Evaluator"],
    ["Wait", "Four hours unlisted, then a live check", "Evaluator"],
    ["Live", "Measures it and ranks the next ideas", "Publisher"],
  ];
  const top = 392, gap = 130, x = 176, y = (i) => top + i * gap, tint = { Conductor: WHITE, Evaluator: GO, Publisher: BLUE };
  return wire(`M${x} ${y(0)}V${y(6)}`, DIM, 5) +
    arrow(`M${x - 22} ${y(4)}H124Q104 ${y(4)} 104 ${y(4) - 20}V${y(3) + 20}Q104 ${y(3)} 124 ${y(3)}H${x - 26}`, "right", x - 24, y(3), STOP, 5) +
    arrow(`M${x - 22} ${y(6)}H76Q56 ${y(6)} 56 ${y(6) - 20}V${y(0) + 20}Q56 ${y(0)} 76 ${y(0)}H${x - 26}`, "right", x - 24, y(0), BLUE, 5) +
    steps.map(([name, what, who], i) => dot(x, y(i), tint[who], 17) + text(x + 52, y(i) + 4, name, { size: 46, weight: 700 }) + text(x + 52, y(i) + 50, what, { size: 33, fill: GREY }) + text(R, y(i) + 3, who, { size: 34, fill: tint[who], anchor: "end", weight: 600 })).join("");
}

function blinded() {
  const H = M.hidden_tests, a = 280, b = 800, mid = 540;
  return slab(280, 352, 520, 96, { stroke: GO }) + text(mid, 413, "Evaluator writes tests", { anchor: "middle", size: 40, weight: 600 }) +
    arrow(`M${mid} 448V476Q${mid} 500 ${mid - 24} 500H${a + 24}Q${a} 500 ${a} 524V554`, "down", a, 556, WHITE) + arrow(`M${mid} 448V476Q${mid} 500 ${mid + 24} 500H${b - 24}Q${b} 500 ${b} 524V554`, "down", b, 556, WHITE) +
    `<rect x="${mid - 12}" y="546" width="24" height="352" rx="4" fill="${DIM}"/>` +
    slab(L, 566, 416, 96) + text(a, 627, "Public tests", { anchor: "middle", size: 38, weight: 600 }) + slab(592, 566, 416, 96, { stroke: STOP }) + text(b, 627, "Hidden tests", { anchor: "middle", size: 38, weight: 600, fill: STOP }) +
    arrow(`M${a} 662V726`, "down", a, 728, WHITE) + slab(L, 738, 416, 140) + text(a, 798, "Builder", { anchor: "middle", size: 42, weight: 700 }) + text(a, 846, "aims at these", { anchor: "middle", size: 33, fill: GREY }) +
    text(b, 790, "In a private repo", { anchor: "middle", size: 36 }) + text(b, 838, "the builder can't open", { anchor: "middle", size: 33, fill: GREY }) +
    wire(`M${b} 662V736`, STOP, 4, 'stroke-dasharray="4 12"') + wire(`M${b} 862V916Q${b} 940 ${b - 24} 940H${mid}`, STOP, 4, 'stroke-dasharray="4 12"') + wire(`M${a} 878V916Q${a} 940 ${a + 24} 940H${mid}`) + arrow(`M${mid} 940V972`, "down", mid, 976, WHITE) +
    slab(380, 984, 320, 92) + text(mid, 1043, "Gate", { anchor: "middle", size: 44, weight: 700 }) +
    strip(1176, [[`${H.visible_passed}/${H.visible}`, "public tests"], [`${H.hidden_passed}/${H.hidden}`, "hidden tests", STOP], ["Blocked", "until both passed"]]);
}

function gate() {
  const checks = ["Public tests pass", "Hidden tests pass", "Python and JavaScript agree", "Every number has a source", "No serious accessibility faults", "Works on phone, tablet and laptop", "AI judge scores it above 0.70"];
  const top = 374, h = 82, end = top + checks.length * h;
  return slab(L, top - 14, W, checks.length * h + 28) + checks.map((c, i) => {
    const y = top + i * h + h / 2;
    return (i ? rule(top + i * h, L + 28, R - 28) : "") + wire(`M${L + 42} ${y}l12 13l24 -28`, GO, 6) + text(L + 112, y + 13, c, { size: 38 });
  }).join("") +
    arrow(`M${L + 220} ${end + 14}V${end + 82}`, "down", L + 220, end + 84, GO, 5) + arrow(`M${R - 220} ${end + 14}V${end + 82}`, "down", R - 220, end + 84, STOP, 5) +
    [[L, GO, passedFirst, "passed on the", "first try"], [R - 456, STOP, S.gate.prs_sent_back, "sent back,", "then merged"]].map(([x, color, big, a, b]) => slab(x, end + 96, 456, 188, { stroke: color }) +
      text(x + 26, end + 224, big, { size: 100, mono: true, weight: 600, fill: color }) + text(x + 162, end + 180, a, { size: 32, fill: WHITE }) + text(x + 162, end + 224, b, { size: 32, fill: WHITE })).join("");
}

function velocity() {
  const HOUR = 3_600_000, t0 = Date.parse(S.runs.first_hour), hours = S.runs.by_hour.length, x0 = 142, x = (h) => x0 + (h / hours) * (R - x0), at = (iso) => (Date.parse(iso) - t0) / HOUR;
  const top = 610, base = 930, max = 120, y = (v) => base - (v / max) * (base - top), bTop = 1024, bBase = 1166, peak = Math.max(...S.runs.by_hour);
  let d = `M${x0} ${y(0)}`;
  S.merges.forEach((m, i) => (d += `L${x(at(m)).toFixed(1)} ${y(i + 1).toFixed(1)}`));
  d += `H${R}`;
  const done = x(at(S.last_live)), days = [21, 23, 25, 27, 29].map((day) => [x(at(`2026-12-${day}T00:00:00Z`)), `Dec ${day}`]);
  if (S.runs.hours_with_no_run) throw new Error("the slide says every hour had a run");
  return strip(372, [[S.prs_merged, "PRs merged"], [S.commits, "commits"], [lines, "lines of code"]]) +
    strip(500, [[S.tools_live, "products live"], [`${S.cycle_hours.median}h`, "spec to live"], [S.reverts, "reverts", GO]]) +
    [0, 40, 80, 120].map((v) => rule(y(v), x0) + text(x0 - 18, y(v) + 12, v, { size: 32, mono: true, fill: GREY, anchor: "end" })).join("") +
    `<path d="${d}V${base}H${x0}Z" fill="${GO}" opacity=".1"/>` + wire(d, GO, 7) + dot(R - 4, y(S.prs_merged), GO, 13) +
    wire(`M${done} ${top}V${base}`, GREY, 3, 'stroke-dasharray="8 9"') + text(done + 22, y(27), `All ${S.tools_live} live, ${Math.round(S.hours_first_spec_to_last_live)} hours in`, { size: 36, weight: 600 }) + text(done + 22, y(27) + 44, "I had paused new ones", { size: 32, fill: GREY }) +
    text(x0, bTop - 26, `Runs per hour, ${S.runs.hours_in_a_row} hours in a row`, { size: 34, fill: GREY }) +
    S.runs.by_hour.map((k, i) => `<rect x="${x(i).toFixed(1)}" y="${(bBase - (k / peak) * (bBase - bTop)).toFixed(1)}" width="${((R - x0) / hours - 0.9).toFixed(2)}" height="${((k / peak) * (bBase - bTop)).toFixed(1)}" fill="var(--fg)" opacity=".55"/>`).join("") + rule(bBase, x0) +
    days.map(([dx, name]) => text(dx, bBase + 46, name, { size: 32, mono: true, fill: GREY, anchor: "middle" })).join("");
}

function guardrails() {
  const asks = [["Did I pause it?", "One label stops every agent"], ["Over 60% of my usage?", "Checked before each run"], ["Is a twin still running?", "One run per agent at a time"], ["Nothing to do?", "Log it and go back to sleep"]];
  const top = 484, gap = 138, x = 104, stopX = 880;
  return slab(L, 340, 700, 84, { stroke: GO }) + text(L + 30, 395, "Wake up on schedule", { size: 40, weight: 600 }) +
    slab(stopX, top - 40, 128, gap * 3 + 124, { stroke: STOP }) + text(stopX + 64, top + gap * 1.5 + 36, "Stop", { size: 40, weight: 700, fill: STOP, anchor: "middle" }) +
    wire(`M${x} 424V${top + gap * 4 - 40}`, GO, 5) + wire(head.down(x, top + gap * 4 - 38), GO, 5) +
    asks.map(([q, why], i) => {
      const y = top + i * gap + 22;
      return dot(x, y, GO, 15) + text(x + 50, y + 4, q, { size: 42, weight: 700 }) + text(x + 50, y + 50, why, { size: 33, fill: GREY }) + text(792, y - 8, "yes", { size: 32, fill: STOP, anchor: "middle" }) + arrow(`M736 ${y + 12}H866`, "right", 868, y + 12, STOP, 4);
    }).join("") +
    slab(L, top + gap * 4 - 28, W, 84, { stroke: GO }) + text(L + 30, top + gap * 4 + 27, "Do the work, then log the run", { size: 40, weight: 600 }) +
    strip(1194, [[S.runs.total, "runs started"], [S.runs.worked, "did work", GO], [usage, "peak weekly usage"]]);
}

function proof() {
  const B = M.planted, P = M.proof, caught = B.by_tests + B.by_export_step_only, w = (caught / B.planted) * W;
  if (caught + B.missed !== B.planted) throw new Error("the planted-bug figures do not add up");
  const box = (x, y, bw, s, stroke) => slab(x, y, bw, 88, { stroke }) + text(x + bw / 2, y + 57, s, { size: 36, weight: 600, anchor: "middle" });
  return wire("M272 446C330 446 300 364 360 364") + wire("M272 446C330 446 300 528 360 528") + wire("M720 364C780 364 750 446 800 446") + wire("M720 528C780 528 750 446 800 446") +
    box(L, 402, 200, "Sources") + box(360, 320, 360, "Python model") + box(360, 484, 360, "JavaScript copy") + box(800, 402, 208, "Match?", GO) +
    text(L, 652, "Why not just JavaScript?", { size: 40, weight: 700, fill: GO }) +
    ["Python is better for building and testing a model.", "The browser needs JavaScript to run it. If the two", "ever disagree, one of them has a bug."].map((t, i) => text(L, 704 + i * 44, t, { size: 34 })).join("") +
    strip(886, [[n(P.tests), "tests"], [P.sources, "logged sources"], [`${P.tools}/${P.tools}`, "copies match", GO]]) + rule(972) +
    text(L, 1036, `Then I planted ${B.planted} bugs to test the tests`, { size: 40, weight: 600 }) +
    `<rect x="${L}" y="1066" width="${w - 5}" height="72" rx="6" fill="${GO}"/><rect x="${L + w + 5}" y="1066" width="${W - w - 5}" height="72" rx="6" fill="${STOP}"/>` +
    text(L, 1208, caught, { size: 62, mono: true, weight: 600, fill: GO }) + text(L + 130, 1206, "caught", { size: 36, fill: GREY }) + text(R - 150, 1208, B.missed, { size: 62, mono: true, weight: 600, fill: STOP, anchor: "end" }) + text(R, 1206, "missed", { size: 36, fill: GREY, anchor: "end" });
}

function learning() {
  const [before] = M.controls.tee_picker, rows = [
    [["Broken sentence", "on one setting"], ["Reads each page in", "pairs of settings"]],
    [["Code tag left", "on a page"], ["Flags any tag", "a reader can see"]],
    [["Buttons", "out of line"], ["Measures each row", "to 2 pixels"]],
    [[`${before} controls`, "on one screen"], [`Stops at ${M.controls.limit_first_screen}, no text`, `under ${M.controls.min_text_px} px`]],
    [["Number with", "no source file"], ["Compares the page", "with the results"]],
  ];
  const top = 478, gap = 150, wall = 470;
  return text(L, 398, "Caught once", { size: 44, weight: 700, fill: STOP }) + text(610, 398, "Now a script", { size: 44, weight: 700, fill: GO }) + slab(wall, 344, 84, top + gap * 4 + 76 - 344) +
    rows.map(([a, b], i) => {
      const y = top + i * gap;
      return rule(y - 48, L, wall - 24) + rule(y - 48, 610, R) + a.map((s, k) => text(L, y + 4 + k * 42, s, { size: 34, fill: k ? GREY : WHITE })).join("") + b.map((s, k) => text(610, y + 4 + k * 42, s, { size: 34 })).join("") +
        wire(`M${wall - 74} ${y + 14}H${wall - 12}M${wall - 12} ${y - 8}V${y + 36}`, STOP, 6) + dot(wall + 42, y + 14, GO, 13) + arrow(`M${wall + 42} ${y + 14}H590`, "right", 592, y + 14, GO, 6);
    }).join("");
}

function yours() {
  const steps = [
    ["Give each agent one job", "Write down what it owns", "and what it can't touch."],
    ["Write tests before the build", "Use a different agent.", "Hide some from the builder."],
    ["Let one agent merge", "It never builds. Everything", "goes through its gate."],
    ["Turn mistakes into scripts", "Then delete the written rule.", "A script runs every time."],
  ];
  const top = 420, gap = 216, x = 128;
  return arrow(`M${R - 170} ${top + 3 * gap - 4}H${R - 20}Q${R} ${top + 3 * gap - 4} ${R} ${top + 3 * gap - 24}V${top - 36}Q${R} ${top - 56} ${R - 20} ${top - 56}H${x + 20}Q${x} ${top - 56} ${x} ${top - 40}`, "down", x, top - 34, BLUE, 5) +
    steps.map(([h, a, b], i) => {
      const y = top + i * gap;
      return text(x, y + 76, i + 1, { size: 128, mono: true, weight: 600, anchor: "middle" }) + text(222, y + 14, h, { size: 42, weight: 700 }) + text(222, y + 66, a, { size: 35, fill: GREY }) + text(222, y + 110, b, { size: 35, fill: GREY }) +
        (i < 3 ? arrow(`M${x} ${y + 100}V${y + gap - 40}`, "down", x, y + gap - 38, GREY, 4) : "");
    }).join("");
}

const slides = [
  { title: ["Analytics", "Factory"], lead: ["AI agents plan, build, test and ship", "analytics products. I designed the system."], body: cover() },
  { title: ["Agents"], lead: [`Three agents run ${subagents} subagents.`], body: orgChart() },
  { title: ["Assembly Line"], lead: ["Seven steps, each with one owner."], body: assembly() },
  { title: ["Blinded"], lead: ["The builder never sees all the tests."], body: blinded() },
  { title: ["The Gate"], lead: ["No product merges until all of this passes."], body: gate() },
  { title: ["Velocity"], lead: ["What the factory did in its first 10 days."], body: velocity() },
  { title: ["Guardrails"], lead: ["Every run asks four questions first."], body: guardrails() },
  { title: ["Proof"], lead: ["Every model gets built twice."], body: proof() },
  { title: ["Shift Left"], lead: ["Caught mistakes become automatic checks."], body: learning() },
  { title: ["Your Setup"], lead: ["How to build this for your own team."], body: yours() },
];

function draw(s, i) {
  const two = s.title.length > 1, size = two ? 150 : 124;
  const title = s.title.map((t, k) => `<text x="${L - 6}" y="${two ? 186 + k * 146 : 176}" font-size="${size}" fill="var(--title)" font-weight="700" class="title">${t}</text>`).join("");
  const lead = s.lead.map((t, k) => text(L, (two ? 418 : 256) + k * 52, t, { size: 40 })).join("");
  return `<svg viewBox="0 0 1080 1350" width="1080" height="1350" class="${i === 0 || i === slides.length - 1 ? "green" : ""}"><rect width="1080" height="1350" fill="var(--bg)"/>${title}${lead}${s.body}${text(L, 1306, "Sunny Rathor", { size: 32, fill: GREY })}${text(R, 1306, `${i + 1}/${slides.length}`, { size: 32, fill: GREY, mono: true, anchor: "end" })}</svg>`;
}

const html = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,400..800&family=IBM+Plex+Mono:wght@500;600&display=block">
<style>svg{--bg:#fff;--fg:#141414;--title:#0c5239;--soft:#59605a;--line:#bfd6b6;--box:#eff7ea;--go:#0c5239;--stop:#c8141e;--loop:#1f6fb8}svg.green{--bg:#0c5239;--fg:#fff;--title:#fff;--soft:#c3dccf;--line:#3d7a62;--box:#073a28;--go:#f6b3c6;--loop:#f6b3c6}*{margin:0}@page{size:1080px 1350px;margin:0}svg{display:block;break-after:page}svg:last-child{break-after:auto}text{font-family:Archivo;font-stretch:112%}.title{font-stretch:125%;letter-spacing:-.02em}.mono{font-family:"IBM Plex Mono";letter-spacing:-.03em}</style>${slides.map(draw).join("\n")}`;

const chrome = [process.env.CHROME_PATH, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
const args = ["--no-sandbox", ...(process.env.HTTPS_PROXY ? [`--proxy-server=${process.env.HTTPS_PROXY}`] : [])];
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args });
let problems;
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1350, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: "networkidle0", timeout: 30_000 });
  problems = await page.evaluate(async () => {
    const bad = [];
    for (const f of ["700 40px Archivo", '600 40px "IBM Plex Mono"']) if (!(await document.fonts.load(f)).length) bad.push(`font not loaded: ${f}`);
    await document.fonts.ready;
    document.querySelectorAll("svg").forEach((svg, i) => {
      for (const t of svg.querySelectorAll(".title")) { // a long title shrinks to the margins
        const w = t.getBBox().width;
        if (w > 942) t.setAttribute("font-size", Math.floor((t.getAttribute("font-size") * 942) / w));
      }
      const boxes = [...svg.querySelectorAll("text")].map((t) => { const b = t.getBBox(), trim = b.height * 0.2; return { s: t.textContent, px: +t.getAttribute("font-size"), l: b.x, r: b.x + b.width, t: b.y + trim, b: b.y + b.height - trim }; });
      boxes.forEach((a, k) => {
        if (a.px < 32) bad.push(`slide ${i + 1}: ${a.px} px text: ${a.s}`);
        if (a.l < 56 || a.r > 1012) bad.push(`slide ${i + 1}: outside the margin: ${a.s}`);
        for (const b of boxes.slice(k + 1)) if (a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b) bad.push(`slide ${i + 1}: "${a.s}" overlaps "${b.s}"`);
      });
    });
    return bad;
  });
  mkdirSync(here("slides"), { recursive: true });
  for (const [i, s] of (await page.$$("svg")).entries()) await s.screenshot({ path: here(`slides/${String(i + 1).padStart(2, "0")}.png`) });
  await page.pdf({ path: here("carousel.pdf"), width: "1080px", height: "1350px", printBackground: true, preferCSSPageSize: true });
} finally {
  await browser.close();
}
writeFileSync(here("slides/text.txt"), slides.map((s, i) => `${i + 1}. ${[...draw(s, i).matchAll(/<text[^>]*>([^<]*)</g)].map((m) => m[1]).join(" | ")}`).join("\n") + "\n");
console.log(problems.length ? problems.join("\n") : `${slides.length} slides, no problems`);
process.exit(problems.length ? 1 : 0);
