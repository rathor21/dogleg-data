/*
 * Every number the ball flight lab shows: labels, units, the words beside a value, the slider
 * settings, and the rows of the "Every number" fold.
 *
 * Values are in the display frame (positive is right of the target line for both hands). Target
 * ranges come from model.idealBands in the right-handed frame, so a lateral range is mirrored
 * here for a left-handed golfer.
 */

export const MINUS = "−";
/** Heights show in feet. The model and the data stay in yards. */
export const FT_PER_YD = 3;
export const DEG = "°";

const LR = ["left", "right"];
const zero = (v, tol) => Math.abs(v) < tol;

/** "closed face takes 1.5° off", when the face has moved the loft off the slider's. */
export function loftNote(effective, entry) {
  const delta = effective - entry.input;
  if (!(Math.abs(delta) >= 0.05)) return "";
  return `${entry.faceToPathRh < 0 ? "closed face takes" : "open face adds"} ${Math.abs(delta).toFixed(1)}${DEG}${delta < 0 ? " off" : ""}`;
}

/** "the lie moves it 1.3° right", when the lie or the strike has moved the face off the slider's. */
function faceNote(effective, entry) {
  const delta = effective - entry.input;
  if (!(Math.abs(delta) >= 0.05)) return "";
  const lie = Math.abs(entry.lie || 0) >= 0.05;
  const strike = Math.abs(entry.strikeToe || 0) >= 0.5;
  const who = lie && strike ? "the lie and the strike move" : lie ? "the lie moves" : "the strike moves";
  return `${who} it ${Math.abs(delta).toFixed(1)}${DEG} ${delta > 0 ? "right" : "left"}`;
}

// words(rh, disp, entry) returns the few words under the value. rh is the value in the frame the
// model runs in, where a positive path is in-to-out and a positive face is open for both hands.
// ends: what a value below and above zero is called. It then shows without a sign: "4.0° left".
// plain: what the number is, for a golfer who has not seen a launch monitor.
// about: what a number with no target range is, for the sources fold.
// slider: { stateKey, step, dom, first, label, plain }. stateKey is the key in the page state, dom
// the key in model.domain. first marks the four on the first screen.
export const METRICS = {
  club_speed_mph: { label: "Club speed", unit: "mph", dec: 1,
    slider: { stateKey: "clubSpeed", step: 1, dom: "club_speed_mph", dec: 0, first: true } },
  attack_deg: { label: "Attack angle", unit: DEG, dec: 1, ends: ["down", "up"], none: "level", plain: "the club moving down or up at the ball",
    slider: { stateKey: "attack", step: 0.5, dom: "attack_deg", first: true } },
  path_deg: { label: "Club path", unit: DEG, dec: 1, lateral: true, ends: LR, none: "straight", plain: "the way the club swings",
    words: (rh) => (zero(rh, 0.05) ? "" : rh > 0 ? "in-to-out" : "out-to-in"),
    slider: { stateKey: "path", step: 0.5, dom: "path_deg", first: true } },
  // The table shows the face at the impact point, as TrackMan would measure it. The slider sets the
  // face before the lie and the bulge of an off-center strike move it.
  face_deg: { label: "Face angle", unit: DEG, dec: 1, lateral: true, ends: LR, none: "straight", plain: "the way the face points",
    words: (rh, d, e) => faceNote(d, e) || (zero(rh, 0.05) ? "" : rh > 0 ? "open to the target" : "closed to the target"),
    slider: { stateKey: "face", step: 0.5, dom: "face_deg", first: true } },
  face_to_path_deg: { label: "Face to path", unit: DEG, dec: 1, lateral: true, ends: LR, none: "square", plain: "the face measured from the path",
    words: (rh) => (zero(rh, 0.05) ? "" : rh > 0 ? "open to the path" : "closed to the path") },
  // The table shows the effective loft, as TrackMan would measure it. The slider sets the loft with the
  // face square to the path, and opening or closing the face moves the effective loft off it.
  dyn_loft_deg: { label: "Dynamic loft", unit: DEG, dec: 1, plain: "the loft at the ball", words: (rh, d, e) => loftNote(d, e),
    slider: { stateKey: "dynLoft", step: 0.5, dom: "dyn_loft_deg", label: "Dynamic loft", plain: "with the face square to the path" } },
  spin_loft_deg: { label: "Spin loft", unit: DEG, dec: 1, plain: "the angle between the face and the swing" },
  // The toe is the toe for both hands, so none of the next three is lateral.
  lie_deg: { label: "Lie at impact", unit: DEG, dec: 1, ends: ["toe down", "toe up"], none: "as at address", plain: "the club tipped from its address lie",
    about: "The change of lie at impact from the club's address lie. Toe up opens the face by about the tangent of the loft per degree and toe down closes it, so a wedge moves most and a driver least. It is geometry and has no target.",
    slider: { stateKey: "lie", step: 0.5, dom: "lie_deg" } },
  strike_toe_mm: { label: "Strike, heel to toe", unit: "mm", dec: 0, ends: ["heel", "toe"], none: "center",
    about: "Where the ball meets the face, in millimeters from the center. A toe strike adds draw spin and a heel strike fade spin, about 0.47 rpm per mm per mph of ball speed, from TrackMan's published examples. On a driver or fairway wood the bulge of the face opens it at the toe and closes it at the heel, 2 degrees per 10 mm. Any strike off center costs ball speed. Modeled. Zero is the typical strike of the player type.",
    slider: { stateKey: "strikeToe", step: 1, dom: "strike_toe_mm" } },
  strike_up_mm: { label: "Strike, low to high", unit: "mm", dec: 0, ends: ["low", "high"], none: "center",
    about: "Where the ball meets the face, in millimeters above or below the center. On a driver or fairway wood the roll of the face adds loft above center, 2 degrees per 10 mm, and a high strike takes backspin off, so the ball launches higher with less spin. A low strike does the reverse. Irons and hybrids have a flat face, so only the lost ball speed counts. Modeled. Zero is the typical strike of the player type.",
    slider: { stateKey: "strikeUp", step: 1, dom: "strike_up_mm" } },
  ball_speed_mph: { label: "Ball speed", unit: "mph", dec: 1 },
  smash: { label: "Smash factor", unit: "", dec: 2, plain: "ball speed divided by club speed" },
  launch_deg: { label: "Launch angle", unit: DEG, dec: 1, plain: "how high the ball starts" },
  launch_dir_deg: { label: "Launch direction", unit: DEG, dec: 1, lateral: true, ends: LR, none: "on line", plain: "where the ball starts" },
  spin_rpm: { label: "Spin rate", unit: "rpm", dec: 0, grouped: true },
  spin_axis_deg: { label: "Spin axis", unit: DEG, dec: 1, lateral: true, ends: LR, none: "level", plain: "the tilt of the spin, which curves the ball" },
  gear_side_rpm: { label: "Side spin from the strike", unit: "rpm", dec: 0, lateral: true, grouped: true, ends: LR, none: "",
    about: "Side spin a heel or toe strike adds (the horizontal gear effect). The model adds it as a vector to the spin the face and path give, so the spin rate and the spin axis both move. Modeled on TrackMan's published examples." },
  gear_back_rpm: { label: "Backspin from the strike", unit: "rpm", dec: 0, signed: true, grouped: true,
    about: "Backspin a strike above or below center adds on a driver or fairway wood (the vertical gear effect). Below zero is less backspin. Irons and hybrids get none. Modeled, 1.75 times the side effect for the same distance from center." },
  max_height_yd: { label: "Peak height", unit: "ft", dec: 0 }, // value and range are converted to feet by state.compute
  land_angle_deg: { label: "Landing angle", unit: DEG, dec: 1 },
  carry_yd: { label: "Carry", unit: "yd", dec: 0 },
  total_yd: { label: "Carry and roll", unit: "yd", dec: 0,
    about: "The carry plus a roll that the model estimates from the landing angle and speed." },
  curve_yd: { label: "Curve", unit: "yd", dec: 1, lateral: true, ends: LR, none: "", plain: "how far the ball bends from where it starts" },
  side_yd: { label: "Finish", unit: "yd", dec: 1, lateral: true, ends: LR, none: "on line", plain: "how far from the target line it lands" },
};

/** Slider metrics in the order the sliders appear. */
export const SLIDER_METRICS = ["path_deg", "face_deg", "attack_deg", "club_speed_mph", "dyn_loft_deg", "lie_deg", "strike_toe_mm", "strike_up_mm"];

// The result first, then what made it.
const GROUPS = {
  "The flight": ["curve_yd", "side_yd", "carry_yd", "total_yd", "max_height_yd", "land_angle_deg"],
  "The ball": ["launch_deg", "spin_rpm", "launch_dir_deg", "spin_axis_deg", "ball_speed_mph", "smash", "gear_side_rpm", "gear_back_rpm"],
  "The club": ["face_to_path_deg", "path_deg", "face_deg", "club_speed_mph", "attack_deg", "dyn_loft_deg", "spin_loft_deg", "lie_deg", "strike_toe_mm", "strike_up_mm"],
};

export function fmt(v, dec, signed, grouped) {
  let s = Math.abs(v).toFixed(dec);
  if (Number(s) === 0) return (0).toFixed(dec);
  if (grouped) s = Number(s).toLocaleString("en-US", { maximumFractionDigits: dec });
  if (v < 0) return MINUS + s;
  return (signed ? "+" : "") + s;
}

const unitText = (m) => (m.unit === DEG ? DEG : m.unit ? " " + m.unit : "");

/** A value the way a golfer says it: "4.0° left", "92.0 mph", "2,410 rpm". dec replaces the metric's own decimals. */
export function show(metric, v, dec) {
  const m = METRICS[metric];
  const d = dec ?? m.dec;
  if (!m.ends) return fmt(v, d, m.signed, m.grouped) + unitText(m);
  const num = fmt(Math.abs(v), d, false, m.grouped) + unitText(m);
  const word = Number(Math.abs(v).toFixed(d)) === 0 ? m.none : m.ends[v > 0 ? 1 : 0];
  return word ? `${num} ${word}` : num;
}

/** The band in the display frame: a lateral band is mirrored for a left-handed golfer. */
function displayBand(metric, band, hand) {
  if (!band) return null;
  if (hand === "l" && METRICS[metric].lateral) {
    return { ...band, lo: band.hi === null ? null : -band.hi, hi: band.lo === null ? null : -band.lo };
  }
  return band;
}

function statusOf(band, value) {
  const eps = 1e-9;
  if (band.lo !== null && value < band.lo - eps) return "below";
  if (band.hi !== null && value > band.hi + eps) return "above";
  return "in";
}

/** The target range in words: "2.0° left to 2.0° right", "3.0° to 5.0° up". */
function rangeText(metric, band) {
  const m = METRICS[metric];
  const { lo, hi } = band;
  if (lo === null) return `up to ${show(metric, hi)}`;
  if (hi === null) return `${show(metric, lo)} or more`;
  if (m.ends && lo < 0 && hi <= 0) return `${fmt(-hi, m.dec)}${unitText(m)} to ${show(metric, lo)}`;
  if (m.ends && lo < 0) return `${show(metric, lo)} to ${show(metric, hi)}`;
  return `${fmt(lo, m.dec, false, m.grouped)}${m.unit === DEG ? DEG : ""} to ${show(metric, hi)}`;
}

/** Where a value sits against its target, in words. */
function statusText(metric, band, value) {
  const st = statusOf(band, value);
  if (st === "in") return "in range";
  const { ends } = METRICS[metric];
  if (ends) return `too far ${ends[st === "above" ? 1 : 0]}`;
  return st === "above" ? "above range" : "below range";
}

const small = (t) => (t ? `<small>${t}</small>` : "");

/** The table in "Every number": one <tbody> for the flight, the ball and the club. */
export function numberRows(c, hand) {
  return Object.entries(GROUPS).map(([name, items]) => `<tbody><tr class="group"><th scope="rowgroup" colspan="3">${name}</th></tr>${items.map((k) => {
    const m = METRICS[k];
    const e = c.values[k];
    const band = c.bands[k] ? displayBand(k, c.bands[k], hand) : null;
    const st = band && statusText(k, band, e.disp);
    return `<tr data-metric="${k}"${band && st !== "in range" ? ` class="out"` : ""}><th scope="row">${m.label}${small(m.plain)}</th><td>${show(k, e.disp)}${small(m.words && m.words(e.rh, e.disp, e))}</td>`
      + (band ? `<td>${rangeText(k, band)}<small>${st}</small></td></tr>` : `<td>no target</td></tr>`);
  }).join("")}</tbody>`).join("");
}

/** One list item per number for the sources fold: the target for this shot and where it comes from. */
export function targetSources(c, hand) {
  return Object.values(GROUPS).flat().map((k) => {
    const band = c.bands[k] ? displayBand(k, c.bands[k], hand) : null;
    return `<li><b>${METRICS[k].label}.</b> ${band ? `Target ${rangeText(k, band)}. ${sourceText(k, band)}` : METRICS[k].about ?? ""}</li>`;
  }).join("");
}

/** Source strings from ideals.json read like data. Clean them for display. */
function humanize(text, hasDetail) {
  let t = String(text || "")
    .replace(/\+-/g, "±")
    .replace(/^MODELED/, "Modeled")
    .replace(/MODELED/g, "modeled")
    .replace(/ deg\b/g, " degrees")
    .replace(/CARRY and TOTAL/, "carry and total")
    .replace(/Band runs/, "The target runs")
    .replace(/Band \+/, "Range +")
    .replace(/, informational/, "");
  if (hasDetail) t = t.replace(/\s*\(values in detail\)/, "");
  return t;
}

/** Where a target range comes from, and for driver launch and spin the live source values. */
function sourceText(metric, band) {
  const m = METRICS[metric];
  let src = humanize(band.source, !!band.detail);
  // The source text quotes yards. Say feet, like the table.
  if (metric === "max_height_yd") src = src.replace(/(\d+(?:\.\d+)?) yd/g, (_m, n) => `${Math.round(Number(n) * FT_PER_YD)} ft`);
  let text = /[.)]$/.test(src) ? src : `${src}.`;
  if (band.detail && band.detail.trackman_carry_2010 && band.detail.ping_2019) {
    const key = metric === "launch_deg" ? "launch_deg" : "spin_rpm";
    const f = (x) => fmt(x, m.dec, false, m.grouped) + unitText(m);
    const i = band.detail.inputs;
    text += ` Right now: TrackMan 2010 ${f(band.detail.trackman_carry_2010[key])}, PING 2019 ${f(band.detail.ping_2019[key])}`
      + ` (${Math.round(i.club_speed_mph)} mph club speed, ${i.ball_speed_mph.toFixed(1)} mph ball speed, ${fmt(i.attack_deg, 1, true)}${DEG} attack).`;
  }
  if (band.modeled && !/modeled/i.test(text)) text += " This range is modeled.";
  return text;
}
