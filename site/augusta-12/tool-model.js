/*
 * Numbers for the aim tool on Augusta's 12th, read from the tables that analysis/003-augusta-12/export.py
 * wrote (data/003_sandbox_grids.json). It looks numbers up and never works out new ones. No page access.
 *
 * Yards from the tee: y is the carry and x is right of the center flag's line.
 */

export const PINS = ["left", "center", "sunday"];
const CARRY_YD = [120, 200];

// From analysis/003-augusta-12: model.mishit_mixture_params, one standard deviation of a solid shot [short to
// long, side to side], the spread that scored the tables, and
// data.py's MISHIT_PCT, MISHIT_SHORT_FRAC, BANK_ROLLBACK_YD and LONG_TROUBLE_BUFFER_YD. The exports leave them
// out. They place the dots in the picture and feed no number on the page.
const SPREAD = {
  0: [17.518322459369994, 7.007328983747997], 5: [19.171040162021235, 7.668416064808494], 10: [22.323949083646106, 8.929579633458442],
  15: [23.761581654881, 9.5046326619524], 20: [27.49182455362781, 10.996729821451124],
};
const MISHITS = { 0: 0.0625, 5: 0.1, 10: 0.15, 15: 0.225, 20: 0.3125 };
const MISHIT_SHORT_YD = 0.25 * 155;
const BANK_YD = 8;
const LEDGE_YD = 6;

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

// The same steps as export.py: hold the value inside the table, then read between the four nearest cells.
function slot(axis, value) {
  const v = clamp(value, axis[0], axis[axis.length - 1]);
  const step = axis[1] - axis[0];
  const i = Math.min(Math.floor((v - axis[0]) / step), axis.length - 2);
  return [i, clamp((v - axis[i]) / step, 0, 1)];
}
function between(grid, [r, rf], [c, cf]) {
  const row = (k) => grid[k][c] + (grid[k][c + 1] - grid[k][c]) * cf;
  return row(r) + (row(r + 1) - row(r)) * rf;
}

/** The nearest handicap we have numbers for: 0, 5, 10, 15 or 20. */
export const nearestTier = (h, grids) => grids.tiers.reduce((a, b) => (Math.abs(b - h) < Math.abs(a - h) ? b : a));

export function createHole(grids, geometry) {
  const { far_bank: far, near_bank: near } = geometry.creek;
  const slope = (far.at(-1)[1] - far[0][1]) / (far.at(-1)[0] - far[0][0]);
  const line = (points) => (x) => points[0][1] + slope * (x - points[0][0]);
  // The export's far bank is the front edge of the green, and near_bank is one creek's width from it. On the real
  // hole the mown bank lies between the green and the water. The model scores both as one band, so only the
  // drawing needs the order: green, bank, creek, fairway.
  const front = line(far);
  const bank = (x) => front(x) - BANK_YD;
  const creek = (x) => bank(x) - (front(x) - line(near)(x));
  const backAt = geometry.green.filter(([x, y]) => y > front(x) + 1)[0];
  const back = (x) => backAt[1] + slope * (x - backAt[0]);
  const bunkers = geometry.bunkers.map((b) => { const xs = b.polygon.map((p) => p[0]); return { x: [Math.min(...xs), Math.max(...xs)], front: b.name === "front", deep: Math.abs(b.polygon.at(-1)[1] - b.polygon[0][1]) }; });
  const wide = Math.max(...geometry.green.map((p) => p[0]));

  const cell = (tier, pin, wind) => grids.cells[`${tier}|${pin}|${wind ? 1 : 0}`];

  return {
    front, bank, creek, back, ledge: (x) => back(x) + bunkers.find((b) => !b.front).deep + LEDGE_YD,

    /** The model's best aim: { at: [x, y], score, flag, saved, toss }. flag is the
     *  score at the flag. saved is against aiming at the flag. */
    best(tier, pin, wind) {
      const { optimum: o, score_at_pin: flag } = cell(tier, pin, wind);
      const p = grids.pins[pin];
      return { at: [p.x + o.lateral_offset_yd, p.y + o.carry_adjustment_yd], score: o.score, flag, saved: flag - o.score, toss: flag - o.score <= grids.tossup_threshold_strokes };
    },
    /** What an aim gives: { score, green, water, short }. */
    look(tier, pin, wind, [x, y]) {
      const p = grids.pins[pin], c = cell(tier, pin, wind);
      const r = slot(grids.axes.carry_adjustment_yd, y - p.y), k = slot(grids.axes.lateral_offset_yd, x - p.x);
      // The export scores the flag on a finer grid. Use that number, so every part of the page agrees.
      const atFlag = Math.hypot(x - p.x, y - p.y) < 0.05;
      return { score: atFlag ? c.score_at_pin : between(c.score, r, k), green: between(c.p_green, r, k), water: between(c.p_water, r, k), short: between(c.p_short, r, k) };
    },
    /** Where an aim may go: 120 to 200 yards of carry and 20 either side, held to what the table covers for this flag. */
    limits(pin) {
      const p = grids.pins[pin];
      const { lateral_offset_yd: a, carry_adjustment_yd: b } = grids.axes;
      return { x: [p.x + a[0], p.x + a.at(-1)], y: [Math.max(CARRY_YD[0], p.y + b[0]), Math.min(CARRY_YD[1], p.y + b.at(-1))] };
    },
    /** The spread behind the dots. In wind the ball also lands down[1] yards shorter. */
    spread(tier, wind) {
      const k = wind ? grids.wind.dispersion_inflation : 1;
      return { deep: SPREAD[tier][0] * k, side: SPREAD[tier][1] * k, mishit: { share: MISHITS[tier], short: MISHIT_SHORT_YD }, down: wind ? grids.wind.carry_penalty_yd : 0 };
    },
    /** What a ball at [x, y] finds, by the rules in model.py's region_at. The bank counts as water. */
    region(x, y) {
      if (y >= front(x) && y <= back(x)) return Math.abs(x) <= wide ? "green" : "rough";
      const sand = (b) => x >= b.x[0] && x <= b.x[1];
      if (y < front(x)) {
        if (bunkers.some((b) => b.front && sand(b) && y >= front(x) - b.deep)) return "sand";
        return y >= creek(x) ? "water" : "short";
      }
      if (bunkers.some((b) => !b.front && sand(b) && y <= back(x) + b.deep)) return "sand";
      return y > this.ledge(x) ? "azaleas" : "rough";
    },
  };
}

// ---------------------------------------------------------------- the web address: p flag, w=1 wind, ax and ay the aim

export function readAddress(search) {
  const p = new URLSearchParams(search);
  const num = (k) => (p.get(k) && Number.isFinite(Number(p.get(k))) ? Number(p.get(k)) : null);
  const [ax, ay] = [num("ax"), num("ay")];
  return { pin: PINS.includes(p.get("p")) ? p.get("p") : "sunday", wind: p.get("w") === "1", aim: ax !== null && ay !== null ? [ax, ay] : null };
}
export function address({ h, pin, wind, aim }) {
  const p = new URLSearchParams({ h, p: pin });
  if (wind) p.set("w", "1");
  if (aim) { p.set("ax", String(+aim[0].toFixed(1))); p.set("ay", String(+aim[1].toFixed(1))); }
  return p.toString();
}
