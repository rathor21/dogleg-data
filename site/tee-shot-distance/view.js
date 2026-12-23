/*
 * What the tee shot page says, as text and HTML, from the model in teeshot.js. No DOM, so
 * scripts/seo/prerender.mjs writes the same words into tool.html that app.js puts on screen.
 *
 * Address keys: h handicap, y hole length, d my drive, w fairway width, c backup club, b its distance.
 * b is there only when the reader set it. Without it the backup distance follows the drive.
 */

export const LIMITS = { hole: [280, 500, 10], drive: [140, 320, 5], width: [20, 50, 1], backup: [120, 280, 5] };
export const DEFAULTS = { h: 15, hole: 400, drive: 220, width: 36, club: "wood", backup: null };
export const CLUBS = { wood: "3-wood", hybrid: "Hybrid", iron: "Long iron", seven_iron: "7-iron" };
const KEYS = { hole: "y", drive: "d", width: "w", backup: "b" };

// A typed or linked value, on its step and inside its range, or null.
function snap(text, [lo, hi, step]) {
  if (text === null || text.trim() === "" || !Number.isFinite(Number(text))) return null;
  return Math.min(hi, Math.max(lo, lo + Math.round((Number(text) - lo) / step) * step));
}

export function parseQuery(search) {
  const q = new URLSearchParams(search);
  const got = Object.fromEntries(Object.entries(KEYS).map(([name, key]) => [name, snap(q.get(key), LIMITS[name]) ?? DEFAULTS[name]]));
  return { ...got, club: Object.hasOwn(CLUBS, q.get("c") ?? "") ? q.get("c") : DEFAULTS.club };
}
export function toQuery({ h, hole, drive, width, club, backup }) {
  return new URLSearchParams({ h, y: hole, d: drive, w: width, c: club, ...(backup !== null && { b: backup }) }).toString();
}

const golfer = (h) => (h === 0 ? "a scratch golfer" : `${/^(8|11|18)$/.test(h) ? "an" : "a"} ${h} handicap`);
const others = (h) => (h === 0 ? "scratch golfers" : `${h} handicaps`);
const strokes = (v) => v.toFixed(2);
const pct = (v) => `${Math.round(v * 100)}%`;
const plural = (k, one) => `${k} ${one}${k === 1 ? "" : "s"}`;
const facts = (list) => `<ul class="facts${list.length > 2 ? " is-three" : ""}">${list.map(([n, label]) => `<li><b>${n}</b>${label}</li>`).join("")}</ul>`;
const EVEN = 0.05; // two clubs this close in strokes are a tie

export function createView(model) {
  const { data } = model;
  const club = data.clubs;

  // The distance the backup club goes with this drive, on the slider's step.
  function usualBackup(drive, key) {
    const [lo, hi, step] = LIMITS.backup;
    return Math.max(lo, Math.min(hi, Math.round((drive * club[key].dist_ratio) / step) * step));
  }

  function view(state) {
    const { h, hole, drive, width, club: key } = { ...DEFAULTS, ...state };
    const backup = state.backup ?? usualBackup(drive, key);
    const g = model.golfer(h);
    const line = model.driver(g, hole, width);
    const mine = model.score(g, "driver", hole, drive, width);
    const gained = line.benchmark - mine;
    const fine = gained >= -data.margin;
    const need = line.need === null ? null : Number(line.need.toFixed(0));
    const spare = need === null ? null : drive - need;
    const par = `a ${hole}-yard par\u00a04`;

    // ---------------------------------------------------------------- the answer

    function answer() {
      const p = (text) => `<p>${text}</p>`;
      const scores = [[strokes(mine), "your average score here"], [strokes(line.benchmark), `average for ${golfer(h)}`]];
      const source = `<p class="source">Level means within a tenth of a stroke. Every number is an estimate, from a model fitted to Shot Scope averages.${h > 25 ? " Shot Scope stops at a 25 handicap, so trust this one less." : ""}</p>`;
      if (need !== null) {
        const gap = [Math.abs(spare), spare < 0 ? "yards short with your drive" : "yards to spare with your drive"];
        const says = spare === 0 ? "Your drive is right at the number." : fine ? "Your drive is long enough for this hole."
          : "Your drive comes up short here, and the longer second shot costs you.";
        return `<div class="tile is-red">${need}</div><p class="unit">yards off the tee keeps you level with other ${others(h)} on ${par}, an estimate</p>${facts([gap, ...scores])}${p(says)}${source}`;
      }
      return line.always
        ? `<div class="tile is-red is-words">Any drive</div><p class="unit">keeps you level with other ${others(h)} on ${par}, an estimate</p>${facts(scores)}${p(`That holds for every drive from ${LIMITS.drive[0]} to ${LIMITS.drive[1]} yards.`)}${source}`
        : `<div class="tile is-red is-words">No drive</div><p class="unit">keeps you level with other ${others(h)} on ${par} this narrow, an estimate</p>${facts(scores)}${p(`We checked every drive from ${LIMITS.drive[0]} to ${LIMITS.drive[1]} yards. The usual miss finds too much trouble, so distance alone does not fix it.`)}${source}`;
    }

    // ---------------------------------------------------------------- the pictures

    const hundreds = (start) => [100, 200, 300, 400].filter((t) => t < start - 25).map((t) => ({ at: start - t, label: String(t) }));
    const strip = { start: hole, end: Math.max(0, drive - hole + 8), tee: true, fairway: width, rough: data.geometry.rough_band * Math.min(width / data.geometry.hazard_ref_width, 1), ticks: hundreds(hole) };
    function picture() {
      const left = hole - drive;
      const marks = [
        ...(need === null ? [] : [{ at: hole - need, side: "far", kind: "line", value: `${need} yd`, label: "You need" }]),
        { at: left, side: "near", kind: "ball", value: `${drive} yd`, label: "Your drive" },
        ...(left > 20 ? [{ at: left, to: 0, side: "far", kind: "span", value: `${left} yd`, label: "Left to go" }] : []),
      ];
      const end = left > 0 ? `leaves ${plural(left, "yard")} to the pin` : left === 0 ? "reaches the pin" : `runs ${plural(-left, "yard")} past the pin`;
      return {
        ...strip, marks,
        alt: `A ${hole}-yard hole from above with a fairway ${width} yards wide. ${need === null ? (line.always ? "Any drive is long enough." : "No drive is long enough.") : `A red line marks ${need} yards from the tee, the drive you need.`} Your ${drive}-yard drive ${end}.`,
      };
    }

    // ---------------------------------------------------------------- driver or the backup

    const name = CLUBS[key].toLowerCase();
    const theirs = model.score(g, key, hole, backup, width);
    const lead = theirs - mine; // above zero, driver is better
    const even = Math.abs(lead) <= EVEN;
    function verdict() {
      const by = strokes(Math.abs(lead));
      if (even) return `<h3>Either club works here</h3>${facts([[by, "strokes<br>between them"]])}<p>Take the one you trust. Under ${EVEN} strokes we call it even.</p>`;
      if (lead < 0) return `<h3>Hit the ${name} here</h3>${facts([[by, `strokes better<br>than driver`]])}<p>The shorter club wins on this hole, with your two distances.</p>`;
      const out = model.extraOut(lead);
      return `<h3>Stick with driver</h3>${facts([[by, `strokes better<br>than the ${name}`], [`1 in ${out.holes}`, "extra drives out of<br>bounds evens it up"]])}` +
        `<p>Lose one more ball out of bounds with driver than with the ${name} every ${out.rounds < 1 ? `${out.holes} drives` : `${out.rounds.toFixed(1)} rounds`}, or ${(out.share * 100).toFixed(1)}% of the time, and the ${name} catches up.</p>`;
    }
    function board() {
      const rows = [["driver", "Driver", drive, mine], [key, CLUBS[key], backup, theirs]].map(([k, label, yards, score], i) => {
        const l = model.lies(g, k, width);
        const on = !even && (lead > 0) === (i === 0);
        return `<tr${on ? ' class="is-on"' : ""}><th scope="row">${label}<small>${yards} yards</small></th><td>${strokes(score)}</td><td>${pct(l.fairway)}</td><td>${pct(l.trouble)}</td></tr>`;
      });
      return `<caption class="sr-only">Driver and ${name} for ${golfer(h)} on ${par}. Every number is an estimate.</caption>` +
        `<thead><tr><th scope="col">Club</th><th scope="col">Score</th><th scope="col">Fairway</th><th scope="col">Trouble</th></tr></thead>\n<tbody>${rows.join("\n")}</tbody>`;
    }

    // ---------------------------------------------------------------- folds

    const chartTitle = gained >= 0.005 ? `A ${drive}-yard drive beats ${others(h)} by ${strokes(gained)} strokes here`
      : gained > -0.005 ? `A ${drive}-yard drive matches ${others(h)} here` : `A ${drive}-yard drive costs you ${strokes(-gained)} strokes here`;
    function chart() {
      const flat = (y) => data.drives.map((d) => [d, y]);
      const all = [...line.curve, line.benchmark, line.benchmark + data.margin];
      const lo = Math.floor((Math.min(...all) - 0.03) * 5) / 5, hi = Math.ceil((Math.max(...all) + 0.03) * 5) / 5;
      const step = hi - lo > 1.3 ? 0.4 : 0.2;
      return {
        alt: `Expected score by driving distance. ${chartTitle}.`,
        x: { min: LIMITS.drive[0], max: LIMITS.drive[1], ticks: [140, 180, 220, 260, 300], title: "Drive, yards" },
        y: { min: lo, max: hi, ticks: Array.from({ length: Math.floor((hi - lo) / step + 1e-6) + 1 }, (_, i) => Number((lo + i * step).toFixed(1))), text: (v) => v.toFixed(1), title: "Average score on this hole" },
        lines: [
          { points: flat(line.benchmark + data.margin), name: "Limit", color: "var(--tour)", width: 2, dash: "7 5" },
          { points: flat(line.benchmark), name: h === 0 ? "Scratch" : `${h} hcp`, color: "var(--tour)" },
          { points: data.drives.map((d, i) => [d, line.curve[i]]), name: "You", color: "var(--you)", width: 4 },
        ],
        dots: [{ x: drive, y: mine, color: "var(--you)" }], mark: drive,
      };
    }
    const chartNote = `The black line is the average score for ${others(h)} here. The dashed line is a tenth of a stroke above it. The drive you need is where your red line drops under the dashed one. The black line assumes a fairway ${data.geometry.default_width} yards wide, so a narrower one raises the red line and leaves the black one alone.`;

    function table() {
      const rows = data.holes.filter((x) => (x - 280) % 20 === 0 || x === hole).map((x) => {
        const l = model.driver(g, x, width);
        return `<tr${x === hole ? ' class="is-on"' : ""}><th scope="row">${x} yd${x === hole ? " <small>this hole</small>" : ""}</th><td>${needText(l)}</td><td>${strokes(l.benchmark)}</td></tr>`;
      });
      return `<thead><tr><th scope="col">Hole</th><th scope="col">Drive you need, yards</th><th scope="col">Average score, ${h === 0 ? "scratch" : `${h} handicap`}</th></tr></thead>\n<tbody>${rows.join("\n")}</tbody>`;
    }

    return { need, spare, fine, mine, gained, line, lead, even, backup, theirs, answer, picture, verdict, board, chart, chartTitle, chartNote, table };
  }

  const needText = (l) => (l.need !== null ? `${l.need.toFixed(0)}` : l.always ? "Any drive" : "None");

  /** The drive you need for each handicap and hole length, at the usual fairway width. */
  function everyHandicap(handicaps, holes) {
    const cells = (h) => holes.map((x) => `<td>${needText(model.driver(model.golfer(h), x, data.geometry.default_width))}</td>`).join("");
    return `<thead><tr><th scope="col">Handicap</th>${holes.map((x) => `<th scope="col">${x}-yard hole</th>`).join("")}</tr></thead>\n<tbody>` +
      handicaps.map((h) => `<tr><th scope="row">${h}</th>${cells(h)}</tr>`).join("\n") + "</tbody>";
  }

  return Object.assign(view, { everyHandicap, usualBackup });
}
