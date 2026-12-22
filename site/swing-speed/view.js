/*
 * Tool 021: every text the page prints from the model, with no DOM. app.js renders it; tests/parity.mjs checks it
 * against analysis/021-swing-speed/results/published.json, which export.py writes with page_view(), the same logic
 * in Python. Change one, change both.
 */

import { answer, ballRange, smashText, LADDER, TOUR_FROM_MPH } from "./speed.js";

const GROUP = (key) => (key.startsWith("men") ? "men" : key.startsWith("women") ? "women" : "tour");
const GROUP_TEXT = Object.freeze({ men: "Men", women: "Women", tour: "Tour", you: "You" });
const strokesWord = (s) => `${s} ${s === "1.0" ? "stroke" : "strokes"}`;
const signed = (n) => `+${n}`;

export function pageView(st) {
  const a = answer(st.speed, st.gain, st.smash, st.kind, st.units);
  const u = st.units;
  const sm = smashText(st.smash);
  const [blo, bhi] = ballRange(st.smash);
  const after = `With +${st.gain} mph`;
  const ladder = LADDER.map(([key, label, club, ball, src]) => ({ key, label, club, ball, src, group: GROUP(key), group_text: GROUP_TEXT[GROUP(key)] }));
  const you = [
    { key: "you-now", label: "You now", club: a.club_now, ball: a.ball_now, src: "", group: "you", group_text: "You" },
    { key: "you-after", label: `You, +${st.gain} mph`, club: a.club_after, ball: a.ball_after, src: "", group: "you", group_text: "You" },
  ];
  // fastest first; the reader's row sits above a group row of the same club speed
  const rows = [...you, ...ladder].sort((x, y) => y.club - x.club || (x.group === "you" ? -1 : 0) - (y.group === "you" ? -1 : 0));
  return {
    kind: st.kind,
    units: u,
    unit_word: u === "m" ? "metres" : "yards",
    speed_text: `${st.speed} mph`,
    speed_label: st.kind === "ball" ? "Ball speed now" : "Club speed now",
    gain: st.gain,
    gain_text: `+${st.gain} mph`,
    smash_text: sm,
    convert: st.kind === "ball" ? `${a.club_now} mph club speed at smash ${sm}` : "",
    ball_range: `At smash ${sm}, type a ball speed from ${blo} to ${bhi} mph (club speed 75 to 125 mph).`,
    headline: a.headline,
    head_gain: `+${st.gain} mph`,
    head_dist: `${a.total_gain} ${u}`,
    head_strokes: strokesWord(a.strokes_round),
    tour_line: a.strokes_round_tour === null ? "" : `Tour value of the same ${a.total_gain} ${u}: about ${strokesWord(a.strokes_round_tour)} a round`,
    tour_note: a.club_now >= TOUR_FROM_MPH ? "" : `The Tour line shows from ${TOUR_FROM_MPH} mph.`,
    strip: {
      after_label: after,
      ball_head: `Ball mph at ${sm}`,
      carry_head: `Carry ${u}`,
      total_head: `Total ${u}`,
      now: [a.club_now, a.ball_now, a.carry_now, a.total_now].map(String),
      after: [a.club_after, a.ball_after, a.carry_after, a.total_after].map(String),
      gain: [a.club_after - a.club_now, a.ball_after - a.ball_now, a.carry_gain, a.total_gain].map(signed),
    },
    per_mph: `${a.per_mph_total} ${u} total and ${a.per_mph_carry} ${u} carry per mph`,
    thumb_own: `${a.per_mph_total} ${u} total, ${a.per_mph_carry} ${u} carry`,
    thumb_span: `per mph of club speed from ${a.club_now} to ${a.club_after} mph`,
    // Metres: strokes still come from the printed gain in yards (CONTRACT.md decision 11), so the metres note names the
    // metres gain and the rate, not a product that rounding could leave 0.1 off.
    strokes_math: u === "m"
      ? `the ${a.total_gain} m gained are worth about ${strokesWord(a.strokes_round)} a round, at 0.098 strokes per yard, or 0.107 per metre`
      : `${a.total_gain_yd} yd x 0.098 strokes per yard a round = ${a.strokes_round}`,
    ladder: rows,
  };
}
