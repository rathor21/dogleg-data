/*
 * Tool 013: page state and every text the page prints, with no DOM.
 * app.js renders it; tests/parity.mjs checks it against analysis/013-tee-picker/results/published.json,
 * which export.py writes from the same logic in Python (page_view). Change one, change both.
 */

import {
  CHART, CLUBS, RA_DRIVE_YD, DEFAULT_SETS, DEFAULT_DRIVE_YD, DRIVE_INPUT, SET_YARDS, PAR4_INPUT, MAX_SETS,
  plan, compareSets,
} from "./tees.js";
import { INDEX_RANGE, SLOPE_RANGE, RATING_RANGE, PAR_RANGE, courseHandicap, roundHandicap } from "../shots-received/shots.js";

export const MINUS = "\u2212";
export const YD_M = 0.9144; // one yard in metres, by definition
export const NAME_MAX = 20;
export const GROUP_WORD = Object.freeze({ men: "men", women: "women" });
export const BAND_LABEL = Object.freeze({ u6: "under 6", "6-12": "6 to 12", "13-20": "13 to 20", "21+": "21 and over", "21-28": "21 to 28", "29+": "29 and over" });
export const CLUB_NAME = Object.freeze({
  driver: "driver", "3w": "3-metal", "3h": "3-hybrid", "4i": "4-iron", "5i": "5-iron", "6i": "6-iron", "7i": "7-iron",
  "8i": "8-iron", "9i": "9-iron", pw: "pitching wedge", gw: "gap wedge", sw: "sand wedge", lw: "lob wedge",
});
const LONGLEAF_CLUB = "6i"; // S5: a par 4 plays as driver plus 6-iron at the golfer's own length

// ------------------------------------------------------------------ number formats (export.py mirrors these)

function units(x, dp) {
  return Math.floor(Math.abs(x) * Math.pow(10, dp) + 0.5 + 1e-9);
}
const group3 = (k) => String(k).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
export function fmt(x, dp) {
  const k = units(x, dp);
  const sign = x < 0 && k !== 0 ? MINUS : "";
  if (dp === 0) return sign + group3(k);
  const p = Math.pow(10, dp);
  return `${sign}${group3(Math.floor(k / p))}.${String(k % p).padStart(dp, "0")}`;
}
export function trim(x, dp) {
  let s = fmt(x, dp);
  if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
  return s;
}
/** A Handicap Index or Course Handicap: a plus figure prints with "+". */
export function hcp(x, dp) {
  const s = fmt(x, dp);
  return s.startsWith(MINUS) ? `+${s.slice(1)}` : s;
}
/** A signed change: "+1.2", "−3.3" or "0.0". */
export function signed1(x) {
  const s = fmt(x, 1);
  return s.startsWith(MINUS) || s === "0.0" ? s : `+${s}`;
}
export function anA(word) {
  return `${/^(8|11(?![\d.,])|18(?![\d.,])|[aeiou])/i.test(word) ? "an" : "a"} ${word}`;
}
const plural = (text, one, many) => (text === "1" ? one : many);

const NUM_RE = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;
function num(v) {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  if (!NUM_RE.test(s)) return null;
  const x = Number(s);
  return Number.isFinite(x) ? x : null;
}
const inside = (x, r) => x !== null && x >= r[0] && x <= r[1];
const whole = (x) => x !== null && x === Math.floor(x);

// ------------------------------------------------------------------ URL state

export const defaultName = (i, custom) => (custom ? `Set ${i + 1}` : DEFAULT_SETS[i][0]);
export function cleanName(s) {
  return String(s).replace(/[,<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, NAME_MAX).trim();
}

/** URL query (without "?") to page state. A bad or missing value falls back to its default. */
export function parseQuery(q) {
  const p = new URLSearchParams(q || "");
  const get = (k) => (p.has(k) ? p.getAll(k).pop() : undefined);
  const list = (k) => (get(k) === undefined ? [] : get(k).split(","));
  const st = {};
  const d = num(get("d"));
  st.d = inside(d, DRIVE_INPUT) ? d : null;
  st.g = get("g") === "women" ? "women" : "men";
  const hb = get("hb");
  st.hb = st.d === null && hb !== undefined && Object.prototype.hasOwnProperty.call(RA_DRIVE_YD[st.g], hb) ? hb : null;
  const ys = list("y").map(num);
  st.custom = ys.length >= 1 && ys.length <= MAX_SETS && ys.every((y) => inside(y, SET_YARDS));
  st.y = st.custom ? ys : DEFAULT_SETS.map((s) => s[1]);
  const names = list("n");
  st.n = st.y.map((_, i) => cleanName(names[i] ?? "") || defaultName(i, st.custom));
  const p4 = list("p4");
  st.p4 = st.y.map((_, i) => { const x = num(p4[i]); return inside(x, PAR4_INPUT) ? x : null; });
  const hi = num(get("hi"));
  st.hi = inside(hi, INDEX_RANGE) ? hi : null;
  const cr = list("cr"), sl = list("sl"), par = list("par");
  st.cr = st.y.map((_, i) => { const x = num(cr[i]); return inside(x, RATING_RANGE[18]) ? x : null; });
  st.sl = st.y.map((_, i) => { const x = num(sl[i]); return whole(x) && inside(x, SLOPE_RANGE) ? x : null; });
  st.par = st.y.map((_, i) => { const x = num(par[i]); return whole(x) && inside(x, PAR_RANGE[18]) ? x : null; });
  st.m = get("m") === "1";
  return st;
}

const r6 = (x) => String(Number(x.toFixed(6)));
/** Page state to URL query, defaults left out. */
export function toQuery(st) {
  const q = [];
  const join = (a) => a.map((x) => (x === null ? "" : r6(x))).join(",");
  if (st.d !== null) q.push(`d=${r6(st.d)}`);
  if (st.g === "women") q.push("g=women");
  if (st.hb) q.push(`hb=${encodeURIComponent(st.hb)}`);
  if (st.custom) q.push(`y=${join(st.y)}`);
  if (st.n.some((n, i) => n !== defaultName(i, st.custom))) q.push(`n=${st.n.map((n) => encodeURIComponent(n)).join(",")}`);
  if (st.p4.some((x) => x !== null)) q.push(`p4=${join(st.p4)}`);
  if (st.hi !== null) q.push(`hi=${r6(st.hi)}`);
  if (st.cr.some((x) => x !== null)) q.push(`cr=${join(st.cr)}`);
  if (st.sl.some((x) => x !== null)) q.push(`sl=${join(st.sl)}`);
  if (st.par.some((x) => x !== null)) q.push(`par=${join(st.par)}`);
  if (st.m) q.push("m=1");
  return q.join("&");
}

export function driveOf(st) {
  if (st.d !== null) return { yd: st.d, src: "typed" };
  if (st.hb) return { yd: RA_DRIVE_YD[st.g][st.hb], src: "band" };
  return { yd: DEFAULT_DRIVE_YD, src: "default" };
}

// ------------------------------------------------------------------ page view

/** Everything the page prints for a state; export.py's page_view mirrors it. */
export function pageView(st) {
  const metric = st.m;
  const u = metric ? "m" : "yd";
  const uWord = metric ? "metre" : "yard";
  const uWords = metric ? "metres" : "yards";
  const conv = (yd) => (metric ? yd * YD_M : yd);
  const len = (yd) => fmt(conv(yd), 0);
  const drv = driveOf(st);
  const dText = drv.src === "band" ? fmt(conv(drv.yd), 1) : metric ? fmt(conv(drv.yd), 0) : trim(drv.yd, 1);
  const sets = st.y.map((y, i) => (st.p4[i] === null ? { name: st.n[i], yards: y } : { name: st.n[i], yards: y, par4: st.p4[i] }));
  const pl = plan(drv.yd, sets);
  const b = pl.band;
  const pick = pl.sets[pl.pick];
  const v = { unit: u, metric, drive_src: drv.src, drive_yd: drv.yd, drive_text: dText, group: st.g, hb: st.hb };
  v.drive_field = drv.src === "band" ? fmt(conv(drv.yd), 1) : metric ? fmt(conv(drv.yd), 0) : trim(drv.yd, 1);
  v.hb_text = st.hb ? `R&A average for ${GROUP_WORD[st.g]} with handicaps ${BAND_LABEL[st.hb]}` : "";

  // band
  const lo = len(b.lo_yd), hi = len(b.hi_yd);
  v.band_lo_text = lo;
  v.band_hi_text = hi;
  v.band_text = `${lo} to ${hi}`;
  let kind = "row", rowA = null, rowB = null;
  if (b.clamped === "high") kind = "top";
  else if (!b.exact) {
    kind = "modeled";
    const i = CHART.findIndex((r) => r[0] > drv.yd);
    rowA = CHART[i - 1][0];
    rowB = CHART[i][0];
  }
  v.band_kind = kind;
  v.band_note = kind === "modeled" ? `Modeled between the ${rowA} and ${rowB} yd chart rows.`
    : kind === "top" ? `The chart stops at ${CHART[CHART.length - 1][0]} yd. This is its top row.`
    : `As printed on the ${CHART.find((r) => Math.abs(r[0] - drv.yd) <= 1e-9)[0]} yd chart row (S1).`;

  // sets and verdicts
  const gapText = (g) => (units(conv(g), 0) === 0 ? `under 1 ${u}` : `${len(g)} ${u}`);
  v.sets = pl.sets.map((r, i) => ({
    name: r.name,
    yards_text: len(r.yards),
    yards_field: metric ? fmt(conv(r.yards), 0) : trim(r.yards, 1),
    status: r.status,
    verdict_text: r.status === "in" ? "in band" : `${gapText(r.gap_yd)} ${r.status}`,
    pick: i === pl.pick,
  }));
  v.pick = pl.pick;
  v.pick_name = pick.name;
  v.pick_len_text = len(pick.yards);
  v.pick_verdict_text = v.sets[pl.pick].verdict_text;
  v.any_in = pl.sets.some((r) => r.status === "in");

  // headline
  const lenParen = (yd) => (metric ? `${len(yd)} ${u}` : len(yd));
  let head = `With ${anA(`${dText}-${uWord}`)} drive`;
  head += drv.src === "band" ? `, the ${v.hb_text},` : ",";
  head += ` play ${lo} to ${hi} ${uWords}`;
  if (kind === "modeled") head += `, a modeled band between the ${rowA} and ${rowB} yd chart rows.`;
  else if (kind === "top") head += `. The chart stops at ${CHART[CHART.length - 1][0]} yd, so this is its top row.`;
  else head += ".";
  if (v.any_in) head += ` On this card that is ${pick.name} (${lenParen(pick.yards)}).`;
  else {
    const g = gapText(pick.gap_yd).replace(` ${u}`, "");
    const gWords = g.startsWith("under") ? `${g} ${uWord}` : `${g} ${plural(g, uWord, uWords)}`;
    head += ` No set on this card sits in that band. The nearest is ${pick.name} (${lenParen(pick.yards)}), ${gWords} ${pick.status}`;
    head += metric ? ` (${fmt(pick.gap_yd, 0)} yd).` : ".";
  }
  v.headline = head;

  // approach per set
  const clubPhrase = (a) => (a.state === "reach" ? "the drive reaches the green"
    : a.state === "beyond" ? "more than a 3-metal"
    : a.partial ? "less than a full lob wedge" : anA(CLUB_NAME[a.club]));
  v.carry_text = len(pl.sets[0].approach.carry_yd);
  v.approach_lead = `${dText} ${u} total drive, about ${v.carry_text} ${u} of it carry (modeled from the S5 roll table).`;
  v.approach = pl.sets.map((r) => {
    const a = r.approach;
    return {
      name: r.name,
      yards_text: len(r.yards),
      pick: r === pick,
      par4_text: len(r.par4_yd),
      par4_field: metric ? fmt(conv(r.par4_yd), 0) : trim(r.par4_yd, 1),
      par4_default: r.par4_default,
      par4_kind: r.par4_default ? "default, modeled" : "typed",
      state: a.state,
      partial: a.partial,
      left_text: a.state === "reach" ? "none" : len(a.left_yd),
      club_text: a.state === "reach" ? "Drive reaches the green" : a.state === "beyond" ? "More than a 3-metal"
        : a.partial ? "Less than a full lob wedge" : CLUB_NAME[a.club][0].toUpperCase() + CLUB_NAME[a.club].slice(1),
      club_carry_text: a.state === "club" ? len(a.club_carry_yd) : "",
    };
  });
  const pa = pick.approach;
  const p4Text = `${len(pick.par4_yd)} ${u} (${pick.par4_default ? "default, modeled" : "typed"})`;
  v.proof = pa.state === "reach"
    ? `From ${pick.name}, the drive reaches the green on the example par 4 of ${p4Text}.`
    : `From ${pick.name}, the example par 4 of ${p4Text} leaves ${len(pa.left_yd)} ${u}: ${clubPhrase(pa)}.`;
  const order = CLUBS.map((c) => c[0]);
  let cmp;
  if (pa.state === "reach") cmp = `From ${pick.name} the drive reaches the green.`;
  else if (pa.state === "beyond") cmp = `From ${pick.name} it leaves more than a 3-metal.`;
  else {
    const diff = order.indexOf(LONGLEAF_CLUB) - order.indexOf(pa.club);
    const n = String(Math.abs(diff));
    cmp = diff === 0 ? `From ${pick.name} it leaves a 6-iron too.`
      : `From ${pick.name} it leaves ${clubPhrase(pa)}, ${n} ${plural(n, "club", "clubs")} ${diff > 0 ? "longer" : "shorter"}.`;
  }
  v.longleaf = `Longleaf sizes a par 4 so the golfer it fits hits a driver and a 6-iron (S5). ${cmp}`;

  // handicap
  v.hi_text = st.hi === null ? "" : hcp(st.hi, 1);
  const ready = st.y.map((_, i) => st.hi !== null && st.cr[i] !== null && st.sl[i] !== null && st.par[i] !== null);
  const teeOf = (i) => ({ cr: st.cr[i], slope: st.sl[i], par: st.par[i] });
  v.handicap = st.y.map((_, i) => {
    const row = {
      name: st.n[i], pick: i === pl.pick, ready: ready[i],
      cr_field: st.cr[i] === null ? "" : trim(st.cr[i], 1),
      sl_field: st.sl[i] === null ? "" : String(st.sl[i]),
      par_field: st.par[i] === null ? "" : String(st.par[i]),
      ch_text: "", ch_round_text: "", change_text: "",
    };
    if (ready[i]) {
      const ch = courseHandicap(st.hi, st.cr[i], st.sl[i], st.par[i]);
      row.ch_text = hcp(ch, 1);
      row.ch_round_text = hcp(roundHandicap(ch), 0);
      if (i !== pl.pick && ready[pl.pick]) row.change_text = signed1(compareSets(st.hi, teeOf(pl.pick), teeOf(i)).change);
    }
    return row;
  });
  const nReady = ready.filter(Boolean).length;
  const lines = [];
  if (nReady === 0) {
    lines.push(st.hi === null
      ? "Type your Handicap Index, then a set's Course Rating, Slope and par from the card, to see your Course Handicap from that set."
      : "Type a set's Course Rating, Slope and par from the card to see your Course Handicap from that set.");
  } else if (!ready[pl.pick]) {
    lines.push(`Type the Course Rating, Slope and par for ${pick.name} to see the change from the set the chart points to.`);
  } else {
    const a = roundHandicap(courseHandicap(st.hi, st.cr[pl.pick], st.sl[pl.pick], st.par[pl.pick]));
    lines.push(`From ${pick.name} your Course Handicap is ${hcp(a, 0)}.`);
    st.y.forEach((_, i) => {
      if (i === pl.pick || !ready[i]) return;
      const c = compareSets(st.hi, teeOf(pl.pick), teeOf(i));
      const d = c.ch_b_round - c.ch_a_round;
      const n = String(Math.abs(d));
      const pars = c.par_diff !== 0 ? ` ${st.n[i]} plays to par ${st.par[i]}, ${pick.name} to par ${st.par[pl.pick]}.` : "";
      lines.push(d === 0
        ? `From ${st.n[i]} you get the same ${hcp(c.ch_b_round, 0)}.${pars}`
        : `From ${st.n[i]} you get ${hcp(c.ch_b_round, 0)}, ${n} ${plural(n, "shot", "shots")} ${d < 0 ? "fewer" : "more"}.${pars}`);
    });
  }
  v.handicap_lines = lines;
  const pars = new Set(st.y.map((_, i) => (ready[i] ? st.par[i] : null)).filter((x) => x !== null));
  v.rule_text = pars.size > 1
    ? "These sets have different pars. Under Rule 6.2b (S10b), in stroke play and match play the player on the higher-par set receives the difference as extra strokes. A result scored against par needs no change."
    : "";

  // ladder
  v.ladder = CHART.map((r) => ({ drive_text: len(r[0]), band_text: `${len(r[1])} to ${len(r[2])}`, yours: kind === "row" && Math.abs(r[0] - drv.yd) <= 1e-9 }));
  v.ladder_yours = kind === "row" ? null : { drive_text: dText, band_text: v.band_text, note: kind === "top" ? "top row" : "modeled" };
  v.ladder_caption = `Your ${dText} ${u} drive reads ${lo} to ${hi} ${u}. Sets inside it: ${pl.sets.filter((r) => r.status === "in").length} of ${pl.sets.length}.`;

  // coach card
  v.coach = [
    ["Drive", `${dText} ${u} total${drv.src === "band" ? `, ${v.hb_text}` : ""}`],
    ["Length band", `${lo} to ${hi} ${u}${kind === "modeled" ? ", modeled" : kind === "top" ? ", chart top row" : ""}`],
    ["Play", `${pick.name}, ${len(pick.yards)} ${u}, ${v.pick_verdict_text}`],
    ["Example par 4", pa.state === "reach" ? `${p4Text}, drive reaches` : `${p4Text}, ${len(pa.left_yd)} ${u} left`],
    ["Approach club", v.approach[pl.pick].club_text],
  ];
  return v;
}
