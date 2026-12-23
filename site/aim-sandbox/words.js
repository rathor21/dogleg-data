/*
 * What the aim sandbox says, as text and HTML, and what its picture shows. Inputs in, words out, no page
 * access, so scripts/seo/prerender.mjs writes the same words into index.html that app.js puts on screen.
 * aim.js is the model.
 */

import { shotPattern } from "../assets/js/pictures/aim.js";
import { PRESET_LABEL, isDrawn } from "./state.js";

const RING = (share) => Math.sqrt(-2 * Math.log(1 - share)); // how many standard deviations hold that share of shots
const SHOTS = 100;
const OPPOSITE = { left: "right", right: "left", short: "long", long: "short" };

const golfer = (h) => (h === 0 ? "a scratch golfer" : `${[8, 11, 18].includes(Math.floor(h)) ? "an" : "a"} ${h} handicap`);
const strokes = (v) => v.toFixed(2);
const pct = (p) => (p <= 0 ? "0%" : p < 0.005 ? "<1%" : p > 0.995 && p < 1 ? ">99%" : `${Math.round(p * 100)}%`);
const share = (p) => `${+(p * 100).toFixed(1)}%`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fact = ([n, a, b]) => `<li><b>${esc(n)}</b><span>${a} <br>${b}</span></li>`;

/**
 * Everything the page says for one state.
 *   S      the inputs, from state.js       D  data/aim.json        M  the model        hole  the green
 *   R      { best, flag, center, bestEval, sens } from the search. sens is null until it lands.
 *   cur    the model's result at the reader's aim      aim  that aim, [x, y]
 */
export function words({ S, D, M, hole, R, cur, aim }) {
  const { best } = R;
  const [px, py] = hole.pin;
  const L = (yd) => (S.metric ? yd * D.yd_to_m : yd);
  const [unit, one, many] = S.metric ? ["m", "meter", "meters"] : ["yd", "yard", "yards"];
  const len = (yd, dec = 0) => `${L(yd).toFixed(dec)} ${unit}`;
  const spread = M.dispersion(S.h, S.d, S.r);
  const [side, deep] = S.own ?? [spread.sigma_lateral_yd, spread.sigma_depth_yd];
  const toss = best.verdict === "tossup";
  const has = (kind) => hole.hazards.some((z) => z.kind === kind);
  const own = Boolean(S.aim) && Math.hypot(aim[0] - best.aim[0], aim[1] - best.aim[1]) >= 0.05;
  const atFlag = Math.hypot(aim[0] - px, aim[1] - py) < 0.05;
  const atMiddle = Math.hypot(aim[0], aim[1]) < 0.05;

  // How far an aim sits from the flag: [[9, "left"], [3, "long"]], empty at the flag.
  function parts([x, y]) {
    const [dx, dy] = [L(x - px), L(y - py)];
    return [[Math.round(Math.abs(dx)), dx < 0 ? "left" : "right"], [Math.round(Math.abs(dy)), dy > 0 ? "long" : "short"]].filter(([v]) => v >= 1);
  }
  const from = (at) => { const p = parts(at); return p.length ? `${p.map(([v, way]) => `${v} ${unit} ${way}`).join(" and ")} of the flag` : "at the flag"; };
  const spoken = (at) => { const p = parts(at); return p.length ? `${p.map(([v, way]) => `${v} ${v === 1 ? one : many} ${way}`).join(" and ")} of the flag` : "at the flag"; };
  const brief = (at) => parts(at).map(([v, way]) => `${v} ${way}`).join("<br>");
  const middleToo = R.center.expected - best.expected < D.tossup_strokes;

  // The hazard nearest the flag, and how far off it is.
  const nearest = hole.hazards.map((z) => {
    const edge = (z.side === "left" || z.side === "right" ? hole.width_yd : hole.depth_yd) / 2 + z.gap_yd;
    return { z, gap: Math.max(0, z.side === "right" ? edge - px : z.side === "left" ? edge + px : z.side === "long" ? edge - py : edge + py) };
  }).sort((a, b) => a.gap - b.gap)[0];

  function answer() {
    const off = parts(best.aim);
    const top = D.tiers.at(-1); // the last handicap in the averages
    const mine = `<p class="est">${S.own ? "Our estimate from your own shot spread." : S.h > top ? `Our estimate. Arccos averages stop at a ${top} handicap, so this is a longer guess.` : "Our estimate from Arccos averages."}</p>`;
    let html;
    if (toss) {
      const where = middleToo ? "Flag or middle" : "The flag";
      html = `<h2>It's a toss-up</h2><div class="tile is-red is-words">${where}</div><p class="unit">${middleToo ? "Aim at the flag or the middle. They" : "Aim at the flag. It and the best aim"} score about the same.</p>${mine}`;
    } else if (!off.length) {
      html = `<h2>Best aim</h2><div class="tile is-red is-words">The flag</div><p class="unit">Aim straight at it.</p>${mine}`;
    } else {
      html = `<h2>Aim ${off.map(([, way]) => way).join(" and ")}</h2><div class="pair">${off.map(([v, way], i) => `<div><div class="tile is-red">${v}</div><p>${v === 1 ? one : many} ${{ long: "past", short: "short of" }[way] ?? `${way} of`} ${i ? "it" : "the flag"}</p></div>`).join("")}</div>${mine}`;
    }
    const e = own ? cur : R.bestEval;
    const gap = own ? cur.expected - best.expected : best.gain;
    html += `<p class="on-card">For ${golfer(S.h)} from ${Math.round(L(S.d))} ${many}</p>`;
    const third = has("water") ? [pct(e.p_water), "find", "the water"] : has("bunker") ? [pct(e.p_bunker), "find", "a bunker"] : [strokes(e.expected), "strokes", "to finish"];
    return html + `<p class="at${own ? "" : " is-best"}">${own ? `Your aim: ${atFlag ? "the flag" : atMiddle ? "the middle" : parts(aim).map(([v, way]) => `${v} ${unit} ${way}`).join(", ")}` : "At the best aim"}</p>` +
      `<ul class="facts">${[[gap < 0.005 ? "0" : strokes(gap), own ? "strokes lost" : "strokes saved", own ? "vs best aim" : "vs the flag"], [pct(e.p_green), "hit", "the green"], third].map(fact).join("")}</ul>`;
  }

  /** The sentence or two on why. */
  function why() {
    const out = [];
    const off = parts(best.aim);
    if (toss) out.push(`A gap under ${D.tossup_strokes} strokes is too small to matter, so pick the target you see best.`);
    else {
      for (const [, way] of off) {
        const z = hole.hazards.find((q) => q.side === OPPOSITE[way]);
        if (z) out.push(`${z.kind === "water" ? "Water" : "Sand"} sits ${z.side === "left" || z.side === "right" ? `to the ${z.side}` : z.side} of this green. Aiming ${way} keeps more of your misses out of it.`);
        else if (way === "long" && !S.own) out.push("Your mishits come up well short. Aiming long gets more of them to the green.");
      }
    }
    if (best.at_edge) {
      const [, by] = M.searchBox(hole);
      const way = Math.abs(Math.abs(best.aim[1]) - by) < 1e-9 ? (best.aim[1] > 0 ? "long" : "short") : best.aim[0] > 0 ? "right" : "left";
      out.push(`This is as far ${way} as we look, ${len(D.search.margin_yd)} past the green. An aim farther ${way} could score better still.`);
    }
    return (out.length ? `<p>${out.join(" ")}</p>` : "");
  }

  const setting = () => `${S.h === 0 ? "Scratch" : `${S.h} handicap`}, ${len(S.d)}, ${isDrawn(S) ? "your own green" : PRESET_LABEL[S.g].toLowerCase()}${S.own ? ", your own shot spread" : ""}`;

  /** The aims side by side. */
  function compare() {
    const spare = own && !atFlag && !atMiddle;
    const cols = [...(spare ? [["Yours", brief(aim), cur]] : []), ["Best", brief(best.aim), R.bestEval], ["Flag", own && atFlag ? "your aim" : "", R.flag], ["Middle", own && atMiddle ? "your aim" : "", R.center]];
    const rows = [
      ["Strokes to finish", (e) => strokes(e.expected)],
      ["Strokes lost", (e) => strokes(Math.max(0, e.expected - best.expected))],
      ["Hit the green", (e) => pct(e.p_green)],
      ["Find the water", (e) => pct(e.p_water)],
      ["Find a bunker", (e) => pct(e.p_bunker)],
    ];
    return `<thead><tr><th scope="col">Estimates</th>${cols.map(([name, note]) => `<th scope="col">${name}${note ? `<small>${note}</small>` : ""}</th>`).join("")}</tr></thead>\n` +
      `<tbody>${rows.map(([name, f], i) => `<tr${i === 0 ? ' class="is-on"' : ""}><th scope="row">${name}</th>${cols.map(([, , e]) => `<td>${f(e)}</td>`).join("")}</tr>`).join("\n")}</tbody>`;
  }

  function waterCost() {
    if (!has("water")) return "This green has no water, so the cost of a water ball changes nothing here.";
    if (!R.sens) return "If a water ball cost half a stroke more: working it out.";
    const s = R.sens;
    const moved = Math.hypot(s.aim[0] - best.aim[0], s.aim[1] - best.aim[1]);
    return `We estimate what a water ball costs. If it cost half a stroke more, the best aim would be ${from(s.aim)}. ${moved < 1 ? `That is within ${S.metric ? "a meter" : "a yard"} of the answer above.` : `That moves it ${len(moved)}.`}`;
  }

  function middle() {
    const { flag: f, center: c } = R;
    if (Math.hypot(px, py) < 1) return "This flag sits in the middle of the green, so the flag and the middle are one aim. Pick a flag near trouble and the middle starts to pay.";
    const kind = nearest && (nearest.z.kind === "water" ? "the water" : "the bunker");
    const rate = (e) => pct(nearest.z.kind === "water" ? e.p_water : e.p_bunker);
    return (nearest ? `This flag sits ${len(nearest.gap)} from ${kind}. Aim at it and you hit the green ${pct(f.p_green)} of the time and find ${kind} ${rate(f)}. Aim at the middle and it is ${pct(c.p_green)} and ${rate(c)}. `
      : `Aim at this flag and you hit the green ${pct(f.p_green)} of the time. Aim at the middle and it is ${pct(c.p_green)}. `) +
      (c.expected < f.expected ? `The middle takes ${strokes(c.expected)} strokes and the flag ${strokes(f.expected)}. Your good shots leave longer putts from the middle, and the misses it saves pay for them.`
        : `The flag takes ${strokes(f.expected)} strokes and the middle ${strokes(c.expected)}. The shorter putts are worth more than the extra misses.`);
  }

  /** The reader's shot spread: three tiles, then what they mean. */
  function pattern() {
    const from3 = [[len(side, 1), "side to side", S.own ? "your own number" : `${spread.radial_basis === "derived" ? "from published rates" : "an estimate"}`],
      [len(deep, 1), "short to long", S.own ? "your own number" : "an estimate"],
      S.own ? ["None", "mishits", "with your own numbers"] : [share(spread.p_mishit), "mishits", "an estimate"]];
    const box = (q) => `${len(2 * RING(q) * side)} wide and ${len(2 * RING(q) * deep)} deep`;
    const b = M.broadieLateral(S.h, S.d);
    return `<ul class="facts">${from3.map(fact).join("")}</ul>` +
      (S.own ? `<p>Your numbers replace our estimates of ${len(spread.sigma_lateral_yd, 1)} side to side and ${len(spread.sigma_depth_yd, 1)} short to long. They have no mishits in them.</p><p><b>Your best aim with these numbers</b></p><ul class="facts">${[...(toss ? [["Toss-up", middleToo ? "flag or middle" : "aim at the flag", "an estimate"]] : parts(best.aim).map(([v, way]) => [`${v} ${unit}`, `${way} of the flag`.replace("long of", "past"), "an estimate"])), [best.gain < 0.005 ? "0" : strokes(best.gain), "strokes saved", "an estimate"]].map(fact).join("")}</ul>` : "") +
      `<p>The first two are one standard deviation. About 68 of 100 ${S.own ? "" : "solid "}shots land in an oval ${box(0.68)}, and 95 of 100 in one ${box(0.95)}.${S.own ? "" : ` Mishits come up about ${len(spread.mishit_short_yd)} short.`}</p>` +
      `<p><b>A second reading, from tee shots.</b> Golfers who shoot ${b.score_range.replace("-", " to ")} spread their drives ${b.sigma_deg.toFixed(1)} degrees side to side, by Mark Broadie's count (<a href="#s1">S1</a>, group ${b.band}). At ${len(S.d)} that is ${len(b.lateral_yd, 1)}, or ${(b.lateral_yd / spread.sigma_lateral_yd).toFixed(1)} times our number. He measured drives, so we never use it in the answer.</p>`;
  }

  /** What pictures/aim.js draws. */
  function picture({ shade = false } = {}) {
    const [bx, by] = M.searchBox(hole);
    const short = S.own ? 0 : spread.mishit_short_yd;
    const far = 120; // past every edge of the picture
    const shapes = [];
    const box = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    shapes.push({ kind: "green", oval: [0, 0, hole.width_yd, hole.depth_yd] });
    // Water last: a ball in both counts as wet.
    for (const kind of ["bunker", "water"]) for (const z of hole.hazards.filter((q) => q.kind === kind)) {
      const across = z.side === "left" || z.side === "right";
      const lo = (across ? hole.width_yd : hole.depth_yd) / 2 + z.gap_yd, hi = lo + z.width_yd;
      const [a, b] = z.side === "right" || z.side === "long" ? [lo, hi] : [-hi, -lo];
      const half = z.length_yd === null ? far : z.length_yd / 2;
      shapes.push({ kind: kind === "water" ? "water" : "sand", points: across ? box(a, b, -half, half) : box(-half, half, a, b), round: z.length_yd === null ? 0 : 4, label: kind === "water" ? "Water" : "Bunker" });
    }
    const shots = shotPattern(SHOTS, { side, deep, mishit: { share: S.own ? 0 : spread.p_mishit, short } })
      .map(([x, y]) => [x + aim[0], y + aim[1]]).map(([x, y]) => [x, y, ["water", "bunker"].includes(M.regionAt(hole, x, y))]);
      return {
      alt: `A green from above, ${len(hole.width_yd)} wide and ${len(hole.depth_yd)} deep, with ${hole.hazards.length ? hole.hazards.map((z) => `${z.kind} ${z.side}`).join(" and ") : "no hazards"}. The best aim is ${spoken(best.aim)}.${own ? ` Your aim is ${spoken(aim)}.` : ""} ${SHOTS} dots show where shots from ${golfer(S.h)} land.`,
      view: { left: bx + 1, right: bx + 1, back: by + 1, front: Math.max(by + 1, Math.min(by + 20, short + 9)) },
      limits: { x: [-bx, bx], y: [-by, by] },
      shapes, pin: hole.pin, shots, aim, best: own ? best.aim : null,
      tags: { aim: own ? { label: "Your aim" } : { label: "Best aim" }, best: { label: "Best aim" } },
      handle: `${own ? "Your aim" : "The best aim"}, ${spoken(aim)}`,
      shade: shade ? best.coarse : null,
      scale: { yards: S.metric ? 10 / D.yd_to_m : 10, label: `10 ${unit}` }, foot: "Toward you",
    };
  }
  const legend = () => `Drag the red target or tap a new spot. The dots are ${SHOTS} shots like yours from there${hole.hazards.length ? ", dark when they find trouble" : ""}.`;

  return { answer, why, compare, waterCost, middle, pattern, picture, legend, setting, from, L, unit, spread, own, atFlag, atMiddle };
}
