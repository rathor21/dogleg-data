/*
 * The aim tool for Augusta's 12th: loads the tables, wires the controls and puts the words from
 * tool-words.js on screen. tool.html holds the answer for a 15 handicap at the Sunday flag until this runs.
 * The article at ./ has its own scripts.
 */

import { fillTrack, HCP_MAX, flip, handicap, numberField } from "../assets/js/dd.js";
import { drawAim } from "../assets/js/pictures/aim.js";
import { address, createHole, readAddress } from "./tool-model.js";
import { words } from "./tool-words.js";

const $ = (id) => document.getElementById(id);
const load = (name) => fetch(new URL(`./data/${name}.json`, import.meta.url)).then((r) => r.json());
const [grids, { geometry_yd: geometry }] = await Promise.all([load("003_sandbox_grids"), load("003_chapters")]).catch((e) => {
  $("app-error").hidden = false;
  throw e;
});
const hole = createHole(grids, geometry);
const S = { h: 15, ...readAddress(location.search) };
const asked = Number(new URLSearchParams(location.search).get("h"));
let picture;

const hold = ([x, y]) => { const { x: a, y: b } = hole.limits(S.pin); return [Math.min(a[1], Math.max(a[0], x)), Math.min(b[1], Math.max(b[0], y))]; };

function put(id, html) {
  const before = [...$(id).querySelectorAll(".tile")].map((t) => t.textContent).join();
  $(id).innerHTML = html;
  const tiles = [...$(id).querySelectorAll(".tile")];
  if (picture && tiles.length && tiles.map((t) => t.textContent).join() !== before) tiles.forEach(flip);
}

function render(done = true) {
  if (S.aim) S.aim = hold(S.aim);
  const w = words({ S, hole, grids, geometry });
  put("answer", w.answer());
  if (picture) picture(w.picture()); else picture = drawAim($("green"), w.picture(), { onAim: (aim, end) => { S.aim = aim; render(end); } });
  for (const b of $("aim-seg").children) b.setAttribute("aria-pressed", String(b.dataset.aim === "best" ? !w.own : w.own && w.atFlag));
  const pin = grids.pins[S.pin];
  $("carry").value = w.aim[1];
  fillTrack($("carry"));
  $("carry-now").textContent = `${Math.round(w.aim[1])} yd`;
  $("carry").setAttribute("aria-valuetext", `${Math.round(w.aim[1])} yards`);
  if (document.activeElement !== $("side")) side.set((w.aim[0] - pin.x).toFixed(0));
  if (!done) return;
  put("why", w.why());
  put("compare", w.compare());
  put("flags", w.flags());
  $("setting").textContent = w.setting();
  $("legend").textContent = w.legend();
  const note = asked > HCP_MAX && S.h === HCP_MAX ? `This link asked for a ${asked} handicap. ${w.noData()}` : w.noData();
  $("no-data").textContent = note;
  $("no-data").hidden = !note;
  for (const b of $("pin-seg").children) b.setAttribute("aria-pressed", String(b.dataset.pin === S.pin));
  for (const b of $("wind-seg").children) b.setAttribute("aria-pressed", String((b.dataset.wind === "1") === S.wind));
  const { x, y } = hole.limits(S.pin);
  [$("carry").min, $("carry").max] = [Math.ceil(y[0]), Math.floor(y[1])];
  $("carry-limits").textContent = `${Math.ceil(y[0])} to ${Math.floor(y[1])} for this flag`;
  side.setRange(Math.round(x[0] - pin.x), Math.round(x[1] - pin.x));
  history.replaceState(history.state, "", `?${address(S)}${location.hash}`);
}

for (const b of $("aim-seg").children) b.addEventListener("click", () => { S.aim = b.dataset.aim === "best" ? null : [grids.pins[S.pin].x, grids.pins[S.pin].y]; render(); });
for (const b of $("pin-seg").children) b.addEventListener("click", () => { S.pin = b.dataset.pin; S.aim = null; render(); });
for (const b of $("wind-seg").children) b.addEventListener("click", () => { S.wind = b.dataset.wind === "1"; render(); });

const aimNow = () => S.aim ?? hole.best(words({ S, hole, grids, geometry }).tier, S.pin, S.wind).at;
$("carry").addEventListener("input", () => { S.aim = [aimNow()[0], Number($("carry").value)]; render(); });
const side = numberField($("side"), { min: -20, max: 20, onChange: (v) => { if (v !== null) { S.aim = [grids.pins[S.pin].x + v, aimNow()[1]]; render(); } } });

handicap($("hcp"), { onChange: (h) => { S.h = h; render(); } });
