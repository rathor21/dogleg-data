/*
 * What a fairway lie is worth, and how often each lie finds the green. No DOM.
 *
 *   const model = createWorth(data)     data is the "dashboard-data" JSON in dashboard.html
 *   model.golfer(who)                   who is a handicap from 0 to 30, or "tour". The tables cover 0, 5, 10 ... 30.
 *                                       A handicap between two of those sits on the straight line between them.
 *   model.worth(g, yards, rough)        the yards a fairway lie is worth from that distance. A rough ball that many
 *                                       yards closer averages the same score. Below zero, the rough ball is the better one.
 *   model.best(g, rough)                { yards, worth }: the distance where the fairway is worth the most
 *   model.greens(g, yards)              { fairway, light, moderate, deep } in percent, or null outside the tables
 *
 * The "worth" tables are published scoring averages (analysis/001-fairway-vs-rough/data.py). The "gir" tables are
 * a simulation, written into the page by export.py there. rough is "light", "moderate" or "deep".
 */

const LIES = { fairway: "fairway", light: "rough_light", moderate: "rough_moderate", deep: "rough_deep" };

function read(xs, ys, x) {
  if (x <= xs[0]) return ys[0];
  if (x >= xs.at(-1)) return ys.at(-1);
  let i = 0;
  while (xs[i + 1] < x) i++;
  const t = (x - xs[i]) / (xs[i + 1] - xs[i]);
  return ys[i] + t * (ys[i + 1] - ys[i]);
}

export function createWorth(data) {
  const { worth, gir } = data;
  const STUDIED = Object.keys(worth.tiers).filter((k) => k !== "tour").map(Number).sort((a, b) => a - b);

  const known = new Map();
  function golfer(who) {
    if (known.has(who)) return known.get(who);
    const exact = (k) => ({ worth: worth.worth_moderate[k], greens: Object.fromEntries(Object.entries(LIES).map(([lie, key]) => [lie, gir.gir[k][key]])) });
    let g;
    if (who === "tour" || STUDIED.includes(who)) g = exact(String(who));
    else {
      const i = STUDIED.findIndex((s) => s > who);
      const [a, b] = [exact(String(STUDIED[i - 1])), exact(String(STUDIED[i]))];
      const t = (who - STUDIED[i - 1]) / (STUDIED[i] - STUDIED[i - 1]);
      const mix = (p, q) => p.map((v, k) => v + t * (q[k] - v));
      g = { worth: mix(a.worth, b.worth), greens: Object.fromEntries(Object.keys(LIES).map((lie) => [lie, mix(a.greens[lie], b.greens[lie])])) };
    }
    known.set(who, g);
    return g;
  }

  const worthAt = (g, yards, rough) => read(worth.distances, g.worth, yards) * worth.severity_mult[rough];

  function best(g, rough) {
    const top = Math.max(...g.worth);
    return { yards: worth.distances[g.worth.indexOf(top)], worth: top * worth.severity_mult[rough] };
  }

  const greensRange = [gir.distances[0], gir.distances.at(-1)];
  function greens(g, yards) {
    if (yards < greensRange[0] || yards > greensRange[1]) return null;
    return Object.fromEntries(Object.keys(LIES).map((lie) => [lie, read(gir.distances, g.greens[lie], yards)]));
  }

  return { data, golfer, worth: worthAt, best, greens, greensRange };
}

/** The tables, read from the page's own HTML. For node: the browser reads the script tag. */
export const dataIn = (html) => JSON.parse(/<script id="dashboard-data" type="application\/json">\s*(\{.*?\})\s*<\/script>/s.exec(html)[1]);
