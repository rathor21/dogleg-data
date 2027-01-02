/*
 * Dogleg Data shared script. ES module, no dependencies.
 *
 *   import { handicap, stepper, setNumber } from "../assets/js/dd.js";
 *
 * THE READER'S HANDICAP
 *   getHcp({ max = 30, decimals = 0 })   number. An h= in the address wins, then the remembered
 *                                        value, then 15. Bad values are skipped, big ones are cut to max.
 *   setHcp(h)                            remembers it. If the address has an h=, that changes too.
 *   handicap(el, { max, decimals, label, onChange })
 *                                        the handicap control. onChange(h) runs once at the start and on
 *                                        every change. Returns { value, set(h), setRange(min, max, h) }.
 *                                        Pass max: 54, decimals: 1 for course handicap and tee picker.
 *
 *   getIndex(), setIndex(i)              a Handicap Index, +10.0 to 54.0 with one decimal, for shots received and
 *                                        tee picker. It is kept beside the whole handicap, which every other page
 *                                        reads and which stays a whole number from 0 to 30.
 *
 * ANY NUMBER WITH MINUS AND PLUS
 *   stepper(el, { value, min, max, step = 1, decimals = 0, plus = false, label, onChange })
 *                                        same return value. onChange runs on changes only. setRange is
 *                                        quiet: it never calls onChange, so one control can move another.
 *                                        plus: true shows a number under zero as golfers write it, "+2.3".
 *   Both take an empty element, or the markup in docs/design/parts.html with its buttons and
 *   input already there. A typed value counts after a short pause, on Enter, or on leaving the field.
 *
 * ANY NUMBER ON A SLIDER
 *   slider(el, { name, value, min, max, step, text, onChange })
 *                                        fills a <div class="dial" id="..."> in a .dials row, or in .controls
 *                                        beside a stepper. text(v) returns
 *                                        { value, note, say }: the number shown, an optional word after the
 *                                        name, and what a screen reader says. onChange(v) runs on each move.
 *                                        Returns { value, set(v), setRange(min, max, step, v) }, both quiet. A value between two
 *                                        steps shows as given.
 *
 * A TYPED NUMBER THAT MAY STAY EMPTY
 *   numberField(input, { min, max, whole = false, patient = false, plus = false, onChange })
 *                                        for an <input> inside a .field label. onChange(v) runs on each
 *                                        keystroke, with null for an empty box or a number out of range. A bad
 *                                        number gets a message with the limits. whole: true takes no decimals.
 *                                        patient: true waits for a pause before it calls a number bad.
 *                                        plus: true is for a Handicap Index. Returns
 *                                        { value, set(text), setRange(min, max) }, both quiet.
 *
 * FOLDS
 *   A link to #id opens the fold that has or holds that id, on load and on click.
 *   <button data-print>                  prints the page. dd.css prints the folds open.
 *
 * NUMBERS THAT CHANGE
 *   setNumber(el, text)                  writes text and flips the tile if the text changed.
 *   flip(el)                             the flip alone. Does nothing under prefers-reduced-motion.
 *
 * A NUMBER ON A SLIDER THAT CAN ALSO BE TYPED
 *   typedSlider(el, { value, min, max, step = 1, decimals = 0, trim = false, label, unit = "", onChange })
 *                                        el is an empty <div class="field typed-slider">. A drag moves in steps, a typed
 *                                        value keeps its decimals and is cut to the limits. trim prints 1.30
 *                                        as 1.3 and 1 as 1.0. Returns
 *                                        { value, set(v), setRange(min, max, v) }. setRange is quiet, as above.
 *                                        To switch units, empty el and call typedSlider() again.
 *
 * COPY BUTTONS, wired on every page that loads this file
 *   <button data-copy="link">            copies the address with the reader's inputs in it, without campaign tags
 *   <button data-copy="link" data-secret="g">   the same without g, which only some people should have
 *   <button data-copy="cite">            copies: Dogleg Data, "<h1>", doglegdata.com/<page>/
 *   <button data-copy="any other text">  copies that text
 *   copy(text)                           the same for a page's own button. Returns a promise of true or false
 *
 * COUNTING, wired on every page that loads this file
 *   tally(event, detail)                 counts something only the page knows about. See tally.js.
 *
 * Storage may be blocked. Every page still works, and forgets the handicap.
 */

export const HCP_KEY = "dd-hcp";
export const HCP_MIN = 0;
export const HCP_MAX = 30;
export const HCP_DEFAULT = 15;
const SITE = "https://doglegdata.com";

// tally.js loads on its own: a page still works, and starts as fast, when a blocker or a bad connection stops that file.
globalThis.ddOpened = location.href; // it wants the address before a tool rewrites it
const counter = import("./tally.js").catch(() => null);
export const tally = async (event, detail) => (await counter)?.tally(event, detail);

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, decimals) => Number(v.toFixed(decimals));

function read(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key, value) {
  try { localStorage.setItem(key, value); } catch { /* blocked or full: the page goes on */ }
}

// "+2" is a plus handicap, better than scratch, so it reads as below zero.
function parse(text) {
  const s = String(text ?? "").trim().replace(",", ".");
  if (!/^[+\-\u2212]?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  const n = parseFloat(s.replace(/^[+\-\u2212]/, ""));
  return /^\d|^\./.test(s) ? n : -n;
}

// ---------------------------------------------------------------- the reader's handicap

export function getHcp({ max = HCP_MAX, decimals = 0 } = {}) {
  // A "+" in an address decodes to a space, so ?h=+2 arrives as " 2".
  const asked = new URLSearchParams(location.search).get("h")?.replace(/^ (?=\d)/, "+");
  const h = parse(asked) ?? parse(read(HCP_KEY)) ?? HCP_DEFAULT;
  return round(clamp(h, HCP_MIN, max), decimals);
}

export function setHcp(h) {
  write(HCP_KEY, String(h));
  const url = new URL(location.href);
  if (!url.searchParams.has("h")) return;
  url.searchParams.set("h", h);
  history.replaceState(history.state, "", url);
}

export function handicap(el, { max = HCP_MAX, decimals = 0, label = "Handicap", onChange = () => {} } = {}) {
  const change = (h) => { setHcp(h); onChange(h); };
  const control = stepper(el, { value: getHcp({ max, decimals }), min: HCP_MIN, max, decimals, label, onChange: change });
  onChange(control.value);
  // The Back button can bring this page back from memory after another page changed the handicap.
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    const h = getHcp({ max, decimals });
    if (h !== control.value) { control.set(h); }
  });
  return control;
}

const INDEX_KEY = "dd-index";
const wholeHcp = (i) => Math.round(clamp(i, HCP_MIN, HCP_MAX));
export function getIndex() {
  const h = getHcp(), i = parse(read(INDEX_KEY));
  return i !== null && wholeHcp(i) === h ? i : h; // another page has changed the handicap since
}
export function setIndex(i) {
  write(INDEX_KEY, String(i));
  setHcp(wholeHcp(i));
}

// ---------------------------------------------------------------- minus, typed number, plus

export function stepper(el, { value, min, max, step = 1, decimals = 0, plus = false, label = "Number", onChange = () => {} }) {
  if (!el.querySelector("input")) {
    const low = label.toLowerCase();
    el.innerHTML = `<button type="button" data-step="-1" aria-label="Lower ${low}">\u2212</button>` +
      `<input class="tile" type="text" autocomplete="off" aria-label="${label}">` +
      `<button type="button" data-step="1" aria-label="Raise ${low}">+</button>`;
  }
  el.classList.add("step");
  const input = el.querySelector("input");
  const buttons = [...el.querySelectorAll("[data-step]")];
  input.inputMode = decimals ? "decimal" : "numeric";
  let now = round(clamp(value, min, max), decimals);
  let pause;

  const show = (rewrite = true) => {
    if (rewrite) input.value = (plus && now < 0 ? "+" : "") + (plus ? Math.abs(now) : now).toFixed(Number.isInteger(now) ? 0 : decimals);
    // aria-disabled keeps keyboard focus on the button at the end of the range.
    for (const b of buttons) b.setAttribute("aria-disabled", String(Number(b.dataset.step) < 0 ? now <= min : now >= max));
  };
  const set = (v, rewrite = true) => {
    const next = round(clamp(v, min, max), decimals);
    const changed = next !== now;
    now = next;
    show(rewrite);
    if (changed) onChange(now);
  };
  const commit = () => {
    clearTimeout(pause);
    set(parse(input.value) ?? now);
  };

  for (const b of buttons) b.addEventListener("click", () => { commit(); set(now + Number(b.dataset.step) * step); });
  // The old number stays selected, so the next one typed replaces it.
  input.addEventListener("focus", () => input.select());
  input.addEventListener("click", () => {
    // Chrome puts its cursor in after the click event, which would undo a select() made here.
    const was = input.value;
    setTimeout(() => { if (input.value === was) input.select(); }, 30);
  });
  input.addEventListener("change", commit);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { commit(); input.select(); }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      commit();
      set(now + (e.key === "ArrowUp" ? step : -step));
      input.select();
    }
  });
  // Phones have no Enter key on the number pad, so a typed value also counts after a pause.
  input.addEventListener("input", () => {
    clearTimeout(pause);
    pause = setTimeout(() => {
      const v = parse(input.value);
      if (v !== null && v >= min && v <= max) set(v, false);
    }, 450);
  });

  show();
  return {
    get value() { return now; },
    set: (v) => set(v),
    setRange(lo, hi, v = now) {
      [min, max] = [lo, hi];
      now = round(clamp(v, min, max), decimals);
      show();
    },
  };
}

// ---------------------------------------------------------------- a slider with its number

/** Colors the track of a range input up to its knob. slider() calls it. Call it after setting a value by hand. */
export function fillTrack(input) {
  input.style.setProperty("--at", (input.value - input.min) / (input.max - input.min));
}

export function slider(el, { name, value, min, max, step, text, onChange = () => {} }) {
  const id = `${el.id}-range`;
  el.innerHTML = `<label for="${id}">${name} <small></small></label><b aria-hidden="true"></b><input type="range" id="${id}">`;
  const [note, number, input] = ["small", "b", "input"].map((s) => el.querySelector(s));
  const show = (v) => {
    const t = text(v);
    note.textContent = t.note ?? "";
    number.textContent = t.value;
    input.setAttribute("aria-valuetext", t.say ?? t.value);
    fillTrack(input);
  };
  const set = (v) => { input.value = v; show(v); };
  const setRange = (lo, hi, by, v) => { Object.assign(input, { min: lo, max: hi, step: by }); set(v); };
  input.addEventListener("input", () => { const v = Number(input.value); show(v); onChange(v); });
  setRange(min, max, step, value);
  return { get value() { return Number(input.value); }, set, setRange };
}

// ---------------------------------------------------------------- a typed number that may stay empty

export function numberField(input, { min, max, whole = false, patient = false, plus = false, onChange = () => {} }) {
  const error = Object.assign(document.createElement("span"), { className: "field-error", id: `${input.id}-error`, hidden: true });
  input.after(error);
  input.setAttribute("aria-describedby", error.id);
  let value = null, pause;
  const isBad = (n) => n === null || n < min || n > max || (whole && !Number.isInteger(n));
  const check = () => {
    const empty = input.value.trim() === "";
    const n = empty ? null : parse(input.value);
    const bad = !empty && isBad(n);
    value = bad ? null : n;
    input.setAttribute("aria-invalid", String(bad));
    error.hidden = !bad;
    error.textContent = bad ? `Type a ${whole ? "whole " : ""}number from ${plus && min < 0 ? `+${-min}` : min} to ${max}.` : "";
  };
  const report = () => { clearTimeout(pause); check(); onChange(value); };
  input.addEventListener("input", () => {
    clearTimeout(pause);
    if (patient && isBad(parse(input.value))) pause = setTimeout(report, 900); else report();
  });
  if (patient) input.addEventListener("change", report);
  return {
    get value() { return value; },
    set(text) { clearTimeout(pause); input.value = text; check(); },
    setRange(lo, hi) { [min, max] = [lo, hi]; check(); },
  };
}

// ---------------------------------------------------------------- folds and print

function openTarget(hash) {
  const target = hash.length > 1 && document.getElementById(decodeURIComponent(hash.slice(1)));
  if (!target) return;
  for (let fold = target.closest("details"); fold; fold = fold.parentElement.closest("details")) fold.open = true;
  target.scrollIntoView();
}
openTarget(location.hash);
document.addEventListener("click", (e) => {
  const link = e.target.closest?.('a[href^="#"]');
  if (link) openTarget(link.hash);
  if (e.target.closest?.("[data-print]")) print();
});

// ---------------------------------------------------------------- numbers that change

export function flip(el) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  el.classList.remove("is-flipped");
  void el.offsetWidth; // restarts the animation when the last one has not finished
  el.classList.add("is-flipped");
}

export function setNumber(el, text) {
  if (el.textContent === String(text)) return;
  el.textContent = text;
  flip(el);
}

// ---------------------------------------------------------------- a number on a slider that can also be typed

export function typedSlider(el, { value, min, max, step = 1, decimals = 0, trim = false, label, unit = "", onChange = () => {} }) {
  const id = `${el.id}-range`;
  el.innerHTML = `<label for="${id}">${label}</label>` +
    `<span class="typed"><input type="text" autocomplete="off" inputmode="${min < 0 ? "text" : decimals ? "decimal" : "numeric"}" aria-label="${label}${unit ? `, ${unit}` : ""}">${unit ? `<span aria-hidden="true">${unit}</span>` : ""}</span>` +
    `<input type="range" id="${id}" step="${step}">`;
  const [box, range] = el.querySelectorAll("input");
  let now = round(clamp(value, min, max), decimals);
  let pause;
  const text = () => now.toLocaleString("en-US", { minimumFractionDigits: trim ? Math.min(1, decimals) : Number.isInteger(now) ? 0 : decimals, maximumFractionDigits: decimals }).replace("-", "\u2212");
  const read = () => {
    const s = box.value.trim().replace("\u2212", "-").replace(/,(?=\d{3}(\D|$))/g, "").replace(",", ".");
    return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : null;
  };
  const show = (rewrite = true) => {
    if (rewrite) box.value = text();
    box.style.width = `${Math.max(1, box.value.length) + 0.3}ch`;
    range.value = now;
    range.style.setProperty("--at", (range.value - range.min) / (range.max - range.min)); // colors the track, where the page styles it
    range.setAttribute("aria-valuetext", unit ? `${text()} ${unit}` : text());
  };
  const limits = () => {
    // The drag stops on whole steps. A typed value reaches the exact limits.
    range.min = round(Math.ceil(min / step - 1e-9) * step, 4);
    range.max = round(Math.floor(max / step + 1e-9) * step, 4);
  };
  const set = (v, rewrite = true) => {
    const next = round(clamp(v, min, max), decimals);
    const changed = next !== now;
    now = next;
    show(rewrite);
    if (changed) onChange(now);
  };
  const commit = () => { clearTimeout(pause); set(read() ?? now); };
  range.addEventListener("input", () => { clearTimeout(pause); set(Number(range.value)); });
  box.addEventListener("focus", () => box.select());
  box.addEventListener("change", commit);
  box.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { commit(); box.select(); }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      commit();
      set(now + (e.key === "ArrowUp" ? step : -step));
      box.select();
    }
  });
  box.addEventListener("input", () => {
    clearTimeout(pause);
    box.style.width = `${Math.max(1, box.value.length) + 0.3}ch`;
    pause = setTimeout(() => { const v = read(); if (v !== null && v >= min && v <= max) set(v, false); }, 450);
  });
  limits();
  show();
  return {
    get value() { return now; },
    set: (v) => set(v),
    setRange(lo, hi, v = now) {
      [min, max] = [lo, hi];
      now = round(clamp(v, min, max), decimals);
      limits();
      show();
    },
  };
}

// ---------------------------------------------------------------- copy buttons

const pagePath = () => location.pathname.replace(/index\.html$/, "");
/** The reader's inputs as the address has them, without the tags that say how this reader got here and without the key called `secret`. */
const inputs = (secret) => {
  const kept = location.search.slice(1).split("&").filter((pair) => !/^(utm_[^=]*|tally)(=|$)/.test(pair) && pair.split("=")[0] !== secret).join("&");
  return kept && `?${kept}`;
};
const COPY = {
  link: (b) => SITE + pagePath() + inputs(b.dataset.secret),
  cite: () => `Dogleg Data, "${document.querySelector("h1").innerText.replace(/\s+/g, " ").trim()}", ${SITE.replace("https://", "")}${pagePath()}`,
};

/** Puts words on the clipboard. True when they are there. Call it while the tap is being handled. */
export async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers and pages without a secure address.
    const box = document.createElement("textarea");
    box.value = text;
    box.style.cssText = "position:fixed;top:0;opacity:0";
    ([...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body).append(box); // an open dialog lets nothing outside it be selected
    box.select();
    const ok = document.execCommand?.("copy") ?? false;
    box.remove();
    return ok;
  }
}

document.addEventListener("click", async (e) => {
  const b = e.target.closest?.("[data-copy]");
  if (!b || b.dataset.busy) return;
  const was = b.textContent;
  b.dataset.busy = "1";
  const ok = await copy(COPY[b.dataset.copy]?.(b) ?? b.dataset.copy);
  b.focus();
  b.textContent = ok ? "Copied" : "Copy failed";
  let status = document.getElementById("dd-status");
  if (!status) {
    status = Object.assign(document.createElement("p"), { id: "dd-status", className: "sr-only" });
    status.setAttribute("role", "status");
    document.body.append(status);
  }
  status.textContent = b.textContent;
  setTimeout(() => { b.textContent = was; status.textContent = ""; delete b.dataset.busy; }, 1600);
});
