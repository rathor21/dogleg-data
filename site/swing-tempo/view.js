/*
 * Tool 019: every text the page prints, with no DOM. app.js renders it; tests/parity.mjs checks it against
 * analysis/019-swing-tempo/results/published.json, which export.py writes from the same logic in Python (page_view).
 * Change one, change both. `ref` is data/reference.json (export.py, the rows of results/points.csv and ratios.csv).
 */

import { PRESET_KEYS, DEFAULT_PRESET, presetFrames, presetTimes, ratio, timeText, ratioText, countText, beat, fixed, framesToS } from "./tempo.js";

export const PRESET_INFO = Object.freeze({
  "18-6": Object.freeze({ chip: "18/6", label: "18/6 frames at 30 fps", src: "S6" }),
  "21-7": Object.freeze({ chip: "21/7", label: "21/7 frames at 30 fps", src: "S5" }),
  "24-8": Object.freeze({ chip: "24/8", label: "24/8 frames at 30 fps", src: "S5" }),
  "27-9": Object.freeze({ chip: "27/9", label: "27/9 frames at 30 fps", src: "S5" }),
  "30-10": Object.freeze({ chip: "30/10", label: "30/10 frames at 30 fps", src: "S5" }),
  sam: Object.freeze({ chip: "Tour mean", label: "SAM PuttLab tour mean, n=99", src: "S15" }),
});

const KIND_TEXT = { one_golfer: "one golfer", group_mean: "group mean", tour_figure: "tour database" };

/** "3 beats" for a ratio that prints as a whole number at one decimal, else "3.1 beats". */
function beatsText(r) {
  const t = fixed(r, 1).replace(/\.0$/, "");
  return `${t} ${t === "1" ? "beat" : "beats"}`;
}

/** The kind line under a point's name: "one golfer", "group mean, n=10", "tour database, n not stated". */
export function kindText(p) {
  const k = KIND_TEXT[p.kind];
  if (p.kind === "one_golfer") return k;
  return p.n === null ? `${k}, n not stated` : `${k}, n=${p.n}`;
}

function pointTimes(p) {
  const d = p.down_s === null ? `${fixed(p.down_lo_s, 2)} to ${timeText(p.down_hi_s)}` : timeText(p.down_s);
  return `${timeText(p.back_s)} + ${d}`;
}
const midDown = (p) => (p.down_s === null ? (p.down_lo_s + p.down_hi_s) / 2 : p.down_s);

export function pageView(st, ref) {
  const b = st.back_s, d = st.down_s;
  const r = ratio(b, d);
  const bt = beat(d);
  const info = st.preset === null ? null : PRESET_INFO[st.preset];
  const [db, dd] = presetTimes(DEFAULT_PRESET.full);
  const period = b + d + st.pause_s;

  // Where this sits: every point and the reader's times, by backswing time (the reader first on a tie).
  const points = ref.points.map((p) => ({
    id: p.id, label: p.label, kind: p.kind, kind_text: kindText(p), src: p.source, back_s: p.back_s, down_s: p.down_s,
    down_lo_s: p.down_lo_s, down_hi_s: p.down_hi_s, ratio: p.ratio, times: pointTimes(p), ratio_text: fixed(p.ratio, 1), mine: false,
  }));
  const you = {
    id: "you", label: info === null ? "Your times" : `Your count, ${info.chip}`, kind: "you", kind_text: info === null ? "typed in" : `${info.label}`,
    src: info === null ? "" : info.src, back_s: b, down_s: d, down_lo_s: null, down_hi_s: null, ratio: r,
    times: `${timeText(b)} + ${timeText(d)}`, ratio_text: fixed(r, 1), mine: true,
  };
  const rows = [...points];
  const at = rows.findIndex((p) => p.back_s >= b);
  rows.splice(at < 0 ? rows.length : at, 0, you);
  let near = null, best = Infinity;
  for (const p of ref.points) {
    const db2 = p.back_s - b, dd2 = midDown(p) - d;
    const dist = db2 * db2 + dd2 * dd2;
    if (dist < best) {
      best = dist;
      near = p;
    }
  }
  const nearDown = near.down_s === null ? `${fixed(near.down_lo_s, 2)} to ${timeText(near.down_hi_s)}` : timeText(near.down_s);

  const s10 = Object.fromEntries(ref.points.filter((p) => p.source === "S10").map((p) => [p.id, p]));
  return {
    lead: `Tour players swing near 3 to 1: about ${timeText(db)} back and ${timeText(dd)} down (S1, S5). The ratio matters less than repeating it.`,
    count: countText(b, d),
    back_text: timeText(b),
    down_text: timeText(d),
    ratio_text: ratioText(b, d),
    preset_label: info === null ? "Your times" : info.label,
    preset_src: info === null ? "" : info.src,
    marks: [["Takeaway", "0"], ["Top", timeText(b)], ["Impact", timeText(b + d)]],
    period_line: `Then a ${st.pause_s} s pause. The count repeats every ${timeText(period)}.`,
    beat_line: `${timeText(bt.beat_s)} a beat, ${bt.bpm_text}`,
    beats_line: `Backswing ${beatsText(r)}, downswing 1 beat`,
    back_field: fixed(b, 2),
    down_field: fixed(d, 2),
    pause_field: `${st.pause_s} s`,
    rows,
    where_line: `Closest measured times: ${near.label}, ${kindText(near)} (${near.source}), ${timeText(near.back_s)} back and ${nearDown} down.`,
    ratios: ref.ratios.map((x) => ({
      label: x.label, src: x.source, verified: x.verified,
      value: x.ratio === null ? `${fixed(x.lo, 1)} to ${fixed(x.hi, 1)}` : fixed(x.ratio, 1),
      range: x.ratio !== null && x.lo !== null ? `range ${fixed(x.lo, 1)} to ${fixed(x.hi, 1)}` : "",
    })),
    coach: [
      ["Measure on video", `Film the swing at 30 or 60 frames a second. Count the frames from takeaway to the top and from the top to impact, then divide by the frame rate: 24 frames at 30 fps is ${timeText(framesToS(24, 30))}, and 48 frames at 60 fps is the same ${timeText(framesToS(48, 60))}.`],
      ["Time it three times", "Measure three swings, not one. The spread from swing to swing tells you as much as the average (S10, S11)."],
      ["Backswing time first", `Work on the backswing time and its consistency before the ratio. The scratch group took ${timeText(s10["s10-skilled"].back_s)} back and the 20 handicap group ${timeText(s10["s10-unskilled"].back_s)}; the groups differed in backswing time, and the study tested no ratio (S10). Elite junior girls repeated their backswing to within 0.04 s (S11).`],
      ["Then pick a count", "Type the student's times at the top, play their count, then play a tour count beside it. Keep the one they can repeat."],
    ],
    chips: PRESET_KEYS[st.mode].map((k) => ({ key: k, chip: PRESET_INFO[k].chip, frames: presetFrames(k), on: k === st.preset })),
  };
}
