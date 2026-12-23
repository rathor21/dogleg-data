/*
 * What the smash factor page says, as text and HTML, from the model in smash.js. No DOM, so
 * scripts/seo/prerender.mjs writes the same words into index.html that app.js puts on screen.
 * view.js holds the address keys and the numbers tests/parity.mjs checks against the Python.
 */

import { closest } from "../assets/js/trackman-groups.js";
import { CLUB_NAME, fmt, pageView } from "./view.js";

const capital = (s) => s[0].toUpperCase() + s.slice(1);
const link = (s) => s.replace(/\(S(\d+)\)/g, '(<a href="#s$1">S$1</a>)');
const dash = (name) => name.replace(/^(\d) /, "$1-"); // "7 iron" reads "7-iron" on the page

/** sm is createSmash(model, data), st the state from view.js, h the handicap from 0 to 30. */
export function words(sm, st, h) {
  const near = closest(h, st.g);
  const v = pageView(sm, { ...st, h: near.key });
  const driver = v.amateur_benchmark;
  const club = dash(CLUB_NAME[st.c]);
  const unit = v.dist_unit === "m" ? "meters" : "yards";
  const mark = v.rungs.find((r) => r.chosen); // the average beside the answer
  const you = Number(fmt(v.smash, 2)), average = mark.smash;
  const gain = mark.carry_gain_text; // carry at that average, less yours
  const same = !/[1-9]/.test(gain);
  const number = gain.replace(/^[+\u2212]/, "");

  const a = [8, 11, 18].includes(h) ? "an" : "a";
  function verdict() {
    const none = `TrackMan prints no average for ${a} ${h} handicap, so`;
    if (!driver) return `TrackMan prints no amateur average for a ${club} at any handicap, so this is the Tour number.`;
    const place = you < average ? "below" : you > average ? "above" : "level with";
    const tip = you < average ? " A strike closer to the center of the face raises it." : "";
    if (near.past) return `That is ${place} the average for ${near.who}. ${none} this is the closest.`;
    const exact = String(h) === near.key || (h === 0 && near.key === "scratch");
    return `That is ${place} the average for ${near.who}${exact ? "" : `, the closest group to ${a} ${h} handicap`}.${tip}`;
  }

  function answer() {
    const facts = [[mark.smash_text, driver ? "average near your handicap" : `Tour average, ${club.includes("-") ? `<span style="white-space:nowrap">${club}</span>` : club}`]];
    if (!same) facts.push(gain.startsWith("+") ? [gain, `${unit} if you match it, estimate`] : [`+${number}`, `${unit} past that average, estimate`]);
    if (driver && near.key !== "scratch") facts.push([v.scratch_smash_text, `average for ${closest(0, st.g).who}`]);
    return `<div class="tile is-red">${v.smash_text}</div><p class="unit">${v.above_published ? "is above every published average. Check the reading on your monitor." : "is your smash factor: ball speed divided by club speed"}</p>`
      + `<ul class="facts">${facts.map(([n, t]) => `<li><b>${n}</b>${t}</li>`).join("")}</ul><p>${verdict()}</p>`
      + `<p class="source">Averages from TrackMan. The ${unit} are carry, from our ball flight model.</p>`;
  }

  // Every group TrackMan prints, best strike first, with the reader in place.
  function groups() {
    const rows = v.rungs.map((r) => ({ name: driver ? r.label : "PGA Tour average", note: driver && r.chosen ? "closest to you" : "", s: r.smash, cells: [r.smash_text, r.ball_text, r.carry_text, r.carry_gain_text] }));
    const at = rows.findIndex((r) => v.smash > r.s + 1e-12);
    rows.splice(at < 0 ? rows.length : at, 0, { name: "You", you: true, cells: [v.smash_text, v.user_ball_text, v.user_carry_text, ""] });
    return `<thead><tr><th scope="col">${capital(club)}</th><th scope="col">Smash factor</th><th scope="col">Ball speed, ${v.speed_unit}</th><th scope="col">Carry, ${v.dist_unit}</th><th scope="col">Next to yours</th></tr></thead>\n<tbody>`
      + rows.map((r) => `<tr${r.you ? ' class="is-on"' : ""}><th scope="row">${r.name}${r.note ? ` <small>${r.note}</small>` : ""}</th>${r.cells.map((c) => `<td>${c || "0"}</td>`).join("")}</tr>`).join("\n") + "</tbody>";
  }
  const groupsLine = () => `${driver ? `Every average TrackMan prints for ${st.g === "women" ? "women" : "men"}. They are averages, so treat none as a target.` : `The one published average for a ${club} is the PGA Tour's.`} Carry is an estimate with your club speed of ${v.cs_text} ${v.speed_unit} and that smash factor.`;

  const clubs = () => `<thead><tr><th scope="col">Club</th><th scope="col">PGA Tour average</th></tr></thead>\n<tbody>`
    + v.tour.map((t) => `<tr${t.chosen ? ' class="is-on"' : ""}><th scope="row">${capital(dash(t.club_name))}${t.chosen ? ` <small>yours is ${v.smash_text}</small>` : ""}</th><td>${t.smash_text}</td></tr>`).join("\n") + "</tbody>";

  const NAMES = { toe: "Toe", heel: "Heel", high: "High", low: "Low" };
  const sign = (s) => (s.gained ? "+" : "\u2212");
  const face = () => `<thead><tr><th scope="col">Strike</th><th scope="col">Ball speed, ${v.speed_unit}</th><th scope="col">Of a center strike</th></tr></thead>\n<tbody>`
    + v.strikes.map((s) => `<tr><th scope="row">${NAMES[s.position]}, ${s.offset_mm} mm out</th><td>${sign(s)}${s.lost_text}</td><td>${sign(s)}${s.lost_pct_text}%</td></tr>`).join("\n") + "</tbody>";
  const facePicture = () => ({
    alt: `A driver face with the ball speed a robot lost at each spot. ${v.strikes.map((s) => `${NAMES[s.position]} ${s.offset_mm} mm: ${sign(s)}${s.lost_text} ${v.speed_unit}`).join(". ")}.`,
    center: v.robot_center_text, unit: v.speed_unit, strikes: v.strikes.map((s) => ({ position: s.position, mm: s.offset_mm, text: `${sign(s)}${s.lost_text}` })),
  });

  /** Two flights for pictures/landing.js: the average in blue, the reader in red. */
  function picture(model) {
    const fly = (smash) => {
      const s = sm.shot(st.c, st.cs, smash);
      const f = model.simulate(s.ball_speed_mph, s.launch_deg, 0, s.spin_rpm, 0);
      return { x: f.x, z: f.z, end: f.carry };
    };
    const mine = { ...fly(v.smash), value: `${v.user_carry_text} ${v.dist_unit}`, label: "You" };
    const other = { ...fly(mark.smash), value: `${mark.carry_text} ${v.dist_unit}`, label: driver ? `Average, ${mark.smash_text}` : `Tour, ${mark.smash_text}` };
    const base = { unit: v.dist_unit, per: v.dist_unit === "m" ? 0.9144 : 1, closeUp: "Where they land" };
    if (same) return { ...base, alt: `One ${club} shot from the side. It carries ${v.user_carry_text} ${unit}, the same as with the average smash factor.`, from: { ...mine, label: "You and the average" } };
    const words = `${number} ${unit} ${gain.startsWith("+") ? "shorter" : "longer"}`;
    return { ...base, alt: `Two ${club} shots at the same club speed, from the side, and a close-up of where they land. Yours carries ${v.user_carry_text} ${unit}. With a smash factor of ${mark.smash_text} it carries ${mark.carry_text}.`, from: other, to: mine, gap: words };
  }

  return {
    v, answer, groups, groupsLine, clubs, face, facePicture, picture,
    monitor: () => link(v.monitor_note),
    robot: () => `Ball speed lost against a center strike, in ${v.speed_unit}. The robot swung at ${v.robot_cs_text} ${v.speed_unit} and a center strike left at ${v.robot_center_text} ${v.speed_unit}.`,
    lab: () => `At ${v.cs_text} ${v.speed_unit} the model's own center strike with a ${club} has a smash factor of ${v.lab_smash_text}.`,
  };
}
