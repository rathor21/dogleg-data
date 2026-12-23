/*
 * The aim sandbox's inputs and its web address. No page access, so the checks can use it in node.
 *
 * Address keys: g preset, h handicap, d distance in yards, u=metric, gw and gd green width and depth,
 * px and py pin, hz hazards ("water:right:3:40,bunker:short:0:6:20" or "none"), ax and ay the reader's aim,
 * r short-to-long over side-to-side, ol and od the reader's own spread. All lengths are yards from the
 * green's middle.
 */

export const PRESET_LABEL = {
  "water-right-pin-right": "Water right, pin right",
  "water-left-pin-left": "Water left, pin left",
  "bunker-short-pin-front": "Bunker short, front pin",
  "long-narrow-water-short": "Long green, water short",
  "open-green": "Open green, middle pin",
};
export const DISTANCE_YD = [60, 220];

const parseHazards = (s) => (s === "none" ? [] : s.split(",").map((part) => {
  const b = part.split(":");
  if (b.length < 4) throw new Error("bad hazard");
  return { kind: b[0], side: b[1], gap_yd: Number(b[2]), width_yd: Number(b[3]), length_yd: b.length > 4 && b[4] !== "" ? Number(b[4]) : null };
}));
const hazardText = (hz) => (hz.length ? hz.map((z) => [z.kind, z.side, z.gap_yd, z.width_yd, ...(z.length_yd === null ? [] : [z.length_yd])].join(":")).join(",") : "none");

/** The inputs in an address, with a sentence in notes for each one the page could not use. The handicap is dd.js's job. */
export function readAddress(search, D) {
  const p = new URLSearchParams(search);
  const notes = [];
  const num = (k, lo = -Infinity, hi = Infinity) => {
    if (!p.get(k)) return null;
    const v = Number(p.get(k));
    if (Number.isFinite(v) && v >= lo && v <= hi) return v;
    notes.push(`This link has a number we cannot use (${k}=${p.get(k)}), so the page shows the usual one.`);
    return null;
  };
  const g = p.get("g");
  if (g && !D.presets[g]) notes.push(`We have no green called "${g}", so this is ${PRESET_LABEL[D.defaults.g].toLowerCase()}.`);
  const S = {
    g: D.presets[g] ? g : D.defaults.g, h: D.defaults.h, d: num("d", ...DISTANCE_YD) ?? D.defaults.d, metric: p.get("u") === "metric",
    gw: num("gw", 15, 45), gd: num("gd", 15, 45), px: num("px"), py: num("py"), hz: null,
  };
  if (p.has("hz")) {
    try { S.hz = parseHazards(p.get("hz")); } catch { notes.push("We could not read the hazards in this link, so the page shows the usual ones."); }
  }
  const [ax, ay] = [num("ax"), num("ay")];
  S.aim = ax !== null && ay !== null ? [ax, ay] : null;
  S.r = num("r", 2, 3.5) ?? D.ratio_default;
  const [ol, od] = [num("ol", 1, 40), num("od", 1, 40)];
  S.own = ol !== null && od !== null ? [ol, od] : null;
  return { S, notes };
}

export function address(S, D) {
  const p = new URLSearchParams();
  const put = (k, v) => p.set(k, String(v));
  put("g", S.g);
  put("h", S.h);
  put("d", +S.d.toFixed(2));
  if (S.metric) put("u", "metric");
  for (const k of ["gw", "gd", "px", "py"]) if (S[k] !== null) put(k, S[k]);
  if (S.hz !== null) put("hz", hazardText(S.hz));
  if (S.aim) { put("ax", +S.aim[0].toFixed(1)); put("ay", +S.aim[1].toFixed(1)); }
  if (S.r !== D.ratio_default) put("r", S.r);
  if (S.own) { put("ol", S.own[0]); put("od", S.own[1]); }
  return p.toString();
}

export const isDrawn = (S) => [S.gw, S.gd, S.px, S.py, S.hz].some((v) => v !== null);

export function usePreset(S, g = S.g) {
  Object.assign(S, { g, gw: null, gd: null, px: null, py: null, hz: null, aim: null });
}

/** The green the inputs describe. Throws when a drawn green does not work. */
export function holeFor(S, M, D) {
  const base = D.presets[S.g];
  return M.makeHole(S.gw ?? base.width_yd, S.gd ?? base.depth_yd, [S.px ?? base.pin[0], S.py ?? base.pin[1]], S.hz ?? base.hazards);
}

/** An aim held inside the box the model searches. */
export function holdAim(aim, hole, M) {
  const [bx, by] = M.searchBox(hole);
  return [Math.max(-bx, Math.min(bx, aim[0])), Math.max(-by, Math.min(by, aim[1]))];
}
