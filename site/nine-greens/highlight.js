// Which putt of a round makes the clip, rolled again from what the browser kept of it, and the words on it. No page access.
import { FT, dotSpeed, gameRules, roll } from "./greens.js";
import { unpack } from "./theirs.js";
import { away, sign } from "./view.js";

/** The first putt of hole k as it was hit, or null when the browser kept none or it does not end the way the card says. */
function again({ mode, nine, holes, rules }, k) {
  const hole = nine.holes[k], kept = holes[k], { ball, hole: cup } = hole.putts[mode === "major" ? "major" : "regular"], hand = unpack(kept.p, ball, cup);
  if (!hand || kept.ft !== nine.lengths[k]) return null; // the famous 9th did not load, so another green stands in its place
  const v = dotSpeed(hand.m / FT, rules.stimp), r = roll(hole, ball, [v * Math.cos(hand.a), v * Math.sin(hand.a)], cup, rules.stimp, rules.cup);
  if (r.holed !== kept.holed) return null;
  return { k, hole, ball, cup, rules, path: r.path.map((p) => [p[1], p[2]]), holed: r.holed, end: r.end, ft: kept.ft, left: Math.hypot(r.end[0] - cup[0], r.end[1] - cup[1]) };
}

/** The longest putt a player holed from where the hole began, or the one that stopped nearest the cup when none went in. Null without either. `rules` is the row the round was played by. */
export function highlight({ mode, nine, holes, rules }) {
  const from = holes.map((h, k) => ({ k, holed: h.holed, ft: h.ft, left: Math.hypot(h.x, h.y) }));
  from.sort((a, b) => b.holed - a.holed || (a.holed ? b.ft - a.ft : a.left - b.left));
  for (const { k } of from) {
    const putt = again({ mode, nine, holes, rules: gameRules(rules, mode) }, k);
    if (putt) return { ...putt, major: mode === "major" };
  }
  return null;
}

const a = (ft) => (ft === 8 || ft === 11 || ft === 18 || (ft >= 80 && ft < 90) ? "an" : "a");

/** What the clip says: `before` while the ball is on its way, so the end stays open, and `after`. `day` is in words. */
export function clipWords({ k, hole, holed, ft, left }, { mode, day }) {
  const whose = hole.famous ? `${hole.famous.player}’s ${ft}-footer` : `${a(ft)} ${ft}-footer`;
  return {
    before: hole.famous ? whose : `${ft} feet to the hole`,
    after: holed ? `I holed ${whose}` : `I left it ${away(left)} away`,
    where: `${sign({ mode, k, hole }).course}, ${day}`,
  };
}
