/*
 * The smash factor page: reads the address and the controls, then puts the words from words.js on screen.
 * smash.js is the model, on the ball flight model in ../ball-flight/flight.js.
 *
 * Address keys: c club, cs club speed and bs ball speed in mph, or sf a smash factor instead of bs, g men or
 * women, h handicap, mon radar or camera, m=1 meters, ms=1 meters a second. Links made before December 2026
 * hold a TrackMan group in h: scratch, 14.5 or bogey. They open at the handicap of that group.
 */

import { flip, handicap, numberField, typedSlider } from "../assets/js/dd.js";
import { HANDICAP_OF } from "../assets/js/trackman-groups.js";
import { drawLanding } from "../assets/js/pictures/landing.js";
import { loadModel } from "../ball-flight/flight.js";
import { drawFace } from "./face.js";
import { CLUB_SPEED_MPH, MPH_TO_MS, SMASH_INPUT, createSmash } from "./smash.js";
import { DEFAULTS, parseQuery, toQuery } from "./view.js";
import { words } from "./words.js";

const $ = (id) => document.getElementById(id);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const st = parseQuery(location.search.slice(1));
let model, sm, h, flight, face, club, ball;

const url = new URL(location.href);
if (url.searchParams.get("h") in HANDICAP_OF) {
  url.searchParams.set("h", HANDICAP_OF[url.searchParams.get("h")]);
  history.replaceState(history.state, "", url);
}

function render() {
  if (!sm) return;
  const w = words(sm, st, h);
  const before = $("answer").querySelector(".tile")?.textContent;
  $("answer").innerHTML = w.answer();
  const tile = $("answer").querySelector(".tile");
  if (tile.textContent !== before) flip(tile);
  $("groups").innerHTML = w.groups();
  $("groups-line").textContent = w.groupsLine();
  $("clubs").innerHTML = w.clubs();
  $("face-table").innerHTML = w.face();
  $("robot").textContent = w.robot();
  $("lab-line").textContent = w.v.lab_line;
  $("lab-smash").textContent = w.lab();
  $("monitor-note").innerHTML = w.monitor();
  for (const [id, on] of [["group", st.g], ["monitor", st.mon], ["speed-unit", st.ms ? "ms" : "mph"], ["dist-unit", st.m ? "m" : "yd"]]) {
    for (const b of $(id).children) b.setAttribute("aria-pressed", String(b.dataset.v === on));
  }
  if (flight) { flight(w.picture(model)); face(w.facePicture()); } else {
    flight = drawLanding($("flight"), w.picture(model));
    face = drawFace($("face-picture"), w.facePicture());
  }
  const q = new URLSearchParams(toQuery({ ...st, h: st.g === "women" ? "15" : "14.5" }));
  q.set("h", h);
  history.replaceState(history.state, "", `?${q}${location.hash}`);
}

// ---------------------------------------------------------------- the two speeds, kept in mph

const shown = (mph) => (st.ms ? mph * MPH_TO_MS : mph);
const mph = (v) => (st.ms ? v / MPH_TO_MS : v);
const limits = () => SMASH_INPUT.map((s) => st.cs * s);
const inside = (bs) => clamp(bs, st.cs * (SMASH_INPUT[0] + 1e-9), st.cs * (SMASH_INPUT[1] - 1e-9));

function buildSpeeds() {
  const unit = st.ms ? "m/s" : "mph";
  club = typedSlider($("club-speed"), { value: shown(st.cs), min: shown(CLUB_SPEED_MPH[0]), max: shown(CLUB_SPEED_MPH[1]), decimals: 1, label: "Club speed", unit, onChange(v) {
    st.cs = clamp(mph(v), ...CLUB_SPEED_MPH);
    st.bs = st.sf_mode ? st.cs * st.sf : inside(st.bs);
    ball.setRange(...limits().map(shown), shown(st.bs));
    render();
  } });
  const [min, max] = limits().map(shown);
  ball = typedSlider($("ball-speed"), { value: shown(st.bs), min, max, decimals: 1, label: "Ball speed", unit, onChange(v) {
    st.bs = inside(mph(v));
    st.sf_mode = false;
    delete st.sf;
    typed.set("");
    render();
  } });
}
const typed = numberField($("typed-smash"), { min: SMASH_INPUT[0], max: SMASH_INPUT[1], onChange(v) {
  if (v === null) return;
  Object.assign(st, { sf: v, sf_mode: true, bs: st.cs * v });
  ball.setRange(...limits().map(shown), shown(st.bs));
  render();
} });
if (st.sf_mode) typed.set(String(st.sf));
buildSpeeds();

// ---------------------------------------------------------------- club, handicap and settings

$("club").value = st.c;
$("club").addEventListener("change", () => {
  st.c = $("club").value;
  // A driver speed makes no sense with an iron, so a new club starts at an average amateur's speeds.
  const cs = st.c === "driver" ? DEFAULTS.cs : Math.round(model.preset(st.c, "amateur").clubSpeed * 10) / 10;
  const bs = st.c === "driver" ? DEFAULTS.bs : Math.round(cs * sm.shot(st.c, cs, 1.3).lab_smash * 10) / 10;
  Object.assign(st, { cs, bs, sf_mode: false });
  delete st.sf;
  typed.set("");
  buildSpeeds();
  render();
});
const pick = (id, set) => $(id).addEventListener("click", (e) => { const v = e.target.closest("button")?.dataset.v; if (v) { set(v); render(); } });
pick("group", (v) => { st.g = v; });
pick("monitor", (v) => { st.mon = v; });
pick("speed-unit", (v) => { st.ms = v === "ms"; buildSpeeds(); });
pick("dist-unit", (v) => { st.m = v === "m"; });

handicap($("hcp"), { onChange(next) { h = next; render(); } });

Promise.all([loadModel(), fetch(new URL("data/smash.json", import.meta.url)).then((r) => { if (!r.ok) throw new Error(`smash.json: HTTP ${r.status}`); return r.json(); })])
  .then(([m, data]) => { model = m; sm = createSmash(m, data); }, () => { $("app-error").hidden = false; })
  .then(render);
