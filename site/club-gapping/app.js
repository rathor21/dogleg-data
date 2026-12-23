/*
 * The club gapping page: reads the address and the controls, then puts the words from view.js on screen.
 * gapping.js is the model, on the ball flight model in ../ball-flight/flight.js. index.html holds the
 * 15 handicap answer until this runs.
 */

import { loadModel } from "../ball-flight/flight.js";
import { flip, handicap, numberField, slider } from "../assets/js/dd.js";
import { drawLadder } from "../assets/js/pictures/ladder.js";
import { drawLines } from "../assets/js/pictures/lines.js";
import { createGapping, loadGappingData } from "./gapping.js";
import { SHORT, SPEED, TARGET, createView, parseQuery, toQuery } from "./view.js";

const KMH = 1.609344;
const $ = (id) => document.getElementById(id);
const buttons = (id) => [...$(id).querySelectorAll("button")];
let view, state, clubIds, ladder, chart, speed, target, typed;

function put(id, html) {
  const el = $(id);
  const before = el.querySelector(".tile")?.textContent;
  if (el.innerHTML !== html) el.innerHTML = html;
  const tile = el.querySelector(".tile");
  if (ladder && tile && tile.textContent !== before) flip(tile);
}

function render() {
  const v = view(state);
  put("answer", v.answer());
  put("bag-table", v.bag());
  put("compare-table", v.compare());
  put("check-table", v.check());
  $("ladder-note").textContent = v.pictureNote;
  $("bag-note").textContent = v.bagNote;
  $("compare-note").textContent = v.compareNote;
  $("compare-box").hidden = state.h2 === null;
  $("check-text").textContent = v.checkText;
  const why = v.why();
  $("why-title").textContent = why.title;
  put("why-text", why.text);
  if (ladder) { ladder(v.picture()); chart(why.chart); } else {
    ladder = drawLadder($("ladder"), v.picture());
    chart = drawLines($("why-chart"), why.chart);
  }

  const metric = state.u === "metric";
  speed.set(v.speed);
  target.set(state.tg);
  $("speed-usual").textContent = v.usualText;
  $("speed-reset").hidden = state.s === null;
  $("speed-name").textContent = `My driver speed, ${v.speedUnit}`;
  if (document.activeElement !== $("speed-in")) {
    typed.setRange(...(metric ? [Math.ceil(SPEED[0] * KMH), Math.floor(SPEED[1] * KMH)] : SPEED));
    typed.set(state.s === null ? "" : String(Math.round(state.s * (metric ? KMH : 1) * 10) / 10));
  }
  $("club").value = state.c;
  $("other").value = state.h2 ?? "";
  for (const b of buttons("golfer")) b.setAttribute("aria-pressed", String(b.dataset.g === state.g));
  for (const b of buttons("units")) b.setAttribute("aria-pressed", String(b.dataset.u === state.u));
  for (const b of buttons("bag-clubs")) b.setAttribute("aria-pressed", String(!state.off.includes(b.dataset.club)));
  history.replaceState(history.state, "", `?${toQuery(state)}${location.hash}`);
}
const set = (patch) => { Object.assign(state, patch); render(); };

function wire(G) {
  const option = (value, text) => `<option value="${value}">${text}</option>`;
  $("club").innerHTML = clubIds.map((c) => option(c, c === "pw" ? "PW" : G.clubName(c))).join("");
  $("other").innerHTML = option("", "Nobody") + Array.from({ length: 31 }, (_, h) => option(h, h === 0 ? "Scratch" : `${h} handicap`)).join("");
  $("bag-clubs").innerHTML = clubIds.map((c) => `<button type="button" data-club="${c}" aria-label="${G.clubName(c)} in the bag">${SHORT[c]}</button>`).join("");

  $("club").addEventListener("change", (e) => set({ c: e.target.value }));
  $("other").addEventListener("change", (e) => set({ h2: e.target.value === "" ? null : Number(e.target.value) }));
  for (const b of buttons("golfer")) b.addEventListener("click", () => set({ g: b.dataset.g }));
  for (const b of buttons("units")) b.addEventListener("click", () => set({ u: b.dataset.u }));
  for (const b of buttons("bag-clubs")) {
    b.addEventListener("click", () => {
      const c = b.dataset.club;
      const off = state.off.includes(c) ? state.off.filter((x) => x !== c) : [...state.off, c];
      if (off.length < clubIds.length) set({ off }); // one club stays in the bag
    });
  }
  $("ladder").addEventListener("click", (e) => {
    const tag = e.target.closest("[data-club]");
    if (tag) set({ c: tag.dataset.club });
  });
  speed = slider($("speed"), { name: "Driver speed", value: view(state).speed, min: SPEED[0], max: SPEED[1], step: 0.5, text: (v) => view(state).speedText(v), onChange: (s) => set({ s }) });
  target = slider($("target"), { name: "The gap I want", value: state.tg, min: TARGET[0], max: TARGET[1], step: 0.5, text: (v) => view(state).targetText(v), onChange: (tg) => set({ tg }) });
  typed = numberField($("speed-in"), { min: SPEED[0], max: SPEED[1], onChange: (v) => {
    if (v !== null) set({ s: Math.min(SPEED[1], Math.max(SPEED[0], Math.round((state.u === "metric" ? v / KMH : v) * 10) / 10)) });
    else if ($("speed-in").value.trim() === "") set({ s: null });
  } });
  $("speed-reset").addEventListener("click", () => set({ s: null }));
  $("coach").addEventListener("toggle", () => { state.coach = $("coach").open; history.replaceState(history.state, "", `?${toQuery(state)}${location.hash}`); });
}

try {
  const [model, data] = await Promise.all([loadModel(), loadGappingData()]);
  const G = createGapping(model, data);
  clubIds = G.clubIds;
  view = createView(G);
  state = parseQuery(location.search, clubIds);
  wire(G);
  handicap($("hcp"), { onChange: (h) => set({ h }) });
  if (state.coach) $("coach").open = true;
  if (state.h2 !== null) $("compare").open = true;
} catch (error) {
  $("app-error").hidden = false;
  throw error;
}
