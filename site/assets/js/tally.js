/*
 * Counts what readers do, as daily totals. No cookie, no id, nothing about who the reader is. The Worker in
 * workers/tally/ adds the numbers up and lists every event it takes. The About page tells readers what we count.
 *
 *   dd.js loads this file. A page without dd.js has its own <script type="module"> tag for it.
 *   import { tally } from "../assets/js/dd.js";
 *   tally("game", "regular start")       counts something only the page knows about
 *
 *   Every button, fold and link with an id counts by itself, once a page load, as "feature" with its data-feature or its id. A new one needs
 *   a name and nothing else. A feature without a button, such as a drag, calls tally("feature", "its-name").
 *
 *   ?tally=off in any address            stops counting this browser, ?tally=on starts again
 *   <button data-tally-off hidden>       the same switch, for a page
 *
 * It counts on doglegdata.com only, and never in a browser that a script drives.
 */

const HOSTS = ["doglegdata.com", "www.doglegdata.com"];
const OFF_KEY = "dd-tally";
const LAST_KEY = "dd-last"; // the reader's last visit day, YYYY-MM-DD
const SOURCE_KEY = "dd-source"; // what brought this tab's visit
const WAIT_MS = 3000;
const MOST = 40; // the Worker takes no more in one body
const GAPS = [[0, "same-day"], [1, "1-day"], [7, "2-7-days"], [30, "8-30-days"], [Infinity, "31-days-up"]];

/** Storage may be blocked. Then nothing is remembered and the page goes on. */
const store = (name) => ({
  get(key) { try { return window[name].getItem(key); } catch { return null; } },
  set(key, value) { try { window[name].setItem(key, value); } catch { /* blocked or full */ } },
  remove(key) { try { window[name].removeItem(key); } catch { /* blocked */ } },
});
const browser = store("localStorage"), tab = store("sessionStorage");

const isOff = () => browser.get(OFF_KEY) === "off";
const counting = () => HOSTS.includes(location.hostname) && navigator.webdriver !== true && !isOff();
const pathOf = (url) => url.pathname.replace(/(index)?\.html$/, "");
const bare = (hostname) => hostname.replace(/^www\./, "");

// dd.js keeps the address the reader opened, because many tools rewrite theirs before this file arrives.
const opened = new URL(globalThis.ddOpened ?? location.href);
const from = document.referrer ? new URL(document.referrer) : null;
const page = pathOf(location);
const device = !matchMedia("(pointer: coarse)").matches ? "computer" : Math.min(screen.width, screen.height) < 600 ? "phone" : "tablet";
let source = tab.get(SOURCE_KEY);
let queue = [], timer;

export function tally(event, detail = "") {
  if (!counting()) return;
  queue.push([event, detail]);
  timer ??= setTimeout(send, WAIT_MS);
}

function send() {
  clearTimeout(timer);
  timer = undefined;
  if (!counting()) queue = []; // the reader switched it off a moment ago
  while (queue.length) navigator.sendBeacon?.("/tally", JSON.stringify({ page, source, device, events: queue.splice(0, MOST) }));
}

// ---------------------------------------------------------------- a visit and a page view

function findSource() {
  const q = opened.searchParams, campaign = q.get("utm_campaign");
  const name = q.get("utm_source") ? q.get("utm_source") + (campaign ? `/${campaign}` : "")
    : q.has("g") && page === "/nine-greens/" ? "group-link" // the link of a group of friends. Its code stays here
    : q.has("d") && page === "/nine-greens/" ? "shared-game" // the game's "Challenge a friend" link
      : from && !HOSTS.includes(from.hostname) ? bare(from.hostname) : "";
  return name.toLowerCase().replace(/[^a-z0-9._/-]/g, "-").slice(0, 60) || "direct";
}

function visit() {
  source = findSource();
  tab.set(SOURCE_KEY, source);
  const now = new Date(), today = new Date(now - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  const last = browser.get(LAST_KEY), days = (Date.parse(today) - Date.parse(last)) / 864e5; // NaN without a last day
  const gap = GAPS.find(([most]) => days <= most)?.[1] ?? "first";
  tally("visit", gap);
  if (gap === "first" || last.slice(0, 7) < today.slice(0, 7)) tally("month");
  browser.set(LAST_KEY, today);
}

function view() {
  pressed.clear();
  const before = from?.origin === location.origin ? pathOf(from) : "";
  tally("view", /^[a-z0-9/-]{1,80}$/.test(before) ? before : ""); // a mistyped address on our 404 page is no page
}

// ---------------------------------------------------------------- what the reader does

/** A player who ticked "Leave my score out" in the game: no button counts there. The box is the word on the game's page, and the browser's memory on its others. */
function leftOut() {
  if (!page.startsWith("/nine-greens/")) return false;
  if (document.querySelector("[data-leave-out]:checked")) return true;
  try { return JSON.parse(browser.get("dd-nine-greens"))?.leaveOut === true; } catch { return false; }
}

const pressed = new Set(); // the features used since this page was opened

/** The name a press counts under, or "". It is one we wrote: an id that a script fills in may hold a group's code, so such a button needs a data-feature (features.test.mjs). A copy button is a share. */
function featureAt(target) {
  const el = target.closest?.("main button, main summary, main a[id], main [data-feature]"), own = el?.localName === "summary" ? el.parentElement : el;
  if (!own || own.matches("[data-copy], [data-tally-off]")) return "";
  return own.dataset.feature || own.id;
}

/** In the capture phase, because the game stops its share click before it gets here. */
function listen() {
  let used = false;
  const use = (e) => {
    if (used || !e.isTrusted) return;
    used = true;
    tally("use");
  };
  document.addEventListener("input", use, true);
  document.addEventListener("click", (e) => {
    const copy = e.target.closest?.("[data-copy]"), link = e.target.closest?.("a[href]");
    if (e.target.closest?.("main button:not([data-copy])")) use(e); // a copy is a share, not a use
    const feature = e.isTrusted ? featureAt(e.target) : "";
    if (feature && !pressed.has(feature) && !leftOut()) {
      pressed.add(feature);
      tally("feature", feature);
    }
    if (copy) tally("share", ["link", "cite"].includes(copy.dataset.copy) ? copy.dataset.copy : copy.id || "text");
    if (link?.hostname && !HOSTS.includes(link.hostname)) tally("out", bare(link.hostname)); // an email link has no hostname
  }, true);
}

// ---------------------------------------------------------------- the switch, and the start

const asked = opened.searchParams.get("tally");
if (asked === "off") browser.set(OFF_KEY, "off");
if (asked === "on") browser.remove(OFF_KEY);

for (const button of document.querySelectorAll("[data-tally-off]")) {
  const show = () => { button.textContent = isOff() ? "Count this browser again" : "Stop counting this browser"; };
  button.addEventListener("click", () => {
    if (isOff()) browser.remove(OFF_KEY);
    else browser.set(OFF_KEY, "off");
    show();
  });
  show();
  button.hidden = false;
}

function begin() {
  if (source === null) visit();
  view();
  listen();
  addEventListener("pageshow", (e) => { if (e.persisted) view(); }); // the Back button brought this page back from memory
  document.addEventListener("visibilitychange", () => { if (document.hidden) send(); });
  addEventListener("pagehide", send);
}
if (counting()) {
  // Chrome may load a page before the reader asks for it.
  if (document.prerendering) document.addEventListener("prerenderingchange", begin, { once: true });
  else begin();
}
