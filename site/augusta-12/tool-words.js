/*
 * What the aim tool for Augusta's 12th says, as text and HTML, and what its picture shows. No page access,
 * so scripts/seo/prerender.mjs writes the same words into tool.html that tool.js puts on screen.
 */

import { shotPattern } from "../assets/js/pictures/aim.js";
import { PINS, nearestTier } from "./tool-model.js";

export const PIN_NAME = { left: "left", center: "center", sunday: "Sunday" };
const TOP = 20; // the last handicap the tables cover
const SHOTS = 100;
const golfer = (h) => (h === 0 ? "a scratch golfer" : `a ${h} handicap`);
const pct = (p) => `${Math.round(p * 100)}%`;
const strokes = (v) => (v < 0.005 ? "0" : v.toFixed(2));
const fact = ([n, a, b]) => `<li><b>${n}</b><span>${a} <br>${b}</span></li>`;

/** How far an aim sits from a flag: [[6, "left"], [10, "short"]], empty at the flag. */
export function parts([x, y], pin) {
  const [dx, dy] = [x - pin.x, y - pin.y];
  return [[Math.round(Math.abs(dx)), dx < 0 ? "left" : "right"], [Math.round(Math.abs(dy)), dy > 0 ? "long" : "short"]].filter(([v]) => v >= 1);
}
const from = (at, pin) => parts(at, pin).map(([v, way]) => `${v} ${way}`).join(", ") || "at the flag";
const brief = (at, pin) => from(at, pin).replace(", ", "<br>");
const spoken = (at, pin) => { const p = parts(at, pin); return p.length ? `${p.map(([v, way]) => `${v} ${v === 1 ? "yard" : "yards"} ${way}`).join(" and ")} of the flag` : "at the flag"; };

/** S = { h, pin, wind, aim }, with aim [x, y] in yards or null for the best aim. hole is createHole() from tool-model.js. */
export function words({ S, hole, grids, geometry }) {
  const tier = nearestTier(S.h, grids);
  const pin = grids.pins[S.pin];
  const best = hole.best(tier, S.pin, S.wind);
  const aim = S.aim ?? best.at;
  const own = Boolean(S.aim) && Math.hypot(aim[0] - best.at[0], aim[1] - best.at[1]) >= 0.05;
  const atFlag = Math.hypot(aim[0] - pin.x, aim[1] - pin.y) < 0.05;
  const got = hole.look(tier, S.pin, S.wind, aim);
  const flagName = `the ${PIN_NAME[S.pin]} flag`;

  function answer() {
    const off = parts(best.at, pin);
    const mine = '<p class="est">Our estimate from Arccos and Shot Scope data.</p>';
    const top = best.toss
      ? `<h2>It's a toss-up</h2><div class="tile is-red is-words">The flag</div><p class="unit">Go at ${flagName}. It scores about the same as our best aim.</p>${mine}`
      : `<h2>Aim ${off.map(([, way]) => way).join(" and ")}</h2><div class="pair">${off.map(([v, way], i) => `<div><div class="tile is-red">${v}</div><p>${v === 1 ? "yard" : "yards"} ${{ long: "past", short: "short of" }[way] ?? `${way} of`} ${i ? "it" : "the flag"}</p></div>`).join("")}</div>${mine}`;
    return top + `<p class="on-card">For ${golfer(tier)}${S.wind ? " in wind" : ""}</p><p class="at${own ? "" : " is-best"}">${own ? `Your aim: ${atFlag ? "the flag" : parts(aim, pin).map(([v, way]) => `${v} yd ${way}`).join(", ")}` : "At the best aim"}</p><ul class="facts">` + [
      own ? [strokes(Math.max(0, got.score - best.score)), "strokes lost", "vs best aim"] : [strokes(best.saved), "strokes saved", "vs the flag"],
      [pct(got.green), "hit", "the green"], [pct(got.water), "find", "the creek"],
    ].map(fact).join("") + "</ul>";
  }

  /** A sentence when the reader's handicap is not one we have. */
  function noData() {
    if (S.h > TOP) return `We have no numbers for a ${S.h} handicap here. This is a ${TOP}.`;
    return S.h === tier ? "" : `This is ${golfer(tier)}, the closest we have to ${S.h}.`;
  }

  function why() {
    const reason = {
      left: "The creek runs close in front of this flag. The best aim sits deeper and nearer the middle, and the flag costs you little.",
      center: "This flag sits in the middle of the green, so there is no safer side to bail out to.",
      sunday: "This flag sits back right, where the creek cuts in and the carry is longest. Aim at the middle of the green and leave yourself a putt.",
    }[S.pin];
    return `<p>${reason}${S.wind ? ` The wind costs you ${grids.wind.carry_penalty_yd.toFixed(0)} yards here, so aim with more club than the number says.` : ""}</p>` +
      (S.wind ? "<p class=\"source\">No one has published how wind changes this shot, so we estimate it.</p>" : "");
  }
  const setting = () => `${tier === 0 ? "Scratch" : `${tier} handicap`}, ${PIN_NAME[S.pin]} flag, ${S.wind ? "windy" : "calm"}. Every number is an estimate.`;

  function compare() {
    const spare = own && !atFlag;
    const flag = hole.look(tier, S.pin, S.wind, [pin.x, pin.y]);
    const cols = [...(spare ? [["Yours", brief(aim, pin), got]] : []), ["Best", brief(best.at, pin), { ...hole.look(tier, S.pin, S.wind, best.at), score: best.score }], ["Flag", own && atFlag ? "your aim" : "", flag]];
    const rows = [["Expected score", (e) => e.score.toFixed(2)], ["Strokes lost", (e) => Math.max(0, e.score - best.score).toFixed(2)], ["Hit the green", (e) => pct(e.green)], ["Find the creek", (e) => pct(e.water)], ["Land short of the creek", (e) => pct(e.short)]];
    return `<thead><tr><th scope="col">Estimates</th>${cols.map(([name, note]) => `<th scope="col">${name}${note ? `<small>${note}</small>` : ""}</th>`).join("")}</tr></thead>\n` +
      `<tbody>${rows.map(([name, f], i) => `<tr${i ? "" : ' class="is-on"'}><th scope="row">${name}</th>${cols.map(([, , e]) => `<td>${f(e)}</td>`).join("")}</tr>`).join("\n")}</tbody>`;
  }

  /** The best aim at each flag, calm and windy. */
  function flags() {
    const rows = [false, true].flatMap((wind) => PINS.map((key) => {
      const b = hole.best(tier, key, wind);
      const name = PIN_NAME[key];
      return `<tr${key === S.pin && wind === S.wind ? ' class="is-on"' : ""}><th scope="row">${name[0].toUpperCase() + name.slice(1)} <small>${wind ? "wind" : "calm"}</small></th><td>${from(b.at, grids.pins[key])}</td><td>${b.toss ? "Toss-up" : b.saved.toFixed(2)}</td><td>${pct(hole.look(tier, key, wind, b.at).water)}</td></tr>`;
    }));
    return `<thead><tr><th scope="col">Flag</th><th scope="col">Best aim, yd</th><th scope="col">Strokes saved</th><th scope="col">In the creek</th></tr></thead>\n<tbody>${rows.join("\n")}</tbody>`;
  }

  /** What pictures/aim.js draws. The shapes are the model's own. */
  function picture() {
    const spread = hole.spread(tier, S.wind);
    const far = 240; // past every edge of the picture
    // The real banks bend, so the drawn edges do too, by less than a yard.
    const bend = (line) => (x) => line(x) + 0.8 * Math.sin(x / 4.3) * Math.min(1, Math.abs(x - 2) / 14);
    const wavy = (lo, hi) => { const xs = Array.from({ length: far + 1 }, (_, i) => -far + i * 2); return [...xs.map((x) => [x, bend(lo)(x)]), ...xs.reverse().map((x) => [x, bend(hi)(x)])]; };
    const strip = (lo, hi) => [[-far, lo(-far)], [far, lo(far)], [far, hi(far)], [-far, hi(-far)]];
    const shots = shotPattern(SHOTS, spread).map(([x, y]) => [x + aim[0], y + aim[1] - spread.down]).map(([x, y]) => [x, y, ["water", "sand", "azaleas"].includes(hole.region(x, y))]);
    const sand = (name) => geometry.bunkers.filter((b) => (b.name === "front") === name).map((b) => ({ kind: "sand", points: b.polygon, round: 2.4 }));
    return {
      alt: `The 12th green at Augusta National from above. A mown bank falls from the green to Rae's Creek, which runs on a slant in front, with a bunker short, two bunkers long and azaleas behind. The best aim at ${flagName} is ${spoken(best.at, pin)}.${own ? ` Your aim is ${spoken(aim, pin)}.` : ""} ${SHOTS} dots show where shots from ${golfer(tier)} land.`,
      view: { left: 31, right: 31, back: 200, front: -115 },
      limits: hole.limits(S.pin),
      shapes: [
        { kind: "fairway", points: strip(() => -400, hole.creek) },
        { kind: "trees", points: strip((x) => hole.ledge(x), () => 400), label: "Azaleas", labelAt: [-24, 187] },
        { kind: "flowers", points: [[-far, hole.ledge(-far)], [far, hole.ledge(far)]] },
        { kind: "bank", points: strip(hole.bank, hole.front), fall: 45 },
        { kind: "water", points: wavy(hole.creek, hole.bank), label: "Rae's Creek", labelAt: [23, 156.5], turn: -45 },
        { kind: "bridge", points: [[-17.4, 120.7], [-15.9, 122.2], [-9.4, 115.7], [-10.9, 114.2]], round: 0 },
        { kind: "green", points: geometry.green, round: 9 },
        ...sand(true), ...sand(false),
      ],
      pin: [pin.x, pin.y], pins: PINS.filter((k) => k !== S.pin).map((k) => [grids.pins[k].x, grids.pins[k].y]),
      shots, aim, best: own ? best.at : null,
      tags: { aim: own ? { label: "Your aim" } : { label: "Best aim" }, best: { label: "Best aim" } },
      handle: `${own ? "Your aim" : "The best aim"}, ${spoken(aim, pin)}`,
      scale: { yards: 10, label: "10 yd" }, foot: "Tee",
    };
  }
  const legend = () => `Drag the red target or tap a new spot. The dots are ${SHOTS} shots from there${S.wind ? ", after the wind" : ""}, dark in the creek, the sand or the azaleas. The strip between the green and the creek is a bank that rolls balls into the water.`;

  return { tier, best, aim, own, atFlag, got, answer, noData, why, compare, flags, picture, legend, setting };
}

/** What we assumed, from the list the analysis exports. */
export function assumed(grids) {
  const say = {
    anisotropy_ratio: ["Longer than wide", (m) => `Misses run ${m.value} times longer than they are wide. We tested ${m.range[0]} to ${m.range[1]}. No source measures it for irons.`],
    front_third_depth_yd: ["The green", (m) => `The middle flag sits ${m.value} yards behind the front edge. We tested ${m.range[0]} to ${m.range[1]}. The yardage, the bunker count and the slant come from published accounts. The width, the depth and where the trouble sits side to side are estimates.`],
    wind_carry_penalty_yd: ["Wind, distance", (m) => `It takes ${m.value} yards off the carry. We tested ${m.range[0]} to ${m.range[1]}. We found stories about this wind and no measurements.`],
    wind_dispersion_inflation: ["Wind, spread", (m) => `It makes your misses ${m.value} times wider. We tested ${m.range[0]} to ${m.range[1]}.`],
    up_and_down_pct_by_tier: ["Up and downs", (m) => `${Object.entries(m.value).map(([h, p]) => `${Math.round(p * 100)}% for ${h === "0" ? "scratch" : `a ${h}`}`).join(", ")}. These come from search summaries of pages we could not open, so treat them as weak. We tested 0.8 to 1.2 times each.`],
  };
  return grids.modeled.map((m) => { const [name, text] = say[m.name] ?? [m.name.replace(/_/g, " "), () => `${m.value}. ${m.status}.`]; return `<li><b>${name}.</b> ${text(m)}</li>`; }).join("\n");
}
