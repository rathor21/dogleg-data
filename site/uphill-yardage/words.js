/*
 * What the uphill page says, as text and HTML, from the model in elevation.js. No DOM, so
 * scripts/seo/prerender.mjs writes the same words into index.html that app.js puts on screen.
 * view.js keeps the address keys and the numbers that tests/parity.mjs checks against the Python.
 */

import { D_M, D_YD, H_M, H_FT, PLAYERS, YD } from "./elevation.js";
import { pageView, toYd } from "./view.js";

export const PLAYER_NAMES = { pga: "Tour men", lpga: "Tour women", amateur: "Average amateur" };
const GOLFER = { pga: "a Tour man", lpga: "a Tour woman", amateur: "an average amateur" };
const capital = (s) => s[0].toUpperCase() + s.slice(1);
const hyphen = (club) => (club === "PW" ? "pitching wedge" : club.toLowerCase().replace(" ", "-"));
const nowrap = (s) => `<span style="white-space:nowrap">${s}</span>`;
export const limits = (metric) => ({ d: metric ? D_M : D_YD, h: metric ? H_M : H_FT });

/** The height as words: "30 ft up", "9 m down", "Level". */
export const heightWords = (h, metric) => (h === 0 ? "Level" : `${Math.abs(h)} ${metric ? "m" : "ft"} ${h > 0 ? "up" : "down"}`);

/** Everything the page says for one shot. E is the model from createElevation(). */
export function words(E, state) {
  const v = pageView(E, state);
  const { d, h, p, m: metric } = state;
  const yd = toYd(state);
  const s = E.shot(yd.d, yd.h, p);
  const unit = metric ? "m" : "yd", units = metric ? "meters" : "yards";
  const n = (x) => String(Math.round(Math.abs(metric ? x * YD : x)));
  const count = (k) => (k === "1" ? units.slice(0, -1) : units);
  const club = (id) => hyphen(E.clubName(id));
  const height = heightWords(h, metric).toLowerCase();
  const who = GOLFER[p];
  const change = s.change_yd === null ? null : n(s.change_yd);
  // A short shot to a high green can still be climbing at the pin. The model finds the height later on, past the
  // pin, but the ball would hit the hill first, so the page calls it out of reach.
  const atPin = v.kind === "plays" ? E.trace(s.club, p, yd.h).find(([x]) => x >= yd.d - 1e-9)?.[1] ?? yd.h : null;
  const climbing = atPin !== null && atPin < yd.h - 0.5;
  const kind = climbing ? "climbing" : v.kind;
  const level = height === "level" || change === "0";

  // ---------------------------------------------------------------- the answer

  const source = p === "amateur" ? "From our ball flight model. We have no source that ties its average amateur to a handicap."
    : `From our ball flight model, with TrackMan's 2023 averages for ${PLAYER_NAMES[p]}.`;
  const facts = (list) => `<ul class="facts is-three">${list.map(([k, label]) => `<li><b>${k}</b>${label}</li>`).join("")}</ul>`;
  const page = (tile, line, list, says) => `${tile}<p class="unit">${line}</p>${facts(list)}<p>${says}</p><p class="source">${source}</p>`;
  function answer() {
    if (kind === "climbing") {
      return page(`<div class="tile is-red is-words">Out of reach</div>`, `No full swing gets up ${height} that fast, by our estimate`,
        [[`${n(atPin)} ${unit}`, "the ball's height at the pin"], [`${n(yd.h)} ${unit}`, "up to the green"]],
        "The ball is still climbing when it meets the hill. Lay up and play the next one from higher ground.");
    }
    if (kind === "none") {
      return page(`<div class="tile is-red is-words">Out of reach</div>`, `No club gets the ball up to a green ${height}, by our estimate`,
        [[`${n(s.max_peak_yd)} ${unit}`, "the highest peak"], [`${n(yd.h)} ${unit}`, "up to the green"]],
        "The ball hits the hill on the way. Lay up and play the next one from higher ground.");
    }
    const big = `<div class="tile is-red">${n(s.plays_like_yd)}</div>`;
    const line = `${units}. Hit it like a flat shot that long, an estimate`;
    const moved = [change === "0" ? "0" : `${s.change_yd < 0 ? "+" : "\u2212"}${change}`, h === 0 ? `${units} added on level ground` : `${count(change)} for ${height}`];
    if (kind === "beyond") {
      return page(big, line, [moved, [n(E.carryTo(s.ref_club, p, yd.h)), `${units} with a ${club(s.ref_club)}`]],
        `That is past the longest club ${who} hits. Lay up, or use this number as a guide.`);
    }
    const spare = n(s.margin_yd);
    return page(big, line, [moved, [nowrap(s.club === "pw" ? "PW" : capital(club(s.club))), `gets there for ${who}`], [spare === "0" ? "Under 1" : spare, `${spare === "0" ? units.slice(0, -1) : count(spare)} to spare`]],
      h === 0 ? "On level ground the number on the card is the number to hit." : h > 0 ? "The ball meets the raised green early, so it needs more club." : "The ball flies on past level and down to the green, so it needs less club.");
  }

  // ---------------------------------------------------------------- the picture

  function picture() {
    const id = v.pic_club, reaches = kind === "plays" || kind === "beyond";
    const flat = E.trace(id, p, 0), shot = reaches ? E.trace(id, p, yd.h) : flat;
    const lost = s.change_yd !== null && s.change_yd < 0;
    const per = metric ? 1 / YD : 1;
    return {
      alt: `A ${d}-${units.slice(0, -1)} shot from the side, to a green ${height === "level" ? "level with the ball" : height}. ` + (reaches
        ? `The ${club(id)} carries ${n(E.carryTo(id, p, yd.h))} ${units} to that height${level ? "" : ` and ${n(E.carryTo(id, p, 0))} ${units} on level ground`}.`
        : climbing ? `The ${club(id)} is still climbing when it meets the hill.` : `The ${club(id)} peaks at ${n(E.peakYd(id, p))} ${units} and hits the hill.`),
      pin: yd.d, rise: yd.h, shot, flat, reaches,
      ticks: [50, 100, 150, 200, 250, 300].map((t) => ({ at: t * per, label: t === 50 ? `50 ${unit}` : String(t) })),
      club: { value: id === "pw" ? "PW" : capital(club(id)), label: p === "amateur" ? "Amateur" : PLAYER_NAMES[p] },
      ...(reaches && !level && { gap: { value: `${change} ${unit}`, label: lost ? "shorter" : "longer" } }),
      ...(h !== 0 && { height: { value: `${Math.abs(h)} ${metric ? "m" : "ft"}`, label: h > 0 ? "up" : "down" } }),
    };
  }
  const pictureNote = `${d} ${units}, ${height}, ${PLAYER_NAMES[p]}, ${club(v.pic_club)}. ` + (kind === "none" || climbing ? "The flight ends where it meets the hill."
    : level ? "Heights and distances share one scale." : `Red is this shot. The dotted line is the same swing on level ground. Heights and distances share one scale.`);

  // ---------------------------------------------------------------- folds

  const RULES = { S7: "Bushnell's manual", S9: "Leupold's manual", S8: "Nikon's catalog" };
  function thumbs() {
    const link = (ref) => `<a href="#${ref.toLowerCase()}">${ref}</a>`;
    const rows = v.thumbs.map((r, i) => {
      const ref = r.src.split(",")[0];
      const name = i === 0 ? `<span>Our model${s.ref_club ? `, ${club(s.ref_club)}` : ""}</span> <small>estimate</small>`
        : RULES[ref] ? `<span>${RULES[ref]} (${link(ref)})</span>` : `<span>${r.per ? "Golf forums, 1 yard for each 3 feet" : "Golf forums, one club for 10 to 30 feet"} (${link(ref)})</span> <small>unverified</small>`;
      return `<tr${i === 0 ? ' class="is-on"' : ""}><th scope="row">${name}</th><td data-label="${capital(units)} for each ${units.slice(0, -1)} up">${r.per ? capital(r.per) : "Not given"}</td><td data-label="Plays like">${r.plays ? capital(r.plays) : "No club reaches"}</td></tr>`;
    });
    return `<thead><tr><th scope="col">Rule</th><th scope="col">${capital(units)} for each ${units.slice(0, -1)} of height</th><th scope="col">Plays like</th></tr></thead>\n<tbody>${rows.join("\n")}</tbody>`;
  }
  const thumbsNote = level && h === 0 ? "Pick a height above to see how the rules differ." : `For ${d} ${units} and ${height}, ${PLAYER_NAMES[p]}.`;
  function table() {
    return `<thead><tr><th scope="col">Club</th><th scope="col">Level carry, ${unit}</th><th scope="col">Peak, ${unit}</th>${v.table_heads.map((x) => `<th scope="col">${x.top}${x.sub ? ` <small>${x.sub}</small>` : ""}</th>`).join("")}</tr></thead>\n<tbody>` +
      v.table.map((r) => `<tr${r.mine ? ' class="is-on"' : ""}><th scope="row">${r.club === "pw" ? "PW" : capital(hyphen(r.name))}${r.mine ? " <small>your club</small>" : ""}</th><td>${r.flat}</td><td>${r.peak}</td>${r.cells.map((c) => `<td>${c === "does not reach" ? "No reach" : c}</td>`).join("")}</tr>`).join("\n") + "</tbody>";
  }
  const tableTitle = `Carry change by club, ${PLAYER_NAMES[p]}`;
  const say = (x) => `${n(x)} ${count(n(x))}`;
  const seven = (who_, up) => E.changeYd("7i", who_, up);
  function coach() {
    const ten = metric ? "9 meters" : "30 feet";
    return [
      ["Higher shots lose less.", `To a green ${ten} up, Tour men lose ${say(seven("pga", 10))} with a 7-iron and an average amateur loses ${say(seven("amateur", 10))}. The Tour 7-iron peaks at ${say(E.peakYd("7i", "pga"))}, against ${say(E.peakYd("7i", "amateur"))}, so it comes down steeper.`],
      ["Ask for peak height.", `Read your student's peak height on the launch monitor. A green above the peak is out of reach. For ${who} the ${club(v.pic_club)} peaks at ${say(E.peakYd(v.pic_club, p))}.`],
      ["Downhill gains less than uphill costs.", `The 7-iron of ${who} loses ${say(seven(p, 10))} to a green ${ten} up and gains ${say(seven(p, -10))} to one ${ten} down.`],
      ["Try it.", "Switch between Tour men and the average amateur, and watch how the height of the flight changes the number."],
    ].map(([a, b]) => `<li><b>${a}</b> ${b}</li>`).join("\n");
  }
  const sight = `For this shot the straight line is ${n(s.los_yd)} ${units}.`;
  return { v, s, kind, sight, answer, picture, pictureNote, thumbs, thumbsNote, table, tableTitle, coach, unit, units, n };
}
export { PLAYERS };
