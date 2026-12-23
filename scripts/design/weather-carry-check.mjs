// Opens the weather tool and compares it with carry.js: every club for all three players in five kinds of weather,
// the ends of the temperature, elevation, humidity, club speed and pressure, both units, and each kind of old link.
// The page asks for no handicap, so there is none to step through.
//
//   node scripts/design/weather-carry-check.mjs
import { INHG_PA } from "../../site/weather-carry/air.js";
import { clubTable } from "../../site/weather-carry/carry.js";
import { check, flightModel } from "./open-page.mjs";

const model = flightModel();
const signed = (v) => (Number(Math.abs(v).toFixed(1)) === 0 ? "0.0" : `${v > 0 ? "+" : "\u2212"}${Math.abs(v).toFixed(1)}`);

// Runs in the page.
function sweep(list) {
  const click = (id, v) => document.querySelector(`#${id} [data-v="${v}"]`).click();
  document.getElementById("why").open = true;
  return list.map(({ p, c, t, e, h, cs, kind, reading }) => {
    click("player", p);
    const club = document.getElementById("club");
    club.value = c;
    club.dispatchEvent(new Event("change"));
    dd.type("temp", t);
    dd.type("elev", e);
    dd.type("humidity", h);
    click("pressure-kind", kind ?? "none");
    if (kind) { const i = document.getElementById("reading"); i.value = reading; i.dispatchEvent(new Event("input")); }
    if (cs) dd.type("club-speed", cs);
    return { big: dd.text("#answer .tile"), facts: dd.facts(), text: dd.text("#answer").replaceAll("\u00a0", " "), on: [...document.querySelectorAll("#card-table .is-on td")].map((x) => x.textContent), rows: document.querySelectorAll("#card-table tbody tr").length,
      picture: [...document.querySelectorAll("#flight .digits")].map((x) => x.textContent), titles: document.getElementById("temp-title").textContent, trap: !document.getElementById("trap").hidden, address: location.search, faults: dd.faults() };
  });
}

await check("weather tool", async ({ open, problems, count }) => {
  async function run(width, list, metric = false) {
    const page = await open(`weather-carry/${metric ? "?u=metric" : ""}`, { width, height: width === 844 ? 390 : 900 });
    const seen = await page.evaluate(sweep, list);
    count(list.length);
    seen.forEach((got, i) => {
      const s = list[i];
      const say = (what) => problems.push(`${width} wide, ${JSON.stringify(s)}${metric ? " metric" : ""}: ${what}`);
      const cond = { tempF: metric ? Math.min(110, Math.max(20, s.t * 1.8 + 32)) : s.t, elevFt: metric ? Math.min(10000, Math.max(-100, s.e / 0.3048)) : s.e, rh: s.h / 100 };
      const inHg = metric ? (s.reading * 100) / INHG_PA : s.reading;
      if (s.kind === "ps") cond.stationPa = inHg * INHG_PA;
      if (s.kind === "al") cond.altimeterInHg = inHg;
      const r = clubTable(model, s.p, cond, s.cs ? { [s.c]: s.cs } : {}).rows.find((x) => x.club === s.c);
      const u = (yd) => (metric ? yd * 0.9144 : yd);
      const [now, usual, change] = [String(Math.round(u(r.today_yd))), String(Math.round(u(r.standard_yd))), signed(u(r.change_yd))];
      const same = Math.abs(u(r.change_yd)) < 0.05;
      if (got.big !== (same ? now : change)) say(`the red tile shows ${got.big}, the model says ${change} and ${now}`);
      if (!same && (got.facts[0] !== now || got.facts[1] !== usual)) say(`the white tiles show ${got.facts}, the model says ${now} and ${usual}`);
      if (got.on.slice(0, 3).join() !== [usual, now, change].join() || got.rows !== 12) say(`the card says ${got.on}`);
      if (!got.picture.includes(`${now} ${metric ? "m" : "yd"}`)) say(`the picture says ${got.picture}`);
      if (!got.text.includes("estimate") || !got.text.includes("at sea level")) say("no word about the estimate or the standard day");
      if (!got.titles) say("the charts have no title");
      if (got.trap !== (s.trap ?? false)) say("the warning about the pressure reading is wrong");
      const q = new URLSearchParams(got.address);
      if ((q.get("c") ?? "7i") !== s.c || (q.get("p") ?? "amateur") !== s.p || Boolean(q.get("cs")) !== Boolean(s.cs)) say(`the address is ${got.address}`);
      got.faults.forEach(say);
    });
    await page.close();
  }
  const days = [[70, 0], [40, 0], [95, 0], [75, 5280], [20, 10000]];
  const all = ["amateur", "pga", "lpga"].flatMap((p) => model.clubs.flatMap(({ id: c }) => days.map(([t, e]) => ({ p, c, t, e, h: 50 }))));
  const ends = [
    { p: "amateur", c: "driver", t: 110, e: 10000, h: 100, cs: 40 }, { p: "amateur", c: "driver", t: 110, e: 10000, h: 0, cs: 140 }, { p: "pga", c: "pw", t: 20, e: -100, h: 0, cs: 140 },
    { p: "amateur", c: "7i", t: 20, e: -100, h: 100, cs: 40 }, { p: "amateur", c: "7i", t: 65, e: 6000, h: 50, kind: "al", reading: 30.1 }, { p: "amateur", c: "7i", t: 65, e: 6000, h: 50, kind: "ps", reading: 30.1, trap: true },
    { p: "lpga", c: "3i", t: 65, e: 0, h: 50, kind: "ps", reading: 17.7 }, { p: "lpga", c: "3i", t: 65, e: 0, h: 50, kind: "ps", reading: 32.2 },
  ];
  const metric = [{ p: "amateur", c: "7i", t: 5, e: 1200, h: 50 }, { p: "pga", c: "driver", t: 43.3, e: 3048, h: 50 }, { p: "pga", c: "pw", t: -6.7, e: -30, h: 50 }, { p: "amateur", c: "9i", t: 18, e: 1800, h: 50, kind: "al", reading: 1019 }];
  await Promise.all([run(1440, all), run(1440, ends), ...[320, 390, 768, 844].flatMap((w) => [run(w, [...all.filter((_, i) => i % 11 === 0), ...ends]), run(w, metric, true)])]);

  for (const [link, want] of [
    ["", { big: "\u22122.9", temp: "45", elev: "0", club: "7i" }], ["?utm_source=x&fbclid=1", { big: "\u22122.9", temp: "45" }], ["?t=70", { big: "141", temp: "70" }], ["?c=driver", { temp: "70", club: "driver" }], ["?more=1", { big: "141", settings: true }], ["?t=40&e=0&p=amateur&c=7i", { big: "\u22123.5", temp: "40" }], ["?t=75&e=5280&p=amateur&c=driver", { elev: "5,280", club: "driver" }],
    ["?t=65&e=6000&al=30.10&more=1", { reading: "30.10", settings: true }], ["?t=41&e=3937&u=metric", { temp: "5", elev: "1,200" }], ["?t=45&cs=80&more=1", { speed: "80", settings: true }],
    ["?t=999&e=-9999&h=x&c=putter&p=me&ps=2", { temp: "110", elev: "\u2212100", club: "7i" }], ["?t=&e=", { temp: "70", elev: "0" }],
  ]) {
    const p = await open(`weather-carry/${link}#card`);
    const got = await p.evaluate(() => ({ big: dd.text("#answer .tile"), club: document.getElementById("club").value, reading: document.getElementById("reading").value, settings: document.getElementById("settings").open, open: document.getElementById("card").open, ...Object.fromEntries([["temp", "temp"], ["elev", "elev"], ["speed", "club-speed"]].map(([k, id]) => [k, document.querySelector(`#${id} input`).value])) }));
    count(1);
    for (const [k, v] of Object.entries(want)) if (got[k] !== v) problems.push(`link ${link || "with nothing set"}: ${k} is ${got[k]}, not ${v}`);
    if (!got.open) problems.push(`link ${link}#card: the fold is closed`);
    // Set back to 70 degrees and reloaded, the page stays there.
    if (!link) {
      await p.evaluate(() => dd.type("temp", 70));
      await p.reload({ waitUntil: "networkidle0" });
      const again = await p.evaluate(() => dd.text("#answer .tile"));
      if (again !== "141") problems.push(`70 degrees did not survive a reload: ${again}`);
    }
    await p.close();
  }
});
