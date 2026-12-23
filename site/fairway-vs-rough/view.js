/*
 * What the fairway page says, as text and HTML, from the model in worth.js. No DOM, so
 * scripts/seo/prerender.mjs writes the same words into dashboard.html that app.js puts on screen.
 *
 * Address keys: h handicap, d yards from the fairway ball to the pin, r rough (light, moderate, deep),
 * b yards from the rough ball to the pin, p=tour for a Tour pro.
 * The old page had no keys. Its tabs were #scramble, #breakeven and #gir, and those ids are still here.
 */

export const YARDS = [20, 250];
export const DEFAULTS = { h: 15, yards: 150, rough: "moderate", ball: 125, tour: false };
export const SCRAMBLE = { yards: 160, rough: "light", ball: 125 }; // what the old scramble tab opened with
export const ROUGHS = { light: "Light", moderate: "Normal", deep: "Deep" };
const NAMES = { light: "light rough", moderate: "normal rough", deep: "deep rough" };
const PRINTED = [0, 5, 10, 15, 20]; // the handicaps Arccos printed
const TOP = 20;
const GREENS_TO = { hcp: 223, tour: 200 }; // where the miss distances we took in stop
const FAIRWAY = 36, ROUGH_BAND = 22; // yards across, for the picture

function whole(text) {
  if (text === null || text.trim() === "" || !Number.isFinite(Number(text))) return null;
  return Math.min(YARDS[1], Math.max(YARDS[0], Math.round(Number(text))));
}
export function parseQuery(search, hash = "") {
  const q = new URLSearchParams(search);
  const start = { ...DEFAULTS, ...(hash === "#scramble" && !["d", "r", "b"].some((k) => q.has(k)) && SCRAMBLE) };
  return {
    yards: whole(q.get("d")) ?? start.yards, ball: whole(q.get("b")) ?? start.ball,
    rough: Object.hasOwn(ROUGHS, q.get("r") ?? "") ? q.get("r") : start.rough, tour: q.get("p") === "tour",
  };
}
export const toQuery = ({ h, yards, rough, ball, tour }) => new URLSearchParams({ h, d: yards, r: rough, b: ball, ...(tour && { p: "tour" }) }).toString();

const plural = (k, one) => `${k} ${one}${k === 1 ? "" : "s"}`;
const zero = (text) => text.replace(/^-(0(\.0)?)$/, "$1"); // no "-0"
const facts = (list) => `<ul class="facts${list.length > 2 ? " is-three" : ""}">${list.map(([n, label]) => `<li><b>${n}</b>${label}</li>`).join("")}</ul>`;

export function createView(model) {
  const pro = model.golfer("tour");

  function view(state) {
    const { h, yards, rough, ball, tour } = { ...DEFAULTS, ...state };
    const g = tour ? pro : model.golfer(h);
    const who = tour ? "a Tour pro" : h === 0 ? "a scratch golfer" : `${/^(8|11|18)$/.test(h) ? "an" : "a"} ${h} handicap`;
    const name = tour ? "Tour pro" : h === 0 ? "Scratch" : `You, ${h}`;
    const exact = model.worth(g, yards, rough);
    const worth = Number(zero(exact.toFixed(0)));
    const tie = yards - worth; // the rough ball that averages the same score
    const best = model.best(g, rough);
    const estimate = rough !== "moderate" || (!tour && !PRINTED.includes(h));
    const lie = NAMES[rough];
    const hit = model.greens(g, yards);
    const pct = (v) => `${v.toFixed(0)}%`;
    const limit = tour ? GREENS_TO.tour : GREENS_TO.hcp;

    // ---------------------------------------------------------------- the answer

    function answer() {
      const say = estimate ? ", an estimate" : "";
      const other = tour ? null : Number(zero(model.worth(pro, yards, rough).toFixed(0)));
      const peak = Number(best.worth.toFixed(0));
      const atPeak = peak === worth;
      const list = [
        ...(hit ? [[pct(hit.fairway), "greens hit from the fairway, estimate"], [pct(hit[rough]), `greens hit from ${lie}, estimate`]] : []),
        ...(tour ? [] : [[other, "yards for a Tour pro"]]),
        ...((hit && !tour) || atPeak ? [] : [[peak, `yards from ${best.yards}, ${tour ? "a pro's" : "your"} biggest edge`]]),
      ];
      const source = tour ? `From PGA Tour scoring averages. <a href="#golfer">Go back to my numbers</a>.` : h > TOP ? `Arccos averages stop at a ${TOP} handicap. Past that we extend the line, so trust it less.` : "From Arccos scoring averages.";
      const cut = rough === "moderate" ? "" : ` The step from normal to ${lie} is our estimate.`;
      const greensNote = !hit ? ` We have no greens-hit numbers inside ${model.greensRange[0]} yards.` : (tour ? "" : " The rough greens number may read low.") + (yards > limit ? ` Our miss distances stop at ${limit} yards, so trust greens hit less.` : "");
      const near = Math.abs(worth) === 1 ? "yard" : "yards";
      let unit, line = "A match means the same average score from there to the hole.";
      if (worth > 0) {
        unit = `${near} closer is what a rough ball needs to match a fairway ball from ${yards}, for ${who}${say}`;
        if (tie < 1) line = `No ball in ${lie} can match this one, however close it is.`;
        else if (atPeak) line += ` This is where the fairway helps ${tour ? "a pro" : "you"} most.`;
      } else {
        unit = worth === 0 ? `yards between them. A rough ball matches a fairway ball from ${yards}, for ${who}${say}` : `${near} farther back, a rough ball still matches a fairway ball from ${yards}, for ${who}${say}`;
        line = "Few of these shots reach the green, and a ball from the rough rolls out farther.";
      }
      return `<div class="tile is-red">${Math.abs(worth)}</div><p class="unit">${unit}</p>${facts(list)}<p>${line}</p><p class="source">${source}${cut}${greensNote}</p>`;
    }

    // ---------------------------------------------------------------- the picture

    function picture() {
      const back = Math.max(yards, tie);
      const start = Math.round(back * 1.1 + 4);
      const reach = [50, 100, 150, 200, 250].filter((t) => t < start - 4);
      return {
        alt: `A hole from above. The fairway ball is ${plural(yards, "yard")} from the pin. ${tie >= 1 ? `A ball in ${lie} scores the same from ${plural(tie, "yard")}, ${worth === 0 ? "the same distance" : `${plural(Math.abs(worth), "yard")} ${worth > 0 ? "closer" : "farther back"}`}.` : `No ball in ${lie} scores as well.`}`,
        start, fairway: FAIRWAY, rough: ROUGH_BAND, ticks: reach.map((t) => ({ at: t, label: String(t) })),
        marks: [
          { at: yards, side: "far", kind: "ball", value: `${yards} yd`, label: "Fairway ball" },
          ...(tie >= 1 ? [{ at: tie, off: FAIRWAY / 2 + ROUGH_BAND / 2, side: "near", kind: "ball", value: `${tie} yd`, label: "Rough ball" }] : []),
        ],
        ...(worth !== 0 && { gap: { from: yards, to: Math.max(0, tie) } }),
      };
    }

    // ---------------------------------------------------------------- which ball do you play

    const closer = yards - ball;
    const playRough = closer > exact;
    function scramble() {
      const have = [Math.abs(closer), closer < 0 ? "yards farther,<br>your rough ball" : "yards closer,<br>your rough ball"];
      const need = [zero(Math.abs(exact).toFixed(1)), exact < 0 ? "yards farther<br>still ties" : "yards closer<br>it needs"];
      const spare = Math.abs(closer - exact).toFixed(1);
      return `<h3>Play the ${playRough ? "rough" : "fairway"} ball</h3>${facts([have, need])}` +
        `<p>${playRough ? `The rough ball wins with ${spare} yards to spare.` : spare === "0.0" ? "It is a tie, so take the better lie." : `The rough ball is ${spare} yards short of a tie, so keep the better lie.`}</p>`;
    }

    function scramblePicture() {
      const start = Math.round(Math.max(yards, ball, tie) * 1.1 + 4);
      const off = FAIRWAY / 2 + ROUGH_BAND / 2;
      return {
        alt: `The fairway ball is ${plural(yards, "yard")} from the pin and the rough ball ${plural(ball, "yard")}. ${tie >= 1 ? `A red line marks ${plural(tie, "yard")}, where a ball in ${lie} ties.` : "No rough ball ties."} Play the ${playRough ? "rough" : "fairway"} ball.`,
        start, fairway: FAIRWAY, rough: ROUGH_BAND,
        marks: [
          { at: yards, side: "far", kind: "ball", value: `${yards} yd`, label: "Fairway ball" },
          ...(tie >= 1 ? [{ at: tie, side: "far", kind: "line", value: `${tie} yd`, label: "Rough ties" }] : []),
          { at: ball, off, side: "near", kind: "ball", value: `${ball} yd`, label: "Rough ball" },
        ],
      };
    }

    // ---------------------------------------------------------------- greens hit

    function greens() {
      if (!hit) return `<p class="msg">We have no greens-hit numbers from inside ${model.greensRange[0]} yards. Move the distance to ${model.greensRange[0]} or more.</p>`;
      const past = yards > limit ? `<p class="msg">The miss distances we have for ${tour ? "Tour pros" : "handicaps"} stop at ${limit} yards. Past that we hold the last one, so trust this less.</p>` : "";
      return `<p>From ${yards} yards, for ${who}. Every number here is an estimate from our simulation.</p>` +
        `<ul class="facts">${[["fairway", "from the<br>fairway"], ["light", "from light<br>rough"], ["moderate", "from normal<br>rough"], ["deep", "from deep<br>rough"]].map(([key, label]) => `<li><b>${pct(hit[key])}</b>${label}</li>`).join("")}</ul>${past}`;
    }
    const greensTitle = hit ? `From ${yards} yards you hit ${pct(hit.fairway)} of greens from the fairway and ${pct(hit[rough])} from ${lie}`.replace("you hit", tour ? "a Tour pro hits" : "you hit") : "How the fairway helps you hit greens";
    function greensChart() {
      const xs = model.data.gir.distances;
      const line = (key) => xs.map((x) => [x, model.greens(g, x)[key]]);
      return {
        alt: `Greens hit by distance. ${greensTitle}.`,
        x: { min: xs[0], max: xs.at(-1), ticks: [60, 100, 150, 200, 250], title: "Yards to the pin" },
        y: { min: 0, max: 100, ticks: [0, 25, 50, 75, 100], text: (v) => `${v}%`, title: "Greens hit" },
        lines: [{ points: line("fairway"), name: "Fairway", color: "var(--h10)", width: 4 }, { points: line(rough), name: `${ROUGHS[rough]} rough`, color: "var(--you)", width: 4, dash: "8 5" }],
        dots: hit ? [{ x: yards, y: hit.fairway, color: "var(--h10)" }, { x: yards, y: hit[rough], color: "var(--you)" }] : [],
        ...(hit && { mark: yards }),
      };
    }
    function greensTable() {
      const xs = [...new Set([60, 75, 100, 125, 150, 175, 200, 225, 250, ...(hit ? [yards] : [])])].sort((a, b) => a - b);
      return `<thead><tr><th scope="col">Yards out</th><th scope="col">Fairway</th><th scope="col">Light</th><th scope="col">Normal</th><th scope="col">Deep</th></tr></thead>\n<tbody>` + xs.map((x) => {
        const v = model.greens(g, x);
        return `<tr${x === yards ? ' class="is-on"' : ""}><th scope="row">${x}</th>${["fairway", "light", "moderate", "deep"].map((k) => `<td>${pct(v[k])}</td>`).join("")}</tr>`;
      }).join("\n") + "</tbody>";
    }

    // ---------------------------------------------------------------- every distance

    const chartTitle = tour ? `The fairway helps a Tour pro most from ${best.yards} yards` : `The fairway helps you most from ${best.yards} yards. It helps a pro more from every distance`;
    function chart() {
      const xs = model.data.worth.distances;
      const line = (golfer) => xs.map((x) => [x, model.worth(golfer, x, rough)]);
      const top = Math.ceil(model.best(pro, rough).worth / 20) * 20;
      const low = -20;
      const step = top > 100 ? 40 : 20;
      return {
        alt: `What the fairway is worth by distance, in ${lie}. ${chartTitle}.`,
        x: { min: 20, max: 250, ticks: [20, 50, 100, 150, 200, 250], title: "Yards from the fairway ball to the pin" },
        y: { min: low, max: top, ticks: [-20, ...Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step)], title: "Yards the fairway is worth" },
        lines: [{ points: line(pro), name: "Tour pro", color: "var(--tour)" }, ...(tour ? [] : [{ points: line(g), name, color: "var(--you)", width: 4, ...(h > TOP && { dash: "8 5" }) }])],
        dots: [{ x: yards, y: model.worth(pro, yards, rough), color: "var(--tour)" }, ...(tour ? [] : [{ x: yards, y: exact, color: "var(--you)" }])],
        mark: yards,
      };
    }
    function table() {
      const xs = [...new Set([...Array.from({ length: 10 }, (_, i) => 25 * (i + 1)), yards])].sort((a, b) => a - b);
      const cell = (golfer, x) => zero(model.worth(golfer, x, rough).toFixed(0));
      return `<thead><tr><th scope="col">Fairway ball, yards out</th>${tour ? "" : `<th scope="col">${name}</th><th scope="col">Rough ball that ties</th>`}<th scope="col">Tour pro</th></tr></thead>\n<tbody>` +
        xs.map((x) => `<tr${x === yards ? ' class="is-on"' : ""}><th scope="row">${x}</th>${tour ? "" : `<td>${cell(g, x)}</td><td>${x - Number(cell(g, x))}</td>`}<td>${cell(pro, x)}</td></tr>`).join("\n") + "</tbody>";
    }

    return { worth, exact, tie, best, hit, playRough, closer, answer, picture, scramble, scramblePicture, greens, greensTitle, greensChart, greensTable, chart, chartTitle, table };
  }

  /** What the fairway is worth in normal rough, a row for each golfer. */
  function everyHandicap(handicaps, distances) {
    const row = (name, g) => `<tr><th scope="row">${name}</th>${distances.map((d) => `<td>${zero(model.worth(g, d, "moderate").toFixed(0))}</td>`).join("")}</tr>`;
    return `<thead><tr><th scope="col">Handicap</th>${distances.map((d) => `<th scope="col">${d} out</th>`).join("")}</tr></thead>\n<tbody>` +
      [...handicaps.map((h) => row(`${h}${h > TOP ? " <small>estimate</small>" : ""}`, model.golfer(h))), row("Tour pro", pro)].join("\n") + "</tbody>";
  }

  /** The lowest and highest worth over every handicap from 0 to 30, in whole yards. */
  function spread(yards) {
    const all = Array.from({ length: 31 }, (_, h) => model.worth(model.golfer(h), yards, "moderate"));
    return [Math.min(...all), Math.max(...all)].map(Math.round);
  }

  return Object.assign(view, { everyHandicap, spread });
}
