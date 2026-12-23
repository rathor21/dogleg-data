/*
 * What the practice page says, as text and HTML. Inputs in, words out, no page access, so
 * scripts/seo/prerender.mjs writes the same words into index.html that app.js puts on screen.
 * shuffler.js is the model. view.js holds the texts tests/parity.mjs pins.
 */

import { CLUB_LABEL, TARGETS } from "./shuffler.js";
import { pageView, sessionOf } from "./view.js";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/** "(S15, S16)" becomes links to the sources. */
const cited = (s) => esc(s).replace(/\(((?:[SG]\d+(?:, )?)+)\)/g, (_, ids) => `(${ids.split(", ").map((n) => `<a href="#${n.toLowerCase()}">${n}</a>`).join(", ")})`);
const FLAG = { left: "left", centre: "center", right: "right" };
/** Our own cut of the handicaps into the three levels S18 names. */
export const levelOf = (h) => (h >= 20 ? "high" : h >= 10 ? "mid" : "low");

const NEAR = new Set(["gw", "sw", "lw", "chip", "pitch"]);
const reach = (club) => (club.startsWith("putt") ? "putt" : NEAR.has(club) ? "near" : /^(driver|3w|5w|hy)$/.test(club) ? "far" : "middle");
const roomy = (text) => text.replace(/ (?=\d|yd|m\b)/g, "\u00a0");

/** Everything the page says for one state. sess is the shot list, which changes with the setup and never with a result. */
export function words(st, sess = sessionOf(st)) {
  const v = pageView(st, sess);
  const played = st.results.length;
  const { total, rows } = v.card;
  const [club, flag] = v.done ? [] : sess[played];

  function answer() {
    if (v.done) {
      const best = rows.length < 4 ? rows.map((r) => [`${r.hits} of ${r.balls}`, r.label]) : [[total.pct, "of your shots"]];
      return `<p class="ball">Session done</p><div class="tile is-red is-words" style="--n:${`${total.hits} of ${total.balls}`.length}">${total.hits} of ${total.balls}</div><p class="unit">hits</p>` +
        `<ul class="facts">${best.map(([n, l]) => `<li><b>${esc(n)}</b>${esc(l)}</li>`).join("")}</ul>`;
    }
    const name = CLUB_LABEL[club];
    return `<p class="ball">Ball ${played + 1} of ${st.balls}</p><div class="tile is-red is-words" style="--n:${name.length}">${esc(name)}</div><p class="unit">at the ${FLAG[flag]} flag</p>`;
  }

  const facts = () => (v.done ? "" : `<li><b>${played ? `${total.hits} of ${played}` : "0"}</b>hits so far</li><li><b>${st.balls - played}</b>${st.balls - played === 1 ? "ball" : "balls"} to go</li>`);

  const caution = () => (st.order === "blocked" ? "A range score is no proof of learning." : "Expect a lower range score in shuffled order.");

  // The next four shots after this one.
  const upcoming = () => sess.slice(played + 1, played + 5).map(([c, f], i) => `<li><b>${played + 2 + i}</b><span>${esc(roomy(CLUB_LABEL[c]))}<small>${FLAG[f]} flag</small></span></li>`).join("");

  function picture() {
    const names = TARGETS[st.targets];
    const count = Object.fromEntries(names.map((t) => [t, [0, 0]]));
    [...st.results].forEach((r, i) => { const t = count[sess[i][1]]; t[1]++; if (r === "h") t[0]++; });
    const shown = club ?? sess.at(-1)[0];
    return {
      alt: `A driving range from above with ${names.length === 1 ? "one flag" : `${names.length} flags`}. ${club ? `The next shot is a ${CLUB_LABEL[club]} at the ${FLAG[flag]} flag.` : "The session is done."}`,
      reach: reach(shown), next: flag ?? null,
      flags: names.map((t) => ({ at: t, name: `${FLAG[t][0].toUpperCase()}${FLAG[t].slice(1)}`, note: count[t][1] ? `${count[t][0]} of ${count[t][1]} hit` : "no balls yet" })),
    };
  }

  const WORD = { hit: "hit", miss: "miss", next: "next" };
  const chip = (b) => `<li class="chip${b.state ? ` is-${b.state}` : ""}"${b.state === "next" ? ' aria-current="step"' : ""}><b>${b.n}</b> ${FLAG[b.flag]}${b.state ? `<small>${WORD[b.state]}</small>` : ""}</li>`;
  const strip = () => v.parts.map((p) => `<h3>${esc(p.title)}</h3>${p.note ? `<p>${cited(p.note.replace(/S8$/, "(S8)"))}</p>` : ""}<ol class="runs">${p.runs.map((r) =>
    `<li class="run${r.balls.length > 4 ? " is-full" : ""}" style="--n:${r.balls.length}"><p><b>${esc(r.label)}</b>${r.size ? `, ${esc(r.size)}` : ""}</p><ol class="chips">${r.balls.map(chip).join("")}</ol></li>`).join("")}</ol>`).join("");

  const scoreRow = (r, on) => `<tr${on ? ' class="is-on"' : ""}><th scope="row">${esc(r.label)}</th>${r.empty ? `<td colspan="3">${esc(r.empty)}</td>` : `<td>${r.hits}</td><td>${r.balls}</td><td>${r.pct}</td>`}</tr>`;
  const score = () => `<thead><tr><th scope="col">Club</th><th scope="col">Hits</th><th scope="col">Balls</th><th scope="col">Percent</th></tr></thead>\n<tbody>${rows.map((r) => scoreRow(r)).join("")}${scoreRow(total, true)}</tbody>`;

  // The list a golfer prints and takes to the range.
  const print = () => `<h2>Range session: ${esc(v.summary)}</h2><p>${esc(v.clubs_text)}. ${esc(v.seed_text)}. Tick a box for each hit.</p>` +
    v.parts.map((p) => `<h3>${esc(p.title)}</h3><ol>${p.runs.flatMap((r) => r.balls.map((b) => `<li><i></i><b>${b.n}</b> ${esc(r.label)}, ${FLAG[b.flag]} flag</li>`)).join("")}</ol>`).join("");

  return {
    v, answer, facts, caution, upcoming, picture, strip, score, print,
    summary: v.summary, clubs: v.clubs_text, stripLine: esc(v.strip_line).replace(/\d-(?:iron|wood)|50 yd pitch|Putt \d m/g, '<span class="nw">$&</span>'),
    orderNote: cited(v.order_note), defaultNote: cited(v.default_note), seed: v.seed_text,
  };
}
