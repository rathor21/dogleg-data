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
 * ANY NUMBER WITH MINUS AND PLUS
 *   stepper(el, { value, min, max, step = 1, decimals = 0, label, onChange })
 *                                        same return value. onChange runs on changes only. setRange is
 *                                        quiet: it never calls onChange, so one control can move another.
 *   Both take an empty element, or the markup in docs/design/parts.html with its buttons and
 *   input already there. A typed value counts after a short pause, on Enter, or on leaving the field.
 *
 * A TYPED NUMBER THAT MAY STAY EMPTY
 *   numberField(input, { min, max, onChange })
 *                                        for an <input> inside a .field label. onChange(v) runs on each
 *                                        keystroke, with null for an empty box or a number out of range. A bad
 *                                        number gets a message with the limits. Returns
 *                                        { value, set(text), setRange(min, max) }, both quiet.
 *
 * A NUMBER ON A SLIDER
 *   slider(el, { value, min, max, step = 1, label, unit = "yards", short = "yd", onChange })
 *                                        fills an empty element with a named slider and its number. onChange(v)
 *                                        runs while it moves. Returns { value, set(v) }, and set is quiet.
 *
 * FOLDS
 *   A link to #id opens the fold that has or holds that id, on load and on click.
 *   <button data-print>                  prints the page. dd.css prints the folds open.
 *
 * NUMBERS THAT CHANGE
 *   setNumber(el, text)                  writes text and flips the tile if the text changed.
 *   flip(el)                             the flip alone. Does nothing under prefers-reduced-motion.
 *
 * COPY BUTTONS, wired on every page that loads this file
 *   <button data-copy="link">            copies the address with the reader's inputs in it
 *   <button data-copy="cite">            copies: Dogleg Data, "<h1>", doglegdata.com/<page>/
 *   <button data-copy="any other text">  copies that text
 *
 * Storage may be blocked. Every page still works, and forgets the handicap.
 */

export const HCP_KEY = "dd-hcp";
export const HCP_MIN = 0;
export const HCP_MAX = 30;
export const HCP_DEFAULT = 15;
const SITE = "https://doglegdata.com";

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

// ---------------------------------------------------------------- minus, typed number, plus

export function stepper(el, { value, min, max, step = 1, decimals = 0, label = "Number", onChange = () => {} }) {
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
    if (rewrite) input.value = now.toFixed(Number.isInteger(now) ? 0 : decimals);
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

// ---------------------------------------------------------------- a typed number that may stay empty

export function numberField(input, { min, max, onChange = () => {} }) {
  const error = Object.assign(document.createElement("span"), { className: "field-error", id: `${input.id}-error`, hidden: true });
  input.after(error);
  input.setAttribute("aria-describedby", error.id);
  let value = null;
  const check = () => {
    const empty = input.value.trim() === "";
    const n = empty ? null : parse(input.value);
    const bad = !empty && (n === null || n < min || n > max);
    value = bad ? null : n;
    input.setAttribute("aria-invalid", String(bad));
    error.hidden = !bad;
    error.textContent = bad ? `Type a number from ${min} to ${max}.` : "";
  };
  input.addEventListener("input", () => { check(); onChange(value); });
  return {
    get value() { return value; },
    set(text) { input.value = text; check(); },
    setRange(lo, hi) { [min, max] = [lo, hi]; check(); },
  };
}

// ---------------------------------------------------------------- a number on a slider

export function slider(el, { value, min, max, step = 1, label, unit = "yards", short = "yd", onChange = () => {} }) {
  el.classList.add("field", "slider");
  el.innerHTML = `<label for="${el.id}-in"></label><b aria-hidden="true"></b><input type="range" id="${el.id}-in" min="${min}" max="${max}" step="${step}">`;
  const [name, number, input] = el.children;
  name.textContent = label;
  const show = () => {
    number.textContent = `${input.value} ${short}`;
    input.setAttribute("aria-valuetext", `${input.value} ${unit}`);
  };
  const set = (v) => { input.value = v; show(); }; // the browser keeps it on a step and inside the range
  input.addEventListener("input", () => { show(); onChange(Number(input.value)); });
  set(value);
  return { get value() { return Number(input.value); }, set };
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

// ---------------------------------------------------------------- copy buttons

const pagePath = () => location.pathname.replace(/index\.html$/, "");
const COPY = {
  link: () => SITE + pagePath() + location.search,
  cite: () => `Dogleg Data, "${document.querySelector("h1").innerText.replace(/\s+/g, " ").trim()}", ${SITE.replace("https://", "")}${pagePath()}`,
};

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers and pages without a secure address.
    const box = document.createElement("textarea");
    box.value = text;
    box.style.cssText = "position:fixed;top:0;opacity:0";
    document.body.append(box);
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
  const ok = await copy(COPY[b.dataset.copy]?.() ?? b.dataset.copy);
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
