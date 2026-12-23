/*
 * What the weather page says, as text and HTML, and its address keys. No DOM, so scripts/seo/prerender.mjs
 * writes the same words into index.html that app.js puts on screen. air.js and carry.js are the model.
 *
 * Address keys, in US units: t temperature, e elevation in feet, h humidity in percent, ps station pressure or
 * al a weather app's pressure in inHg, p player, c club, cs club speed in mph, u=metric for the display.
 */
import * as A from "./air.js";
import { clubTable, fly, presetLaunch } from "./carry.js";

export const PLAYERS = { amateur: "Amateur", pga: "PGA Tour", lpga: "LPGA Tour" };
export const DEFAULTS = Object.freeze({ t: 70, e: 0, h: 50, p: "amateur", c: "7i", u: "us", ps: null, al: null, cs: null });
export const HPA = A.INHG_PA / 100; // hectopascals in an inch of mercury
export const PRESSURE_INHG = [17.7, 32.2]; // what a real reading can be
const YD_M = 0.9144;
const FIELD_10F = [1, 2.5], FIELD_1000FT = [0.0116, 0.012]; // yards per 10 F, share of the carry per 1,000 ft

const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
const minus = (s) => s.replace("-", "\u2212");
const whole = (v) => minus(Math.round(v).toLocaleString("en-US"));
const fixed = (v, d) => minus(v.toFixed(d));
const signed = (v, d) => (Number(Math.abs(v).toFixed(d)) === 0 ? (0).toFixed(d) : (v > 0 ? "+" : "\u2212") + Math.abs(v).toFixed(d));
const SWING = { amateur: "an average amateur's swing", pga: "a PGA Tour player's swing", lpga: "an LPGA Tour player's swing" };

const KEYS = ["t", "e", "h", "ps", "al", "p", "c", "cs", "u", "more"];
const FIRST_VISIT_F = 45; // a cold morning, so the first screen shows a change

/** The address to a state. With none of the page's keys it opens on a 45 degree day. Any key keeps the 70 degree
 * day the old links had. Numbers past the limits are cut to them, and anything unreadable is skipped. */
export function parseQuery(search, model) {
  const q = new URLSearchParams(search);
  const num = (key) => { const v = q.has(key) && q.get(key).trim() !== "" ? Number(q.get(key)) : NaN; return Number.isFinite(v) ? v : null; };
  const st = { ...DEFAULTS };
  for (const [key, range] of [["t", A.TEMP_F_RANGE], ["e", A.ELEV_FT_RANGE], ["h", [0, 100]], ["cs", model.domain.club_speed_mph]]) if (num(key) !== null) st[key] = clamp(num(key), range);
  const real = (v) => (v !== null && v >= PRESSURE_INHG[0] && v <= PRESSURE_INHG[1] ? v : null);
  st.ps = real(num("ps"));
  st.al = st.ps === null ? real(num("al")) : null;
  if (Object.hasOwn(PLAYERS, q.get("p") ?? "")) st.p = q.get("p");
  if (model.clubs.some((c) => c.id === q.get("c"))) st.c = q.get("c");
  if (q.get("u") === "metric") st.u = "metric";
  if (!KEYS.some((k) => q.has(k))) st.t = FIRST_VISIT_F;
  return st;
}

export function toQuery(st) {
  const q = new URLSearchParams();
  const r1 = (v) => Math.round(v * 10) / 10;
  if (st.t !== DEFAULTS.t) q.set("t", r1(st.t));
  if (st.e !== DEFAULTS.e) q.set("e", Math.round(st.e));
  if (st.h !== DEFAULTS.h) q.set("h", Math.round(st.h));
  if (st.ps) q.set("ps", st.ps.toFixed(2));
  if (st.al) q.set("al", st.al.toFixed(2));
  for (const key of ["p", "c", "u"]) if (st[key] !== DEFAULTS[key]) q.set(key, st[key]);
  if (st.cs !== null) q.set("cs", r1(st.cs));
  return q.toString() || `t=${DEFAULTS.t}`; // an empty address would open on the first visit's day
}

export function words(st, model) {
  const metric = st.u === "metric";
  const [du, unit] = metric ? ["m", "meters"] : ["yd", "yards"];
  const dist = (yd) => (metric ? yd * YD_M : yd);
  const temp = (f) => { const v = metric ? A.fToC(f) : f; return `${fixed(v, Math.abs(v - Math.round(v)) < 0.05 ? 0 : 1)}\u00b0${metric ? "C" : "F"}`; };
  const high = (ft) => { const v = metric ? ft * A.FT_TO_M : ft; return Math.round(v) === 0 ? "sea level" : `${whole(v)}\u00a0${metric ? "m" : "ft"}`; };
  const pressure = (inHg) => (metric ? `${whole(inHg * HPA)} hPa` : `${inHg.toFixed(2)} inHg`);
  const name = (id) => model.clubs.find((c) => c.id === id).name;
  const low = (id) => name(id).toLowerCase();
  const an = (s) => (/^(8|11|18|[aeiou])/.test(s) ? `an ${s}` : `a ${s}`);

  const cond = { tempF: st.t, elevFt: st.e, rh: st.h / 100, ...(st.ps && { stationPa: st.ps * A.INHG_PA }), ...(st.al && { altimeterInHg: st.al }) };
  const { air, rows } = clubTable(model, st.p, cond, st.cs !== null ? { [st.c]: st.cs } : {}, st.c);
  const row = rows.find((r) => r.club === st.c);
  const change = dist(row.change_yd);
  const same = Math.abs(change) < 0.05;
  const club = low(st.c);
  const ratio = air.density / A.STANDARD_DAY.density;
  const standard = `${temp(70)} at sea level`;
  const today = `${whole(dist(row.today_yd))}`, usual = `${whole(dist(row.standard_yd))}`;

  // The same club in one other kind of air, for the first visit, when today has nothing to compare.
  const launch = presetLaunch(model, st.c, st.p, st.cs);
  const other = (tempF, elevFt) => signed(dist(fly(model, launch, A.conditions({ tempF, elevFt })).carry - fly(model, launch, A.STANDARD_DAY).carry), 1);

  function why() {
    if (ratio > 1) return change < 0 ? "Thicker air slows the ball sooner." : "Thicker air slows the ball sooner, but it also holds a slow shot up longer, so this one gains.";
    return change > 0 ? "Thinner air slows the ball less." : "Thinner air slows the ball less, but it also holds a slow shot up less, so this one falls short.";
  }

  function answer() {
    const facts = (...list) => `<ul class="facts">${list.filter(Boolean).map(([n, t]) => `<li><b>${n}</b>${t}</li>`).join("")}</ul>`;
    const keep = (c) => (c.includes("-") ? `<span style="white-space:nowrap">${c}</span>` : c);
    const mine = `your ${keep(club)}`;
    const source = `<p class="source">From our ball flight model with ${SWING[st.p]}${st.cs !== null ? ` at ${fixed(st.cs, Number.isInteger(st.cs) ? 0 : 1)} mph` : ""}. It leaves out wind and roll.</p>`;
    if (same) {
      const [cold, thin] = metric ? [41, 1500 / A.FT_TO_M] : [40, 5000];
      return `<div class="tile is-red">${today}</div><p class="unit">${unit} of carry with ${mine}, an estimate</p>`
        + facts([other(cold, 0), `${unit} on a ${temp(cold)} day`], [other(70, thin), `${unit} at ${high(thin)}`])
        + `<p>That is the same as on a standard day, ${standard}. Move the temperature or the elevation to see what changes.</p>${source}`;
    }
    // The club whose standard carry is closest to today's.
    const like = rows.reduce((best, r) => (Math.abs(r.standard_yd - row.today_yd) < Math.abs(best.standard_yd - row.today_yd) ? r : best), row);
    const air100 = Math.abs(ratio - 1) * 100;
    return `<div class="tile is-red">${signed(change, 1)}</div><p class="unit">${unit} with ${mine} against ${temp(70)} at sea level, an estimate</p>`
      + facts([today, `${unit} of carry today`], [usual, `${unit} on a standard day`], air100 >= 0.05 && [`${air100.toFixed(1)}%`, `${ratio > 1 ? "thicker" : "thinner"} air today`])
      + `<p>${why()}${like !== row ? ` It flies like ${an(low(like.club)).replace(low(like.club), keep(low(like.club)))} on a standard day.` : ""}</p>${source}`;
  }

  function picture() {
    const { standard: a, today: b } = row.flights;
    const base = { unit: du, per: metric ? YD_M : 1, closeUp: "Where they land" };
    const shot = (f, value, label) => ({ x: f.x, z: f.z, end: f.carry, value: `${value} ${du}`, label });
    if (same) return { ...base, alt: `One ${club} shot from the side. It carries ${today} ${unit}, today and on a standard day.`, from: shot(b, today, "Today and a standard day") };
    const gap = `${Math.abs(change).toFixed(1)} ${unit} ${change < 0 ? "shorter" : "longer"}`;
    return { ...base, alt: `Two ${club} shots from the side, and a close-up of where they land. Standard day: ${usual} ${unit}. Today: ${today} ${unit}, ${gap}.`, from: shot(a, usual, "Standard day"), to: shot(b, today, "Today"), gap };
  }

  const conditions = () => [temp(st.t), high(st.e), `${Math.round(st.h)}% humidity`,
    st.al ? `weather app pressure ${pressure(st.al)}` : st.ps ? `station pressure ${pressure(st.ps)}` : "standard pressure",
    PLAYERS[st.p], ...(st.cs !== null ? [`${club} at ${fixed(st.cs, Number.isInteger(st.cs) ? 0 : 1)} mph`] : [])].join(", ");

  const card = () => `<thead><tr><th scope="col">Club</th><th scope="col">Standard, ${du}</th><th scope="col">Today, ${du}</th><th scope="col">Change, ${du}</th><th scope="col">Change, %</th></tr></thead>\n<tbody>`
    + rows.map((r) => `<tr data-club="${r.club}"${r.club === st.c ? ' class="is-on"' : ""}><th scope="row">${name(r.club)}${st.p === "lpga" && r.club === "3i" ? "*" : ""}</th><td>${whole(dist(r.standard_yd))}</td><td>${whole(dist(r.today_yd))}</td><td>${signed(dist(r.change_yd), 1)}</td><td>${signed(r.change_pct, 1)}</td></tr>`).join("\n") + "</tbody>";

  const airLine = () => `The air today weighs ${air.density.toFixed(3)} kg/m\u00b3, ${(100 * ratio).toFixed(1)}% of the ${A.STANDARD_DAY.density.toFixed(3)} on a standard day. The pressure at the course is ${pressure(air.pressurePa / A.INHG_PA)}${st.ps || st.al ? "" : ", the standard for this elevation"}.`;

  /** A sea-level reading typed as station pressure would hide the altitude, so say so. */
  const trap = () => {
    if (!st.ps || st.e < 1000) return "";
    const normal = A.standardPressure(st.e * A.FT_TO_M) / A.INHG_PA;
    return st.ps > normal * 1.04 ? `At ${high(st.e)} the station pressure sits near ${pressure(normal)}. ${pressure(st.ps)} looks like a weather app's reading.` : "";
  };

  // The two charts behind the answer: this club against temperature and against elevation, beside published figures.
  function charts() {
    const std = fly(model, launch, A.STANDARD_DAY).carry;
    const at = (tempF, elevFt) => fly(model, launch, A.conditions({ tempF, elevFt })).carry;
    const span = (a, b) => (a < b ? [a, b] : [b, a]);
    const temps = Array.from({ length: 19 }, (_, i) => 20 + 5 * i), feet = Array.from({ length: 21 }, (_, i) => 500 * i);
    const per10 = (at(80, 0) - at(60, 0)) / 2, per1k = at(70, 1000) - std;
    const move = (v) => `${v < 0 ? "loses" : "gains"} ${Math.abs(dist(v)).toFixed(1)} ${unit}`;
    return {
      per10: `${per10.toFixed(2)} yd`, per1k: `${per1k.toFixed(2)} yd (${((100 * per1k) / std).toFixed(2)}%)`, who: `${name(st.c)}, ${PLAYERS[st.p]}`,
      temp: {
        title: `Your ${club} ${move(per10)} for each 10\u00b0F of warmth, at sea level`, unit: du, axis: `Temperature, \u00b0${metric ? "C" : "F"}`,
        line: temps.map((f) => [metric ? A.fToC(f) : f, dist(at(f, 0) - std)]),
        band: temps.map((f) => [metric ? A.fToC(f) : f, ...span(...FIELD_10F.map((y) => dist(((f - 70) / 10) * y)))]),
        today: [metric ? A.fToC(st.t) : st.t, temp(st.t)],
      },
      elev: {
        title: `Your ${club} ${move(per1k)} for each 1,000 ft of elevation, at ${temp(70)}`, unit: du, axis: `Elevation, ${metric ? "m" : "ft"}`,
        line: feet.map((ft) => [metric ? ft * A.FT_TO_M : ft, dist(at(70, ft) - std)]),
        band: feet.map((ft) => [metric ? ft * A.FT_TO_M : ft, ...span(...FIELD_1000FT.map((s) => dist(std * s * (ft / 1000))))]),
        today: [metric ? st.e * A.FT_TO_M : st.e, high(st.e)],
      },
    };
  }

  return { row, rows, air, answer, picture, conditions, card, airLine, trap, charts, footnote: st.p === "lpga" ? "* LPGA Tour tables have no 3-iron, so its row repeats the 4-iron." : "" };
}
