/*
 * What the club gapping page says, as text and HTML, from the model in gapping.js. No DOM, so
 * scripts/seo/prerender.mjs writes the same words into index.html that app.js puts on screen.
 *
 * Address keys: h handicap, g m or w, s driver speed in mph, c club, off clubs left at home, tg target gap in
 * yards, u us or metric, h2 a second handicap, coach=1 opens the settings fold.
 */

const YD_TO_M = 0.9144;
const MPH_TO_KMH = 1.609344;
export const SPEED = [60, 125];
export const TARGET = [8, 15];
export const DEFAULTS = { h: 15, g: "m", s: null, c: "7i", off: [], tg: 10, u: "us", h2: null, coach: false };
export const SHORT = { driver: "Driver", "3w": "3w", "5w": "5w", hybrid: "Hybrid", "3i": "3i", "4i": "4i", "5i": "5i", "6i": "6i", "7i": "7i", "8i": "8i", "9i": "9i", pw: "PW" };
const OVERLAP = 6; // yards, data/gapping.json overlap_yd
const HOLE = 1.5; // times the target gap, data/gapping.json hole_factor

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const one = (v) => (Number.isInteger(Math.round(v * 10) / 10) ? String(Math.round(v)) : v.toFixed(1));
const whole = (html) => html.replace(/\d-(?:iron|wood)/g, '<span style="white-space:nowrap">$&</span>'); // keeps 7-iron on one line
const lower = (name) => (/^\d/.test(name) ? name : name.toLowerCase());

export function parseQuery(search, clubIds) {
  const q = new URLSearchParams(search);
  const num = (key, lo, hi) => {
    const text = q.get(key);
    return text === null || text.trim() === "" || !Number.isFinite(Number(text)) ? null : clamp(Number(text), lo, hi);
  };
  const off = [...new Set((q.get("off") ?? "").split(",").filter((c) => clubIds.includes(c)))];
  return {
    ...DEFAULTS, h: Math.round(num("h", 0, 30) ?? DEFAULTS.h), g: q.get("g") === "w" ? "w" : "m", s: num("s", ...SPEED),
    c: clubIds.includes(q.get("c")) ? q.get("c") : DEFAULTS.c, off: off.length < clubIds.length ? off : [],
    tg: num("tg", ...TARGET) ?? DEFAULTS.tg, u: q.get("u") === "metric" ? "metric" : "us",
    h2: num("h2", 0, 30) === null ? null : Math.round(num("h2", 0, 30)), coach: q.get("coach") === "1",
  };
}

export function toQuery({ h, g, s, c, off, tg, u, h2, coach }) {
  const q = [`h=${h}`, `g=${g}`];
  if (s !== null) q.push(`s=${s}`);
  q.push(`c=${c}`);
  if (off.length) q.push(`off=${off.join(",")}`);
  if (tg !== DEFAULTS.tg) q.push(`tg=${tg}`);
  if (u !== DEFAULTS.u) q.push(`u=${u}`);
  if (h2 !== null) q.push(`h2=${h2}`);
  if (coach) q.push("coach=1");
  return q.join("&");
}

/** view(state) gives everything the page says. G is the model from createGapping(). */
export function createView(G) {
  return (state) => {
    const { h, g, s, c, off, tg, u, h2 } = { ...DEFAULTS, ...state };
    const metric = u === "metric";
    const group = g === "w" ? "women" : "men";
    const len = (yd) => (metric ? yd * YD_TO_M : yd);
    const n0 = (yd) => String(Math.round(len(yd)) + 0); // + 0 turns -0 into 0
    const n1 = (yd) => (Math.abs(len(yd)) < 0.05 ? 0 : len(yd)).toFixed(1).replace("-", "\u2212");
    const unit = metric ? "m" : "yd", units = metric ? "meters" : "yards";
    const mph = (v) => (metric ? v * MPH_TO_KMH : v), speedUnit = metric ? "km/h" : "mph";
    const a = (v) => `${/^(8|11|18)$/.test(v) ? "an" : "a"} ${v} handicap`;
    const who = (v, kind = group) => (v === 0 ? `${kind} at scratch` : `${kind} with ${a(v)}`);
    const speedAt = (v) => G.driverSpeed(v, group);
    const usual = speedAt(h);
    const speed = s ?? usual.mph;
    const ids = G.clubIds.filter((x) => !off.includes(x));
    const rows = G.bagTable(speed, ids, tg);
    const name = G.clubName(c), lname = lower(name);

    // ---------------------------------------------------------------- the answer

    const estimate = G.bagTable(speed, [c], tg)[0].carryYd;
    const measured = s === null ? G.carryByHandicap(c, h, group) : null;
    const carry = measured ? measured.yd : estimate;
    const bands = (club) => G.references.find((r) => r.club === club && r.golfer === group)?.bands.map(([b]) => b) ?? [];
    // How our 7-iron compares with Shot Scope's, which says how far to trust the clubs Shot Scope does not print.
    const seven = G.carryByHandicap("7i", h, group).yd - G.bagTable(usual.mph, ["7i"], tg)[0].carryYd;

    const i = rows.findIndex((r) => r.club === c);
    const flags = { overlap: rows.filter((r) => r.flag === "overlap"), hole: rows.filter((r) => r.flag === "hole") };
    const plural = (k, word) => (k === 1 ? word : `${word}s`);
    function neighbor(gap, other, word) {
      const k = n0(Math.abs(gap));
      return k === "0" ? [k, `${units} from your ${other}`] : [k, `${plural(Number(k), metric ? "meter" : "yard")} ${gap < 0 ? (word === "longer" ? "shorter" : "longer") : word} than your ${other}`];
    }
    function facts() {
      const out = [];
      if (i > 0) out.push(neighbor(rows[i - 1].gapYd, lower(G.clubName(rows[i - 1].club)), "shorter"));
      if (i >= 0 && i + 1 < rows.length) out.push(neighbor(rows[i].gapYd, lower(G.clubName(rows[i + 1].club)), "longer"));
      if (rows.length > 1) {
        const k = flags.overlap.length || flags.hole.length;
        out.push([k, flags.overlap.length || !k ? `${plural(k, "gap")} under ${n0(OVERLAP)} ${units}` : `${plural(k, "gap")} over ${n0(HOLE * tg)} ${units}`]);
      }
      return `<ul class="facts${out.length > 1 ? " is-three" : ""}">${out.map(([v, label]) => `<li><b>${v}</b>${label}</li>`).join("")}</ul>`;
    }
    const pair = (r) => {
      const next = rows[rows.indexOf(r) + 1];
      return `Your ${lower(G.clubName(r.club))} and ${lower(G.clubName(next.club))}`;
    };
    function advice() {
      if (rows.length < 2) return "Add a second club to see a gap.";
      if (flags.overlap.length) return `${pair(flags.overlap.reduce((x, r) => (r.gapYd < x.gapYd ? r : x)))} fly almost the same distance, so one of them can stay home.`;
      if (flags.hole.length) return `${pair(flags.hole.reduce((x, r) => (r.gapYd > x.gapYd ? r : x)))} leave the biggest hole in your bag.`;
      return "Your clubs are spread out well.";
    }
    function sourceLine() {
      const gaps = "The gaps are estimates from our ball flight model, for standard lofts.";
      const trust = seven > 3 ? "It runs short of Shot Scope's 7-iron, so your real carry may be longer." : seven < -3 ? "It runs long of Shot Scope's 7-iron, so your real carry may be shorter." : "It lands close to Shot Scope's 7-iron.";
      if (!measured) return `Every number is an estimate from our ball flight model, for standard lofts. ${trust}`;
      const list = bands(c), below = Math.max(...list.filter((b) => b < h)), above = Math.min(...list.filter((b) => b > h));
      if (measured.basis === "measured") return `Carry measured by Shot Scope. ${gaps}`;
      if (measured.basis === "interpolated") return `Carry from Shot Scope averages at ${below} and ${above}. ${gaps}`;
      return `Shot Scope stops at a ${list.at(-1)} handicap, and we carried its line on. ${gaps}`;
    }
    const answer = () => {
      const est = measured?.basis === "measured" ? "" : ", an estimate";
      const line = measured ? `is the average ${lname} carry for ${who(h)}${est}` : s === null ? `is our estimate of a ${lname} carry for ${who(h)}` : `is a ${lname} carry at ${one(mph(s))} ${speedUnit} of driver speed${est}`;
      return whole(`<div class="tile is-red">${n0(carry)}</div><p class="unit">${units} ${line}</p>${facts()}<p>${i < 0 ? `Your ${lname} is out of your bag. ` : ""}${advice()}</p>` +
        `<p class="source">${sourceLine()}</p>`);
    };

    // ---------------------------------------------------------------- the picture

    const noted = { overlap: "too close", hole: "big gap" };
    // A gap of 5.7 is too close and rounds to 6, so it keeps its decimal, on its own side of the limit.
    function gapText(r) {
      const close = r.flag === "overlap", whole = Number(n0(r.gapYd)), limit = Number(n0(close ? OVERLAP : HOLE * tg));
      return !r.flag || (close ? whole < limit : whole > limit) ? n0(r.gapYd) : ((close ? Math.floor : Math.ceil)(len(r.gapYd) * 10) / 10).toFixed(1);
    }
    function picture() {
      const up = [...rows].reverse();
      return {
        alt: `Your clubs on a range from above, ${lower(G.clubName(up[0].club))} to ${lower(G.clubName(up.at(-1).club))}. ` +
          rows.slice(0, -1).map((r, k) => `${G.clubName(r.club)} to ${lower(G.clubName(rows[k + 1].club))} ${gapText(r)} ${units}${r.flag ? `, ${noted[r.flag]}` : ""}`).join(". ") + ".",
        stripe: metric ? 10 / YD_TO_M : 10,
        marks: up.map((r) => ({ id: r.club, at: r.carryYd, label: SHORT[r.club], on: r.club === c })),
        gaps: up.slice(1).map((r) => ({ value: gapText(r), note: noted[r.flag] ?? "", short: { overlap: "close", hole: "big" }[r.flag] })),
      };
    }
    const pictureNote = `Your clubs on a range from above, with the ${units} between them. Each stripe is 10 ${units}. Under ${n0(OVERLAP)} ${units} is too close, and over ${n0(HOLE * tg)} is a big gap.`;

    // ---------------------------------------------------------------- folds

    const flagged = (r) => (r.gapYd === null ? "Last club" : `${n1(r.gapYd)}${r.flag ? ` <small>${noted[r.flag]}</small>` : ""}`);
    function bag() {
      const ref = (club) => {
        const r = G.carryByHandicap(club, h, group);
        return !r ? "None" : `${n0(r.yd)}${r.basis === "measured" ? "" : " <small>estimate</small>"}`;
      };
      return `<thead><tr><th scope="col">Club</th><th scope="col">Club speed, ${speedUnit}</th><th scope="col">Our carry, ${unit}</th><th scope="col">Gap to the next, ${unit}</th><th scope="col">Shot Scope carry, ${unit}</th></tr></thead>\n<tbody>` +
        rows.map((r) => `<tr${r.club === c ? ' class="is-on"' : ""}><th scope="row">${G.clubName(r.club)}</th><td>${mph(r.clubSpeedMph).toFixed(1)}</td><td>${n0(r.carryYd)}</td><td>${flagged(r)}</td><td>${ref(r.club)}</td></tr>`).join("\n") + "</tbody>";
    }
    const bagNote = `${group === "men" ? "Men" : "Women"}, ${h} handicap, driver speed ${one(mph(speed))} ${speedUnit}${s === null ? "" : ", set by you"}, target gap ${one(len(tg))} ${units}.` +
      (off.length ? ` Out of your bag: ${off.map((x) => lower(G.clubName(x))).join(", ")}.` : "");

    function compare() {
      if (h2 === null) return "";
      const other = G.bagTable(speedAt(h2).mph, ids, tg);
      return `<thead><tr><th scope="col">Club</th><th scope="col">Carry, ${h}</th><th scope="col">Carry, ${h2}</th><th scope="col">Gap, ${h}</th><th scope="col">Gap, ${h2}</th></tr></thead>\n<tbody>` +
        rows.map((r, k) => `<tr><th scope="row">${G.clubName(r.club)}</th><td>${n0(r.carryYd)}</td><td>${n0(other[k].carryYd)}</td><td>${flagged(r)}</td><td>${flagged(other[k])}</td></tr>`).join("\n") + "</tbody>";
    }
    const compareNote = h2 === null ? "Pick a second handicap to see both bags." :
      `Our carry and the gap to the next club, in ${units}. Driver speed is ${one(mph(speed))} ${speedUnit} at ${h}${s === null ? "" : " (set by you)"} and ${one(mph(speedAt(h2).mph))} ${speedUnit} at ${h2}. Every number is an estimate.`;

    // The long clubs bunch up when the swing slows. A low handicap against a high one, and one of them is the reader.
    function why() {
      const [lo, hi] = h <= 12 ? [h, 25] : [0, h];
      const [fast, slow] = [lo, hi].map((v) => ({ h: v, mph: speedAt(v).mph, rows: G.bagTable(speedAt(v).mph) }));
      const gap = (t, club) => t.rows.find((r) => r.club === club).gapYd;
      const list = G.clubIds.slice(0, -1);
      const values = [fast, slow].flatMap((t) => list.map((x) => len(gap(t, x))));
      const top = Math.ceil(Math.max(...values, 15) / 5) * 5, low = Math.min(0, Math.floor(Math.min(...values) / 5) * 5);
      const named = (k) => ({ valueOf: () => k, toString: () => ({ driver: "Dr", hybrid: "Hy" })[list[k]] ?? list[k] }); // a tick with a club's name
      const line = (t) => list.map((x, k) => [k, len(gap(t, x))]);
      return {
        title: `Your 4-iron and 5-iron sit ${n0(gap(slow, "4i"))} ${units} apart at ${hi}, and ${n0(gap(fast, "4i"))} at ${lo === 0 ? "scratch" : lo}`,
        text: `<p>At ${a(hi)}, ${group} swing the driver about ${one(mph(slow.mph))} ${speedUnit}. ${lo === 0 ? `A scratch golfer swings it about ${one(mph(fast.mph))}` : `At ${a(lo)} it is about ${one(mph(fast.mph))}`}. ` +
          `A long iron has little loft, so it needs speed to get the ball up. Slow the swing down and it loses height and carry faster than the club below it, and the two land together.</p>` +
          `<p>Short irons hold their spacing. From the 8-iron to the 9-iron it is ${n1(gap(slow, "8i"))} ${units} at ${hi} and ${n1(gap(fast, "8i"))} at ${lo}.</p>`,
        chart: {
          alt: `Gap to the next club for ${group} at ${lo} and ${hi}. The 4-iron to 5-iron gap is ${n1(gap(fast, "4i"))} ${units} at ${lo} and ${n1(gap(slow, "4i"))} at ${hi}.`,
          x: { min: 0, max: list.length - 1, ticks: list.map((_, k) => named(k)), title: "Club, and the gap to the next one down" },
          y: { min: low, max: top, ticks: Array.from({ length: (top - low) / 5 + 1 }, (_, k) => low + 5 * k), title: `Gap, ${units}` },
          lines: [
            { points: [[0, len(OVERLAP)], [list.length - 1, len(OVERLAP)]], name: "Too close", color: "var(--soft)", width: 2, dash: "3 5" },
            { points: line(fast), name: lo === h ? `You, ${lo}` : lo === 0 ? "Scratch" : String(lo), color: lo === h ? "var(--you)" : "var(--h20)", width: lo === h ? 4 : 3 },
            { points: line(slow), name: hi === h ? `You, ${hi}` : String(hi), color: hi === h ? "var(--you)" : "var(--h20)", width: hi === h ? 4 : 3 },
          ],
        },
      };
    }

    // How far our model sits from the one club Shot Scope measures for both men and women.
    function check() {
      const list = G.references.find((r) => r.club === "7i" && r.golfer === group).bands
        .map(([b, yd]) => ({ b, yd, mph: speedAt(b).mph, ours: G.bagTable(speedAt(b).mph, ["7i"])[0].carryYd }));
      return `<thead><tr><th scope="col">Handicap</th><th scope="col">Driver speed, ${speedUnit}</th><th scope="col">Shot Scope, ${unit}</th><th scope="col">Our model, ${unit}</th><th scope="col">We are short by, ${unit}</th></tr></thead>\n<tbody>` +
        list.map((r) => `<tr><th scope="row">${r.b}</th><td>${mph(r.mph).toFixed(1)}</td><td>${n0(r.yd)}</td><td>${n0(r.ours)}</td><td>${n0(r.yd - r.ours).replace("-", "\u2212")}</td></tr>`).join("\n") + "</tbody>";
    }
    function shortBy(club, kind) {
      const list = G.references.find((r) => r.club === club && r.golfer === kind).bands.filter(([b]) => b <= 15)
        .map(([b, yd]) => yd - G.bagTable(G.driverSpeed(b, kind).mph, [club])[0].carryYd);
      return `${n0(Math.min(...list))} to ${n0(Math.max(...list))} ${units}`;
    }
    const checkText = group === "men"
      ? `Our men's 7-iron lands ${shortBy("7i", "men")} short of Shot Scope's from 0 to 15, and our wedge ${shortBy("pw", "men")} short.`
      : `Our women's 7-iron lands ${shortBy("7i", "women")} short of Shot Scope's from 0 to 15. Shot Scope prints no other club for women.`;

    const speedText = (v) => ({ value: `${one(mph(v))} ${speedUnit}`, note: s === null ? "for your handicap" : "set by you", say: `${one(mph(v))} ${metric ? "kilometers an hour" : "miles an hour"}` });
    const basis = usual.basis === "measured" ? "measured by TrackMan" : usual.basis === "interpolated" ? "between two TrackMan averages" : "TrackMan's line carried on, an estimate";
    const usualText = `${who(h).replace(/^./, (x) => x.toUpperCase())} swing the driver ${one(mph(usual.mph))} ${speedUnit}, ${basis}.`;
    return { answer, picture, pictureNote, bag, bagNote, compare, compareNote, why, check, checkText, speed, usual, usualText, speedText, carry, measured, rows, n0, unit, units, speedUnit, targetText: (v) => ({ value: `${one(len(v))} ${unit}` }) };
  };
}
