/*
 * What the putting speed page says, as text and HTML, from the model in putt.js. No DOM, so
 * scripts/seo/prerender.mjs writes the same words into index.html that app.js puts on screen.
 * view.js keeps the address keys and the number texts that tests/parity.mjs checks against the Python.
 */

import { BALL_D_M, FT, IN, RH, effectiveWidth, holeSpeed, launchSpeed, plan, rollPast } from "./putt.js";
import { fmt, modelArgs, pageView, parseQuery, speedText, toQuery, trim } from "./view.js";

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
const linkRefs = (s) => esc(s).replace(/\bS(\d{1,2})\b/g, '<a href="#s$1">S$1</a>');
const row = (cells, on) => `<tr${on ? ' class="is-on"' : ""}>${cells.join("")}</tr>`;
const head = (...names) => `<thead><tr>${names.map((x) => `<th scope="col">${x}</th>`).join("")}</tr></thead>\n`;
const KIND = { pelz: "A seller's claim", broadie: "An assumption in a model", hyvarinen: "The result of a model" };

/** The address to a state. Speeds follow the lengths, mph with feet and m/s with meters, unless mph=1 or mph=0 says otherwise. */
export function readState(query) {
  const st = parseQuery(query);
  const asked = new URLSearchParams(query).getAll("mph").pop();
  return { ...st, mph: asked === "1" || (asked !== "0" && !st.m) };
}
export function writeState(st) {
  const q = toQuery({ ...st, mph: false });
  return st.mph === !st.m ? q : `${q ? `${q}&` : ""}mph=${st.mph ? 1 : 0}`;
}

/** Everything the page says for one state from readState(). */
export function words(st) {
  const v = pageView(st);
  const a = modelArgs(st);
  const pl = plan(a.stimp, a.length_m, a.roll_m, a.slope_pct, a.offset_m);
  const ok = pl.status === "ok";
  const metric = st.m, su = v.speed_unit;
  const inches = (m) => fmt(m / IN, 1), cm = (m) => fmt(m * 100, 1);
  const width = ok ? pl.effective_width_m : null;
  const wide = ok && (metric ? cm(width) : inches(width));
  const none = ok && width === 0;
  // The same launch speed on this green with no slope: how long a flat putt it would roll.
  const flatM = ok ? rollPast(a.stimp, a.length_m, pl.launch_speed, 0) + a.length_m : null;
  const flat = ok && fmt(metric ? flatM : flatM / FT, 1);
  const lips = ok && !pl.captured;

  // Why the flat putt is longer or shorter than the real one.
  function why() {
    const d = metric ? `${trim(a.length_m, 1)}-meter` : `${trim(st.d, 1)}-foot`;
    const ratio = flatM / a.length_m;
    if (v.slope_text === "level") return st.r === 0 ? "The green is level, so hit it the length of the putt." : "The green is level, so that is your putt plus the roll past the hole.";
    if (st.p > 0) return `Your ${d} putt runs uphill, so hit it like a ${ratio > 1.5 ? "much " : ""}longer one.`;
    if (ratio < 0.97) return `Your ${d} putt runs downhill, so hit it like a ${ratio < 0.7 ? "much " : ""}shorter one.`;
    return `Your ${d} putt runs downhill, and that takes off some of the hit you need to roll past the hole.`;
  }

  function meaning() {
    const out = [why()];
    if (none) out.push("At that pace the ball moves too fast for any part of the hole to hold it.");
    else if (lips) out.push(`It comes in ${v.offset_text} off center, outside the part that catches it.`);
    else if (st.o > 0) out.push(`It comes in ${v.offset_text} off center and still drops.`);
    if (st.r === 0) out.push("It dies at the hole. Hit it any softer and it stops short.");
    if (st.r === 17) out.push("The 17 inches is Dave Pelz's claim. We found no study that measured the best distance.");
    if (st.r === 18) out.push("18 inches past is a convention from a physics paper. We found no study that measured the best distance.");
    if (pl.steep_hole) out.push("This slope is steeper than USGA guidance for a hole.");
    return `<p>${out[0]}</p>${out.length > 1 ? `<p>${out.slice(1).join(" ")}</p>` : ""}`;
  }

  function answer() {
    const facts = (...f) => `<ul class="facts is-three">${f.map(([n, l]) => `<li><b>${n}</b>${l}</li>`).join("")}</ul>`;
    if (!ok) {
      return `<h2>The ball does not stop</h2><div class="tile is-red">${v.no_stop_grade_text}</div><p class="unit">downhill or steeper, and no putt stops on this green, an estimate</p>` +
        facts([`${v.slope_text.split(" ")[0]}`, "is your slope,<br>downhill"], [v.s_text, "is your<br>green speed"]) +
        `<p>The slope pulls harder than the grass slows the ball, so it keeps rolling past any hole.</p><p class="source">From Penner's physics of putting. Pick a flatter line or a slower green to get your putt back.</p>`;
    }
    return `${lips ? "<h2>The ball lips out</h2>" : ""}<div class="tile is-red">${flat}</div><p class="unit">${metric ? "meters" : "feet"}. Hit it like a flat putt that long, an estimate</p>` +
      facts([none ? "0" : wide, `${metric ? "cm" : "inches"} of the hole<br>are open`], [v.hole_speed_text, `${su} at<br>the hole`], [v.capture_text, st.o > 0 ? `${su} drops<br>off center` : `${su} <br>drop limit`]) +
      meaning() + `<p class="source">Estimates from Penner's physics of putting and Holmes's drop limit, flagstick out.</p>`;
  }

  function picture() {
    const past = `${v.roll_text} past`;
    const drop = lips ? "The ball lips out." : "The ball drops.";
    return {
      alt: ok
        ? `A ${v.len_text} putt from the side, ${v.slope_text}. Hit it like a flat putt of ${flat} ${metric ? "meters" : "feet"}. It leaves the putter at ${v.launch_text} ${su}, reaches the hole at ${v.hole_speed_text} ${su} and a miss stops ${past}. Below, the hole from above: ${metric ? cm(width) + " cm" : inches(width) + " inches"} of it catch the ball. ${drop}`
        : `A ${v.len_text} putt from the side, ${v.slope_text}. The ball rolls past the hole and does not stop.`,
      length: a.length_m, past: a.roll_m, slope: st.p, runs: !ok, slopeLabel: st.p === 0 ? "Level putt" : v.slope_text,
      ...(ok ? {
        start: { value: `${v.launch_text} ${su}`, label: "off the putter" },
        finish: { value: v.roll_text, label: "past the hole" },
        cup: { radius: RH * 1000, ball: (BALL_D_M / 2) * 1000, width: width * 1000, offset: st.o, drops: pl.captured, tile: { value: `${none ? 0 : wide} ${metric ? "cm" : "in"}`, label: "catches it" } },
      } : { finish: { value: "Does not stop", label: "rolls on past the hole" } }),
    };
  }

  function ladder() {
    if (!ok) return "";
    const rows = v.ladder.map((r) => ({ ...r, at: r.roll_in }));
    if (!rows.some((r) => r.chosen)) {
      const vh = holeSpeed(a.stimp, a.roll_m, a.slope_pct);
      rows.push({ at: st.r, label: v.roll_text, chosen: true, roll_in: -1, captured: pl.captured, launch_text: speedText(launchSpeed(a.stimp, a.length_m, a.roll_m, a.slope_pct), st.mph), hole_text: speedText(vh, st.mph), width_cm_text: cm(effectiveWidth(vh)) });
    }
    const NOTE = { 0: "dies at the hole", 17: "Pelz's claim", 18: "a convention" };
    const inOf = (r) => inches(effectiveWidth(holeSpeed(a.stimp, r.roll_in < 0 ? a.roll_m : r.roll_in * IN, a.slope_pct)));
    return head("Past the hole", `Off the putter, ${su}`, `At the hole, ${su}`, "Hole that catches it") + "<tbody>" +
      rows.sort((x, y) => x.at - y.at).map((r) => {
        const notes = [NOTE[r.roll_in], r.captured ? "" : "lips out", r.chosen ? "your putt" : ""].filter(Boolean).join(", ");
        return row([`<th scope="row">${r.label}${notes ? `<small>${notes}</small>` : ""}</th>`, `<td>${r.launch_text}</td>`, `<td>${r.hole_text}</td>`,
          metric ? `<td>${r.width_cm_text} cm</td>` : `<td>${inOf(r)} in<small>${r.width_cm_text} cm</small></td>`], r.chosen);
      }).join("\n") + "</tbody>";
  }

  // Where one stroke ends on three greens: a hole mark and a ball on one scale.
  function greens() {
    if (!ok) return "";
    const ends = pl.same_stroke.map((x) => (x.stops ? x.roll_past_m : null));
    const known = ends.filter((x) => x !== null);
    const lo = Math.min(0, ...known), hi = Math.max(0.3, ...known);
    const at = (x) => (6 + ((x - lo) / (hi - lo)) * 88).toFixed(1);
    return v.greens.map((g, i) => `<li${g.yours ? ' class="is-on"' : ""}><b>Stimp ${g.stimp_text}${g.yours ? " <small>your green</small>" : ""}</b>` +
      `<span class="lane" aria-hidden="true"><i class="lane-hole" style="left:${at(0)}%"></i><i class="lane-ball" style="left:${ends[i] === null ? 100 : at(ends[i])}%"></i></span><span>${g.end_text}</span></li>`).join("\n");
  }

  function slope() {
    const stop = (t) => (t === "does not stop" ? "no stop" : t);
    return head("Slope", `Off the putter, ${su}`, `At the hole, ${su}`, "Your stroke ends") + "<tbody>" +
      v.slope_rows.map((r) => {
        const notes = [r.beyond_guide ? "steep for a hole" : "", r.yours ? "your putt" : ""].filter(Boolean).join(", ");
        return row([`<th scope="row">${r.grade_text}${notes ? `<small>${notes}</small>` : ""}</th>`, `<td>${stop(r.launch_text)}</td>`, `<td>${stop(r.hole_text)}</td>`, `<td>${r.same_text}</td>`], r.yours);
      }).join("\n") + "</tbody>";
  }

  const claims = () => v.claims.map((c) => `<li><b>${c.figure_text} past, ${c.who}. ${KIND[c.key]}.</b> ${c.note} ${c.yours_text.replace(/\.$/, ok ? ", an estimate." : ".")} (<a href="#${c.src.toLowerCase()}">${c.src}</a>)</li>`).join("\n");
  const drill = () => v.drill.map((d) => `<li>${linkRefs(d)}</li>`).join("\n");

  return {
    v, ok, answer, picture, ladder, greens, slope, claims, drill,
    ladderLead: `${ok ? `Speeds for your ${v.len_text} putt, ${v.slope_text}, on stimp ${v.s_text}. Every number is an estimate.` : ""}`,
    ladderLimit: v.ladder_limit_text,
    greensLead: v.greens_lead,
    slopeLead: v.slope_lead,
    noStop: linkRefs(v.no_stop_line),
  };
}
