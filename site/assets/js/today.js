/*
 * What is on in Nine Greens today, for the home, games and tools pages. Mark a place with data-today="NAME":
 *   course, city      today's course and where it is
 *   ninth, ninth-at   the famous putt on today's 9th hole: who and how far, then where
 *   famous, famous-at, famous-story   the putt in Famous putts today
 *   status, play      a line and a button label for a reader who has played before. A streak in the line links to the record
 *   next              a link to the game: once today's nine is done it names and opens the next of today's games with no score
 *   week              a tbody, one row for each of the next seven days
 * A box marked data-older gets the list of older nines, and its section shows once there is one.
 * The HTML holds words that are true on any day. They stay when a file is missing, storage is blocked or JavaScript is off.
 */

const GAME = new URL("../../nine-greens/", import.meta.url);
const MIXED = { course: "Nine courses", city: "Saturday takes one green from each" };

const pad = (n) => String(n).padStart(2, "0");
const localDay = (d = new Date()) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`; // the game's own day, in play.js
const later = (day, n) => new Date(+day.slice(0, 4), day.slice(4, 6) - 1, +day.slice(6) + n);

function putt(famous, id) {
  const p = famous?.putts?.find((x) => x.id === id);
  return p ? { who: `${p.player}, ${p.ft}\u00a0ft`, at: `${p.year} ${p.event}, ${p.course}`, story: p.story } : {};
}

const where = (entry, places) => (entry.course ? { course: entry.course, city: places?.[entry.course]?.city } : MIXED);

/** The line for a reader who has played. `putts` is today's regular nine or null, `streak` and `rounds` are the game's own numbers.
 *  `record` is the part of the line that links to the player's record. */
export function played({ putts = null, streak = 0, rounds = 0 } = {}) {
  const record = streak > 1 ? putts === null ? `Your streak is ${streak} days` : `Your streak: ${streak} days` : undefined;
  if (putts !== null) return { status: `You took ${putts} putts today.${record ? ` ${record}.` : ""} A new nine opens at midnight.`, play: "See my card", record };
  if (record) return { status: `${record}. Play today to make it ${streak + 1}.`, record };
  return rounds ? { status: `You have played ${rounds} ${rounds === 1 ? "round" : "rounds"}. Today's nine is open.` } : {};
}

/** The button for a reader with today's nine behind them: the first of today's games with no score. `go` is what the game's address takes. */
export function nextGame({ putts = null, famous = false, major = false } = {}, hasFamous = true) {
  if (putts === null) return {};
  if (!famous && hasFamous) return { next: "Play the famous putt", go: "?m=famous" };
  return major ? { next: "See my card" } : { next: "Play The Major", go: "?m=major" };
}

/** Words by name. A name with nothing to say is undefined, and the page keeps its own words. `entryOn` is dayEntry() in greens.js. */
export function wordsFor({ day, entryOn, places, famous, mine }) {
  const entry = entryOn(day), ninth = putt(famous, entry.ninth), today = putt(famous, entry.famous);
  const { course, city = "The same nine for everyone" } = where(entry, places);
  return {
    course, city, ...played(mine), ...nextGame(mine, Boolean(today.who)),
    ninth: ninth.who, "ninth-at": ninth.at, famous: today.who, "famous-at": today.at, "famous-story": today.story,
    week: Array.from({ length: 7 }, (_, i) => {
      const date = later(day, i);
      return { day: i ? date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) : "Today", ...where(entryOn(localDay(date)), places) };
    }),
  };
}

function weekRow({ day, course, city }) {
  const tr = document.createElement("tr"), th = document.createElement("th"), td = document.createElement("td");
  if (day === "Today") tr.className = "is-on";
  th.scope = "row";
  th.textContent = day;
  td.className = "l";
  td.textContent = course;
  if (city) td.append(Object.assign(document.createElement("small"), { textContent: city }));
  tr.append(th, td);
  return tr;
}

/** The line, with the streak in it as a link to the record on the game page. */
function lineWith(status, record) {
  const [before, after] = status.split(record);
  return [before, Object.assign(document.createElement("a"), { href: new URL("#yours", GAME), textContent: record.replaceAll(" ", "\u00a0") }), after];
}

async function start() {
  const json = (p) => fetch(new URL(p, GAME)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const box = document.querySelector("[data-older]");
  const [calendar, famous, greens, places, game, record, older] = await Promise.all([
    json("data/days.json"), json("data/famous.json"),
    import(new URL("greens.js", GAME)), import(new URL("places.js", GAME)).catch(() => null), import(new URL("memory.js", GAME)).catch(() => null), import(new URL("record.js", GAME)).catch(() => null), box && import(new URL("older.js", GAME)).catch(() => null),
  ]);
  const entryOn = (day) => greens.dayEntry(calendar, day) ?? calendar.days[0];
  const marks = [...document.querySelectorAll("[data-today]")].map((el) => ({ el, name: el.dataset.today, own: el.textContent }));
  let shown;
  const show = () => {
    const day = localDay();
    let raw = null;
    try { raw = localStorage.getItem(game.KEY); } catch { /* blocked, or no game file: a new reader */ }
    if (day + raw === shown) return;
    shown = day + raw;
    let mine = {}, puttsOn = () => null;
    try {
      const { list, before, done } = game.readMemory(JSON.parse(raw)), { streak, rounds } = record.stats(list, day, before);
      puttsOn = (d) => list.find((e) => e.d === d && e.m === "regular")?.s.reduce((a, b) => a + b, 0) ?? done[`${d}:regular`] ?? null;
      mine = { putts: puttsOn(day), streak, rounds, ...Object.fromEntries(["famous", "major"].map((m) => [m, list.some((e) => e.d === day && e.m === m)])) };
    } catch { /* damaged */ }
    if (older && calendar) box.closest("section").hidden = !older.showOlder(box, { calendar, today: day, puttsOn, base: GAME.pathname });
    const words = wordsFor({ day, entryOn, places: places?.PLACES, famous, mine });
    for (const { el, name, own } of marks) {
      if (name === "week") el.replaceChildren(...words.week.map(weekRow));
      else if (name === "status" && words.record) el.replaceChildren(...lineWith(words.status, words.record));
      else el.textContent = words[name] ?? own;
      if (name === "next") el.href = new URL(words.go ?? "", GAME);
    }
  };
  show();
  // Back from the game, or the next morning in a tab left open.
  addEventListener("pageshow", show);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) show(); });
}

if (typeof document !== "undefined") start().catch(() => { /* the words in the page stand */ });
