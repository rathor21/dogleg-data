/*
 * Tool 020: every text the page prints from the model, with no DOM. app.js renders it; tests/parity.mjs checks it
 * against analysis/020-drop-options/results/published.json, which export.py writes with page_view(), the same logic
 * in Python. Change one, change both.
 */

import { options, rank, headline, ydToM, liesFor } from "./relief.js";

export const CHIPS = Object.freeze({
  red: "Red penalty area", yellow: "Yellow penalty area", unplayable: "Unplayable", bunker: "Unplayable in a bunker",
  lost: "Lost or out of bounds",
});
export const LIE_TEXT = Object.freeze({ tee: "Tee", fairway: "Fairway", rough: "Rough", sand: "Sand", recovery: "Recovery" });
export const REF_LABEL = Object.freeze({
  red: "Where the ball last crossed the edge", yellow: "Where the ball last crossed the edge",
  unplayable: "Where the ball lies", bunker: "Where the ball lies in the bunker", lost: "Where the ball was lost or went out",
});
export const REF_SHORT = Object.freeze({
  red: "Ball crossed the edge", yellow: "Ball crossed the edge", unplayable: "Ball lies here", bunker: "Ball lies here",
  lost: "Lost or out here",
});
// The rule source per option and situation (SOURCES.md S1 to S6).
const SRC = {
  red: { sd: "S1", line: "S2", lateral: "S1" }, yellow: { sd: "S1", line: "S2" },
  unplayable: { sd: "S3", line: "S3", lateral: "S3" }, bunker: { sd: "S4", line_in: "S4", lateral_in: "S4", line_out: "S4" },
  lost: { sd: "S5", e5: "S6" },
};
// One plain sentence per option: what the Rule lets you do (S1 to S6, S9).
const RULE_TEXT = {
  red: {
    sd: "Play again from where you hit the last stroke.",
    line: "Drop on the line from the hole back through where the ball last crossed the edge, with no limit back.",
    lateral: "Drop within 2 club-lengths of where the ball last crossed the edge, not nearer the hole and outside the penalty area.",
  },
  yellow: {
    sd: "Play again from where you hit the last stroke.",
    line: "Drop on the line from the hole back through where the ball last crossed the edge, with no limit back. Yellow stakes give no lateral drop.",
  },
  unplayable: {
    sd: "Play again from where you hit the last stroke.",
    line: "Drop on the line from the hole back through the ball, with no limit back.",
    lateral: "Drop within 2 club-lengths of the ball, not nearer the hole.",
  },
  bunker: {
    sd: "Play again from where you hit the last stroke.",
    line_in: "Drop on the line from the hole back through the ball, inside the bunker.",
    lateral_in: "Drop within 2 club-lengths of the ball, not nearer the hole, inside the bunker.",
    line_out: "Drop on the line from the hole back through the ball, outside the bunker, for 2 penalty strokes in total.",
  },
  lost: {
    sd: "Play again from where you hit the last stroke. A ball is lost when you do not find it in 3 minutes.",
    e5: "Only where the Committee adopted Local Rule E-5: drop in the corridor from where the ball came to rest or went out across to the fairway, not nearer the hole.",
  },
};

export const distText = (yd, units) => (units === "m" ? `${ydToM(yd)} m` : `${yd} yd`);
export const penaltyText = (p) => `${p} ${p === 1 ? "stroke" : "strokes"}`;

function baselineText(b) {
  return b === "tour" ? { label: "Tour", src: "S11" } : { label: `${b} handicap`, src: "MODELED" };
}

/** The relief size the diagram draws for an option, in words (R6). */
export function reliefSize(id, sdLie) {
  if (id === "sd") return sdLie === "tee" ? "the teeing area" : "1 club-length";
  if (id === "lateral" || id === "lateral_in" || id === "e5") return "2 club-lengths";
  return "1 club-length, no limit back";
}

export function pageView(st) {
  const u = st.units;
  const rows = rank(st.situation, st.e5, st.baseline, st.ref, st.spots);
  const h = headline(rows);
  const best = rows[0];
  const bt = baselineText(st.baseline);
  const sd = st.spots.sd;
  const all = options(st.situation, true);
  return {
    situation: st.situation,
    chips: Object.keys(CHIPS).map((k) => ({ key: k, label: CHIPS[k], on: k === st.situation })),
    baseline_label: bt.label,
    baseline_src: bt.src,
    headline: h.headline,
    gap: h.gap,
    head_name: best.name,
    head_math: `${best.penalty} + ${best.strokes_text} = ${best.total_text}`,
    strokes_head: `${bt.label} strokes to hole out`,
    ref_label: REF_LABEL[st.situation],
    ref_text: distText(st.ref, u),
    e5_shown: st.situation === "lost",
    e5_on: st.situation === "lost" && st.e5,
    rows: rows.map((r) => ({
      id: r.id, name: r.name, rule: r.rule, src: SRC[st.situation][r.id], penalty: r.penalty, penalty_text: penaltyText(r.penalty),
      dist_text: distText(r.yd, u), lie: r.lie, lie_text: LIE_TEXT[r.lie], strokes_text: r.strokes_text, total_text: r.total_text,
      tied: r.tied, best: r.id === best.id,
      note: r.tee_fallback ? "Under 100 yd the tee reads the fairway column (S11)." : "",
      lies: liesFor(r),
    })),
    rules: all.map((o) => ({ id: o.id, name: o.name, rule: o.rule, src: SRC[st.situation][o.id], penalty_text: penaltyText(o.penalty), text: RULE_TEXT[st.situation][o.id] })),
    diagram: {
      hole: `Hole ${distText(st.ref, u)} this way, not to scale`,
      ref: REF_SHORT[st.situation],
      sd: sd[1] === "tee" ? ["Stroke and distance: the teeing area,", `${distText(sd[0], u)} from the hole`] : ["Stroke and distance: 1 club-length", `around the last spot, ${distText(sd[0], u)}`],
      best: best.id,
      sizes: Object.fromEntries(all.map((o) => [o.id, reliefSize(o.id, sd[1])])),
    },
  };
}
