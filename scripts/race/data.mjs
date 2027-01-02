#!/usr/bin/env node
// Builds the numbers behind the ranking race videos.
//
//   node scripts/race/data.mjs           rebuilds launch/races/data/*.json from the page versions in
//                                        launch/races/revisions.json
//   node scripts/race/data.mjs --latest  moves every page to its newest version first
//
// Each race is counted one win, one week or one season at a time, then checked against a second
// count: the totals table on another page, or the running win number beside each winner. A count
// that disagrees stops the build and writes nothing.

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const HOME = new URL("../../launch/races/", import.meta.url);
const PINS = new URL("revisions.json", HOME);
const CACHE = new URL("cache/", HOME);

const season = (y) => (y >= 2014 && y <= 2023 ? `${y - 1}–${String(y % 100).padStart(2, "0")} PGA Tour` : `${y} PGA Tour`);
export const SEASONS = Array.from({ length: 21 }, (_, i) => 2006 + i);
const PAGES = {
  majors: "Chronological list of men's major golf champions",
  majorTotals: "List of men's major championships winning golfers",
  menNo1: "List of world number one male golfers",
  womenNo1: "Women's World Golf Rankings",
  tourTotals: "List of golfers with most PGA Tour wins",
  womenMajors: "Chronological list of LPGA major golf champions",
  womenMajorTotals: "List of LPGA major championship winning golfers",
  ...Object.fromEntries(SEASONS.map((y) => [`tour${y}`, season(y)])),
};

// ---------- reading the pages ----------

// Wikipedia limits readers by address, so each page is one request, with a pause and no quick retry.
function get(url, params) {
  const args = Object.entries(params).flatMap(([k, v]) => ["--data-urlencode", `${k}=${v}`]);
  for (const wait of [0, 20, 60]) {
    spawnSync("sleep", [String(wait)]);
    const r = spawnSync("curl", ["-sS", "-m", "60", "-w", "\n%{http_code}", "-G", "-A", "golf-stats-reader/1.0", url, ...args], { encoding: "utf8", maxBuffer: 1 << 28 });
    if (r.status !== 0) throw new Error(`Wikipedia: ${r.stderr.trim()}`);
    const cut = r.stdout.lastIndexOf("\n");
    if (r.stdout.slice(cut + 1) === "200") return r.stdout.slice(0, cut);
    if (r.stdout.slice(cut + 1) !== "429") throw new Error(`Wikipedia answered ${r.stdout.slice(cut + 1)}`);
  }
  throw new Error("Wikipedia is limiting this address. Try again in a few minutes.");
}

const sha1 = (text) => createHash("sha1").update(text).digest("hex");

function pinLatest() {
  const { query } = JSON.parse(get("https://en.wikipedia.org/w/api.php", { action: "query", format: "json", formatversion: 2, prop: "revisions", rvprop: "ids|timestamp|sha1", titles: Object.values(PAGES).join("|") }));
  const byTitle = new Map(query.pages.map((p) => [p.title, p.revisions?.[0]]));
  const pins = Object.entries(PAGES).map(([key, title]) => {
    const rev = byTitle.get(title);
    if (!rev) throw new Error(`no page "${title}"`);
    return [key, { title, revision: rev.revid, edited: rev.timestamp, sha1: rev.sha1, url: `https://en.wikipedia.org/w/index.php?oldid=${rev.revid}` }];
  });
  writeFileSync(PINS, `${JSON.stringify({ read: new Date().toISOString().slice(0, 10), pages: Object.fromEntries(pins) }, null, 2)}\n`);
}

function readPages() {
  const { pages } = JSON.parse(readFileSync(PINS, "utf8"));
  mkdirSync(CACHE, { recursive: true });
  return Object.fromEntries(Object.entries(pages).map(([key, p]) => {
    const file = new URL(`${p.revision}.txt`, CACHE);
    if (!existsSync(file)) {
      spawnSync("sleep", ["1.5"]);
      writeFileSync(file, get("https://en.wikipedia.org/w/index.php", { oldid: p.revision, action: "raw" }));
    }
    const text = readFileSync(file, "utf8");
    if (sha1(text) !== p.sha1) throw new Error(`${p.title}: the text is not version ${p.revision}`);
    return [key, text];
  }));
}

// ---------- wikitext ----------

const LINK = String.raw`'*\[\[(?:[^\]|]*\|)?([^\]|]+)\]\]'*`; // majors print the winner in bold
// Pages spell some names two ways. The first is the one on screen.
const ALIASES = { "Tom Morris Sr.": "Old Tom Morris", "Tom Morris Jr.": "Young Tom Morris", "James Anderson": "Jamie Anderson", "John Ball, Jnr": "John Ball", "William Auchterlonie": "Willie Auchterlonie", "Willie MacFarlane": "Willie Macfarlane", "Yang Yong-eun": "Y. E. Yang", "Chako Higuchi": "Hisako Higuchi", "Jody Rosenthal": "Jody Anschutz", "Cathy Johnston": "Cathy Johnston-Forbes", "Jang Jeong": "Jeong Jang", "Peggy Kirk": "Peggy Kirk Bell", "So Yeon Ryu": "Ryu So-yeon", "So-Yeon Ryu": "Ryu So-yeon", "Y.E. Yang": "Y. E. Yang" };
const clean = (name) => { const n = name.replace(/\s+/g, " ").trim(); return ALIASES[n] ?? n; };

function section(text, heading, level = "==") {
  const from = text.indexOf(`\n${level}${heading}${level}`);
  const spaced = from < 0 ? text.indexOf(`\n${level} ${heading} ${level}`) : from;
  if (spaced < 0) throw new Error(`no section "${heading}"`);
  const next = text.slice(spaced + 4).search(/\n==[^=]/);
  return next < 0 ? text.slice(spaced) : text.slice(spaced, spaced + 4 + next);
}
const rowsOf = (text) => text.split(/\n\|-[^\n]*/).slice(1);
const sortname = (row) => { const m = row.match(/\{\{sortname\|([^|}]*)\|([^|}]+)/); return m && clean(`${m[1]} ${m[2]}`); };
const MONTHS = "JanFebMarAprMayJunJulAugSepOctNovDec";
const at = (y, m, d) => { const a = Date.UTC(y, 0, 1), b = Date.UTC(y + 1, 0, 1); return y + (Date.UTC(y, m - 1, d) - a) / (b - a); };

const dayOf = (t) => { const y = Math.floor(t); return Math.round((Date.UTC(y, 0, 1) + (t - y) * (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1))) / 86_400_000); };

// ---------- one parser per page ----------

/** Every official PGA Tour win: { t, name, country, count } where count is the page's own running total. */
export function parseSeason(text, y) {
  const wrapped = y >= 2014 && y <= 2023;
  let year = wrapped ? y - 1 : y, last = 0;
  const [official, unofficial = ""] = section(text, "Schedule").split(/\n===\s*Unofficial[^\n]*/);
  const wins = [];
  const read = (row, numberedOnly) => {
    const plain = row.match(/^\n\|\s*(?:<s>)?\s*([A-Z][a-z]{2})[a-z]*\.? (\d{1,2})/);
    const dated = row.match(/^\n\|\s*\{\{dts\|(\d{1,2}) ([A-Z][a-z]{2})[a-z]* (\d{4})/);
    if (!plain && !dated) return;
    const date = plain ?? [dated[0], dated[2], dated[1]];
    const month = MONTHS.indexOf(date[1]) / 3 + 1;
    if (month < last - 6) year += 1;
    last = month;
    for (const m of row.matchAll(new RegExp(String.raw`\{\{flagicon\|([^}|]+)[^}]*\}\}\s*${LINK}\s*(?:\(a\)\s*)?(?:\((\d+)\))?`, "g"))) {
      if (m[3] || !numberedOnly) wins.push({ t: at(year, month, Number(date[2])), name: clean(m[2]), country: m[1].trim(), count: m[3] ? Number(m[3]) : null });
    }
  };
  rowsOf(official).forEach((row) => read(row, false));
  // A few events paid no official money and still counted as a win for a Tour member (Poulter in China,
  // 2012). The page gives those winners a running number and nobody else in that table.
  year = y; last = 0;
  rowsOf(unofficial).forEach((row) => read(row, true));
  return wins.sort((a, b) => a.t - b.t);
}

/** Career wins on the all-time list. */
export function parseTourTotals(text) {
  return new Map(rowsOf(section(text, "List")).flatMap((row) => {
    const name = sortname(row) ?? row.match(new RegExp(LINK))?.[1];
    const total = row.match(/\|\|\s*\d{4}–[^|]*\|\|\s*(\d+)\s*\|\|/);
    return name && total ? [[clean(name), Number(total[1])]] : [];
  }));
}

/** Faults in a list of wins, where each player's own running totals must go up by one. */
export function countFaults(wins) {
  const last = new Map(), faults = [];
  for (const w of wins) {
    if (w.count === null) continue;
    const before = last.get(w.name);
    if (before !== undefined && w.count !== before + 1) faults.push(`${w.name} goes from ${before} to ${w.count} at ${w.t.toFixed(2)}`);
    last.set(w.name, w.count);
  }
  return faults;
}

export function parseMoney(text, y) {
  return rowsOf(section(text, "Money list")).flatMap((row) => {
    const m = row.match(new RegExp(String.raw`\{\{flagicon\|([^}|]+)[^}]*\}\}\s*${LINK}[^\n]*?\|\|[^\n]*?([\d,]{7,})`));
    return m ? [{ t: y, name: clean(m[2]), country: m[1].trim(), dollars: Number(m[3].replaceAll(",", "")) }] : [];
  });
}

/** Men's majors: { t, name, country, event }. The Order column says which major came first that year. */
export function parseMajors(text) {
  const out = [];
  for (const row of rowsOf(section(text, "By year").replace(/<ref[^>]*>.*?<\/ref>/gs, ""))) {
    const y = row.match(/\[\[(\d{4}) in [^\]|]+\|\d{4}\]\]/);
    if (!y) continue;
    const order = row.match(/\n\|\s*(?:[^|\n]*\|)?\s*([OUPM]{1,4})\s*(?:\{\{|<|\n)/)?.[1] ?? "";
    const found = [...row.matchAll(new RegExp(String.raw`\{\{flagicon\|([^}|]+)[^}]*\}\}\s*${LINK}[^\n]*?(?:\[\[\d{4} ([^\]|]+)\||\()(\d+)/(\d+)`, "g"))];
    const eventOf = (m) => m[3] && (/^Open/.test(m[3]) ? "O" : /^U\.S\./.test(m[3]) ? "U" : /^PGA/.test(m[3]) ? "P" : "M");
    if (found.length !== order.length) throw new Error(`${y[1]}: ${found.length} winners for the order "${order}"`);
    for (const m of found) {
      // One winner has no link to the event (1974): it is the event nobody else took that year.
      const event = eventOf(m) ?? [...order].find((e) => !found.some((f) => eventOf(f) === e));
      const place = order.indexOf(event);
      if (place < 0) throw new Error(`${y[1]}: ${event} is not in the order "${order}"`);
      out.push({ t: Number(y[1]) + (place + 1) / (order.length + 1), name: clean(m[2]), country: m[1].trim(), event, count: Number(m[4]), of: Number(m[5]) });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

export function parseMajorTotals(text) {
  return new Map(rowsOf(section(text, "By golfer")).flatMap((row) => {
    const name = sortname(row) ?? row.match(new RegExp(LINK))?.[1];
    const total = [...row.matchAll(/\n\|\s*'*(\d+)'*\s*(?=\n|$)/g)].at(-1);
    return name && total ? [[clean(name), Number(total[1])]] : [];
  }));
}

/** Women's majors, one row per player with the years she won. A year has no date, so ties inside a year share it. */
export function parseWomenMajors(text) {
  const out = [];
  for (const row of rowsOf(text.replace(/<ref[^>]*>.*?<\/ref>/gs, ""))) {
    // Two flags (Saso, Lidback): the first is the one she won under first.
    const m = row.match(new RegExp(String.raw`^\n\|\s*\d+\s*\|\|\s*${LINK}\s*\|\|\s*\{\{(?:flagcountry\|)?([A-Z]{3})[^\n]*?'''(\d+)'''(.*)`, "s"));
    if (!m) continue;
    const years = [...m[4].matchAll(/\b(19\d\d|20\d\d)\b/g)].map((x) => Number(x[1])).sort();
    if (years.length !== Number(m[3])) throw new Error(`${m[1]}: ${years.length} years listed, total says ${m[3]}`);
    for (const y of years) out.push({ t: y + 0.5, name: clean(m[1]), country: m[2] });
  }
  return out.sort((a, b) => a.t - b.t);
}

export function parseWomenMajorTotals(text) {
  return new Map(rowsOf(text).flatMap((row) => {
    const m = row.match(new RegExp(String.raw`${LINK}[^\n]*?\|\|[^\n]*?'''(\d+)'''`));
    return m ? [[clean(m[1]), Number(m[2])]] : [];
  }));
}

/** Spells at No. 1: { from, to, name, country, weeks, total }. */
export function parseNo1(text, heading, end) {
  const day = (s) => { const d = new Date(`${s} UTC`); return at(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); };
  return rowsOf(section(text, heading).split(/\n===/)[0]).flatMap((raw) => {
    const row = raw.replace(/\|\|\s*(\d{1,2} [A-Z][a-z]+ \d{4})\s*\|\|/g, "|| {{dts|$1}} ||"); // one date cell has no template
    const name = sortname(row);
    const dates = [...row.matchAll(/\{\{(?:start date|end date|dts)\|(?:(\d{4})\|(\d{1,2})\|(\d{1,2})|(\d{1,2} \w+ \d{4}))/g)].map((m) => (m[4] ? day(m[4]) : at(+m[1], +m[2], +m[3])));
    if (!name || !dates.length) return [];
    const tail = row.slice(row.search(/\{\{(?:start date|dts)/)).replace(/\{\{(?:start date|end date|dts)[^}]*\}\}/g, "").replace(/\{\{nts\|([\d,]+)\}\}/g, "$1").replace(/<ref.*$/s, "").replace(/\{\{efn.*?\}\}/gs, "").replace(/style="[^"]*"/g, "");
    const [weeks, total] = [...tail.matchAll(/(?<![\w-])(\d+)(?![\w-])/g)].map((m) => Number(m[1]));
    const country = row.match(/\{\{(?:flagicon\|)?([A-Z]{3})\}\}/)?.[1];
    return [{ from: dates[0], to: dates[1] ?? end, name, country, weeks, total }];
  });
}

/** A table's rows as plain cells, with merged cells copied into each row they cover. */
export function grid(table) {
  const carried = [];
  return rowsOf(table).map((row) => {
    const cells = row.replace(/\{\{efn[^]*?\}\}\}?\}?/g, "").replace(/\{\{[^{}]*\}\}/g, (t) => t.replaceAll("||", "| |")).split(/\n[|!](?![}\-+])|\|\|/).slice(1);
    const out = [];
    for (let col = 0; cells.length || carried[col]?.left; col++) {
      if (carried[col]?.left) { carried[col].left -= 1; out.push(carried[col].text); continue; }
      const cell = cells.shift();
      const [, attrs, text] = cell.match(/^((?:\s*[\w-]+\s*=\s*(?:"[^"]*"|[^\s|"]+))*)\s*\|?([^]*)$/);
      const span = Number(attrs.match(/rowspan\s*=\s*"?(\d+)/)?.[1] ?? 1);
      out.push(text.trim());
      if (span > 1) carried[col] = { left: span - 1, text: text.trim() };
    }
    return out;
  });
}

export function parseNo1Totals(text, heading, level) {
  const from = text.indexOf(`${level}${heading}${level}`);
  if (from < 0) throw new Error(`no section "${heading}"`);
  const table = text.slice(from, text.indexOf("\n==", from + 8));
  const header = [...table.matchAll(/\n!([^\n]*)/g)].map((m) => m[1].split("|").at(-1).trim());
  return new Map(grid(table).filter((r) => r.length > header.indexOf("Weeks") && sortname(r[header.indexOf("Player")])).map((r) => [sortname(r[header.indexOf("Player")]), parseInt(r[header.indexOf("Weeks")], 10)]));
}

// ---------- races ----------

/** Adds up events into one list of [t, value] steps per name. */
export function tally(events, by = "name") {
  const out = new Map();
  for (const e of events) {
    const steps = out.get(e[by]) ?? [];
    steps.push([Number(e.t.toFixed(3)), (steps.at(-1)?.[1] ?? 0) + 1]);
    out.set(e[by], steps);
  }
  return out;
}

const COUNTRY = { ENG: "England", SCO: "Scotland", USA: "United States", RSA: "South Africa", AUS: "Australia", JER: "Jersey", FRA: "France", ARG: "Argentina", NZL: "New Zealand", ESP: "Spain", ZIM: "Zimbabwe", GER: "Germany", FRG: "Germany", WAL: "Wales", FIJ: "Fiji", CAN: "Canada", IRL: "Ireland", NIR: "Northern Ireland", KOR: "South Korea", ITA: "Italy", JPN: "Japan", SWE: "Sweden", NOR: "Norway", MEX: "Mexico", TPE: "Taiwan", TWN: "Taiwan", THA: "Thailand", COL: "Colombia", CHI: "Chile", AUT: "Austria", BEL: "Belgium", DEN: "Denmark", DNK: "Denmark", CHN: "China", IND: "India", PHI: "Philippines", FIN: "Finland", PAR: "Paraguay", PUR: "Puerto Rico", VEN: "Venezuela", TTO: "Trinidad and Tobago", SVK: "Slovakia", DOM: "Dominican Republic", PER: "Peru", URU: "Uruguay", ZAF: "South Africa", POL: "Poland", SUI: "Switzerland", BRA: "Brazil", RHO: "Zimbabwe" };
// Codes that changed while the country did not. GBR is Justin Rose at the Olympics. A player keeps one flag for the whole race.
const SAME = { FRG: "GER", DEU: "GER", FJI: "FIJ", CHL: "CHI", PHL: "PHI", ZWE: "ZIM", JEY: "JER", GBR: "ENG", PRI: "PUR", TWN: "TPE", RHO: "ZIM", ZAF: "RSA", DNK: "DEN" };
const flag = (code) => { const c = SAME[code] ?? code.slice(0, 3); if (!COUNTRY[c]) throw new Error(`no country for "${code}"`); return c; };

function expect(race, label, got, want, whole = true) {
  const off = [...want].filter(([name, n]) => (got.get(name) ?? 0) !== n).map(([name, n]) => `${name}: counted ${got.get(name) ?? 0}, ${label} says ${n}`);
  // The list must also know everyone we counted, unless it is a top 50.
  if (whole) off.push(...[...got.keys()].filter((name) => !want.has(name)).map((name) => `${name}: counted ${got.get(name)}, not on ${label}`));
  if (off.length) throw new Error(`${race}:\n  ${off.join("\n  ")}`);
  return `${want.size} totals match ${label}`;
}
const finals = (steps) => new Map([...steps].map(([name, s]) => [name, s.at(-1)[1]]));

export function buildRaces(pages) {
  const wins = SEASONS.flatMap((y) => parseSeason(pages[`tour${y}`], y)).sort((a, b) => a.t - b.t);
  const faults = countFaults(wins);
  if (faults.length) throw new Error(`tour wins:\n  ${faults.join("\n  ")}`);
  const career = parseTourTotals(pages.tourTotals);
  const lastCount = new Map(wins.map((w) => [w.name, w.count]));
  const both = new Map([...career].filter(([name]) => lastCount.has(name)));
  const careerCheck = expect("tour wins", "the career list", lastCount, both, false);
  const majors = parseMajors(pages.majors);
  const womens = parseWomenMajors(pages.womenMajors);
  const flags = (events) => new Map(events.map((e) => [e.name, flag(e.country)]));

  const race = (id, o) => ({ id, seconds: 26, ...o });
  const counted = (id, events, o) => {
    const steps = tally(events), where = flags(events);
    return race(id, { kind: "count", ...o, bars: [...steps].map(([name, s]) => ({ name, flag: where.get(name), steps: s })) });
  };
  const byCountry = (id, events, o) => {
    const steps = tally(events.map((e) => ({ ...e, country: flag(e.country) })), "country");
    return race(id, { kind: "count", ...o, bars: [...steps].map(([code, s]) => ({ name: COUNTRY[code], flag: code, steps: s })) });
  };

  const majorWins = finals(tally(majors));
  const numbered = majors.filter((m) => m.count !== tally(majors.filter((x) => x.name === m.name && x.t <= m.t)).get(m.name).at(-1)[1]);
  if (numbered.length) throw new Error(`majors out of order: ${numbered.map((m) => `${m.name} ${m.t.toFixed(2)}`).join(", ")}`);
  const majorCheck = expect("majors", "the winners list", majorWins, parseMajorTotals(pages.majorTotals));
  const womenCheck = expect("women's majors", "the winners list", finals(tally(womens)), parseWomenMajorTotals(pages.womenMajorTotals));

  // The women's table prints one spell as 7 weeks where its dates cover 10 (Ko Jin-young, 2023), and only 10
  // gives her total of 163. So her table is counted from the dates. The men's printed weeks all add up.
  const spells = (key, heading, totalsHeading, level, end, byDate = false) => {
    const list = parseNo1(pages[key], heading, end).map((s) => (byDate ? { ...s, weeks: Math.floor((dayOf(s.to) - dayOf(s.from) + 1) / 7), total: null } : s));
    const bars = new Map();
    for (const s of list) {
      const bar = bars.get(s.name) ?? { name: s.name, flag: flag(s.country), steps: [] };
      const had = bar.steps.at(-1)?.[1] ?? 0;
      bar.steps.push([Number(s.from.toFixed(4)), had], [Number(Math.min(s.to, at(2026, 12, 28)).toFixed(4)), had + s.weeks]);
      if (s.total !== null && had + s.weeks !== s.total) throw new Error(`${key}: ${s.name} adds up to ${had + s.weeks} weeks, the table says ${s.total}`);
      bars.set(s.name, bar);
    }
    const check = expect(key, "the totals table", finals(new Map([...bars].map(([n, b]) => [n, b.steps]))), parseNo1Totals(pages[key], totalsHeading, level));
    return { bars: [...bars.values()], check };
  };
  const men = spells("menNo1", "Number one ranked men", "Weeks at number one", "==", at(2026, 12, 27));
  const women = spells("womenNo1", "World number ones", "Total weeks at No. 1", "===", at(2027, 1, 3), true); // the current week counts, and it ends on January 3

  const money = SEASONS.flatMap((y) => {
    const list = parseMoney(pages[`tour${y}`], y);
    if (list.length !== 10 || list.some((m, i) => i && m.dollars > list[i - 1].dollars)) throw new Error(`money list ${y}: ${list.length} rows, or out of order`);
    return list;
  });
  const earners = new Map();
  for (const m of money) {
    const bar = earners.get(m.name) ?? { name: m.name, flag: flag(m.country), steps: [] };
    bar.steps.push([m.t, m.dollars]);
    earners.set(m.name, bar);
  }

  const tourCheck = `${wins.length} wins, each player's running total goes up by one, ${careerCheck}`;
  const sinceSix = majors.filter((m) => m.t >= 2006);
  return [
    counted("tour-wins", wins, { title: "Most PGA Tour wins", since: "since 2006", unit: "wins", from: 2007, to: 2027, pages: SEASONS.map((y) => `tour${y}`), check: tourCheck }),
    counted("majors", majors, { title: "Most men’s majors", since: "since 1860", unit: "majors", from: 1900, to: 2027, pages: ["majors", "majorTotals"], check: majorCheck }),
    counted("majors-since-2006", sinceSix, { title: "Most men’s majors", since: "since 2006", unit: "majors", from: 2007.9, to: 2027, pages: ["majors", "majorTotals"], check: majorCheck }),
    race("weeks-no1-men", { kind: "weeks", title: "Most weeks at world No. 1", since: "men, since 1986", unit: "weeks", from: 1991, to: at(2026, 12, 27), pages: ["menNo1"], check: men.check, bars: men.bars }),
    race("weeks-no1-women", { kind: "weeks", title: "Most weeks at world No. 1", since: "women, since 2006", unit: "weeks", from: 2010.9, to: at(2026, 12, 28), pages: ["womenNo1"], check: women.check, bars: women.bars }),
    race("season-money", { kind: "season", title: "Biggest PGA Tour paydays", since: "official prize money, season by season", unit: "dollars", from: 2006, to: 2026, pages: SEASONS.map((y) => `tour${y}`), check: `${SEASONS.length} money lists of ten, each in order`, bars: [...earners.values()] }),
    byCountry("majors-by-country", majors, { title: "Men’s majors by country", since: "since 1860", unit: "majors", from: 1900, to: 2027, pages: ["majors", "majorTotals"], check: majorCheck }),
    counted("women-majors", womens, { title: "Most women’s majors", since: "since 1930", unit: "majors", from: 1950, to: 2027, pages: ["womenMajors", "womenMajorTotals"], check: womenCheck }),
    byCountry("tour-wins-by-country", wins.filter((w) => w.country !== "USA"), { title: "PGA Tour wins by country", since: "since 2006, without the USA", unit: "wins", from: 2007, to: 2027, pages: SEASONS.map((y) => `tour${y}`), check: tourCheck }),
    counted("green-jackets", majors.filter((m) => m.event === "M"), { title: "Most green jackets", since: "Masters wins since 1934", unit: "wins", from: 1950, to: 2027, pages: ["majors", "majorTotals"], check: majorCheck }),
  ];
}

const last = (bar) => bar.steps.at(-1)[1];
export const ranking = (race) => race.bars.map((b) => [b.name, race.kind === "season" ? b.steps.find(([t]) => t === race.to)?.[1] ?? 0 : last(b)]).filter(([, v]) => v).sort((a, b) => b[1] - a[1]);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--latest") || !existsSync(PINS)) pinLatest();
  const races = buildRaces(readPages());
  const { read } = JSON.parse(readFileSync(PINS, "utf8"));
  const source = `Source: Wikipedia, read ${new Date(read).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" })}.`;
  mkdirSync(new URL("data/", HOME), { recursive: true });
  for (const r of races) {
    writeFileSync(new URL(`data/${r.id}.json`, HOME), `${JSON.stringify({ ...r, source })}\n`);
    console.log(`${r.id}: ${r.check}\n   ${ranking(r).slice(0, 10).map(([n, v]) => `${n} ${v}`).join(", ")}`);
  }
}
