// Measures every page of a site folder at laptop and phone width. Run it before and after a page is redesigned.
// Usage: node scripts/design/measure.mjs <site folder> <out.json> [page ...]     Exits 1 if a page breaks a limit and --gate is passed.
import http from "http"; import fs from "fs"; import path from "path"; import { createRequire } from "module";
const root = path.resolve(import.meta.dirname, "../.."), require = createRequire(root + "/package.json");
const puppeteer = (await import(require.resolve("puppeteer-core"))).default, axe = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const gate = process.argv.includes("--gate"), [site, out, ...only] = process.argv.slice(2).filter(a => a !== "--gate");
const T = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml" };
const srv = http.createServer((q, r) => { let f = path.resolve(site, "." + decodeURIComponent(q.url.split("?")[0])); if (q.url.split("?")[0].endsWith("/")) f = path.join(f, "index.html"); if (!f.startsWith(path.resolve(site) + path.sep)) { r.writeHead(404).end(); return; } fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { "content-type": T[path.extname(f)] || "text/plain" }); r.end(b); }); });
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${srv.address().port}/`;
const pages = only.length ? only : fs.readdirSync(site, { recursive: true }).filter(f => f.endsWith(".html") && !f.includes("nine-greens/beat/")).sort();
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: process.getuid?.() === 0 ? ["--no-sandbox"] : [] });
const jobs = pages.flatMap(p => [["laptop", 1440, 900], ["phone", 390, 844]].map(v => [p, ...v])), res = {};
await Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length) {
  const [p, n, w, h] = jobs.shift(), pg = await b.newPage(), errors = [];
  pg.on("pageerror", e => errors.push(e.message));
  await pg.setRequestInterception(true); pg.on("request", r => /cloudflareinsights|cdn-cgi/.test(r.url()) ? r.abort() : r.continue());
  await pg.setViewport({ width: w, height: h, isMobile: n === "phone", hasTouch: n === "phone" });
  await pg.goto(base + p, { waitUntil: "networkidle2", timeout: 45000 }).catch(e => errors.push(e.message));
  await new Promise(r => setTimeout(r, 800)); await pg.evaluate(axe);
  const m = await pg.evaluate(async () => {
    const shown = e => e.checkVisibility({ visibilityProperty: true }), fold = innerHeight;
    let chars = 0, small = 0, foldWords = 0; const smallest = [];
    for (const e of document.body.querySelectorAll("*")) { if (!shown(e) || /^(SCRIPT|STYLE)$/.test(e.tagName)) continue;
      const t = [...e.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent.trim()).join(" ").trim(); if (!t) continue;
      const box = e.getBoundingClientRect(), k = e.ownerSVGElement ? (e.ownerSVGElement.getScreenCTM()?.a || 1) : 1, px = parseFloat(getComputedStyle(e).fontSize) * k;
      chars += t.length; if (px < 13.95) { small += t.length; if (smallest.length < 5) smallest.push(`${px.toFixed(1)}px "${t.slice(0, 40)}"`); } if (box.top < fold && box.bottom > 0) foldWords += t.split(/\s+/).length; }
    const ctl = [...document.querySelectorAll("input:not([type=hidden]),select,button,[role=slider],[role=tab]")].filter(shown);
    const foldControls = ctl.filter(e => { const r = e.getBoundingClientRect(); return r.top < fold && r.bottom > 0; }).length;
    const a = await axe.run();
    return { words: document.body.innerText.split(/\s+/).length, foldWords, controls: ctl.length, foldControls, smallest, smallTextPct: Math.round(100 * small / chars), overflow: document.documentElement.scrollWidth - innerWidth, height: document.documentElement.scrollHeight, axe: a.violations.filter(v => /serious|critical/.test(v.impact)).map(v => v.id) };
  });
  (res[p] ||= {})[n] = { ...m, errors }; await pg.close(); } }));
await b.close(); srv.closeAllConnections(); srv.close();
const sorted = Object.fromEntries(Object.keys(res).sort().map(k => [k, res[k]])); if (out) fs.writeFileSync(out, JSON.stringify(sorted, null, 1) + "\n");
let bad = 0;
for (const [p, v] of Object.entries(sorted)) { const L = v.laptop, P = v.phone; console.log(p.padEnd(36), `words ${L.words}`.padEnd(12), `first screen ${L.foldWords}/${P.foldWords}`.padEnd(22), `controls ${L.foldControls} of ${L.controls}`.padEnd(18), `small text ${L.smallTextPct}%/${P.smallTextPct}%`.padEnd(22), [...new Set([...L.axe, ...P.axe])].join(","), L.overflow > 0 || P.overflow > 0 ? "OVERFLOW" : "", [...L.errors, ...P.errors].join("|"));
  if (L.smallest.length || P.smallest.length || L.foldControls > 12 || P.foldControls > 12 || L.overflow > 0 || P.overflow > 0 || L.axe.length || P.axe.length || L.errors.length || P.errors.length) bad++; }
if (gate) for (const [p, v] of Object.entries(sorted)) for (const n of ["laptop", "phone"]) for (const t of v[n].smallest) console.log(`  small text on ${p} (${n}): ${t}`);
if (gate && bad) { console.log(`${bad} page(s) break a limit`); process.exit(1); }
