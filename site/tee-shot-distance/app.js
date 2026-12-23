/*
 * The tee shot page: reads the address and the controls, then puts the words from view.js on screen.
 * teeshot.js is the model. tool.html holds the answer for the first settings until this runs.
 */

import { flip, handicap, slider } from "../assets/js/dd.js";
import { drawLines } from "../assets/js/pictures/lines.js";
import { drawStrip } from "../assets/js/pictures/strip.js";
import { createTeeShot } from "./teeshot.js";
import { CLUBS, LIMITS, createView, parseQuery, toQuery } from "./view.js";

const $ = (id) => document.getElementById(id);
const view = createView(createTeeShot(JSON.parse($("tool-data").textContent)));
const state = parseQuery(location.search);
let map, chart, backup;

function put(id, html) {
  const el = $(id);
  const before = el.querySelector(".tile")?.textContent;
  if (el.innerHTML !== html) el.innerHTML = html;
  const tile = el.querySelector(".tile");
  if (map && tile && tile.textContent !== before) flip(tile);
}

function render() {
  const v = view(state);
  put("answer", v.answer());
  put("verdict", v.verdict());
  put("clubs", v.board());
  put("holes-table", v.table());
  $("curve-title").textContent = v.chartTitle;
  $("curve-note").textContent = v.chartNote;
  backup.set(v.backup);
  if (map) { map(v.picture()); chart(v.chart()); } else {
    map = drawStrip($("map"), v.picture());
    chart = drawLines($("chart"), v.chart());
  }
  const club = CLUBS[state.club];
  document.querySelector('a.btn[href="#backup"]').textContent = `Driver or ${/^\d/.test(club) ? club : club.toLowerCase()} here?`;
  document.querySelector("#backup-yards label").textContent = `My ${/^\d/.test(club) ? club : club.toLowerCase()}`;
  for (const b of $("club").children) b.setAttribute("aria-pressed", String(b.dataset.club === state.club));
  history.replaceState(history.state, "", `?${toQuery(state)}${location.hash}`);
}

function control(id, key, label, value = state[key]) {
  const [min, max, step] = LIMITS[key];
  return slider($(id), { name: label, value, min, max, step, text: (v) => ({ value: `${v} yd`, say: `${v} yards` }), onChange(v) { state[key] = v; render(); } });
}
control("hole", "hole", "Hole length");
control("drive", "drive", "My drive");
control("width", "width", "Fairway width");
backup = control("backup-yards", "backup", "", state.backup ?? view.usualBackup(state.drive, state.club));

$("club").innerHTML = Object.entries(CLUBS).map(([key, name]) => `<button type="button" data-club="${key}">${name}</button>`).join("");
for (const b of $("club").children) {
  b.addEventListener("click", () => {
    Object.assign(state, { club: b.dataset.club, backup: null }); // a new club goes back to its usual distance
    render();
  });
}

handicap($("hcp"), { onChange(h) { state.h = h; render(); } });
