/*
 * What the tee picker says, as text and HTML, from the model in tees.js. No DOM, so
 * scripts/seo/prerender.mjs writes the same words into index.html that app.js puts on screen.
 * view.js keeps the address keys and the numbers that tests/parity.mjs checks against the Python.
 */

import { CHART, MAX_SETS, RA_DRIVE_YD, plan } from "./tees.js";
import { BAND_LABEL, CLUB_NAME, MINUS, YD_M, driveOf, fmt, pageView, trim } from "./view.js";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const nowrap = (s) => `<span style="white-space:nowrap">${s}</span>`;
const TOP = CHART.at(-1)[0];

/** "the Back tees", "the tips", "Set 2" */
function tees(name) {
  if (/^tips$/i.test(name)) return "the tips";
  if (/^(set|tee)\b/i.test(name)) return name;
  return /\btees?$/i.test(name) ? `the ${name}` : `the ${name} tees`;
}

/** The first and last index in each of the R&A's handicap groups, and the group an index falls in. */
const GROUPS = { u6: [-10, 5.9], "6-12": [6, 12.9], "13-20": [13, 20.9], "21+": [21, 54], "21-28": [21, 28.9], "29+": [29, 54] };
export const groupOf = (who, i) => Object.keys(RA_DRIVE_YD[who]).find((k) => i <= GROUPS[k][1] + 0.05);
export const indexIn = (key, i) => (i < GROUPS[key][0] ? GROUPS[key][0] : i > GROUPS[key][1] ? Math.floor(GROUPS[key][1]) : i);

export function words(st) {
  const v = pageView(st);
  const d = driveOf(st);
  const pl = plan(d.yd, st.y.map((yards, i) => ({ name: st.n[i], yards, par4: st.p4[i] })));
  const pick = pl.sets[pl.pick], shot = pick.approach, name = pick.name;
  const u = v.unit, units = st.m ? "meters" : "yards", one = st.m ? "meter" : "yard";
  const len = (yd) => fmt(st.m ? yd * YD_M : yd, 0);
  const drive = v.drive_text.replace(/\.0$/, "");
  const guess = v.band_kind === "modeled";
  const clubOf = (a) => (a.state === "reach" ? "your drive reaches the green" : a.state === "beyond" ? "more than a 3-metal" : a.partial ? "less than a full lob wedge" : `${/^8/.test(CLUB_NAME[a.club]) ? "an" : "a"} ${CLUB_NAME[a.club]}`);
  const gap = (s) => (s.status === "in" ? "Inside the chart's length" : `${cap(s.gap_yd * (st.m ? YD_M : 1) < 0.5 ? `under 1 ${one}` : `${len(s.gap_yd)} ${len(s.gap_yd) === "1" ? one : units}`)} ${s.status === "short" ? "shorter" : "longer"} than the chart says`);

  function answer() {
    const fits = pick.status === "in";
    const whose = d.src === "band" ? `a ${nowrap(`${drive}-${one}`)} drive, the average for ${st.g} with handicaps ${nowrap(BAND_LABEL[st.hb])}` : `your ${nowrap(`${drive}-${one}`)} drive`;
    const say = [
      fits ? "" : `No set on your card is the length the chart gives you. This one is ${pick.status === "short" ? "shorter" : "longer"}.`,
      v.band_kind === "top" ? `The chart stops at a ${len(TOP)}-${one} drive, so this is its last row.` : guess && fits ? "Your drive falls between two rows of the chart." : "",
      st.custom ? "" : "These are sample tees. Type the ones on your card.",
    ].filter(Boolean).join(" ");
    const par4 = `${nowrap(`${len(pick.par4_yd)}-${one}`)} ${nowrap("par 4")}`;
    const left = shot.state === "reach" ? ["0", `${units} left. Your drive reaches a ${par4}${pick.par4_default ? ", an estimate" : ""}`] : [`${len(shot.left_yd)} ${u}`, `left on a ${par4}: ${clubOf(shot).replace(/\S+$/, nowrap)}, an estimate`];
    return `<h2>${fits ? "Play" : "Closest:"} ${esc(tees(name))}</h2><div class="tile is-red">${len(pick.yards)}</div><p class="unit">${units}, the ${fits ? "set that fits" : "closest set for"} ${whose}</p>` +
      `<ul class="facts is-two"><li><b>${v.band_text}</b>${units}, the chart's length for ${d.src === "band" ? "that" : "your"} drive${guess ? ", an estimate" : ""}</li><li><b>${left[0]}</b>${left[1]}</li></ul>` +
      `${say ? `<p>${say}</p>` : ""}<p class="source">From the Tee It Forward chart by the PGA of America and the USGA, a guideline.</p>`;
  }

  const picture = {
    alt: `A straight par 4 from above with ${pl.sets.length === 1 ? "one tee box" : `${pl.sets.length} tee boxes`}. ${pl.sets.map((s) => `${s.name}, ${len(s.yards)} ${units}`).join("; ")}. ${name} is in red, and a ${drive}-${one} drive from there ${shot.state === "reach" ? "reaches the green" : `leaves ${len(shot.left_yd)} ${units}`}.`,
    tees: pl.sets.map((s, i) => ({ at: s.par4_yd, value: len(s.yards), label: s.name, on: i === pl.pick })),
    ball: { at: shot.left_yd, value: `${drive} ${u}`, label: d.src === "band" ? "average drive" : "your drive" },
  };
  const typed = st.p4.filter((x) => x !== null).length;
  const pictureNote = `Your tees on a par 4, to scale. Tiles show the 18-hole ${units}. ${typed === st.y.length ? "The hole uses the par 4s you typed." : "We work out the length of the hole from each set, an estimate."}`;

  // ---------------------------------------------------------------- folds

  const verdicts = pl.sets.map((s, i) => ({ text: gap(s), on: i === pl.pick, fits: s.status === "in" }));

  function ladder() {
    const rows = CHART.map(([yd, lo, hi]) => ({ yd, lo, hi, mine: v.band_kind === "row" && Math.abs(yd - d.yd) < 1e-9, note: "" }));
    if (v.band_kind !== "row") rows.push({ yd: d.yd, lo: pl.band.lo_yd, hi: pl.band.hi_yd, mine: true, note: guess ? "an estimate" : "the last row again" });
    rows.sort((a, b) => a.yd - b.yd);
    const inside = (r) => pl.sets.filter((s) => s.yards >= r.lo && s.yards <= r.hi).map((s) => `${esc(s.name)} ${nowrap(len(s.yards))}`).join(", ") || '<span class="none">none</span>';
    return `<thead><tr><th scope="col">Drive, ${u}</th><th scope="col">18 holes, ${u}</th><th scope="col" class="l">Your sets</th></tr></thead>\n<tbody>${rows.map((r) => `<tr${r.mine ? ' class="is-on"' : ""}><th scope="row">${r.mine ? drive : len(r.yd)}${r.mine ? " <small>your drive</small>" : ""}</th><td>${len(r.lo)} to ${len(r.hi)}${r.note ? ` <small>${r.note}</small>` : ""}</td><td class="l">${inside(r)}</td></tr>`).join("\n")}</tbody>`;
  }
  const loose = pl.sets.filter((s) => !CHART.some(([, lo, hi]) => s.yards >= lo && s.yards <= hi));
  const ladderNote = `A ${drive}-${one} drive gives you ${v.band_text} ${units}${guess ? ", an estimate on a straight line between two rows" : v.band_kind === "top" ? `, because the chart stops at ${len(TOP)}` : ""}.${loose.length ? ` ${loose.map((s) => `${s.name} (${len(s.yards)})`).join(", ")} ${loose.length === 1 ? "falls" : "fall"} between the chart's rows.` : ""}`;

  const approach = pl.sets.map((s, i) => ({
    name: s.name, on: i === pl.pick, par4: st.p4[i] === null ? "" : st.m ? fmt(st.p4[i] * YD_M, 0) : trim(st.p4[i], 1), hint: len(s.par4_yd), typed: st.p4[i] !== null,
    left: s.approach.state === "reach" ? "0" : len(s.approach.left_yd),
    club: cap(s.approach.state === "reach" ? "On the green" : clubOf(s.approach).replace(/^an? /, "")),
  }));
  const approachLead = `With a ${drive}-${one} drive, about ${v.carry_text} ${units} of it in the air, by our estimate. Leave a par 4 empty and we work one out from the length of the set. Every club is an estimate.`;
  const longleaf = v.longleaf.replace(" (S5)", "");

  const ready = v.handicap.filter((h) => h.ready), base = v.handicap[pl.pick];
  function handicap() {
    if (!ready.length) return `<p><b>${v.handicap_lines[0]}</b></p>`;
    const whole = (h) => Number(h.ch_round_text.replace("+", "-"));
    const tile = (h) => {
      const more = base.ready && !h.pick ? whole(h) - whole(base) : null;
      return `<li><b>${h.ch_round_text}</b>from ${esc(tees(h.name))}${more === null ? "" : more === 0 ? ", the same" : `, ${Math.abs(more)} ${more < 0 ? "fewer" : "more"}`}</li>`;
    };
    return `<ul class="facts">${[...ready].sort((a, b) => b.pick - a.pick).map(tile).join("")}</ul>${base.ready ? "" : `<p>${esc(v.handicap_lines[0])}</p>`}${v.rule_text ? `<p>${v.rule_text.replace(" (S10b)", "")}</p>` : ""}`;
  }
  const exact = v.handicap.map((h) => (h.ready ? `${h.ch_text}${h.change_text ? ` <small>${h.change_text}</small>` : ""}` : "\u2013"));

  function coach() {
    const rows = [
      ["Drive", `${drive} ${u}`, d.src === "band" ? `average, ${st.g}, handicap ${BAND_LABEL[st.hb]}` : "carry plus roll"],
      ["Chart", `${v.band_text} ${u}`, guess ? "18 holes, an estimate" : v.band_kind === "top" ? "18 holes, the chart's last row" : "18 holes"],
      ["Tees", esc(name), `${len(pick.yards)} ${u}${pick.status === "in" ? "" : `, ${gap(pick).toLowerCase()}`}`],
      ["Par 4", `${len(pick.par4_yd)} ${u}`, `${shot.state === "reach" ? "your drive reaches it" : `${len(shot.left_yd)} ${u} left`}${pick.par4_default ? ", an estimate" : ""}`],
      ["Club", esc(approach[pl.pick].club), "into the green, an estimate"],
    ];
    return rows.map(([k, value, small], i) => `<tr${i === 2 ? ' class="is-on"' : ""}><th scope="row">${k}</th><td>${value}<small>${small}</small></td></tr>`).join("\n");
  }

  return { v, answer, picture, pictureNote, verdicts, ladder, ladderNote, approach, approachLead, longleaf, handicap, exact, coach, pick: pl.pick, full: st.y.length >= MAX_SETS, driveField: v.drive_field.replace(MINUS, "-").replace(/\.0$/, "") };
}
