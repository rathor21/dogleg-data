/*
 * Per-club carry on a standard day and today, browser port of
 * analysis/005-weather-carry/carry.py. The 004 model (../ball-flight/flight.js)
 * flies each club's preset delivery through two airs; weather changes the air,
 * not the swing, so the launch is the same in both.
 */
import { conditions, STANDARD_DAY } from "./air.js";

/** carry.preset_launch: the preset delivery's launch, as presets.fly computes it. */
export function presetLaunch(model, club, player, clubSpeed) {
  let p = model.preset(club, player);
  if (clubSpeed !== undefined && clubSpeed !== null) p = model.scaleSpeed(p, clubSpeed);
  return model.deliver(p.clubSpeed, p.attack, p.path, p.face, p.dynLoft, p.club, { spinTrim: p.spinTrim });
}

export function fly(model, ln, air) {
  return model.simulate(ln.ballSpeedMph, ln.launchDeg, ln.launchDirDeg, ln.spinRpm, ln.spinAxisDeg, {
    air: { density: air.density, viscosity: air.viscosity },
  });
}

/**
 * carry.club_table. cond is {tempF, elevFt, rh, stationPa, altimeterInHg};
 * clubSpeeds maps a club id to a club speed in mph. Rows carry the Python keys
 * plus `flights` = {standard, today} when keepFlights is set (for the side view).
 */
export function clubTable(model, player, cond, clubSpeeds = {}, keepFlights = null) {
  const today = conditions(cond);
  const rows = [];
  for (const { id: club } of model.clubs) {
    const ln = presetLaunch(model, club, player, clubSpeeds[club]);
    const fs = fly(model, ln, STANDARD_DAY);
    const ft = fly(model, ln, today);
    const change = ft.carry - fs.carry;
    const row = { club, standard_yd: fs.carry, today_yd: ft.carry, change_yd: change, change_pct: (100.0 * change) / fs.carry };
    if (keepFlights === club) row.flights = { standard: fs, today: ft, launch: ln };
    rows.push(row);
  }
  return { air: today, rows };
}
