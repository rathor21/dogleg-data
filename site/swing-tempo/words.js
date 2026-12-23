/*
 * What the tempo page says, as text and HTML. Inputs in, words out, no page access, so
 * scripts/seo/prerender.mjs writes the same words into index.html that app.js puts on screen.
 * tempo.js is the model. view.js holds the texts tests/parity.mjs pins.
 */

import { beat, fixed } from "./tempo.js";
import { pageView } from "./view.js";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/** "(S10, S11)" becomes links to the sources. */
const cited = (s) => esc(s).replace(/\(((?:[SG]\d+(?:, )?)+)\)/g, (_, ids) => `(${ids.split(", ").map((n) => `<a href="#${n.toLowerCase()}">${n}</a>`).join(", ")})`);
const link = (src) => `(<a href="#${src.toLowerCase()}">${src}</a>)`;

/** The counts in the menu, slowest last. "own" is what the reader typed or slid to. */
export const COUNTS = [
  ["18-6", "18/6, quickest"], ["21-7", "21/7, quick"], ["24-8", "24/8, tour count"], ["27-9", "27/9, slow"], ["30-10", "30/10, slowest"],
  ["sam", "Putting, tour average"], ["own", "My own times"],
];

/** Everything the page says for one state. ref is data/reference.json. */
export function words(st, ref) {
  const v = pageView(st, ref);
  const [b, d] = [st.back_s, st.down_s];
  const beats = st.sound === "beat";

  function source() {
    if (st.preset === null) return "These are your own times. A study of 12 tour pros measured 2.5 to 3.5 to 1.";
    if (st.preset === "sam") return "SAM PuttLab tour mean, n=99: the average putting stroke of 99 PGA Tour players in 2007.";
    return `${v.chips.find((c) => c.on).chip} frames at 30 fps, a count from ${st.preset === "18-6" ? "the Tour Tempo app" : "the book Tour Tempo"}. A study of 12 tour pros also came out near 3 to 1.`;
  }

  const answer = () => `<div class="tile is-red">${v.ratio_text.split(" ")[0]}</div><p class="unit">to 1, ${st.mode === "putt" ? "back to through" : "backswing to downswing"}${st.preset === null ? ". Your times" : ""}</p>`;
  const facts = () => [[fixed(b, 2), "seconds back"], [fixed(d, 2), "seconds down"], beats ? [beat(d).bpm_text.split(" ")[0], "beats a minute"] : [fixed(b + d, 2), "seconds to impact"]]
    .map(([n, l]) => `<li><b>${n}</b>${l}</li>`).join("");

  const picture = () => ({
    alt: `Your swing as lengths of time. Takeaway at 0, top at ${v.back_text}, impact at ${v.marks[2][1]}. The backswing lasts ${fixed(b / d, 1)} times as long as the downswing.`,
    back: b, down: d, marks: v.marks.map(([name, time]) => ({ name, time: time === "0" ? "0 s" : time })),
    labels: st.mode === "putt" ? ["Back", "Through"] : ["Backswing", "Downswing"],
  });

  // Where the reader's times sit among the measured ones: a bar to scale, and the ratio between 1.5 and 4 to 1.
  const tMax = Math.max(1.5, Math.ceil((b + d) * 2) / 2);
  const share = (x) => `${((100 * x) / tMax).toFixed(2)}%`;
  const at = (r) => `${((100 * (Math.min(4, Math.max(1.5, r)) - 1.5)) / 2.5).toFixed(2)}%`;
  const rows = () => v.rows.map((p) => {
    const down = p.down_s === null
      ? `<i class="down" style="width:${share(p.down_lo_s)}"></i><i class="maybe" style="width:${share(p.down_hi_s - p.down_lo_s)}"></i>`
      : `<i class="down" style="width:${share(p.down_s)}"></i>`;
    return `<li${p.mine ? ' class="is-on"' : ""}><p><b>${esc(p.label)}</b><small>${esc(p.kind_text)}${p.src ? ` ${link(p.src)}` : ""}</small></p>` +
      `<div><span class="bar" aria-hidden="true"><i class="back" style="width:${share(p.back_s)}"></i>${down}</span><small>${esc(p.times)}</small></div>` +
      `<div><span class="scale" aria-hidden="true"><i style="left:${at(p.ratio)}"></i></span><small>${esc(p.ratio_text)} to 1</small></div></li>`;
  }).join("\n");

  const ratios = () => `<thead><tr><th scope="col">Who was measured</th><th scope="col">Ratio to 1</th></tr></thead>\n<tbody>${v.ratios.map((x) =>
    `<tr><th scope="row">${esc(x.label)} ${link(x.src)}${x.verified === "no" ? "<small>unverified</small>" : ""}</th><td>${esc(x.value)}${x.range ? `<small>${esc(x.range)}</small>` : ""}</td></tr>`).join("\n")}</tbody>`;

  return {
    boxes: `Each box lasts as long as your ${st.mode === "putt" ? "stroke through the ball" : "downswing"}.`,
    v, answer, facts, picture, rows, ratios, source: source(),
    how: beats ? "Press play for a steady beat, one downswing apart." : `Press play and swing on the tones: takeaway, top${st.mode === "putt" ? ", ball" : ", impact"}.`,
    pause: beats ? `${v.beats_line}. ${v.beat_line}.` : v.period_line,
    where: cited(v.where_line),
    coach: v.coach.map(([k, text]) => `<li><b>${esc(k)}.</b> ${cited(text)}</li>`).join("\n"),
    lock: st.lock ? "On: change one time and the other moves to keep the ratio. Turn it off to set two measured times." : "Off: each time moves alone, so the ratio changes.",
  };
}
