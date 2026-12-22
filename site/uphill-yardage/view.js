/*
 * Tool 018: page state and every text the page prints, with no DOM.
 * app.js renders it; tests/parity.mjs checks it against analysis/018-uphill-yardage/results/published.json, which
 * export.py writes from the same logic in Python (page_view). Change one, change both.
 */

import {
  YD, FT_PER_YD, MINUS, PLAYERS, DEFAULT_PLAYER, D_YD, H_FT, D_M, H_M, DEFAULT_D_YD, DEFAULT_H_FT, DEFAULT_D_M,
  DEFAULT_H_M, TABLE_H_YD, TABLE_H_M, clubName, distText, changeText, heightText, roundHalfUp,
} from "./elevation.js";

// Height drawn at this many times the distance scale in the picture.
export const STRETCH = 2;

export const PLAYER_INFO = Object.freeze({
  pga: Object.freeze({ name: "Tour men", src: "TrackMan 2023", ref: "S1" }),
  lpga: Object.freeze({ name: "Tour women", src: "TrackMan 2023", ref: "S2" }),
  amateur: Object.freeze({ name: "Average amateur", src: "004 preset, no handicap source", ref: "" }),
});

// Rules of thumb, yd of plays-like per yd of rise (results/thumbs.csv). S7 and S9 are derived from the makers'
// worked examples: Bushnell 160 yd at +6% plays 168, Leupold 150 yd at 6 deg up plays 164. S8 adds the height.
export const THUMBS = Object.freeze([
  Object.freeze({ kind: "source", source: "S7", label: "Bushnell manual example", per_yd: 8 / (160 * Math.sin(Math.atan(0.06))) }),
  Object.freeze({ kind: "source", source: "S9", label: "Leupold manual example", per_yd: 14 / (150 * Math.sin(6 * (Math.PI / 180))) }),
  Object.freeze({ kind: "source", source: "S8", label: "Nikon: horizontal plus height", per_yd: 1.0 }),
  Object.freeze({ kind: "forum", source: "S15", label: "Forum: 1 yd per yd of rise, or 1 yd per 3 ft", per_yd: 1.0 }),
  Object.freeze({ kind: "forum", source: "S15", label: "Forum: one club per 10 to 30 ft", per_yd: null }),
]);

// ------------------------------------------------------------------ number formats (export.py mirrors these)

const whole = (x) => Math.floor(Math.abs(x) + 0.5);
/** x rounded half up on its absolute value to dp places, with a typographic minus. */
export function fmt(x, dp) {
  const p = Math.pow(10, dp);
  const k = Math.floor(Math.abs(x) * p + 0.5);
  const sign = x < 0 && k !== 0 ? MINUS : "";
  if (dp === 0) return `${sign}${k}`;
  return `${sign}${Math.floor(k / p)}.${String(k % p).padStart(dp, "0")}`;
}
/** A carry change as a signed whole number: "+24", "−9", "0". */
export function signed(x) {
  const k = whole(x);
  if (k === 0) return "0";
  return `${x > 0 ? "+" : MINUS}${k}`;
}
const lower = (club) => (club === "pw" ? "PW" : clubName(club).toLowerCase());

// ------------------------------------------------------------------ URL state

const NUM_RE = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;
function numOf(v) {
  if (v === null || v === undefined) return null;
  const s = v.trim();
  if (!NUM_RE.test(s)) return null;
  const x = Number(s);
  return Number.isFinite(x) ? x : null;
}
/** x rounded half up to a whole number when inside box, else the fallback. Never -0. */
function stepIn(x, box, fallback) {
  if (x === null || !(box[0] <= x && x <= box[1])) return fallback;
  return roundHalfUp(x, 0) + 0;
}

export function parseQuery(q) {
  const p = new URLSearchParams(q || "");
  const last = (k) => {
    const all = p.getAll(k);
    return all.length ? all[all.length - 1] : null;
  };
  const m = last("m") === "1";
  const d = stepIn(numOf(last("d")), m ? D_M : D_YD, m ? DEFAULT_D_M : DEFAULT_D_YD);
  const h = stepIn(numOf(last("h")), m ? H_M : H_FT, m ? DEFAULT_H_M : DEFAULT_H_FT);
  const pl = last("p");
  return { d, h, p: PLAYERS.includes(pl) ? pl : DEFAULT_PLAYER, m };
}

export function toQuery(st) {
  return `d=${st.d}&h=${st.h}&p=${st.p}${st.m ? "&m=1" : ""}`;
}

export const toYd = (st) => ({ d: st.m ? st.d / YD : st.d, h: st.m ? st.h / YD : st.h / FT_PER_YD });

// ------------------------------------------------------------------ the page

export function pageView(E, st) {
  const unit = st.m ? "m" : "yd";
  const hunit = st.m ? "m" : "ft";
  const { d: dYd, h: hYd } = toYd(st);
  const s = E.shot(dYd, hYd, st.p);
  const info = PLAYER_INFO[st.p];
  const D = (yd) => distText(yd, unit);
  const Hh = (yd) => heightText(yd, unit);
  const n = (yd) => String(whole(unit === "yd" ? yd : yd * YD));
  const dText = D(dYd);
  const hText = Hh(hYd);
  const level = hText === "level";
  const kind = s.club !== null ? "plays" : s.beyond ? "beyond" : "none";
  const cs = E.clubs(st.p);
  const peakClub = cs.reduce((a, c) => (a === null || E.peakYd(c, st.p) > E.peakYd(a, st.p) ? c : a), null);
  const pic = s.ref_club !== null ? s.ref_club : peakClub;
  const flat = E.carryTo(pic, st.p, 0);
  const v = {
    unit, hunit, metric: st.m, d: st.d, h: st.h, player: st.p, kind,
    d_field: String(st.d), h_field: String(Math.abs(st.h)), h_dir: st.h > 0 ? "up" : st.h < 0 ? "down" : "level",
    d_text: dText, h_text: hText,
    player_name: info.name, player_src: info.ref ? `${info.src} (${info.ref})` : info.src,
    ans_label: `${info.name}, ${dText}, ${hText}`,
    club: s.club, ref_club: s.ref_club, pic_club: pic,
  };

  // the answer
  if (kind === "none") {
    v.big = "No preset club reaches";
    v.change_line = `Highest peak ${D(s.max_peak_yd)}`;
    v.club_line = `A target ${hText} sits above every ${info.name.toLowerCase()} flight.`;
    v.ans_sub = `Each club's flight peaks below the green, so it never comes down onto it. The table gives each club's peak.`;
  } else {
    const ch = changeText(s.change_yd, unit);
    v.big = `Plays like ${D(s.plays_like_yd)}`;
    v.change_line = level ? `${ch} on level ground` : `${ch} for ${hText}`;
    if (kind === "plays") {
      const margin = whole(unit === "yd" ? s.margin_yd : s.margin_yd * YD);
      v.club_line = `${clubName(s.club)}, ${margin === 0 ? `under 1 ${unit}` : `${margin} ${unit}`} to spare`;
    } else {
      v.club_line = `Past the longest club: the ${lower(s.ref_club)} carries ${D(E.carryTo(s.ref_club, st.p, hYd))} to that height`;
    }
    v.ans_sub = level
      ? `On level ground the ${lower(s.ref_club)} carries ${D(flat)}.`
      : kind === "beyond"
        ? `The change is the ${lower(s.ref_club)}'s, against ${D(flat)} on level ground.`
        : `The change is the ${lower(s.ref_club)}'s: it carries ${D(E.carryTo(s.ref_club, st.p, hYd))} to that height and ${D(flat)} on level ground.`;
  }
  v.los_line = `Line of sight: ${D(s.los_yd)}. A rangefinder shows that; type the horizontal distance (S8).`;
  const c7 = Object.fromEntries(PLAYERS.map((p) => [p, -E.changeYd("7i", p, 10)]));
  const lo = Math.min(...Object.values(c7)), hi = Math.max(...Object.values(c7));
  v.lead = `A green ${Hh(10)} plays ${n(lo)} to ${D(hi)} longer with a 7 iron. A lower, flatter flight loses more.`;

  // the picture
  const picH = s.reach ? E.carryTo(pic, st.p, hYd) : null;
  v.picture_readout = `${dText}, ${hText}, ${info.name}, ${clubName(pic)}.`;
  v.legend_flat = `${clubName(pic)} on level ground: carries ${D(flat)}`;
  v.legend_h = kind === "none"
    ? `${clubName(pic)}: peaks at ${D(E.peakYd(pic, st.p))}, under the green`
    : level ? "" : `${clubName(pic)} to the green ${hText}: carries ${D(picH)}`;
  const gap = kind === "none" || level ? 0 : whole(unit === "yd" ? picH - flat : (picH - flat) * YD);
  v.gap_text = gap === 0 ? "" : `${gap} ${unit} ${picH < flat ? "shorter" : "longer"}`;
  v.stretch_note = `Heights drawn at ${STRETCH} times the distance scale.`;

  // rules of thumb
  const rise = whole(unit === "yd" ? Math.abs(hYd) : Math.abs(hYd) * YD);
  v.thumbs_ctx = level
    ? `For ${dText} on level ground, ${info.name}: every rule gives ${dText}.`
    : `For ${dText} and ${hText} (${rise} ${unit} of ${hYd > 0 ? "rise" : "drop"}), ${info.name}.`;
  v.thumbs_head = [`${unit} per ${unit} of height`, "Plays like"];
  const rows = [];
  if (kind === "none") rows.push({ who: "This model", src: "MODELED", per: "no club reaches", plays: "" });
  else rows.push({ who: `This model, ${lower(s.ref_club)}`, src: "MODELED", per: s.per_yd === null ? "level" : fmt(s.per_yd, 2), plays: D(s.plays_like_yd) });
  for (const t of THUMBS) {
    if (t.per_yd !== null) {
      rows.push({ who: t.label, src: t.kind === "forum" ? `${t.source}, unverified` : t.source, per: fmt(t.per_yd, 2), plays: D(dYd + t.per_yd * hYd) });
    } else {
      const ft = Math.abs(hYd) * FT_PER_YD;
      const a = whole(ft / 30), b = whole(ft / 10);
      const cl = (k) => (k === 1 ? "1 club" : `${k} clubs`);
      const word = hYd > 0 ? "more" : "less";
      const plays = b === 0 ? "no change" : a === b ? `${cl(b)} ${word}` : `${a} to ${cl(b)} ${word}`;
      rows.push({ who: t.label, src: `${t.source}, unverified`, per: "", plays });
    }
  }
  v.thumbs = rows;

  // the table
  const hs = st.m ? TABLE_H_M : TABLE_H_YD;
  v.table_title = `Carry change by club, ${info.name}`;
  v.table_heads = hs.map((h) => ({ top: `${Math.abs(h)} ${unit} ${h > 0 ? "up" : "down"}`, sub: st.m ? "" : `${Math.abs(h) * FT_PER_YD} ft` }));
  v.table = cs.map((c) => ({
    club: c, name: clubName(c), flat: n(E.carryTo(c, st.p, 0)), peak: n(E.peakYd(c, st.p)), mine: c === s.ref_club,
    cells: hs.map((h) => {
      const x = E.changeYd(c, st.p, st.m ? h / YD : h);
      return x === null ? "does not reach" : signed(unit === "yd" ? x : x * YD);
    }),
  }));
  v.table_note = s.ref_club === null
    ? `No club reaches ${hText}. A club reaches a green only below its peak.`
    : `Marked: the ${lower(s.ref_club)}, your club for this shot. A club reaches a green only below its peak.`;

  // the coach card
  const pk = (p) => D(E.peakYd("7i", p));
  const ch = (p, h) => E.changeYd("7i", p, h);
  v.coach = [
    ["Higher flights lose less",
      `At ${Hh(10)}, the Tour men's 7 iron loses ${D(-ch("pga", 10))} and the average amateur's 7 iron ${D(-ch("amateur", 10))}. The Tour 7 iron peaks at ${pk("pga")} against ${pk("amateur")}, so it comes down steeper.`],
    ["Ask for peak height",
      `Read the student's peak height on the launch monitor. A green above the peak cannot be reached on the way down: the ${info.name.toLowerCase()} ${lower(pic)} peaks at ${D(E.peakYd(pic, st.p))}.`],
    ["Downhill gains less",
      `The ${info.name.toLowerCase()} 7 iron loses ${D(-ch(st.p, 10))} to a green ${Hh(10)} and gains ${D(ch(st.p, -10))} to one ${Hh(-10)}.`],
    ["Try", "Switch the player between Tour men and Average amateur and see how the flight's height changes the yardage."],
  ];
  return v;
}
