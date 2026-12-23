/*
 * The words on the first screen of the ball flight lab, as pure functions: a computed shot in,
 * text out, no page access. ui.js puts them on screen and scripts/design/lab-check.mjs reads them.
 *
 * c is what store.compute() returns. Every value here is in the display frame: right is right of
 * the target line for both hands.
 */
import { DEG, FT_PER_YD } from "./tiles.js";

export const side = (v) => (v > 0 ? "right" : "left");
const plural = (n, word) => `${n} ${word}${n === "1" ? "" : "s"}`;

/** Whole yards, with one decimal under 1 so a small number never reads as none. */
export const yards = (v) => (Math.abs(v) < 0.95 ? Math.abs(v).toFixed(1) : String(Math.round(Math.abs(v))));

/** An angle as { num: "4.0°", word: "left" }. */
export function angle(v, ends = ["left", "right"], zero = "straight") {
  const num = Math.abs(v).toFixed(1);
  return { num: num + DEG, word: Number(num) === 0 ? zero : ends[v > 0 ? 1 : 0] };
}

export function createWords(model) {
  const ON_LINE = model.data.model.classify.on_line_yd;
  const clubName = (id) => model.clubs.find((c) => c.id === id).name;
  const curves = (c) => c.s.classification.shape !== "straight" && Math.abs(c.values.curve_yd.disp) >= 0.05;
  const onLine = (v) => Math.abs(v) < ON_LINE;
  const finish = (v) => (onLine(v) ? "On line" : `${yards(v)} yd ${side(v)}`);

  /** Why it curves, or why it does not, in one sentence. */
  function cause(c) {
    if (!c.s.classification) return "The ball goes into the ground. Add loft or hit up more.";
    const gap = c.values.face_to_path_deg.disp;
    const far = Math.abs(gap).toFixed(1);
    const strike = c.values.strike_toe_mm.disp;
    if (curves(c)) {
      const way = side(c.values.curve_yd.disp);
      if (far !== "0.0" && side(gap) === way) return `The face points ${far} degrees ${way} of the path, so the ball curves ${way}.`;
      return `A strike toward the ${strike > 0 ? "toe" : "heel"} puts spin on the ball that curves it ${way}.`;
    }
    if (Math.abs(strike) >= 0.5 && far !== "0.0") return "The off-center strike cancels most of the curve the face would give.";
    if (far !== "0.0") return `The face points ${far} degrees ${side(gap)} of the path. The gap is small, so the ball flies close to straight.`;
    const start = angle(c.values.path_deg.disp);
    if (start.word === "straight") return "The face and the path both point at the target, so the ball flies straight.";
    return `The face and the path both point ${start.num.replace(DEG, "")} degrees ${start.word}, so the ball starts ${start.word} and does not curve.`;
  }

  /** The answer: the shot's name, the number for the red tile, and the lines under it. */
  function answer(c, st) {
    const cl = c.s.classification;
    const player = { pga: "a PGA Tour player", lpga: "an LPGA Tour player", amateur: "an average amateur" }[st.player];
    const club = clubName(st.club).toLowerCase();
    const source = `Estimate for ${player}, ${st.hand === "l" ? "left-handed, " : ""}with a ${club} at ${Math.round(st.clubSpeed)} mph. It comes from our model, fitted to TrackMan averages.`;
    if (!cl) return { name: "No carry", big: "0", unit: "yards in the air, an estimate", cause: cause(c), finish: "The ball never leaves the ground.", source };
    const curve = c.values.curve_yd.disp;
    const off = c.values.side_yd.disp;
    const out = { name: cl.name, cause: cause(c), source };
    if (curves(c)) [out.big, out.unit] = [yards(curve), `${yards(curve) === "1" ? "yard" : "yards"} of curve to the ${side(curve)}, an estimate`];
    else if (onLine(off)) [out.big, out.unit] = ["On line", "By our estimate the ball finishes within a yard of the target line."];
    else [out.big, out.unit] = [yards(off), `${yards(off) === "1" ? "yard" : "yards"} ${side(off)} of the target line, an estimate`];
    out.finish = `It carries ${plural(yards(c.s.flight.carry), "yard")} and finishes ${onLine(off) ? "on" : `${plural(yards(off), "yard")} ${side(off)} of`} the target line.`;
    return out;
  }

  /** Which hand the picture is for. Nothing for a right-handed golfer. */
  const handLine = (hand) => (hand === "l" ? "The picture shows a left-handed golfer's shot." : "");

  const drawn = (c, extra) => ({ x: c.rangeShot.x, y: c.rangeShot.y, z: c.rangeShot.z, t: c.rangeShot.t, ...extra });

  /**
   * Data for the map and the side view in js/pictures/flight.js.
   * last is the shot before this one, a is the shot kept in Compare ({ shot, name, off }).
   */
  function picture(c, { last = null, a = null } = {}) {
    const cl = c.s.classification;
    const off = c.values.side_yd.disp;
    if (!cl) return { alt: "Map from above. The ball does not carry.", shots: [], tiles: [] };
    const start = angle(c.values.launch_dir_deg.disp);
    const shots = [drawn(c, { color: "red" })];
    let tiles;
    if (a) {
      shots.push({ ...a.shot, color: "blue" });
      tiles = [
        { at: "finish", value: finish(off), label: `Shot B: ${cl.name}`, color: "red" },
        { at: "finish", shot: 1, value: finish(a.off), label: `Shot A: ${a.name}`, color: "blue" },
      ];
    } else {
      const bends = curves(c);
      tiles = [
        { at: "finish", value: finish(off), label: "Finishes" },
        ...(bends ? [{ at: "curve", value: `${yards(c.values.curve_yd.disp)} yd ${side(c.values.curve_yd.disp)}`, label: "Curves" }] : []),
        { at: "start", value: start.word === "straight" ? "On line" : `${start.num} ${start.word}`, label: "Starts" },
      ];
      if (last) { shots.push({ ...last, color: "last" }); tiles.push({ at: "finish", shot: 1, label: "Last shot" }); }
    }
    const said = (name, o) => `${name} finishes ${onLine(o) ? "on the target line" : `${plural(yards(o), "yard")} ${side(o)} of the target line`}`;
    return {
      alt: a
        ? `Map of two shots from above. ${said(`Shot A, a ${a.name.toLowerCase()},`, a.off)}. ${said(`Shot B, a ${cl.name.toLowerCase()},`, off)}.`
        : `Map of the shot from above. ${said(`The ball starts ${start.word === "straight" ? "at the target" : `${start.num.replace(DEG, "")} degrees ${start.word}`}${curves(c) ? `, curves ${plural(yards(c.values.curve_yd.disp), "yard")} ${side(c.values.curve_yd.disp)}` : ""} and`, off)}.`,
      shots, tiles, curve: !a && curves(c),
    };
  }

  /** The same shot from the side. */
  function sidePicture(c) {
    if (!c.s.classification) return { alt: "Side view. The ball does not carry.", shots: [], tiles: [] };
    const [launch, land, peak] = [`${c.values.launch_deg.disp.toFixed(1)}${DEG}`, `${c.values.land_angle_deg.disp.toFixed(1)}${DEG}`, `${Math.round(c.s.flight.maxHeight * FT_PER_YD)} ft`];
    return {
      alt: `Side view. The ball launches at ${launch.replace(DEG, " degrees")}, peaks at ${peak.replace("ft", "feet")}, lands at ${land.replace(DEG, " degrees")} and carries ${Math.round(c.s.flight.carry)} yards.`,
      shots: [drawn(c, { color: "red" })],
      tiles: [
        { at: "peak", value: peak, label: "Peak height" },
        { at: "start", value: launch, label: "Launch angle" },
        { at: "finish", value: land, label: "Landing angle" },
      ],
    };
  }

  /** The tiles range.js pins to a shot: its peak and where it lands. */
  function rangeTiles(c, tag = "") {
    const cl = c.s.classification;
    if (!cl) return { peak: null, land: { value: "No carry", label: "Into the ground" } };
    return {
      peak: tag ? null : { value: `${Math.round(c.s.flight.maxHeight * FT_PER_YD)} ft`, label: "High" },
      land: { value: finish(c.values.side_yd.disp), label: tag ? `Shot ${tag}: ${cl.name}` : `Finishes, ${Math.round(c.s.flight.carry)} yd carry` },
    };
  }

  /** One line for a screen reader. */
  function spoken(c) {
    if (!c.s.classification) return "No carry. The ball goes into the ground.";
    const a = answer(c, { player: "pga", hand: "r", club: "7i", clubSpeed: 0 });
    return `${a.name}. ${a.cause} ${a.finish}`;
  }

  return { answer, handLine, picture, sidePicture, rangeTiles, spoken, finish };
}
