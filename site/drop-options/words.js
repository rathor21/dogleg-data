/*
 * What the drop page says, as text and HTML. Inputs in, words out, no page access, so
 * scripts/seo/prerender.mjs writes the same words into index.html that app.js puts on screen.
 * relief.js is the model. view.js holds the rule sentences and number texts tests/parity.mjs pins.
 */

import { LIE_TEXT, distText, pageView } from "./view.js";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const golfer = (b) => (b === "tour" ? "a tour pro" : b === 0 ? "a scratch golfer" : `${[8, 11, 18].includes(b) ? "an" : "a"} ${b}\u00a0handicap`);
const FROM = { tee: "the tee", fairway: "the fairway", rough: "the rough", sand: "the sand", recovery: "the trees" };
const NB = "\u00a0"; // keeps a number and its unit on one line
const penalty = (p) => `${p} penalty ${p === 1 ? "stroke" : "strokes"}`;
const lower = (name) => (/^E-5/.test(name) ? name : name[0].toLowerCase() + name.slice(1));

export const LIE_NAMES = { ...LIE_TEXT, recovery: "Recovery, in trees" };
export const DISTANCE_NAME = { red: "Crossed the edge at", yellow: "Crossed the edge at", unplayable: "Ball to the hole", bunker: "Ball to the hole", lost: "Lost or out at" };
const MARK = { red: "Crossed at", yellow: "Crossed at", unplayable: "Ball at", bunker: "Ball at", lost: "Lost or out at" };
const TAG_NAME = { lateral_in: "Lateral drop", line_in: "Back-on-the-line", line_out: "Back-on-the-line, outside" }; // the picture shows the bunker

/** Everything the page says for one state from stateFromUrl(). */
export function words(st) {
  const v = pageView(st);
  const [best, next] = v.rows;
  const tour = st.baseline === "tour";
  const who = golfer(st.baseline);
  const gap = /^(\d+\.\d+) better than (.+)$/.exec(v.gap);
  const spot = (r) => `${r.dist_text}, ${r.lie_text.toLowerCase()}`;
  const yd = (r) => st.spots[r.id][0];

  // Why the best option wins, from the spots the reader set.
  function why() {
    if (!next) return st.situation === "lost" ? "This is your one option, unless your Committee adopted Local Rule E-5." : "";
    if (next.tied) return "Both drops cost the same, so pick the lie you like.";
    if (best.penalty < next.penalty) return "The next option costs an extra penalty stroke.";
    if (best.penalty > next.penalty) return "The better spot is worth the extra penalty stroke here.";
    if (Number(gap[1]) < 0.1) return "That is close, so pick the lie you like.";
    if (yd(best) > yd(next)) return `A longer shot from ${FROM[best.lie]} beats a shorter one from ${FROM[next.lie]}.`;
    if (yd(best) < yd(next)) return "You are closer to the hole for the same penalty.";
    return "The better lie wins from the same distance.";
  }

  function answer() {
    const facts = [];
    if (next) facts.push(next.tied ? ["Tied", `with ${lower(next.name)}`] : [gap[1], `better than ${gap[2]}`]);
    facts.push([best.penalty, `penalty ${best.penalty === 1 ? "stroke" : "strokes"}`], [best.strokes_text, "strokes from the drop"]);
    const rule = v.rules.find((r) => r.id === best.id);
    return `<h2>${esc(best.name)}</h2><p class="spot">${best.id === "sd" ? "Go back to" : "Drop"} ${esc(best.dist_text.replace(" ", NB))} out, ${best.lie === "recovery" ? "in" : best.lie === "tee" ? "on" : "in"} ${FROM[best.lie]}</p>` +
      `<div class="tile is-red">${best.total_text}</div><p class="unit">strokes to hole out, penalty included. ${tour ? "The PGA Tour average." : `An estimate for ${who}.`}</p>` +
      `<ul class="facts is-three">${facts.map(([n, l]) => `<li><b>${n}</b>${esc(l).replace("E-5", '<span class="nw">E-5</span>')}</li>`).join("")}</ul>` +
      `<p class="source">${tour ? "From PGA Tour shots, 2003 to 2010." : "From PGA Tour shots, scaled to your handicap."} The Rules decide where you may drop.</p>` +
      `<p>${why()}</p><p><b>Rule ${esc(rule.rule)}.</b> ${esc(rule.text)}</p>`;
  }

  // The hole from above. Tags carry the name, the distance, the lie and what each drop costs.
  function picture() {
    const at = { sd: "last", lateral: "side", lateral_in: "side" };
    return {
      alt: `The hole from above, a sketch. ${MARK[st.situation]} ${v.ref_text} from the hole. ${v.rows.map((r) => `${r.name}: ${spot(r)}, ${r.total_text} strokes with the penalty`).join(". ")}.${next && !next.tied ? ` ${best.name} is best.` : ""}`,
      scene: st.situation,
      mark: `${MARK[st.situation]} ${v.ref_text.replace(" ", NB)}`,
      options: v.rows.map((r) => ({
        at: at[r.id] ?? "line", back: Math.max(0, yd(r) - st.ref) / st.ref, lie: r.lie, best: r.best && !r.tied,
        value: r.best && !r.tied ? "Drop here" : r.total_text, name: TAG_NAME[r.id] ?? r.name, spot: spot(r),
      })),
    };
  }

  const table = () => `<thead><tr><th scope="col">Option</th><th scope="col">Penalty</th><th scope="col">Strokes</th><th scope="col">Total</th></tr></thead>\n<tbody>${v.rows.map((r) =>
    `<tr${r.best ? ' class="is-on"' : ""}><th scope="row">${esc(r.name)}<small>Rule ${esc(r.rule)}</small><small>${esc(spot(r))}</small></th><td>${r.penalty}</td><td>${r.strokes_text}</td><td>${r.total_text}${r.tied ? "<small>tied</small>" : ""}</td></tr>`).join("\n")}</tbody>`;

  const rules = () => v.rules.map((r) => `<li><h3>${esc(r.name)}</h3><p class="rule-no">Rule ${esc(r.rule)}, ${penalty(r.penalty_text.startsWith("1") ? 1 : 2)} (<a href="#${r.src.toLowerCase()}">${r.src}</a>)</p><p>${esc(r.text)}</p></li>`).join("\n");

  const place = v.chips.find((c) => c.on).label;
  const short = v.rows.some((r) => r.note);
  return {
    v, answer, picture, table, rules, place,
    options: `${place}, ${v.ref_text} to the hole. ${tour ? "Every number is for a tour pro, from PGA Tour shots." : `Every number is an estimate for ${who}.`}${next?.tied ? ` ${best.name} and ${lower(next.name)} are tied.` : ""}`,
    optionsNote: `The total is the penalty plus the strokes it takes to hole out from the drop.${short ? " Under 100 yards we have no tee numbers, so the tee uses the fairway." : ""}`,
    areas: `${place}. Drawn in club-lengths. The hole is not to scale.`,
    diagram: { alt: `Relief areas for ${place.toLowerCase()}, drawn in club-lengths. ${v.rows.map((r) => `${r.name}: ${v.diagram.sizes[r.id]}`).join(". ")}.`, scene: st.situation, ref: v.diagram.ref, best: best.id, ids: v.rows.map((r) => r.id), hole: `Hole ${v.ref_text} this way`, last: v.diagram.sd, lastTee: st.spots.sd[1] === "tee" },
    dist: (yards) => distText(yards, st.units),
  };
}
