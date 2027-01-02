/*
 * What is on in Nine Greens today, for the home, games and tools pages. Mark a place with data-today="NAME":
 *   course, famous    today's course, and who hit today's famous putt from how far
 *   stand             where the reader stands: the streak with its flame, or today's handicap once today's nine is in
 *   tally             how many of today's three games are done
 *   next              a link to the game. Its words and its address go to the next thing to play
 *   week              the next seven days: tiles in a list, rows with the city in a tbody
 * A card marked data-game="regular | famous | major | sudden" gets data-state, and its .line and .go get their words.
 * A box marked data-older gets the list of older nines, and its section shows once there is one.
 * The HTML holds words that are true on any day. They stay when a file is missing, storage is blocked or JavaScript is off.
 */

const GAME = new URL("../../nine-greens/", import.meta.url);
const MIXED = { course: "Nine courses", city: "Saturday takes one green from each" };
const COUNTED = ["regular", "famous", "major"]; // the games of a day. Sudden Death has no limit

const pad = (n) => String(n).padStart(2, "0");
const localDay = (d = new Date()) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`; // the game's own day, in play.js
const later = (day, n) => new Date(+day.slice(0, 4), day.slice(4, 6) - 1, +day.slice(6) + n);

/*
 * `mine` is what the browser remembers of this reader today:
 *   putts, famous, major   the putts of each of today's games, null before it is done
 *   level                  the handicap of today's nine as a tile prints it, null when unknown
 *   under                  the hole each game waits on, 1 to 9, null or missing when it has not begun
 *   streak, rounds, best   days in a row, nines played, the longest run of Sudden Death
 */

/** Where the reader stands, or null for a new one. */
export function standing({ putts = null, level = null, streak = 0, rounds = 0 } = {}) {
  const run = streak > 1 ? streak : 0;
  if (putts !== null) return level === null ? { tile: String(putts), text: "putts today", streak: run } : { tile: level, text: "Your handicap today", streak: run };
  if (run) return { streak: run, text: `days in a row. Make it ${run + 1}.` };
  return rounds ? { streak: 0, text: "Welcome back. New greens today." } : null;
}

/** The big button: the next of today's games, then Sudden Death, which never runs out. `go` is what the game's address takes. */
export function nextGame({ putts = null, famous = null, major = null, under = {}, rounds = 0 } = {}, hasFamous = true) {
  if (putts === null) return under.regular ? { next: "Finish your nine" } : rounds ? { next: "Play today's nine" } : {};
  if (!famous && hasFamous) return { next: "Play the famous putt", go: "?m=famous" };
  return major ? { next: "Play Sudden Death", go: "?m=sudden" } : { next: "Play The Major", go: "?m=major" };
}

/** Each card by its game: the state, the bar's words, and a line under the name where the day or the reader gives one. */
export function cards({ putts = null, famous = null, major = null, under = {}, best = 0 } = {}) {
  const bar = (done, hole) => (done ? { state: "done", go: `${done} ${done === 1 ? "putt" : "putts"}` } : { state: "play", go: hole > 1 ? `Hole ${hole}` : hole ? "Go on" : "Play" });
  const open = putts !== null;
  return {
    regular: bar(putts, under.regular), famous: bar(famous, under.famous),
    major: open || major ? { ...bar(major, under.major), ...(!major && { line: "Unlocked. Go get it." }) } : { state: "locked", go: "Locked", line: "Finish today's nine first" },
    sudden: { state: "play", go: "Play", ...(best > 0 && { line: `Your best: ${best} in a row` }) },
  };
}

/** Words by name. A name with nothing to say is undefined, and the page keeps its own words. `entryOn` is dayEntry() in greens.js. */
export function wordsFor({ day, entryOn, places, famous, mine = {} }) {
  const entry = entryOn(day), putt = famous?.putts?.find((p) => p.id === entry.famous), games = cards(mine);
  const where = (d) => { const { course } = entryOn(d); return course ? { course, city: places?.[course]?.city } : MIXED; }, done = COUNTED.filter((m) => games[m].state === "done").length;
  if (putt) games.famous.line = `${putt.player}, ${putt.year}`;
  return {
    course: where(day).course, famous: putt && `${putt.player}, ${putt.ft}\u00a0ft`, stand: standing(mine), games, ...nextGame(mine, Boolean(putt)),
    tally: done ? { done, of: COUNTED.length, text: done < COUNTED.length ? `${done} of ${COUNTED.length} done today` : "All done. New greens at midnight." } : null,
    week: Array.from({ length: 7 }, (_, i) => {
      const date = later(day, i);
      return { day: i ? date.toLocaleDateString("en-US", { weekday: "long" }) : "Today", ...where(localDay(date)) };
    }),
  };
}

// ---------------------------------------------------------------- on the page

const FLAME = '<svg viewBox="0 0 26 32" aria-hidden="true"><path fill="#f6b3c6" d="M14 0c1 7 11 10 11 20 0 7-5 12-12 12S1 27 1 20c0-5 3-8 5-11 0 3 1 5 3 6 0-6 1-11 5-15z"/><path fill="#fff" d="M13 15c1 4 5 5 5 10 0 4-2 6-5 6s-5-2-5-6 4-5 5-10z"/></svg>';
const make = (tag, set = {}, ...kids) => {
  const el = Object.assign(document.createElement(tag), set);
  el.append(...kids);
  return el;
};

/** The streak in its flame is a link to the record on the game's page. */
function flame(days) {
  const a = make("a", { className: "flame", href: new URL("#yours", GAME), innerHTML: FLAME }, String(days));
  a.ariaLabel = `${days} days in a row. Your record`;
  return a;
}
function standRow({ tile, text, streak }) {
  const line = make("span", { textContent: text });
  if (tile) return [make("b", { className: "tile is-red", textContent: tile }), line, ...(streak ? [flame(streak)] : [])];
  return streak ? [flame(streak), line] : [line];
}
const tallyRow = ({ done, of, text }) => [...Array.from({ length: of }, (_, i) => make("i", { className: i < done ? "is-in" : "" })), text];
const weekTile = ({ day, course }) => make("li", { className: day === "Today" ? "is-on" : "" }, make("b", { textContent: day }), course);
const weekRow = ({ day, course, city }) => make("tr", { className: day === "Today" ? "is-on" : "" }, make("th", { scope: "row", textContent: day }), make("td", { className: "l" }, course, ...(city ? [make("small", { textContent: city })] : [])));

/** What the browser remembers of this reader on a day, and the putts it knows of any day's nine. */
function readerOf(raw, day, { game, record, greens }) {
  const { list, before, done, rounds: open, sudden } = game.readMemory(JSON.parse(raw)), { streak, rounds } = record.stats(list, day, before);
  const entry = (d, m) => list.find((e) => e.d === d && e.m === m), puttsOn = (d, m = "regular") => entry(d, m)?.s.reduce((a, b) => a + b, 0) ?? done[`${d}:${m}`] ?? null;
  const h = entry(day, "regular")?.h ?? null, hole = (r) => (r && (r.holes.length || r.strokes) ? r.holes.length + 1 : null);
  return {
    puttsOn,
    mine: {
      putts: puttsOn(day), famous: puttsOn(day, "famous"), major: puttsOn(day, "major"), level: h === null ? null : greens.tile(h > 30 ? null : h),
      under: Object.fromEntries(COUNTED.map((m) => [m, hole(open[`${day}:${m}`])])), streak, rounds, best: sudden,
    },
  };
}

async function start() {
  const json = (p) => fetch(new URL(p, GAME)).then((r) => (r.ok ? r.json() : null)).catch(() => null), code = (p) => import(new URL(p, GAME)).catch(() => null);
  const box = document.querySelector("[data-older]");
  const [calendar, famous, greens, places, game, record, older] = await Promise.all([json("data/days.json"), json("data/famous.json"), import(new URL("greens.js", GAME)), code("places.js"), code("memory.js"), code("record.js"), box && code("older.js")]);
  const entryOn = (day) => greens.dayEntry(calendar, day) ?? calendar.days[0];
  const marks = [...document.querySelectorAll("[data-today]")].map((el) => ({ el, name: el.dataset.today, own: [...el.childNodes] }));
  const tiles = [...document.querySelectorAll("[data-game]")].map((el) => ({ el, line: el.querySelector(".line"), go: el.querySelector(".go"), own: el.querySelector(".line").textContent }));
  const rows = { stand: standRow, tally: tallyRow, week: (days, el) => days.map(el.localName === "tbody" ? weekRow : weekTile) };
  let shown;
  const show = () => {
    const day = localDay();
    let raw = null, reader = { mine: {}, puttsOn: () => null };
    try { raw = localStorage.getItem(game.KEY); } catch { /* blocked, or no game file: a new reader */ }
    if (day + raw === shown) return;
    shown = day + raw;
    try { reader = readerOf(raw, day, { game, record, greens }); } catch { /* damaged */ }
    if (older && calendar) box.closest("section").hidden = !older.showOlder(box, { calendar, today: day, puttsOn: (d) => reader.puttsOn(d), base: GAME.pathname });
    const words = wordsFor({ day, entryOn, places: places?.PLACES, famous, mine: reader.mine });
    for (const { el, name, own } of marks) {
      el.replaceChildren(...(words[name] ? rows[name]?.(words[name], el) ?? [words[name]] : own));
      if (name === "next") el.href = new URL(words.go ?? "", GAME);
    }
    for (const { el, line, go, own } of tiles) {
      const card = words.games[el.dataset.game];
      el.dataset.state = card.state;
      line.textContent = card.line ?? own;
      go.textContent = card.go;
    }
  };
  show();
  // Back from the game, or the next morning in a tab left open.
  addEventListener("pageshow", show);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) show(); });
}

if (typeof document !== "undefined") start().catch(() => { /* the words in the page stand */ });
