// Opens Nine Greens while the host answers with one script from another deploy, and waits for the game to start.
// Run it with: node scripts/design/nine-greens-deploy-check.mjs
// It fails if the game does not start once the scripts match, if it starts on a mix the page could still wait out,
// if a script that never matches keeps a player out, or if a broken one leaves no word on the screen.

import { openSite, siteText } from "./page-check.mjs";

const SERVICE = siteText("nine-greens/service.js"), GREENS = siteText("nine-greens/greens.js");
const noExport = SERVICE.replace("export function extraOf", "function extraOf").replace("export const extraOf", "const extraOf");
if (noExport === SERVICE) throw new Error("service.js has no export called extraOf, so nothing would break here");
const site = await openSite(), problems = [];

/** Loads 1 to `bad` get `text` in place of `file`. */
const CASES = [
  { name: "every script matches", file: "service.js", text: SERVICE, bad: 0, loads: 1, starts: true },
  { name: "an old script without an export, twice", file: "service.js", text: noExport, bad: 2, loads: 3, starts: true },
  { name: "an old script that would run unseen, once", file: "greens.js", text: `${GREENS}\nwindow.old = true;\n`, bad: 1, loads: 2, starts: true },
  { name: "a script that never matches and works", file: "greens.js", text: `${GREENS}\nwindow.old = true;\n`, bad: 99, loads: 5, starts: true, old: true },
  { name: "a script that never works", file: "service.js", text: noExport, bad: 99, loads: 5, starts: false },
  { name: "an old script, with storage blocked", file: "greens.js", text: `${GREENS}\nwindow.old = true;\n`, bad: 99, loads: 1, starts: true, old: true, blocked: true },
];
await Promise.all(CASES.map(async ({ name, file, text, bad, loads, starts, old = false, blocked = false }) => {
  let n = 0;
  const page = await site.open("nine-greens/", 390, async (p) => {
    if (blocked) await p.evaluateOnNewDocument(() => Object.defineProperty(window, "sessionStorage", { get() { throw new DOMException("blocked", "SecurityError"); } }));
    await p.setRequestInterception(true);
    p.on("request", (r) => {
      const path = new URL(r.url()).pathname;
      if (r.isNavigationRequest()) n++;
      return path === `/nine-greens/${file}` && n <= bad ? r.respond({ status: 200, contentType: "text/javascript", body: text }) : r.continue();
    });
  });
  const ended = () => page.waitForFunction(() => document.getElementById("app-loading")?.hidden, { timeout: 45000, polling: 100 });
  for (let i = 0; ; i++) try { await ended(); break; } catch (e) { if (i > 6 || !/context|detached|navigat/i.test(e.message)) { problems.push(`${name}: still loading, ${e.message}`); break; } } // the page reloaded under the wait
  const got = await page.evaluate(() => ({ starts: document.getElementById("app-error").hidden && !!document.getElementById("length").textContent, old: !!window.old }));
  if (n !== loads || got.starts !== starts || got.old !== old) problems.push(`${name}: ${JSON.stringify({ loads: n, ...got })}, not ${JSON.stringify({ loads, starts, old })}`);
}));
// A script that never works throws by design; no other case may.
site.problems.splice(0, Infinity, ...site.problems.filter((p) => !/does not provide an export named 'extraOf'/.test(p)), ...problems);
await site.close("Nine Greens in a deploy", CASES.length);
