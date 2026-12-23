/*
 * Tool 006 model, browser port of analysis/006-club-gapping/gapping.py.
 * One ES module, no dependencies. Every club flies through the 004 ball flight
 * model (site/ball-flight/flight.js, model.shot), unchanged. The constants come
 * from data/gapping.json, which analysis/006-club-gapping/export.py writes.
 *
 *   createGapping(model, data) -> {
 *     golfers, clubs, bogeyHandicapMen,
 *     driverSpeed(handicap, golfer)                 -> {mph, basis}
 *     bagTable(driverMph, clubs = null, targetGapYd = 10)
 *                                                   -> [{club, clubSpeedMph, carryYd, gapYd, flag}]
 *     referenceCarry(club, handicap, golfer)        -> {yd, band, source, sourceId, note, label} | null
 *     carryByHandicap(club, handicap, golfer)       -> {yd, basis, sourceId} | null
 *     flagFor(gapYd, targetGapYd)
 *   }
 *
 * Errors are flight.js ValueError instances with the Python wording.
 * Tests: site/club-gapping/tests/parity.mjs replays the Python fixture.
 */

import { ValueError } from "../ball-flight/flight.js";

const GOLFERS = Object.freeze(["men", "women"]);
const isNum = (v) => typeof v === "number" && Number.isFinite(v);

export function createGapping(model, data) {
  const CLUBS = data.clubs.map((c) => c.id);
  const CLUB = Object.fromEntries(data.clubs.map((c) => [c.id, c]));
  const POINTS = data.speed_points;
  const LADDER = data.ladder_driver_mph;
  const [HLO, HHI] = data.ranges.handicap;
  const [MLO, MHI] = data.ranges.driver_mph;
  const [TLO, THI] = data.ranges.target_gap_yd;
  const REFS = new Map(data.references.map((r) => [`${r.club}|${r.golfer}`, r]));

  function checkHandicap(h) {
    if (!(isNum(h) && HLO <= h && h <= HHI)) {
      throw new ValueError(`handicap must be a finite number within ${HLO} to ${HHI}, got ${h}`);
    }
  }
  function checkGolfer(g) {
    if (!GOLFERS.includes(g)) throw new ValueError(`golfer must be one of ('men', 'women'), got ${g}`);
  }

  function driverSpeed(handicap, golfer) {
    checkHandicap(handicap);
    checkGolfer(golfer);
    const pts = POINTS[golfer];
    for (const [h, v] of pts) if (handicap === h) return { mph: v, basis: "measured" };
    for (let i = 0; i + 1 < pts.length; i++) {
      const [h0, v0] = pts[i];
      const [h1, v1] = pts[i + 1];
      if (h0 < handicap && handicap < h1) return { mph: v0 + ((v1 - v0) * (handicap - h0)) / (h1 - h0), basis: "interpolated" };
    }
    const [h0, v0] = pts[pts.length - 2];
    const [h1, v1] = pts[pts.length - 1];
    return { mph: v0 + ((v1 - v0) * (handicap - h0)) / (h1 - h0), basis: "modeled" };
  }

  function checkBag(clubs) {
    if (clubs === null || clubs === undefined) return CLUBS.slice();
    if (!clubs.length) throw new ValueError("the bag must hold at least one club");
    const seen = new Set();
    for (const c of clubs) {
      if (!CLUBS.includes(c)) throw new ValueError(`club must be one of the 004 clubs, got ${c}`);
      if (seen.has(c)) throw new ValueError(`club ${c} appears twice in the bag`);
      seen.add(c);
    }
    return CLUBS.filter((c) => seen.has(c));
  }

  function flagFor(gap, target) {
    if (gap === null) return null;
    if (gap < data.overlap_yd) return "overlap";
    if (gap > data.hole_factor * target) return "hole";
    return null;
  }

  function clubSpeed(club, driverMph) {
    return (CLUB[club].club_speed_mph * driverMph) / LADDER;
  }

  // Carry depends only on club and club speed, so memoize per (club, driver mph).
  const carryCache = new Map();
  function carry(club, driverMph) {
    const key = `${club}|${driverMph}`;
    let v = carryCache.get(key);
    if (v === undefined) {
      const c = CLUB[club];
      const s = model.shot({
        clubSpeed: clubSpeed(club, driverMph), attack: c.attack_deg, path: 0.0, face: 0.0,
        dynLoft: c.dyn_loft_deg, club, spinTrim: c.spin_trim,
      });
      v = s.flight.carry;
      if (carryCache.size > 4000) carryCache.clear();
      carryCache.set(key, v);
    }
    return v;
  }

  function bagTable(driverMph, clubs = null, targetGapYd = 10) {
    if (!(isNum(driverMph) && MLO <= driverMph && driverMph <= MHI)) {
      throw new ValueError(`driver_mph must be within ${MLO} to ${MHI} mph, got ${driverMph}`);
    }
    if (!(isNum(targetGapYd) && TLO <= targetGapYd && targetGapYd <= THI)) {
      throw new ValueError(`target_gap_yd must be within ${TLO} to ${THI} yd, got ${targetGapYd}`);
    }
    const bag = checkBag(clubs);
    const rows = bag.map((c) => ({ club: c, clubSpeedMph: clubSpeed(c, driverMph), carryYd: carry(c, driverMph), gapYd: null, flag: null }));
    for (let i = 0; i + 1 < rows.length; i++) {
      rows[i].gapYd = rows[i].carryYd - rows[i + 1].carryYd;
      rows[i].flag = flagFor(rows[i].gapYd, targetGapYd);
    }
    return rows;
  }

  function referenceCarry(club, handicap, golfer) {
    if (!CLUBS.includes(club)) throw new ValueError(`club must be one of the 004 clubs, got ${club}`);
    checkHandicap(handicap);
    checkGolfer(golfer);
    const r = REFS.get(`${club}|${golfer}`);
    if (!r) return null;
    let best = null;
    for (const [band, yd] of r.bands) {
      const d = Math.abs(handicap - band);
      if (best === null || d < best.d || (d === best.d && band < best.band)) best = { d, band, yd };
    }
    return {
      yd: best.yd, band: best.band, source: r.source, sourceId: r.source_id, note: r.note,
      label: `Shot Scope, ${best.band} handicaps`,
    };
  }

  /** Shot Scope's carry as a line over handicap 0 to 30. Past the last published band the line runs on, "modeled". */
  function carryByHandicap(club, handicap, golfer) {
    if (!CLUBS.includes(club)) throw new ValueError(`club must be one of the 004 clubs, got ${club}`);
    checkHandicap(handicap);
    checkGolfer(golfer);
    const r = REFS.get(`${club}|${golfer}`);
    if (!r) return null;
    const pts = r.bands;
    for (const [h, v] of pts) if (handicap === h) return { yd: v, basis: "measured", sourceId: r.source_id };
    const i = pts.findIndex(([h]) => handicap < h);
    const [h0, v0] = i < 0 ? pts[pts.length - 2] : pts[i - 1];
    const [h1, v1] = i < 0 ? pts[pts.length - 1] : pts[i];
    return { yd: v0 + ((v1 - v0) * (handicap - h0)) / (h1 - h0), basis: i < 0 ? "modeled" : "interpolated", sourceId: r.source_id };
  }

  return {
    golfers: GOLFERS,
    clubs: data.clubs,
    clubIds: CLUBS,
    clubName: (id) => CLUB[id].name,
    bogeyHandicapMen: data.bogey_handicap_men,
    speedPoints: POINTS,
    references: data.references,
    ranges: data.ranges,
    driverSpeed,
    bagTable,
    referenceCarry,
    carryByHandicap,
    flagFor,
    clubSpeed,
  };
}

/** Fetch data/gapping.json next to this module. */
export async function loadGappingData(baseUrl = new URL("data/", import.meta.url)) {
  const url = new URL("gapping.json", baseUrl);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`could not load ${url}: HTTP ${res.status}`);
  return res.json();
}
