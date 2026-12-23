/*
 * What the strokes page says, as text and HTML, from the model in benchmark.js. No DOM, so
 * scripts/seo/prerender.mjs writes the same words into index.html that app.js puts on screen.
 */

import { createBenchmark } from "./benchmark.js";

const GOAL_GAP = 5;
export const defaultGoal = (h) => Math.max(0, h - GOAL_GAP);

// The seven stats. key is the name in the address. The first four set the strokes.
export const STATS = [
  { key: "gir", stat: "gir_pct", name: "Greens hit", unit: "%" },
  { key: "p", stat: "putts", name: "Putts a round" },
  { key: "ud", stat: "up_down_pct", name: "Up and down", unit: "%" },
  { key: "d", stat: "driver_yd", name: "Average drive", unit: "yd" },
  { key: "tp", stat: "three_putt_pct", name: "Three-putts a round" },
  { key: "fw", stat: "fairway_pct", name: "Fairways hit", unit: "%" },
  { key: "db", stat: "doubles", name: "Doubles or worse a round" },
];
const BY_STAT = Object.fromEntries(STATS.map((s) => [s.stat, s]));

const PARTS = {
  off_the_tee: { name: "Off the tee", at: "tee" },
  approach: { name: "Approach", at: "fairway" },
  around_green: { name: "Around the green", at: "around" },
  putting: { name: "Putting", at: "green" },
};

const golfer = (h) => (h === 0 ? "a scratch golfer" : `${[8, 11, 18].includes(h) ? "an" : "a"} ${h} handicap`);
const list = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const capital = (s) => s[0].toUpperCase() + s.slice(1);
const star = (text, on) => (on ? `<span>${text}<i class="star">*</i></span>` : text);
const strokes = (v) => (v.toFixed(1) === "1.0" ? "one stroke" : `${v.toFixed(1)} strokes`);

export function createView(bench) {
  const B = createBenchmark(bench);

  // Averages show whole per cents and yards. A typed number keeps its decimals.
  function show(s, v, { metric = false, typed = false } = {}) {
    if (s.unit === "yd") return metric ? `${Math.round(v * B.YD_TO_M)} m` : `${Math.round(v)} yd`;
    if (typed) return Number(v.toFixed(2)) + (s.unit ?? "");
    return s.unit ? `${Math.round(v)}%` : v.toFixed(1);
  }
  function average(s, h) {
    const b = B.benchmark(s.stat, h);
    return { value: s.key === "tp" ? B.perRound(b.value) : b.value, estimate: b.basis !== "measured" };
  }
  function limits(s) {
    return s.key === "tp" ? B.SHOWN_RANGE.three_putts_per_round : B.STAT_RANGE[s.stat] ?? B.SHOWN_RANGE[s.stat];
  }

  // The gap in golf terms: what each golfer does in this part of the game.
  function compare(row, h, goal) {
    const them = golfer(goal);
    const you = row.typed ? "You" : capital(golfer(h));
    const s = (verb) => (row.typed ? verb : `${verb}s`);
    const greens = (v) => B.perRound(v).toFixed(1);
    const [mine, theirs] = row.id === "approach" ? [greens(row.value), greens(row.goalValue)] : [row.now, row.goal];
    if (mine === theirs) return `${you} and ${them} are almost level here: ${mine} ${{ off_the_tee: "off the tee", approach: "greens a round", around_green: "up and down", putting: "putts a round" }[row.id]}.`;
    return {
      off_the_tee: `${you} ${row.typed ? "average" : "averages"} ${mine} off the tee. ${capital(them)} averages ${theirs}.`,
      approach: `${you} ${s("hit")} ${mine} greens a round. ${capital(them)} hits ${theirs}.`,
      around_green: `${you} ${s("get")} up and down ${mine} of the time. ${capital(them)} does it ${theirs}.`,
      putting: `${you} ${s("take")} ${mine} putts a round. ${capital(them)} takes ${theirs}.`,
    }[row.id];
  }

  // typed holds the reader's numbers by address key, drives in yards.
  function view({ h, goal = defaultGoal(h), typed = {}, metric = false }) {
    const scored = {};
    for (const s of STATS.slice(0, 4)) if (typed[s.key] !== undefined) scored[s.stat] = typed[s.key];
    const count = Object.keys(scored).length;
    const own = count > 0;

    const model = h > 0 ? B.strokesToTarget(scored, h, goal) : B.CATEGORIES.map((category) => {
      const stat = B.CATEGORY_STAT[category];
      const value = scored[stat] ?? B.benchmark(stat, 0).value;
      return { category, stat, value, categoryHandicap: B.categoryHandicap(category, value), strokes: 0 };
    });
    const rows = model.map((r) => {
      const s = BY_STAT[r.stat];
      const mine = scored[r.stat] !== undefined;
      const goalValue = B.benchmark(r.stat, goal).value;
      const level = r.categoryHandicap;
      return {
        id: r.category, ...PARTS[r.category], what: s.name, strokes: r.strokes, value: r.value, goalValue, typed: mine,
        now: show(s, r.value, { metric, typed: mine }),
        goal: show(s, goalValue, { metric }),
        level: mine && level >= 30 ? "30+" : level.toFixed(1),
      };
    });
    const [top, second] = rows;
    const total = rows.reduce((sum, r) => sum + r.strokes, 0);
    const atGoal = h > 0 && top.strokes < 0.05;
    const them = golfer(goal);
    const who = `<b>You: ${h} handicap.${h ? ` Goal: ${goal}.` : ""}</b>`;

    const source = h === 0
      ? `Averages from Shot Scope${own ? ", with the numbers you typed" : ""}.`
      : `The strokes are an estimate, based on ${own ? "your numbers and on " : ""}Shot Scope and Arccos averages.${h > B.MEASURED_TOP ? ` Above a ${B.MEASURED_TOP} handicap the averages are estimates too.` : ""}`;

    function answer() {
      const page = (title, tile, ...lines) => `<h2>${title}</h2>` +
        (tile === null ? "" : `<div class="tile is-red">${tile}</div>`) +
        lines.filter(Boolean).map((l) => `<p>${l}</p>`).join("") + `<p class="source">${source}</p>`;
      if (h === 0) {
        const small = `<ul class="stats is-small">${rows.map((r) => `<li><div class="tile">${r.now}</div><p>${r.what}</p></li>`).join("")}</ul>`;
        return page("You play at scratch", null, "The averages stop at a 0 handicap, so there is no lower goal to compare.",
          own ? `The hole shows the numbers you typed${count < 4 ? ", and scratch averages for the rest" : ""}.` : "The hole shows what a scratch golfer averages in each part of the game.").replace("</h2>", `</h2>${small}`);
      }
      if (atGoal) {
        return page("You are at your goal", "0.0", `strokes a round between your numbers and ${them}.`,
          goal > 0 ? "Set a lower goal to see what to practice next." : "Your numbers match scratch in all four parts of the game.");
      }
      return page(top.name, top.strokes.toFixed(1), `of the ${strokes(total)} a round between you and ${them}.`, compare(top, h, goal),
        top.strokes.toFixed(1) === second.strokes.toFixed(1) && `${second.name} costs you about the same.`);
    }

    function hole() {
      const tiles = rows.map((r) => (h === 0
        ? { at: r.at, value: r.now, label: r.what }
        : { at: r.at, value: r.strokes.toFixed(1), label: r.name, weight: r.strokes, answer: r === top && !atGoal }));
      const intro = h === 0 ? "Stats at a 0 handicap" : `Strokes a round between you and ${them}`;
      return { alt: `A golf hole seen from above. ${intro}: ${tiles.map((t) => `${t.label.toLowerCase()} ${t.value}`).join(", ")}.`, tiles };
    }

    function parts() {
      const done = rows.filter((r) => r.strokes === 0).map((r) => r.name.toLowerCase());
      const lead = h === 0 ? "There is no lower goal, so this compares you with the scratch averages."
        : atGoal ? `Your numbers are level with ${them} or better in all four parts.`
          : `Practice this first: ${top.name.toLowerCase()}. It holds ${top.strokes.toFixed(1)} of the ${strokes(total)} between you and ${them}.${done.length ? ` ${capital(list(done))} ${done.length > 1 ? "are" : "is"} at your goal or better.` : ""}`;
      const body = rows.map((r) => `<tr${h && !atGoal && r === top ? ' class="is-on"' : ""}><th scope="row">${r.name}<small>${r.typed ? "your " : /^average/i.test(r.what) ? "" : "average "}${r.what.toLowerCase()}</small></th>` +
        `<td>${r.now}</td><td>${r.level}</td><td>${r.goal}</td>${h ? `<td>${r.strokes.toFixed(1)}</td>` : ""}</tr>`).join("");
      return `<p>${who} ${lead}</p>
<p class="source">${source}</p>
<table class="data is-compact"><caption class="sr-only">Each part of the game, biggest gap first</caption>` +
        `<thead><tr><th scope="col">Part</th><th scope="col">You</th><th scope="col">Plays like</th><th scope="col">${h ? "Goal" : "Scratch"}</th>${h ? '<th scope="col">Strokes</th>' : ""}</tr></thead><tbody>${body}</tbody></table>`;
    }

    return { h, goal, rows, total, atGoal, answer, hole, parts, tableLead: () => `${who} ${h ? "Both rows are" : "Your row is"} shaded. Averages from Shot Scope. * is an estimate.`, table: () => table([...Array(31).keys()], { h, goal, metric }) };
  }

  // Averages by handicap. A row is an estimate when most of it is, and says so. A lone estimate gets an asterisk.
  function table(handicaps, { h: you, goal, metric } = {}) {
    const names = { gir: "Greens hit", p: "Putts", ud: "Up and down", d: "Drive", tp: "Three-putts", fw: "Fairways", db: "Doubles or worse" };
    const body = handicaps.map((h) => {
      const cells = STATS.map((s) => ({ s, ...average(s, h) }));
      const estimate = cells.filter((c) => c.estimate).length > 3;
      const notes = [h === you && "you", h === goal && h !== you && "goal", estimate && "estimate"].filter(Boolean).join(", ");
      return `<tr${h === you || h === goal ? ' class="is-on"' : ""}><th scope="row">${h}${notes ? ` <small>${notes}</small>` : ""}</th>` +
        cells.map((c) => `<td>${star(show(c.s, c.value, { metric }), c.estimate && !estimate)}</td>`).join("") + "</tr>";
    }).join("\n");
    return `<thead><tr><th scope="col">Handicap</th>${STATS.map((s) => `<th scope="col">${names[s.key]}</th>`).join("")}</tr></thead>\n<tbody>${body}</tbody>`;
  }

  // Greens a round in the two apps, at the handicaps Arccos printed.
  function dataSets() {
    const rows = B.ARCCOS.map(([h, arccos]) => {
      const b = B.benchmark("gir_pct", h);
      return { h, arccos, scope: B.perRound(b.value), estimate: b.basis !== "measured" };
    });
    const gap = (r) => Math.abs(r.arccos - r.scope).toFixed(2);
    const at = (h) => gap(rows.find((r) => r.h === h));
    return `<p>Shot Scope and Arccos both count greens hit by handicap, and they disagree. Arccos golfers hit ${at(15)} more a round at a 15 handicap and ${at(20)} more at a 20.</p>
<table class="data is-stack"><caption>Greens hit in 18 holes. An asterisk marks an estimate between two published handicaps.</caption>
<thead><tr><th scope="col">Handicap</th><th scope="col">Shot Scope</th><th scope="col">Arccos</th><th scope="col">Arccos has</th></tr></thead>
<tbody>${rows.map((r) => `<tr><th scope="row">${r.h}</th><td data-label="Shot Scope">${star(r.scope.toFixed(2), r.estimate)}</td><td data-label="Arccos">${r.arccos.toFixed(2)}</td><td data-label="Arccos has">${gap(r)} ${r.arccos > r.scope ? "more" : "fewer"}</td></tr>`).join("\n")}</tbody></table>`;
  }

  return Object.assign(view, { model: B, average, limits, show, table, dataSets });
}
