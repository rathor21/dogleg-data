/*
 * The nine-window swings for every club. windows.json holds the 7-iron. For any other club this file solves
 * the same definition with the same model: three heights against the club's normal straight shot, and a draw
 * or a fade that curves a set share of its carry and still lands on the target line (windows.json targets).
 * A tour player's short iron cannot fly 25 percent higher than normal, so there the high row comes down
 * 3 percent at a time until all three shapes have a swing.
 *
 *   const recipe = createRecipes(model);
 *   recipe(club, player, key)   { clubSpeed, attack, path, face, dynLoft, spinTrim }, right-handed.
 */
export function createRecipes(model) {
  const { players, targets } = model.windows;
  const kept = new Map();

  /** One window, or null when no swing reaches it. share is its height against the normal shot. */
  function solve(club, player, shape, share) {
    const base = model.idealDelivery(club, player);
    const swing = ([h, path, face]) => ({ ...base, club, path, face, dynLoft: base.dynLoft + h, attack: base.attack + targets.attack_per_loft * h, lie: 0, strikeToe: 0, strikeUp: 0 });
    const fly = (v) => model.shot(model.clampToDomain(swing(v)));
    const wanted = share * fly([0, 0, 0]).flight.maxHeight;
    const bend = targets.curve_frac[shape];
    // How far off a swing is: height, finish and curve, all in yards.
    const miss = (v) => {
      const s = fly(v);
      return [s.flight.maxHeight - wanted, model.metricValue("side_yd", s), model.metricValue("curve_yd", s) - bend * s.flight.carry];
    };
    const free = bend ? 3 : 1; // a straight shot has no path or face to find
    const v = [0, -bend * 90, -bend * 40];
    for (let round = 0; ; round++) {
      if (round === 14 || !v.every((x) => Math.abs(x) < 25)) return null;
      const now = miss(v);
      if (now.slice(0, free).every((m) => Math.abs(m) < 0.05)) break;
      // Newton's method: the slope of each miss from a small step of each number.
      const rows = Array.from({ length: free }, (_, r) => [r]);
      for (let k = 0; k < free; k++) {
        const near = [...v];
        near[k] += 0.05;
        miss(near).slice(0, free).forEach((m, r) => { rows[r][k] = (m - now[r]) / 0.05; });
      }
      rows.forEach((row, r) => { row[free] = -now[r]; });
      for (let k = 0; k < free; k++) {
        const top = rows.slice(k).reduce((a, b) => (Math.abs(b[k]) > Math.abs(a[k]) ? b : a));
        rows.splice(rows.indexOf(top), 1);
        rows.splice(k, 0, top);
        for (const row of rows) if (row !== top) { const f = row[k] / top[k]; for (let c = k; c <= free; c++) row[c] -= f * top[c]; }
      }
      rows.forEach((row, k) => { v[k] += Math.min(4, Math.max(-4, row[free] / row[k])); });
    }
    const { clubSpeed, attack, path, face, dynLoft, spinTrim } = model.clampToDomain(swing(v));
    return { clubSpeed, attack, path, face, dynLoft, spinTrim };
  }

  function solveRow(club, player, height) {
    for (let share = targets.heights[height]; share > 0.6; share -= 0.03) {
      const row = Object.keys(targets.curve_frac).map((shape) => [`${height}_${shape}`, solve(club, player, shape, share)]);
      if (row.every(([, swing]) => swing)) return Object.fromEntries(row);
    }
    throw new Error(`no ${height} window for ${club}, ${player}`);
  }

  function fromFile(player, key) {
    const { delivery: d, spin_trim } = players[player][key];
    return { clubSpeed: d.club_speed_mph, attack: d.attack_deg, path: d.path_deg, face: d.face_deg, dynLoft: d.dyn_loft_deg, spinTrim: spin_trim };
  }

  return function recipe(club, player, key) {
    if (club === "7i") return fromFile(player, key);
    const height = key.split("_")[0];
    const id = `${club} ${player} ${height}`;
    if (!kept.has(id)) kept.set(id, solveRow(club, player, height));
    return kept.get(id)[key];
  };
}
